import { execFileSync, spawn, spawnSync } from "node:child_process"
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { createServer, type AddressInfo, type Server } from "node:net"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

/**
 * A preview's name (`scripts/bay/preview.sh`) shows that preview and no other.
 *
 * Every failure here looks like a working page: a name taken from a running
 * preview shows Andrei somebody else's branch, and one left behind shows him
 * whatever answers on that port next. So this runs the script itself, in scratch
 * worktrees, with stubs for `ssh` and the proxy's `site`. A preview that is
 * running is a real port that answers.
 */
const root = resolve(import.meta.dirname, "../..")
const scratch = realpathSync(mkdtempSync(join(tmpdir(), "preview-names-")))
const [bin, sites, log] = ["bin", "sites", "log"].map((name) => join(scratch, name)) as [string, string, string]
const here = execFileSync("hostname", ["-s"], { encoding: "utf8" }).trim()
const env: NodeJS.ProcessEnv = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))),
  PATH: `${bin}:${process.env.PATH}`,
  XDG_RUNTIME_DIR: scratch, // the lock
}

const servers: Server[] = []
let ports: number[] = []
const GONE = 1 // nothing listens there

beforeAll(async () => {
  mkdirSync(bin)
  const stub = (name: string, body: string) => writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`, { mode: 0o755 })
  stub(
    "ssh",
    `while [ "$1" = -o ]; do shift 2; done
shift; command="$*"
SSH_CONNECTION="10.9.9.9 1 10.9.9.8 22" exec bash -c "\${command//\\/etc\\/caddy\\/sites/${sites}}"`,
  )
  stub(
    "site",
    `echo "$1 $2" >> "${log}"
file="${sites}/$2.caddy"
code() { sha256sum < "$file" | cut -c 1-8; }
case $1 in
show) cat "$file" ;;
remove) sleep "\${SLOW:-0}" ;;&
add) [ ! -f "$file" ] || [ "$3" = "$(code)" ] || exit 1; cat > "$file" ;;
remove) [ "$3" = "$(code)" ] && rm "$file" ;;
esac`,
  )
  stub("curl", "exit 0")
  for (let i = 0; i < 2; i++) {
    const server = createServer()
    servers.push(server)
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  }
  ports = servers.map((server) => (server.address() as AddressInfo).port)
})
afterAll(() => {
  for (const server of servers) server.close()
  rmSync(scratch, { recursive: true, force: true })
})
beforeEach(() => {
  rmSync(sites, { recursive: true, force: true })
  mkdirSync(sites)
  writeFileSync(log, "")
})

/** What Astro records of a preview: this process stands for its server. */
const record = (path: string, port: number, pid = process.pid) =>
  writeFileSync(join(path, ".astro/preview.json"), JSON.stringify({ pid, port }))

/** A checkout on `branch` whose preview is on `port`. */
function worktree(name: string, branch: string, port: number): string {
  const path = join(scratch, name)
  rmSync(path, { recursive: true, force: true })
  mkdirSync(join(path, ".astro"), { recursive: true })
  cpSync(join(root, "scripts/bay"), join(path, "scripts/bay"), { recursive: true })
  execFileSync("git", ["init", "-q", "-b", branch, path], { env })
  record(path, port)
  return path
}
const run = (path: string, ...args: (string | number)[]) =>
  spawnSync(join(path, "scripts/bay/preview.sh"), args.map(String), { cwd: path, env, encoding: "utf8" })
const names = () => readdirSync(sites).sort()
const section = (page: string) => readFileSync(join(sites, `${page}.caddy`), "utf8")

describe("a preview's name", () => {
  it("is its branch's, and passes on to the preview and its bridge", () => {
    const up = run(worktree("a", "feat/one", ports[0]), "up", ports[0]!, 5999)
    expect(up.stderr).toBe("")
    expect(up.stdout.trim()).toBe("https://andrei-dev-feat-one.bay.siter.au")
    const text = section("andrei-dev-feat-one")
    expect(text).toContain(`reverse_proxy 10.9.9.9:${ports[0]} {`)
    expect(text).toMatch(/handle \/event \{\s+reverse_proxy 10\.9\.9\.9:5999\s/)
  })

  it("is never a copy's", () => {
    const lib = join(root, "scripts/bay/lib.sh")
    const ask = (code: string) => execFileSync("bash", ["-c", `. "${lib}"; ${code}`], { encoding: "utf8" }).trim()
    expect(ask('page_of "$(name_of dev/one)"')).not.toBe(ask('preview_page_of "$(name_of one)"'))
  })

  it("is not taken from another worktree while its preview runs", () => {
    run(worktree("a", "feat/one", ports[0]), "up", ports[0]!)
    const before = section("andrei-dev-feat-one")
    const second = run(worktree("b", "feat-one", ports[1]), "up", ports[1]!)
    expect(second.status).not.toBe(0)
    expect(second.stderr).toContain(join(scratch, "a"))
    expect(section("andrei-dev-feat-one")).toBe(before)
  })

  it("is free again once that preview has gone", () => {
    const a = worktree("a", "feat/one", ports[0])
    run(a, "up", ports[0]!)
    writeFileSync(join(a, ".astro/preview.json"), "")
    expect(run(worktree("b", "feat-one", ports[1]), "up", ports[1]!).status).toBe(0)
    expect(section("andrei-dev-feat-one")).toContain(`:${ports[1]} {`)
  })

  it("follows its worktree to another branch", () => {
    const a = worktree("a", "one", ports[0])
    run(a, "up", ports[0]!)
    execFileSync("git", ["symbolic-ref", "HEAD", "refs/heads/two"], { cwd: a, env })
    run(a, "up", ports[0]!)
    expect(names()).toEqual(["andrei-dev-two.caddy"])
  })

  it("is not written again when nothing changed, since that cuts every site's WebSockets", () => {
    const a = worktree("a", "one", ports[0])
    run(a, "up", ports[0]!)
    run(a, "up", ports[0]!)
    expect(readFileSync(log, "utf8").match(/^add /gm)).toHaveLength(1)
  })
})

describe("tidying up", () => {
  it("takes away the names of previews that have gone, and nothing else", () => {
    run(worktree("running", "running", ports[0]), "up", ports[0]!)
    run(worktree("stopped", "stopped", ports[1]), "up", ports[1]!)
    writeFileSync(join(scratch, "stopped/.astro/preview.json"), "")
    run(worktree("removed", "removed", ports[1]), "up", ports[1]!)
    // What a crash leaves: a record of a dead process, or of a port nothing answers
    // on. The first one's port has another preview on it by now.
    record(worktree("killed", "killed", ports[0]!), ports[0]!, 2 ** 22 + 1)
    worktree("crashed", "crashed", GONE)
    // Each `up` above has tidied too, so put back what this is about.
    for (const name of ["stopped", "removed", "crashed", "killed"])
      writeFileSync(
        join(sites, `andrei-dev-${name}.caddy`),
        `# andrei.md: a preview on ${here}, port ${{ crashed: GONE, killed: ports[0] }[name] ?? ports[1]} in ${join(scratch, name)}\n`,
      )
    rmSync(join(scratch, "removed"), { recursive: true })
    const kept = {
      "andrei.caddy": "# andrei.md: a copy of the site\n",
      "elsewhere.caddy": `# andrei.md: a preview on another-machine, port ${GONE} in /gone\n`,
      "shop.caddy": "# siter/shop: the shop's preview\n",
    }
    for (const [name, text] of Object.entries(kept)) writeFileSync(join(sites, name), text)

    expect(run(join(scratch, "running"), "tidy").status).toBe(0)
    expect(names()).toEqual([...Object.keys(kept), "andrei-dev-running.caddy"].sort())
  })

  it("does not take away the name of a preview that restarts meanwhile", async () => {
    const a = worktree("a", "one", ports[0]!)
    run(a, "up", ports[0]!)
    writeFileSync(join(a, ".astro/preview.json"), "")
    const tidy = spawn(join(a, "scripts/bay/preview.sh"), ["tidy"], { cwd: a, env: { ...env, SLOW: "0.6" } })
    const done = new Promise((exit) => tidy.on("exit", exit))
    await new Promise((later) => setTimeout(later, 300))
    record(a, ports[0]!)
    expect(run(a, "up", ports[0]!).status).toBe(0)
    await done
    expect(names()).toEqual(["andrei-dev-one.caddy"])
  })
})
