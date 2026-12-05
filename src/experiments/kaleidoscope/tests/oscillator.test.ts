import { describe, expect, it } from "vitest"
import { between, OSC_SHAPES, oscValue, type Osc } from "@/experiments/kaleidoscope/oscillator"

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
