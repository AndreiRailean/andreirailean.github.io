import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./support/experiment.ts"

/**
 * The index, which is the one page in this section that is not a piece.
 *
 * Two things here are worth a real browser. The posters: `astro:assets` rewrites
 * every `src` into a generated URL, and a broken one renders as a perfectly
 * valid `<img>` with a `naturalWidth` of zero — `src/experiments/AGENTS.md` puts
 * it plainly, a 200 proves nothing about content. And the plate's two targets:
 * the caption sits *over* the link that opens the piece and is only clickable
 * through because it declines pointer events, which is a rule no markup
 * assertion can check. Both are tested by using them.
 */

const EXPECTED = [
  { slug: "artdeco", title: "Art Deco" },
  { slug: "bubbles", title: "Bubbles" },
  { slug: "crowd", title: "Crowd" },
  { slug: "dangler", title: "Dangler" },
  { slug: "dotfield", title: "Dotfield" },
  { slug: "embers", title: "Embers" },
  { slug: "flotsam", title: "Flotsam" },
  { slug: "hexgrid", title: "Hexgrid" },
  { slug: "kaleidoscope", title: "Kaleidoscope" },
  { slug: "melting", title: "Melting" },
  { slug: "patterns", title: "Patterns" },
  { slug: "psyxels", title: "Psyxels" },
  { slug: "starry-night", title: "Starry Night" },
  { slug: "streakers", title: "Streakers" },
  { slug: "walkers", title: "Walkers" },
]

/**
 * The slug of whichever plate is first, read off the page rather than written
 * down.
 *
 * The index sorts by `updated`, so the first plate changes whenever any piece is
 * touched — naming it here made three tests fail on the arrival of a third
 * experiment, for no reason connected to what they were checking. The panel test
 * below already derives its count for the same reason.
 */
/**
 * Opens the index and waits until the plates near the screen are drawn.
 *
 * `gallery/plates.ts` fetches each piece's code as its plate comes near, one
 * plate at a time, for a second or two after the page loads. A test that
 * clicks through to a piece before that is done aborts a fetch in flight,
 * which the `problems` fixture rightly reports as a failed request.
 */
async function openIndex(page: Page, query = "", reducedMotion: "reduce" | "no-preference" = "no-preference") {
  // Pinned, never inherited: the headless shell CI launches reports `reduce`,
  // where the system Chromium reports no preference, and under `reduce` no
  // plate is drawn at all. Unpinned, CI and a local run test different pages.
  await page.emulateMedia({ reducedMotion })
  await page.goto(`/experiments/${query}`)
  await expect(page.locator("html")).toHaveAttribute("data-plates", "idle", { timeout: 30_000 })
}

async function firstPlateSlug(page: Page): Promise<string> {
  const href = await page.locator(".plate").first().locator("a.open").getAttribute("href")
  const slug = href?.match(/^\/experiments\/([^/]+)\/$/)?.[1]
  if (!slug) throw new Error(`the first plate does not link to a piece: ${href}`)
  return slug
}

test("lists every experiment, each with a poster that actually loaded", async ({ page }) => {
  await page.goto("/experiments/")

  const plates = page.locator(".plate")
  await expect(plates).toHaveCount(EXPECTED.length)

  for (const { slug, title } of EXPECTED) {
    const plate = plates.filter({ has: page.locator(`a.open[href="/experiments/${slug}/"]`) })
    await expect(plate).toHaveCount(1)
    await expect(plate.locator(".title")).toHaveText(title)
    // And its note, which `experiments-notes.spec.ts` used to check by walking
    // every note back to here; the notes are now tested on one host (#287).
    await expect(plate.locator(`a.note[href="/experiments/${slug}/about/"]`)).toHaveCount(1)

    // Decoded, not merely present. A missing or unreadable image still has a
    // box; only `naturalWidth` tells them apart. Scrolled to first, because the
    // posters load lazily: a plate far enough down the wall is never fetched,
    // which is a poster nobody asked for yet rather than a broken one. The
    // thirteenth plate was the first to land past Chromium's lazy-load margin.
    await plate.scrollIntoViewIfNeeded()
    const poster = plate.locator("img")
    await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  }
})

test("the caption sits over the plate's link without swallowing it", async ({ page }) => {
  await openIndex(page)

  // A real pointer press at the caption's own centre, not `locator.click()`:
  // Playwright refuses that one because it can see `a.open` "intercepting" the
  // event, which is exactly the arrangement under test. What a person does is
  // press at those coordinates, so that is what this does.
  const slug = await firstPlateSlug(page)
  const summary = page.locator(".plate").first().locator(".summary")
  const box = await summary.boundingBox()
  if (!box) throw new Error("the caption has no box to click")
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)

  // The piece, not the piece with a query string on it. This used to insist on a
  // `?`, because Dangler rewrites the address on landing to name the scene it
  // opened on — but a piece whose defaults *are* its featured scene has nothing
  // to rewrite and lands bare, which is correct and is not what this is about.
  await expect(page).toHaveURL(new RegExp(`/experiments/${slug}/(\\?|$)`))
})

test("about is the one thing on the caption that catches its own click", async ({ page }) => {
  await openIndex(page)

  const slug = await firstPlateSlug(page)
  await page.locator(".plate").first().locator("a.note").click()
  // A query is allowed for the reason it is on the piece above: the note's
  // address is the piece with its note open now, so the kit rewrites it to name
  // the scene it landed on. Insisting on a bare address made this a race
  // against that rewrite, which it lost under load.
  await expect(page).toHaveURL(new RegExp(`/experiments/${slug}/about/(\\?|$)`))
})

test("a plate is two tab stops, not two links to the same place", async ({ page }) => {
  await page.goto("/experiments/")

  // The poster used to be a second anchor to the piece, which meant a second tab
  // stop and a second announcement of one destination.
  const slug = await firstPlateSlug(page)
  const links = page.locator(".plate").first().locator("a")
  await expect(links).toHaveCount(2)
  await expect(links.nth(0)).toHaveAttribute("href", `/experiments/${slug}/`)
  await expect(links.nth(1)).toHaveAttribute("href", `/experiments/${slug}/about/`)
})

test("the panel names the artist and counts the room from the work in it", async ({ page }) => {
  await page.goto("/experiments/")

  await expect(page.locator(".masthead .byline")).toHaveText("by Andrei Railean")

  // Derived, not written down. The count and the opening date come from the
  // collection, so a third piece cannot leave the panel claiming two.
  const plates = await page.locator(".plate").count()
  await expect(page.locator(".masthead .run")).toHaveText(new RegExp(`^${plates} pieces · since \\w+ \\d{4}$`))
})

test("every piece that can be drawn draws its plate, as a real frame the width of its plate", async ({
  page,
}, testInfo) => {
  // With the budget lifted, because this machine is slower than the ones it
  // protects: one slow plate would turn the rest into posters, leave their
  // recipes untried, and fail nothing.
  await openIndex(page, "?budget=off")
  // Off every plate, so none is lifted by its hover and measures wider than it sits.
  await page.mouse.move(0, 0)

  // Each plate starts empty and is filled by `gallery/plates.ts`. Scrolled to
  // in turn, because a plate is only drawn once it comes near the screen.
  const plates = page.locator(".plate")
  for (let i = 0; i < (await plates.count()); i += 1) {
    await plates.nth(i).scrollIntoViewIfNeeded()
    await expect(plates.nth(i)).toHaveAttribute("data-shown", /^(live|poster)$/, { timeout: 30_000 })
  }

  // A poster only where a piece is not drawn on purpose. `failed`, `slow` and
  // `not a piece` all mean a plate that should have been drawn and was not.
  const outcomes = await plates.evaluateAll((elements) =>
    elements.map((element) => ({
      piece: element.getAttribute("data-piece"),
      shown: element.getAttribute("data-shown"),
      why: element.getAttribute("data-why"),
      ms: element.getAttribute("data-drawn-ms"),
    })),
  )
  testInfo.annotations.push({
    type: "plates",
    description: outcomes.map(({ piece, shown, why, ms }) => `${piece} ${shown} ${why ?? `${ms} ms`}`).join(", "),
  })
  expect(outcomes.filter(({ shown }) => shown !== "live")).toEqual([])
  // Presence, not only the absence of a stray poster: a module that marked
  // every piece poster-only would pass the line above.
  const drawn = page.locator('.plate[data-shown="live"]')
  expect(await drawn.count()).toBeGreaterThan(0)

  for (const plate of await drawn.all()) {
    const { width, frame, lit, poster } = await plate.evaluate((element) => {
      const canvas = element.querySelector<HTMLCanvasElement>(".live canvas")!
      const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height)
      // Pixels that differ from the corner, as a share of all of them. A
      // canvas the piece never drew on is one colour throughout.
      let differ = 0
      for (let i = 0; i < data.length; i += 4) {
        if (
          Math.abs(data[i]! - data[0]!) + Math.abs(data[i + 1]! - data[1]!) + Math.abs(data[i + 2]! - data[2]!) >
          30
        ) {
          differ += 1
        }
      }
      return {
        width: element.getBoundingClientRect().width,
        frame: canvas.getBoundingClientRect().width,
        lit: differ / (data.length / 4),
        poster: getComputedStyle(element.querySelector("img")!).opacity,
      }
    })
    const piece = await plate.getAttribute("data-piece")
    expect(Math.abs(frame - width), `${piece}'s frame is ${frame}px in a ${width}px plate`).toBeLessThan(1)
    // A canvas nothing drew on scores exactly 0. The floor sits well under
    // the sparsest plate, Starry Night's sky at about 0.7%, which a 1% floor
    // written for the denser pieces failed.
    expect(lit, `${piece}'s frame is blank`).toBeGreaterThan(0.002)
    // The poster under a drawn frame stays hidden. This is what the page
    // starting blank rests on; without it the rejected poster-then-crossfade
    // (src/experiments/docs/adr/20260901-a-poster-held-over-a-booting-piece.md)
    // would be back with nothing failing.
    expect(poster, `${piece}'s poster shows under its frame`).toBe("0")
  }
})

/**
 * A plate's newest frame, small: enough to tell a running piece from a still.
 * The newest layer, because waking draws over the still in a layer of its own.
 */
async function newestFrame(plate: Locator): Promise<string> {
  return plate.evaluate((element) => {
    const canvas = [...element.querySelectorAll<HTMLCanvasElement>(".live canvas")].at(-1)!
    const small = document.createElement("canvas")
    small.width = 64
    small.height = 36
    small.getContext("2d")!.drawImage(canvas, 0, 0, small.width, small.height)
    return small.toDataURL()
  })
}

/** The pieces whose plates are awake, read in one go so a turn cannot change between reads. */
const awakeNow = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".plate[data-awake]")].map((p) => p.dataset.piece))

/**
 * Counts the animation frames the page asks for, which is what a running piece
 * costs: about 60 a second for one, none for a paused one. Read through this
 * rather than `data-awake`, which marks one plate at most by construction and
 * says nothing about whether a piece is actually running.
 */
async function countFrames(page: Page): Promise<void> {
  await withoutSky(page)
  await page.addInitScript(() => {
    const counted = window as unknown as { framesAsked: number }
    counted.framesAsked = 0
    const ask = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (callback) => {
      counted.framesAsked += 1
      return ask(callback)
    }
  })
}

/**
 * The sky behind the wall is a running piece too, and is not the wall's. A check
 * of what the plates cost leaves it out with an empty loader, or it counts the
 * sky's frames and spends the sky's time as the plates'.
 */
async function withoutSky(page: Page): Promise<void> {
  await page.route("**/showcase/embed.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }))
}

/** Frames asked for over `ms`. */
async function framesOver(page: Page, ms: number): Promise<number> {
  const read = () => page.evaluate(() => (window as unknown as { framesAsked: number }).framesAsked)
  const before = await read()
  await page.waitForTimeout(ms)
  return (await read()) - before
}

test("hovering a plate wakes its piece where it stopped, and leaving pauses it there", async ({ page }) => {
  await openIndex(page, "?budget=off")
  // The second drawn plate, because the wall's own first turn, a second and
  // a half after the plates are drawn, wakes the first: a hover on that one
  // could not be told from the wall waking it.
  const plate = page.locator('.plate[data-shown="live"]').nth(1)
  const piece = await plate.getAttribute("data-piece")
  await plate.hover()
  await expect(plate).toHaveAttribute("data-awake", "true", { timeout: 1_000 })
  expect(await awakeNow(page)).toEqual([piece])

  const woken = await newestFrame(plate)
  await expect.poll(() => newestFrame(plate), { timeout: 5_000 }).not.toBe(woken)

  await page.mouse.move(0, 0)
  await expect(plate).not.toHaveAttribute("data-awake")
  const slept = await newestFrame(plate)
  await page.waitForTimeout(500)
  expect(await newestFrame(plate), "the plate kept running after it slept").toBe(slept)

  // Back again: the same canvas carries on from the frame it slept on. A
  // fresh start would add a layer to fade in over it.
  await plate.hover()
  await expect(plate).toHaveAttribute("data-awake", "true", { timeout: 1_000 })
  await expect(plate.locator(".live")).toHaveCount(1)
  await expect.poll(() => newestFrame(plate), { timeout: 5_000 }).not.toBe(slept)
})

test("a sleeping plate asks for no frames, and an awake one does", async ({ page }) => {
  await countFrames(page)
  await openIndex(page, "?budget=off")
  // Every plate drawn first, so no drawing is counted below.
  const plates = page.locator(".plate")
  for (let i = 0; i < (await plates.count()); i += 1) {
    await plates.nth(i).scrollIntoViewIfNeeded()
    await expect(plates.nth(i)).toHaveAttribute("data-shown", /^(live|poster)$/, { timeout: 30_000 })
  }
  await expect(page.locator("html")).toHaveAttribute("data-plates", "idle")
  // Inside the rest between two of the wall's turns: a second of the 1.5 s
  // after one plate goes back to sleep and before the next wakes.
  await page.mouse.move(0, 0)
  await expect(page.locator(".plate[data-awake]")).toHaveCount(1, { timeout: 15_000 })
  await expect(page.locator(".plate[data-awake]")).toHaveCount(0, { timeout: 15_000 })
  expect(await framesOver(page, 1_000), "a paused piece is still drawing").toBe(0)
  await expect(page.locator(".plate[data-awake]"), "the wall woke a plate inside the measured second").toHaveCount(0)

  await page.locator('.plate[data-shown="live"]').first().scrollIntoViewIfNeeded()
  await page.locator('.plate[data-shown="live"]').first().hover()
  await expect(page.locator(".plate[data-awake]")).toHaveCount(1)
  expect(await framesOver(page, 1_000), "the awake plate is not running").toBeGreaterThan(10)
})

/**
 * Each drawn plate's picture, by piece: a hash, and the spread between its
 * darkest and lightest pixel, which is 0 for a plate cleared to its ground.
 */
const pictures = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement("canvas")
    probe.width = 64
    probe.height = 36
    const context = probe.getContext("2d", { willReadFrequently: true })!
    const read: Record<string, { hash: number; spread: number; awake: boolean }> = {}
    for (const plate of document.querySelectorAll<HTMLElement>(".plate")) {
      const canvas = plate.querySelector<HTMLCanvasElement>(".live canvas")
      if (!canvas) continue
      context.clearRect(0, 0, 64, 36)
      context.drawImage(canvas, 0, 0, 64, 36)
      let hash = 0
      let low = 765
      let high = 0
      const { data } = context.getImageData(0, 0, 64, 36)
      for (let i = 0; i < data.length; i += 4) {
        const sum = data[i]! + data[i + 1]! + data[i + 2]!
        low = Math.min(low, sum)
        high = Math.max(high, sum)
        hash = (hash * 31 + sum) | 0
      }
      read[plate.dataset.piece!] = { hash, spread: high - low, awake: plate.dataset.awake === "true" }
    }
    return read
  })

test("a window resize leaves every sleeping plate drawn, and asleep", async ({ page }) => {
  // A resize reaches every piece on the wall. Five paused ones used to start
  // running again, and two cleared their canvas and left it blank, until the
  // wall's turn came round to each.
  await withoutSky(page)
  await page.setViewportSize({ width: 1400, height: 900 })
  await openIndex(page, "?budget=off")
  const plates = page.locator(".plate")
  for (let i = 0; i < (await plates.count()); i += 1) {
    await plates.nth(i).scrollIntoViewIfNeeded()
    await expect(plates.nth(i)).toHaveAttribute("data-shown", /^(live|poster)$/, { timeout: 30_000 })
  }
  await page.evaluate(() => scrollTo(0, 0))
  await page.mouse.move(0, 0)
  const before = await pictures(page)
  // Paired presence: every live plate had a picture to lose.
  expect(Object.keys(before).length).toBeGreaterThan(5)
  for (const [piece, { spread }] of Object.entries(before))
    expect(spread, `${piece} was blank before`).toBeGreaterThan(0)

  await page.setViewportSize({ width: 1200, height: 900 })
  await page.waitForTimeout(300)
  const settled = await pictures(page)
  await page.waitForTimeout(1_000)
  const later = await pictures(page)
  for (const [piece, picture] of Object.entries(later)) {
    expect(picture.spread, `${piece} was left blank by the resize`).toBeGreaterThan(0)
    if (picture.awake || settled[piece]!.awake) continue
    expect(picture.hash, `${piece} kept running after the resize`).toBe(settled[piece]!.hash)
  }
})

test("with nobody pointing, the wall wakes its plates one at a time", async ({ page }) => {
  await countFrames(page)
  await openIndex(page, "?budget=off")
  await page.mouse.move(0, 0)

  const seen = new Set<string | undefined>()
  // Two turns: 1.5 s of rest, 6 s awake, 1.5 s of rest, and the next.
  const until = Date.now() + 15_000
  while (seen.size < 2 && Date.now() < until) {
    const awake = await awakeNow(page)
    if (awake[0]) seen.add(awake[0])
    // One running piece asks for about 60 frames a second; two would ask
    // for about 120.
    expect(await framesOver(page, 1_000), "more than one piece ran at once").toBeLessThan(90)
  }
  expect([...seen], "the wall did not take turns between its plates").toHaveLength(2)
})

test("the sky runs behind the wall, under the title and the plates", async ({ page }) => {
  // When the drawing on screen stopped, read from the page's own clock.
  await page.addInitScript(() => {
    // On the document, since its root does not exist yet when this runs.
    new MutationObserver(() => {
      const marked = window as unknown as { platesIdleAt?: number }
      if (document.documentElement.dataset.plates === "idle") marked.platesIdleAt ??= performance.now()
    }).observe(document, { attributes: true, subtree: true, attributeFilter: ["data-plates"] })
  })
  await openIndex(page)
  const sky = page.locator("#showcase-bg")
  await expect(sky).toHaveAttribute("data-showcase-state", "running", { timeout: 15_000 })

  // Started after the plates on screen were drawn, so its start-up is not on
  // their clocks: those decide whether the rest of the wall is drawn at all.
  const { idleAt, askedAt } = await page.evaluate(() => ({
    idleAt: (window as unknown as { platesIdleAt?: number }).platesIdleAt,
    askedAt: performance.getEntriesByType("resource").find((entry) => entry.name.endsWith("/showcase/embed.js"))
      ?.startTime,
  }))
  expect(idleAt, "the plates never went idle").toBeDefined()
  expect(askedAt, "the sky's loader was never asked for").toBeDefined()
  expect(askedAt!, "the sky started while the first plates were drawing").toBeGreaterThanOrEqual(idleAt!)
  await expect(sky.locator("canvas")).toHaveCount(1)
  // What a pointer lands on: the title and a plate's link, not the canvas a
  // fixed box would otherwise paint over them.
  // Scrolled to first, and a miss is a miss: `elementFromPoint` answers null
  // off the screen, which a bare `?.closest() !== null` would read as a hit.
  const hit = async (selector: string) => {
    await page.locator(selector).first().scrollIntoViewIfNeeded()
    return page.evaluate((selector) => {
      const box = document.querySelector(selector)!.getBoundingClientRect()
      const found = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      return found !== null && found.closest(selector) !== null
    }, selector)
  }
  expect(await hit("h1"), "the sky is over the title").toBe(true)
  expect(await hit(".plate .open"), "the sky is over the plates").toBe(true)
})

test("a visitor who asked for less motion gets every poster and no plate drawn", async ({ page }) => {
  await openIndex(page, "?budget=off", "reduce")
  // Nor the sky, which the test above sees running without it. Read once the
  // network is quiet, by when the loader would have mounted its canvas.
  await page.waitForLoadState("networkidle")
  await expect(page.locator("#showcase-bg canvas")).toHaveCount(0)
  const plates = page.locator(".plate")
  const count = await plates.count()
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i += 1) {
    await plates.nth(i).scrollIntoViewIfNeeded()
    await expect(plates.nth(i)).toHaveAttribute("data-shown", "poster")
    await expect(plates.nth(i)).toHaveAttribute("data-why", "reduced motion")
  }
  await expect(page.locator(".plate .live")).toHaveCount(0)
})

test("a device that draws slowly gets posters for the rest of the wall", async ({ page }) => {
  // Twenty times slower: on the box the budget was set on, even the cheapest
  // plate, melting at about 40 ms, then takes past the 600 ms a plate is allowed.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 20 })
  await withoutSky(page)
  await openIndex(page)

  const plates = page.locator(".plate")
  for (let i = 0; i < (await plates.count()); i += 1) {
    await plates.nth(i).scrollIntoViewIfNeeded()
    await expect(plates.nth(i)).toHaveAttribute("data-shown", /^(live|poster)$/, { timeout: 60_000 })
  }
  // Something was cut off by the budget, and nothing failed while it was.
  await expect(page.locator('.plate[data-why="slow"]').first()).toBeAttached()
  await expect(page.locator('.plate[data-why="failed"]')).toHaveCount(0)
})

test("the posters come back if the script that draws the plates never runs", async ({ page, problems }) => {
  // The page hides every poster before it paints, so that a drawn frame can
  // fade in where nothing was. If the module never arrives, that would leave a
  // wall of empty plates; the inline script that hid them brings them back.
  // That they are hidden in the first place is checked by the test above.
  await page.route(/\/_astro\/.*\.js$/, (route) => route.abort())
  await page.goto("/experiments/")

  await expect(page.locator("html")).not.toHaveClass(/\bplates\b/, { timeout: 10_000 })
  const poster = page.locator(".plate img").first()
  await expect.poll(() => poster.evaluate((img) => getComputedStyle(img).opacity)).toBe("1")

  // The aborted scripts, which are the point of this test, reported once as a
  // failed request and once by the console.
  const expected = /^(request failed: .*\/_astro\/|console\.error: Failed to load resource)/
  expect(problems.filter((problem) => !expected.test(problem))).toEqual([])
  problems.length = 0
})
