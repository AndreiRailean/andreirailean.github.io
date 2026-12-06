import { describe, expect, it } from "vitest"
import {
  oscGroup,
  oscPeriodControl,
  oscRoutes,
  oscShapeControl,
  oscSpreadControl,
  sourceControl,
} from "@/experiments/kit/oscillators"
import {
  bankOsc,
  between,
  OSC_PERIOD_TRACK,
  OSC_SHAPES,
  OSC_SPREAD_TRACK,
  oscSlots,
  oscValue,
  sourceSlot,
  sourcesOf,
  type Osc,
} from "@/experiments/oscillator"

/**
 * The oscillator a piece's controls can follow — #363. Built and driven in
 * kaleidoscope, whose own tests keep what only it can say: how a line keys
 * its copy, and which of its layers turn a route off.
 */

const osc = (patch: Partial<Osc> = {}): Osc => ({ shape: "sine", period: 4, spread: 0, voice: "root", ...patch })
const times = Array.from({ length: 400 }, (_, i) => i * 0.037)

describe("an oscillator", () => {
  it("stays between 0 and 1 in every shape", () => {
    for (const shape of OSC_SHAPES)
      for (const t of times) {
        const v = oscValue(osc({ shape, spread: 0.9 }), 12345, t)
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
  })

  it("repeats every period when its voices keep the period", () => {
    for (const shape of OSC_SHAPES.filter((s) => s !== "random"))
      for (const t of times) expect(oscValue(osc({ shape }), 77, t + 4)).toBeCloseTo(oscValue(osc({ shape }), 77, t), 9)
  })

  it("gives each voice a phase of its own", () => {
    const values = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((key) => oscValue(osc(), key, 1).toFixed(3)))
    expect(values.size).toBeGreaterThan(6)
  })

  it("strays each voice's period by up to its spread", () => {
    // A voice whose period strayed no longer repeats at the oscillator's period.
    const strays = [1, 2, 3, 4, 5].filter(
      (key) => Math.abs(oscValue(osc({ spread: 0.5 }), key, 4.5) - oscValue(osc({ spread: 0.5 }), key, 0.5)) > 1e-6,
    )
    expect(strays.length).toBeGreaterThan(3)
  })

  it("is only ever its two ends as a square", () => {
    for (const t of times) expect([0, 1]).toContain(oscValue(osc({ shape: "square" }), 9, t))
  })
})

describe("between", () => {
  it("spends as long in each doubling on a log track", () => {
    expect(between(1, 4, 0.5, true)).toBeCloseTo(2, 9)
    expect(between(1, 4, 0.5)).toBeCloseTo(2.5, 9)
  })
})

describe("the scene's one copy", () => {
  it("runs at the period set, whatever the spread, which only strays copies from one another", () => {
    const osc: Osc = { shape: "saw", period: 8, spread: 0.5, voice: "scene" }
    for (const t of [0.3, 2.1, 5.7]) expect(oscValue(osc, 0, t + 8)).toBeCloseTo(oscValue(osc, 0, t), 9)
  })
})

describe("a bank of oscillators", () => {
  it("offers the slider and then each oscillator by name", () => {
    expect(sourcesOf(3)).toEqual(["slider", "osc1", "osc2", "osc3"])
    expect(sourcesOf(1)).toEqual(["slider", "osc1"])
  })

  it("hands a route the oscillator it names, run per the route's own voice", () => {
    const settings = {
      osc2Shape: "saw",
      osc2Period: 3,
      osc2Spread: 0.4,
      osc1Shape: "sine",
      osc1Period: 9,
      osc1Spread: 0,
    }
    expect(bankOsc(settings, "osc2", "line")).toEqual({ shape: "saw", period: 3, spread: 0.4, voice: "line" })
    expect(bankOsc(settings, "slider", "line")).toBeNull()
  })

  it("files each oscillator's controls in a group of its own, so each is a box", () => {
    for (const n of [1, 2, 3])
      expect([oscShapeControl(n).group, oscPeriodControl(n).group, oscSpreadControl(n, { copies: "" }).group]).toEqual(
        Array(3).fill(oscGroup(n)),
      )
    expect(new Set([1, 2, 3].map(oscGroup)).size).toBe(3)
  })

  it("writes to the address exactly the settings its controls set", () => {
    const controls = [oscShapeControl(2), oscPeriodControl(2), oscSpreadControl(2, { copies: "" })]
    expect(oscSlots(2).map((slot) => slot.key)).toEqual(controls.map((control) => control.key))
  })

  it("carries every value its sliders can land on through the address", () => {
    const slots = oscSlots(1)
    for (const [slot, track] of [
      [slots[1]!, OSC_PERIOD_TRACK],
      [slots[2]!, OSC_SPREAD_TRACK],
    ] as const) {
      if (slot.kind !== "num") throw new Error(`${slot.key} is not a number`)
      expect([slot.key, slot.origin]).toEqual([slot.key, track.min])
      expect([slot.key, slot.grid]).toEqual([slot.key, track.step])
      expect(slot.origin + (2 ** slot.bits - 1) * slot.grid, slot.key).toBeGreaterThanOrEqual(track.max)
    }
    const shape = slots[0]!
    expect(shape.kind === "enum" && shape.options).toEqual(OSC_SHAPES)
  })
})

describe("a route", () => {
  it("offers the control's own source first, under the piece's word for it, then each oscillator", () => {
    const control = sourceControl({
      key: "hueBy",
      label: "hue by",
      group: "look",
      own: "colour by",
      count: 3,
      hint: "",
    })
    expect(control.options.map(({ value, label }) => [value, label])).toEqual([
      ["slider", "colour by"],
      ["osc1", "osc 1"],
      ["osc2", "osc 2"],
      ["osc3", "osc 3"],
    ])
    expect(sourceSlot("hueBy", 3)).toEqual({ key: "hueBy", kind: "enum", options: control.options.map((o) => o.value) })
  })

  type Toy = { tint: number; hueBy: string; huePer: string; widthBy: string; widthPer: string }
  const routes = oscRoutes<Toy, "hueBy" | "widthBy">(
    ["hueBy", "widthBy"],
    (s, route) => route === "hueBy" && s.tint === 0,
  )
  const toy = (patch: Partial<Toy>): Toy => ({
    tint: 1,
    hueBy: "slider",
    huePer: "root",
    widthBy: "slider",
    widthPer: "root",
    ...patch,
  })

  it("uses an oscillator only while a route follows it on a layer that is on", () => {
    expect(routes.usesOsc(toy({ hueBy: "osc1" }), "osc1")).toBe(true)
    expect(routes.usesOsc(toy({ hueBy: "osc1", tint: 0 }), "osc1")).toBe(false)
    expect(routes.usesOsc(toy({ hueBy: "osc1" }), "osc2")).toBe(false)
  })

  it("runs copies of an oscillator only where a route follows it other than once for the scene", () => {
    expect(routes.copiesOf(toy({ widthBy: "osc3", widthPer: "root" }), "osc3")).toBe(true)
    expect(routes.copiesOf(toy({ widthBy: "osc3", widthPer: "scene" }), "osc3")).toBe(false)
  })

  it("names its copies by its source's key", () => {
    expect(routes.perOf("hueBy")).toBe("huePer")
  })
})
