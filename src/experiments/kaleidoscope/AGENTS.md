# Kaleidoscope — notes for whoever changes this next

Read `seed.md` first: it is Andrei's brief verbatim, and the open questions at
its foot are the ones this build could not answer by itself.

## The model

Lines grow in one segment, in scene units where the frame's half-diagonal is 1,
and every frame strokes them once per element of a symmetry group: the N
rotations, plus under `mirror` the N reflections about the lines at `j·π/N`
(segment middles for even `j`, edges for odd). A line takes a decision every
`step` of length — split, turn or straight on — and its direction is a
whole number `k` of `angle` off its family's `base` — the segment's middle
for a root from the centre, square to the edge (plus `lean`) for one from the
sides — plus a `bend`, which is 0 unless it curls or rounds a corner. A growing tip ends at the first thing `stops` lets it meet: another
line or any copy of one, including its own copies, or (under `wedge`) a
segment edge. A root and its offshoots are a **family** with a life — wait,
grow, hold, undraw, born again — on its own clock under `cycle: each`, or all
at once under `together`. All of it is in `kaleidoscope.ts`, one module while
the piece is still being found.

## Traps

- **A line on a mirror is its own reflection.** `axisOf` finds it (a root at
  the centre pointing along the middle is one). It splits into one offshoot,
  because the other is that one's reflection; a turn on it is a fork; and it
  **always carries on**. Before that last rule, the spine ended at its first
  split two drawings in three under `rose`, leaving two lines in an empty
  frame — measured over seeds 1–3 before, 1–6 after (42 to 80 lines each).
  If you add a decision, decide what it means on a mirror first.
- **Under mirror, `wedge` and `free` look alike with `stops: any`.** A line
  reaching a segment edge meets its own reflection exactly there, so it stops
  at the edge either way. The difference only shows under `turn`, or with
  `stops: own` or `none`. This is the geometry, not a bug; the `confine` hint
  says so.
- **Under turn, a line rarely meets its own copy.** Outward-heading lines
  diverge from their rotations; a meeting needs a line turned sideways or
  back. Measured: 0 of 40 straight lines, 2 of 40 turning chains. The test is
  not blind (the same probe gives 26 under mirror), it is just rare.
- **The joint is a point, not a stretch of every step.** A meeting within
  `JOINT` (1e-5) of where a line started or last branched — a child on its
  parent, siblings at their split, a parent carrying on past its offshoots,
  a root's copies at the centre — is the lines it branched from. It was
  first the opening 1e-4 of every tick's step, which a step of about 0.001
  makes one real meeting in a dozen: on `concentric` at step 20, 2–3% of
  bars crossed their own reflection, more the slower they grew. Measured
  from the point, none do. 1e-5 is wide for rounding: two arcs setting off
  along one tangent (a rounded offshoot on a curling parent) meet again only
  within about 1e-8 of their radius. `stats().stubs` counts lines met within
  0.001 of their start; widening `JOINT` tenfold left it unchanged on
  `vertigo`, `blinky`, `lattice` and `rose` at curl 120, so those are real
  meetings in dense drawings, not joints.
- **A root at the centre aimed wider than its segment starts on both walls**,
  so the meeting test cannot see it leave. `tick` checks the tip's polar angle
  under `wedge` and ends it (`wall`).
- **A family's clock is its own.** `line.born` is the family's clock, not a
  global one, so undrawing replays that family only. What a family has undrawn
  is gone for meetings as well as for drawing (`visibleFrom`), so new growth
  passes where an old family was. Without it a reborn root would stop
  against lines no longer on screen (reasoned, not measured).
- **A reborn family is a new `id`**, and `stops: own` compares ids, so a root
  never meets its previous life as its own.
- **Undrawn lines stay in `lines` until `compact`**, flagged `gone`, because
  the grid holds line indices. `compact` renumbers and refiles everything; it
  runs when undrawn lines pile past `COMPACT_AT` or half of all lines.
- **Square to the edge grows outward.** A straight line square to the radius
  where it starts only gets farther from the centre, and a positive `lean`
  tilts it further toward the rim on either side. Measured with
  `stats().inward`, the share of drawn length heading in, on seven turned
  segments from the sides, seeds 1–3: 0 at lean 47 and at lean 0, 0.66–0.95
  at −47. Roots from inside the segment are held to outward directions too.
  `flip` is the share that goes the other way, drawn on a stream of its own:
  at 0 all eight presets grow as before; at 1 it gives lean −47's numbers
  exactly.
- **Roots from the sides start on a wall**, so the wall meeting at their first
  step is a joint and skipped. Under mirror they start on the outer edge only:
  the other side of the half-segment is the middle, where the reflection does
  the rest, and bands meet their reflections there as chevrons.
- **Growth runs in fixed `TICK`s and tips move in a fixed order**, so a tip
  meets a neighbour as it stood at the end of that neighbour's move this tick
  or the last. Live, `settle` and the poster grow one drawing. Changing `TICK`
  moves every drawing.
- **Every family birth has its own rng**, salted by seed, slot and birth count.
  A new random draw belongs on a new salted stream, not on these, or every
  seed moves.
- **A line is a filled outline, not a stroke**, so its ends can be cut:
  flush with the near edge of a line it ran into, along the mirror where it
  met its own reflection tip to tip, along the wall it started on or reached,
  mitred where it turned or split, square where it is free. A stroke's caps
  can only be round (a bulb on a bold line) or square (a corner hanging past
  the line it met at any angle but 90°). Width is in the outline, so lines
  are grouped by colour alone, one `Path2D` each: a frame is colours × copies
  fills, which `stats().strokes` counts.
- **A slanted start puts a corner behind the start point**, at a negative
  length along the line. Clamping it to 0 squared that corner off and left a
  notch at every wall start and every bend — seen at 4×, gone once removed.
- **Meeting at another line's very end is not closed.** The cut follows the
  other line, which is not there past its end, so a corner hangs over by up
  to the half-width. Seen on `septa line`, where roots under `turn` start on
  walls their rotated copies run into; how often is not measured.
- **A line's width is drawn from `family.widths`**, a stream of its own, so
  moving the width handles moves no line: measured on `septa line`, seed 3,
  the same 14 lines and 67 births at one width and at 1.85–8px. Cutting the
  ends moved none either: all eight presets, seed 7, 40 s, the same lines,
  births, length, decisions and endings before and after.
- **On a narrow mirror segment, a root from the sides never decides.** It
  meets its own reflection at the middle, or leaves the frame, before its
  first step, so `split`, `keep`, `turn`, `angle`, `life`, `round` and
  `taper` (depth stays 0) move nothing, and the panel greys them.
  `farthestBar` in `settings.ts` is the closed form for how far a straight
  bar can grow; it says 13.2% for `concentric` (32 segments, lean ±42), and
  the piece makes 11 decisions at step 13 and none at step 14 (seed 942088,
  60 s). Before the joint fix, bars that slipped through their reflection
  made decisions up to step 20 and beyond. Under curl it says nothing: a
  curling bar can bend away from the middle.
- **A line is one arc.** Every line is a piece of constant curvature
  (`curve`, 0 straight): where it is, which way it heads, where its sides
  cross a cut and where it meets another line are closed forms for line and
  line, line and circle, circle and circle, and its sides are drawn as arcs
  about its centre. A line carries on into a new piece (`carryOn`) only where
  its curve changes — the end of a rounded corner, or a new curl at a
  decision — heading on as it was, with its width, depth and next decision.
  It was first a chain of straight 3° links, each a whole line: rounding
  `lattice` stood 3563 lines against 664 straight, took 1.5 s to grow a
  minute against 0.13 s and 10.6 ms a frame against 0.6; as arcs, 728
  lines, 0.25 s and 1.1 ms. It also made `soft rose` sparse (14 splits to
  `rose`'s 31) for no reason of its own; as arcs the two split alike.
- **A curl under `FLAT` (0.01 rad per half-diagonal) runs straight.** Under
  1.2° across the frame, and it keeps every centre within 100
  half-diagonals, where meeting two circles stays exact.
- **A rounded corner sets out along the line it leaves**, and bends away. Off
  the spine, that is along the mirror, and `axisOf` took it for a second
  spine: kept straight on top of the first, and every offshoot of it too —
  1664 lines on `rose` at round 0.5, against 21. A line rounding a corner
  (`aim` set) is never a spine. The spine itself stays straight under curl.
- **An arc held past a whole turn meets itself** at its start, which no
  meeting between two pieces can see; `firstMeeting` ends it there. Only a
  capped decision or the spine holds a piece that long.
- **The ground is a second growth, painted and never wiped.** `createGrowth`
  is the whole growth (lines, families, grid, clock) and draws nothing;
  `createKaleidoscope` runs two, the lines and the ground, the ground on a
  salted seed at `speed × groundPace`. Each frame paints onto an offscreen
  canvas in scene coordinates, stretched and turned with the figure under
  the lines, only what the ground grew since the last frame. A
  ground family undrawing frees room for new growth and takes no paint, so
  what grew later lies on top. Three consequences: a change to `groundTone`,
  the hue or the width reaches only new paint (painted over in about half a
  minute at 80px, measured: 69% of the disc at 10 s, 94% at 30 s, 99% at
  60 s on `eleven`); a change that regrows the drawing wipes the ground to
  black; and under `colourBy: age` a chunk takes the time it grew round the
  sweep, because it is coloured once while young, and taking its age, as the
  lines do, painted everything the first colour. With the ground off the
  lines grow exactly as before the split: `eleven` on four seeds, the same
  births, lines, length and decisions. Headless, the turned copy costs about
  25 ms a frame at any ground resolution, which is software filling 24 Mpx;
  what it costs on a GPU is read from the bridge's `frames` events: on
  Andrei's screen with ground 79, a steady 16.7 ms a frame, no late frames,
  1.4–1.9 ms to draw. `groundBlack` is the share of ground births that paint
  black, drawn per birth on a stream of its own, so black is paint like any
  colour and keeps coming back: on his bands scene, two seeds, the lit share wanders
  0.35–0.78 at 0.35 against 1.0 with none, and the lines grow the same at
  every value, the ground's on or off (measured at 0, 79 and 200 px).
- **Ground paint is incremental, and a cut end opens.** Repainting a growing
  line whole each frame laid it back over newer paint, so a covered line
  popped back the moment it grew. And the lines take a cut end whole the
  frame a line meets something, found on its middle: at 144px a stopped
  chunk's end, or the corner of a slanted start, arrives up to four
  half-widths at once — Andrei saw star points snap into place. So the
  ground paints a strip from where a line was last painted, and opens each
  cut end at the line's own speed with a square front (`behind`, `ahead`),
  painting only the change of shape (see the next note for how). Two ways
  that failed: repainting an opening end whole each frame flipped which of
  two crossing chunks lay on top the frame one finished; and opening by
  turning the edge about a corner left sub-pixel slivers whose antialiasing
  never summed to solid, a fan of hairlines and see-through wedges. Measured
  on his bands scene, the largest one-frame change of the ground fell from
  6.2% to 1.6% against a median 0.5%. A young line whose start's forward
  corner lies past its tip is drawn only out to its tip, lines too.
- **A ground chunk is a band cut by half-planes, and its new ends are drawn
  as pieces.** `groundShape` takes the band from `lo` to `hi` along the line
  and clips it by its start's cut and, once stopped, its end's, each pushed
  half a buffer pixel past a mirror (`reach`), so a frame paints only the
  band's two new ends. Andrei saw older paint show through where a chunk met
  its reflection, a dithered thread down each mirror. Three causes, each
  found by replaying the painting in Node and testing points either side of
  a mirror: `outline` joins cut corners straight, so a short wide chunk
  whose two cuts cross folded over itself and filled with a hole; on a
  curve a part-opened end's edge came off the cut, so part of the end was
  painted at once and the rest round it later, over whatever came between;
  and a shape less the shape before shares a cut edge with it, which the
  canvas never quite cancels. Seams on mirror crossings in the dome at 25
  s, frame by frame: 42% before, 4.8% after, all chevron points; between
  mirrors 2.3% to 0. Without `reach` 20%. Grown in one-second steps
  (`settle`, the poster) faint lines remain at 19%: a step paints in array
  order, not in the order things grew.
- **An old mirror is that seam put back on purpose, per root.** Andrei liked
  the thread where it broke up the solid middle, so `oldMirrors` draws, once
  per ground birth on its own stream, the roots whose ends on nothing fall
  short of the mirror (`Wear`, `frayed`). The solid part is clipped as deep
  as the end can fall; the strip between that and the mirror is cut into
  teeth a css px long, each edge running between two depths of `fray`, a
  noise of position along the mirror, so the thread is the same in a poster,
  in `settle` and on screen, whatever the frames. A depth of `-reach` is
  sealed. `mirrorWear` scales the depth by an oscillator taken at the moment
  that end met the mirror, never at the frame. Only cuts through the centre
  are worn: a mitre at a split or a turn is on nothing too, and wearing it
  opened threads inside chunks, which the count between mirrors caught. The
  dome at 25 s: threads on 62% of mirror crossings with every root old, 4.8%
  with none (unchanged), at most 2 faint points between mirrors; headless
  frame time 40.9 ms against 39.7, interleaved twice.
- **Painting only what grew records time in the paint.** Each strip takes
  the tone of its frame, so a tone that moves while a chunk grows leaves a
  ramp along it: Andrei swept ground tone by hand and found the depth in it.
  `groundSwing` and `lineSwing` make that an oscillator per layer, each with
  its own period, a chance per growth and a gate. The swing is a function of
  the time a stretch grew (`swungTone`, `gated`), never of state, so a ramp
  is the same however often it is painted. Its draws are per family birth, on
  a stream of their own (`familySwing`): a family's lines share one, so the
  ramp runs on unbroken through a carry-on or a split. The gate stops the
  swing's clock rather than resetting it, so it holds and resumes with no
  step (checked: runs 2 s, holds 5 s, runs from 7 s, at a 10 s gate). With
  every swing at 0 the lines and the ground are pixel for pixel what they
  were (four scenes, both grounds' own seed, before and after).
- **The lines are redrawn every frame, so their ramp is drawn, not painted.**
  A swinging line is a gradient along its chord, a fill per line per copy;
  or, where many lines share few colours (by depth, by age), flat pieces cut
  at 40 tone levels and batched by colour — whichever makes fewer fills
  (`piecesBeat`). A line too short to change by a level is one flat fill.
  Gradients alone on `lattice` were 9648 fills a frame; the pieces make 792.
  Headless costs about 0.035 ms a fill, so it reads 25–35 ms there; on
  Andrei's GPU 550 fills drew in 0.5–1.9 ms, and his trace will tell.
- **A straight ground is not a growth.** Under `groundForm: straight`,
  `groundCount` lines (`Stroke`) each cross the wedge — half a segment under
  mirror — from where their whole width first touches it to where it last
  does, any direction and offset alike, and start again elsewhere once
  across. Each frame's strip is cut to the wedge by two half-planes a pixel
  wide of it (`clipBy`), so every end lies flush along a mirror and copies
  meet with no seam (seen at 2×). Nothing stops one and nothing ungrows. Only
  the wedge and the seed restart it; the lines' growth settings do not.
- **The moving layer meets only itself, and the mirrors cut it.** `moving`
  roots grow a third growth (`createGrowth(movingOf(…), true)`) between the
  ground and the lines, on a seed of its own, free of the walls. Each family
  is drawn moved as one rigid piece (`motionOf`): turned about its root by
  `sweep`, and a root from the sides slid along its side by `slide`, each on
  its own period (within a third of `motionPeriod`) and phase, drawn per
  birth on a stream of its own. A meeting is only right where the two lines
  stand as they grew, so a family meets only its own lines in its own copy
  (`selfOnly`): never another family, never a copy, never its reflection.
  Each copy is clipped to its wedge, a pixel wide, as a kaleidoscope's
  mirrors cut what tumbles behind them, so a line run past a mirror is cut
  flush there and its reflection closes it, wherever the family has moved.
  With `moving: 0` the five scenes checked (his, deep, vertigo, by copy,
  gypsy) are pixel for pixel what they were; on gypsy at 8 moving roots
  (slide 0.2, sweep 25) `stats().moving` read slid 0.18–0.2 and swept 22–25°
  over four seconds, 0 and 0 with both set to 0, and from the centre slid 0.
  `slideWay` other than `both` slides every family one way for its whole
  life, `slide` per period from where it was planted (`family.at` is its
  birth on the growth's clock), so the figure streams out or in. Measured on
  `tunnel`, five moments over six seconds: outward, every family out (16–18
  of 16–18); inward, every one in; to and fro, a mix (4–12 out).
  **Motion reads `moving.exact()`, not `now()`.** The growth's clock moves in
  whole 1/60 s ticks, and a display a hair off 60 Hz, with a millisecond of
  jitter, drifts across that grid: a frame steps two ticks, the next none.
  Lines growing hide it; a whole star sliding against the smooth spin shows
  it as a stutter, which Andrei saw on the dome. Over a simulated minute,
  frames advancing 0 or 2 ticks went from 39 (59.94 Hz ±0.2 ms) and 26
  (60.05 Hz) to 0 and 0 drawn at `now + owed`.
- **Oscillators are a source a control can follow** (#363). Built here and
  lifted out unchanged once driven: the values are the section's
  `oscillator.ts`, and the bank's and each route's controls are the kit's
  `kit/oscillators.ts`. What stays here is what only this piece knows: which
  layers turn a route off (`routeOff`), its voices (scene, root, line) and how
  a line keys its copy (`voiceKey`). Three in
  the panel, each a shape, period and spread, in a box of its own. **How
  many copies run (per scene, root or line) belongs to the control using
  it**, `<route>Per` beside each `<route>By`, so one oscillator can run per
  line for the hue and per root for growth; `oscOf(settings, route)` puts
  it into the `Osc` it hands out. Growth and motion offer no per line, since
  a family grows and moves as one, and normalize turns line into root there.
  Addresses written while it sat on the oscillator keep it: `osc<n>Voice`
  is retired and still decoded, and normalize hands it to each route on that
  oscillator that the address doesn't give its own per.
  **A line's own copy is fixed for its life**: `voiceKey` hashes the line's
  `self`, and a read at birth uses its `bornAt`. Both are set when the line
  starts, and `continues` hands them on to every piece that carries it on
  (`carryOn`) or bends it (a turn), as it hands on the width. A line is many
  `Line` pieces, so anything hashed from the piece's own `depth`, `born` or
  `t` changes at each joint. That happened twice: keyed on `depth`, which
  `decide` bumps at each decision, the whole line jumped; keyed on the piece's
  start, each joint stepped to a new hue. On the dome either was 13 jumps in
  20 s, about every 1.2 s a line. The test in `tests/oscillator.test.ts` pairs
  each ended piece with the one starting at its tip, because a map keyed by
  `Line` object never compares two pieces and passed with every joint
  changing. Andrei liked the change and not the
  jump ("gradually changing colour and thickness than jumping between them"),
  so the dome reads its hue live instead, on a 7.5 s triangle, matched to that
  pace (a random jump moves a third of the sweep). Read live, a hue is cut by
  the degree rather than to 24 shades (`hueStep`), so it moves at most 2° a
  frame on the dome instead of 8° steps; that costs no frame time measured.
  A family's `births` also changes under its gone lines, which are never drawn.
  The scene's one copy (key 0) runs at the period set: spread strays copies
  from one another, so it does nothing to the scene copy, and its control is
  greyed out then. The straight ground has a clock of its own,
  `strokeClock`. Under straight the ground growth never advances, so a read
  of `ground.now()` stood still: a live hue never moved, and one read at
  birth slid with each stroke's age. **Still open**: on the swing and wear
  routes, "scene" reads the oscillator at the family's own time (`grewAt`),
  so it is the same phase at each family's birth rather than one clock, as
  it is for speed, hue, width and motion.
  Growth speed,
  the width band and the hue sweep can each follow one in
  place of their slider, read live or at the moment a line or family was
  born. Growth speed becomes **a rate per family**, scaling that family's
  whole clock (growing, holding, undrawing), so time is still distance
  within a family; the ground keeps the one speed, because its paint opens
  cut ends at it. `grewAt` still divides by the slider's speed, so under an
  oscillating speed the tone swings' timing is off; nothing has been done
  about it. With every source on its slider the rate is exactly 1 and the
  width takes `thick` as before, so the presets are unchanged by
  construction. Under the dome at 10–30%/s, oscillator 1 per root read at
  birth gave 9–15 different rates at a time between 1× and 3×; per scene,
  one.

  **Every sweep can follow one too** (`ROUTES` in `settings.ts`): the
  ground's and the lines' tone swings, old mirrors' wear, and the moving
  layer's slide and sweep each take "own period" (the built-in sine, as
  before) or an oscillator, whose value replaces the sine's 0–1 and whose
  period replaces the period slider (greyed meanwhile). The gates stay
  built-in square waves: holding a swing needs its on-time integrated, which
  a shape in general has no closed form for. Slide and sweep read the same
  oscillator on two keys, so they keep apart; one-way slide under an
  oscillator slides from the root by its value, so a saw is a one-way
  slide that jumps back. A hue oscillator **replaces colour by entirely**,
  copy colouring and straight ground strokes included, so colour by greys
  out; straight strokes now draw their colour's random number whatever
  colours them, so colour by moves no stroke's start (every straight preset
  already drew it, so none moved). Measured by canvas diff under
  `settle()` with spin 0 (spin's angle carries the live frame's fraction
  and adds noise to every edge): each route against its own period moved
  5–44% of pixels; the same switch with its layer off moved 0–0.3%.

  **What one costs** (2026-12-05, 1200×900 headless, timing 60× `settle(0)`,
  which only draws, alternating cases in one page): a read is 60–190 ns, random
  dearest. Every route on one oscillator per line drew a frame in 11.6 ms
  against 10.2 (noise ±0.1), and all of it was the lines' swing. That's the
  **period, not the oscillator**: `rampOf` lays sixteen stops a swing, so a
  0.5 s period makes up to 64 stops a line. The own period at 0.5 s costs the
  same; the oscillator at the own 6 s period costs nothing. In the address, the
  three oscillators and their routes are 97 of 420 bits with each route's per, 88 characters against
  66 without them.

  **A canvas in the panel is a canvas**: the piece's own `canvas` rule
  (fixed, full-screen) took the shape icons too and stretched them across
  the page; it is `#field` now.
