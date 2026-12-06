import { afterEach, describe, expect, it, vi } from "vitest"
import { PRESETS } from "@/experiments/kaleidoscope/presets"
import { normalizeSettings, type Settings } from "@/experiments/kaleidoscope/settings"

/** A 2d context that draws nothing and notes each colour it is handed. */
function stubCanvas(colours: string[]) {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (target, key: string) =>
      key in target
        ? target[key]
        : key === "getImageData"
          ? () => ({ data: new Uint8ClampedArray(4 * 64 * 64) })
          : key === "createLinearGradient"
            ? () => ({ addColorStop() {} })
            : () => {},
    set: (target, key: string, value) => {
      if ((key === "fillStyle" || key === "strokeStyle") && typeof value === "string") colours.push(value)
      target[key] = value
      return true
    },
  })
  return { width: 0, height: 0, clientWidth: 400, clientHeight: 400, style: {}, getContext: () => ctx }
}

/**
 * The hues the straight ground paints in each second of `seconds`: the
 * ground's canvas is the first the drawer makes.
 */
async function groundHues(settings: Settings, seconds: number) {
  const ground: string[] = []
  let made = 0
  vi.stubGlobal("window", { innerWidth: 400, innerHeight: 400, devicePixelRatio: 1 })
  vi.stubGlobal("document", { createElement: () => stubCanvas(made++ === 0 ? ground : []) })
  vi.stubGlobal("requestAnimationFrame", () => 1)
  vi.stubGlobal("cancelAnimationFrame", () => {})
  vi.stubGlobal(
    "Path2D",
    class {
      moveTo() {}
      lineTo() {}
      arc() {}
      closePath() {}
    },
  )
  const { createKaleidoscope } = await import("@/experiments/kaleidoscope/kaleidoscope")
  const drawer = createKaleidoscope(stubCanvas([]) as unknown as HTMLCanvasElement, settings)
  const hues: number[][] = []
  for (let s = 0; s < seconds; s++) {
    const from = ground.length
    drawer.settle(1)
    const painted = ground.slice(from).flatMap((colour) => /^hsl\((\d+)/.exec(colour)?.[1] ?? [])
    hues.push([...new Set(painted.map(Number))])
  }
  return hues
}

describe("a straight ground on a hue oscillator", () => {
  afterEach(() => vi.unstubAllGlobals())

  // Its growth never advances under straight, so its clock stood still.
  const straight = PRESETS.find(
    (preset) => preset.settings.groundForm === "straight" && (preset.settings.ground ?? 0) > 0,
  )!
  const on = (hueWhen: Settings["hueWhen"]) =>
    normalizeSettings({
      ...straight.settings,
      seed: 1,
      hueBy: "osc1",
      huePer: "scene",
      hueWhen,
      osc1Shape: "saw",
      osc1Period: 4,
    })

  it("read live, moves with the oscillator", async () => {
    const hues = (await groundHues(on("live"), 7)).filter((second) => second.length > 0)
    // One copy for the scene, so one hue a second, a saw of period 4 a quarter round each.
    expect(hues.every((second) => second.length === 1)).toBe(true)
    expect(new Set(hues.slice(0, 4).map(([hue]) => hue)).size).toBe(4)
  })

  it("read at birth, keeps the hue each line was born with", async () => {
    const hues = (await groundHues(on("birth"), 7)).filter((second) => second.length > 0)
    const [first] = hues[0]!
    expect(hues.slice(0, 4).every((second) => second.includes(first!))).toBe(true)
  })
})
