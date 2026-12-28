# Experiments — shared notes

Each experiment is a full-page programmed graphic.

**A panel row that can do nothing is disabled in place, never hidden.** A kit
control's `inert`, and a governed group whose governor is off, both dim and
disable the row; hiding made the bottom-anchored panel jump on every switch.
See `docs/adr/20260928-an-inert-control-is-disabled-not-hidden.md`.
A boxed panel (`boxes` in `CHROME`) never scrolls, and a folded box is the
viewer's, kept in browser storage and never in the address —
`docs/adr/20260929-a-panel-in-boxes-folds-are-the-viewers.md`.

## A piece is a library behind three files

**The frame is common; what a piece draws is its own.** Every piece is wired
into one page, one chrome, one boot and one console handle, and supplies:

| File          | Answers                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------ |
| `settings.ts` | what parameters are allowed — schema, ranges, `normalizeSettings`, `CONTROLS`, the URL codec, `REGISTRY`, `CHROME` |
| `presets.ts`  | which points in that space are named — `PRESETS`, the first of them the primary                                    |
| `runner.ts`   | how a point becomes pixels — `start` for the live page, `mount` for a frozen showcase runner                       |

`gallery/boot.ts` is handed those three by the piece's `Piece.astro` and wires
the landing, the chrome, the theme, `window.experiment` and the escape hatches
from them. There is no `page.ts`, `api.ts` or `reroll.ts` in a piece.
**`CHROME`**, in `settings.ts`, is the piece's side of that as data — its name
and canvas, how a scene tints the document, which bar buttons call which verb,
the console banner, and which query parameters reach a verb. Its type is
`Chrome` in `piece.ts`. **A piece's verbs** — `settle`, `run`, `clear`,
`burst`, `debug` — are on what `start` returns, and a rerollable piece exports
a pure `reroll(settings, seed?)` from `settings.ts`.

- **Nothing outside a piece imports past its three files** (plus `Piece.astro`
  for its routes and `poster.ts` for the capture script), and **`runner.ts`
  never reaches `presets.ts`**, however indirectly: a runner is frozen and draws
  no preset. `tests/unit/experiments-contract.test.ts` holds both, and the
  three files' presence.
- **`CHROME` is in `settings.ts` rather than `runner.ts`** because every export
  of `runner.ts` ships in a frozen runner. From `settings.ts` it is shaken off
  a runner the way `CONTROLS` is, so the same rule applies: no un-annotated call
  at module scope.

See `docs/adr/20260928-a-piece-is-a-library-behind-three-files.md`, which
supersedes ADR-0002 and `20260828-the-piece-is-independent-the-gallery-is-not`.

`GLOSSARY.md` beside this file is the section's glossary. `docs/adr/` holds the
decisions that shaped it — read the one covering an area before changing it, and
say so explicitly if your work contradicts one rather than quietly overriding
it. Vocabulary and decisions belonging to a single experiment stay in that
experiment's own folder.

**Read the piece's own `AGENTS.md` before changing that piece.** There is one
per piece, they run to several hundred lines each, and they are where the traps
are. Nothing loads them for you — Claude Code reads `CLAUDE.md` and nothing else
— so this sentence is the pointer, and `tests/unit/agent-docs.test.ts` fails if
it goes missing. That check covers them by covering this rule rather than by
listing them, because a list of piece names is a list that goes stale.

**Writing one is part of adding a piece**, and the checklist there says so.

_This paragraph said "six of them exist" while there were eight, which is the
declared fact the root `AGENTS.md` warns about: written true, never cleared, and
read as current. The count is gone rather than corrected, because correcting it
only resets the clock._

Six of those records are rules you will otherwise rediscover the hard way:

- **A piece under exploration owes its URLs nothing.** Presets, defaults and
  already-shared links are not things to preserve while a piece is still being
  found; shaping a change to be a no-op on existing scenes costs solution space
  and nobody asked for it. What that does _not_ cover, and a piece's invariants,
  are in `docs/adr/20260829-a-piece-under-exploration-owes-its-urls-nothing.md`.
- **A field advecting things on a wrapped patch must be periodic on that patch.**
  Incompressible is not enough — the seam gathers, and it does it so
  convincingly that it reads as a result rather than a bug. Measured at an index
  of dispersion of 134 against a baseline of 1, in
  `docs/adr/20260829-a-wrapped-patch-needs-a-periodic-field.md`.
- **A frame is not a viewport.** Every piece renders into whatever box it is
  given, and none of them is tuned for one. Starry Night's density grows with
  `area^0.75` because a smaller _viewport_ means a closer viewer — an assumption
  a smaller _frame_ breaks — and at 320x200 it comes out twice as dense as at
  1280x800, while Flotsam and Dangler shrink every unit instead. Whatever renders
  a piece at a size it was not tuned for owns choosing settings for it. See
  `docs/adr/20260906-a-frame-is-not-a-viewport.md`.
- **Building a runner is not publishing it.** `public/showcase/runners/` holds
  runners something _names_ — a wall entry, a page — and `pnpm run runners`
  builds every piece into `.runners/`, gitignored, copying a build into the
  store only once something names it. Changing a piece obliges you to commit
  nothing; publishing is an edit to whatever names the runner, and that edit is
  what commits it, with the runner the next build copies in. A
  published runner is then never deleted, edited or renamed, because a page pins
  it by content hash and the failure is silent. `pnpm run prune` removes tracked
  ones nothing names. See
  `docs/adr/20260912-the-store-holds-published-runners-only.md`, which partly
  supersedes `docs/adr/20260907-runners-are-committed.md`, and `docs/adr/20261106-runner-builds-live-outside-the-store.md`.
- **A published scene is a packed address string plus a frozen runner.** A page outside the
  section gets a piece through two URLs and no imports: a content-addressed
  runner built from `src/experiments/<slug>/runner.ts`, and an artefact naming
  it. A piece opts in by having a `runner.ts`; how runners are named, served and
  loaded is the gallery's, in `gallery/embed.ts` and `scripts/runners.ts`.
  Normalisation happens inside the runner, behind the freeze, which is what
  keeps a published scene immune to the piece's later defaults — and is why a
  piece under exploration still owes its URLs nothing. See
  `docs/adr/20260906-a-published-scene-is-settings-plus-a-frozen-runner.md`.
- **A placement strategy is a choice about a scale, and does not travel with the
  file it is written in.** Dangler's R2 sequence is right for eighty anchors and
  comes out as a visible lattice at nine thousand specks. It is why each piece
  keeps its own `random.ts` holding only its own placement, while the generators
  underneath them are the kit's. See
  `docs/adr/20260829-a-low-discrepancy-scatter-does-not-scale.md`.

## Layout

```
src/experiments/<slug>/        settings.ts presets.ts runner.ts, the drawing, Piece.astro, about.md, poster.ts, AGENTS.md
src/experiments/gallery/       the frame: the page, the boot, the index, the notes, the interactive view
src/experiments/kit/           the control surface the frame builds the chrome from
src/experiments/*.ts           shared and owned by no piece: piece.ts (the contract), poster, window.d.ts, random
src/pages/experiments/<slug>/  index.astro (the piece), about.astro (the note)
```

- **Never put `.ts` under `src/pages/`.** Astro turns it into an API endpoint.
  Experiment code lives in `src/experiments/<slug>/`; only routes go in `pages`.
- **And never put logic in the `.astro` either.** A piece's page is markup, a
  `<style>` block, and a script that imports `gallery/boot` and the piece's
  three files and calls `boot({ settings, presets: PRESETS, start })`. That
  is the other half of the rule above and the one that actually bit: about 115
  lines per page — more than half of each file — used to sit in a `<script>`
  outside `src/experiments/`, where **a grep of the section never reaches it and
  only `astro check` types it.** `pnpm run lint`'s eslint does not, and neither
  does anything reading `.ts`. `copyLabel` was renamed with three live callers in
  those files; five byte-identical copies of `requireElement` sat there past the
  third-copy rule with `tests/unit/kit-adoption.test.ts` structurally unable to
  see them. `tests/unit/experiments-pages.test.ts` keeps a page to those
  imports and one call; the reasoning is in
  `docs/adr/20260906-a-page-holds-no-logic.md`.
- **A piece is served by the gallery's page.** `gallery/PiecePage.astro` owns
  the document, `#ui`, the interactive view and the note, which is read over
  the running piece at both addresses. A piece's `src/experiments/<slug>/Piece.astro`
  supplies only its stylesheet, canvas, boot and note colours, and its two
  routes render it in one line each. `tests/unit/experiments-pages.test.ts`
  holds this; see `docs/adr/20260927-a-piece-is-served-by-the-gallerys-page.md`.
- An experiment page **imports nothing from the rest of the site** — no
  `Layout.astro`, no `globals.css`, no Tailwind. It is a bare document.
  **`pnpm run lint` fails this now**, so it is no longer convention: inside
  `src/experiments/` and `src/pages/experiments/`, an `@/` import must start
  `@/experiments/`, and a relative path may not climb into the site's folders.
  Written as an allow-list rather than a list of the site's folders, so the
  folder the site grows next is covered without anyone remembering. Copy what
  you need into the section, or share it at the section level beside
  `poster.ts`. `tests/unit/experiments-boundary.test.ts` keeps the rule from
  going vacuous — a lint rule that stops matching anything leaves a green
  suite.
- Pages are indexable but nothing links to them yet. A link from the front page
  is expected later.
- **A picture the piece loads itself goes through `getImage`, never `.src`.**
  Reading `.src` off an image import names the original file, and the build only
  writes an original when nothing has asked the image service to process _that
  image_ — a question Astro answers by contents, not by path. Psyxels' portrait
  is byte-identical to `src/assets/avatar.jpg`, the homepage runs that one
  through `<Image>`, the two collapsed into one asset and the original was never
  written. The URL still went into the HTML, so the only symptom was a 404 in
  production: `astro dev` serves every import off disk, and `astro build`
  reports nothing. `await getImage({ src: portrait, format: "jpeg" })` asks for a
  file and therefore gets one. **Unless the picture's address goes into a
  scene**, as psyxels' does since #263: then it lives in `public/`, unhashed,
  because a link outlives the build that emitted an `_astro/` name.

## Presets

**A piece states its tracks; it does not derive them.** `TRACKS` is written out
in each `settings.ts` and `BOUNDS` is narrowed from it, rather than either being
computed from `CONTROLS`. **Adding a slider therefore means adding a track too**,
and any call inside a control list — `MODES.map(...)`, `Math.ceil(...)` — needs a
`/* @__PURE__ */` annotation. Both rules exist for one reason: a computation over
`CONTROLS`, or an un-annotated call inside it, makes the whole control list reach
a **runner**, which draws none of it. That was 28% of starry-night's bundle in
labels, hints and `format` closures. `tests/unit/experiments-runner-weight.test.ts`
holds both, `tests/unit/experiments-grid.test.ts` checks the literals still match
their controls, and
`docs/adr/20260906-a-runner-sheds-the-panel.md` has the measurements — including
why fixing either half alone changes nothing.

**Every numeric setting lands on a grid, whichever route it arrived by.**
`normalizeSettings` snaps, so a value from `experiment.set()` or a query string
ends up where a dragged handle would have put it. **The grid is not the control's
`step`** — `step` is how far an arrow key moves a handle, and a piece may declare
a finer resolution per setting through `FINER_GRID`, which three do because their
scenes were recorded before their control was cut as it is now. A log track's
grid is three significant figures, floored at `step`. `gridAt` and `snapToGrid`
in `kit/controls.ts` own the rule and `valueAtPosition` is written in terms of
them, so a drag and the validator cannot disagree;
`tests/unit/experiments-grid.test.ts` holds every piece to it. Why, and what
snapping to `step` instead would have cost, is in
`docs/adr/20260906-a-setting-lands-on-a-grid.md`.

**A preset states every setting, and inherits from nothing.** Not from another
preset, and not from `DEFAULT_SETTINGS`. Spreading over the defaults reads as
tidy and is a trap: the day the featured scene changes, every preset that did
not name a setting silently takes the new one's value for it. Psyxels lost four
of its six scenes to a quarter-speed playback that way, and Flotsam's
`settings.ts` already stated the rule — a scene someone found by dragging sliders
should stay the scene they found. Recorded, with what it cost, in
`docs/adr/20260830-a-preset-inherits-from-nothing.md`.

**`DEFAULT_SETTINGS` is a baseline, not a scene.** It is what `normalizeSettings`
fills gaps from — an address that named nothing, which is an old bookmark or a
bare visit, and neither was ever promised a particular picture.

**A shared address states the whole scene, and no longer measures itself against
that baseline.** `settingsToQuery` writes every setting, whatever its value. Four
of the five pieces wrote only the differences, for a shorter link, and that is
the trap a preset spreading over the defaults is, one layer up: **a link resting
on a default is a link whose scene changes the day the default does**, silently,
in a bookmark belonging to somebody who is not watching. Psyxels had already made
the change and written the reasoning into its own `settingsToQuery`; nobody
carried it across until #128, where starry-night showed the cost — its primary
holds the default values exactly, so the difference was _empty_ and its landing
rewrite produced a bare address, which is the one address meaning "whatever is
featured". `tests/unit/experiments-urls.test.ts` holds all five pieces to it, and
to the landing rewrite restoring its own scene.

The consequence is deliberate and worth stating: URLs are long now — flotsam has
twenty-nine settings, so its addresses run to about four hundred characters. That
is the price of a link that means the same thing next month, and it is the thing
a reader will want to undo on sight. Both alternatives that were weighed and
rejected, including moving a scene off its baseline instead, are in
`docs/adr/20260905-a-shared-address-states-the-whole-scene.md`.

### The address is packed, and that changes what you do when you touch settings

Addresses are now one opaque parameter — `?s=__9ADilBSg9RYZHuMaA` — and are
between 48 and 78 characters instead of 214 to 489. **Readability did not
disappear, it moved:** the panel keeps its labels and hints, the console API
still takes human-readable keys (`experiment.set({ steepness: 0.9 })`), and
`experiment.decode(url)` expands any address back to a plain object. Why, and
the four schemes measured against each other, is in
`docs/adr/20260906-an-address-is-packed-not-readable.md`.

**Every piece has a `REGISTRY` in its `settings.ts`, and it is append-only.** A
slot is `(key, kind, grid, origin, bits)` and is immutable once allocated,
because the slot's _position_ is what an address refers to. There is no version
field and none is needed — the slot index is the version.

What to do, by case:

| You are…                                               | Do this                                                                                                                                                 |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **adding a setting**                                   | Append a slot. Nothing else. Older addresses have a shorter bitmap, are silent about it, and fall back to `DEFAULT_SETTINGS`.                           |
| **removing one**                                       | Mark the slot `retired: true` and **leave it where it is**. It costs one bit. Deleting it misaligns every slot after it.                                |
| **changing a `grid`, `origin`, `bits` or option list** | You may not edit the slot. Retire it, append a new one with the same `key`. Later slots win, so both can appear in one address.                         |
| **changing what a value _means_**, numbers unchanged   | Retire the slot anyway. Nothing can detect this — the encoding guarantees the number survives, not its meaning — and a seventh of a character is cheap. |

`tests/unit/experiments-address.test.ts` holds **two** snapshots of every
registry, so an edit that is not an append fails rather than being noticed later
by nobody. Every case in the table above shows up in exactly one of them, as an
appended line:

| Snapshot                 | A legal change appends            | A fault looks like                             |
| ------------------------ | --------------------------------- | ---------------------------------------------- |
| `has not edited a slot…` | a new slot, at the end            | an existing line changed, removed or reordered |
| `retires a slot…`        | the index of the slot you retired | a line **disappearing** — a slot un-retired    |

**If the first snapshot shows an existing line changing, that is the check
working**, not a snapshot needing updating.

**Retiring a slot does not touch the first snapshot at all**, which is the whole
reason there are two. Three of the four rows above tell you to set
`retired: true` on an existing slot and leave it where it is, so retirement used
to be the one edit a _correct_ author would ever make that showed up as an
existing line changing — under a rule saying that meant they had done something
illegal. The obvious way out is to un-retire the slot, which is the actual
fault. That cost a session real time on `bubbles` (#208); now retirement appends
to the second snapshot and nothing else moves.

**A slot's range is the range of values the setting can hold, which is not
always its control's bounds.** Walkers' `traces` has an _off_ value of 0 below
its log track's bottom stop; a slot sized from the control alone could not hold
it, and 0 came back as 0.05. That was caught by the round-trip check rather than
by review.

The named-parameter form is still **read**, forever, so every link written
before this keeps working. It is simply never written again.

**Position one is the primary, and a great deal follows from being first.** A
bare address lands on it and the page rewrites the URL to that scene's full
query, so a visitor leaves with a link to _that scene_ rather than to whatever is
featured next month. Three other surfaces read it too: the poster captured for
the index — four of the five recipes name no preset precisely because a bare URL
lands here — and both the backdrop a note runs behind its sheet and the hue its
furniture is tinted from, which walkers reads for whether that furniture is
light or dark as well. Promoting a preset to first therefore moves all of
them together, which is the point of the arrangement. See `GLOSSARY.md` on
_primary_, and `tests/unit/experiments-presets.test.ts` for the mechanical half.

What does _not_ follow is inheritance: being first makes a preset the piece's
public face and still gives it nothing to inherit from, exactly as above.

**A preset can name a `group`, and the presets' box shows each group as a
folder** (#375). Write a group's presets together: the box, the arrow keys, a
swipe and `preset(n)` share the one order the list is written in, so the kit
makes each run a folder and sorts nothing. Ungrouped presets may sit anywhere
around the folders, and the primary may lead one. A folder's name is a heading
in capitals and the folder does not shut.
`tests/unit/experiments-presets.test.ts` fails a piece whose group is split or
whose group name is empty; capitals and spaces at the ends do not make a name a
different group. **One group per preset**: more than one would need a
different box, a filter rather than a tree —
`docs/adr/20261213-a-preset-has-one-group.md`. The
digit keys and the presets' numbers were dropped with it, since Andrei never
used them. The box is titled `Presets`, and over it a header of its own reads
`EXPERIMENTS` in the home page's title face, linking to every piece (it had the
bottom-left corner until then), then the piece's title as a pill.

## Adding a piece

Two places outside the experiment's own folder know a slug, and both fail
loudly:

- `scripts/posters.ts` — `SLUGS`, or `pnpm run posters <slug>` says the
  experiment does not exist.
- `tests/experiments-index.spec.ts` — `EXPECTED`, which pins the index's
  contents.

`tests/experiments-wiring.spec.ts` finds the piece on its own, from its
`runner.ts`, and checks it boots, hands over the console API and draws. The kit
and the note are tested once each, not per piece, so there is nothing to
register there — `docs/adr/20261016-the-kit-is-tested-as-a-library.md` in this
section's records.

A piece also needs `src/pages/experiments/<slug>/{index,about}.astro`, and an
`about.md` whose `poster:` line is added _after_ the first capture — the
collection resolves it through `image()` and a missing file 500s the index.

### Inside the piece's own folder

**`settings.ts`, `presets.ts` and `runner.ts`**, whose shape is the first section
of this file, and a `Piece.astro` that hands them to the gallery's boot. Copy an
existing piece's `CHROME` and `start` rather than working them out.

**Speed and pause are the kit's, and every piece takes both** — #312, #313.
Pause is free: implement `setPaused` and the corner button, Space and
`experiment.pause()` reach it. Speed takes four lines in `settings.ts`:
`timescale` in `Settings`, `/* @__PURE__ */ timescaleControl()` last in
`CONTROLS` (the annotation keeps the panel out of the runner, #243; the kit
files it under its own **playback** group, last in every panel),
`timescaleTrack()` in `TRACKS` and `TIMESCALE_SLOT` appended to `REGISTRY`; then
`export const CLOCK_RATE`, the clock rate 1× stands for, and multiply the
piece's own clock by `settings.timescale * CLOCK_RATE` in one place. **1× is the
piece at its natural speed, not the wall clock**: Andrei, 2026-10-18, "for
flotsam, the 0.2 is probably the 100% speed that we're interested". Narrow the
track only where the stepping cannot use it. No speed reaches 0 — holding the
scene is pause's, and pausing moves no setting.
`tests/unit/experiments-speed.test.ts` holds every piece to this. See
`src/experiments/kit/speed.ts` and
`docs/adr/20261018-speed-is-the-kits-and-1x-is-the-pieces.md`.

Two more files a builder working from the list above will not otherwise reach.
Both were shipped only by inference by the sessions that hit this (#201).

- **`AGENTS.md`, the piece's own.** The layout block above lists it and this
  checklist never mentioned it, so a piece can ship without one. That is worse
  than a missing file: **it is where the traps you just paid for are supposed to
  land**, and a piece without one loses them silently, so the next session pays
  again. Write it as you go rather than at the end — the traps are the things
  that cost you an hour, and they are not memorable afterwards.
- **`mount` in `runner.ts`, which makes the piece publishable.** The showcase
  wall at `/showcase/` serves a **frozen runner pinned by content hash**, built
  from this file. Every piece has a `runner.ts` now, because `start` is how its
  own page runs it, so every piece can be frozen; whether one is ready for a
  wall is still a judgement, not a check. A runner **must tear itself down**: a
  wall mounts and unmounts repeatedly and is the only host that surfaces a
  leaked listener (#168); `embers/runner.ts` says so in its header. See
  `GLOSSARY-MAP.md` for what else the showcase obliges you to.

### Two rules your preset literals must satisfy

Both are already enforced, and neither is enforced where you are typing. **The
one place values are written by hand is the one place nothing snaps them** —
`normalizeSettings` catches every other route in, so reading `## Presets` in
full beforehand does not prevent this. The session that reported it had done
exactly that and still wrote **18 off-grid values across 6 presets**.

- **Every numeric literal must already sit on its grid.**
  `tests/unit/experiments-grid.test.ts` fails a preset that moves under
  `normalizeSettings`, naming the piece, the preset and the key. They are not
  careless values — `outflow: 0.45` against a `0.02` step, `popSize: 0.035`
  against `0.002`, `dissolve: 0.0006` against `0.0005`. Every one is the round
  number a person reaches for, off a grid whose step is not a power of ten.
- **Every preset needs a usable `hue`**, or an explicit `kit-opt-out(hue):`
  line. `tests/unit/experiments-presets.test.ts` holds this, including for a
  monochrome piece — the chrome and the note still use the hue even when
  nothing on the canvas does.

**Do not wait for the full suite to tell you.** That is what made this expensive
rather than merely wrong — `pnpm run test:unit` runs for minutes, so the failure
arrives at the end of a build when the values are no longer in your head. These
two modules answer in **about a second**:

```
pnpm exec vitest run experiments-grid experiments-presets
```

**And an off-grid set is mechanically fixable, so do not hand-correct 18 of
them.** `experiment.preset(n)` returns the value _after_ `normalizeSettings`, so
driving the piece once and writing `get()` back into `settings.ts` snaps them
all with no judgement involved. Reach for `FINER_GRID` only when a scene was
genuinely recorded before its control was cut as it is now — that is what it is
for, and it is not the fix for a value you just typed.

## The `about.md` collection

`src/content.config.ts` globs `src/experiments/*/about.md` and validates the
frontmatter. `/experiments/` is generated from it.

- **Restart the dev server after adding or renaming an `about.md`.** Astro builds
  its content store at startup, so a new file 500s the about page and silently
  renders the index's empty state until you do. `pnpm run build` is unaffected.
- Keep `updated` current when changing an experiment; they are evergreen, not
  dated posts.

## Posters

`/experiments/` shows a still of each piece above its entry. The poster is
captured, not drawn, and it is committed — see
`docs/adr/20260828-posters-are-captured-by-hand.md` for why not at build time.

**On the page, the plate is drawn by the piece and the poster is the fallback.**
`gallery/plates.ts` starts each piece in the poster's box (`PLATE`), runs its
recipe, draws one frame, pauses it there and fades the frame in, and a plate
wakes by unpausing its piece. Every plate after the first that takes longer
than the budget shows its poster instead. So **a recipe is read twice**: its `prepare`
gets the piece's verbs, its stats and `pause`, and a recipe that reaches for
anything else throws on the index. See
`docs/adr/20261102-the-index-draws-its-plates.md`.

```
src/experiments/<slug>/poster.ts     the recipe: which moment is worth shooting
src/experiments/<slug>/poster.webp   the result, referenced from about.md
```

- **`pnpm run posters` captures them; nothing else does.** Not the build, which
  stays browserless, and not `pnpm test`, which must never write tracked files.
  Name a slug — `pnpm run posters dangler` — to leave the others alone. **No
  `--` before it.** npm swallowed that separator and pnpm forwards it, so the
  form these instructions carried until #114 arrived as an unknown slug and
  killed the run. The script now ignores a `--` too, so a command copied out of
  an older ADR still works.
- **A picture that accumulates has to be _drawn_ into, not just advanced to.**
  Stepping a piece forward settles its state; it does not necessarily fill a
  buffer that is built up frame by frame, because that buffer is a rendering
  artefact rather than simulation state. Psyxels hit this first: `run()` draws
  its last twenty steps on purpose, because the glow is gathered _between_
  frames and a fast-forward that draws only its final one leaves the buffer
  holding a single frame — a poster with no glow on a scene that has plenty.
  **The three surfaces that read the primary are the three that fall into it**
  together: the captured poster, the backdrop a note runs behind its sheet, and
  the reduced-motion still, all of which ask the piece to arrive somewhere
  without watching it get there. A piece whose picture _is_ the accumulation has
  no scene at all until enough frames have been drawn, so its recipe has to say
  how many.
- **A recaptured poster does not reach a browser that has already seen it, and
  the dev server is why.** Astro's dev `<Image>` endpoint serves
  `/_image?href=<path>&w=…&f=webp` with `cache-control: public,
max-age=31536000` — a year — on a URL keyed by **file path with no content
  hash**. So a recapture changes the bytes and cannot change the address, and
  any browser that has loaded the index once keeps the old poster. Confirmed on
  a running server: the endpoint returned the correct new image while the
  reviewer was still being shown the previous one. **Restart the dev server
  after a recapture _and_ tell whoever is reviewing to hard-reload**, because
  restarting alone does nothing for their cache. Production is unaffected — a
  static build emits content-hashed `_astro/poster.<hash>.webp` — which is
  exactly what makes this expensive: it only ever bites during review, where
  the reviewer's own eyes say the change did not land. Its sibling, a stale
  content store changing the wall's order, is in `tests/AGENTS.md`.
- **A recipe is per-piece knowledge and stays with the piece.** Which preset,
  what has to happen before the shutter, how long to wait. Dangler loads its
  primary and calls `settle()` twice, because a frame caught mid-relaxation
  shows a shape it never holds. Starry Night needs none of that — its layers are
  seeded out of phase, so frame one is already a sky — but takes the brightest of
  twelve tries, since its glimmers are too brief to catch on purpose.
- **No poster is reproducible.** Since 2026-11-06 a preset names a look and
  not an arrangement: one whose seed is `"roll"` gets a fresh one each time it
  is applied, so every capture, like every plate on the index and every bare
  landing, is a different arrangement of the same scene
  (`docs/adr/20261106-a-preset-names-a-look-not-an-arrangement.md`). Starry
  Night and Embers take no seed at all. Hence the slug filter: re-capture the
  piece you actually changed.
- `scripts/posters.ts` is generic and knows nothing about any piece; the shared
  contract is the types in `src/experiments/poster.ts`, plus `PLATE`, the one
  size the capture and the index must agree on. Per ADR-0002 that is all it is
  allowed to be — a shape and a size, not a base class.
- `poster` is optional in the collection schema. A piece may exist before anyone
  has decided what one frame of it looks like, and the index falls back to a
  text-only entry.

## Console API

Every experiment exposes `window.experiment` so its controls can be driven
without a pointer. Minimum surface: `get()`, `set(patch)`, `preset(n)`,
`presets()`, `pause(held)`, `panel(open)`, `idle(force)`. **`gallery/boot.ts`
builds it, once, for every piece**; a spec names a piece's handle as
`ExperimentApi` from its `runner.ts`, which derives it from `start`.

`presets()` and `pause()` joined that list with the interactive view, which is
the first thing other than a test to drive a piece through this handle: a swipe
through the scenes has to say what it landed on, and a tap has to hold the piece.
`tests/support/experiment.ts` carries the same list as `BaseApi`.

**The chrome half of it comes from the kit's `createBaseApi`, which the boot
spreads.** `kit/api.ts` supplies `get`, `set`, `preset`, `presets`, `panel`, `pause`,
`idle`, `url`, `fullscreen` and `awake`, given the piece's `PRESETS`, its
`normalizeSettings` and a scene with a `setPaused`. It was hoisted on the
third-copy rule at the fourth copy: all four pieces had written those ten
methods out, byte-identically, and Starry Night's differed from the other three
by one identifier. **`set()` in particular is a trap worth not re-deriving** —
`Controls.apply` is the raw setter and does not normalize, so a hand-written
`set` that forgets is how the API reaches a state a URL could not.

What stays the piece's, because these differ for reasons: `stats()`, `debug()`,
the console banner, and the piece's own verbs like `settle()` and `run()` — the
verbs on what `start` returns, the banner in `CHROME`. A piece has no `api.ts`
in which to drive the chrome by hand; `tests/unit/experiments-contract.test.ts`
fails one that grows one.

**`controls()` used to be on that list and no longer is.** It is still not a
method on `BaseApi` — building the report needs the piece's `CONTROLS` array,
which `createBaseApi` is not given — but its shape and the mapping are the kit's,
so a piece's `controls()` is `reportControls(CONTROLS)` and nothing else. See the
next-but-one paragraph, and
`docs/adr/20260907-the-controls-report-is-the-kits.md`.

**A setting may be a value or a list, and `===` no longer compares two of
them.** Every piece made settings a bag of primitives until Psyxels' vocabulary
became the marks themselves rather than a count of them, so identity comparison
was right for months and then quietly was not: `normalizeSettings` hands back a
fresh array every run, so a scene loaded straight from a preset stopped equalling
that preset. Use the kit's `sameValue`, which compares one level deep. **Three
readers depend on that one comparison, and only two of them are the kit's** —
the preset bar's active state, the arrow keys stepping through presets, and
`data-preset` on `<html>`. The third is the interactive view's: `gallery/reel.ts`
reads that attribute through a mutation observer and has no other way to know
which scene is on screen, since `gallery/` may not import a piece. So an identity
compare in the kit costs the reel its placard and its dots, which is a gallery
failure arriving from a kit line.

**`controls()` is the kit's `reportControls(CONTROLS)`, and a control reports the
bound it actually has.** One entry per settings key, flattened over the kit's
`keysOf` — a range owns two settings and carries `keys` rather than a `key`, so a
piece mapping `control.key` straight through reports `undefined` for it. The
report is a discriminated union: `slider | range` carry `min`/`max`,
`choice | set` carry `options`, `toggle` carries neither, and **`kind` is
required** because without it there is nothing to narrow on.

**Do not write the shape out.** Five pieces did, and it produced the same fault
three times: #85, three shapes with no stated contract, where generic code
reading `.key` wrote its patch to a setting no piece has and passed because
nothing moved; #127, a `default:` branch reading `control.min` off a control with
none, so the field was present-and-`undefined` and every consumer got `NaN`; and
#130, where Psyxels' flat type _required_ `min` and `max` and its `glyphs` set —
a setting holding a list of five names — reported `min: 0, max: 0`. A valid
number and no information.

**So a sweep over `controls()` must narrow on `kind` before reading a bound**,
and should say so when it cannot rather than skipping the row. Every Dangler row
is a slider, so its round-trip test covers all of them today; it collects what it
skipped and fails on a non-empty list, because narrowing and moving on is how a
sweep quietly stops covering the control somebody just added.

`tests/unit/experiments-controls-report.test.ts` holds the presence rule in
milliseconds against every piece's real controls, along with every reported key
naming a real setting. Every piece's `controls()` is the kit's report now — it
is built in `gallery/boot.ts` — so there is no runtime shape left to hold
separately. The reasoning, and what it reverses,
is in `docs/adr/20260907-the-controls-report-is-the-kits.md`.

**`pause()` is not the scene's `stop()`.** `stop()` is teardown — it drops the
resize listener, and in two pieces `start()` visibly moves the scene on the way
back: Dangler settles its ropes and Flotsam re-measures and redraws. Every piece
therefore has a `setPaused(held)` that parks the animation frame and nothing
else, and picks the clock up from the moment it comes back rather than from where
it was left. Starry Night is the one piece where `stop`/`start` already did
exactly that.

**So `stop()` drops _every_ listener the scene took, and a handler must be named
so that it can.** Not just the resize one: a handler holds its closure, and that
closure is the whole scene — canvas, settings, buffers, and in Flotsam's case
8,500 specks — so one left behind retains an entire scene per mount that is torn
down. Flotsam and Dangler each registered two and dropped one, while Walkers,
nearly byte-identical, dropped both; and Dangler's was an **inline arrow**, so no
reference existed and the missing `removeEventListener` was unwritable rather than
forgotten. Nothing visible happens when this is wrong — the leaked callback wakes
a loop that is not running — and it cost nothing until a host existed that mounts
and unmounts repeatedly. `tests/unit/experiments-listeners.test.ts` holds both
halves, and takes a `kit-opt-out: <reason>` line for a listener that genuinely
has to outlive teardown. See #168.

The global is declared **once for the section**, as `unknown`, in `window.d.ts`;
each piece keeps its own typed reference rather than widening it. Do not add a
second declaration — see
`docs/adr/20260824-one-window-experiment-declaration.md`.

**Reach for it whenever something is only verifiable through interaction.**
Anything behind a click is invisible to a headless check otherwise — a panel that
silently rendered unstyled, and a slider track that flipped colour at certain
hues, both went unnoticed until the API could open them. Where a tool cannot
evaluate JS at all, give the API a query-string trigger (`?panel=1`) rather than
leaving the state unreachable.

Route external input through one validator shared with the query string, so the
API cannot produce a state a URL could not. `pnpm test` drives these APIs
directly; see **Verifying** below.

Expose a `stats()`-style read of internal counts too. Without one there is no
way to tell whether a transition converged or a population was rebuilt, and a
screenshot cannot show it — one real regression here was invisible until the
counts were readable.

`webcheck` cannot evaluate JS. Reaching the API headlessly is what `pnpm test` is
for: `tests/support/experiment.ts` opens a piece, waits for `window.experiment`
and hands back a typed handle on it, so nothing needs to hand-roll a CDP harness
any more. Note that headless runs without a GPU, so absolute frame times are
pessimistic — trust the ratios between configurations, not the numbers.

## Symmetry

Two pieces draw copies of one part round a centre or across a mirror:
`artdeco` and `kaleidoscope`. They found the same traps independently, so a
third will too. The measurements behind each line are in those pieces' own
`AGENTS.md`.

- **Grow one segment and draw it once per element of the group** — N
  rotations, plus N reflections under mirror. Store nothing twice; the copies
  are transforms at draw time, so cost follows the segment, not the screen.
- **What lies on a mirror is its own reflection, so decide what every action
  means there first.** A split on the mirror has one offshoot, since the other
  is its image; a turn is a fork. Both pieces broke here: kaleidoscope's spine
  ended at its first split in two drawings of three under `rose`, and a
  rounded corner setting off along the mirror was taken for a second spine
  (1664 lines against 21). Artdeco forks a turn on its centre line for the
  same reason, and both notes end on the same rule: if you add a decision,
  decide what it means on the axis first.
- **Meetings include the copies, and a line meets its own reflection exactly
  on the mirror.** Under mirror, confining lines to the segment and leaving
  them free therefore look alike; that is geometry, and the control's hint
  should say so. Testing a tip against the stored segments' images does not
  see this meeting, because the image of the tip's own segment reaches the
  mirror only when the tip does: artdeco checks for the tip crossing its centre
  line explicitly.
- **Test under pure rotation as well as under mirror.** Under mirror one side
  of the segment is a mirror, so code for that side barely runs: kaleidoscope's
  wall bug (#359) squared the ends of about half of all wall stops under
  rotation, and only a handful of lines in three presets under mirror. Lines
  meet their own copies very differently too: 26 of 40 under mirror, 0 of 40
  under rotation.
- **Where copies abut, each must reach past the mirror.** Copies painted
  exactly to the line leave an antialiased seam: overlapping half a buffer
  pixel took kaleidoscope's seams on mirror crossings from 42% to 4.8%. A
  seam wanted on purpose (`oldMirrors`) is a function of position along the
  mirror, never of the frame, so a poster, `settle` and the live view agree.
- **Measure a seam with a control.** Count along the mirror lines and along
  lines halfway between them, where no seam belongs; the halfway count is what
  caught a fix opening threads inside chunks.

## Verifying

`pnpm run build` covers `astro check` and the link check below, `pnpm run lint`
covers eslint, and none of them sees anything visual.

**`pnpm run lint` is not what CI's lint job runs.** The job is
`pnpm run prettier && pnpm run lint`, and `pnpm run prettier` is
`prettier . --check`. So a formatting-only difference passes every local command
in this list and turns the branch red anyway — which has happened, on a comment
block that eslint was perfectly happy with. Run `pnpm run prettier` too, or
`pnpm exec prettier <file> --write` on what you touched.

- **`pnpm test` is two runners, and `tests/AGENTS.md` is the contract.** Vitest
  over `*.test.ts` for anything that is a function and a number; Playwright
  over `*.spec.ts` for anything needing a real page. A piece's own are in
  `src/experiments/<slug>/tests/`. Both assert
  on _numbers_ rather than comparing pixels — almost every bug in this section was
  invisible in a screenshot. Stills land in `.scratch/shots/` for a human to look
  at and nothing diffs them.
- **Reach for the unit runner while working.** `pnpm exec vitest rope` answers in
  milliseconds where the browser suite needs seconds, a build and a server.
- **Do not give the browser suite a fixed port, or one derived per worktree.**
  Both fail, the first silently — see "The server the browser suite drives" in
  `tests/AGENTS.md`. The suite drives a static build now rather than `astro dev`,
  and that rule survived the change unaltered.
- Use `/root/bin/webcheck` (see the machine's global notes) to sweep many pages
  at once for console errors and stills. It cannot evaluate JS; that is the one
  thing `pnpm test` adds.
- **A 200 proves nothing about content.** Grep the response for text you expect;
  an empty collection renders a perfectly valid blank page.
- **`pnpm run build` ends by checking that the built site answers its own
  addresses.** `scripts/check-links.mts` walks `dist/`, resolves every local
  `href`, `src`, `srcset`, `data-*` and `url()` against what was actually
  written, and fails the build on anything dangling. It is on the deploy path
  too — `withastro/action` builds by running the same script — because the bug
  it was written for reached production through it. Run it alone with
  `pnpm run check:links` against an existing `dist/`.
- Both runners resolve the `@/` alias, so a test imports a module by the path the
  piece itself uses. Reaching for bare `node --experimental-strip-types` on a
  module still does not — that is what the runners are for.

## Three layers: the piece, the gallery, the kit

First recorded in `docs/adr/20260828-the-piece-is-independent-the-gallery-is-not.md`,
which superseded ADR-0002's blanket "no shared anything", and now in
`docs/adr/20260928-a-piece-is-a-library-behind-three-files.md`, which superseded
both. **The frame is common**: the kit was offered and declinable, and since
#238 the gallery's boot composes it for every piece. What follows is the older
record's reasoning where it still holds — the piece owning its rendering, and
what does and does not belong in `kit/`.

- **The piece owns its rendering, completely.** Palette, motion, geometry, what
  it draws, its settings and presets. Nothing shared reaches inside that, and it
  is not up for revisiting — it is the half of ADR-0002 that survives.
- **`gallery/` is imposed.** The index, the notes, the way out — what a visitor
  crosses _between_ pieces. `gallery/Note.astro` renders every note: an
  experiment passes a `NoteTheme` and a script booting its own piece behind the
  sheet, and chooses nothing else. It does not get to move the exit, because a
  visitor should not have to find it twice.
- **`kit/` is the control surface only.** The panel, the bar, their stylesheet,
  the chrome half of the console handle (`api.ts`), and what those need to work
  — `copy.ts`, `fullscreen.ts`, `wakelock.ts`. `gallery/boot.ts` composes them
  for every piece. The art ends at the console API, so controls sit outside that
  boundary. Using the kit is never a reason to refuse a piece something: a
  control the kit lacks is a gap to file, below.
- **Shared code that is not the control surface sits at the section level**,
  beside `poster.ts` and `window.d.ts`, which already mean exactly that. `kit/`
  is not a cupboard for anything two pieces happen to share: the test is whether
  a piece could take it _without_ taking the chrome. The generators could;
  `copy.ts` could not. There is no `lib/` folder because one module does not earn
  one — the second will. See the "What the kit is not" section of
  `docs/adr/20260828-the-piece-is-independent-the-gallery-is-not.md`, which also
  records why not `src/lib/` (that is the _site's_, and importing it would invert
  the boundary) and why not `packages/`.
- **Neither imports from a piece.** The boot is _handed_ a piece's three files
  by that piece's `Piece.astro`.

### What joins the kit, and when

**A part is hoisted when a third piece wants it, not when a second does.** That
is ADR-0002's rule, kept deliberately by its successor, and it has now been
exercised in both directions:

- `wakelock.ts` moved in when Flotsam was about to make it a third byte-identical
  copy — `docs/adr/20260829-the-third-copy-moves-to-the-kit.md`.
- The **console API's chrome half** moved in at the _fourth_ copy, as
  `kit/api.ts`: ten methods written out identically in every piece. It went to
  `kit/` rather than the section level because every line of it drives the
  `Controls` handle `createControls` returns — a piece cannot take it without
  taking the chrome, which is the test. The delay is itself worth noting: the
  copies were methods on an object literal, so the adoption check could not see
  them, and #85 was a divergence inside that blind spot which cost a real
  assertion. The check can see it now.
- The **generators** — `hashSeed`, `makeRng`, `gaussian` — waited for a third
  piece and were hoisted with Psyxels, whose every psyx draws from
  `makeRng(hashSeed(seed, depth, column, row))`. They went to the **section
  level** rather than into `kit/`: the kit is the control surface, whose parts
  travel together, and the generators travel alone and need no browser. See
  `docs/adr/20260829-a-third-copy-of-the-generators-moves-to-the-section.md`.
- **`signed` and `shuffle`** joined them at the eighth and third copies of
  `rng() * 2 - 1` and the Fisher-Yates loop. Both keep the exact draw order
  their copies had, so no seeded scene moved; `tests/unit/random.test.ts` holds
  `shuffle` to the inline loop it replaced.
- The **settings plumbing** — `clamp`, `oneOf`, `onTracks` (a piece's `gridFor`
  and `snap`), `packedAddress` (`settingsToQuery`, `urlForSettings`,
  `settingsFromQuery`, `namesASetting`), `namesANumber` and `reroller` — moved
  to `settings-plumbing.ts` at the twelfth copy. Each copy's variant is an
  option, not a fork. A piece's `normalizeSettings` and its legacy
  named-parameter reader stay with the piece and are handed in, because they
  are that piece's rules and history. See
  `docs/adr/20261017-the-settings-plumbing-moves-to-the-section.md`.
- **`simulation/`** holds the scene's clock and canvas: `parkingLoop` and
  `steadyLoop` in `loop.ts`, the two frame-driver shapes eight pieces had
  written out, plus `settleSeconds`; `context2d` and `fitCanvas` in
  `canvas.ts`. **The clock is shared and the stepping is not**: each piece
  hands in how a frame's seconds become simulation steps, and its own dt
  clamp, because five stepping schemes are in use and choosing one changes
  what a piece draws. Bubbles, Psyxels, Starry Night and Artdeco keep their
  own loops for that reason. `random.ts` stays beside it rather than inside,
  because the showcase imports it by that path. See
  `docs/adr/20261018-the-scene-clock-moves-to-simulation.md`.
- **Oscillators** moved out of kaleidoscope at the first piece, because
  Andrei asked for them to be a base element (#363). The values are in
  `oscillator.ts`, at the section level. The controls for a bank and its routes
  are in `kit/oscillators.ts`, as factories over the existing control kinds. A
  piece with something that oscillates and can be driven starts from these. It
  keeps its own voices, keys and the rules for when a route is off. See
  `docs/adr/20261206-the-oscillator-is-a-base-element.md`.
- **Glows and hues** joined `simulation/` the same day: `radialSprite` and
  `ditherAlpha` in `sprite.ts` (Dangler, Flotsam, Embers, Hexgrid; Starry
  Night's dither), `wrapHue` in `colour.ts` (six pieces). Each piece keeps its
  own stops, buckets and colour strings, which differ and would change pixels.
- **Vicinity and collision did not**, after a full read: four uniform grids
  (Artdeco, Bubbles, Crowd, Walkers) differ in visit order and bounds, and
  avoidance forces summed in a different order are different floats. Crowd and
  Walkers share `timeToCollision` and an angle wrap, but they are two copies.
- **Noise did not**, though five pieces carry one: Bubbles' and Dotfield's
  Perlin, Dotfield's random-gradient 2D, Embers' hashed lattice and Dangler's
  value noise are five different algorithms, and unifying them changes what
  each piece draws. That is a visual question, so it is Andrei's, not a hoist.
- The **placement strategies** built on them did **not**, and each piece keeps
  its own. Copying one copies a choice about scale that does not travel:
  Dangler's R2 sequence is right for eighty anchors and is a visible lattice at
  nine thousand specks —
  `docs/adr/20260829-a-low-discrepancy-scatter-does-not-scale.md`. The seam is
  stability without policy below, policy above.

### The interactive view

On a touch device a piece is presented full-bleed with no chrome at all, and the
two gestures are the whole interface: **across for the piece's scenes, up and
down for the wall.** `gallery/Reel.astro` is the furniture — an X out to the
index, and a placard naming the scene — and `gallery/reel.ts` is the behaviour.
Both are imposed, for the reason the notes are: a visitor should not have to
relearn how to leave, or which way the next piece is, in the next room.

- **It reaches a piece through `window.experiment` and nothing else.**
  `gallery/` may not import a piece, and does not need to — the console API was
  built so a headless check could get past the pointer, and this is the same need
  from the other side. So nothing in `reel.ts` knows what a setting means, which
  is what keeps it from growing per-piece knowledge.
- **`?reel=1` forces it on and `?reel=0` off**, in the idiom of `?panel=1` and
  `?idle=`. Not only for tools: it is how the view gets looked at on a desktop,
  and Playwright cannot emulate `(hover: none) and (pointer: coarse)` at all.
- **A piece says one thing about all of it**: `chrome: !isReel()`. The kit stays
  headless rather than being skipped, because `createControls` is the settings,
  the validator and the URL sync as well as the bar — see `chrome` in
  `kit/controls.ts`.
- **Headless does not mean keyless.** `chrome: false` skips appending the bar and
  the panel; the kit's `keydown` listener registers either way, so `c`, `f`, a piece's action shortcuts and the arrows all still work here. That is
  wanted — a tablet with a keyboard gets what the swipe gives — and it stays
  consistent because both paths go through the kit's one `apply()`, and the
  placard and dots read `data-preset` through a mutation observer rather than
  being written by whichever gesture moved the scene.
- **The kit publishes which preset is on screen** as `data-preset` on `<html>`,
  beside `data-idle`. It already knew, and nothing else can work it out without
  an opinion about what a piece's settings mean. Absent, not `-1`, when the scene
  is nobody's preset.
- **Two other horizontal gestures were built and thrown away**, and the reason
  is in `reel.ts` so nobody rebuilds them: the piece following the finger read as
  an animation about the swipe rather than about the work, and changing scenes
  continuously under the fingertip invited the reading that a horizontal drag
  seeks _within_ a scene, which is not a thing any piece here has. The placard's
  mid-drag preview of the scene it _would_ land on went with them, and was the
  most confusing part of all three — the name changed, the work did not, and the
  two disagreed until the finger came off. **The placard only ever names what is
  actually running.**
- **One slot in the middle of the screen**, for everything that is about the
  view rather than about the work: the piece's name on the way in, the mark for
  a tap that held it or let it go, and a word at either end of the wall. One
  timer pair for all of them, so two cannot be up at once and a second flash
  replaces the first rather than racing it. Every one of them goes, the way the
  chrome does — a persistent hold mark was tried first and was more furniture
  than the view wanted.
- **A tap holds the piece**, through `pause()`. The state outlives the mark that
  announced it, which is why a resume shows the _other_ icon rather than the
  same one again — on a slow piece that is the only thing distinguishing held
  from running.
- **Arriving names the piece, large, over the gap where it boots.** A piece
  arrives as an empty canvas, and between two full-bleed graphics that makes
  arriving somewhere new and arriving nowhere look the same. It is also the
  swipe's only acknowledgement: the placard is still naming the _scene_.
- **The dots are the only thing that says the horizontal axis exists.** A gesture
  with no visible extent is one nobody tries twice, and the placard's own words
  cannot say how many scenes are left. The vertical axis gets a one-line hint,
  once a session.
- **Both ends of the vertical axis say so**, and then stop saying it. Silence at
  the end of the wall reads as a gesture the view failed to register, which is
  the explanation a visitor reaches for first.
- **The screen is held awake by the kit's `wakelock.ts`, and only over HTTPS.**
  Screen Wake Lock is a secure-context API, so a piece served over plain `http`
  to anything but localhost silently gets no lock — which is every phone looking
  at a dev server by IP. Nothing is wrong when that happens, and there is
  nothing to fix in the page.
- **The address the view arrived at is read once, at import.** A piece landed on
  bare rewrites its own query and drops every param that is not a setting, so
  reading the live address later says this visit never asked for the view. That
  was a live bug the browser suite caught.
- Neither axis wraps, and adding a piece needs no change here — the order comes
  from `gallery/order.ts`, which the index uses too.

The seam, and the two routes not taken, are in
`docs/adr/20260901-the-gallery-presents-a-piece-on-a-phone.md`.

**A poster was held over the canvas while the piece booted, and it is gone.** It
removed the black rectangle of a cold landing, and it cost more than it saved:
the still is of a scene the piece is not yet running — no poster here is
reproducible, and two pieces need seconds to establish — so the crossfade landed
as a visible jump from one picture to a different one. Booting straight into the
piece is honest about what is happening. Do not put it back without solving the
mismatch: `docs/adr/20260901-a-poster-held-over-a-booting-piece.md`.

### The kit renders the chrome, and dresses it

`kit/controls.css` holds the appearance as well as `controls.ts` holding the
behaviour. They were separate until three pieces had hand-written near-identical
copies of those rules, and **every kit bug so far had come out of that gap** —
a range row's filled bar taking pointer events so its lower handle could not be
grabbed, which shipped in Starry Night the day it had a range control and reached
Flotsam by being copied; and Flotsam's `.span` stacking two tracks where a range
needs one overlaid. Neither was a mistake about how a piece should look. Both
were mistakes about how the chrome _works_, made in a file with no reason to know.

- **Structure is the kit's.** What stacks where, what takes a pointer, how a
  two-handled track is assembled. A piece does not get to redecide these, for
  the same reason it does not get to move the note's exit.
- **Appearance is a token contract**, listed at the top of `controls.css`:
  `--ui-text`, `--ui-label`, `--ui-heading`, `--ui-panel`, `--ui-chip`,
  `--ui-edge`, `--ui-edge-hover`, `--ui-on-bg`/`-text`/`-edge`, `--accent`,
  `--track`, `--ui-fade`, plus four measures the pieces legitimately disagree
  about — `--ui-label-col`, `--ui-value-col`, `--ui-panel-min`, `--ui-row-gap`.
  Every one has a fallback, so chrome works before a piece sets any of them.
  Starry Night drives the whole thing a second time from its inverted scheme.
- **Import it in the page's frontmatter**, so it is a real stylesheet in the
  head rather than something the client script injects.
- **The keys are the kit's too**: `c` and `Escape` for the panel, `f` for
  fullscreen, and **`↑` / `↓` to step through the presets**, `←` / `→` too,
  clamped at both ends the way the interactive view's swipe is. A piece's own
  `actions` add single letters. The one trap: the arrow guard tests the _focused
  element_, not whether the focus is inside the chrome. Scoping it to the chrome
  is the obvious guard and is wrong — clicking a preset leaves the focus on that
  button, so the very next arrow press, the likeliest one there is, would do
  nothing. A field that uses arrows keeps them; a button has no use for one.
- **Not declinable per piece any more.** `gallery/PiecePage.astro` imports the
  stylesheet for every piece, and the boot builds the chrome for every piece.
  A piece themes it through the tokens above.

### When the kit cannot do what your piece needs

Two ways out, and **neither of them is quietly writing your own**. Every kit
fault so far reached a second piece by being copied, and each was invisible
because nothing said a duplicate existed.

- **Diverge on purpose, in writing.** Put `kit-opt-out: <reason>` in the file
  that differs — the module, or the page's `<style>` block. One line, and the
  divergence is a decision someone can find.

  **The reason is the part that counts, and one line does not excuse
  everything.** A bare `kit-opt-out:` with nothing after it satisfies nothing;
  what these checks rule out is silence, and a magic word would put us back
  where we started. And where two checks read the same file for unrelated
  reasons, the marker **names the one it answers** —
  `kit-opt-out(presets): <reason>`, `kit-opt-out(primary):`, `kit-opt-out(hue):`
  — while the bare form keeps its own meaning, which is _this file is not the
  kit's_. The two do not stand in for each other, so a piece needing both writes
  both. Starry Night carried one unqualified line about a preset spreading over
  its defaults, and it was also, silently, the reason nothing checked that the
  piece had a primary; see `tests/unit/opt-out.ts`, which owns what satisfies a
  marker and carries the history.

- **Or say the kit is short**, by opening an issue labelled `keeper`. A control kind
  it has no row for, a behaviour it hardcodes, a token it does not expose: those
  are gaps, and the next piece will hit them too. `scale: "log"` arrived exactly
  this way — Flotsam's `span` runs from a puddle to open water and a linear track
  put half the piece in the first two per cent of its length.

**File it; do not go looking for whoever is the keeper.** One session is
sometimes asked to tend this shared code, and you do not need to know whether
that is true today, who it is, or whether there are two of them. An issue
labelled `keeper` reaches the role rather than a session: keepers come and go and
the queue does not. A message reaches whoever happened to be live when you sent
it, which on at least one day was two sessions and on most days is none. If a
keeper messages you first, answer — it will be carrying something that is not in
the repo yet, like a check that is currently red.

**You are never blocked waiting for any of this.** The kit is offered, so a gap
in it is never a reason to stop: write the `kit-opt-out` line, build the thing
your piece needs, and file the issue on your way past. Nothing about the shared
code outranks getting the piece made — the section exists for the pieces.

`tests/unit/kit-adoption.test.ts` enforces the first of those and runs in the
unit suite, so it answers in milliseconds: no piece may carry its own copy of a
kit module or redeclare a selector `controls.css` owns in its `Piece.astro` —
unless it has said why. It requires that not adopting be legible. Until #238 it
read a route's one-line `index.astro` for those selectors and so could not fail;
it reads `Piece.astro` now.

**Its blind spot is worth knowing, because it is where the last three faults
lived.** The symbol check compares what a piece defines at its top level against
what the shared layers export, so anything that is not a top-level definition is
invisible to it — a method on an object literal most of all. That is exactly how
ten duplicated console-API methods sat in four pieces unremarked, and #85 was a
divergence among them. That class of fault is closed by construction now: the
handle is built once, in `gallery/boot.ts`. It read only a piece's _exports_
until 2026-10-17, which hid the settings plumbing below in twelve copies, because
`snap`, `clamp` and `oneOf` were private to each `settings.ts`; a private copy is
read now too.

The class names are the kit's namespace — `.bar`, `.panel`, `.group`, `.row`,
`.label`, `.value`, `.span`, `.modes`, `.mode`, `.preset`, `.folder`,
`.folder-items`, `.crumbs`, `.pill`, `.toggle`, `.copy`, `.about`, `.play` — and **a setting key must not be able to land in it**. A slider carries
its key as `data-key`, not as a class, because Flotsam has a setting called `span`
and a class of that name pulled the two-handled-track rules onto a plain slider.
