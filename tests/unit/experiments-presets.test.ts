import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { optsOutOf, optsOutOfFile } from "./opt-out.ts"
import { pieces } from "../support/pieces.ts"
import { ROLL, sceneFromPreset } from "../../src/experiments/piece.ts"
import { presetGroupFault } from "../../src/experiments/kit/preset.ts"

/**
 * Whether every preset still carries a hue the presentation surfaces can use.
 *
 * **The first preset is the primary.** It is what the poster on the index is
 * captured from, what the about page runs behind its sheet, and what a visitor
 * gets when they open an experiment with no query string. Promoting a preset to
 * first is how all three change at once — which is the point of the arrangement,
 * and why nothing else should be reaching past it.
 *
 * `DEFAULT_SETTINGS` is **not** that, and the distinction is newer than some of
 * the pieces. It is the arbitrary set of values a piece starts from before a
 * human has touched it; there is no way to record a preset from the UI, so it is
 * a starting point rather than a scene anyone chose. Its role is diminishing and
 * it may be replaced by randomised controls. Reading presentation off it works
 * only while it happens to equal the primary, which is exactly the kind of
 * agreement that holds until it silently does not — dangler's did, for four
 * days, and the note has worn the wrong colour since.
 *
 * So this asserts the one thing the presentation surfaces actually depend on:
 * **a primary exists, and every preset has a usable hue.** That is what the
 * about page, the poster and the index placard read to tint themselves. It holds
 * today across every piece and every preset; the point of the check is that it
 * keeps holding as pieces are added, because the alternative is deriving a hue
 * from some other control and nobody has had to decide what that would mean yet.
 *
 * Deliberately *not* asserted here: what colour a piece's note furniture is.
 * That stays the piece's.
 *
 * An earlier version of this comment said starry-night's accent was pitched 22°
 * cooler than its sky on purpose, and used it as the reason no accent rule could
 * be stated. That was wrong, and wrong in the way this whole area keeps being
 * wrong: starry-night is the first experiment and never caught up, so when the
 * notes were put on one layout its hardcoded values moved across as they stood.
 * No colour decision was made, which is why the history shows the value entering
 * in one batch with no drift window and still shows it stale. Every note now
 * derives its accent hue from the primary, so there is no exception left.
 */

const EXPERIMENTS = "src/experiments"
const PAGES = "src/pages/experiments"

/**
 * The marker, for the messages. `tests/unit/opt-out.ts` owns what satisfies it.
 *
 * Two of the checks below read the same `presets.ts` for unrelated reasons, so
 * each names itself. Starry Night carried one unqualified line — written about a
 * preset spreading over `DEFAULT_SETTINGS` — and it was also the reason nothing
 * checked that the piece had a primary or that its presets carried usable hues.
 * #137.
 *
 * The accent check keeps the bare form: it reads `about.astro`, and nothing else
 * does.
 */
const OPT_OUT = "kit-opt-out:"
const OPT_OUT_PRIMARY = "kit-opt-out(primary):"
const OPT_OUT_HUE = "kit-opt-out(hue):"

const slugs = [...pieces]

type Preset = { label: string; group?: string; settings: Record<string, unknown> }

/**
 * Loaded by relative path rather than through the `@/` alias.
 *
 * A dynamic import needs enough static shape for the bundler to find the
 * candidates, and a path with the slug as its only variable segment gives it
 * one. The `@/` alias form resolves for a literal import and not for this.
 */
async function settingsModule(slug: string) {
  // The presets are their own file since #238, beside the space they sit in.
  const settings = (await import(`../../src/experiments/${slug}/settings.ts`)) as {
    DEFAULT_SETTINGS?: Record<string, unknown>
    normalizeSettings?: (patch: Record<string, unknown>) => Record<string, unknown>
    reroll?: (settings: Record<string, unknown>, seed?: number) => Record<string, unknown>
  }
  const presets = (await import(`../../src/experiments/${slug}/presets.ts`)) as { PRESETS?: Preset[] }
  return { ...settings, PRESETS: presets.PRESETS }
}

const read = (path: string) => {
  try {
    return readFileSync(path, "utf8")
  } catch {
    return null
  }
}

it("finds the experiments, so an empty run cannot pass for a clean one", () => {
  expect(slugs.length).toBeGreaterThan(0)
})

// The per-piece check below returns early for a piece whose primary pins a
// seed, so on its own it would pass if every piece did.
it("finds pieces whose landing rolls a seed, so the fresh-arrangement check is not empty", async () => {
  const rolling = []
  for (const slug of slugs) {
    const { PRESETS, reroll } = await settingsModule(slug)
    if (reroll && PRESETS?.[0] && PRESETS[0].settings.seed === ROLL) rolling.push(slug)
  }
  expect(rolling.length).toBeGreaterThan(0)
})

/**
 * The rule the folders need, run on lists no piece holds, so the per-piece
 * check below has been seen to fail — #375.
 */
describe("presetGroupFault", () => {
  const list = (...groups: (string | undefined)[]) => groups.map((group, index) => ({ label: `p${index}`, group }))

  it("passes no groups, runs with ungrouped presets around them, and a primary leading a group", () => {
    expect(presetGroupFault(list(undefined, undefined))).toBeNull()
    expect(presetGroupFault(list(undefined, "a", "a", "b"))).toBeNull()
    expect(presetGroupFault(list("a", "a", undefined, "b", undefined))).toBeNull()
  })

  it("fails a group split in two, which would be two folders of one name", () => {
    expect(presetGroupFault(list(undefined, "a", "b", "a"))).toMatch(/"p3" is in the group "a"/)
    expect(presetGroupFault(list("a", undefined, "a"))).toMatch(/"p2" is in the group "a"/)
  })

  it("counts names that differ only in capitals or spaces as one group, which draw as one folder", () => {
    expect(presetGroupFault(list("fabrics", "Fabrics", " FABRICS "))).toBeNull()
    expect(presetGroupFault(list("fabrics", "frames", "Fabrics"))).toMatch(/"p2" is in the group "Fabrics"/)
  })

  it("fails an empty name, which would be a folder with no heading", () => {
    expect(presetGroupFault(list(""))).toMatch(/"p0" has an empty group name/)
    expect(presetGroupFault(list("a", "  "))).toMatch(/"p1" has an empty group name/)
  })
})

describe.each(slugs)("%s", (slug) => {
  // Where a preset opt-out is written: beside the presets it excuses.
  const source = readFileSync(`${EXPERIMENTS}/${slug}/presets.ts`, "utf8")

  it("has a primary, which is the first preset", async () => {
    if (optsOutOf(source, "primary")) return
    const { PRESETS } = await settingsModule(slug)
    expect(
      PRESETS,
      `${slug}/presets.ts exports no PRESETS. The first one is the primary — the poster, ` +
        `the about page's backdrop and a bare visit all come from it.`,
    ).toBeDefined()
    expect(
      PRESETS!.length,
      `${slug} has no presets, so there is nothing for the index poster or the note to render. ` +
        `Or say why not with a "${OPT_OUT_PRIMARY} <reason>" comment in presets.ts.`,
    ).toBeGreaterThan(0)
  })

  it("writes each group's presets together", async () => {
    const { PRESETS } = await settingsModule(slug)
    expect(presetGroupFault(PRESETS ?? []), `${slug}/presets.ts`).toBeNull()
  })

  /**
   * The note's accent must be *computed* from the primary, not written down.
   *
   * This has no opinion about what colour a note's furniture is — a piece
   * wanting to sit off its primary writes `primary.hue + 22` and passes. What
   * it forbids is the mechanism every instance of this fault used: a hue typed
   * as a literal, correct on the day, silently wrong the moment the primary
   * moves. All four pieces had it. Dangler's went 198° out when its defaults
   * moved and nobody saw for two days; psyxels shipped 26° out the same week;
   * starry-night's was carried across a layout refactor without anyone choosing
   * it; flotsam's was right only because its numbers had not moved yet.
   */
  it("computes the note's accent from the primary rather than hardcoding it", () => {
    // The theme is on the note's page — or, where the note is read over the
    // piece (#223), on the piece's own component, which serves both addresses.
    // Found nowhere, it reports against `about.astro` and fails as "not found".
    const about = read(`${PAGES}/${slug}/about.astro`)
    if (about === null) return
    const piece = read(`src/experiments/${slug}/Piece.astro`)
    const page = piece !== null && !/accent:/.test(about) && /accent:/.test(piece) ? piece : about
    if (optsOutOfFile(page)) return

    const accent = /accent:\s*(.+),/.exec(page)?.[1] ?? ""
    expect(
      /\$\{[^}]*hue[^}]*\}/.test(accent),
      `${slug}'s note writes its accent as ${accent || "(not found)"}. Derive it from the ` +
        `primary — import PRESETS and use \`hsl(\${PRESETS[0]!.settings.hue}, …)\` — so it ` +
        `cannot fall behind the scene it sits on. Offsetting is fine; typing a number is not. ` +
        `Or say why not with a "${OPT_OUT} <reason>" comment.`,
    ).toBe(true)
  })

  /**
   * **A preset is a set of parameters, and this is its test.** Complete — it
   * names every setting, so nothing about it rests on the defaults — and already
   * normal, so the validator changes nothing: no value out of range, no value
   * between steps, nothing a clamp would quietly move. Together with the two
   * address round-trips (`experiments-urls` for the query, `experiments-address`
   * for the packed scene), that is everything a preset can be wrong about in
   * code. Whether it *looks* right is not a test: every preset goes through the
   * same renderer, so rendering each one proves nothing that rendering the
   * primary does not, and costs a browser run per preset. #238.
   *
   * Dangler and Starry Night had this for themselves; it is the section's now.
   */
  it("gives every preset every setting, each already normal", async () => {
    const { PRESETS, DEFAULT_SETTINGS, normalizeSettings } = await settingsModule(slug)
    if (!PRESETS || !DEFAULT_SETTINGS || !normalizeSettings) {
      throw new Error(
        `${slug}/settings.ts does not export DEFAULT_SETTINGS and normalizeSettings, or presets.ts PRESETS`,
      )
    }
    expect(PRESETS.length, `${slug} has no presets`).toBeGreaterThan(0)

    // Every setting, the seed included: a preset says whether it pins one or
    // rolls a fresh one each time it is applied, and nothing is assumed for it
    // (`PresetSettings`, in `kit/controls.ts`).
    const keys = Object.keys(DEFAULT_SETTINGS).sort()
    for (const { label, settings } of PRESETS) {
      expect(Object.keys(settings).sort(), `${slug}'s "${label}" does not name every setting`).toEqual(keys)
      const written = settings.seed === ROLL ? { ...settings, seed: DEFAULT_SETTINGS.seed } : settings
      expect(normalizeSettings(written), `${slug}'s "${label}" is not already normal`).toEqual(written)
    }
  })

  /**
   * Andrei: "i see that posters always look exactly the same on each page
   * load… what can we do to make them look different on each load?" A bare
   * address, a preset button and an index plate all go through
   * `sceneFromPreset`, which rolls a seed for a preset whose seed is `"roll"`.
   *
   * The presence half of the check above, which only says a preset *may* roll:
   * here, a piece whose primary rolls really does land somewhere new.
   * Three landings rather than two, so one coincidence in a range of hundreds
   * of thousands cannot fail it.
   */
  it("lands on a fresh arrangement each time, where its primary rolls", async () => {
    const { PRESETS, normalizeSettings, reroll } = await settingsModule(slug)
    const primary = PRESETS?.[0]
    if (!normalizeSettings || !primary || primary.settings.seed !== ROLL) return
    const module = { normalizeSettings, reroll } as Parameters<typeof sceneFromPreset>[0]
    const seeds = new Set([0, 1, 2].map(() => (sceneFromPreset(module, primary as never) as { seed: number }).seed))
    expect(seeds.size, `${slug} landed on the same seed three times`).toBeGreaterThan(1)
  })

  /**
   * Closed at 360, because every hue track is `{ min: 0, max: 360 }` and a
   * scene dragged to the end is what `pnpm run bridge state` prints. It was
   * `[0, 360)` until #328, which made that scene unsaveable as printed: walkers
   * and islands each stored it as 0 with a comment. 360 is the same colour to
   * every reader — CSS `hsl()`, and every piece, which wraps hue anyway because
   * a base plus a spread passes 360 all the time.
   */
  it("gives every preset a usable hue", async () => {
    if (optsOutOf(source, "hue")) return
    const { PRESETS } = await settingsModule(slug)

    const bad = (PRESETS ?? [])
      .map((preset, index) => ({ index, label: preset.label, hue: preset.settings.hue }))
      .filter(({ hue }) => typeof hue !== "number" || !Number.isFinite(hue) || hue < 0 || hue > 360)

    expect(
      bad,
      `${bad.map((b) => `${slug} preset ${b.index} (${b.label}) has hue ${String(b.hue)}`).join("; ")}. ` +
        `The about page, the poster and the index placard tint themselves from a preset's hue, ` +
        `so every preset needs one in [0, 360]. If this piece genuinely has no hue control, ` +
        `that is the point at which the section has to decide how to derive one from its other ` +
        `settings — raise it rather than working around it, or say why not with a ` +
        `"${OPT_OUT_HUE} <reason>" comment in presets.ts.`,
    ).toEqual([])
  })
})
