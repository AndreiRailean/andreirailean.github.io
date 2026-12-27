import { spawnSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

/**
 * The main copy at home follows `main` (`scripts/bay/follow.sh`).
 *
 * It works in the background, where a failure has nobody to tell, so this makes
 * real merges in a scratch clone that has the real hook. Only the ends are
 * stubs: `pnpm run bay main` writes the commit it was run on to a file, `curl`
 * reads that file back, and `ssh` finds nobody home, which quiets the sweep.
 */
const root = resolve(import.meta.dirname, "../..")
let scratch: string, origin: string, clone: string, env: NodeJS.ProcessEnv
const at = (...path: string[]) => join(scratch, ...path)
const read = (file: string) => (existsSync(file) ? readFileSync(file, "utf8").trim() : "")

function run(cwd: string, command: string, ...args: string[]) {
  const done = spawnSync(command, args, { cwd, env, encoding: "utf8", timeout: 20_000 })
  if (done.status !== 0) throw new Error(`${command} ${args.join(" ")}: ${done.stderr}`)
  return done
}
const head = (dir: string) => run(dir, "git", "rev-parse", "--short=12", "HEAD").stdout.trim()

/** Main moves on at the origin, and the clone takes it in. */
function merge() {
  run(origin, "git", "commit", "-q", "--allow-empty", "-m", "more")
  run(clone, "git", "fetch", "-q")
  return run(clone, "git", "merge", "-q", "--ff-only", "origin/main").stderr
}
const served = () => read(at("revision"))
const deploys = () => read(at("deploys")).split("\n").filter(Boolean)

async function until(what: string, passes: () => boolean) {
  for (let i = 0; i < 200; i++) {
    if (passes()) return
    await sleep(50)
  }
  throw new Error(`never: ${what}. The log: ${read(join(clone, ".git/bay-main.log"))}`)
}
const idle = () => spawnSync("flock", ["-n", join(clone, ".git/bay-main.lock"), "true"]).status === 0
/** The run that a merge started has written its log, and has ended. */
const ended = () => until("the run ended", () => existsSync(join(clone, ".git/bay-main.log")) && idle())

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "bay-follow-"))
  origin = at("origin")
  clone = at("clone")
  // Without the variables git gives a hook: the pre-push hook runs these tests.
  env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")))
  Object.assign(env, { PATH: `${at("bin")}:${env.PATH}`, XDG_CACHE_HOME: at("cache"), GIT_CONFIG_GLOBAL: "/dev/null" })
  for (const who of ["AUTHOR", "COMMITTER"])
    Object.assign(env, { [`GIT_${who}_NAME`]: "t", [`GIT_${who}_EMAIL`]: "t@example.com" })

  for (const dir of ["bin", "cache", "origin"]) mkdirSync(at(dir))
  const stub = (name: string, body: string) => writeFileSync(at("bin", name), `#!/bin/bash\n${body}\n`, { mode: 0o755 })
  stub("ssh", "exit 255")
  stub("curl", `[ "\${!#}" = https://andrei.bay.siter.au/REVISION ] && cat ${at("revision")}`)
  stub(
    "pnpm",
    `[ "$*" = "run bay main" ] || exit 0
git rev-parse --short=12 HEAD >> ${at("deploys")}
ps -o sid=,pgid= $$ > ${at("ids")}
# A build can leave a process behind, which must not hold up the next update.
sleep 15 </dev/null >/dev/null 2>&1 &
while [ -e ${at("busy")} ]; do sleep 0.05; done
[ ! -e ${at("broken")} ] || { echo "the build broke"; exit 1; }
[ ! -e ${at("overtaken")} ] || exit 4
# As deploy.sh: it takes origin/main as it is now, or nothing.
git fetch -q origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || exit 1
echo "$(git rev-parse --short=12 HEAD) 2026-12-27T10:00:00Z 1" > ${at("revision")}
[ ! -e ${at("half")} ] || { echo "the files are up, and Caddy is not"; exit 1; }`,
  )

  cpSync(join(root, "scripts/bay"), join(origin, "scripts/bay"), { recursive: true })
  cpSync(join(root, ".githooks/post-merge"), join(origin, ".githooks/post-merge"))
  run(origin, "git", "init", "-q", "-b", "main")
  run(origin, "git", "add", ".")
  run(origin, "git", "commit", "-q", "-m", "first")
  run(scratch, "git", "clone", "-q", origin, clone)
  run(clone, "git", "config", "core.hooksPath", ".githooks")
})

afterEach(async () => {
  rmSync(at("busy"), { force: true })
  await until("everything here stopped", idle)
  rmSync(scratch, { recursive: true, force: true })
})

describe("the main copy", () => {
  it("is updated after a merge, which does not wait for it", async () => {
    writeFileSync(at("busy"), "")
    // Returns while the deploy is held, or `run` times out.
    merge()
    await until("the deploy started", () => deploys().length === 1)
    expect(served()).toBe("")
    rmSync(at("busy"))
    await ended()
    expect(served()).toContain(head(origin))
    // The checkout it built in is gone, and git has forgotten it.
    expect(readdirSync(at("cache"))).toEqual([])
    expect(run(clone, "git", "worktree", "list").stdout.trim().split("\n")).toHaveLength(1)
  })

  it("leaves another session's worktree known to git while its folder is away", async () => {
    run(clone, "git", "worktree", "add", "-q", "--detach", at("theirs"))
    renameSync(at("theirs"), at("moved"))
    merge()
    await ended()
    renameSync(at("moved"), at("theirs"))
    expect(head(at("theirs"))).toBeTruthy()
  })

  it("is left alone when it is at main already", async () => {
    merge()
    await ended()
    expect(deploys()).toHaveLength(1)
    rmSync(join(clone, ".git/bay-main.log"))
    run(clone, ".githooks/post-merge")
    await ended()
    expect(deploys()).toHaveLength(1)
  })

  it("takes in a merge made while it was updating", async () => {
    writeFileSync(at("busy"), "")
    merge()
    await until("the deploy started", () => deploys().length === 1)
    const said = merge()
    rmSync(at("busy"))
    await until("the newer one is up", () => served().startsWith(head(origin)))
    // One still going is not one that failed.
    expect(said).not.toContain("failed")
  })

  it("takes in what lands on GitHub while it was updating", async () => {
    writeFileSync(at("busy"), "")
    merge()
    await until("the deploy started", () => deploys().length === 1)
    run(origin, "git", "commit", "-q", "--allow-empty", "-m", "merged elsewhere")
    rmSync(at("busy"))
    await ended()
    expect(served()).toContain(head(origin))
  })

  it("is updated from a branch's worktree too, even one that is deleted meanwhile", async () => {
    run(clone, "git", "worktree", "add", "-q", "-b", "feat/x", at("branch"))
    run(at("branch"), "git", "commit", "-q", "--allow-empty", "-m", "mine")
    run(origin, "git", "commit", "-q", "--allow-empty", "-m", "more")
    run(clone, "git", "fetch", "-q")
    writeFileSync(at("busy"), "")
    run(at("branch"), "git", "merge", "-q", "--no-edit", "origin/main")
    rmSync(at("branch"), { recursive: true })
    await until("the deploy started", () => deploys().length === 1)
    rmSync(at("busy"))
    await ended()
    expect(deploys()).toEqual([head(origin)])
    expect(served()).toContain(head(origin))
    // It got to its end, or the next merge would call it failed.
    expect(read(join(clone, ".git/bay-main.log"))).toContain(`the main copy is at ${head(origin)}`)
    expect(readdirSync(at("cache"))).toEqual([])
  })

  it("says at the next merge that an update failed, once, and tries again", async () => {
    writeFileSync(at("broken"), "")
    expect(merge()).not.toContain("failed")
    await ended()
    // The same commit would only fail again.
    expect(deploys()).toHaveLength(1)
    expect(served()).toBe("")

    rmSync(at("broken"))
    const said = merge()
    expect(said).toContain("the last update of the main copy at home failed")
    expect(read(join(clone, ".git/bay-main.failed.log"))).toContain("the build broke")
    await until("the next one is up", () => served().startsWith(head(origin)))
    await ended()
    expect(merge()).not.toContain("failed")
  })

  it("says so of one that was killed as well, and clears what it left", async () => {
    writeFileSync(at("busy"), "")
    merge()
    await until("the deploy started", () => read(at("ids")) !== "")
    const [script, deploy] = read(at("ids")).split(/\s+/).map(Number)
    process.kill(script!, "SIGKILL")
    process.kill(-deploy!, "SIGKILL")
    await until("it is dead", idle)
    expect(readdirSync(at("cache"))).toHaveLength(1)
    rmSync(at("busy"))
    expect(merge()).toContain("failed")
    await until("the next one is up", () => served().startsWith(head(origin)))
    await until("its checkout is gone", () => readdirSync(at("cache")).length === 0)
  })

  it("gets past a checkout that a killed run had only half made", async () => {
    merge()
    await ended()
    // What git leaves when it is killed while adding one: known, locked, and empty.
    const work = join(
      at("cache"),
      /^[+ ]*work=.*\/(andrei\.md-bay-)/m.exec(read(join(clone, "scripts/bay/follow.sh")))![1]!,
    )
    const id = spawnSync("sha256sum", { input: realpathSync(join(clone, ".git")), encoding: "utf8" }).stdout.slice(0, 8)
    run(clone, "git", "worktree", "add", "-q", "--lock", "--reason", "initializing", "--detach", `${work}${id}`)
    rmSync(`${work}${id}`, { recursive: true })
    mkdirSync(`${work}${id}`)
    merge()
    await until("the next one is up", () => served().startsWith(head(origin)))
  })

  it("does not take the new commit being up for a deploy that finished", async () => {
    writeFileSync(at("half"), "")
    merge()
    await ended()
    expect(served()).toContain(head(origin))
    rmSync(at("half"))
    // Main is where it was, and the update is made again.
    const again = run(clone, ".githooks/post-merge").stderr
    expect(again).toContain("failed")
    await until("it was made again", () => deploys().length === 2)
    await ended()
    expect(run(clone, ".githooks/post-merge").stderr).not.toContain("failed")
  })

  it("does not call it failed when a later deploy took over", async () => {
    writeFileSync(at("overtaken"), "")
    merge()
    await ended()
    expect(merge()).not.toContain("failed")
  })

  it("gives up on a deploy that hangs, and says so at the next merge", async () => {
    // The real limit is ten minutes; this one is a second.
    const script = join(origin, "scripts/bay/follow.sh")
    const short = readFileSync(script, "utf8").replace("timeout -k 10 600", "timeout -k 1 1")
    expect(short).toContain("timeout -k 1 1 ")
    writeFileSync(script, short)
    run(origin, "git", "commit", "-qam", "a shorter limit")
    writeFileSync(at("busy"), "")
    merge()
    await until("the deploy started", () => deploys().length === 1)
    await ended()
    rmSync(at("busy"))
    expect(merge()).toContain("failed")
    await until("the next one is up", () => served().startsWith(head(origin)))
  })
})
