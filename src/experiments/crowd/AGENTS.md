# Crowd — notes for agents

A first-person walk through a crowd. White circles on black, nothing else in the
world: no ground, no bodies, no sky. Read `../AGENTS.md` and `../GLOSSARY.md`
first; this file is only what is particular to this piece.

## What the piece is, in his words

"the most significant development here is the active gaze. people dynamics,
obstacles, chase - all are variations of what we have done before in other
experiments. it's the first person view with active, natural gazing around is
what makes it feel different." (2026-09-28, `seed.md`.) So the gaze in
`stroll.ts` is the part to protect: a change anywhere that makes the head
steadier, more predictable or more tied to the course is a change to what the
piece is, however much it tidies something else.

## The one thing to understand before changing anything

**There are two people in this piece and one of them is the camera.** `throng.ts`
is the crowd; `stroll.ts` is the person carrying the view. They run the same
avoidance against each other, which is the brief's own sentence — "we have to
negotiate the crowd without running into each other" — and it is the difference
between a walk and a vehicle driving through a crowd that parts for it.

The consequence worth holding on to: **`course` is derived and `yaw` is not the
same thing.** The body goes where the negotiation puts it. The head points where
it is looking. Anything that sets `course` directly has removed the negotiation.

## The camera is bolted to the body, so the body's facing is a camera problem

Two reports, one line of code, and the same mistake twice: **the facing tracked
the velocity.**

- **"Strange jitter… in video games that usually indicates collisions."** It was
  not the collisions. `course` chased `atan2(vy, vx)` through a hard rate limit,
  and the instantaneous velocity is being shoved about by up to 7 m/s² of
  avoidance — more than two degrees of direction per 1/120 s step. A rate
  limiter has no inertia; it clips a jittering target instead of filtering it.
  Measured: the turn direction reversed on 14% of steps, a 15 Hz shake, with the
  rate pinned at its 115°/s cap in all three scenes.
- **"I'm trying to work out if there's strafing."** There was none, by
  construction: if the facing _is_ the direction of travel then the two can
  never differ. Median offset 1.4°, 90th percentile under 8° — in a seven-metre
  corridor, where stepping sideways is the only way past anybody.

Both fixed by the same change of subject. The body faces **the line it means to
walk**, sprung rather than rate limited, and the crowd displaces it off that
line — which is what a sidestep is. `STRAFE_LIMIT` is where it stops being one
and the shoulders come round.

| scene      | facing rms    | reversals    | strafe p90   |
| ---------- | ------------- | ------------ | ------------ |
| market     | 26.8 → 3.3°/s | 8.6% → 0.9%  | 4.9° → 10.8° |
| concourse  | 23.9 → 2.9°/s | 12.8% → 1.2% | 3.8° → 7.8°  |
| the street | 35.8 → 9.8°/s | 14.1% → 1.4% | 7.6° → 11.0° |

**The general lesson is the one the neck already taught**: a rate limit and a
spring are not two settings of the same thing. A limit clips and leaves the
clipped shape; a spring filters. Anywhere this piece points a camera at
something that moves, it wants the spring.

## A mechanism nobody has seen fire is a claim, not a mechanism

The section says this about checks. It is just as true of the code, and this
piece has now done it: the body was supposed to turn when the neck ran out of
range, written as `if (Math.abs(yawOffset) > NECK_LIMIT)`. But `yawOffset`
springs toward a glance target that is **already clamped to `NECK_LIMIT`**, and
the spring is critically damped, so it never overshoots and the branch was
unreachable.

The result was a walk in a straight line. Measured over five minutes of the
market: thirty-two stops, and the median change of heading across one of them
was **1.1°**, the largest 2.9°. Everything else was a slow aimless drift of about
±30° that wandered back to where it started. Both the note and this file claimed
the behaviour, and nothing anywhere contradicted them — it took Andrei asking
"am i always moving in the same direction or do i ever turn" to find it.

**What is worth copying is not the fix but the shape of the bug**: a conditional
whose guard is bounded by the same constant that bounds its subject. Anywhere
this piece clamps a value and then tests it against that clamp, the test is
dead. Grep for `NECK_LIMIT`, `STRAFE_LIMIT`, `PITCH_UP` and `MAX_ACCEL` before
adding another.

A stop changes direction now, and the trigger is the one a market actually uses:
you look at something and then go to it. The corridor is the control — in a
seven-metre street the pull toward its line beats the glance and the heading
stays inside a few degrees, which is what walls are.

## How the crowd is tested: the decision, not a world that produces it

Andrei, on #287: "we don't need a 100s of walking to test stopping. testing a
random number generator doesn't require a world built on that. if we're testing
collision detection - limit to that. if we're testing turning - do that."

The checks used to walk the market — nine thousand people — for one to five
minutes and read statistics off the result: 880 s of the unit job, one test
alone 271 s. So each of the walk's decisions is now **a pure export of
`stroll.ts`** that `createStroll` calls: `spellLength` (walking or stopped),
`glanceKind` (what a glance is about), `sweepFor` and `spotSpread` (how far it
goes), `aimAt` (where a look puts the head),
`neckStep` and `courseStep` (the two springs), `facingTarget` (the sidestep),
`turnsToLook` (a stop becoming a turn) and `confinement` (a corridor holding the
line). They were lifted out with the arithmetic and the order of the random
draws untouched, which a seeded twelve-second trace of every preset confirmed
byte for byte. `tests/stroll.test.ts` checks each one with the inputs that
matter, and every historical fault in this file was put back and seen red there.

**What still walks is wiring, in a world sized for the check.** `reach` sizes
the world, so a walk that needs a stop to happen walks a world of reach 12 with
almost nobody in it (0.1 s), and the overlap check walks a crowd of reach 30, just
wider than the detail radius, for four seconds. Before adding a long walk, find
the decision it is waiting for and call that instead. `tests/draw.test.ts` does
the same for the frame: it puts somebody two metres away rather than walking
forty seconds until somebody happens to come close.

**The files claim is not tested, and the old test did not test it either.** It
read how often a walker's nearest neighbours go the same way, before and after
two minutes. Measured 2026-10-16: the market as shipped went 0.485 → 0.597, and
with `spacing` at its floor of 0.3 — a tenth of the avoidance — 0.501 → 0.565,
both past its `+0.05`. In a small world the weakened crowd scored _higher_, on
that statistic and on a lateral-only version. So the statistic mostly sees
where re-entered walkers land. It was removed rather than kept as coverage; see
"What is not here".

**The chase is decisions too.** The person in red's were inside `throng.ts`'s
closure; they are **`runaway.ts`** now — `flee` (the catch, the bolt, the
re-arm, the run/dawdle switch), `pickHide` and `keepCover` (the boulder), and
`junctionHeading` (the corner at an aisle crossing) — lifted out the same way,
with the same seeded trace plus five chase variants byte-identical. The throng
keeps one `RunawayState` and passes a `RunawayWorld` whose ground, settings and
stream are getters, because each is replaced on a rebuild or reseed; a world
captured by value would go stale silently. My side of the chase — the two-way
gaze's `chaseSpell`, following their trail, being stopped by a stall, standing
with them when caught — is checked in `tests/chase.test.ts` against a scripted
person in red on empty ground, and theirs in `tests/runaway.test.ts`.

**`structure.test.ts` walks seconds, not minutes.** It used to chase for two to
four minutes at a time and walk hills and lanes for up to ninety seconds: 81 s.
Tobler's pace, the lane push and my team's places are checked as functions
(`hikingPace`, `lanePush`, `teamSlots`), with three to twenty seconds of the
throng to show it calls them; my gait, my course round the loop and my gaze at
a run are walked on the scene's own way with nobody else on it (`me` in that
file). 3.4 s of test time, measured 2026-10-16.

**Behaviours that compose are tested apart.** Andrei, on #287: "if a static
crowd can bob and a small crowd can walk in the same direction, we can assume
that a walking crowd can bob. gazing around doesn't require a full infinity of
people to be useful". The bob is **`headBob` in `body.ts`**, one function for
everybody's head and mine; it is checked on a head going nowhere with its phase
swept through a stride (`tests/body.test.ts`), one drawn frame shows the crowd
is drawn with it (`tests/draw.test.ts`), and the runner's walk, which happens
anyway, shows mine is. **Shrink a world only as far as its check can still
fail.** Measured 2026-10-16 with the fault put back: companions keeping station
needs a crowd that pushes — with the spring removed the median gap read 0.89 m
among 45 people, a pass, and 2.66 among 136. **And where no size will do, find
the decision.** How far a glance swings walking and stopped is **`sweepFor`**,
and where that puts a spot is **`spotSpread`**; both were inline, and the only
check was a 45-person walk's percentiles, which could not see them — the stopped
p90 read 14.5 against its line of 20 at density 5 as shipped, and raising the
walking sweep to the stopped one moved the walking p90 _down_. The walk that is
left has two people in it and checks the neck's wiring.

## The gaze has two axes and a subject

- **`pitch` is a bias, not a lock**, and holding the vertical fixed while the
  horizontal wandered was half a head movement. The glance target is computed as
  an _absolute_ angle and then taken back to an offset from the bias, so a face
  at eye level cancels the bias instead of adding to it. Glancing at a person
  aims at **their head**, which means looking at a child is looking down by
  exactly as much as a child is shorter — free, and the kind of thing this piece
  should get for free.

- **A hold shorter than the neck's settling time is a movement the head never
  completes.** The ground glance reused the 0.15–0.5 s walking hold against a
  neck that settles in about half a second, so a look aimed 22° down measured 8°
  and the vertical wander barely existed. Each kind of look now has its own
  hold. If a glance ever looks like it is not arriving, check the hold against
  `NECK_OMEGA` before touching the amplitude.

- **A companion is placed to be at the edge of vision, not squarely beside.**
  Two people walking and talking are abreast, and abreast is 90° off your line of
  travel — past what a neck holds and outside the frame at any sane field of
  view, so a companion there is somebody you can only see by turning your whole
  body. About 40° and a metre away is inside the frame's corner: there without
  being looked at, and centred by a glance.

- **The gaze invents its subjects, and that is the mechanism rather than a
  workaround.** "We're only drawing heads. if we only followed things that are
  there, we'd only be following heads. we want to follow birds, rocks, etc. So
  sometimes we need to invent a thing to look at (and not show it)."

  About two glances in five go to a point in the world with nothing rendered at
  it — 9% overhead and moving, 30% on or near the ground. **Do not "fix" this by
  restricting the gaze to drawn objects.** In a piece whose only object is a
  head, that produces a gaze that tracks heads and nothing else, which is the
  renderer's gaze rather than a person's. If something ever _is_ drawn up there,
  the invented subjects stay: a person looks at more than a piece renders.

- **A companion is for perspective, and that bounds how much to build.** "Just
  having some companions provides perspective. because i see what i 'see',
  having a companion makes it look somewhat like a third person view." A head at
  a known size, a known distance and a steady place is a reference the rest of
  the picture can be read against, and a first-person view has nothing else
  playing that part.

  **A shuffle was built and deleted**: six stations including two behind, traded
  every 7-22 seconds, so people drifted ahead, fell back and overtook. It worked.
  It earned nothing — "we don't need to overdo the constellation modeling… i
  don't think they add any value" — and a companion behind you is no reference at
  all, because you cannot see them. Three fixed stations, all in shot.

  **Fixed does not mean static, which is the thing that made it safe to delete.**
  Measured against their own stations, companions sit 0.18 m off at the median
  and swing to 0.87 m: the crowd jostles them, the formation is a spring rather
  than a clamp, and they bob with their own gait. At a metre away half a metre is
  ±27° of movement in frame. The shuffle was adding motion to something that was
  already moving.

- **Companions are taken from the crowd rather than made specially**, so they
  are ordinary people with ordinary heights and gaits — which is what stops them
  reading as a different kind of object from everyone around them, and is why
  you can end up walking with a child. What makes them companions is that they
  keep station in the observer's frame and are never re-entered at the boundary.

## Traps, each of which happened

- **`height` is a stature, not an eye height, and it cost the whole framing.**
  The setting was eye height for an afternoon, so `1.70` meant a person 1.82 m
  tall — taller than nine adults in ten — and every preset built on it put the
  entire crowd below the horizon. **Nothing about the picture said so.** It read
  as a crowd of short people, which is a thing crowds can be. Eye height is
  `EYE_RATIO` of stature, in `body.ts`, and the gap is 11 cm.

- **There is no contact term, and the reasoning that would put one back is
  written out in `steering.ts` so nobody has to re-derive it.** An overlapping
  pair is handled by the anticipation: `timeToCollision` returns 0 rather than
  something unusable, the closest-approach direction collapses to the line
  between them, and `TAU_FLOOR` makes the shove firm. A contact term was added,
  measured against a control across all five scenes, and found to leave the
  **worst overlap identical to three decimal places** in every one. Do not put it
  back without a measurement that says it does something.

- **`entryAngle`'s obvious justification is false and its real one is a
  measurement.** The first version of this file said a uniform re-entry angle
  drains the crowd from the side you are walking into. It does not: the uniform
  version is self-correcting, because anybody put back on the wrong side is
  already leaving and is simply re-entered again. The density is identical. What
  the derivation buys is **2.35x fewer re-entries** — 99 a second against 232 —
  and that is what `src/experiments/crowd/tests/throng.test.ts` guards it on.

  **The cost of getting this wrong was a check that could not see its subject.**
  "Does not thin out on the side it is walking into" was written to guard
  `entryAngle` and passes against a broken one. It is still a good check of
  everything else about the disc; it simply never covered the thing it was named
  for, which is the shape the root `AGENTS.md` lists first.

- **The spatial hash holds indices, so anything that shrinks the crowd has to
  rebuild it — and getting that wrong is a crash, not a stale neighbour.**
  `stroll.step` runs _before_ `throng.step` and reads the hash from the previous
  step, so a `restock` that pops anybody leaves the observer dereferencing people
  who no longer exist on the very next frame. It reaches the page from an
  ordinary drag of the density slider, in the shrinking direction only.

  **No unit test here shrinks a crowd**, which is why the whole unit suite was
  green through it; the browser spec's settings round trip caught it. That is the
  division of labour working, and worth keeping in mind when adding a check: the
  unit tests build a crowd and walk it, and almost never change it underneath
  itself.

- **A statistic over the crowd has to say what it does with people who are
  standing still.** The counterflow test (since removed, see "How the crowd is
  tested") measured how often neighbours agree on a direction, and its control
  failed at 0.38 against an expected 0.5 — which sent
  this session after the random number generator. The primary has 22% of the
  crowd standing, `Math.sign(0)` matches no walker, and `0.22² + 0.78²/2` is
  0.353. **The control was working and the expectation was wrong.**

- **The pitch is a rotation of the camera frame, not an offset of the screen** —
  and **two points at eye height cannot tell the two apart.** For them the
  rotation reduces exactly to `focal · tan(pitch)`, the same number at every
  distance, so a test built on those passes either way. What discriminates is two
  points at different heights and the same distance.

- **Everything behind the eye must be refused, after the pitch rather than
  before.** A negative depth divides to a _mirrored_ position in front of the
  camera, so the crowd behind you is drawn across the crowd ahead of you, at
  plausible sizes in plausible places.

## The two budgets, which are the piece's real shape

Both are ceilings on the frame, both are stated, and both are reported.

- **`reach` sizes the world and `MAX_PEOPLE` caps what it can afford.** The
  world is a disc of radius `reach`, intersected with a corridor of width
  `width`, travelling with the observer. `stats().budgeted` says whether the
  budget cut it short of what `reach` asked for.

  **`fade` used to size it, and that was the mistake.** Tying how far you can
  see to how many people exist made a long view and a dense crowd mutually
  exclusive, and the piece paid for depth by washing out the near layers —
  reported as "distance appears to introduce linear fog; more clarity needs to
  be preserved in the closer layers". They are two questions. `reach` is how far
  people are, `fade` is how far you can see, and neither constrains the other.

  **The affordable radius is bisected, not solved.** It used to be
  `sqrt(MAX / (perM2 · π))`, the answer for a full disc, which is wildly wrong
  once there is a corridor: a 7 m street holds a fiftieth of the people a disc of
  the same radius does, so the disc formula clamped a street to a tenth of the
  reach it could easily afford.

- **A crowd that visibly ends is now a choice, and this reverses a decision
  recorded here yesterday.** That entry said the far edge must be hidden by the
  fog and that fading the last stretch out to disguise it was the wrong fix. The
  second half still holds. The first no longer does, because the reason has
  changed: the edge used to sit at an arbitrary distance nobody chose, imposed by
  the budget, and now it sits where `reach` puts it. A crowd that runs out at
  80 m with empty ground behind it is a thing Andrei asked to be able to build.

  `stats().edge` is still how bright a head at the boundary is, and it is still
  the number to read — but the threshold is no longer 0.03. Checked by eye at
  0.076 and 0.108, neither shows a wall, because the far heads are sub-pixel and
  merge into the band before the boundary reaches them. **The test's ceiling is a
  backstop, not a claim that everything under it looks right**; that question is
  visual and the check cannot see it.

- **`DETAIL` caps the avoidance**, and is derived rather than guessed: nobody
  outside it avoids anybody. The force is cut off at `CUTOFF` seconds in
  `steering.ts`, and the fastest pair this piece can produce closes at the top of
  the pace band plus the top of the observer's. Four seconds of 5.2 m/s is 21 m,
  so 24 m skips no encounter that had begun. **Raising `BOUNDS.paceHigh.max` or
  `BOUNDS.walk.max` without raising `DETAIL` breaks that**, and the test says so
  in arithmetic rather than in prose.

  Its visible consequence: past `DETAIL` the crowd interpenetrates freely and
  carries those overlaps in as the observer walks. That is why `stats()` reports
  **`overlapsSeen`** as well as `overlaps` — the far ones are invisible and the
  near ones are not, and a check on the total would pass a piece that was
  visibly broken. Measured at 0.02–0.19 pairs a step within eight metres.

  **Its other consequence is a density step at the radius, and it is left
  alone.** Anticipation reaches four seconds ahead, which is a long-range
  repulsion, so the crowd inside `DETAIL` relaxes outward and the surplus sits
  just beyond it: 214 people against 286 over equal areas either side. A circle
  at a fixed distance projects to a fixed height in the band, so in principle
  that is a horizontal seam that never moves however far you walk.

  It was chased. Fading the force out over the last nine metres — the standard
  treatment for a truncated potential — made it very slightly **worse**, 0.714
  against 0.747, so the step is not the truncation and that change was reverted
  rather than kept for its story. Then a render was looked at: there is no seam,
  because at 24 m a head is two pixels and the band is already a continuum. It is
  recorded here rather than fixed because the fix would be to run the
  anticipation everywhere, which is the whole frame budget, for something nobody
  can see.

## The corridor

`width` confines the crowd laterally, and three things had to change together
for a street to read as a street rather than as a square with a stripe in it:

- **Sample within the corridor; do not clamp into it.** Clamping does not discard
  the points outside, it stacks every one of them on the two boundary lines. A
  4 m corridor in a 113 m world rejects 96% of disc samples, so 96% of the crowd
  was placed on two lines with nothing between them — 33 heads reached the screen
  out of 632. `corridorPoint` in `random.ts` samples the chord properly.
- **The walls are soft and one-sided**, so the ground reads as running out rather
  than as a barrier being hit — and the observer gets the same wall, or they walk
  out through the side of the street and watch it go past from the verge.
- **The observer walks _along_ the street.** Free wandering is right on open
  ground and wrong the moment there are walls: in a seven-metre corridor it had
  the observer walking diagonally into the side, so the channel receded off the
  edge of the frame instead of down the middle of it. The pull toward the
  corridor's line grows as it narrows and is nothing at all on open ground.

**Laterally the corridor is fixed in the world, not carried with the observer.**
One that followed them sideways would keep them permanently down its middle,
which is not what walking along a street is like.

## The frame, in numbers

Measured headless with no GPU at 1600x1000, which the section notes is
pessimistic in absolute terms and trustworthy in ratios. The cost is the
**anticipation**, not the draw and not the population: `avoiding` barely moves
as `reach` grows, because the far crowd only advects.

| scene                                         | people | avoiding | ms per second of walk | fps |
| --------------------------------------------- | ------ | -------- | --------------------- | --- |
| density 48, reach 40                          | 2,413  | 914      | 314                   | 60  |
| density 48, reach 70                          | 7,389  | 822      | 387                   | 60  |
| density 48, reach 110 (budget-capped at 96 m) | 14,000 | 879      | 556                   | 38  |
| density 12, reach 200                         | 10,691 | 209      | 193                   | 60  |
| density 35, reach 120, width 8                | 632    | 141      | 35                    | 60  |

`MAX_PEOPLE` is **9,000**, between the last two rows that still hold 60 fps and
the one that does not. **A corridor is nearly free** — its ground area is a
fiftieth of a disc's — which is why a street can have a reach a square cannot.

`density`'s track stops at 100: 60 fps holds to 95 and falls to 17 by 120.

Two things bought the headroom, and a third is in the code that did not:

- **`Math.sqrt` of the sum, never `Math.hypot`**, in anything inside the step
  loop. `hypot` guards against an intermediate overflow on numbers this piece
  cannot produce.
- **The gait is only advanced inside `DETAIL`.** `cadence` costs a `Math.pow`,
  and a head's rise at 24 m is six tenths of a pixel. A frozen phase resumes
  where it was left and phase is arbitrary, so the boundary is invisible.
- **One `fill()` per brightness, not one per head — and this is the one that
  did not.** `draw.ts` batches by a logarithmic alpha bucket, 108 fills for 1,200
  heads. Its docblock claimed one fill per head would be "several frames' worth
  of work"; measured with `stats().drawMs` it is **1.50 ms against 1.09**, a 27%
  saving on a draw that is a fifteenth of a frame. Keep it — four lines, and it
  scales with the head count rather than against it — but **do not come here
  looking for headroom.** The frame is the anticipation, by an order of
  magnitude.

  The general lesson is worth more than the number: **`fps` cannot answer any
  question about the draw**, because a loop capped by the display reports 60
  whether a frame paints in 1 ms or 10. Every "this made it faster" in this
  section wants a stat that is not `fps`.

**The step stays at 1/120.** 1/60 is exactly half the cost and was measured: it
opens overlaps of up to 13 cm in the densest counterflow where 1/120 keeps
`closest` at zero. The saving is real and it is not worth that.

## The settles, which are wall-clock somebody waits

`settle()` is synchronous, and costs roughly a third of a second per second of
walk at a market's density. Three surfaces want it and only one can afford it:

| surface              | seconds of walk | why                                           |
| -------------------- | --------------- | --------------------------------------------- |
| `poster.ts`          | 0               | the capture, and the index's live plate       |
| reduced-motion still | 2               | a page load, for the audience asking for less |
| the note's backdrop  | 4               | a page load, behind a sheet of text           |

The still and the backdrop were 25 and 45 and were an eight- and nine-second
freeze on a page load. What made the short ones acceptable is that **`restock`
now places nobody inside anybody** — rejection sampling against a grid built as
it goes — which is most of what the long settle was buying. The poster gave up
its 45 for the same reason on 2026-11-06, when the index started drawing it
live; `poster.ts` has the comparison. What a settle still
buys is structure, and **a still cannot show structure that is defined by
motion.**

## Stats: which are computed and which are filled while drawing

The distinction `tests/AGENTS.md` asks every piece to state, because a stat
filled during the draw is stale until a frame has run and comes back as an
ordinary plausible number.

- **Filled while drawing**, so wait a frame after a `set()`: `drawn`, `fills`,
  `largest`, `drawMs`, `fps`.
- **Computed in `stats()`**, so good immediately: everything from the crowd —
  `people`, `avoiding`, `world`, `edge`, `children`, `grouped`, `closest`,
  `overlaps`, `overlapsSeen`, `nearest`, `clock`, `reentries` — plus `me`,
  `budget` and `running`.

`closest` and `overlaps` are **per step**, not cumulative, so a single read is
one instant of one step and a single unlucky pair moves it a long way. Average
over a run, the way the tests do; a one-shot read of `closest` sent this session
chasing a regression that was one pair.

## Landmarks: considered, declined, and the reason is the piece

**Nothing is above the band, and adding something would cost the thing the piece
is.** Andrei, asked whether the empty sky was a gap: "it's a 'brief' because
nothing was specified to be there, so it's empty as expected. adding landmarks
would probably add more character to the scene, but it would also break up the
'moving infinity' that is presented."

That phrase is his and it is the clearest name anything has for what this does.
The crowd has no edge and no landmark, so **there is no fixed point to measure
progress against and the walk cannot arrive anywhere.** A tower, a building
line, a horizon feature — any of them would give the eye something to hold, and
not holding is the whole effect. It would also make the observer's wandering
legible as _going somewhere_, which it is not.

So this is a rejected approach rather than an unbuilt one. If it is ever
revisited, the thing to preserve is that no landmark stays in frame long enough
to be navigated by.

## The structured crowd: a lining, a path, teams

Added 2026-09-25 for the parade, teams and trail scenes. **Everything in it is
off at the values every older preset states** — `lining: 0`, `bend: 0`,
`climb: 0`, `team: 0` — and the old placement and re-entry are kept verbatim
for that case (`structured` in `throng.ts`), because every measurement in this
file was taken on them. Do not generalise that branch away without re-measuring.

- **Watchers are a role, not a mood.** A watcher is always standing, is only
  re-entered into the lining, and is held there by walls on both sides. They
  are sorted to the end of `people`, and two things depend on it: a group is a
  contiguous run of walkers, and companions are the first few people. Anything
  that reorders `people` in a lined scene has to keep that partition.
- **A heading is held in the path's frame.** `desired()` turns it onto the path
  at the person's `x`. On a straight path that is the identity and is skipped.
- **On a narrow trail the walls steer everybody round the bends on their own**,
  so "is the crowd moving along the path" cannot tell the rotation from its
  absence — that check was watched passing with the rotation deleted. What the
  walls cannot do is spread people across the way: a crowd shoved round a bend
  rides its outside edge. `src/experiments/crowd/tests/structure.test.ts` asserts on that,
  0.47 of the half-width from the centre with the rotation against 0.64 without.
- **On level ground a winding trail is invisible from inside it.** Every head
  is within a metre of eye height, so the whole line collapses onto the horizon
  and its bends are only a spread from left to right. That is why `climb`
  exists: relief lifts the far bends off the horizon. The ground is added to the
  eye and to every head, and nowhere else — the simulation is still 2D.
- **`effort` is Tobler's hiking function and it takes a minute to show.** The
  concertina — density on climbs over density on descents — was 1.3 at forty
  seconds and 2.1 at seventy-five, against 0.8 with it off. A shorter test would
  read the mechanism as weak.
- **`keep` saturates by 0.4.** The share of walkers on their own side of a
  4.5 m two-way trail was 0.45 with no rule, 0.88 at 0.2, 0.997 at 0.4 and 1.000
  at 1. Its first hint claimed an overtake "still steps across the middle" at
  any strength; measured, at the top nobody does. Say what a setting does at a
  value only after reading the number at that value.
- **Past three companions the slots are a team block with me in the back row**
  (`teamSlots`), which keeps the rule above: nobody behind me. `companions`'
  address slot was retired and re-appended when its range grew from 3 to 15.

## The runner, the chase and the loop

Added 2026-09-26.

- **Running is a gait, not a speed.** Above a Froude number of 0.5 (`runSpeed`,
  about 2.1 m/s for 1.76 m) the bob becomes a bounce: lowest at footfall,
  ballistic in flight, 8 cm peak to peak, at a nearly flat 170–180 steps a
  minute. With hysteresis, for me and for everybody else. Andrei's report was
  "not enough to make it feel like a jog", and it had two causes: the pace
  track stopped at 2.2 m/s, the threshold itself, and the bob was a walk's at
  any speed.
- **The detail radius is derived per scene** (`detailFor`) from the fastest
  closing pair. Raising `DETAIL` to cover a runner would have cost every walking
  scene 1.8 times the anticipation.
- **A chase built on a pace that varies smoothly with distance settles.** Any
  such law has a distance where the quarry's pace equals mine, and two minutes
  of the market ended on 4 m, 4 m, 4 m. The chase is a two-state oscillator —
  run until far, dawdle until I am near — with thresholds redrawn at each
  switch. The test asserts on the range over the _last_ minute, which is the
  number a settled chase gets wrong.
- **The red head is painted in depth order**, flushing the batch around it, so
  a nearer stranger still hides it. Over ten frames it was hidden once.
- **The path is an interface, and the graph path's arithmetic is unchanged
  behind it.** `frame()` once per person per step answers across and along;
  `sample`, `entry` and `lengthWithin` replace the corridor's closed forms only
  for a loop. `lengthWithin` returning null is what keeps every older scene on
  the formula it was measured with.
- **A loop is anchored where I stand when it is built, so it is rebuilt only
  when its own settings change** (`pathShape`). Rebuilding it on a density drag
  would pick the circuit up and put it down somewhere else.
- **A loop inside the world has no re-entries at all** — nobody on it ever
  leaves the disc — so its cost is the whole lining at once. `loop run` holds
  5,065 people at 120 watchers/100m², 319 ms per second of run; at 160 it was
  6,720 and 460.
- **`density` cannot be 0**; its track stops at 0.5. A preset that wants an
  empty way says 0.5, or the grid check fails it.

## Stalls, the trail, and a runner's gaze

Added 2026-09-26, answering "they're almost always in front, which makes them
appear like a center marker on a camera screen" and "it appears like a
distracted child is about to fall over".

- **Aiming at the person in red is what made them a crosshair**, and the fix
  had two halves that each failed alone. Following their trail
  (`crumbs` in `stroll.ts`) without stalls still let the chase cut diagonals;
  stalls with a runaway who scored ways only by distance from me made it
  worse — straight down the aisle always wins from behind, and the red head
  sat within 5° of my heading 77% of the time, against 23% on open ground.
  What worked was the runaway preferring a corner: 12%.
- **The stalls are never drawn.** They are `stalls.ts`, a lattice with an
  aisle crossing at the origin, pushing like a corridor wall. The aisles only
  show because headings are laid onto them (`aisleWise`) and each crossing is
  one decision (`junction`) — without those the crowd presses on the stalls'
  sides and the grid reads as clutter.
- **A few people still end up inside a stall** — 0.4–0.6% — placed where the
  rejection ran out of tries. The push has them out within a second; the test
  bounds it at 2% rather than 0 for that reason.
- **The running gaze is eased on `runMix`**, the bob's own blend, so it changes
  with the gait rather than at a speed of its own. Every multiplier is 1 at a
  walk, which is why no walking scene moved.

## Being caught, and keeping them in sight

- **A turn chosen at a crossing is finished outside it.** At a run the body
  takes most of an aisle to come round, so a runaway came out of a crossing
  facing a stall and stayed there — 172 seconds on seed 2222, with me pressed
  behind them. `keepToAisle` lays any heading that crosses its own aisle back
  along it, for everybody; the runaway does the same inside `flee`.
- **Caught is a state** (`caughtFor`): within 1.1 m we both stand for 2.5–5 s,
  then they bolt away along their aisle with a head start. In 60% of their
  waits they do not notice me coming (`CAUGHT_SHARE`), which is what makes
  catches happen at all against a runaway faster than me.
- **A chaser looks two ways: the way ahead, or at them.** Resting the head part
  of the way toward them (built first, as `REST_ON_QUARRY`) kept them in view
  0.85–0.89 of the time, and Andrei's reply named what was wrong with it: "We
  can't run looking sideways". Measured while they were off to one side, it
  pointed at neither 44% of the time and switched six times a minute. The gaze
  in a chase is now a toggle of short spells (`chasing` in `stroll.ts`) on a
  quicker neck (`NECK_CHASE`): 17% between the two, which is the turn itself,
  38 switches a minute, and 0.75 in view.
- **A catch has to be re-armed.** They bolt from within arm's reach, so the
  next step caught them again: 55 catches in four minutes on seed 31337.
  `REARM_AT` makes them get 5 m away first.

## Boulders: occlusion by black spheres

Added 2026-09-26, from Andrei's idea on #224: "just another type of circles,
but much larger and of black colour so the blend in with the background".
`boulders.ts` places them, `camera.ts` (`sightSphere`) throws their outline and
`draw.ts` decides what each one hides.

- **A boulder is never seen, only missed**, which is why it does not break the
  landmark rule below. Painted the ground's black, it has no edge except where
  the crowd behind it stops. `shade` paints them grey, for finding out what is
  doing the hiding; at 0 it is the piece.
- **The outline is the projected grazing ring, not `focal · r / depth`.** The
  head's shortcut is a third too small for a boulder five metres across at six,
  and a head hidden by the exact test then vanished in plain view, in the gap
  between the drawn disc and the true edge. The ring is clipped to the near
  plane before projecting, so a boulder beside me is a wall at the side of the
  frame and not a mirrored blob.
- **Occlusion is per sight line, not painter's order.** A sphere has no single
  depth: sorted at its centre, somebody just behind its rim shows through;
  sorted at its nearest point, somebody just in front of it vanishes. So every
  head asks each boulder whether its line of sight enters the sphere first
  (hidden, not drawn), grazes its rim from behind (painted before the
  boulders, so the edge cuts it), or neither (painted after). Boulders are
  black on black, so their order among themselves cannot show.
  `src/experiments/crowd/tests/boulders.test.ts` pairs each hidden case with a visible one,
  and each branch has been broken and seen to fail it.
- **The first grazing test was wrong because the eye is not at the centre's
  height.** The centre is on the ground and the eye 1.6 m up, so a level sight
  line grazes a smaller circle than `r`. A test written with `asin(r / d)`
  passed against a broken grazing branch.
- **How much is hidden is steep in `boulders` and depends on where you stand.**
  On the market at 6 m: 4% coverage hid 8% of the heads in frame, 8% hid 54%.
  The mean free path is what matters, and at a 160 m horizon a few boulders is
  already most of it — "too much occlusion kills infinity", measured.
- **A trail's bends decide whether anything is hidden at all.** Boulders stand
  beside the way, never on it, so they only hide across the inside of a bend.
  At `the trail`'s bend 30 / meander 300 nothing was hidden in fifty frames;
  at 45 / 220, `round the bend`, 11%.
- **Only the detail radius is pushed off them, so standing in a footprint is
  hidden by rule.** Past it people walk through boulders. That was first
  written up here as "a head inside a boulder is hidden by it", which was only
  half true: a dome is narrower at head height than at the ground, so a head
  near the edge of the footprint is outside the sphere, and was drawn on the
  boulder's flank at the boulder's own distance — 2–9 heads a frame on a
  honeycomb, read by Andrei as far boulders gone transparent. `draw.ts` hides
  anybody whose feet are inside a footprint, before the sight-line test. Pushing everybody cost 38% of the step; as built, boulders cost
  about 10–14% in a like-for-like run at 9,000 people.
- **Round obstacles need a steer as well as a wall.** A walker heading at the
  centre is pushed straight back along their own line and stands there. The
  steer bends them round on whichever side they already lean, or the boulder's
  own `side` when dead on. Measured on the market: the longest anybody stays
  slow against a boulder is 7 s, and nobody is stuck at the end of a run.
- **On a way, boulders line the verges; scattered, the path never came near
  them.** "i end up with boulders spread around in a way that the path doesn't
  come near it." The lattice with the way cut out of it put almost every
  boulder out in the fields. Wherever the way is a graph along `x` they are now
  laid along both verges, 0.4–2 m off the edge, picking the inside of a bend
  more often the tighter it is — the only place a boulder beside a path can hide
  it — and in 140 m groves and clearings (`STRETCH`, `GROVES`). Lined evenly,
  12% hid 71% of a trail's heads and something in every frame, which is no
  clearing to come onto. Loops and open ground are still the lattice.
- **Which stretch you are on decides more than the slider.** At 20% on the
  trail: seed 17350 hid 8% of heads, 4242 hid 29%, 90210 hid 75%. The trail
  presets are on 4242 for that reason, not for the crowd it draws.
- **Hiding is keeping the boulder between us, recomputed every step.** A spot
  fixed behind the boulder when it was picked hid the runaway 0% of the time: I
  follow their trail, so I came round the same side. Then they only ever picked
  a boulder with me three metres behind, and broke cover at once. What works is
  the order a child uses — run until clear, duck behind the nearest boulder,
  bolt when found — with 30% of hidings `UNAWARE` so they can still be caught.
  Measured on `catch me`: lost behind a boulder 19–43% of frames, a crosshair
  (within 5° of my heading) 14–27% of the time, against 25–27% on open ground.
- **The steer is on the velocity somebody wants, not the one they have.**
  Pressed square against a boulder they have almost none, so they got no steer
  and stayed pressed — the chaser spent 46% of a chase stuck on seed 2222.
- **The stalls lost their controls and presets, not their code.** Boulders
  replaced them in the market; the stalls stay because addresses already out
  there name them, the showcase's `catch me` among them. Their bounds are
  declared in `BOUNDS` directly, since a setting with no slider has no track.
  `structure.test.ts` pins the stalls scene in its short chase through them, and
  `chase.test.ts` builds one stall to be stopped by.
- **A grid of boulders is a forest: it hides most of the crowd.** `layout` 1
  and 2 put nearly equal boulders exactly on a square or hexagonal lattice,
  `aisle` (as "passages") apart, origin at a crossing; `coverage` fills that
  share of sites. At 3 m boulders and 4–7 m passages, 80–89% of the heads in
  view were hidden — you see down the passage you are in, and the grid is in
  which way you turn. Boulders below eye height (1.2 m) hid 0.5%. Grids apply
  on open ground and loops only; streets and trails keep their verges.
- **Hundreds of boulders in view is the draw's cost, not the simulation's.**
  A grid put 420–500 outlines in a frame at 5.6–7.8 ms headless. Outlines now
  take as many points as they are big (8 to 64) and a boulder off the frame is
  dropped — it cannot cover anything on screen — which took the square grid to
  4.1 ms with the hidden share unchanged to three places.
- **A shaded boulder has to go through the air too.** Unfogged grey read as
  the nearest thing in the frame, so the faded heads in front of a far boulder
  looked like they shone through it — reported as boulders being transparent
  except up close. Nothing behind one was drawn: traced in the browser, 0 of
  310 heads over an outline were further than its boulder. `shade` is now
  multiplied by the same `exp(-d / fade)` at the near surface, and boulders are
  painted far to near, which only matters once their shades differ.
- **Combine the verdicts by meaning, not by size.** `blockedBy` returns 0
  clear, 1 hidden, 2 cut, and the loop took the maximum, so cut beat hidden —
  a head grazed by one boulder and behind the next was drawn. The checks that
  missed it shared the draw's own boulder list; the one that caught it tested
  every boulder independently. The final check ran inside the page on its own
  frame: 0 of 1,279 heads over an outline were behind it.
- **At eye level a grid cannot show, and that is not a bug.** Every head is at
  the eye's height, so the crowd in front of any boulder is drawn across its
  middle; only the nearest boulders have nobody in front. `perch` raises the eye
  and from 10 m a honeycomb is a lattice of holes in a carpet of heads. Anybody
  told "the far boulders are transparent" should run the in-page check before
  touching the geometry again.
- **Rebuilt only when their own inputs change** (`boulderShape` in
  `throng.ts`), and kept clear of wherever I stand when they are built, since
  on a loop that is not the origin.

## Layers: the panel shows what a scene uses (#242)

Andrei, 2026-09-28: "a core set of settings that control what happens and then
there are 'plugins' that enhance and complicate the scene". The first step is
the panel, over unchanged behaviour: groups me, look, crowd (the core and the
crowd have no off), then **ground**, **boulders** and **chase**, each governed by
the control in its heading.

- **Inert, never hidden.** The first version hid a layer's rows while it was
  off, and the panel — anchored to the bottom — jumped every time a layer was
  switched: "we can disable unused controls without hiding them". Rows now stay
  put, dimmed and disabled (`inert` on a kit control, `data-inert` on the row).
  Measured: the panel's top and height do not move across open ground, a way
  and a loop.
- **`way` is the one stored truth**: open ground or a way with sides. The first
  version had `ground` as open, street, trail or loop, and moving a loop's
  length turned a street into a loop, which read as weird: "not clear why
  'loop' type is even needed for ground if anything appears to be loopable".
  Street and trail were only `bend` at zero or not, and a loop is a way with a
  length, so the kinds of way are its settings, not a choice. `ground` is a
  retired slot; `settingsFromQuery` reads it, or `width` for older addresses.
- **`INERT` is one table read twice**: the panel draws a row disabled while its
  rule holds, and `normalizeSettings` resets it to `OFF` — a bend on a loop,
  corners off a loop, watchers without a lining, hills and effort without a
  climb, my line without a hold, passages off a grid. Two scenes that look
  alike are then the same scene, which is what the kit's preset matching needs.
- **Resetting is only safe because off is the identity**, which
  `tests/layers.test.ts` holds per rule: a seeded walk with an inert setting
  moved is numerically identical, people and picture. It caught a planted leak —
  and first failed to, because `lining` is guarded twice, once where it is read
  and once in `structured`; only removing both leaked.
- **A control's `inert` must be an arrow, not `INERT.bend`.** A property read
  in the `CONTROLS` literal cannot be proved side-effect free, so the bundler
  kept the whole panel in every frozen runner; `runner-bundle.test.ts` caught
  it (45 of 45 hints shipped).
- **The crowd has no off**: `density` stops at 0.5. Whether it should is
  Andrei's question, on #242.
- **Not done yet**: the simulation still reads every setting directly. Moving
  each layer's hooks behind a module (`layers/<name>.ts`) is the next step, and
  moving the crowd's placement out of the way (`structured` in `throng.ts`) is a
  re-measurement, not a refactor.

## What is not here, and would be worth having

- **A check that files form.** "The crowd sorts itself into files" is the
  strongest claim the note makes and nothing tests it (see "How the crowd is
  tested"). A real one needs a statistic that responds to the avoidance — the
  control is the same crowd at `spacing: 0.3` — and probably a world with no
  boundary to re-enter through, since re-entry by direction sorts the crowd on
  its own.
- **A check that I look at my companions.** One read the time my head was
  within 20° of a companion and could not tell a look aimed at them from one
  aimed four metres to their side (0.37 against 0.19, past a 0.05 line, and the
  same with nobody else about). `glanceKind` and `aimAt` are each checked; that
  a companion glance ends with the head on the companion is not. It needs the
  walk to say what it is looking at, which it does not expose.
- **Nobody is going anywhere in particular.** People carry a heading, not a
  destination, so nothing walks up to something, waits, and leaves. The standing
  people are standing where they happened to be.
- **A head gives away nothing about which way it is turned**, so the most legible
  thing in a real crowd, the moment somebody looks at you, is missing from a
  piece that is otherwise entirely about being looked past. Whatever answers that
  is a change to what a head _is_, which is the brief's own constraint, so it is
  Andrei's to decide rather than the writer's.
