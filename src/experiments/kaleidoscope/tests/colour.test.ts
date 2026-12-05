import { describe, expect, it } from "vitest"
import { createGrowth, shadeScale } from "@/experiments/kaleidoscope/kaleidoscope"
import { PRESETS } from "@/experiments/kaleidoscope/presets"
import type { Settings } from "@/experiments/kaleidoscope/settings"

const preset = (label: string) => {
  const found = PRESETS.find((p) => p.label === label)
  if (!found) throw new Error(`no preset ${label}`)
  return { ...found.settings, seed: 101 } as Settings
}

describe("colours stay on the sweep", () => {
  it("by family, every moving family, where there are more of them than roots", () => {
    // Tunnel has 3 roots and 18 moving families; spread over the roots, the
    // last moving family sat at 17/3 of the sweep, round the wheel and past it.
    const settings = preset("tunnel")
    expect(settings.moving).toBeGreaterThan(settings.roots)
    const last = settings.moving - 1
    expect(last / shadeScale(settings, true)).toBeLessThanOrEqual(1)
  })

  it("by family, the moving layer keeps the lines' scale where it fits in it", () => {
    // The dome: 11 moving families over 15 roots, coloured as roots 0 to 10.
    const settings = preset("the dome")
    expect(settings.moving).toBeLessThanOrEqual(settings.roots)
    expect(shadeScale(settings, true)).toBe(shadeScale(settings, false))
  })

  it("by depth, the deepest line drawn, which is the one its life ended", () => {
    const settings = { ...preset("pinwheel"), colourBy: "depth" } as Settings
    const growth = createGrowth(settings)
    let deepest = 0
    for (let f = 0; f < 60 * 45; f++) {
      growth.advance(1 / 60)
      for (const line of growth.lines()) deepest = Math.max(deepest, line.depth)
    }
    // Pinwheel's lines reach their life within 45 s, so the case is present.
    expect(deepest).toBe(settings.life)
    expect(deepest / shadeScale(settings, false)).toBeLessThanOrEqual(1)
  })
})
