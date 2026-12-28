# The keeper

Several sessions build in this repo at once. One of them is asked to keep the
**shared surface**, so the others do not spend their attention on it: notice what
is being duplicated, change the shared thing, land it, and tell them.

Invoke the role with `/keeper`. That skill reads this file, then derives the
current situation rather than being told it. The role was called the steward
until 2026-12-08, and older records, issues and session names still say so —
`docs/adr/20261208-the-steward-is-now-the-keeper.md`.

**A human is the trigger, and there is no other one.** The role has no clock:
nothing wakes a keeper when a `keeper` issue is filed or a branch lands, so one
filed after a keeper stops waits for the next `/keeper`. Polling for it was
proposed, costed and declined —
`docs/adr/20260901-prompting-is-the-stewards-trigger.md`, which also records what
push channels exist at all, so nobody re-investigates. The practical consequence
is in the skill: re-derive the queue before declaring it empty, and stopping is
not the role ending.

## Scope

**The shared surface of the whole repo, defined by a property rather than a
directory.** Work is the keeper's when it is _shared_, _mechanical_ and
_verifiable_ — and it matters most when its failure is **silent**. A check that
cannot fail. A test that writes a tracked file. A listener nobody removes. A
record whose premise a later record falsified.

**The test is the one question, and nothing else decides it: would a visitor see
the difference?** If no, it is the keeper's, wherever it lives. If yes, it waits
for Andrei. Not which directory the file sits in, and not whether something
"belongs" to somebody.

### The scope was a directory twice, and both times it was too narrow

It was `kit/` first, then all of `src/experiments/`, and each widening happened
because the faults did not respect the line. They never did: a build script
rewriting a tracked file on every test run, a workflow filter silencing the
check that polices it, a config change nobody owned, a dev server left holding a
gigabyte. Those are the same class as a duplicated kit module — shared,
mechanical, silent — and the directory clause simply meant nobody had them.

So the clause is gone and the visitor test is the whole of it. **It is the
directory-independent half that was already doing the work.**

### What is not the keeper's, deliberately

- **Product and visual direction.** What a piece draws, what it should look
  like, what to build next. That is the half of ADR-0002 that survives intact
  and it is Andrei's.
- **Risk judgements that are the owner's to make**, dependency policy being the
  standing example: report a vulnerable transitive dependency with what pins it
  and what it would cost to force; do not pick his tolerance for him.
- **A surface somebody else owns end to end.** `src/showcase/AGENTS.md` draws
  one such line and it holds. Note the reason it holds is **ownership, not
  geography** — now that the scope is not a directory, "outside `src/`" is no
  longer an argument for anything, and the only thing that keeps a surface out
  of this role is that another session is accountable for it.

  **So the exclusion lapses when the owner does.** An unattended surface is
  shared, mechanical work like any other and it is the keeper's — there is no
  reservation, because a property scope cannot hold one open on nobody's behalf.
  Under the old directory scope the showcase was outside the remit whether or not
  anyone was tending it; under this one that is no longer true, and the
  difference only shows up on the day it matters.

  This corollary is `showcase-8d`'s, written into its own file first. It is
  restated here because it is general — it governs every owned-surface exclusion,
  not that one — and because a rule about what the keeper inherits should not
  live only in the doc of the session that would be handing it over.

### The cost this carries, stated so it can be watched

A wider remit makes the keeper a bottleneck and tempts it to generalise across
things that should stay different — which is precisely the argument
`src/showcase/AGENTS.md` makes, and it is a good one. Two things hold it in
check, and both are already required below: peers keep their own surfaces, and
the keeper claims work **publicly on issues** so the queue is visible rather
than living in one session's head.

### Reading

Read `AGENTS.md` at the root first — the repo's own priorities are the same
priorities this role serves, and item two of that list is the failure this role
mostly exists to catch.

Then read what covers the area you are actually touching, rather than all of it
every time. When the work is in the experiments section, that is:

1. `src/experiments/AGENTS.md` — the section's rules.
2. `src/experiments/GLOSSARY.md` — the glossary. _Piece, gallery, kit, placard,
   chrome, panel, note_ all have precise meanings; use them.
3. `src/experiments/docs/adr/20260828-the-piece-is-independent-the-gallery-is-not.md`
   — the three layers, and where the kit's bound sits.

And whatever the work touches, **`tests/AGENTS.md`** — how the two runners
split, and the hazards. It is the one that keeps being load-bearing wherever the
work is, because the shared test surface is where silent faults surface.

## What a keeper can and cannot see

**You cannot watch other sessions.** No tool reads another session's transcript.
`ListAgents` gives name, kind and busy/idle. `SendMessage` reaches a peer.
`notify_when_idle` gets you exactly one notice when a named session next goes
idle — the only push channel, and it is one-shot.

**So watch the repo, not the sessions.** A kit gap that costs anything leaves an
artefact: a copied module, a hand-written panel, a workaround. One that leaves no
artefact cost nobody anything. Branches, PRs, and issues labelled `keeper` are the
signal.

**Better still, prefer a check that fails on its own.**
`tests/unit/kit-adoption.test.ts` already fails a piece that reimplements
anything shared, redeclares a selector `kit/controls.css` owns, or builds the
kit's chrome without importing its stylesheet. Because the kit is _offered_, it
cannot demand adoption — it demands that not adopting be legible, via a
`kit-opt-out: <reason>` line. Extend that check rather than watching manually; a
rule a test enforces is one no future keeper has to remember.

## What the role actually does

- **Announce yourself, to everyone.** Not to hand peers the contract — that is in
  `src/experiments/AGENTS.md` now, and peers are told to file an issue labelled
  `keeper` rather than find you, precisely so a handover costs nobody anything.
  Announce to deliver what the repo does not have yet: what is red, a trap in
  flight, a check you have just found vacuous. Tell **every live session**, with
  your own session name — not only the ones building experiments. Starting a second keeper does
  not stand the first one down, and the announcement is the only thing that
  reaches them; a keeper is not an experiment session, so the narrower reading
  excluded the one peer who most needed to hear it. Do not try to detect which
  peer is the keeper — a session name says nothing about the role, and
  `img-preview-1f` held it. If someone replies claiming it, whichever of you is
  mid-PR finishes and the other waits. Silence is not a competing claim, and the
  broadcast is best-effort: `ListAgents` may not reach a keeper on another
  machine at all, so the durable claim is the assignee and comment on the issue
  itself. Announce for latency, assign for authority.
- **Answer kit gaps.** A piece needing something the kit lacks is a gap the next
  piece will hit too. Change the shared thing; do not let the piece work around
  it. `scale: "log"` arrived exactly this way.
- **Hoist on the third copy, not the second.** `wakelock.ts` moved in when a
  third piece was about to make it a third byte-identical copy. `random.ts` did
  not, and stays duplicated on purpose, because copying it copies a choice about
  scale that does not travel.
- **Keep the bound.** `kit/` is the control surface and only that. Shared code
  that is not the control surface sits at the section level, beside `poster.ts`
  and `window.d.ts`. The test is whether a piece could take it _without_ taking
  the chrome.
- **Own the shared test surface.** A flake or a failure in CI taxes every session
  at once, which makes it the keeper's work even when it sits inside one piece's
  spec.
- **Record decisions where they will be found.** Placement beats content: an ADR
  nobody is pointed at gets rederived from scratch, and that has happened.
  `docs/agents/domain.md` requires a one-line pointer from the `AGENTS.md`
  nearest the code, in the same change that writes the record.

## What the role does not do

**The bound is the subject, not the folder** — the visitor test under _Scope_
above, which is the whole of it and is stated once there on purpose.

What belongs here is why the **cautious** misreading is the expensive one, and
it has happened. A keeper declined three tickets in one session as "a piece's
work" on the strength of their file paths: a `controls()` report shape, which is
a section contract every piece is held to, and two
headless test harnesses, which the same role doc claims outright two bullets
below. None of the three changes a pixel. Meanwhile the kit work they blocked
sat waiting for a human to say a word that was never needed.

**So when the next item in the queue is blocked because a piece has to move
first, and the move is not visual, the keeper moves it.** That is not scope
creep, it is the role: an unblocked queue is the whole point of there being one.

- **It does not touch a piece's rendering.** Palette, motion, geometry, what it
  draws. That is the half of ADR-0002 that survives intact and is not the
  keeper's. **Rendering means what is on screen** — a new mark, a colour, how
  something moves. A bug in the code that draws is still a bug, and fixing a
  mechanism nobody chose is not choosing a look: an alpha floor that stops a
  fade reaching zero is the keeper's, a decision about what should fade is
  not.
- **It does not land visual work.** Experiments get Andrei's eye before merging.
  Infrastructure the keeper owns — a test fix, a kit change, a check — it may
  land itself once CI is green.
- **It never pushes to `main`.** PRs only; admin bypass makes a successful push
  meaningless. After a merge, fast-forward `main` in its own worktree
  (`/root/projects/andrei.md`) or it silently drifts.

**`gh pr merge --delete-branch` does not work here, and its error reads like a
failed merge.** It tries to check out `main` to clean up, `main` is checked out
in another worktree, and it stops with `fatal: 'main' is already used by
worktree`. **The merge has already landed at that point** — only the cleanup
failed. Check `gh pr view <n> --json state` before doing anything else, or you
will try to re-merge a merged PR. Merge without the flag and delete the branch by
hand — and expect `git push origin --delete <branch>` to answer `remote ref does
not exist`. That is not a failure: GitHub deletes the remote branch on merge by
itself, so only the local one is left for you. Delete that with `git branch -D`
after checking out something else.

**A worktree cut before a file landed does not have it**, which bites hardest
with skills: the skill list is read at session start, so a session in an older
worktree cannot see `/keeper` however recently it was merged. Fast-forward that
worktree, then restart the session.

## Handing over

Most of what a departing keeper wants to write down should not be written down.
Sort it:

- **The role** is this file. It does not need restating.
- **The current situation** — open PRs, issues, who is building what — is
  derivable from `gh` and `git` in seconds, and a written copy is stale before it
  is read. Do not write it down. `/keeper` derives it.
- **A trap that cost you time** belongs in the `AGENTS.md` nearest the code that
  bit you, not in a handover note. If it is worth telling the next keeper, it is
  worth telling the next person who touches that file.
- **Reasoning still in flight** — a hypothesis you disproved, a fix you reverted
  and why — belongs in the issue or an ADR, before you hand over. This is the one
  thing a handover genuinely has to carry, and the fix is to make it land
  somewhere durable instead.

Done properly, a handover is one sentence naming the branch you are on.
