/**
 * The oscillator controls, which the kit provides to any piece with a bank —
 * #363.
 *
 * Andrei, 2026-11-23: "synthesiser oscillators that can be used on multiple
 * controls, so an experiment could have a few oscillators with different
 * shapes and params and those can be linked to one or more controls … with
 * oscillator as a base element that doesn't need rediscovery."
 *
 * Two parts, both declared in a piece's `CONTROLS` like any other control:
 *
 * - **The bank**: per oscillator a shape (drawn as its icon), a period and a
 *   spread, in a group of its own, `osc <n>`, so under `boxes` each one is a
 *   box. Its settings are `osc<n>Shape`, `osc<n>Period` and `osc<n>Spread`.
 * - **A route**: a control that can follow an oscillator in place of its own
 *   slider. It is `<name>By` (the source, a dropdown), `<name>Per` (how many
 *   copies run: the piece's own voices) and, where it reads at a moment,
 *   `<name>When` (live, or at birth). The piece places each beside the slider
 *   it stands in for, so a route reads where its control is.
 *
 * What a route does to the scene, which voices a piece offers and how it keys
 * them, stays with the piece: only it knows what an element is and when it was
 * born. The values are `oscillator.ts`, at the section level, because the art
 * reads them every frame and must not take the chrome to do it.
 *
 * **Call every factory as `/* @__PURE__ *\/ f(...)`**, one element at a time
 * rather than spread: `CONTROLS` calls them at module scope, and a call the
 * bundler cannot prove pure, or a spread, pins every hint in the panel into
 * every showcase runner — the reason is at `timescaleControl` in `speed.ts`,
 * and `tests/unit/runner-bundle.test.ts` fails a piece that forgets.
 */

import type { ChoiceControl, SliderControl } from "@/experiments/kit/controls"
import {
  OSC_PERIOD_TRACK,
  OSC_SHAPES,
  OSC_SPREAD_TRACK,
  sourcesOf,
  waveAt,
  type OscShape,
  type Source,
} from "@/experiments/oscillator"

/** Oscillator `n`'s group, and so its box. A piece lists these in its `GROUP_ORDER`. */
export const oscGroup = <N extends number>(n: N) => `osc ${n}` as const

/** An oscillator shape drawn as a cycle and a half of itself, for its button. */
export function shapeIcon(shape: OscShape): Node {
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

type Inert<S> = { inert?: (settings: S) => boolean }

/** Oscillator `n`'s shape, as a row of its icons. */
export function oscShapeControl<S, N extends number>(n: N, options: Inert<S> = {}) {
  return {
    kind: "choice",
    key: `osc${n}Shape`,
    label: "shape",
    group: oscGroup(n),
    options: OSC_SHAPES.map((value) => ({ value, label: value, icon: () => shapeIcon(value) })),
    hint: `Oscillator ${n}'s shape. Sine and triangle swing smoothly there and back; saw climbs and drops; square jumps between the two ends; random wanders smoothly to a new value each period.`,
    ...options,
  } as ChoiceControl<`osc${N}Shape`> & { group: `osc ${N}` }
}

/** Oscillator `n`'s period. */
export function oscPeriodControl<S, N extends number>(n: N, options: Inert<S> = {}) {
  return {
    kind: "slider",
    key: `osc${n}Period`,
    label: "period",
    group: oscGroup(n),
    ...OSC_PERIOD_TRACK,
    format: (v: number) => (v < 10 ? `${v.toFixed(2)}s` : `${Math.round(v)}s`),
    hint: `Seconds for one cycle of oscillator ${n}.`,
    ...options,
  } as SliderControl<`osc${N}Period`> & { group: `osc ${N}` }
}

/**
 * Oscillator `n`'s spread. `copies` names the piece's voices that run more
 * than one copy, as the hint says them: "per root or per line".
 */
export function oscSpreadControl<S, N extends number>(n: N, options: Inert<S> & { copies: string }) {
  const { copies, ...rest } = options
  return {
    kind: "slider",
    key: `osc${n}Spread`,
    label: "spread",
    group: oscGroup(n),
    ...OSC_SPREAD_TRACK,
    format: (v: number) => (v === 0 ? "none" : `±${Math.round(v * 100)}%`),
    hint: `A control using this oscillator ${copies} runs a copy of it for each, every copy starting at its own point in the cycle. Spread lets each copy's period stray from this one by up to this much as well, so the copies drift apart instead of keeping time. Nothing while every control using it runs it once for the scene.`,
    ...rest,
  } as SliderControl<`osc${N}Spread`> & { group: `osc ${N}` }
}

/** A source dropdown's options, the first naming what the control follows without an oscillator. */
export const sourceOptions = (own: string, count: number) =>
  sourcesOf(count).map((value) => ({ value, label: value === "slider" ? own : `osc ${value.slice(3)}` }))

/**
 * A route's source, `<name>By`: its slider, named `own` ("slider", "chance",
 * "own period"), or one of a bank of `count`.
 */
export function sourceControl<K extends string, G extends string, S>(options: {
  key: K
  label: string
  group: G
  own: string
  count: number
  hint: string
  inert?: (settings: S) => boolean
}) {
  const { key, label, group, own, count, hint, inert } = options
  return {
    kind: "choice",
    key,
    label,
    group,
    select: true,
    options: sourceOptions(own, count),
    hint,
    ...(inert ? { inert } : {}),
  } as unknown as ChoiceControl<K> & { group: G }
}

/**
 * The routes of a piece, over its own settings: which of them follow which
 * oscillator. `off` says when a route's own layer is off, so whatever it
 * follows moves nothing and its oscillator need not be live in the panel.
 * Routes are named by their source key, `<name>By`; their copies by
 * `<name>Per`, where `scene` is the one copy.
 */
export function oscRoutes<S extends object, R extends string & keyof S>(
  routes: readonly R[],
  off: (settings: S, route: R) => boolean,
) {
  const perOf = (route: R) => route.replace(/By$/, "Per") as keyof S
  const follows = (settings: S, route: R, osc: Source) => settings[route] === osc && !off(settings, route)
  return {
    perOf,
    follows,
    /** Whether anything in the scene follows oscillator `osc`: its controls are greyed otherwise. */
    usesOsc: (settings: S, osc: Source) => routes.some((route) => follows(settings, route, osc)),
    /** Whether anything runs more than one copy of oscillator `osc`, so its spread does something. */
    copiesOf: (settings: S, osc: Source) =>
      routes.some((route) => follows(settings, route, osc) && settings[perOf(route)] !== "scene"),
  }
}
