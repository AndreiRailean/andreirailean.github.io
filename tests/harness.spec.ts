import type { Page } from "@playwright/test"
import { expect, test } from "./support/experiment.ts"

/**
 * What the harness itself guarantees, checked rather than assumed.
 *
 * **Read the next paragraph before trusting this file.** What it asserts has not
 * changed; what it is *capable of catching* has, twice, and a docblock that
 * overstates a check is worse than no check — it reads as coverage.
 *
 * ## What it was
 *
 * The suite drove a dev server, and the dev toolbar is part of the dev server
 * rather than part of the site. It injected an `<astro-dev-toolbar>` and four
 * more `h1` elements into every page, so a `page.locator("h1")` on a note
 * resolved to Astro's audit panel as well as the note's own title. Three things
 * successively took that away:
 *
 * 1. The `noDevToolbar` fixture, which served the toolbar's module empty.
 * 2. `devToolbar: { enabled: false }` in `astro.config.mjs` (#170), so a server
 *    started from this checkout never served it at all.
 * 3. The suite moving to a **static build** served by `astro preview`. A build
 *    emits no toolbar under any configuration, because the toolbar is a thing
 *    the dev server injects and there is no dev server.
 *
 * The fixture is gone: its stated job was to cover a dev server *adopted* from
 * an older worktree, cut before the config option landed, and under preview
 * there is no adoption and no toolbar to adopt.
 *
 * ## What it is now
 *
 * **A revert detector, and nothing else.** Against a static build this asserts
 * the absence of something structurally impossible, so it cannot fail for the
 * reason it was written — there is no longer any mechanism by which a toolbar
 * could reach these pages while the suite is configured as it is.
 *
 * That is still worth keeping, for the one failure it *can* see: the day anyone
 * points the suite back at `astro dev`, this is what goes red. It is cheap, it
 * names the thing that would break, and the alternative — deleting it — would
 * mean the revert lands silently and gets diagnosed from a `page.locator("h1")`
 * returning Astro's audit panel, which is how an afternoon went the first time.
 *
 * So: do not read a green run here as evidence that toolbar suppression works.
 * Read it as evidence that the suite is still on a build.
 */
test("no dev toolbar reaches the pages under test", async ({ page }) => {
  await page.goto("/experiments/")
  await expect(page.locator("astro-dev-toolbar")).toHaveCount(0)

  // The element is the visible half. The module also styles and measures the
  // page, so the check that matters is that it never ran.
  expect(await page.evaluate(() => "__astro_dev_toolbar_ready__" in window)).toBe(false)
  await expect(page.locator("#dev-toolbar-root")).toHaveCount(0)
})

/**
 * Only the public site reports to analytics, and no test traffic reaches it.
 *
 * Previews, the copies at home and this suite serve the same production build as
 * the public site, so `GoogleAnalytics.astro` decides in the page, by address.
 * Either mistake is silent: a public site that stopped loading it records
 * nothing, as it did for a year, and a preview that loads it is counted as a
 * reader. So the public address and the `?analytics=1` flag are checked for its
 * presence, and the address the suite is served from for its absence. The
 * decision is made while the head is parsed, so once `goto` returns, a page that
 * was going to ask has asked.
 *
 * The `noAnalytics` fixture in `tests/support/experiment.ts` fulfils the
 * requests with a 204 so nothing leaves the box.
 *
 * ## Why this counts fulfilments rather than absence of failures
 *
 * The first version of this test watched for `requestfailed` and asserted there
 * were none. **It passed with the matcher deliberately broken**, which is how it
 * was caught: a request that is allowed through is still in flight when the test
 * ends, so there is nothing to fail yet. Absence of a failure was measuring the
 * test's own length. What the route *fulfilled* cannot be faked by timing: if its
 * matcher stops matching, that is the number that goes to nothing.
 */
const analyticsRequests = (page: Page) => {
  const attempted: string[] = []
  page.on("request", (request) => {
    if (/googletagmanager|google-analytics/.test(request.url())) attempted.push(request.url())
  })
  return attempted
}

test("the public address loads analytics", async ({ page, baseURL, noAnalytics }) => {
  const attempted = analyticsRequests(page)
  // This build, at the public address: every request to it is answered here.
  await page.route("https://www.andrei.md/**", async (route) => {
    const { pathname, search } = new URL(route.request().url())
    await route.fulfill({ response: await route.fetch({ url: new URL(pathname + search, baseURL).href }) })
  })
  await page.goto("https://www.andrei.md/")

  expect(attempted.length, "the public site would record no visits").toBeGreaterThan(0)
  expect(noAnalytics.length, "the noAnalytics fixture let the requests through to Google").toBeGreaterThan(0)
})

test("any other address loads analytics only when asked with ?analytics=1", async ({ page, noAnalytics }) => {
  const attempted = analyticsRequests(page)
  await page.goto("/")
  expect(attempted, "a preview would be counted as a reader").toEqual([])

  await page.goto("/?analytics=1")
  expect(attempted.length, "the flag for testing the integration does nothing").toBeGreaterThan(0)
  expect(noAnalytics.length, "the noAnalytics fixture let the requests through to Google").toBeGreaterThan(0)
})

/**
 * Which cancelled requests the `problems` fixture reports.
 *
 * From Playwright 1.65 (Chromium 158), a load still in flight when its frame
 * navigates or is removed fires `requestfailed` with `net::ERR_ABORTED`. That
 * is the page leaving, not the page failing, and reporting it failed six of
 * twenty tests in `reel.spec.ts` and `theme.spec.ts`. These tests pin both
 * sides of the line: the abort the page walked away from is excused, and an
 * abort on a page that is still there is still reported.
 *
 * Each holds a request open with a route that never answers, so the abort is
 * certain rather than a race against a fast static server, and each checks
 * that the abort actually happened. Without that, a quiet `problems` would
 * pass just as well when nothing was cancelled at all.
 */
const HELD = "/held-for-the-harness.js"

test("a load its page navigated away from is not a problem", async ({ page, problems }) => {
  const aborted: string[] = []
  page.on("requestfailed", (request) => {
    if (request.url().endsWith(HELD)) aborted.push(request.failure()?.errorText ?? "")
  })
  const held = new Promise<void>((resolve) =>
    page.route(`**${HELD}`, () => {
      resolve()
      // Never answered: the navigation below is what ends it.
    }),
  )
  await page.goto("/experiments/")
  await page.evaluate((url) => {
    const script = document.createElement("script")
    script.src = url
    document.head.append(script)
  }, HELD)
  await held

  await page.goto("/")
  await expect.poll(() => aborted).toEqual(["net::ERR_ABORTED"])
  expect(problems).toEqual([])
})

test("a load its frame was removed from is not a problem", async ({ page, problems }) => {
  const aborted: string[] = []
  page.on("requestfailed", (request) => {
    if (request.url().endsWith(HELD)) aborted.push(request.failure()?.errorText ?? "")
  })
  const held = new Promise<void>((resolve) => page.route(`**${HELD}`, () => resolve()))
  await page.goto("/experiments/")
  await page.evaluate((url) => {
    const frame = document.createElement("iframe")
    frame.srcdoc = `<script src="${url}"></script>`
    frame.id = "harness-frame"
    document.body.append(frame)
  }, HELD)
  await held

  await page.evaluate(() => document.getElementById("harness-frame")!.remove())
  await expect.poll(() => aborted).toEqual(["net::ERR_ABORTED"])
  expect(problems).toEqual([])
})

test("an abort on a page that is still there is still a problem", async ({ page, problems }) => {
  await page.route(`**${HELD}`, (route) => route.abort("aborted"))
  await page.goto("/experiments/")
  await page.evaluate((url) => fetch(url).catch(() => undefined), HELD)

  await expect
    .poll(() => problems.filter((problem) => problem.includes(HELD)))
    .toEqual([expect.stringContaining("net::ERR_ABORTED")])
  problems.length = 0
})

test("a same-document navigation does not excuse an abort", async ({ page, problems }) => {
  // `replaceState` and `pushState` fire `framenavigated` without the page
  // leaving: the kit's controls and the showcase wall call them on every
  // change, so an excuse keyed on that event would excuse almost anything.
  await page.route(`**${HELD}`, (route) => route.abort("aborted"))
  await page.goto("/experiments/")
  await page.evaluate((url) => fetch(url).catch(() => undefined), HELD)
  await expect.poll(() => problems.filter((problem) => problem.includes(HELD)).length).toBe(1)

  await page.evaluate(() => history.replaceState(null, "", "#moved"))
  await page.evaluate(() => history.pushState(null, "", "?moved=1"))
  await page.waitForTimeout(200)
  expect(problems.filter((problem) => problem.includes(HELD))).toEqual([expect.stringContaining("net::ERR_ABORTED")])
  problems.length = 0
})

test("a navigation long after an abort does not excuse it", async ({ page, problems }) => {
  await page.route(`**${HELD}`, (route) => route.abort("aborted"))
  await page.goto("/experiments/")
  await page.evaluate((url) => fetch(url).catch(() => undefined), HELD)
  await expect.poll(() => problems.filter((problem) => problem.includes(HELD)).length).toBe(1)

  await page.waitForTimeout(1_500)
  await page.goto("/")
  expect(problems.filter((problem) => problem.includes(HELD))).toEqual([expect.stringContaining("net::ERR_ABORTED")])
  problems.length = 0
})

test("a load cancelled by its iframe navigating is not a problem, even before the new document arrives", async ({
  page,
  problems,
}) => {
  const aborted: string[] = []
  page.on("requestfailed", (request) => {
    if (request.url().endsWith(HELD)) aborted.push(request.failure()?.errorText ?? "")
  })
  const held = new Promise<void>((resolve) => page.route(`**${HELD}`, () => resolve()))
  // The frame's next document is held too, so the check below runs in the gap
  // between the abort and the new document's arrival.
  await page.route("**/held-next-document.html", () => undefined)
  await page.goto("/experiments/")
  await page.evaluate((url) => {
    const frame = document.createElement("iframe")
    frame.srcdoc = `<script src="${url}"></script>`
    frame.id = "harness-frame"
    document.body.append(frame)
  }, HELD)
  await held

  await page.evaluate(() => {
    const frame = document.getElementById("harness-frame") as HTMLIFrameElement
    frame.contentWindow!.location.href = `${location.origin}/held-next-document.html`
  })
  await expect.poll(() => aborted).toEqual(["net::ERR_ABORTED"])
  await expect.poll(() => problems).toEqual([])
})

test("a frame's own document, aborted, is still a problem", async ({ page, problems }) => {
  // A navigation request counts as the frame leaving its old document, so it
  // must not also count as an excuse for itself.
  await page.route("**/aborted-document.html", (route) => route.abort("aborted"))
  await page.goto("/experiments/")
  await page.evaluate(() => {
    const frame = document.createElement("iframe")
    frame.src = "/aborted-document.html"
    document.body.append(frame)
  })

  await expect
    .poll(() => problems.filter((problem) => problem.includes("aborted-document")))
    .toEqual([expect.stringContaining("net::ERR_ABORTED")])
  await page.waitForTimeout(200)
  expect(problems.filter((problem) => problem.includes("aborted-document"))).toHaveLength(1)
  problems.length = 0
})

test("a load the old page asks for while it is already leaving is not a problem", async ({ page, problems }) => {
  // The old document keeps running between the navigation request going out
  // and the new document committing, and what it asks for in that gap is
  // cancelled with it. The index's sky did exactly this, in 2 of 10 runs.
  const aborted: string[] = []
  page.on("requestfailed", (request) => {
    if (request.url().endsWith(HELD)) aborted.push(request.failure()?.errorText ?? "")
  })
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route("**/held-next-page.html", async (route) => {
    await released
    await route.fulfill({ contentType: "text/html", body: "<p>next</p>" })
  })
  const held = new Promise<void>((resolve) => page.route(`**${HELD}`, () => resolve()))
  await page.goto("/experiments/")

  // One script in the page, because `page.evaluate` waits while a navigation
  // is pending: the old document starts leaving, then asks for more.
  const leaving = page.waitForRequest("**/held-next-page.html")
  await page.evaluate((url) => {
    setTimeout(() => {
      location.href = "/held-next-page.html"
      setTimeout(() => {
        const script = document.createElement("script")
        script.src = url
        document.head.append(script)
      }, 100)
    })
  }, HELD)
  await leaving
  await held
  release()

  await page.waitForURL("**/held-next-page.html")
  await expect.poll(() => aborted).toEqual(["net::ERR_ABORTED"])
  expect(problems).toEqual([])
})

test("after a navigation fails, the page that stayed still has its aborts reported", async ({ page, problems }) => {
  // `aborted`, not `failed`: a navigation that fails any other way commits
  // Chromium's own error page, so the page would not have stayed.
  await page.route("**/failed-next-page.html", (route) => route.abort("aborted"))
  await page.route(`**${HELD}`, (route) => route.abort("aborted"))
  await page.goto("/experiments/")

  const failed = page.waitForEvent("requestfailed", (request) => request.url().endsWith("/failed-next-page.html"))
  await page.evaluate(() => setTimeout(() => (location.href = "/failed-next-page.html")))
  await failed
  await page.evaluate((url) => fetch(url).catch(() => undefined), HELD)

  await expect
    .poll(() => problems.filter((problem) => problem.includes(HELD)))
    .toEqual([expect.stringContaining("net::ERR_ABORTED")])
  problems.length = 0
})
