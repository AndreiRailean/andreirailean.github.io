import { TIMESCALE_SLOT, timescaleControl, timescaleTrack } from "@/experiments/kit/speed"
import { clamp, onTracks, oneOf, packedAddress, reroller } from "@/experiments/settings-plumbing"
import type { Slot } from "@/experiments/address"
import type { Control as KitControl, SliderControl, Track } from "@/experiments/kit/controls"
import type { Chrome } from "@/experiments/piece"
import { OSC_SHAPES, OSC_VOICES, waveAt, type OscShape, type OscVoice } from "@/experiments/kaleidoscope/oscillator"

/**
 * The clock rate this piece's 1× stands for, as a multiple of real time. The
 * kit's speed control scales it — `kit/speed.ts`.
 */
export const CLOCK_RATE = 1

/** Re-exported so a consumer needs one import for a control and its keys. */
export { keysOf } from "@/experiments/kit/controls"

/**
 * Lines that grow and split inside one segment of a circle, repeated round the
 * centre.
 *
 * Only one segment's lines are grown; every other segment is the same lines
 * drawn again through a rotation or a reflection, so the cost of a frame is
 * the lines of one segment times the number of segments, and nothing is
 * drawn off screen to be cut away. Distances are fractions of the frame's
 * half-diagonal, so a resize rescales the drawing rather than regrowing it.
 */
export type Symmetry = "mirror" | "turn"
export type Confine = "wedge" | "free"
export type Stops = "any" | "own" | "none"
export type Angle = "15" | "30" | "45" | "60" | "90"
export type ColourBy = "depth" | "family" | "age" | "copy"
export type Cycle = "each" | "together"
export type From = "centre" | "sides"
export type GroundForm = "grown" | "straight"
/** Which way a moving root slides along its side: to and fro, or all one way for its whole life. */
export type SlideWay = "both" | "out" | "in"
/** What a control follows: its slider, or one of the oscillators. */
export type Source = "slider" | "osc1" | "osc2" | "osc3"
/** When an oscillator is read for a line: all through its life, or once as it is born. */
export type When = "live" | "birth"

export type Settings = {
  /** How many times the segment repeats round the centre. */
  segments: number
  /** Mirror: every other segment is reflected, as in a real kaleidoscope. Turn: every segment is the same, rotated. */
  symmetry: Symmetry
  /** Wedge: a line ends at its segment's edges. Free: it crosses them and lives among the other segments' copies. */
  confine: Confine
  /** Which meetings end a line: any line, only its own family and that family's copies, or none. */
  stops: Stops
  /** Roots a segment holds: each a family of lines with a life of its own. */
  roots: number
  /** Centre: roots start at or near the middle. Sides: they start on the segment's edges, square to them. */
  from: From
  /** From the centre, how far out roots may start, as a fraction of the half-diagonal. 0 starts them all at the centre. */
  spread: number
  /** Degrees every root leans off its starting direction. From the sides, positive is toward the rim. */
  lean: number
  /** Odds a root grows the other way from the rest: leaning the other way, or turned round to face the centre. */
  flip: number
  /** Each: every family grows, holds, undraws and is reborn on its own clock. Together: the whole drawing does, at once. */
  cycle: Cycle
  /** Every line runs at a whole number of these off its segment's middle. */
  angle: Angle
  /** Length of line between decisions, in per cent of the half-diagonal. */
  step: number
  /** Odds a decision splits the line into two at opposite angles. */
  split: number
  /** Odds a decision turns the line by the angle. */
  turn: number
  /** Odds a split line carries on between its two offshoots. */
  keep: number
  /** Decisions a line's family makes before it stops of its own accord. */
  life: number
  /**
   * Most degrees a line bends over one step. Each line takes its own bend
   * between this either way, and takes a new one at each decision. 0 is straight.
   */
  curl: number
  /** Radius a turn or a split bends through, as a share of a step. 0 is a sharp corner. */
  round: number
  /** How fast every tip grows, in per cent of the half-diagonal per second. */
  speed: number
  /** Seconds a finished family (or drawing, together) holds before it undraws and is reborn. 120 holds it for good. */
  hold: number
  /** Degrees per second the whole figure turns. */
  spin: number
  /** Width of the thinnest lines, css px. */
  width: number
  /** Width of the thickest lines, css px. Each line takes a width between the two. */
  widest: number
  /** Each decision thins a line by this share of its width: the spine bold, the tips fine. */
  taper: number
  /** Hue of the controls, and the first colour of the lines once `tint` is above 0. */
  hue: number
  /** How strongly the lines take colour. 0 is white. */
  tint: number
  /** Degrees of hue the colouring sweeps through. */
  hues: number
  /** What the colour follows: a line's depth, its root, when it grew, or which copy of the segment it is in. */
  colourBy: ColourBy
  /**
   * Width of the ground's widest chunks, css px; 0 is no ground, black. The
   * ground is a growth of its own under the lines, on its own seed, painted
   * and never wiped, only painted over.
   */
  ground: number
  /** How fast the ground grows, as a multiple of the lines' growth. */
  groundPace: number
  /** How light the ground's colours are, as a share of the lines'. */
  groundTone: number
  /** The share of the ground's growths that paint black rather than colour. */
  groundBlack: number
  /** Grown: the lines' own rules, splitting and stopping. Straight: lines straight across the segment, edge to edge, overlapping. */
  groundForm: GroundForm
  /** Under straight, how many ground lines grow at once. */
  groundCount: number
  /** How far the ground's tone swings down from `groundTone` and back: 0 holds it, 1 swings it to black. */
  groundSwing: number
  /** Seconds of scene one swing of the ground's tone takes. */
  groundSwingPeriod: number
  /** Odds a ground growth swings at all; the rest hold `groundTone`. */
  groundSwingChance: number
  /** Seconds of a second oscillation that runs each swing half the time and holds it the other half; 0 never holds it. */
  groundGate: number
  /** The share of the ground's roots that are old mirrors: their paint runs to the segment's edge and cannot quite fill it, leaving a thread of older paint along the mirror. */
  oldMirrors: number
  /** The widest thread of older paint an old mirror leaves, css px, both sides of the mirror together. */
  mirrorGap: number
  /** Seconds of the oscillation that opens an old mirror's thread and seals it again; 0 keeps it open. */
  mirrorWear: number
  /** How far a line's tone swings down from full and back, along its length as it grows. */
  lineSwing: number
  /** Seconds of scene one swing of a line's tone takes. */
  lineSwingPeriod: number
  /** Odds a family of lines swings at all. */
  lineSwingChance: number
  /** Seconds of the oscillation that holds the lines' swing half the time; 0 never holds it. */
  lineGate: number
  /**
   * Roots of the moving layer, between the ground and the lines: a growth of
   * its own whose families slide and sweep as they grow. 0 is none.
   */
  moving: number
  /** How far a moving family's root slides along its side and back, in half-diagonals; one way, how far it slides each period. */
  slide: number
  /** To and fro, each family in its own phase; or all outward, or all inward, for each family's whole life. */
  slideWay: SlideWay
  /** Degrees a moving family sweeps either way about its root. */
  sweep: number
  /** Seconds of scene one slide or sweep takes, there and back. */
  motionPeriod: number
  /** How light the moving layer's colours are, as a share of the lines': below 1 it sits back, muted, behind them. */
  movingTone: number
  /** Oscillator 1's shape. */
  osc1Shape: OscShape
  /** Oscillator 1's seconds for one cycle. */
  osc1Period: number
  /** How far each copy's period strays from oscillator 1's, as a share of it. */
  osc1Spread: number
  /** Oscillator 2's shape. */
  osc2Shape: OscShape
  /** Oscillator 2's seconds for one cycle. */
  osc2Period: number
  /** How far each copy's period strays from oscillator 2's, as a share of it. */
  osc2Spread: number
  /** Oscillator 3's shape. */
  osc3Shape: OscShape
  /** Oscillator 3's seconds for one cycle. */
  osc3Period: number
  /** How far each copy's period strays from oscillator 3's, as a share of it. */
  osc3Spread: number
  /** What growth speed follows: its slider, or an oscillator between the slider and `speedTo`. */
  speedBy: Source
  /** The other end of growth speed's oscillation. */
  speedTo: number
  speedWhen: When
  /** What picks each line's width within the width band: chance, as before, or an oscillator. */
  widthBy: Source
  widthWhen: When
  /** What places each line along the hue sweep in place of `colourBy`: nothing, or an oscillator. */
  hueBy: Source
  hueWhen: When
  /** What the ground's tone swing follows: its own period, or an oscillator. */
  groundSwingBy: Source
  /** What the lines' tone swing follows: its own period, or an oscillator. */
  lineSwingBy: Source
  /** What opens and seals old mirrors' threads: `mirrorWear`'s own period, or an oscillator. */
  mirrorWearBy: Source
  /** What a moving family's slide and sweep follow: `motionPeriod`, or an oscillator. */
  motionBy: Source
  /** How many copies of its oscillator `speedBy` runs: one for the scene, one per root's family, or one per line. */
  speedPer: OscVoice
  /** How many copies of its oscillator `widthBy` runs: one for the scene, one per root's family, or one per line. */
  widthPer: OscVoice
  /** How many copies of its oscillator `hueBy` runs: one for the scene, one per root's family, or one per line. */
  huePer: OscVoice
  /** How many copies of its oscillator `groundSwingBy` runs: one for the scene, one per root's family, or one per line. */
  groundSwingPer: OscVoice
  /** How many copies of its oscillator `lineSwingBy` runs: one for the scene, one per root's family, or one per line. */
  lineSwingPer: OscVoice
  /** How many copies of its oscillator `mirrorWearBy` runs: one for the scene, one per root's family, or one per line. */
  mirrorWearPer: OscVoice
  /** How many copies of its oscillator `motionBy` runs: one for the scene, one per root's family, or one per line. */
  motionPer: OscVoice
  seed: number
  /** The speed control's value: a multiple of `CLOCK_RATE`. The kit's — `kit/speed.ts`. */
  timescale: number
}

/** Every setting that can follow an oscillator in place of its own slider or period. */
export const ROUTES = [
  "speedBy",
  "widthBy",
  "hueBy",
  "groundSwingBy",
  "lineSwingBy",
  "mirrorWearBy",
  "motionBy",
] as const

/** Whether a route's own layer is off, so whatever it follows moves nothing. */
const routeOff = (settings: Settings, route: Route): boolean => {
  switch (route) {
    case "hueBy":
      return settings.tint === 0
    case "groundSwingBy":
      return settings.ground === 0 || settings.groundSwing === 0
    case "lineSwingBy":
      return settings.lineSwing === 0
    case "mirrorWearBy":
      return settings.ground === 0 || settings.groundForm === "straight" || settings.oldMirrors === 0
    case "motionBy":
      return settings.moving === 0 || (settings.slide === 0 && settings.sweep === 0)
    default:
      return false
  }
}

/** Whether a route follows oscillator `osc` on a layer that is on. */
const follows = (settings: Settings, route: Route, osc: Source) => settings[route] === osc && !routeOff(settings, route)

/** Whether anything in the scene follows oscillator `osc`. */
export const usesOsc = (settings: Settings, osc: Source) => ROUTES.some((key) => follows(settings, key, osc))

export type Route = (typeof ROUTES)[number]

/** The setting saying how many copies of its oscillator a route runs. */
export const perOf = (route: Route) => route.replace(/By$/, "Per") as `${string}Per` & keyof Settings

/** Whether anything runs more than one copy of oscillator `osc`, so its copies can drift apart. */
const copiesOf = (settings: Settings, osc: Source) =>
  ROUTES.some((key) => follows(settings, key, osc) && settings[perOf(key)] !== "scene")

/** A source dropdown's options, the first naming what the control follows without an oscillator. */
const sourceOptions = (own: string) => [
  { value: "slider", label: own },
  { value: "osc1", label: "osc 1" },
  { value: "osc2", label: "osc 2" },
  { value: "osc3", label: "osc 3" },
]

/** An oscillator shape drawn as a cycle and a half of itself, for its button. */
function shapeIcon(shape: OscShape): Node {
  const width = 22
  const height = 14
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  const canvas = document.createElement("canvas")
  canvas.width = width * ratio
  canvas.height = height * ratio
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.strokeStyle = "#fff"
    ctx.lineWidth = 1.4
    ctx.lineJoin = "round"
    ctx.beginPath()
    const steps = 66
    for (let i = 0; i <= steps; i++) {
      // Random takes a value a cycle, so it gets four to show it wandering.
      const x = (i / steps) * (shape === "random" ? 4 : 1.5)
      const y = 2 + (1 - waveAt(shape, x, 2)) * (height - 4)
      if (i === 0) ctx.moveTo(1, y)
      else ctx.lineTo(1 + (i / steps) * (width - 2), y)
    }
    ctx.stroke()
  }
  return canvas
}

type EnumKey =
  | "symmetry"
  | "confine"
  | "stops"
  | "angle"
  | "colourBy"
  | "cycle"
  | "from"
  | "groundForm"
  | "slideWay"
  | "osc1Shape"
  | "osc2Shape"
  | "osc3Shape"
  | "speedBy"
  | "speedWhen"
  | "widthBy"
  | "widthWhen"
  | "hueBy"
  | "hueWhen"
  | "groundSwingBy"
  | "lineSwingBy"
  | "mirrorWearBy"
  | "motionBy"
  | "speedPer"
  | "widthPer"
  | "huePer"
  | "groundSwingPer"
  | "lineSwingPer"
  | "mirrorWearPer"
  | "motionPer"
export type NumericKey = Exclude<keyof Settings, EnumKey>

export type Control = KitControl<string & keyof Settings>
export type NumericControl = SliderControl<NumericKey>

export const SYMMETRIES: Symmetry[] = ["mirror", "turn"]
export const CONFINES: Confine[] = ["wedge", "free"]
export const STOPS: Stops[] = ["any", "own", "none"]
export const ANGLES: Angle[] = ["15", "30", "45", "60", "90"]
export const COLOUR_BYS: ColourBy[] = ["depth", "family", "age", "copy"]
export const CYCLES: Cycle[] = ["each", "together"]
export const FROMS: From[] = ["centre", "sides"]
export const GROUND_FORMS: GroundForm[] = ["grown", "straight"]
export const SLIDE_WAYS: SlideWay[] = ["both", "out", "in"]
export const SOURCES: Source[] = ["slider", "osc1", "osc2", "osc3"]
export const WHENS: When[] = ["live", "birth"]

/** The hold that means "for good". */
export const HOLD_FOREVER = 120
/** The shortest hold: a log track cannot reach 0, and a tenth of a second reads as none. */
const HOLD_MIN = 0.1

// Plain numbers rather than a track object: a property read inside `CONTROLS`
// keeps the whole panel in the runner (`tests/unit/runner-bundle.test.ts`).
const WIDTH_MIN = 0.25
const WIDTH_MAX = 12
const WIDTH_TRACK: Track = { min: WIDTH_MIN, max: WIDTH_MAX, step: 0.05, scale: "log" }

const SEED_BOUNDS = { min: 0, max: 999_999 }

export const GROUP_ORDER = ["kaleidoscope", "growth", "look", "motion", "ground", "osc 1", "osc 2", "osc 3"] as const

/**
 * The farthest a straight root from the sides can grow under mirror before it
 * meets its own reflection at the segment's middle or leaves the frame, in
 * half-diagonals; Infinity where nothing bounds it.
 *
 * A root starts on the edge at angle h = π/N, a distance r from the centre
 * (0.02 to 1), heading h − 90° + λ for a lean λ. It reaches the middle after
 * f = r·sin h / cos(h + λ), and the frame (radius 1) after
 * g = −r·sin λ + √(1 − r²cos²λ). It grows min(f, g); f rises with r and g is
 * concave, so the most of that over r is at an end, where f meets g, or at
 * g's own peak.
 */
export function farthestBar(settings: Settings): number {
  if (settings.from !== "sides" || settings.symmetry !== "mirror" || settings.stops === "none") return Infinity
  if (settings.curl > 0) return Infinity
  const h = Math.PI / settings.segments
  const leans: number[] = []
  if (settings.flip < 1) leans.push(settings.lean)
  if (settings.flip > 0) leans.push(-settings.lean)
  let most = 0
  for (const deg of leans) {
    const lean = (deg * Math.PI) / 180
    const s = Math.sin(lean)
    const c = Math.cos(lean)
    const toMiddle = Math.cos(h + lean)
    const a = toMiddle > 0 ? Math.sin(h) / toMiddle : Infinity
    const f = (r: number) => a * r
    const g = (r: number) => -r * s + Math.sqrt(Math.max(0, 1 - r * r * c * c))
    const at = [0.02, 1]
    if (Number.isFinite(a) && a + s > 0) at.push(1 / Math.hypot(a + s, c))
    if (s < 0) at.push(-s / c)
    for (const r of at) if (r >= 0.02 && r <= 1) most = Math.max(most, Math.min(f(r), g(r)))
  }
  return most
}

/** Whether no line can reach its first decision: every root meets its reflection or the frame first. */
export const neverDecides = (settings: Settings) => farthestBar(settings) < settings.step / 100

const pct = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)}%`

export const CONTROLS: Control[] = [
  {
    kind: "slider",
    key: "segments",
    label: "segments",
    group: "kaleidoscope",
    min: 2,
    max: 32,
    step: 1,
    format: (v) => String(Math.round(v)),
    hint: "How many times the segment repeats round the centre. Only one segment's lines are grown; the rest are copies.",
  },
  {
    kind: "choice",
    key: "symmetry",
    label: "symmetry",
    group: "kaleidoscope",
    options: [
      { value: "mirror", label: "mirror" },
      { value: "turn", label: "turn" },
    ],
    hint: "Mirror reflects every other segment, as the mirrors of a kaleidoscope do, so a line reaching a segment's edge meets its own reflection there. Turn rotates the segment without reflecting it: a pinwheel, with no edge a line has to meet itself at.",
  },
  {
    kind: "choice",
    key: "confine",
    label: "lines",
    group: "kaleidoscope",
    options: [
      { value: "wedge", label: "in segment" },
      { value: "free", label: "free" },
    ],
    hint: "In segment ends a line at its segment's edges, the plain kaleidoscope. Free lets it carry on across them, among the copies of everything else, until it meets something that stops it.",
  },
  {
    kind: "choice",
    key: "stops",
    label: "stops at",
    group: "kaleidoscope",
    options: [
      { value: "any", label: "any line" },
      { value: "own", label: "itself" },
      { value: "none", label: "nothing" },
    ],
    hint: "Which meetings end a growing line. Any line: the first it reaches. Itself: only lines from its own root, and their copies in the other segments, so it crosses everything else. Nothing: it ends only at the edge, or when its life runs out.",
  },
  {
    kind: "slider",
    key: "roots",
    label: "roots",
    group: "kaleidoscope",
    min: 1,
    max: 48,
    step: 1,
    scale: "log",
    format: (v) => String(Math.round(v)),
    hint: "How many roots a segment holds. Each grows a family of lines with a life of its own, so more roots is more of the figure changing at once.",
  },
  {
    kind: "choice",
    key: "from",
    label: "roots from",
    group: "kaleidoscope",
    options: [
      { value: "centre", label: "centre" },
      { value: "sides", label: "sides" },
    ],
    hint: "Centre starts roots at or near the middle, growing outward. Sides starts them anywhere along the segment's edges, square to the edge and so parallel to each other, growing in across the segment: bands.",
  },
  {
    kind: "slider",
    key: "spread",
    label: "scatter",
    group: "kaleidoscope",
    min: 0,
    max: 1,
    step: 0.02,
    format: (v) => (v === 0 ? "centre" : `≤${Math.round(v * 100)}%`),
    hint: "From the centre: how far out the roots may start, as a share of the way to the corner. At 0 every root grows out from the middle; above it they start scattered through the segment.",
    inert: (settings: Settings) => settings.from !== "centre",
  },
  {
    kind: "slider",
    key: "lean",
    label: "lean",
    group: "kaleidoscope",
    min: -80,
    max: 80,
    step: 1,
    format: (v) => `${Math.round(v)}°`,
    hint: "How far every root leans off its starting direction — off square to the edge, from the sides; off the middle, from the centre. From the sides, a positive lean tilts roots toward the rim and a negative one toward the centre; square to the edge, a straight line only ever gets farther from the centre. Every root leans alike unless some go the other way, so roots from one side stay parallel.",
  },
  {
    kind: "slider",
    key: "flip",
    label: "other way",
    group: "kaleidoscope",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => `${Math.round(v * 100)}%`,
    hint: "Share of roots that grow the other way from the rest. From the sides they lean to the other side of square, so with a positive lean, which tilts roots toward the rim, these tilt toward the centre. Scattered through the segment, they are turned round to face the centre. Nothing to turn at lean 0 from the sides, or from the very centre.",
    inert: (settings: Settings) => (settings.from === "sides" ? settings.lean === 0 : settings.spread === 0),
  },
  {
    kind: "choice",
    key: "cycle",
    label: "renewal",
    group: "kaleidoscope",
    options: [
      { value: "each", label: "each root" },
      { value: "together", label: "all at once" },
    ],
    hint: "Each root: every family grows, holds, undraws in the order it grew and is born again somewhere new, on its own clock, so the figure never stops changing. All at once: the whole drawing grows, holds and undraws together.",
  },
  {
    kind: "choice",
    key: "angle",
    label: "angle",
    group: "growth",
    options: /* @__PURE__ */ ANGLES.map((value) => ({ value, label: `${value}°` })),
    hint: "Every turn and split is made at this angle, and every line runs a whole number of them off its segment's middle, so lines far apart in a segment come out parallel.",
    inert: (settings: Settings) =>
      settings.from === "sides" && ((settings.split === 0 && settings.turn === 0) || neverDecides(settings)),
  },
  {
    kind: "slider",
    key: "step",
    label: "step",
    group: "growth",
    min: 1,
    max: 40,
    step: 0.5,
    scale: "log",
    format: pct,
    hint: "How far a line grows between decisions, as a share of the way from the centre to the corner.",
  },
  {
    kind: "slider",
    key: "split",
    label: "split",
    group: "growth",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => v.toFixed(2),
    hint: "Odds a decision splits the line in two at opposite angles.",
    inert: neverDecides,
  },
  {
    kind: "slider",
    key: "keep",
    label: "carry on",
    group: "growth",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => v.toFixed(2),
    hint: "Odds a line that split carries on straight between its two offshoots, rather than ending at the split.",
    inert: (settings: Settings) => settings.split === 0 || neverDecides(settings),
  },
  {
    kind: "slider",
    key: "turn",
    label: "turn",
    group: "growth",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => v.toFixed(2),
    hint: "Odds a decision turns the line by the angle, either way. Split is tried first; whatever is left of the odds goes straight on.",
    inert: neverDecides,
  },
  {
    kind: "slider",
    key: "life",
    label: "life",
    group: "growth",
    min: 1,
    max: 80,
    step: 1,
    scale: "log",
    format: (v) => String(Math.round(v)),
    hint: "Decisions a line and its offshoots make before they stop of their own accord.",
    inert: neverDecides,
  },
  {
    kind: "slider",
    key: "curl",
    label: "curl",
    group: "growth",
    min: 0,
    max: 180,
    step: 1,
    format: (v) => (v === 0 ? "straight" : `${Math.round(v)}°`),
    hint: "Most a line bends over one step. Each line follows its own arc, anywhere between this either way, and takes a new one at each decision, so a line can wind one way and then the other. 0 grows straight lines.",
  },
  {
    kind: "slider",
    key: "round",
    label: "round",
    group: "growth",
    min: 0,
    max: 2,
    step: 0.05,
    format: (v) => (v === 0 ? "sharp" : v.toFixed(2)),
    hint: "How wide a turn or a split bends, as a share of a step: 0 is a sharp corner, 1 bends through an arc a step across, and the line then runs on in its new direction.",
    inert: (settings: Settings) => (settings.split === 0 && settings.turn === 0) || neverDecides(settings),
  },
  {
    kind: "slider",
    key: "speed",
    label: "growth",
    group: "growth",
    min: 0.5,
    max: 50,
    step: 0.1,
    scale: "log",
    format: (v) => `${pct(v)}/s`,
    hint: "How fast every tip grows, as a share of the way from the centre to the corner each second.",
  },
  {
    kind: "choice",
    key: "speedBy",
    label: "growth by",
    group: "growth",
    select: true,
    options: /* @__PURE__ */ sourceOptions("slider"),
    hint: "Whether growth speed is the slider's, or follows an oscillator between the slider and growth to. Each root's family grows, holds and undraws at its own speed, so families fall out of step.",
  },
  {
    kind: "choice",
    key: "speedPer",
    label: "growth per",
    group: "growth",
    options: [
      { value: "scene", label: "scene" },
      { value: "root", label: "root" },
    ],
    hint: "How many copies of the oscillator this runs, each starting at its own point in the cycle: one for the whole scene, so every family moves in step like a clock; or one per root, so each family has its own. A family grows and moves as one, so there is no per line here.",
    inert: (settings: Settings) => settings.speedBy === "slider",
  },
  {
    kind: "slider",
    key: "speedTo",
    label: "growth to",
    group: "growth",
    min: 0.5,
    max: 50,
    step: 0.1,
    scale: "log",
    format: (v) => `${pct(v)}/s`,
    hint: "The other end of the oscillation, from the growth slider to here.",
    inert: (settings: Settings) => settings.speedBy === "slider",
  },
  {
    kind: "choice",
    key: "speedWhen",
    label: "growth read",
    group: "growth",
    options: [
      { value: "live", label: "live" },
      { value: "birth", label: "at birth" },
    ],
    hint: "Live: a family speeds up and slows down as it grows. At birth: each family takes a speed as it is born and keeps it for its life.",
    inert: (settings: Settings) => settings.speedBy === "slider",
  },
  {
    kind: "slider",
    key: "hold",
    label: "hold",
    group: "growth",
    min: HOLD_MIN,
    max: HOLD_FOREVER,
    step: 0.05,
    scale: "log",
    format: (v) => (v >= HOLD_FOREVER ? "for good" : v < 10 ? `${v.toFixed(v < 1 ? 2 : 1)}s` : `${Math.round(v)}s`),
    hint: "How long a family that has stopped growing stays before it undraws in the order it grew and is born again. All at once, how long the whole finished drawing stays. Most of the track is under a few seconds, where the figure keeps moving; at the top it stays for good.",
  },
  {
    kind: "slider",
    key: "spin",
    label: "spin",
    group: "look",
    min: -30,
    max: 30,
    step: 0.5,
    format: (v) => `${v.toFixed(1)}°/s`,
    hint: "How fast the whole figure turns, and which way.",
  },
  {
    kind: "range",
    keys: ["width", "widest"],
    label: "width",
    group: "look",
    min: WIDTH_MIN,
    max: WIDTH_MAX,
    step: 0.05,
    scale: "log",
    format: (from, to) => (from === to ? `${from.toFixed(2)}px` : `${from.toFixed(2)}–${to.toFixed(2)}px`),
    hint: "From the thinnest line to the thickest. Each line takes a width somewhere between, spaced evenly in ratio, so with the handles apart some lines come out bold among hairlines. Together, every line is one width. A taper thins each line further for every decision behind it.",
  },
  {
    kind: "choice",
    key: "widthBy",
    label: "width by",
    group: "look",
    select: true,
    options: /* @__PURE__ */ sourceOptions("chance"),
    hint: "What picks each line's width within the band: chance, as before, or an oscillator, low at the thin end and high at the thick.",
  },
  {
    kind: "choice",
    key: "widthPer",
    label: "width per",
    group: "look",
    options: [
      { value: "scene", label: "scene" },
      { value: "root", label: "root" },
      { value: "line", label: "line" },
    ],
    hint: "How many copies of the oscillator this runs, each starting at its own point in the cycle: one for the whole scene, so everything moves together like a clock; one per root, so each root's family has its own; or one per line, so every line has its own.",
    inert: (settings: Settings) => settings.widthBy === "slider",
  },
  {
    kind: "choice",
    key: "widthWhen",
    label: "width read",
    group: "look",
    options: [
      { value: "live", label: "live" },
      { value: "birth", label: "at birth" },
    ],
    hint: "Live: every line's width swells and thins as the oscillator moves. At birth: a line takes the width the oscillator has as it is born, and keeps it, so it is the next line out that changes.",
    inert: (settings: Settings) => settings.widthBy === "slider",
  },
  {
    kind: "slider",
    key: "taper",
    label: "taper",
    group: "look",
    min: 0,
    max: 0.5,
    step: 0.01,
    format: (v) => (v === 0 ? "none" : `−${Math.round(v * 100)}%`),
    hint: "How much thinner a line is for every decision behind it, so the first lines are bold and the last are hairlines.",
    inert: neverDecides,
  },
  {
    kind: "slider",
    key: "hue",
    label: "hue",
    group: "look",
    min: 0,
    max: 360,
    step: 1,
    format: (v) => `${Math.round(v)}°`,
    hint: "Colour of these controls, and where the lines' colours start once they have some tint.",
  },
  {
    kind: "slider",
    key: "tint",
    label: "tint",
    group: "look",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => v.toFixed(2),
    hint: "How strongly the lines take colour. 0 leaves them white; 1 is the colour at full strength.",
  },
  {
    kind: "slider",
    key: "hues",
    label: "hue sweep",
    group: "look",
    min: 0,
    max: 360,
    step: 1,
    format: (v) => `${Math.round(v)}°`,
    hint: "How far round the colour wheel the colouring travels, from the hue onward. Needs some tint to show.",
    inert: (settings: Settings) => settings.tint === 0,
  },
  {
    kind: "choice",
    key: "hueBy",
    label: "hue by",
    group: "look",
    select: true,
    options: /* @__PURE__ */ sourceOptions("colour by"),
    hint: "What picks each line's colour on the hue sweep: colour by, below, or an oscillator in its place. The oscillator at its low gives the hue; at its high, the hue plus the whole sweep; between, the colours between, in 24 steps. So with hue 164° and a sweep of 200°, a line runs from 164° to 4° (364°). Everything colour by did is off meanwhile, so it greys out. Needs some tint.",
    inert: (settings: Settings) => settings.tint === 0,
  },
  {
    kind: "choice",
    key: "huePer",
    label: "hue per",
    group: "look",
    options: [
      { value: "scene", label: "scene" },
      { value: "root", label: "root" },
      { value: "line", label: "line" },
    ],
    hint: "How many copies of the oscillator this runs, each starting at its own point in the cycle: one for the whole scene, so everything moves together like a clock; one per root, so each root's family has its own; or one per line, so every line has its own.",
    inert: (settings: Settings) => settings.hueBy === "slider" || routeOff(settings, "hueBy"),
  },
  {
    kind: "choice",
    key: "hueWhen",
    label: "hue read",
    group: "look",
    options: [
      { value: "live", label: "live" },
      { value: "birth", label: "at birth" },
    ],
    hint: "Live: every line's colour travels as the oscillator moves. At birth: a line takes the colour the oscillator has as it is born, and keeps it.",
    inert: (settings: Settings) => settings.hueBy === "slider" || routeOff(settings, "hueBy"),
  },
  {
    kind: "choice",
    key: "colourBy",
    label: "colour by",
    group: "look",
    options: [
      { value: "depth", label: "depth" },
      { value: "family", label: "root" },
      { value: "age", label: "age" },
      { value: "copy", label: "copy" },
    ],
    hint: "What the colour follows. Depth: how many decisions are behind a line, so colour moves outward. Root: each root and its offshoots one colour. Age: when a line grew, so the colours keep spreading over the drawing as it grows. Copy: each copy of the segment its own colour, which shows the tiling. Off while hue by follows an oscillator.",
    inert: (settings: Settings) => settings.tint === 0 || settings.hueBy !== "slider",
  },
  {
    kind: "slider",
    key: "lineSwing",
    label: "swing",
    group: "look",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => (v === 0 ? "none" : `${Math.round(v * 100)}%`),
    hint: "How far a line's colour swings dark and back as it grows, so it keeps the swing along its length as a ramp of light and dark. 0 keeps every line at full colour. The lines' swing runs apart from the ground's.",
  },
  {
    kind: "choice",
    key: "lineSwingBy",
    label: "swing by",
    group: "look",
    select: true,
    options: /* @__PURE__ */ sourceOptions("own period"),
    hint: "What the lines' swing follows: its own period, below, or an oscillator, with the oscillator's shape and period. The oscillator at its low is full colour, at its high as dark as swing goes. Read as a line grows, so it keeps the oscillation along its length.",
    inert: (settings: Settings) => routeOff(settings, "lineSwingBy"),
  },
  {
    kind: "choice",
    key: "lineSwingPer",
    label: "swing per",
    group: "look",
    options: [
      { value: "scene", label: "scene" },
      { value: "root", label: "root" },
      { value: "line", label: "line" },
    ],
    hint: "How many copies of the oscillator this runs, each starting at its own point in the cycle: one for the whole scene, so everything moves together like a clock; one per root, so each root's family has its own; or one per line, so every line has its own.",
    inert: (settings: Settings) => settings.lineSwingBy === "slider" || routeOff(settings, "lineSwingBy"),
  },
  {
    kind: "slider",
    key: "lineSwingPeriod",
    label: "swing period",
    group: "look",
    min: 0.5,
    max: 60,
    step: 0.5,
    scale: "log",
    format: (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)}s`,
    hint: "Seconds one swing takes, dark and back. A line growing through it takes a ramp as long as it grows in that time, so a short period stripes it and a long one shades it.",
    inert: (settings: Settings) => settings.lineSwing === 0 || settings.lineSwingBy !== "slider",
  },
  {
    kind: "slider",
    key: "lineSwingChance",
    label: "swing chance",
    group: "look",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => `${Math.round(v * 100)}%`,
    hint: "Odds that a root and its offshoots swing at all; the rest keep full colour. Drawn once per birth, so raising it adds swinging families and keeps the ones that were.",
    inert: (settings: Settings) => settings.lineSwing === 0,
  },
  {
    kind: "slider",
    key: "lineGate",
    label: "swing gate",
    group: "look",
    min: 0,
    max: 120,
    step: 0.5,
    format: (v) => (v === 0 ? "off" : `${v < 10 ? v.toFixed(1) : Math.round(v)}s`),
    hint: "A second, slower oscillation that switches the swing on for half of each of its periods and holds it for the other half, wherever it had got to. Each one has its own phase, so the swing starts and stops in flight, at different times on different lines. Off, the swing never stops.",
    inert: (settings: Settings) => settings.lineSwing === 0,
  },
  {
    kind: "slider",
    key: "ground",
    label: "ground",
    group: "ground",
    min: 0,
    max: 240,
    step: 1,
    format: (v) => (v === 0 ? "none" : `${Math.round(v)}px`),
    hint: "A second growth under the lines, in chunks up to this wide, on a seed of its own. What it paints stays until something newer is painted over it, so the colour builds up until it fills the figure. 0 leaves the lines on black.",
  },
  {
    kind: "choice",
    key: "groundForm",
    label: "ground grows",
    group: "ground",
    options: [
      { value: "grown", label: "like the lines" },
      { value: "straight", label: "straight across" },
    ],
    hint: "Like the lines: the ground grows by the lines' own rules on a seed of its own, splitting, turning and stopping where they stop. Straight across: straight lines that start beyond one edge of the segment and run out past another, over whatever is there, so nothing stops them and every end lies flush along an edge.",
    inert: (settings: Settings) => settings.ground === 0,
  },
  {
    kind: "slider",
    key: "groundCount",
    label: "ground lines",
    group: "ground",
    min: 1,
    max: 48,
    step: 1,
    format: (v) => String(Math.round(v)),
    hint: "How many straight ground lines grow at once. Each starts again somewhere new as soon as it has crossed.",
    inert: (settings: Settings) => settings.ground === 0 || settings.groundForm !== "straight",
  },
  {
    kind: "slider",
    key: "groundPace",
    label: "ground pace",
    group: "ground",
    min: 0.1,
    max: 4,
    step: 0.05,
    scale: "log",
    format: (v) => `${v.toFixed(2)}×`,
    hint: "How fast the ground grows against the lines: below 1 it fills slowly behind them, above 1 it races ahead.",
    inert: (settings: Settings) => settings.ground === 0,
  },
  {
    kind: "slider",
    key: "groundTone",
    label: "ground tone",
    group: "ground",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => `${Math.round(v * 100)}%`,
    hint: "How light the ground is against the lines, in the same colours: low keeps it dark so the lines stand out on it, 100% paints it as bright as they are.",
    inert: (settings: Settings) => settings.ground === 0,
  },
  {
    kind: "slider",
    key: "groundBlack",
    label: "ground black",
    group: "ground",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => `${Math.round(v * 100)}%`,
    hint: "The share of the ground's growths that paint black. Black is paint like any colour: it covers what was there and is painted over in turn, so black keeps coming back into a ground that would otherwise fill with colour.",
    inert: (settings: Settings) => settings.ground === 0,
  },
  {
    kind: "slider",
    key: "groundSwing",
    label: "ground swing",
    group: "ground",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => (v === 0 ? "none" : `${Math.round(v * 100)}%`),
    hint: "How far the ground's tone swings down from ground tone and back while it paints, so each growth keeps the swing along its length as a ramp of light and dark: depth from the shading. 0 holds the tone; 100% swings it to black.",
    inert: (settings: Settings) => settings.ground === 0,
  },
  {
    kind: "choice",
    key: "groundSwingBy",
    label: "ground swing by",
    group: "ground",
    select: true,
    options: /* @__PURE__ */ sourceOptions("own period"),
    hint: "What the ground's swing follows: its own period, below, or an oscillator, with the oscillator's shape and period. The oscillator at its low is the ground tone, at its high as dark as ground swing goes. Read as each growth paints, so it keeps the oscillation along its length.",
    inert: (settings: Settings) => routeOff(settings, "groundSwingBy"),
  },
  {
    kind: "choice",
    key: "groundSwingPer",
    label: "ground swing per",
    group: "ground",
    options: [
      { value: "scene", label: "scene" },
      { value: "root", label: "root" },
      { value: "line", label: "line" },
    ],
    hint: "How many copies of the oscillator this runs, each starting at its own point in the cycle: one for the whole scene, so everything moves together like a clock; one per root, so each root's family has its own; or one per line, so every line has its own.",
    inert: (settings: Settings) => settings.groundSwingBy === "slider" || routeOff(settings, "groundSwingBy"),
  },
  {
    kind: "slider",
    key: "groundSwingPeriod",
    label: "ground swing period",
    group: "ground",
    min: 0.5,
    max: 60,
    step: 0.5,
    scale: "log",
    format: (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)}s`,
    hint: "Seconds one swing takes, dark and back. A line growing through it takes a ramp as long as it grows in that time, so a short period stripes it and a long one shades it.",
    inert: (settings: Settings) =>
      settings.ground === 0 || settings.groundSwing === 0 || settings.groundSwingBy !== "slider",
  },
  {
    kind: "slider",
    key: "groundSwingChance",
    label: "ground swing chance",
    group: "ground",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => `${Math.round(v * 100)}%`,
    hint: "Odds that a ground growth swings at all; the rest hold the ground tone. Drawn once per growth, so raising it adds swinging growths and keeps the ones that were.",
    inert: (settings: Settings) => settings.ground === 0 || settings.groundSwing === 0,
  },
  {
    kind: "slider",
    key: "groundGate",
    label: "ground swing gate",
    group: "ground",
    min: 0,
    max: 120,
    step: 0.5,
    format: (v) => (v === 0 ? "off" : `${v < 10 ? v.toFixed(1) : Math.round(v)}s`),
    hint: "A second, slower oscillation that switches the swing on for half of each of its periods and holds it for the other half, wherever it had got to. Each one has its own phase, so the swing starts and stops in flight, at different times on different lines. Off, the swing never stops.",
    inert: (settings: Settings) => settings.ground === 0 || settings.groundSwing === 0,
  },
  {
    kind: "slider",
    key: "oldMirrors",
    label: "old mirrors",
    group: "ground",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => (v === 0 ? "none" : `${Math.round(v * 100)}%`),
    hint: "The share of the ground's roots that are old mirrors. An old mirror's paint runs to the edge of the segment and cannot quite fill it, so where it meets its reflection a broken, ragged thread of whatever was painted before shows through: a seam that breaks up the solid chunks. Drawn once per root, so raising it adds old mirrors and keeps the ones there were.",
    inert: (settings: Settings) => settings.ground === 0 || settings.groundForm === "straight",
  },
  {
    kind: "slider",
    key: "mirrorGap",
    label: "mirror gap",
    group: "ground",
    min: 0,
    max: 6,
    step: 0.25,
    format: (v) => `${v.toFixed(2)}px`,
    hint: "The widest an old mirror's thread gets, both sides of the mirror together. Along the mirror it frays between this and sealed, so under a pixel it shows as a faint, dithered line and wider as a ragged one.",
    inert: (settings: Settings) =>
      settings.ground === 0 || settings.groundForm === "straight" || settings.oldMirrors === 0,
  },
  {
    kind: "choice",
    key: "mirrorWearBy",
    label: "wear by",
    group: "ground",
    select: true,
    options: /* @__PURE__ */ sourceOptions("mirror wear"),
    hint: "What opens and seals old mirrors' threads: mirror wear's own period, below, or an oscillator, with its shape and period. The oscillator at its low is sealed, at its high open as wide as mirror gap.",
    inert: (settings: Settings) => routeOff(settings, "mirrorWearBy"),
  },
  {
    kind: "choice",
    key: "mirrorWearPer",
    label: "wear per",
    group: "ground",
    options: [
      { value: "scene", label: "scene" },
      { value: "root", label: "root" },
      { value: "line", label: "line" },
    ],
    hint: "How many copies of the oscillator this runs, each starting at its own point in the cycle: one for the whole scene, so everything moves together like a clock; one per root, so each root's family has its own; or one per line, so every line has its own.",
    inert: (settings: Settings) => settings.mirrorWearBy === "slider" || routeOff(settings, "mirrorWearBy"),
  },
  {
    kind: "slider",
    key: "mirrorWear",
    label: "mirror wear",
    group: "ground",
    min: 0,
    max: 60,
    step: 0.5,
    format: (v) => (v === 0 ? "off" : `${v < 10 ? v.toFixed(1) : Math.round(v)}s`),
    hint: "Seconds of an oscillation that opens each old mirror's thread and seals it again, on each root's own phase: a chunk that reaches the mirror while it is open leaves a thread, one that reaches it while sealed leaves none. Off, every old mirror's thread is open.",
    inert: (settings: Settings) =>
      settings.ground === 0 ||
      settings.groundForm === "straight" ||
      settings.oldMirrors === 0 ||
      settings.mirrorWearBy !== "slider",
  },
  {
    kind: "slider",
    key: "moving",
    label: "moving roots",
    group: "motion",
    min: 0,
    max: 48,
    step: 1,
    format: (v) => (v === 0 ? "none" : String(Math.round(v))),
    hint: "Roots of a layer of its own, between the ground and the lines, grown by the lines' rules on a seed of its own. Its families move as they grow: a root on a side slides along it, and every one sweeps its angle, dragging its whole tree. Each copy is cut at the segment's mirrors, as a real kaleidoscope cuts whatever moves behind its glass. 0 is none; the lines above stay as they are.",
  },
  {
    kind: "slider",
    key: "slide",
    label: "slide",
    group: "motion",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => (v === 0 ? "none" : pct(v * 100)),
    hint: "How far a moving root on a side slides along it and back, as a share of the distance from the centre to a corner. A root from the centre does not slide.",
    inert: (settings: Settings) => settings.moving === 0 || settings.from !== "sides",
  },
  {
    kind: "choice",
    key: "slideWay",
    label: "slide way",
    group: "motion",
    options: [
      { value: "both", label: "to and fro" },
      { value: "out", label: "outward" },
      { value: "in", label: "inward" },
    ],
    hint: "To and fro: each root slides out and back in a phase of its own, so some stars grow while others shrink. Outward or inward: every root slides the one way for its whole life, slide's distance each period, so the whole figure streams out from the centre or into it, like a tunnel.",
    inert: (settings: Settings) => settings.moving === 0 || settings.from !== "sides" || settings.slide === 0,
  },
  {
    kind: "slider",
    key: "sweep",
    label: "sweep",
    group: "motion",
    min: 0,
    max: 180,
    step: 1,
    format: (v) => (v === 0 ? "none" : `${Math.round(v)}°`),
    hint: "Degrees a moving family turns either way about its root and back, its whole tree with it.",
    inert: (settings: Settings) => settings.moving === 0,
  },
  {
    kind: "choice",
    key: "motionBy",
    label: "motion by",
    group: "motion",
    select: true,
    options: /* @__PURE__ */ sourceOptions("own period"),
    hint: "What a moving family's slide and sweep follow: motion period, below, or an oscillator, with its shape and period. Slide and sweep each take it on a phase of their own. The oscillator's low and high are either end of the slide and the sweep; slide way out or in slides from the root one way, so a saw slides out and jumps back.",
    inert: (settings: Settings) => routeOff(settings, "motionBy"),
  },
  {
    kind: "choice",
    key: "motionPer",
    label: "motion per",
    group: "motion",
    options: [
      { value: "scene", label: "scene" },
      { value: "root", label: "root" },
    ],
    hint: "How many copies of the oscillator this runs, each starting at its own point in the cycle: one for the whole scene, so every family moves in step like a clock; or one per root, so each family has its own. A family grows and moves as one, so there is no per line here.",
    inert: (settings: Settings) => settings.motionBy === "slider" || routeOff(settings, "motionBy"),
  },
  {
    kind: "slider",
    key: "motionPeriod",
    label: "motion period",
    group: "motion",
    min: 0.5,
    max: 60,
    step: 0.5,
    scale: "log",
    format: (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)}s`,
    hint: "Seconds one slide or sweep takes, there and back. Each family takes its own, within a third either way, and its own phase, so they never move in step.",
    inert: (settings: Settings) =>
      settings.moving === 0 || (settings.slide === 0 && settings.sweep === 0) || settings.motionBy !== "slider",
  },
  {
    kind: "slider",
    key: "movingTone",
    label: "moving tone",
    group: "motion",
    min: 0,
    max: 1,
    step: 0.05,
    format: (v) => `${Math.round(v * 100)}%`,
    hint: "How light the moving layer's colours are against the lines': lower, it sits back behind them as a muted version of the same colours, the way the ground does, so the fixed stars stand apart from the moving ones.",
    inert: (settings: Settings) => settings.moving === 0,
  },
  {
    kind: "choice",
    key: "osc1Shape",
    label: "shape",
    group: "osc 1",
    options: /* @__PURE__ */ OSC_SHAPES.map((value) => ({ value, label: value, icon: () => shapeIcon(value) })),
    hint: "Oscillator 1's shape. Sine and triangle swing smoothly there and back; saw climbs and drops; square jumps between the two ends; random wanders smoothly to a new value each period.",
    inert: (settings: Settings) => !usesOsc(settings, "osc1"),
  },
  {
    kind: "slider",
    key: "osc1Period",
    label: "period",
    group: "osc 1",
    min: 0.25,
    max: 60,
    step: 0.05,
    scale: "log",
    format: (v) => (v < 10 ? `${v.toFixed(2)}s` : `${Math.round(v)}s`),
    hint: "Seconds for one cycle of oscillator 1.",
    inert: (settings: Settings) => !usesOsc(settings, "osc1"),
  },
  {
    kind: "slider",
    key: "osc1Spread",
    label: "spread",
    group: "osc 1",
    min: 0,
    max: 0.9,
    step: 0.05,
    format: (v) => (v === 0 ? "none" : `±${Math.round(v * 100)}%`),
    hint: "A control using this oscillator per root or per line runs a copy of it for each, every copy starting at its own point in the cycle. Spread lets each copy's period stray from this one by up to this much as well, so the copies drift apart instead of keeping time. Nothing while every control using it runs it once for the scene.",
    inert: (settings: Settings) => !copiesOf(settings, "osc1"),
  },
  {
    kind: "choice",
    key: "osc2Shape",
    label: "shape",
    group: "osc 2",
    options: /* @__PURE__ */ OSC_SHAPES.map((value) => ({ value, label: value, icon: () => shapeIcon(value) })),
    hint: "Oscillator 2's shape. Sine and triangle swing smoothly there and back; saw climbs and drops; square jumps between the two ends; random wanders smoothly to a new value each period.",
    inert: (settings: Settings) => !usesOsc(settings, "osc2"),
  },
  {
    kind: "slider",
    key: "osc2Period",
    label: "period",
    group: "osc 2",
    min: 0.25,
    max: 60,
    step: 0.05,
    scale: "log",
    format: (v) => (v < 10 ? `${v.toFixed(2)}s` : `${Math.round(v)}s`),
    hint: "Seconds for one cycle of oscillator 2.",
    inert: (settings: Settings) => !usesOsc(settings, "osc2"),
  },
  {
    kind: "slider",
    key: "osc2Spread",
    label: "spread",
    group: "osc 2",
    min: 0,
    max: 0.9,
    step: 0.05,
    format: (v) => (v === 0 ? "none" : `±${Math.round(v * 100)}%`),
    hint: "A control using this oscillator per root or per line runs a copy of it for each, every copy starting at its own point in the cycle. Spread lets each copy's period stray from this one by up to this much as well, so the copies drift apart instead of keeping time. Nothing while every control using it runs it once for the scene.",
    inert: (settings: Settings) => !copiesOf(settings, "osc2"),
  },
  {
    kind: "choice",
    key: "osc3Shape",
    label: "shape",
    group: "osc 3",
    options: /* @__PURE__ */ OSC_SHAPES.map((value) => ({ value, label: value, icon: () => shapeIcon(value) })),
    hint: "Oscillator 3's shape. Sine and triangle swing smoothly there and back; saw climbs and drops; square jumps between the two ends; random wanders smoothly to a new value each period.",
    inert: (settings: Settings) => !usesOsc(settings, "osc3"),
  },
  {
    kind: "slider",
    key: "osc3Period",
    label: "period",
    group: "osc 3",
    min: 0.25,
    max: 60,
    step: 0.05,
    scale: "log",
    format: (v) => (v < 10 ? `${v.toFixed(2)}s` : `${Math.round(v)}s`),
    hint: "Seconds for one cycle of oscillator 3.",
    inert: (settings: Settings) => !usesOsc(settings, "osc3"),
  },
  {
    kind: "slider",
    key: "osc3Spread",
    label: "spread",
    group: "osc 3",
    min: 0,
    max: 0.9,
    step: 0.05,
    format: (v) => (v === 0 ? "none" : `±${Math.round(v * 100)}%`),
    hint: "A control using this oscillator per root or per line runs a copy of it for each, every copy starting at its own point in the cycle. Spread lets each copy's period stray from this one by up to this much as well, so the copies drift apart instead of keeping time. Nothing while every control using it runs it once for the scene.",
    inert: (settings: Settings) => !copiesOf(settings, "osc3"),
  },
  /* @__PURE__ */ timescaleControl(),
]

export const DEFAULT_SETTINGS: Settings = {
  segments: 8,
  symmetry: "mirror",
  confine: "wedge",
  stops: "any",
  roots: 1,
  from: "centre",
  spread: 0,
  lean: 0,
  flip: 0,
  cycle: "each",
  angle: "45",
  step: 6,
  split: 0.35,
  turn: 0.3,
  keep: 0.5,
  life: 24,
  curl: 0,
  round: 0,
  speed: 8,
  hold: 8,
  spin: 0,
  width: 1,
  widest: 1,
  taper: 0,
  hue: 200,
  tint: 0,
  hues: 120,
  colourBy: "depth",
  ground: 0,
  groundPace: 1,
  groundTone: 0.5,
  groundBlack: 0,
  groundForm: "grown",
  groundCount: 8,
  groundSwing: 0,
  groundSwingPeriod: 6,
  groundSwingChance: 1,
  groundGate: 0,
  oldMirrors: 0,
  mirrorGap: 2,
  mirrorWear: 0,
  lineSwing: 0,
  lineSwingPeriod: 6,
  lineSwingChance: 1,
  lineGate: 0,
  moving: 0,
  slide: 0.15,
  slideWay: "both",
  sweep: 20,
  motionPeriod: 8,
  movingTone: 1,
  osc1Shape: "sine",
  osc1Period: 8,
  osc1Spread: 0.5,
  osc2Shape: "triangle",
  osc2Period: 3,
  osc2Spread: 0.3,
  osc3Shape: "random",
  osc3Period: 5,
  osc3Spread: 0.5,
  speedBy: "slider",
  speedTo: 20,
  speedWhen: "birth",
  widthBy: "slider",
  widthWhen: "birth",
  hueBy: "slider",
  hueWhen: "birth",
  groundSwingBy: "slider",
  lineSwingBy: "slider",
  mirrorWearBy: "slider",
  motionBy: "slider",
  speedPer: "root",
  widthPer: "root",
  huePer: "root",
  groundSwingPer: "root",
  lineSwingPer: "root",
  mirrorWearPer: "root",
  motionPer: "root",
  seed: 1,
  timescale: 1,
}

/** Written out rather than derived from `CONTROLS`; see `src/experiments/AGENTS.md` under Presets. */
export const TRACKS: Partial<Record<NumericKey, Track>> = {
  segments: { min: 2, max: 32, step: 1 },
  roots: { min: 1, max: 48, step: 1, scale: "log" },
  lean: { min: -80, max: 80, step: 1 },
  flip: { min: 0, max: 1, step: 0.05 },
  spread: { min: 0, max: 1, step: 0.02 },
  step: { min: 1, max: 40, step: 0.5, scale: "log" },
  split: { min: 0, max: 1, step: 0.05 },
  keep: { min: 0, max: 1, step: 0.05 },
  turn: { min: 0, max: 1, step: 0.05 },
  life: { min: 1, max: 80, step: 1, scale: "log" },
  curl: { min: 0, max: 180, step: 1 },
  round: { min: 0, max: 2, step: 0.05 },
  speed: { min: 0.5, max: 50, step: 0.1, scale: "log" },
  hold: { min: HOLD_MIN, max: HOLD_FOREVER, step: 0.05, scale: "log" },
  spin: { min: -30, max: 30, step: 0.5 },
  width: WIDTH_TRACK,
  widest: WIDTH_TRACK,
  taper: { min: 0, max: 0.5, step: 0.01 },
  hue: { min: 0, max: 360, step: 1 },
  tint: { min: 0, max: 1, step: 0.05 },
  hues: { min: 0, max: 360, step: 1 },
  ground: { min: 0, max: 240, step: 1 },
  groundPace: { min: 0.1, max: 4, step: 0.05, scale: "log" },
  groundTone: { min: 0, max: 1, step: 0.05 },
  groundBlack: { min: 0, max: 1, step: 0.05 },
  groundCount: { min: 1, max: 48, step: 1 },
  groundSwing: { min: 0, max: 1, step: 0.05 },
  groundSwingPeriod: { min: 0.5, max: 60, step: 0.5, scale: "log" },
  groundSwingChance: { min: 0, max: 1, step: 0.05 },
  groundGate: { min: 0, max: 120, step: 0.5 },
  oldMirrors: { min: 0, max: 1, step: 0.05 },
  mirrorGap: { min: 0, max: 6, step: 0.25 },
  mirrorWear: { min: 0, max: 60, step: 0.5 },
  lineSwing: { min: 0, max: 1, step: 0.05 },
  lineSwingPeriod: { min: 0.5, max: 60, step: 0.5, scale: "log" },
  lineSwingChance: { min: 0, max: 1, step: 0.05 },
  lineGate: { min: 0, max: 120, step: 0.5 },
  moving: { min: 0, max: 48, step: 1 },
  slide: { min: 0, max: 1, step: 0.05 },
  sweep: { min: 0, max: 180, step: 1 },
  motionPeriod: { min: 0.5, max: 60, step: 0.5, scale: "log" },
  movingTone: { min: 0, max: 1, step: 0.05 },
  osc1Period: { min: 0.25, max: 60, step: 0.05, scale: "log" },
  osc1Spread: { min: 0, max: 0.9, step: 0.05 },
  osc2Period: { min: 0.25, max: 60, step: 0.05, scale: "log" },
  osc2Spread: { min: 0, max: 0.9, step: 0.05 },
  osc3Period: { min: 0.25, max: 60, step: 0.05, scale: "log" },
  osc3Spread: { min: 0, max: 0.9, step: 0.05 },
  speedTo: { min: 0.5, max: 50, step: 0.1, scale: "log" },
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
    symmetry: oneOf(SYMMETRIES, merged.symmetry, base.symmetry),
    confine: oneOf(CONFINES, merged.confine, base.confine),
    stops: oneOf(STOPS, merged.stops, base.stops),
    angle: oneOf(ANGLES, String(merged.angle) as Angle, base.angle),
    colourBy: oneOf(COLOUR_BYS, merged.colourBy, base.colourBy),
    cycle: oneOf(CYCLES, merged.cycle, base.cycle),
    from: oneOf(FROMS, merged.from, base.from),
    groundForm: oneOf(GROUND_FORMS, merged.groundForm, base.groundForm),
    slideWay: oneOf(SLIDE_WAYS, merged.slideWay, base.slideWay),
    osc1Shape: oneOf(OSC_SHAPES, merged.osc1Shape, base.osc1Shape),
    osc2Shape: oneOf(OSC_SHAPES, merged.osc2Shape, base.osc2Shape),
    osc3Shape: oneOf(OSC_SHAPES, merged.osc3Shape, base.osc3Shape),
    speedBy: oneOf(SOURCES, merged.speedBy, base.speedBy),
    speedWhen: oneOf(WHENS, merged.speedWhen, base.speedWhen),
    widthBy: oneOf(SOURCES, merged.widthBy, base.widthBy),
    widthWhen: oneOf(WHENS, merged.widthWhen, base.widthWhen),
    hueBy: oneOf(SOURCES, merged.hueBy, base.hueBy),
    hueWhen: oneOf(WHENS, merged.hueWhen, base.hueWhen),
    groundSwingBy: oneOf(SOURCES, merged.groundSwingBy, base.groundSwingBy),
    lineSwingBy: oneOf(SOURCES, merged.lineSwingBy, base.lineSwingBy),
    mirrorWearBy: oneOf(SOURCES, merged.mirrorWearBy, base.mirrorWearBy),
    motionBy: oneOf(SOURCES, merged.motionBy, base.motionBy),
  }
  for (const route of ROUTES) {
    const key = perOf(route)
    // An address from before "per" moved to the controls carries it on the
    // oscillator instead: a route on that oscillator takes it from there.
    const source = settings[route]
    const old = source === "slider" ? undefined : (patch as Record<string, unknown>)[`${source}Voice`]
    const wanted = key in patch ? merged[key] : (old ?? merged[key])
    const voice = oneOf(OSC_VOICES, wanted as OscVoice, base[key])
    // A family grows and moves as one, so growth and motion have no copy per line.
    settings[key] = (route === "speedBy" || route === "motionBy") && voice === "line" ? "root" : voice
  }
  for (const n of [1, 2, 3]) delete (settings as Record<string, unknown>)[`osc${n}Voice`]

  for (const [key, bound] of Object.entries(BOUNDS) as [NumericKey, { min: number; max: number }][]) {
    const value = Number(settings[key])
    settings[key] = Number.isFinite(value) ? clamp(value, bound.min, bound.max) : base[key]
    settings[key] = snap(key, settings[key])
  }
  // A reversed width band would draw every line at the thin end; push the top up.
  // `reconcile` handles it when a handle is being dragged.
  if (settings.widest < settings.width) settings.widest = settings.width
  return settings
}

/**
 * Keeps the width band in order, moving whichever end is not being dragged.
 *
 * `normalizeSettings` can only push the top up, which fights someone dragging
 * the top down. Here the changed key is known, so the other end gives way.
 */
export function reconcile(next: Settings, changed: keyof Settings): Settings {
  if (changed === "width" && next.width > next.widest) return { ...next, widest: next.width }
  if (changed === "widest" && next.widest < next.width) return { ...next, width: next.widest }
  return next
}

/**
 * Settings that decide what grows, so a change starts the drawing again.
 * Everything else — speed, spin, width, hold — is read as it goes.
 */
const GROWTH_KEYS = [
  "segments",
  "symmetry",
  "confine",
  "stops",
  "roots",
  "from",
  "spread",
  "lean",
  "flip",
  "cycle",
  "angle",
  "step",
  "split",
  "turn",
  "keep",
  "life",
  "curl",
  "round",
  "seed",
] as const satisfies readonly (keyof Settings)[]

export function needsRegrow(before: Settings, after: Settings): boolean {
  return GROWTH_KEYS.some((key) => before[key] !== after[key])
}

/** Append-only. Read `@/experiments/address` before touching this. */
export const REGISTRY: readonly Slot[] = [
  { key: "segments", kind: "num", grid: 1, origin: 2, bits: 5 },
  { key: "symmetry", kind: "enum", options: ["mirror", "turn"] },
  { key: "confine", kind: "enum", options: ["wedge", "free"] },
  { key: "stops", kind: "enum", options: ["any", "own", "none"] },
  // Retired 2026-11-17: 4 bits held 1–16, and constant change wants up to 48.
  { key: "roots", kind: "num", grid: 1, origin: 1, bits: 4, retired: true },
  { key: "spread", kind: "num", grid: 0.02, origin: 0, bits: 6 },
  { key: "angle", kind: "enum", options: ["15", "30", "45", "60", "90"] },
  { key: "step", kind: "num", grid: 0.5, origin: 1, bits: 7 },
  { key: "split", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "keep", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "turn", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "life", kind: "num", grid: 1, origin: 1, bits: 7 },
  { key: "speed", kind: "num", grid: 0.1, origin: 0.5, bits: 9 },
  // Retired 2026-11-18: whole seconds from 0 left the useful holds, under a few
  // seconds, a handful of stops at the far left of the track.
  { key: "hold", kind: "num", grid: 1, origin: 0, bits: 7, retired: true },
  { key: "spin", kind: "num", grid: 0.5, origin: -30, bits: 7 },
  { key: "width", kind: "num", grid: 0.05, origin: 0.25, bits: 8 },
  { key: "hue", kind: "num", grid: 1, origin: 0, bits: 9 },
  { key: "seed", kind: "num", grid: 1, origin: 0, bits: 20 },
  TIMESCALE_SLOT,
  { key: "taper", kind: "num", grid: 0.01, origin: 0, bits: 6 },
  { key: "tint", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "hues", kind: "num", grid: 1, origin: 0, bits: 9 },
  { key: "colourBy", kind: "enum", options: ["depth", "family", "age", "copy"] },
  { key: "roots", kind: "num", grid: 1, origin: 1, bits: 6 },
  { key: "from", kind: "enum", options: ["centre", "sides"] },
  { key: "lean", kind: "num", grid: 1, origin: -80, bits: 8 },
  { key: "cycle", kind: "enum", options: ["each", "together"] },
  { key: "widest", kind: "num", grid: 0.05, origin: 0.25, bits: 8 },
  { key: "hold", kind: "num", grid: 0.05, origin: HOLD_MIN, bits: 12 },
  { key: "flip", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "curl", kind: "num", grid: 1, origin: 0, bits: 8 },
  { key: "round", kind: "num", grid: 0.05, origin: 0, bits: 6 },
  { key: "ground", kind: "num", grid: 1, origin: 0, bits: 8 },
  { key: "groundPace", kind: "num", grid: 0.05, origin: 0.1, bits: 7 },
  { key: "groundTone", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "groundBlack", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "groundForm", kind: "enum", options: ["grown", "straight"] },
  { key: "groundCount", kind: "num", grid: 1, origin: 1, bits: 6 },
  { key: "groundSwing", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "groundSwingPeriod", kind: "num", grid: 0.5, origin: 0.5, bits: 7 },
  { key: "groundSwingChance", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "groundGate", kind: "num", grid: 0.5, origin: 0, bits: 8 },
  { key: "lineSwing", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "lineSwingPeriod", kind: "num", grid: 0.5, origin: 0.5, bits: 7 },
  { key: "lineSwingChance", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "lineGate", kind: "num", grid: 0.5, origin: 0, bits: 8 },
  { key: "moving", kind: "num", grid: 1, origin: 0, bits: 6 },
  { key: "slide", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "sweep", kind: "num", grid: 1, origin: 0, bits: 8 },
  { key: "motionPeriod", kind: "num", grid: 0.5, origin: 0.5, bits: 7 },
  { key: "slideWay", kind: "enum", options: ["both", "out", "in"] },
  { key: "movingTone", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "oldMirrors", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "mirrorGap", kind: "num", grid: 0.25, origin: 0, bits: 5 },
  { key: "mirrorWear", kind: "num", grid: 0.5, origin: 0, bits: 7 },
  { key: "osc1Shape", kind: "enum", options: ["sine", "triangle", "saw", "square", "random"] },
  { key: "osc1Period", kind: "num", grid: 0.05, origin: 0.25, bits: 11 },
  { key: "osc1Spread", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "osc1Voice", kind: "enum", options: ["scene", "root", "line"], retired: true },
  { key: "osc2Shape", kind: "enum", options: ["sine", "triangle", "saw", "square", "random"] },
  { key: "osc2Period", kind: "num", grid: 0.05, origin: 0.25, bits: 11 },
  { key: "osc2Spread", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "osc2Voice", kind: "enum", options: ["scene", "root", "line"], retired: true },
  { key: "osc3Shape", kind: "enum", options: ["sine", "triangle", "saw", "square", "random"] },
  { key: "osc3Period", kind: "num", grid: 0.05, origin: 0.25, bits: 11 },
  { key: "osc3Spread", kind: "num", grid: 0.05, origin: 0, bits: 5 },
  { key: "osc3Voice", kind: "enum", options: ["scene", "root", "line"], retired: true },
  { key: "speedBy", kind: "enum", options: ["slider", "osc1", "osc2", "osc3"] },
  { key: "speedTo", kind: "num", grid: 0.1, origin: 0.5, bits: 9 },
  { key: "speedWhen", kind: "enum", options: ["live", "birth"] },
  { key: "widthBy", kind: "enum", options: ["slider", "osc1", "osc2", "osc3"] },
  { key: "widthWhen", kind: "enum", options: ["live", "birth"] },
  { key: "hueBy", kind: "enum", options: ["slider", "osc1", "osc2", "osc3"] },
  { key: "hueWhen", kind: "enum", options: ["live", "birth"] },
  { key: "groundSwingBy", kind: "enum", options: ["slider", "osc1", "osc2", "osc3"] },
  { key: "lineSwingBy", kind: "enum", options: ["slider", "osc1", "osc2", "osc3"] },
  { key: "mirrorWearBy", kind: "enum", options: ["slider", "osc1", "osc2", "osc3"] },
  { key: "motionBy", kind: "enum", options: ["slider", "osc1", "osc2", "osc3"] },
  { key: "speedPer", kind: "enum", options: ["scene", "root", "line"] },
  { key: "widthPer", kind: "enum", options: ["scene", "root", "line"] },
  { key: "huePer", kind: "enum", options: ["scene", "root", "line"] },
  { key: "groundSwingPer", kind: "enum", options: ["scene", "root", "line"] },
  { key: "lineSwingPer", kind: "enum", options: ["scene", "root", "line"] },
  { key: "mirrorWearPer", kind: "enum", options: ["scene", "root", "line"] },
  { key: "motionPer", kind: "enum", options: ["scene", "root", "line"] },
]

export const { settingsToQuery, urlForSettings, settingsFromQuery, namesASetting } = packedAddress<Settings>({
  registry: REGISTRY,
  normalize: normalizeSettings,
})

export const reroll = reroller(normalizeSettings, SEED_BOUNDS)

export const CHROME: Chrome<Settings> = {
  slug: "kaleidoscope",
  title: "Kaleidoscope",
  canvas: "field",
  boxes: true,
  groups: GROUP_ORDER,
  theme: (settings) => ({ style: { "--hue": String(settings.hue) } }),
  actions: [
    {
      label: "reroll",
      hint: "A new drawing at the same settings. The seed travels in the address bar.",
      shortcut: "r",
      verb: "reroll",
    },
  ],
  hatches: { debug: "flag" },
  banner: [
    ["experiment.get()", "current settings"],
    ["experiment.set({ segments: 12 })", "change one or more"],
    ["experiment.preset(1)", "load a preset by number or name"],
    ["experiment.presets()", "what the presets are called"],
    ["experiment.controls()", "every control, with its bounds and blurb"],
    ["experiment.reroll()", "a new drawing (or press r)"],
    ["experiment.settle(20)", "grow twenty seconds at once"],
    ["experiment.clear()", "start the drawing again"],
    ["experiment.debug(true)", "draw the grown segment's edges and its live tips"],
    ["experiment.panel(true)", "open the settings panel"],
    ["experiment.pause()", "hold the drawing where it is"],
    ["experiment.fullscreen()", "toggle fullscreen (or press f)"],
    ["experiment.stats()", "lines, tips, what ended them, fps"],
    ["experiment.url()", "a link that restores this exact scene"],
  ],
}
