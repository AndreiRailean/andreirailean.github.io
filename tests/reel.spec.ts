import type { Page } from "@playwright/test"

import type { ControlReport } from "@/experiments/kit/api"
import { expect, openExperiment, test, type BaseApi } from "./support/experiment.ts"

/**
 * The interactive view: a piece full-bleed, two axes of swipe, on a touch
 * device.
 *
 * Everything here needs a real browser for the same reason the chrome suite
 * does — a gesture is only reachable through a pointer, and what it did is only
 * readable through the console API. The arithmetic underneath is not repeated
 * here; it is a function and a number, so it lives in `tests/unit/gallery/`.
 *
 * Driven with `?reel=1` rather than by emulating a coarse pointer. Playwright
 * cannot emulate `(hover: none) and (pointer: coarse)` — `emulateMedia` has no
 * setting for either — and the escape hatch exists anyway, in the same idiom as
 * `?panel=1`, because it is how the view gets looked at on a desktop.
 */

/**
 * What this spec needs of a piece, over the section's minimum.
 *
 * `controls()` is not part of that minimum and this is the only place here that
 * wants it, so it is declared where it is used rather than pushed onto every
 * piece — the arrangement `tests/support/experiment.ts` describes for a spec that
 * knows more about a piece than the harness does.
 *
 * It names the kit's `ControlReport` rather than writing a shape out. This said
 * `{ key: string; min: number; max: number }[]` until #130, which was a lie for
 * any trackless row and the sixth copy of a shape that existed nowhere.
 */
type ReelApi = BaseApi & {
  controls: () => ControlReport[]
}

/**
 * Everything the middle of the screen has said, recorded from inside the page.
 *
 * Nothing there stays: the piece's name, the hold and the release all show for
 * under two seconds and then go, which is the behaviour under test. Asserting on
 * the live DOM from out here races it — and loses on a loaded CI runner, where
 * `goto` can return after the name has already gone. So a mutation observer
 * installed before the page's own scripts writes down what appeared, and the
 * assertions read that.
 *
 * Each entry is `class|text`, which is enough to tell the four apart.
 */
type ReelWindow = Window & { __shown?: string[] }

/** A control with bounds to read, as opposed to a choice or a toggle. */
const hasATrack = (control: ControlReport): control is Extract<ControlReport, { min: number }> =>
  control.kind === "slider" || control.kind === "range"

async function recordMiddle(page: Page) {
  await page.addInitScript(() => {
    const shown: string[] = []
    ;(window as ReelWindow).__shown = shown

    const look = () => {
      for (const element of document.querySelectorAll<HTMLElement>("#reel .middle > *")) {
        if (element.hidden) continue
        const entry = `${element.className}|${element.textContent?.trim() ?? ""}`
        if (shown[shown.length - 1] !== entry) shown.push(entry)
      }
    }

    // `document`, not `document.documentElement`: an init script runs at document
    // start, where the root element may not exist yet and `observe` would throw
    // — leaving an empty record that looks exactly like nothing having happened.
    new MutationObserver(look).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["hidden"],
    })
  })
}

const middleSaid = (page: Page) => page.evaluate(() => (window as ReelWindow).__shown ?? [])

/** Where a gesture starts: the middle of the screen, clear of both bits of furniture. */
async function swipe(page: Page, dx: number, dy: number) {
  const view = page.viewportSize()
  if (!view) throw new Error("no viewport to swipe across")
  const x = Math.round(view.width / 2)
  const y = Math.round(view.height / 2)

  await page.mouse.move(x, y)
  await page.mouse.down()
  // Stepped, or the axis never locks: `axisOf` needs movement to read, and one
  // jump from start to finish is a single event with nothing before it.
  await page.mouse.move(x + dx, y + dy, { steps: 12 })
  await page.mouse.up()
}

/** Which preset is on screen, as the kit publishes it. */
const sceneIndex = (page: Page) => page.evaluate(() => document.documentElement.dataset.preset)

/**
 * The wall's order, read off the index rather than written down.
 *
 * It sorts by `updated`, so naming the first piece here would make these tests
 * fail whenever any piece is touched — the same trap
 * `tests/experiments-index.spec.ts` names.
 */
async function wall(page: Page): Promise<string[]> {
  await page.goto("/experiments/")
  const hrefs = await page
    .locator(".plate a.open")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""))
  return hrefs
    .map((href) => href.match(/^\/experiments\/([^/]+)\/$/)?.[1])
    .filter((slug): slug is string => Boolean(slug))
}

test("a touch device gets the piece and no panel; a mouse still gets the panel", async ({ page }) => {
  const slugs = await wall(page)
  const slug = slugs[0]

  await openExperiment<BaseApi>(page, slug, { query: { reel: "1" }, idle: false })
  await expect(page.locator("#reel")).toBeVisible()
  await expect(page.locator(".bar")).toHaveCount(0)
  await expect(page.locator("#reel .out")).toHaveAttribute("href", "/experiments/")

  // The same page with a pointer that can hit a 12px slider.
  await openExperiment<BaseApi>(page, slug, { idle: false })
  await expect(page.locator(".bar")).toBeVisible()
  await expect(page.locator("#reel")).toBeHidden()
})

test("the kit publishes which preset is on screen, and forgets when it is nobody's", async ({ page }) => {
  const slugs = await wall(page)
  const experiment = await openExperiment<ReelApi>(page, slugs[0], { idle: false })

  // A bare landing is the primary, which is position one.
  expect(await sceneIndex(page)).toBe("0")

  // The reel reads this attribute instead of comparing settings, so a scene that
  // is nobody's preset has to be legible as such rather than reported as the
  // first one.
  //
  // **Moving a setting off its preset is harder than it looks, and this is the
  // third shape of the same mistake.** The move has to be asserted before the
  // attribute is, because every way of failing to move leaves the attribute
  // correctly unchanged and the test passing having tested nothing.
  //
  // - The midpoint was the first choice, and on at least one piece it *is* the
  //   loaded preset's value for that key. #85.
  // - `+1` on the first numeric setting was the second, and it is a no-op
  //   wherever that setting's grid is coarser than 1 —
  //   `normalizeSettings` snaps, so `2200 + 1` comes back as 2200. Embers' first
  //   numeric setting is a population on a log track with a step of ten, and it
  //   is the piece that found this.
  //
  // - Two candidates along the track, compared to the held value *before*
  //   being applied, was the third — and it is the same fault as the second
  //   wearing a different hat. The comparison has to happen after
  //   `normalizeSettings`, because a candidate that differs from the held value
  //   as a raw number can snap straight back onto it. Bubbles' first slider is
  //   `jets`, 1 to 8 on a step of 1: at 0.37 along the track that is 3.59, which
  //   differs from a held 4 and is applied as 4.
  //
  // So the move is taken from the piece's own control *and* confirmed against
  // what the piece did with it: candidates are applied until one actually
  // lands somewhere else. A slider knows its bounds, the piece knows its grid,
  // and neither this file nor the next piece has to know either.
  const before = await experiment.api(({ api }) => api.get())
  // Narrowed out here rather than inside the page: `api()` serialises its result,
  // so a discriminated union comes back as the whole union whatever the callback
  // did with it.
  const track = (await experiment.api(({ api }) => api.controls())).find(hasATrack)
  if (track === undefined) throw new Error("no slider to move — this piece needs its own version of this check")

  const held = before[track.key]
  let moved = before
  for (const along of [0.37, 0.63, 0.13, 0.87, 0, 1]) {
    moved = await experiment.api(({ api, arg }) => api.set({ [arg.key]: arg.value } as never), {
      key: track.key,
      value: track.min + (track.max - track.min) * along,
    })
    if (moved[track.key] !== held) break
  }
  expect(
    moved[track.key],
    `${track.key} could not be moved off ${String(held)} anywhere along its track, so nothing was tested`,
  ).not.toBe(held)
  expect(await sceneIndex(page)).toBeUndefined()
})

/*
 * **Two tests rather than one, because a gesture costs about two seconds.**
 *
 * These were a single test making both claims, which needed eleven swipes and
 * ran at 38s against this suite's `timeout: 60_000` with `retries: 0` — 63% of
 * its budget, the slowest check here by a wide margin, and it duly failed once
 * under full-suite load while passing alone. #119.
 *
 * The cost is the *number* of gestures and almost nothing else: measured at
 * 2.18s per swipe at the 12 mouse steps `swipe()` uses, and still 1.06s at
 * three, so `steps` is not the lever and lowering it would only risk the axis
 * failing to lock. Split, each half states one claim and has the whole budget.
 *
 * Retries were the other option and are deliberately not taken: this repo has
 * had genuinely intermittent product bugs — the flotsam exposure race in #65
 * passed three CI runs before failing the fourth — and a retry would have hidden
 * exactly that.
 */

test("swiping across moves through the scenes, and back", async ({ page }) => {
  const slugs = await wall(page)
  const experiment = await openExperiment<ReelApi>(page, slugs[0], { query: { reel: "1" }, idle: false })
  const names = await experiment.api(({ api }) => api.presets())
  expect(names.length).toBeGreaterThan(1)

  expect(await sceneIndex(page)).toBe("0")

  // Left is forward, the way a page turns.
  await swipe(page, -140, 0)
  expect(await sceneIndex(page)).toBe("1")
  await expect(page.locator("#reel .scene")).toHaveText(names[1])

  await swipe(page, 140, 0)
  expect(await sceneIndex(page)).toBe("0")
})

test("neither end of the scenes wraps", async ({ page }) => {
  /*
   * **Walked on the wall's piece with the fewest scenes, not its first.** It
   * walks every scene of one piece at about two seconds a swipe, so its cost is
   * that piece's preset count. It used to take the first piece on the wall,
   * which is whichever was touched last: patterns went first on 2026-12-12 with
   * 27 presets and the walk ran past its 120 s budget on CI on every push to
   * main after. The claim is that every step across works and the last one does
   * nothing, which any piece with two scenes or more shows; the smallest keeps
   * the cost from growing with whichever piece grew last.
   */
  test.setTimeout(120_000)

  const slugs = await wall(page)
  const counts = await Promise.all(
    slugs.map(
      async (slug) =>
        ((await import(`../src/experiments/${slug}/presets.ts`)) as { PRESETS: unknown[] }).PRESETS.length,
    ),
  )
  const walkable = slugs.map((slug, index) => ({ slug, count: counts[index]! })).filter(({ count }) => count > 1)
  expect(walkable.length, "no piece on the wall has two scenes to walk").toBeGreaterThan(0)
  const { slug } = walkable.reduce((least, next) => (next.count < least.count ? next : least))

  const experiment = await openExperiment<ReelApi>(page, slug, { query: { reel: "1" }, idle: false })
  const names = await experiment.api(({ api }) => api.presets())
  expect(names.length, `${slug} has a different number of scenes than its presets.ts`).toBe(
    walkable.find((piece) => piece.slug === slug)!.count,
  )

  // The primary has nothing before it. Neither axis wraps: the collection has a
  // top and a bottom, and the way out is the X.
  expect(await sceneIndex(page)).toBe("0")
  await swipe(page, 140, 0)
  expect(await sceneIndex(page)).toBe("0")

  // Walked rather than jumped with `preset()`, which would be far cheaper and
  // would stop checking the thing this asserts — that every step across works,
  // not only the first and the last. One swipe more than there are scenes, so
  // the last one is the one that has to do nothing.
  for (let step = 0; step < names.length; step++) await swipe(page, -140, 0)
  expect(await sceneIndex(page)).toBe(String(names.length - 1))
})

test("the placard names what is running, not what a swipe would land on", async ({ page }) => {
  const slugs = await wall(page)
  const experiment = await openExperiment<ReelApi>(page, slugs[0], { query: { reel: "1" }, idle: false })
  const names = await experiment.api(({ api }) => api.presets())

  const view = page.viewportSize()
  if (!view) throw new Error("no viewport to swipe across")
  const x = Math.round(view.width / 2)
  const y = Math.round(view.height / 2)

  const scene = page.locator("#reel .scene")
  await expect(scene).toHaveText(names[0])

  /*
   * Mid-drag, past the commit threshold, finger still down.
   *
   * The placard used to preview the scene the swipe would land on here, and it
   * was the most confusing thing in the view: the name changed, the work did
   * not, and the two disagreed until the finger came off. A label describing
   * something that is not on the screen is worse than no label.
   */
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 140, y, { steps: 12 })
  await expect(scene, "the placard named a scene that was not running").toHaveText(names[0])

  await page.mouse.up()
  await expect(scene).toHaveText(names[1])
})

test("a twitch is not a swipe", async ({ page }) => {
  const slugs = await wall(page)
  await openExperiment<BaseApi>(page, slugs[0], { query: { reel: "1" }, idle: false })

  // Under the axis lock, so it is a tap with a wobble — the commonest thing a
  // thumb does on a full-screen graphic, and it must not change the scene.
  await swipe(page, -8, 3)
  expect(await sceneIndex(page)).toBe("0")
})

test("swiping up leaves for the next piece, still in the interactive view", async ({ page }) => {
  const slugs = await wall(page)
  await openExperiment<BaseApi>(page, slugs[0], { query: { reel: "1" }, idle: false })

  await swipe(page, 0, -200)
  await page.waitForURL(`**/experiments/${slugs[1]}/**`)

  /*
   * The view has to survive the crossing, and the address is no way to check
   * that it did: the piece landed on rewrites its own query to the primary
   * preset's settings, which drops every param that is not one. The reel reads
   * the address it arrived at instead, before that rewrite — so what is
   * observable, and what actually matters, is that the next piece has no bar on
   * it.
   */
  await expect(page.locator("#reel")).toBeVisible()
  await expect(page.locator(".bar")).toHaveCount(0)
})

test("the last piece has nothing below it", async ({ page }) => {
  const slugs = await wall(page)
  const last = slugs[slugs.length - 1]
  await openExperiment<BaseApi>(page, last, { query: { reel: "1" }, idle: false })

  await swipe(page, 0, -200)
  await page.waitForTimeout(600)
  expect(new URL(page.url()).pathname).toBe(`/experiments/${last}/`)
})

test("the dots say how many scenes there are and which one this is", async ({ page }) => {
  const slugs = await wall(page)
  const experiment = await openExperiment<ReelApi>(page, slugs[0], { query: { reel: "1" }, idle: false })
  const names = await experiment.api(({ api }) => api.presets())

  const dots = page.locator("#reel .dots li")
  await expect(dots).toHaveCount(names.length)
  await expect(page.locator('#reel .dots li[data-here="true"]')).toHaveCount(1)
  await expect(dots.nth(0)).toHaveAttribute("data-here", "true")

  await swipe(page, -140, 0)
  await expect(dots.nth(1)).toHaveAttribute("data-here", "true")
  await expect(dots.nth(0)).toHaveAttribute("data-here", "false")
})

test("a tap holds the piece and says so, and then stops saying it", async ({ page }) => {
  const slugs = await wall(page)
  await recordMiddle(page)
  await openExperiment<ReelApi>(page, slugs[0], { query: { reel: "1" }, idle: false })

  const view = page.viewportSize()
  if (!view) throw new Error("no viewport to tap")
  const middle = { x: Math.round(view.width / 2), y: Math.round(view.height / 2) }

  await page.mouse.click(middle.x, middle.y)
  await expect.poll(() => middleSaid(page)).toContain("mark held|")

  // Everything in the middle of the screen goes, the way the chrome does.
  await expect(page.locator("#reel .held")).toBeHidden({ timeout: 5000 })

  // And the hold outlives the mark that announced it: the next tap is a resume,
  // which is the other icon rather than the same one again.
  await page.mouse.click(middle.x, middle.y)
  await expect.poll(() => middleSaid(page)).toContain("mark playing|")
})

test("arriving names the piece over the gap where it boots, and then stops", async ({ page }) => {
  const slugs = await wall(page)
  await recordMiddle(page)

  // Not through `openExperiment`, which waits for the piece's own module: the
  // name is up during exactly that wait, which is the whole point of it.
  await page.goto(`/experiments/${slugs[0]}/?reel=1`)

  await expect.poll(() => middleSaid(page)).toContain(`name|${await page.title()}`)
  await expect(page.locator("#reel .name")).toBeHidden({ timeout: 5000 })
})

test("swiping past the end of the wall says there is nothing there", async ({ page }) => {
  const slugs = await wall(page)
  const last = slugs[slugs.length - 1]
  await recordMiddle(page)
  await openExperiment<ReelApi>(page, last, { query: { reel: "1" }, idle: false })

  // Silence here reads as a gesture the view failed to register, which is the
  // explanation a visitor reaches for first.
  await swipe(page, 0, -200)
  await expect.poll(() => middleSaid(page)).toContain("word|the end of the wall")

  // And then goes, rather than sitting on the work.
  await expect(page.locator("#reel .word")).toBeHidden({ timeout: 5000 })
})

/**
 * **Anything drawn over the piece has to be able to say it is not the piece.**
 *
 * The gesture listens on `window`, which is what lets a swipe start anywhere on
 * the screen — and the cost is that a control mounted over the work has its taps
 * read as taps on the work. That happened: a button in the corner cycled its own
 * setting *and* held the piece, so every press did two things and read as a
 * button that misfires.
 *
 * `.out` was already exempt. The general form is one attribute, because
 * `gallery/` may not import a piece and so cannot know what has been put over
 * one. Tested with a synthetic element rather than a real control for the same
 * reason: the rule is about the attribute, not about whatever happens to be
 * wearing it this month.
 */
test("a tap on furniture over the piece is not a tap on the piece", async ({ page }) => {
  const slugs = await wall(page)
  await recordMiddle(page)
  await openExperiment<ReelApi>(page, slugs[0], { query: { reel: "1" }, idle: false })

  const view = page.viewportSize()
  if (!view) throw new Error("no viewport to tap")
  const middle = { x: Math.round(view.width / 2), y: Math.round(view.height / 2) }

  await page.evaluate(() => {
    const probe = document.createElement("button")
    probe.id = "probe"
    probe.type = "button"
    probe.dataset.reelFurniture = ""
    probe.style.cssText =
      "position:fixed;top:8px;right:8px;z-index:2147483647;width:64px;height:44px;pointer-events:auto"
    document.body.append(probe)
  })

  await page.locator("#probe").click()
  // Nothing announced, because nothing happened to the piece. Asserted after a
  // beat, or an assertion that is passing because the mark has not appeared
  // *yet* is indistinguishable from one passing because it never will.
  await page.waitForTimeout(400)
  expect(await middleSaid(page)).not.toContain("mark held|")

  // And the piece itself still holds, so the exemption is scoped rather than a
  // hold that has quietly stopped working.
  await page.mouse.click(middle.x, middle.y)
  await expect.poll(() => middleSaid(page)).toContain("mark held|")
})
