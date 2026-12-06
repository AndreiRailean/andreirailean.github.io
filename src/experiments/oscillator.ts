/**
 * Oscillators: a few per piece, each a shape over a period, which a control
 * can follow in place of its slider — #363.
 *
 * Built inside kaleidoscope and driven there first, then lifted here unchanged
 * so another piece can have one without rediscovering it. **Section level,
 * not `kit/`**: everything here is a number in and a number out, and the art
 * reads it every frame, so a piece takes it without taking the chrome. The
 * panel half — the bank's controls and a route's — is `kit/oscillators.ts`.
 *
 * Each oscillator runs per **voice**: whatever a piece's elements are (a
 * family, a line, a bubble), or the whole scene as one. A voice draws its own
 * phase, and its own period within `spread` of the oscillator's, from its key,
 * so voices drift apart rather than tick together. The scene voice is key 0,
 * so it has one phase: a clock. Which voices a piece offers, and how it keys
 * them, is the piece's: only it knows what an element is.
 *
 * A value is a function of the voice and a time, never of state, so the same
 * time gives the same value however often it is asked — a poster, a settle
 * and the live view agree.
 */
import type { Slot } from "@/experiments/address"
import { hashSeed, makeRng } from "@/experiments/random"

export type OscShape = "sine" | "triangle" | "saw" | "square" | "random"

export const OSC_SHAPES: OscShape[] = ["sine", "triangle", "saw", "square", "random"]

/**
 * One oscillator as a voice reads it. `voice` is the piece's own word for how
 * many copies run (`"scene"` is one for everything); this module never reads
 * it, and a key of 0 is what makes a copy the scene's.
 */
export type Osc<V extends string = string> = {
  shape: OscShape
  /** Seconds for one cycle. */
  period: number
  /** How far a voice's period may stray from `period`, as a share of it, either way. */
  spread: number
  voice: V
}

/** An oscillator's name in a piece's bank, and the prefix of its settings: `osc1Shape`, `osc1Period`, `osc1Spread`. */
export type OscName = `osc${number}`

/** What a control follows: its own slider, or one of the bank's oscillators. */
export type Source = "slider" | OscName

/** The sources a bank of `count` oscillators offers: the slider, then `osc1` to `osc<count>`. */
export const sourcesOf = (count: number): Source[] => [
  "slider",
  ...Array.from({ length: count }, (_, i): OscName => `osc${i + 1}`),
]

/** When a voice reads its oscillator: all through its life, or once as it is born. */
export type When = "live" | "birth"

export const WHENS: When[] = ["live", "birth"]

/** An oscillator's period track: a quarter second to a minute, on a log track. */
export const OSC_PERIOD_TRACK = { min: 0.25, max: 60, step: 0.05, scale: "log" } as const

/** An oscillator's spread track: none to ±90%, short of a copy that stops. */
export const OSC_SPREAD_TRACK = { min: 0, max: 0.9, step: 0.05 } as const

/**
 * Oscillator `n`'s three address slots, in the order the bank writes them:
 * shape, period, spread. A registry is append-only, so a piece places these
 * once and never moves them.
 */
export function oscSlots(n: number): Slot[] {
  return [
    { key: `osc${n}Shape`, kind: "enum", options: [...OSC_SHAPES] },
    { key: `osc${n}Period`, kind: "num", grid: 0.05, origin: OSC_PERIOD_TRACK.min, bits: 11 },
    { key: `osc${n}Spread`, kind: "num", grid: 0.05, origin: 0, bits: 5 },
  ]
}

/** A route's source slot: which of a bank of `count` it follows, or its slider. */
export const sourceSlot = (key: string, count: number): Slot => ({ key, kind: "enum", options: sourcesOf(count) })

/** A route's `When` slot. */
export const whenSlot = (key: string): Slot => ({ key, kind: "enum", options: [...WHENS] })

/** The settings a bank of oscillators keeps, for the oscillators it holds. */
type Bank = Record<string, unknown>

/**
 * The oscillator `source` names in a piece's settings, run per `voice`; null
 * when the source is the slider. How many copies run is the control's to say,
 * not the oscillator's — one oscillator can run per line for one control and
 * once for the scene for another — so the voice is handed in.
 */
export function bankOsc<V extends string>(settings: Bank, source: Source, voice: V): Osc<V> | null {
  if (source === "slider") return null
  return {
    shape: settings[`${source}Shape`] as OscShape,
    period: settings[`${source}Period`] as number,
    spread: settings[`${source}Spread`] as number,
    voice,
  }
}

const SALT = 0x05c1

/** A voice's draws: where in the cycle it starts, and how its period strays. */
function voiceOf(key: number) {
  const rng = makeRng(hashSeed(key, SALT))
  return { phase: rng(), stray: 2 * rng() - 1 }
}

/** A smooth random value per whole cycle, eased between one and the next. */
function wander(key: number, x: number) {
  const i = Math.floor(x)
  const at = (n: number) => makeRng(hashSeed(key, SALT, n))()
  const f = x - i
  const ease = f * f * (3 - 2 * f)
  return at(i) + (at(i + 1) - at(i)) * ease
}

/** The oscillator's value for the voice `key` at time `t` seconds: 0 to 1. */
export function oscValue(osc: Osc, key: number, t: number): number {
  const { phase, stray } = voiceOf(key)
  // The scene's one copy runs at the period set: spread is how copies stray
  // from one another, and with one copy there is nothing to stray from.
  const period = key === 0 ? osc.period : Math.max(0.05, osc.period * (1 + Math.min(0.95, osc.spread) * stray))
  return waveAt(osc.shape, t / period + phase, key)
}

/** The shortest period any voice of `osc` runs at, in seconds. */
export function shortestPeriod(osc: Osc) {
  return Math.max(0.05, osc.period * (1 - Math.min(0.95, osc.spread)))
}

/** A shape's value `x` cycles in, 0 to 1; `key` picks the random shape's values. */
export function waveAt(shape: OscShape, x: number, key = 0): number {
  const f = x - Math.floor(x)
  switch (shape) {
    case "sine":
      return 0.5 - 0.5 * Math.cos(2 * Math.PI * f)
    case "triangle":
      return f < 0.5 ? 2 * f : 2 - 2 * f
    case "saw":
      return f
    case "square":
      return f < 0.5 ? 0 : 1
    case "random":
      return wander(key, x)
  }
}

/**
 * Where a value falls between two ends: `log` for a control whose track is
 * logarithmic, so an oscillation spends as long in each doubling.
 */
export function between(from: number, to: number, value: number, log = false) {
  return log && from > 0 && to > 0 ? from * (to / from) ** value : from + (to - from) * value
}
