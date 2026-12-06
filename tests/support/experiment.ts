import { mkdirSync } from "node:fs"
import { test as base, expect, type Frame, type JSHandle, type Page, type Request } from "@playwright/test"

/**
 * Opening an experiment page and driving its console API.
 *
 * `src/experiments/AGENTS.md` says every piece exposes `window.experiment`
 * because anything behind a click is invisible to a headless check otherwise.
 * This is the other half of that: the thing that reaches it, so no task has to
 * hand-roll a CDP harness again.
 *
 * Deliberately generic and deliberately thin. It knows nothing about any one
 * piece — no settle threshold, no stats shape, no debug overlay. Per ADR-0002
 * that knowledge stays in the experiment's own spec until a second and a third
 * piece show what is actually common.
 */

/** Stills land here. Gitignored. Read them; nothing compares them. */
const SHOT_DIR = ".scratch/shots"

/**
 * The minimum surface `src/experiments/AGENTS.md` requires of every piece.
 *
 * Not a union of the real APIs, for the same reason `window.experiment` is typed
 * `unknown` — see `src/experiments/window.d.ts`. A spec passes its own
 * experiment's `ExperimentApi` as the type argument and gets the real thing.
 *
 * Settings values are `unknown` rather than `number`: the first version of this
 * said `number`, which was Dangler's shape mistaken for the section's. Starry
 * Night has a `mode` and an `invert`, and would not fit.
 */
export type BaseApi = {
  get: () => Record<string, unknown>
  set: (patch: Record<string, never>) => Record<string, unknown>
  preset: (which: number | string) => Record<string, unknown>
  /**
   * The preset names, in keyboard order.
   *
   * Part of the minimum surface since the gallery's interactive view arrived:
   * a swipe through the presets has to be able to say what it landed on, and it
   * reaches every piece through this handle and nothing else.
   */
  presets: () => string[]
  /**
   * Hold the piece where it is, or let it run on. Omit to toggle.
   *
   * Minimum surface for the same reason as `presets()`: a tap in the interactive
   * view holds the piece, and the gallery reaches every piece through this
   * handle and nothing else.
   */
  pause: (held?: boolean) => boolean
  /**
   * What scene an address describes, as a plain object.
   *
   * Part of the minimum surface since addresses became opaque — see
   * `src/experiments/docs/adr/20260906-an-address-is-packed-not-readable.md`.
   * A packed address cannot be read by looking at it, so anything that wants to
   * know what a link says has to ask the piece.
   */
  decode: (address?: string) => Record<string, unknown>
  panel: (open?: boolean) => boolean
  idle: (force?: boolean | null) => void
}

export type OpenOptions = {
  /**
   * Settings, carried in the query string exactly as a shared URL would carry
   * them. Going through the URL rather than through `set()` after load means a
   * test exercises the same path a person sharing a link does.
   */
  settings?: Record<string, number | string>
  /**
   * Non-setting query params — the `?panel=1` / `?debug=1` escape hatches that
   * exist for tools which cannot evaluate JS. We can, so prefer the API; this is
   * for when the state at *load* is the thing under test.
   */
  query?: Record<string, string>
  /** Pin the chrome shown or hidden. Omit to leave the idle timer alone. */
  idle?: boolean
  /**
   * Emulate `prefers-reduced-motion: reduce`. A real code path, not a courtesy:
   * it pins the motion settings to 0 and the loop parks itself.
   *
   * Omitting it pins `no-preference` rather than leaving the browser's default,
   * which differs between the system Chromium and Playwright's headless shell.
   */
  reducedMotion?: boolean
}

export type Experiment<Api> = {
  page: Page
  /**
   * Run something against `window.experiment`, with the real API's types.
   *
   * The callback is serialised and run inside the page, so **nothing from the
   * test's scope comes with it** — a closure over a local variable throws
   * `ReferenceError` in the browser. Destructuring is how that boundary stays
   * visible: everything the callback needs arrives through its one parameter,
   * with values from the test passed as `arg`.
   *
   *     await experiment.api(({ api }) => api.settle())
   *     await experiment.api(({ api, arg }) => api.set({ strands: arg }), 8)
   */
  api: <T, Arg = undefined>(fn: (handle: { api: Api; arg: Arg }) => T | Promise<T>, arg?: Arg) => Promise<T>
  /** Write a still into `.scratch/shots/` and attach it to the report. */
  shot: (name: string) => Promise<string>
}

/**
 * Everything the page complained about, collected from before the first
 * navigation so a module that fails to load is caught rather than merely
 * producing a blank canvas.
 *
 * Auto-used, and a non-empty list fails the test on teardown. A test that means
 * to provoke an error asserts on the contents and then empties the array —
 * `problems.length = 0` — to say so out loud.
 */
export const test = base.extend<{ problems: string[]; noAnalytics: string[] }>({
  /**
   * No analytics beacon leaves this machine.
   *
   * **This fixture exists because the suite moved onto a static build**, and it
   * is the change earning its keep on the first run. `GoogleAnalytics.astro`
   * gates itself on `import.meta.env.PROD`, so `astro dev` never loaded it and
   * nothing here ever saw it. A build does load it, and the suite immediately
   * started talking to Google on every page that has a footer.
   *
   * Two separate problems, and the second is the one that matters:
   *
   * 1. **It is flaky.** The beacon is a network round trip from a sandboxed
   *    box, so it fails or does not depending on the network and on whether the
   *    page outlived it. It took down exactly one test out of 177 —
   *    `showcase.spec.ts` — which is the signature of a race rather than a rule.
   * 2. **It was reporting test traffic as real traffic.** Every `page.goto("/")`
   *    in this suite is a `page_view` against the live property. Nobody would
   *    choose that, and nothing would have said it was happening.
   *
   * Fulfilled with `204` rather than aborted, for the same reason the dev
   * toolbar's module used to be served empty: an abort surfaces as a failed
   * request, and the `problems` fixture below would rightly fail the test for
   * it. A 204 is what a beacon endpoint answers anyway.
   *
   * Both hosts are listed because they are two different steps — the tag
   * manager serves the script, the analytics host takes the measurement — and
   * blocking only the first leaves the second reachable the moment anything
   * caches or inlines the script.
   *
   * **It hands back what it actually intercepted**, and that is not a
   * convenience. The first version of the test guarding this asserted that no
   * analytics request *failed*, which passed with the matcher deliberately
   * broken: a request allowed through is still in flight when the test ends, so
   * there is nothing to observe. A blocker that matches nothing looks exactly
   * like a blocker that works. Counting fulfilments is the reading that cannot
   * be faked by timing — see `tests/harness.spec.ts`.
   */
  noAnalytics: [
    async ({ page }, use) => {
      const intercepted: string[] = []
      // A RegExp rather than a glob. Playwright's globs are matched against the
      // whole URL including the scheme, and a pattern that has to cross `://`
      // is one that silently matches nothing — which for a *blocker* looks
      // exactly like working.
      await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => {
        intercepted.push(route.request().url())
        return route.fulfill({ status: 204, body: "" })
      })
      await use(intercepted)
    },
    { auto: true },
  ],

  problems: [
    async ({ page }, use, testInfo) => {
      const problems: string[] = []
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(`console.error: ${message.text()}`)
      })
      page.on("pageerror", (error) => problems.push(`uncaught: ${error.message}`))

      // **A request the page itself walked away from is not a problem.** From
      // Playwright 1.65 (Chromium 158) a load still in flight when its frame
      // navigates or is removed reports `requestfailed` with
      // `net::ERR_ABORTED`; 1.64 reported nothing. reel.spec.ts swaps pieces
      // in and out mid-load, so six of its and theme.spec.ts's twenty tests
      // failed on loads nobody wanted any more.
      //
      // The abort arrives *before* the frame's `framenavigated` or
      // `framedetached`, so it cannot be judged when it arrives. It is
      // reported at once, as any failure is, and withdrawn if the frame that
      // asked for it then moves on: navigates to a later document than the
      // one that made the request, or is removed. An abort on a page that
      // stays, the case that means something broke, is never withdrawn.
      const documents = new WeakMap<Frame, number>()
      const issuedIn = new WeakMap<Request, number>()
      const pending: { problem: string; frame: Frame; issued: number }[] = []
      const withdraw = (leaving: (entry: (typeof pending)[number]) => boolean) => {
        for (const entry of pending.filter(leaving)) {
          pending.splice(pending.indexOf(entry), 1)
          const at = problems.indexOf(entry.problem)
          if (at >= 0) problems.splice(at, 1)
        }
      }
      page.on("request", (request) => {
        const frame = frameOf(request)
        if (frame) issuedIn.set(request, documents.get(frame) ?? 0)
      })
      page.on("framenavigated", (frame) => {
        const now = (documents.get(frame) ?? 0) + 1
        documents.set(frame, now)
        withdraw((entry) => entry.frame === frame && entry.issued < now)
      })
      page.on("framedetached", (frame) => withdraw((entry) => entry.frame === frame))
      page.on("requestfailed", (request) => {
        const errorText = request.failure()?.errorText ?? "unknown"
        const problem = `request failed: ${request.url()} (${errorText})`
        problems.push(problem)
        const frame = frameOf(request)
        const issued = issuedIn.get(request)
        if (errorText !== "net::ERR_ABORTED" || !frame || issued === undefined) return
        // Already gone by the time the abort arrived: nothing to wait for.
        if (frame.isDetached() || (documents.get(frame) ?? 0) > issued) problems.pop()
        else pending.push({ problem, frame, issued })
      })

      await use(problems)

      // Only when the test would otherwise have passed: a test that already
      // failed has a better error than this one.
      if (testInfo.status === testInfo.expectedStatus && problems.length > 0) {
        throw new Error(`The page reported ${problems.length} problem(s):\n  ${problems.join("\n  ")}`)
      }
    },
    { auto: true },
  ],
})

export { expect }

export async function openExperiment<Api extends BaseApi>(
  page: Page,
  slug: string,
  options: OpenOptions = {},
): Promise<Experiment<Api>> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(options.settings ?? {})) params.set(key, String(value))
  for (const [key, value] of Object.entries(options.query ?? {})) params.set(key, value)

  // Always pinned, never inherited, and before the navigation or it has no
  // effect. `chrome-headless-shell` — what Playwright's own download launches —
  // reports `prefers-reduced-motion: reduce` where the system Chromium reports
  // no preference. A piece that honours the preference then pins every motion
  // setting to 0 and parks its loop, so a test asserting that something moves
  // passes locally and fails in CI.
  await page.emulateMedia({ reducedMotion: options.reducedMotion ? "reduce" : "no-preference" })

  const query = params.toString()
  await page.goto(`/experiments/${slug}/${query ? `?${query}` : ""}`)

  // The piece is a module script, so it arrives after the document does.
  await page.waitForFunction(() => Boolean(window.experiment), undefined, { timeout: 15_000 })

  const experiment: Experiment<Api> = {
    page,
    api: (fn, arg) => callApi(page, fn, arg as never),
    shot: (name) => shot(page, `${slug}-${name}`),
  }

  if (options.idle !== undefined) await experiment.api(({ api, arg }) => api.idle(arg), options.idle)

  return experiment
}

export async function callApi<Api, Arg, T>(
  page: Page,
  fn: (handle: { api: Api; arg: Arg }) => T | Promise<T>,
  arg: Arg,
): Promise<T> {
  // A fresh handle per call, so this keeps working across a navigation — which
  // the query-string round-trip test depends on.
  const handle = (await page.evaluateHandle(() => {
    const api = window.experiment
    if (!api) throw new Error("window.experiment is missing — did the piece's module fail to load?")
    return api
  })) as JSHandle<Api>

  try {
    // Playwright transfers handles nested inside a plain object, so the API
    // arrives as the live in-page object and `arg` as serialised data. The cast
    // is because Playwright's `Unboxed<Arg>` cannot be proved equal to `Arg`
    // for a type variable; the public signature above is the checked one.
    return await page.evaluate(fn as never, { api: handle, arg })
  } finally {
    await handle.dispose()
  }
}

async function shot(page: Page, name: string): Promise<string> {
  mkdirSync(SHOT_DIR, { recursive: true })
  const path = `${SHOT_DIR}/${name}.png`
  await page.screenshot({ path })
  await test.info().attach(name, { path, contentType: "image/png" })
  return path
}

/** The frame that asked for `request`, or null for a service worker's, which has none. */
function frameOf(request: Request): Frame | null {
  try {
    return request.frame()
  } catch {
    return null
  }
}
