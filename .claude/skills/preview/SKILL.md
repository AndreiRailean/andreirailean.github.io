---
name: preview
description: Put the site in front of Andrei in a browser and manage the preview server's lifecycle. Use whenever there is something visual to approve — a new or changed experiment, a page, a poster, a layout — before asking whether it is right, and whenever he asks to see, preview, review or look at anything. Also use when deciding whether to stop a preview, or when a build warns that somebody is reviewing.
---

# Show Andrei the work

## Contents

- The one command
- The loop
- The address is his bookmark
- Do not build while he is looking
- What is on his screen: the bridge
- Stopping it
- Never `astro dev` for this

**He approves what he sees in a browser, not what you describe.** Nearly
everything in this repo ends at a visual judgement he makes, so putting the work
on screen is part of finishing it — not a favour to ask for.

Do not wait to be asked. When you have something visual that needs his verdict,
build it, hand him the URL, and say what to look at.

## The one command

```bash
pnpm run preview
```

It builds and serves, prints the addresses, and takes about ten seconds. Give
him **the named one first**, `https://andrei-dev-BRANCH.bay.siter.au`, which has no
port to remember and works at home. The LAN and tailscale ones with a port are the
same preview, and tailscale is the one for when he is out. Never `localhost`, which
he cannot open, because this runs on a VM and his browser is elsewhere.

Then say **what changed and what to look for**. A URL on its own makes him hunt.

## The loop

He reviews a _state_, not a stream. There is no HMR and that is the point.

1. `pnpm run preview` → give him the URL.
2. He looks, and gives feedback. Ask follow-up questions if the verdict is
   ambiguous. Agree what to change.
3. **Go back to work.** Build again when there is something new to see.
4. `pnpm run build:quick` → tell him to reload. **The URL does not change.**

Step 4 is the whole reason this is cheap: a rebuild takes four seconds and does
**not** restart the server, so his tab and his bookmark keep working.

## The address is his bookmark

The name comes from the branch, and the port from the worktree's path. Both are
**stable** — the same across rebuilds, restarts and sessions — so he can bookmark
one address per branch and have several pieces on screen at once. Do not try to change it, and
do not hand him a different one; read it back from what `pnpm run preview`
prints, which comes from `.astro/preview.json` rather than from an assumption.

When it says **No name for this preview**, the reason follows: the proxy at home did
not answer, or another worktree's running preview has the name because the two
branches come out the same (`a/b` and `a-b`). The addresses with a port still work,
so hand him those. The name goes by itself about thirty seconds after the preview
stops. How it works is in `docs/agents/bay.md`.

## Do not build while he is looking

`astro build` clears `dist/` before writing it, so a rebuild blanks his page for
a couple of seconds and then serves him something different. If he reloads in
that window he sees a 404 and reports the work as broken.

So: **previews happen when you are not building.** If the browser suite warns
that a preview is serving the review port, that warning is telling you somebody
is mid-review — finish the run and tell him to reload, or wait.

## What is on his screen: the bridge

`pnpm run preview` also starts a **bridge**: every preview page posts what it is
showing to `.astro/bridge.jsonl` — the scene whenever it changes, the window and
DPR, and under `?trace=1` an event trace with an overlay. So his screen is
something you can read instead of something he has to describe (#305).

- **"Save what I have on screen as preset X"** → `pnpm run bridge state <piece>`
  prints the scene as a preset object. Add it to that piece's `presets.ts` under
  his label, with **`seed: "roll"`** in place of the seed it prints unless he
  wants that exact arrangement kept: a rolling preset gets a fresh arrangement
  on every load, which is what he asked for on 2026-11-06. A number pins it. Check the time it prints: it is his last change, and an old one
  means the tab you want is not the one that posted.
- **"It does something odd when I…"** → give him the page with `?trace=1`, ask
  him to do it, then `pnpm run bridge trace <piece>`. This found #303's cause
  where every headless reproduction had failed.
- `pnpm run bridge` follows everything as it arrives.

**It never deploys, and that is held by checks rather than by care.** A build
only carries the client while the bridge is running, `pnpm run build` sets
`NO_BRIDGE`, and it ends with a scan of `dist/` that fails on the client's
marker (`tests/unit/preview-bridge.test.ts`). The bridge stops itself thirty
seconds after the preview does, so it needs no stopping of its own. Pages driven
by the browser suite post nothing unless the address has `?bridge=1`.

## Stopping it

A preview is about 179 MB, against roughly 1.2 GB for `astro dev`. It is cheap
enough to leave up, and a running one is meaningful: it is how anything else
knows a review is in progress.

**Stop it when the review is genuinely over**, not when your turn ends — he may
still be looking:

```bash
pnpm exec astro preview stop
```

That acts on `.astro/preview.json`, which is per-worktree. So it is safe to run
in your own checkout without checking on anyone, and it is **never** the right
way to tidy up another worktree's server.

`/wrap-up` does this alongside everything else a session leaves behind, and knows
the difference that matters: a preview on **this worktree's derived review port**
may have somebody looking at it, while one on any other port is a script's
leftover and safe to stop.

## Never `astro dev` for this

It costs seven times the memory, and it is not the artefact that deploys. It has
also shown him stale work and had him report correct code as broken — a content
store frozen at server startup, and an `_image` URL cached for a year that
cannot change when a poster is recaptured. A build has neither problem.

`pnpm run dev` still exists for a human who wants HMR. It is not the path for
showing him anything.

Full reasoning, with the measurements:
`docs/adr/20260912-previews-and-tests-run-against-a-static-build.md`, and the
"The server the browser suite drives" section of `tests/AGENTS.md`.
