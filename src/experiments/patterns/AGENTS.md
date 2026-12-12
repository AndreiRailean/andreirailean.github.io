# Patterns — notes for the next session

Read `seed.md` first: it holds Andrei's brief verbatim and the questions this
build could not answer. This file holds the traps.

## How it is built

- `patterns.ts` holds the palette, the seeded structures, the shaders and the
  scene; `elements.ts` holds the shapes' geometry. Per frame the CPU moves
  three clocks — `time` (the evolve clock, at `evolve`'s rate), `turn`
  (degrees the harmony has turned) and `drift` (each layer's offset, in its
  own repeats) — rebuilds the palette and the time-dependent sett and outline,
  and draws each layer in turn over the ground.
- **Lines, ribbons and tartan are drawn per pixel; shapes are drawn from a
  list.** A stripe or a sett has no separate elements to line up, so a layer
  of one is a full-screen triangle whose shader works the pattern out at each
  pixel. **But not each strand's presence and width**: every line follows the
  same oscillators, so `strands()` in `elements.ts` works each one out once a
  frame into a table (`uStrands`, a row per family), and the shader looks up
  the strand a pixel is on. Worked out per pixel, up to eight times over for a
  stepped line, wavy drew at 1.7 fps in a software renderer at 1280x900, and
  the browser suite's reel tests, which open whichever piece is first on the
  index, timed out on it; with the table it draws at 13. **And the shader is
  compiled once per mode** (`fragment(mode, stepped)`, built on first use):
  a software renderer runs every branch for every pixel, so one shader for
  all three modes drew kilt at 4.8 fps against 23.4 for tartan alone. A
  layer of shapes is laid out on the CPU first (`layOut` in
  `elements.ts`): every shape on screen, with its centre, radius, turn,
  presence and ink, and every link between two neighbours, taken from the same
  entries. Each shape is then drawn as its own patch and each link as its own
  bar, instanced. Andrei's steer, when links were first built inside the
  per-pixel shader: pick a geometry and have everything "dance to the same
  tune" rather than reading pixels to align things. That shader searched the
  nine cells round every pixel for shapes that might reach it, and the links
  worked out presence and weight again for twenty more; lattice drew at
  3.5 fps on his 3304x1813 @2x window.
- **WebGL draws offscreen and is copied onto a 2d canvas.** Every reader of a
  piece's canvas asks it for a 2d context — `litPixels` in the wiring spec, the
  index's plate check, the poster capture, `measure()` here — and a canvas that
  has handed out a webgl2 context returns null for one. Drawing WebGL straight
  onto the page's canvas would turn the wiring spec's "draws" into a fail that
  reads as a blank piece. The copy is one `drawImage` a frame.
- **Each mode returns premultiplied colour and coverage**, and the layers are
  composited `colour * (1 - a·veil) + rgb·veil`, by blending (`ONE,
ONE_MINUS_SRC_ALPHA`) as each layer is drawn. A mode that returned
  straight colour would darken every antialiased edge against the ground.
- **The palette is chosen on the CPU, in OKLCH.** `HUES` holds each harmony's
  turns from the base hue; the five inks walk round them, one pass per
  lightness step in `STEPS`, so one hue is five gradations of itself and two
  hues are two-and-a-half lightness pairs. Chroma is pulled in, never clipped,
  so an ink keeps its lightness. Layer `i` starts at ink `2i`.
- **"One hue and an accent" puts the accent fourth (`ACCENT`).** That is the
  slot a second line, a weft ribbon or the second layer's shapes reach, so it
  shows without being the main ink. In a tartan its stripes take the narrowest
  count and, when the seed drew none, the narrowest stripe takes it — see the
  trap below.
- **The sett is half a repeat, mirrored, and counted in threads.** `sett()`
  normalises the seeded widths to sum to 1 over one repeat and `settAt`
  breathes them with `morph`, once a frame. `threadCount` rounds the repeat to
  a whole number of threads near `thread`, and `threadsOf` dyes each thread
  with the stripes it lies under — two inks and the second's share — into a
  small texture the shader reads with `texelFetch`, mirroring the second half.
  Ink index 5 (`INKS`) is the ground. An **even** sett does not mirror:
  `count` equal stripes, ground alternating with the inks — two stripes in
  black and white with `thread` an eighth of `scale` is houndstooth.
- **Shapes have a form.** `form()` in the shape shader (`FORM`) gives the radius at an angle:
  the seeded blot, or a circle, polygon, star, flower or seeded motif (the
  blot's first three harmonics at multiples of `sides`). Every geometric form
  has its points at 1 and goes from a circle at wobble 0 to its sharpest at 1.
- **Stepped lines are measured to the path, not offset across it.** Smooth and
  zigzag waves shift each line sideways (`s = v + wave`), which is fine while
  the line has no vertical part; a step's riser would come out as a gap.
  `steps()` instead takes the nearest of three lines by square (L∞) distance
  to five axis-aligned segments a period, so corners and risers are square.
- **Links join each shape to its neighbours** (`layOut`): right along the row,
  and up to one (square) or two (brick, hex) in the row above. Each end of a
  link is copied from the shape it starts at — centre, presence, ink, and a
  half-width of `links` × half its radius — which `tests/elements.test.ts`
  holds. A link tapers from one end's width to the other's and its nearer end
  owns the pixel, so each half takes its shape's ink and fades with it.
- **A layer of shapes is drawn into two buffers of its own first** — links
  into `linkFbo`, shapes into `layerFbo` — then laid over the layers below with
  its veil, the links under the shapes (`COMPOSITE_FRAGMENT`). Each buffer
  uses the depth test to choose where two of its elements overlap. Shapes:
  depth `0.5 - 0.45 · (coverage + 0.001 · (R - r))`, so the more present wins
  and, both whole, the one the pixel is deeper inside, as the per-pixel search
  chose. Links: `0.95 - 0.04 · coverage`, so the strongest wins. **Blending
  links over one another instead stacks them**: six meet under every shape,
  and under a half-faded star they summed to a lit dot the per-pixel version
  never drew — 0.8% of lattice's pixels, at links 1 a third of them.
- **The oscillators are the section's** (`oscillator.ts`, `kit/oscillators.ts`,
  `docs/adr/20261206-the-oscillator-is-a-base-element.md`). Five routes:
  angle, offset and hue are one value for the scene, computed on the CPU by
  `liveAt`; presence and weight can run per element. `voiced()` and `shown()`
  in `elements.ts` pick a value per shape, per line or per ribbon, on the CPU,
  and nothing else does: the pattern shader's own copy went when lines moved
  to the strand table. Per ink (`ink`, shown as "alternate") puts each ink class a fixed
  step round the cycle — half on a checker and on lines, a third on brick and
  hex — which is the yo-yo. A strand per element is keyed by its index and
  its family, so the same line of two crossed families runs its own copy.
- **`hold` keeps the pattern from going blank** (`shown()`, in `elements.ts`).
  Two routes on different periods drift in and out of step, and where one ink
  class has faded just as the other has shrunk nothing is left — wavy went
  blank three times a minute and read as fading out and restarting. When the
  most visible class's presence × weight (as a share of a whole element) falls
  below `hold`, the shortfall is added back, shared by a softmax of the
  classes' visibility. **Never divide by the visibility here**: the first
  version scaled every class by `hold / max`, and as both classes neared
  nothing the ratio swung and one frame changed 10.5% of the ink, against
  1.5% at most without it — the white flash Andrei saw. The second split the
  lift by raising presence to the target's square root, which overshot a set
  whole in width and gone in presence: 4.9%. Now presence and weight each move
  the same share of the way to whole, solved so their product is exactly the
  target, and the largest frame-to-frame jump is 1.5%, as without a hold.
  Each-element voices are left alone. At 0.3 the hold changes none of polka, spots or yo-yo, frame for
  frame; their weakest class never drops that low.
- **The shape's outline is five harmonics** in angle, amplitudes and phases
  moved by `shapeAt` on the CPU. Each shape's patch is a square of half-width
  `radius · reach` plus 2 css px, `reach` being how far its form can bulge past
  its radius: `1 + 0.9 · wobble` for the blot and the motif, whose outlines
  are clamped at 1, and 1 for every geometric form, whose points are at 1.
  **Give a form a point past 1 and change `reach` in `draw()` with it**, or
  the shape is cut square at its patch's edge. `layOut` lays out two cells
  past the screen's edge, and a shape reaches at most
  `0.95 · 0.5 · 1.15 · 1.9 = 1.04` cells.
- **Hex and brick lattices colour in three inks** by `(cx - floor(cy/2) - cy)
mod 3`, the axial form of the triangular lattice's three-colouring; square
  uses a two-ink checker.
- **Drift is not wrapped.** It used to wrap at 12 repeats, and on a hex
  lattice — rows repeat every √3, never a divisor of 12 — the whole field
  jumped when it did: 33% of pixels changed across the wrap against 7% for the
  same step elsewhere; square jumped 19% because `vary` hashed the cell number.
  No one wrap suits every pattern (a triangular mesh repeats every √3/2 too),
  so the position grows, and every per-repeat term fed to `sin` is taken mod a
  small count first: a strand's swell phase mod 12 (`strands()`, on the CPU),
  a wave's along-line position mod 2 (in the shader). Cells and strands are
  hashed on the CPU as integers, which lose nothing; the shader gets strand
  indices unreduced, exact in float32 below 2^24. A new per-repeat term must
  do the same, or it loses precision as the drift grows.

## Traps

- **`experiment.pause()` toggles.** A probe that calls it once per run pauses
  the first run and unpauses the second, so real time leaks in between
  samples and two identical runs differ by up to 17% of the frame. Call
  `pause(true)`, and run the same scene twice as the control before comparing
  two settings.

- **A stripe edge that cuts a thread breaks the twill into specks.** When
  `settAt` breathed widths continuously and the shader coloured each pixel by
  its position in the sett, an edge moving through a thread left a sliver of it
  in the other ink, and the twill chopped the sliver into flicker. In slow
  motion houndstooth looked like a broken screen. Colour per thread
  (`threadsOf`), never per pixel.

- **`measure()` cannot see what is finer than its probe.** It reads the
  canvas back at 320 columns; at 96 it read a 4 px accent stripe on a 1280 px
  frame as absent, in half of twelve seeds, while the sett plainly held it.
  When a share in `stats().measured` comes back 0, read `stats().sett` (or the
  thing itself) before believing it.
- **An accent stripe drawn from the same widths as the rest dominated.** Under
  one hue and an accent, a seed gave the accent a 32-thread stripe and it
  covered 65% of the frame. Narrowing it and guaranteeing one stripe brought it
  to 1–10% over twelve seeds, against 0–40% for the same slot under triad.
- **A local vitest run writes a new piece's address snapshot and passes.**
  `experiments-address.test.ts` wrote this piece's registry into its `.snap`
  without a word. Read `git status` after the run and commit the snapshot
  with the registry change.
- **`experiment.preset(name)` then `stats()` straight away can read the
  scene before.** A probe that measured each preset 400 ms after switching
  once reported the previous preset's palette; why is unchecked. Wait before
  reading, and read `stats().palette` to see which scene you measured.
- **Swiftshader frame rates are not the piece's.** The headless browser here
  draws wavy at 13 fps and the other line, ribbon and tartan presets at 21–32
  at 1280x900, shapes faster; that says nothing about Andrei's GPU at
  3304x1813 @2x, about 24M pixels a frame, where lattice holds 60. Lines are
  now the heaviest mode there: a full-screen pass per layer.
