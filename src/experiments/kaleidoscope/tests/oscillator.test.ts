import { describe, expect, it } from "vitest"
import { encodeScene } from "@/experiments/address"
import { createGrowth, oscOf, voiceKey, type Line } from "@/experiments/kaleidoscope/kaleidoscope"
import { PRESETS } from "@/experiments/kaleidoscope/presets"
import {
  CONTROLS,
  DEFAULT_SETTINGS,
  normalizeSettings,
  REGISTRY,
  settingsFromQuery,
  type Settings,
} from "@/experiments/kaleidoscope/settings"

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

describe("an oscillator's controls", () => {
  const inert = (key: string, patch: Partial<Settings>) => {
    const control = CONTROLS.find((each) => "key" in each && each.key === key)!
    const settings = normalizeSettings({ ...PRESETS[0]!.settings, seed: 1, ...patch })
    return Boolean(control.inert?.(settings as never))
  }

  it("go grey while the only control following it is on a layer that is off", () => {
    const followed = { hueBy: "osc1", huePer: "line", speedBy: "slider", widthBy: "slider" } as const
    for (const key of ["osc1Shape", "osc1Period", "osc1Spread", "hueWhen", "huePer"])
      expect([key, inert(key, { ...followed, tint: 0 })]).toEqual([key, true])
    // Paired presence: the same controls live with the layer on.
    for (const key of ["osc1Shape", "osc1Period", "osc1Spread", "hueWhen", "huePer"])
      expect([key, inert(key, { ...followed, tint: 1 })]).toEqual([key, false])
  })

  it("grey out wear per with the ground off, as wear by does", () => {
    expect(inert("mirrorWearPer", { mirrorWearBy: "osc2", ground: 0 })).toBe(true)
    expect(inert("mirrorWearPer", { mirrorWearBy: "osc2", ground: 120, groundForm: "grown", oldMirrors: 0.5 })).toBe(
      false,
    )
  })
})

/**
 * Andrei, 2026-12-05: "we'd be better off gradually changing colour and
 * thickness than jumping between them". A line read at birth keeps its value
 * for life; one read live follows its own copy, which moves smoothly.
 */
describe("a line's own copy of an oscillator", () => {
  /**
   * Each joint where a line goes on as a new piece: the piece that ended and
   * the one that started from its tip, in the same family, within one frame.
   * A piece carrying the line on keeps its `k`; a bend or an offshoot is one off.
   */
  function joints(patch: Partial<Settings>, seconds: number) {
    const settings = normalizeSettings({ ...PRESETS[0]!.settings, seed: 18976, ...patch })
    const growth = createGrowth(settings)
    const found: { from: Line; to: Line }[] = []
    let alive = new Set<Line>()
    for (let frame = 0; frame < 60 * seconds; frame++) {
      growth.advance(1 / 60)
      const lines = growth.lines()
      const died = [...alive].filter((line) => !line.alive)
      for (const to of lines) {
        if (!to.alive || alive.has(to)) continue
        for (const from of died) {
          // Exact for a piece carrying on; a bend is born on the family's
          // clock, which runs a few thousandths behind the tip.
          const atTip = Math.abs(from.born + from.len - to.born) < 0.01
          if (from.family === to.family && atTip && Math.abs(from.k - to.k) <= 1) found.push({ from, to })
        }
      }
      alive = new Set(lines.filter((line) => line.alive))
    }
    return { settings, found }
  }

  const sameCopy = (settings: Settings, from: Line, to: Line) => {
    const osc = oscOf(settings, "hueBy")!
    return (
      [voiceKey(osc, settings.seed, to), to.bornAt].join() === [voiceKey(osc, settings.seed, from), from.bornAt].join()
    )
  }

  it("is kept by every piece that carries the line on, so its colour has no joint", () => {
    // The dome: curling lines, each carrying on as a new piece at every decision.
    const { settings, found } = joints({ hueBy: "osc2", huePer: "line" }, 20)
    const carried = found.filter(({ from, to }) => from.k === to.k)
    expect(carried.length, "the case it guards has to happen").toBeGreaterThan(5)
    expect(carried.filter(({ from, to }) => !sameCopy(settings, from, to))).toEqual([])
  })

  it("is kept through a bend, which is one line changing direction", () => {
    // No splits and no curl, so every piece one off from the one that ended is a bend.
    const { settings, found } = joints({ hueBy: "osc2", huePer: "line", split: 0, turn: 0.6, curl: 0 }, 20)
    const bent = found.filter(({ from, to }) => from.k !== to.k)
    expect(bent.length, "the case it guards has to happen").toBeGreaterThan(5)
    expect(bent.filter(({ from, to }) => !sameCopy(settings, from, to))).toEqual([])
  })
})
