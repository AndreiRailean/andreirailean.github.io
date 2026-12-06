/**
 * Oscillators: a few per piece, each a shape over a period, which a control
 * can follow in place of its slider. Pure, and importing nothing of the piece,
 * so it can be lifted into the section once it has been driven (#363).
 *
 * Each oscillator runs per **voice**: the whole scene as one, each root's
 * family, or each line. A voice draws its own phase, and its own period
 * within `spread` of the oscillator's, from its key, so voices drift apart
 * rather than tick together. The scene voice has one key and so one phase:
 * a clock.
 *
 * A value is a function of the voice and a time, never of state, so the same
 * time gives the same value however often it is asked.
 */
import { hashSeed, makeRng } from "@/experiments/random"

export type OscShape = "sine" | "triangle" | "saw" | "square" | "random"
export type OscVoice = "scene" | "root" | "line"

export const OSC_SHAPES: OscShape[] = ["sine", "triangle", "saw", "square", "random"]
export const OSC_VOICES: OscVoice[] = ["scene", "root", "line"]

export type Osc = {
  shape: OscShape
  /** Seconds for one cycle. */
  period: number
  /** How far a voice's period may stray from `period`, as a share of it, either way. */
  spread: number
  voice: OscVoice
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
