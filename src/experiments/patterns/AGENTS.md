# Patterns — notes for the next session

Read `seed.md` first: it holds Andrei's brief verbatim and the questions this
build could not answer. This file holds the traps.

## How it is built

- `patterns.ts` is the whole piece: the palette, the seeded structures, the
  shader and the scene. Per frame the CPU moves three clocks — `time` (the
  evolve clock, at `evolve`'s rate), `turn` (degrees the harmony has turned)
  and `drift` (each layer's offset, in its own repeats) — rebuilds the palette
  and the time-dependent sett and outline, and the shader draws one triangle.
- **WebGL draws offscreen and is copied onto a 2d canvas.** Every reader of a
  piece's canvas asks it for a 2d context — `litPixels` in the wiring spec, the
  index's plate check, the poster capture, `measure()` here — and a canvas that
  has handed out a webgl2 context returns null for one. Drawing WebGL straight
  onto the page's canvas would turn the wiring spec's "draws" into a fail that
  reads as a blank piece. The copy is one `drawImage` a frame.
- **Each mode returns premultiplied colour and coverage**, and the layers are
  composited `colour * (1 - a·veil) + rgb·veil`. A mode that returned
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
- **The sett is half a repeat, mirrored.** `sett()` normalises the seeded
  widths to sum to 1 over one repeat, the shader mirrors the second repeat, and
  `settAt` breathes the widths with `morph` and renormalises, once a frame.
  Ink index 5 (`INKS`) is the ground. An **even** sett does not mirror:
  `count` equal stripes, ground alternating with the inks — two stripes in
  black and white with `thread` an eighth of `scale` is houndstooth.
- **The shape's outline is five harmonics** in angle, amplitudes and phases
  moved by `shapeAt` on the CPU. The shader checks the 3x3 neighbouring cells,
  so a large shape crosses its cell and joins its neighbours. The nearest
  centre the search skips is 1.5 cells away along a row and 1.5 · 0.866 = 1.3
  between hex rows, so it covers every shape while `R < 1.3`. Today
  `R ≤ 0.95 (weight) · 0.5 · 1.15 (vary) · 1.9 (wobble, with outline clamped
to 1) = 1.04`. Raise any of those factors past 1.3 and shapes are cut off
  along cell edges.
- **Hex and brick lattices colour in three inks** by `(cx - floor(cy/2) - cy)
mod 3`, the axial form of the triangular lattice's three-colouring; square
  uses a two-ink checker.
- **Drift wraps at `WRAP` = 12 repeats** for float precision, which is seamless
  only because every per-repeat phase in the shader comes round within 12: the
  two-ink alternation (2), twill up to three over (6), the sett's mirror (2),
  and `STEP`, the line and ribbon breathing, written as five twelfths of a
  turn. A new per-repeat phase that is not a multiple of a twelfth of a turn
  will jump every time the drift wraps.

## Traps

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
  draws 12–24 fps at 1280x800; that says nothing about Andrei's GPU at
  3360x1739 @2x, about 23M pixels a frame. The shapes mode is the heaviest:
  three layers × nine neighbours × five harmonics.
