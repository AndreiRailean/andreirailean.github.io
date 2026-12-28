# Wrapping up in this repo

The global `/wrap-up` skill runs the wrap-up. It reads this file at its step 0
and adds what is here to its own steps; the sections below are numbered to
match them. This file holds only what is particular to this repo: its servers,
its build output, its two checkouts, and the lines its report adds.

**Most of what a session leaves behind here, it did not choose to start.** The
audit that first produced a wrap-up found a preview server nobody chose to run —
`pnpm run posters` had started one as a side effect and left it up by design —
and a merged branch that `git branch -d` refused to delete because its upstream
ref was stale. Leftovers announce themselves rather than wait for a wrap-up:
`.astro/dev.json` and `.astro/preview.json` name a pid, and `kill -0` says
whether it is alive.

## 1. Background work

The global `ledger.sh procs` lists processes whose working directory is inside
this worktree. A test or build started with its working directory elsewhere
does not show there, so look by name as well:

```bash
ps -eo pid,etime,args | grep -E "[p]laywright|[v]itest|[a]stro (build|preview|dev)"
```

Stop only what is yours, and report the rest with its worktree: it may be
another worktree's suite mid-run. Node here shows as `MainThread` to `ps -C`,
so match on arguments, never on the process name.

## 2. Servers

```bash
for f in dev preview; do [ -s ".astro/$f.json" ] && echo "$f: $(cat .astro/$f.json)"; done
```

**The discriminator is the port, and it needs no flag:**

- A preview on **this worktree's derived review port** is the one Andrei
  reviews on. **If he asked for the wrap-up, stop it**: "if i ask for a wrap-up
  it means we can stop the preview server" (2026-10-02). If you are wrapping up
  on your own initiative, the review may still be going: leave it, and say so.
  `pnpm run preview` prints that port; `tests/support/review-port.ts` derives
  it.
- A server on **any other port** is a script's leftover — `pnpm run posters`
  and the browser suite (`pnpm run test:browser`, `test:affected browser`, or
  `playwright test` directly) all build and leave a preview running
  deliberately, so the next run skips the start. Nothing records it: the
  script picks the port, so neither the ledger nor a search for the port
  finds it. Tie it to this session by the run instead:
  `ledger.sh mentions 'posters'`, `'test:browser'`, `'test:affected'` or
  `'playwright test'`, and compare the call's time with the server's
  `startedAt` in `.astro/preview.json`. One that a call of yours started is
  yours: stop it.

```bash
pnpm exec astro preview stop
pnpm exec astro dev stop
```

Both act on `.astro/*.json` inside the checkout you are in, so they are safe in
your own worktree and are **never** the way to tidy another one. Both are no-ops
when nothing is running.

The preview **bridge** (`scripts/bridge-sidecar.ts`, `.astro/bridge.json`) needs
nothing of its own: it exits thirty seconds after this worktree's preview is
gone and removes its state as it goes. A `bridge.json` naming a dead pid is a
corpse from a kill, harmless, and `bridgePort()` already reads it as no bridge.
`.astro/bridge.jsonl` is the log he may still want read; leave it.

**Done when:** the loop above prints nothing, or only a preview left up for a
review you can name, or one no call of this session's started, reported with
its port.

## 3. Build output and runners nobody published

**Builds are left, and named.** `dist/`, `.runners/` and
`public/showcase/embed.js` are gitignored build output that the next build
writes back, so they are not removed: name them on the report's
`build output:` line instead. `dist/` is also what a preview serves, read off
disk on every request (`scripts/preview.ts`), so deleting it under a preview
left up for review blanks his page.

`pnpm run runners`, which every build, preview, poster capture and test run
calls, writes each piece's current build into `.runners/`, and copies a build
into the store, `public/showcase/runners/`, only when something names it.

**So an untracked runner in the store is a publish nobody committed.** Naming a
runner — a wall entry, a page, an embed — is what makes it wanted, and
committing it is what publishes it. The loop below reports those. It also
deletes an untracked runner nothing names, which only a build from before
2026-11-06 leaves, when builds still went into the store: they piled up,
sixteen in one worktree after one day, and clearing them by pattern there once
deleted published runners. It decides by searching every file in the worktree
— tracked, with its uncommitted edits, and untracked — for the runner's
filename, never by a glob over the directory.

```bash
for f in $(git ls-files --others --exclude-standard public/showcase/runners/); do
  name=$(basename "$f")
  if git grep -qF "$name" -- ':!public/showcase/runners/' ||
    git ls-files --others --exclude-standard -z -- ':!public/showcase/runners/' |
      xargs -0 -r grep -lF "$name" 2>/dev/null | grep -q .; then
    echo "NAMED BUT UNPUBLISHED: $f — commit it, or stop naming it"
  else
    rm -- "$f"
  fi
done
```

**The last `grep -q .` is load-bearing.** With no untracked files, `xargs -r`
runs nothing and exits 0, so testing its status reads every runner as named and
deletes none. The first draft did that, and was caught by un-naming a runner and
watching it survive.

**A `NAMED BUT UNPUBLISHED` line means the work is not finished**, not that
something needs cleaning. Commit the runner with whatever names it, or report it
if that is not yours to do. `tests/unit/showcase-runners.test.ts` catches the
same thing once the naming is committed.

**Untracked only, and this worktree only.** A tracked runner is published and is
never deleted, edited or renamed — `pnpm run prune` is the only tool for those,
and it is not part of closing. This loop is also what makes the report's
unfiltered tree count reachable: a session once filtered
`public/showcase/runners/` out of `git status --porcelain`, reported "0
changes", and called itself ready to close over sixteen untracked runners.

**Look inside `.scratch/`.** It is gitignored, so `git status` never shows it,
and the ignored-files listing folds it into one `!! .scratch/` line. Probes,
dumps and logs pile up there across a long session, and the browser suite
writes its output to `.scratch/playwright`. List it (`ls -la .scratch`) and
ask `ledger.sh mentions` about each entry: what a call of yours made is yours
to remove, by exact path. On 2026-11-07 a wrap-up reported fifty of its own
files there as another session's because it did not remember making them.

## 4. Git

- **The main checkout** is `/root/projects/andrei.md`. Its `node_modules` is
  production-only on purpose, so when a fast-forward there moves
  `pnpm-lock.yaml`, run `pnpm install --prod --frozen-lockfile` in it.
- **A worktree moved onto a newer lockfile** needs `pnpm install`, because
  installed packages do not follow the lockfile
  (`docs/agents/upgrading-dependencies.md`).
- **The worktree you are in** is herdr's, not yours to remove.
- **Sweeping branches whose remote is gone** touches every session's work, so
  it is Andrei's call.

## 5. Captures

Two captures here are more specific than the global table:

- A defect or gap no visitor would see is an issue labelled `keeper`; one a
  visitor would see is an issue without it.
- A finding about how this repo is worked on goes in a check if one can hold
  it, else in the `AGENTS.md` nearest the code it concerns.

## The report

On the global `servers:` line, a preview left up names the review port it is
on. Add these lines:

```
build output: dist/, .runners/, public/showcase/embed.js left (the next build rewrites them)
untracked runners: 0 | named but unpublished: <paths>
```
