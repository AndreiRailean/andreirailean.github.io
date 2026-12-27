import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"

/**
 * The copies at home (`docs/agents/bay.md`) keep apart, and go once merged.
 *
 * Both failures are quiet: a branch whose address comes out as the main copy's
 * replaces it, and a sweep that finds nothing reads like one with nothing to
 * find. So this runs `lib.sh` and `sweep.sh` themselves. `ssh` is a stub that
 * runs the command here, on a scratch folder in place of the guest's, and `site`
 * and `gh` are stubs that answer from files.
 */
const root = resolve(import.meta.dirname, "../..")
const lib = join(root, "scripts/bay/lib.sh")
const scratch = mkdtempSync(join(tmpdir(), "bay-"))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

const call = (fn: string, arg: string) =>
  execFileSync("bash", ["-c", `. "${lib}"; ${fn} "$1"`, "_", arg], { encoding: "utf8" }).trim()
const hostOf = (branch: string) => call("host_of", call("name_of", branch))
const main = call("host_of", "")

describe("the addresses", () => {
  it("gives main and a branch the ones Andrei asked for", () => {
    expect(main).toBe("andrei.bay.siter.au")
    expect(hostOf("melting")).toBe("andrei-melting.bay.siter.au")
    expect(hostOf("feat/Bay_branches")).toBe("andrei-feat-bay-branches.bay.siter.au")
  })

  it("never gives a branch the main copy's", () => {
    for (const branch of ["Main", "main/", "-", "é", "main-"]) expect(hostOf(branch)).not.toBe(main)
  })

  it("keeps a long branch inside the 63 characters DNS allows, and apart from its neighbour", () => {
    const long = "feat/".padEnd(120, "x")
    expect(hostOf(long).split(".")[0]!.length).toBeLessThanOrEqual(63)
    expect(hostOf(`${long}1`)).not.toBe(hostOf(`${long}2`))
  })

  it("is spelled out in lib.sh and in no other script", () => {
    const code = (file: string) =>
      readFileSync(join(root, "scripts/bay", file), "utf8")
        .split("\n")
        .filter((line) => !line.trim().startsWith("#"))
        .join("\n")
    expect(code("lib.sh")).toContain('.bay.siter.au"')
    for (const file of readdirSync(join(root, "scripts/bay")).filter((name) => name !== "lib.sh"))
      expect(code(file), file).not.toContain("siter.au")
  })
})

describe("the sweep", () => {
  const bin = join(scratch, "bin")
  const copies = join(scratch, "copies")
  const sites = join(scratch, "sites")
  const MADE = Date.parse("2026-12-27T10:00:00Z") / 1000
  // The lock is in the clone's git folder; this keeps the test off the real one.
  const gitDir = join(scratch, "git")
  execFileSync("git", ["init", "-q", "--bare", gitDir])
  const stub = (name: string, body: string) => writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`, { mode: 0o755 })

  mkdirSync(bin)
  stub(
    "ssh",
    `while [ "$1" = -o ]; do shift 2; done
shift
[ -z "$DOWN" ] || exit 255
command="$*"
exec bash -c "\${command//\\/var\\/lib\\/bay-copies/${copies}}"`,
  )
  // As the real one: it removes a section only when given that section's code.
  stub(
    "site",
    `file="${sites}/$2"
[ -f "$file" ] || exit 1
case $1 in
show) cat "$file" ;;
remove) [ "$3" = "$(sha256sum < "$file" | cut -c 1-8)" ] && rm "$file" ;;
esac`,
  )
  stub(
    "gh",
    `[ "$1 $2 $3 $4 $5" = "pr list --state merged --head" ] && cat "${scratch}/prs/\${6//\\//_}" || exit
[ -z "$REDEPLOYED" ] || echo ${MADE + 60} | tee ${copies}/*/at >/dev/null`,
  )

  function copy(branch: string, prs?: { mergedAt: string; isCrossRepository?: boolean }[]) {
    const name = branch === "main" ? "" : call("name_of", branch)
    const [host, page] = [call("host_of", name), call("page_of", name)]
    mkdirSync(join(copies, host), { recursive: true })
    for (const [file, text] of Object.entries({ branch, page, at: MADE }))
      writeFileSync(join(copies, host, file), `${text}\n`)
    writeFileSync(join(sites, page), `${call("section_of", name)}\n`)
    if (prs)
      writeFileSync(
        join(scratch, "prs", branch.replaceAll("/", "_")),
        JSON.stringify(prs.map((pr) => ({ isCrossRepository: false, ...pr }))),
      )
    return { up: () => [existsSync(join(copies, host)), existsSync(join(sites, page))], page }
  }
  const sweep = (env: Record<string, string> = {}) =>
    spawnSync(join(root, "scripts/bay/sweep.sh"), {
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GIT_DIR: gitDir, DOWN: "", REDEPLOYED: "", ...env },
      encoding: "utf8",
    })

  beforeEach(() => {
    for (const dir of [copies, sites, join(scratch, "prs")]) {
      rmSync(dir, { recursive: true, force: true })
      mkdirSync(dir)
    }
  })

  it("takes down a branch merged since its copy was made, and leaves the others up", () => {
    const after = { mergedAt: "2026-12-27T11:00:00Z" }
    const merged = copy("feat/done", [after])
    const others = [
      // A branch called main elsewhere can have merged; the main copy never goes.
      copy("main", [after]),
      copy("local-only", []),
      copy("goes-on", [{ mergedAt: "2026-12-27T09:00:00Z" }]),
      copy("same-name-in-a-fork", [{ ...after, isCrossRepository: true }]),
    ]
    expect(sweep().status).toBe(0)
    expect(merged.up()).toEqual([false, false])
    for (const other of others) expect(other.up()).toEqual([true, true])
  })

  it("keeps a copy it cannot ask GitHub about, says so, and still takes down the next", () => {
    const unknown = copy("a-unknown")
    const merged = copy("b-done", [{ mergedAt: "2026-12-27T11:00:00Z" }])
    const run = sweep()
    expect(run.status).toBe(1)
    expect(run.stderr).toContain("a-unknown")
    expect(unknown.up()).toEqual([true, true])
    expect(merged.up()).toEqual([false, false])
  })

  it("keeps a copy that was put up again while it was asking", () => {
    const again = copy("again", [{ mergedAt: "2026-12-27T11:00:00Z" }])
    sweep({ REDEPLOYED: "1" })
    expect(again.up()).toEqual([true, true])
    // The same copy goes when nobody touched it, so the line above is not vacuous.
    copy("again", [{ mergedAt: "2026-12-27T11:00:00Z" }])
    sweep()
    expect(again.up()).toEqual([false, false])
  })

  it("leaves another project's section on the proxy alone", () => {
    const merged = copy("taken", [{ mergedAt: "2026-12-27T11:00:00Z" }])
    writeFileSync(join(sites, merged.page), "# siter/shop: the shop\n")
    expect(sweep().status).toBe(1)
    expect(merged.up()[1]).toBe(true)
  })

  it("says so when the guest does not answer", () => {
    copy("done", [{ mergedAt: "2026-12-27T11:00:00Z" }])
    const run = sweep({ DOWN: "1" })
    expect(run.status).toBe(1)
    expect(run.stderr).toContain("could not reach")
  })

  it("is what git runs after a merge", () => {
    expect(readFileSync(join(root, ".githooks/post-merge"), "utf8")).toMatch(/^scripts\/bay\/sweep\.sh/m)
  })
})
