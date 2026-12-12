import { TIMESCALE_SLOT, timescaleControl, timescaleTrack } from "@/experiments/kit/speed"
import { clamp, onTracks, oneOf, packedAddress, reroller } from "@/experiments/settings-plumbing"
import type { Slot } from "@/experiments/address"
import type { Control as KitControl, Track } from "@/experiments/kit/controls"
import type { Chrome } from "@/experiments/piece"

/**
 * The clock rate this piece's 1× stands for, as a multiple of real time. The
 * kit's speed control scales it — `kit/speed.ts`.
 */
export const CLOCK_RATE = 1

/** Re-exported so a consumer needs one import for a control and its keys. */
export { keysOf } from "@/experiments/kit/controls"

/**
 * Repeating patterns that evolve: lines on a ground, woven ribbons, tartan, and
 * amorphous shapes repeated on a lattice. Up to three layers of the same
 * pattern sit over each other at a different grid, turn and offset, so the
 * repetition shows without lining up. The inks come from a colour harmony
 * turned about one hue, not from the hues near it.
 */
export type Mode = "lines" | "weave" | "tartan" | "blobs"
export type Harmony = "mono" | "accent" | "analogous" | "complementary" | "split" | "triad" | "square" | "bw"
export type Ground = "dark" | "light" | "tint"
export type Lattice = "square" | "brick" | "hex"
export type Upper = "same" | Mode
export type Wave = "sine" | "zigzag"
export type SettKind = "seeded" | "even"

export type Settings = {
  /** Which pattern: lines, woven ribbons, a tartan sett, or repeated amorphous shapes. */
  mode: Mode
  /** One repeat of the pattern, in css px: a line's spacing, a ribbon's pitch, half a tartan sett, a shape's cell. */
  scale: number
  /** The whole pattern's turn, in degrees. */
  angle: number
  /** How much of each repeat is ink: a line's width, a ribbon's, a shape's size. */
  weight: number
  /** Lines: how many directions cross. Weave: how many threads each ribbon passes over. */
  cross: number
  /** Tartan: stripes in half a sett. */
  stripes: number
  /** Tartan: one thread of the twill, in css px. */
  thread: number
  /** Lines: how far they wave. Shapes: how far from a circle. */
  wobble: number
  /** Lines: whether they wave smoothly or zigzag. */
  wave: Wave
  /** Tartan: stripes of the seed's widths and inks, mirrored as a sett is, or even stripes alternating with the ground. */
  sett: SettKind
  /** Shapes: how the cells are laid — in squares, in rows offset by half, or in a hexagonal lattice. */
  lattice: Lattice
  /** Shapes: how far each cell's shape is turned and sized from its neighbours'. */
  vary: number
  /** Copies of the pattern laid over each other. */
  layers: number
  /** The pattern the layers above the first draw: the same one, or another. */
  upper: Upper
  /** Each layer's repeat against the one below it. */
  ratio: number
  /** Each layer's offset from the one below it, in repeats. */
  shift: number
  /** Each layer's turn against the one below it, in degrees. */
  turn: number
  /** How opaque the layers above the first are. */
  veil: number
  /** The relationship the inks are chosen by, turned about `hue`. */
  harmony: Harmony
  /** The hue the harmony is turned about, and the colour of these controls. */
  hue: number
  /** OKLCH chroma of the inks, as far as the screen can show it. */
  chroma: number
  /** OKLCH lightness of the inks, at the middle of their spread. */
  light: number
  /** How far apart in lightness the inks are. */
  spread: number
  /** What lies under the pattern: near-black, near-white, or a deep shade of the hue. */
  ground: Ground
  /** How fast the layers slide, in css px a second. */
  drift: number
  /** How fast the pattern changes shape. */
  evolve: number
  /** How much the pattern changes shape. */
  morph: number
  /** How fast the whole harmony turns round the wheel, in degrees a second. */
  spin: number
  /** Whether the palette is shown as swatches at the foot of the frame. */
  swatches: boolean
  seed: number
  /** The speed control's value: a multiple of `CLOCK_RATE`. The kit's — `kit/speed.ts`. */
  timescale: number
}

export type NumericKey = Exclude<
  keyof Settings,
  "mode" | "harmony" | "ground" | "lattice" | "swatches" | "upper" | "wave" | "sett"
>

export type Control = KitControl<string & keyof Settings>

export const MODES: Mode[] = ["lines", "weave", "tartan", "blobs"]
export const HARMONIES: Harmony[] = ["mono", "accent", "analogous", "complementary", "split", "triad", "square", "bw"]
export const GROUNDS: Ground[] = ["dark", "light", "tint"]
export const LATTICES: Lattice[] = ["square", "brick", "hex"]
export const UPPERS: Upper[] = ["same", "lines", "weave", "tartan", "blobs"]
export const WAVES: Wave[] = ["sine", "zigzag"]
export const SETTS: SettKind[] = ["seeded", "even"]

const SEED_BOUNDS = { min: 0, max: 999_999 }

export const GROUP_ORDER = ["pattern", "layers", "colour", "motion"] as const

const unit = (v: number) => v.toFixed(2)

/** Whether a pattern is drawn anywhere in the scene: as the first layer, or as the layers above it. */
export function uses(settings: Settings, mode: Mode): boolean {
  return settings.mode === mode || (settings.layers > 1 && settings.upper === mode)
}
const degrees = (v: number) => `${Math.round(v)}°`
const px = (v: number) => `${Math.round(v)}px`

export const CONTROLS: Control[] = [
  {
    kind: "choice",
    key: "mode",
    label: "pattern",
    group: "pattern",
    options: [
      { value: "lines", label: "lines" },
      { value: "weave", label: "weave" },
      { value: "tartan", label: "tartan" },
      { value: "blobs", label: "shapes" },
    ],
    hint: "Lines: bands of ink on the ground, in one, two or three directions. Weave: wide ribbons passing over and under each other. Tartan: a sett of stripes woven in twill, warp and weft the same. Shapes: one amorphous shape repeated on a grid, joining its neighbours where it is large enough to reach them.",
  },
  {
    kind: "slider",
    key: "scale",
    label: "scale",
    group: "pattern",
    min: 8,
    max: 480,
    step: 1,
    format: px,
    hint: "One repeat, in px: the spacing of the lines, the pitch of the ribbons, half a tartan sett, one shape's cell.",
  },
  {
    kind: "slider",
    key: "angle",
    label: "angle",
    group: "pattern",
    min: 0,
    max: 180,
    step: 1,
    format: degrees,
    hint: "The turn of the whole pattern.",
  },
  {
    kind: "slider",
    key: "weight",
    label: "weight",
    group: "pattern",
    min: 0.05,
    max: 0.95,
    step: 0.01,
    format: unit,
    hint: "How much of each repeat is ink: a line's width, a ribbon's, a shape's size. Large shapes run into their neighbours.",
    inert: (settings: Settings) => !["lines", "weave", "blobs"].some((m) => uses(settings, m as Mode)),
  },
  {
    kind: "slider",
    key: "cross",
    label: "crossing",
    group: "pattern",
    min: 1,
    max: 3,
    step: 1,
    format: (v) => String(Math.round(v)),
    hint: "Lines: how many directions cross — 1 is stripes, 2 a grid, 3 a triangular mesh. Weave: how many threads each ribbon passes over before it dives — 1 is plain weave, 2 and 3 a twill that runs diagonally.",
    inert: (settings: Settings) => !uses(settings, "lines") && !uses(settings, "weave"),
  },
  {
    kind: "slider",
    key: "stripes",
    label: "stripes",
    group: "pattern",
    min: 2,
    max: 12,
    step: 1,
    format: (v) => String(Math.round(v)),
    hint: "Tartan: how many stripes make half a sett, before it mirrors. Their widths and inks come from the seed. With even stripes, how many make one repeat.",
    inert: (settings: Settings) => settings.mode !== "tartan" && settings.upper !== "tartan",
  },
  {
    kind: "choice",
    key: "sett",
    label: "sett",
    group: "pattern",
    options: [
      { value: "seeded", label: "seeded" },
      { value: "even", label: "even" },
    ],
    hint: "Tartan: seeded draws each stripe's width and ink from the seed and mirrors them, as a tartan's sett is. Even makes every stripe the same width, alternating the ground with the inks, and does not mirror: two even stripes in black and white, at four threads a stripe, is houndstooth.",
    inert: (settings: Settings) => settings.mode !== "tartan" && settings.upper !== "tartan",
  },
  {
    kind: "slider",
    key: "thread",
    label: "thread",
    group: "pattern",
    min: 1,
    max: 16,
    step: 0.5,
    format: (v) => `${v.toFixed(1)}px`,
    hint: "Tartan: the width of one thread. Small reads as cloth, where crossing stripes mix; large shows the twill's diagonal steps.",
    inert: (settings: Settings) => settings.mode !== "tartan" && settings.upper !== "tartan",
  },
  {
    kind: "slider",
    key: "wobble",
    label: "wobble",
    group: "pattern",
    min: 0,
    max: 1,
    step: 0.01,
    format: unit,
    hint: "Lines: how far each one waves. Shapes: how far from a circle — 0 is round, 1 is a blot.",
    inert: (settings: Settings) => !uses(settings, "lines") && !uses(settings, "blobs"),
  },
  {
    kind: "choice",
    key: "wave",
    label: "wave",
    group: "pattern",
    options: [
      { value: "sine", label: "smooth" },
      { value: "zigzag", label: "zigzag" },
    ],
    hint: "Lines: whether a wobbling line waves smoothly or zigzags, which at full wobble is a chevron.",
    inert: (settings: Settings) => !uses(settings, "lines") || settings.wobble === 0,
  },
  {
    kind: "choice",
    key: "lattice",
    label: "lattice",
    group: "pattern",
    options: [
      { value: "square", label: "square" },
      { value: "brick", label: "brick" },
      { value: "hex", label: "hex" },
    ],
    hint: "Shapes: how the cells are laid. Square puts them in rows and columns, two inks in a checker. Brick offsets every other row by half a cell, as a half-drop repeat does. Hex closes the rows up so every shape has six neighbours at the same distance, in three inks.",
    inert: (settings: Settings) => !uses(settings, "blobs"),
  },
  {
    kind: "slider",
    key: "vary",
    label: "vary",
    group: "pattern",
    min: 0,
    max: 1,
    step: 0.01,
    format: unit,
    hint: "Shapes: how far each cell's shape is turned and sized away from its neighbours'. 0 repeats one shape exactly; 1 turns each at random, so the repeat is in the shape rather than its placing.",
    inert: (settings: Settings) => !uses(settings, "blobs"),
  },
  {
    kind: "slider",
    key: "layers",
    label: "layers",
    group: "layers",
    min: 1,
    max: 3,
    step: 1,
    format: (v) => String(Math.round(v)),
    hint: "Copies of the pattern laid over each other, each at its own grid, turn and offset, in its own inks.",
  },
  {
    kind: "choice",
    key: "upper",
    label: "upper layers",
    group: "layers",
    stacked: true,
    options: [
      { value: "same", label: "the same pattern" },
      { value: "lines", label: "lines" },
      { value: "weave", label: "weave" },
      { value: "tartan", label: "tartan" },
      { value: "blobs", label: "shapes" },
    ],
    hint: "What the layers above the first draw. The same pattern repeats itself out of step; another lays, say, a windowpane of lines over a plaid, or shapes over stripes. Each pattern's own settings apply wherever it is drawn.",
    inert: (settings: Settings) => settings.layers === 1,
  },
  {
    kind: "slider",
    key: "ratio",
    label: "grid ratio",
    group: "layers",
    min: 0.5,
    max: 2,
    step: 0.01,
    format: (v) => `×${v.toFixed(2)}`,
    hint: "Each layer's repeat against the one below. 1 keeps the same grid; near 1 the two beat slowly against each other; 1.62 never lines up.",
    inert: (settings: Settings) => settings.layers === 1,
  },
  {
    kind: "slider",
    key: "shift",
    label: "offset",
    group: "layers",
    min: 0,
    max: 1,
    step: 0.01,
    format: unit,
    hint: "How far each layer sits from the one below, in repeats. 0.5 puts a layer's lines between the lines below it.",
    inert: (settings: Settings) => settings.layers === 1,
  },
  {
    kind: "slider",
    key: "turn",
    label: "turn",
    group: "layers",
    min: 0,
    max: 90,
    step: 1,
    format: degrees,
    hint: "Each layer's turn against the one below. A few degrees makes moiré.",
    inert: (settings: Settings) => settings.layers === 1,
  },
  {
    kind: "slider",
    key: "veil",
    label: "opacity",
    group: "layers",
    min: 0,
    max: 1,
    step: 0.01,
    format: unit,
    hint: "How opaque the layers above the first are. Low lets the one below show through.",
    inert: (settings: Settings) => settings.layers === 1,
  },
  {
    kind: "choice",
    key: "harmony",
    label: "harmony",
    group: "colour",
    stacked: true,
    options: [
      { value: "mono", label: "one hue" },
      { value: "accent", label: "one hue and an accent" },
      { value: "analogous", label: "analogous" },
      { value: "complementary", label: "complementary" },
      { value: "split", label: "split complementary" },
      { value: "triad", label: "triad" },
      { value: "square", label: "square" },
      { value: "bw", label: "black and white" },
    ],
    hint: "How the inks are chosen round the wheel from the hue. One hue: gradations of it, in lightness. One hue and an accent: four gradations and its opposite, for a stripe or a ribbon here and there. Analogous: it and its neighbours 30° either side. Complementary: it and its opposite. Split: it and the two either side of its opposite. Triad: three, 120° apart. Square: four, 90° apart. Black and white: no hue at all.",
  },
  {
    kind: "slider",
    key: "hue",
    label: "hue",
    group: "colour",
    min: 0,
    max: 360,
    step: 1,
    format: degrees,
    hint: "The hue the harmony is turned about, and the colour of these controls.",
  },
  {
    kind: "slider",
    key: "chroma",
    label: "chroma",
    group: "colour",
    min: 0,
    max: 0.3,
    step: 0.005,
    format: (v) => v.toFixed(3),
    hint: "How saturated the inks are, in OKLCH. A hue the screen cannot show that saturated is pulled in until it can, keeping its lightness.",
    inert: (settings: Settings) => settings.harmony === "bw",
  },
  {
    kind: "slider",
    key: "light",
    label: "lightness",
    group: "colour",
    min: 0.2,
    max: 0.9,
    step: 0.01,
    format: unit,
    hint: "The inks' lightness in OKLCH, at the middle of their spread.",
    inert: (settings: Settings) => settings.harmony === "bw",
  },
  {
    kind: "slider",
    key: "spread",
    label: "spread",
    group: "colour",
    min: 0,
    max: 0.6,
    step: 0.01,
    format: unit,
    hint: "How far apart in lightness the inks are. 0 gives every ink one lightness, so only hue tells them apart; one hue at 0 is a single ink. Black and white: how far the inks step into grey.",
  },
  {
    kind: "choice",
    key: "ground",
    label: "ground",
    group: "colour",
    options: [
      { value: "dark", label: "dark" },
      { value: "light", label: "light" },
      { value: "tint", label: "deep hue" },
    ],
    hint: "What shows between the inks: near-black, near-white, or a deep shade of the hue.",
  },
  {
    kind: "slider",
    key: "drift",
    label: "drift",
    group: "motion",
    min: 0,
    max: 60,
    step: 0.5,
    format: (v) => `${v.toFixed(1)}px/s`,
    hint: "How fast the layers slide, each its own way. With one layer the pattern pans; with more they slide across each other and the alignments between them come and go.",
  },
  {
    kind: "slider",
    key: "evolve",
    label: "evolve",
    group: "motion",
    min: 0,
    max: 2,
    step: 0.01,
    format: unit,
    hint: "How fast the pattern changes shape: lines thickening and thinning in waves, ribbons swelling, tartan stripes widening and narrowing, shapes changing outline.",
  },
  {
    kind: "slider",
    key: "morph",
    label: "morph",
    group: "motion",
    min: 0,
    max: 1,
    step: 0.01,
    format: unit,
    hint: "How much the pattern changes shape as it evolves. 0 holds it static, whatever evolve says.",
  },
  {
    kind: "slider",
    key: "spin",
    label: "colour turn",
    group: "motion",
    min: 0,
    max: 30,
    step: 0.5,
    format: (v) => `${v.toFixed(1)}°/s`,
    hint: "How fast the whole harmony turns round the wheel. The inks keep their relationship to each other while every one of them moves.",
    inert: (settings: Settings) => settings.harmony === "bw",
  },
  {
    kind: "toggle",
    key: "swatches",
    label: "swatches",
    group: "colour",
    labels: ["hidden", "shown"],
    hint: "Shows the ground and the five inks as swatches at the foot of the frame, so the harmony can be read apart from the pattern.",
  },
  /* @__PURE__ */ timescaleControl(),
]

export const DEFAULT_SETTINGS: Settings = {
  mode: "tartan",
  scale: 160,
  angle: 0,
  weight: 0.4,
  cross: 1,
  stripes: 6,
  thread: 3,
  wobble: 0.4,
  lattice: "square",
  vary: 0,
  wave: "sine",
  sett: "seeded",
  layers: 1,
  upper: "same",
  ratio: 1.62,
  shift: 0.5,
  turn: 0,
  veil: 0.6,
  harmony: "complementary",
  hue: 150,
  chroma: 0.12,
  light: 0.5,
  spread: 0.3,
  ground: "dark",
  drift: 4,
  evolve: 0.3,
  morph: 0.3,
  spin: 0,
  swatches: false,
  seed: 1,
  timescale: 1,
}

/** Written out rather than derived from `CONTROLS`; see `src/experiments/AGENTS.md` under Presets. */
export const TRACKS: Partial<Record<NumericKey, Track>> = {
  scale: { min: 8, max: 480, step: 1 },
  angle: { min: 0, max: 180, step: 1 },
  weight: { min: 0.05, max: 0.95, step: 0.01 },
  cross: { min: 1, max: 3, step: 1 },
  stripes: { min: 2, max: 12, step: 1 },
  thread: { min: 1, max: 16, step: 0.5 },
  wobble: { min: 0, max: 1, step: 0.01 },
  vary: { min: 0, max: 1, step: 0.01 },
  layers: { min: 1, max: 3, step: 1 },
  ratio: { min: 0.5, max: 2, step: 0.01 },
  shift: { min: 0, max: 1, step: 0.01 },
  turn: { min: 0, max: 90, step: 1 },
  veil: { min: 0, max: 1, step: 0.01 },
  hue: { min: 0, max: 360, step: 1 },
  chroma: { min: 0, max: 0.3, step: 0.005 },
  light: { min: 0.2, max: 0.9, step: 0.01 },
  spread: { min: 0, max: 0.6, step: 0.01 },
  drift: { min: 0, max: 60, step: 0.5 },
  evolve: { min: 0, max: 2, step: 0.01 },
  morph: { min: 0, max: 1, step: 0.01 },
  spin: { min: 0, max: 30, step: 0.5 },
  timescale: timescaleTrack(),
}

export const BOUNDS: Record<NumericKey, { min: number; max: number }> = {
  ...(Object.fromEntries(
    Object.entries(TRACKS).map(([key, track]) => [key, { min: track!.min, max: track!.max }]),
  ) as Record<Exclude<NumericKey, "seed">, { min: number; max: number }>),
  seed: SEED_BOUNDS,
}

const tracks = onTracks(TRACKS, { untracked: "round" })
export const gridFor = tracks.gridFor

const snap = tracks.snap

export function normalizeSettings(patch: Partial<Settings>, base: Settings = DEFAULT_SETTINGS): Settings {
  const merged = { ...base, ...patch }
  const settings: Settings = {
    ...merged,
    mode: oneOf(MODES, merged.mode, base.mode),
    harmony: oneOf(HARMONIES, merged.harmony, base.harmony),
    ground: oneOf(GROUNDS, merged.ground, base.ground),
    lattice: oneOf(LATTICES, merged.lattice, base.lattice),
    swatches: typeof merged.swatches === "boolean" ? merged.swatches : base.swatches,
    upper: oneOf(UPPERS, merged.upper, base.upper),
    wave: oneOf(WAVES, merged.wave, base.wave),
    sett: oneOf(SETTS, merged.sett, base.sett),
  }

  for (const [key, bound] of Object.entries(BOUNDS) as [NumericKey, { min: number; max: number }][]) {
    const value = Number(settings[key])
    settings[key] = Number.isFinite(value) ? clamp(value, bound.min, bound.max) : base[key]
    settings[key] = snap(key, settings[key])
  }

  return settings
}

/** Append-only. Read `@/experiments/address` before touching this. */
export const REGISTRY: readonly Slot[] = [
  { key: "mode", kind: "enum", options: ["lines", "weave", "tartan", "blobs"] },
  { key: "scale", kind: "num", grid: 1, origin: 8, bits: 9 },
  { key: "angle", kind: "num", grid: 1, origin: 0, bits: 8 },
  { key: "weight", kind: "num", grid: 0.01, origin: 0.05, bits: 7 },
  { key: "cross", kind: "num", grid: 1, origin: 1, bits: 2 },
  { key: "stripes", kind: "num", grid: 1, origin: 2, bits: 4 },
  { key: "thread", kind: "num", grid: 0.5, origin: 1, bits: 5 },
  { key: "wobble", kind: "num", grid: 0.01, origin: 0, bits: 7 },
  { key: "layers", kind: "num", grid: 1, origin: 1, bits: 2 },
  { key: "ratio", kind: "num", grid: 0.01, origin: 0.5, bits: 8 },
  { key: "shift", kind: "num", grid: 0.01, origin: 0, bits: 7 },
  { key: "turn", kind: "num", grid: 1, origin: 0, bits: 7 },
  { key: "veil", kind: "num", grid: 0.01, origin: 0, bits: 7 },
  // Retired 2026-12-12: accent joined the options. Appended below.
  {
    key: "harmony",
    kind: "enum",
    options: ["mono", "analogous", "complementary", "split", "triad", "square", "bw"],
    retired: true,
  },
  { key: "hue", kind: "num", grid: 1, origin: 0, bits: 9 },
  { key: "chroma", kind: "num", grid: 0.005, origin: 0, bits: 6 },
  { key: "light", kind: "num", grid: 0.01, origin: 0.2, bits: 7 },
  { key: "spread", kind: "num", grid: 0.01, origin: 0, bits: 6 },
  { key: "ground", kind: "enum", options: ["dark", "light", "tint"] },
  { key: "drift", kind: "num", grid: 0.5, origin: 0, bits: 7 },
  { key: "evolve", kind: "num", grid: 0.01, origin: 0, bits: 8 },
  { key: "morph", kind: "num", grid: 0.01, origin: 0, bits: 7 },
  { key: "spin", kind: "num", grid: 0.5, origin: 0, bits: 6 },
  { key: "seed", kind: "num", grid: 1, origin: 0, bits: 20 },
  // The kit's speed control — `kit/speed.ts`.
  TIMESCALE_SLOT,
  {
    key: "harmony",
    kind: "enum",
    options: ["mono", "accent", "analogous", "complementary", "split", "triad", "square", "bw"],
  },
  { key: "lattice", kind: "enum", options: ["square", "brick", "hex"] },
  { key: "vary", kind: "num", grid: 0.01, origin: 0, bits: 7 },
  { key: "swatches", kind: "bool" },
  { key: "upper", kind: "enum", options: ["same", "lines", "weave", "tartan", "blobs"] },
  { key: "wave", kind: "enum", options: ["sine", "zigzag"] },
  { key: "sett", kind: "enum", options: ["seeded", "even"] },
]

export const { settingsToQuery, urlForSettings, settingsFromQuery, namesASetting } = packedAddress<Settings>({
  registry: REGISTRY,
  normalize: normalizeSettings,
})

export const reroll = reroller(normalizeSettings, SEED_BOUNDS)

export const CHROME: Chrome<Settings> = {
  slug: "patterns",
  title: "Patterns",
  canvas: "field",
  boxes: true,
  groups: GROUP_ORDER,
  theme: (settings) => ({ style: { "--hue": String(settings.hue) } }),
  actions: [
    {
      label: "reroll",
      hint: "A fresh tartan sett and a fresh shape at the same settings. The seed travels in the address bar.",
      shortcut: "r",
      verb: "reroll",
    },
  ],
  hatches: { settle: "seconds" },
  banner: [
    ["experiment.get()", "current settings"],
    ["experiment.set({ mode: 'blobs' })", "change one or more"],
    ["experiment.preset(1)", "load a preset by number or name"],
    ["experiment.presets()", "what the presets are called"],
    ["experiment.controls()", "every control, with its bounds and blurb"],
    ["experiment.reroll()", "a fresh sett and shape (or press r)"],
    ["experiment.settle(5)", "jump the pattern forward by seconds"],
    ["experiment.clear()", "back to the pattern's start"],
    ["experiment.panel(true)", "open the settings panel"],
    ["experiment.pause()", "hold the pattern where it is"],
    ["experiment.fullscreen()", "toggle fullscreen (or press f)"],
    ["experiment.stats()", "the inks, the clocks, and what share of the frame each ink covers"],
    ["experiment.url()", "a link that restores this exact scene"],
  ],
}
