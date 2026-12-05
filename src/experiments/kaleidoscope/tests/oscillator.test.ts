import { describe, expect, it } from "vitest"
import { between, OSC_SHAPES, oscValue, type Osc } from "@/experiments/kaleidoscope/oscillator"
import { encodeScene } from "@/experiments/address"
import { createGrowth, oscOf, voiceKey } from "@/experiments/kaleidoscope/kaleidoscope"
import { PRESETS } from "@/experiments/kaleidoscope/presets"
import { DEFAULT_SETTINGS, normalizeSettings, REGISTRY, settingsFromQuery } from "@/experiments/kaleidoscope/settings"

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

/**
 * **How many copies run is the control's to say, not the oscillator's**:
 * Andrei, 2026-12-05, "for one contol, osc1 could be line-based, and for
 * another it could be family based".
 */
describe("a control's copies of its oscillator", () => {
  it("is set where the oscillator is used, so one oscillator runs per line for one control and once for another", () => {
    const settings = normalizeSettings({ hueBy: "osc1", huePer: "line", widthBy: "osc1", widthPer: "scene" })
    expect(oscOf(settings, "hueBy")?.voice).toBe("line")
    expect(oscOf(settings, "widthBy")?.voice).toBe("scene")
  })

  it("has no copy per line for growth or motion, which a family does as one", () => {
    const settings = normalizeSettings({ speedBy: "osc2", speedPer: "line", motionBy: "osc2", motionPer: "line" })
    expect([settings.speedPer, settings.motionPer]).toEqual(["root", "root"])
  })

  it("keeps what an address from before the move said on the oscillator", () => {
    // The registry as it stood: the oscillator's own `per` live, no route's yet.
    const before = REGISTRY.filter((slot) => !slot.key.endsWith("Per")).map((slot) =>
      /^osc\dVoice$/.test(slot.key) ? { ...slot, retired: undefined } : slot,
    )
    const scene = { ...DEFAULT_SETTINGS, hueBy: "osc1", osc1Voice: "scene", widthBy: "osc3", osc3Voice: "line" }
    const settings = settingsFromQuery(new URLSearchParams({ s: encodeScene(before, scene) }))
    expect([settings.huePer, settings.widthPer]).toEqual(["scene", "line"])
    expect(Object.keys(settings).filter((key) => key.endsWith("Voice"))).toEqual([])
  })
})

/**
 * Andrei, 2026-12-05: "we'd be better off gradually changing colour and
 * thickness than jumping between them". A line read at birth keeps its value
 * for life; one read live follows its own copy, which moves smoothly.
 */
describe("a line's own copy of an oscillator", () => {
  it("stays the same copy for the line's whole life, past every decision it carries on through", () => {
    const settings = normalizeSettings({ ...PRESETS[0]!.settings, seed: 18976, hueBy: "osc2", huePer: "line" })
    const osc = oscOf(settings, "hueBy")!
    const growth = createGrowth(settings)
    const keys = new Map<object, number>()
    let carriedOn = 0
    const depths = new Map<object, number>()
    for (let frame = 0; frame < 60 * 20; frame++) {
      growth.advance(1 / 60)
      for (const line of growth.lines()) {
        if (line.gone) continue
        const key = voiceKey(osc, settings.seed, line)
        expect(keys.get(line) ?? key, "a drawn line changed copies").toBe(key)
        keys.set(line, key)
        if (depths.has(line) && depths.get(line) !== line.depth) carriedOn++
        depths.set(line, line.depth)
      }
    }
    // The case it guards has to happen: lines carrying on past decisions.
    expect(carriedOn).toBeGreaterThan(5)
  })
})
