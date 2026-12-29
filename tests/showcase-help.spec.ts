import type { Page } from "@playwright/test"
import { expect, test } from "./support/experiment.ts"
import { WALL } from "@/showcase/wall"

/**
 * The help overlay: opened by `?` or its button, and in charge of the input
 * while it is up. What it lists is `tests/unit/showcase-help.test.ts`'s.
 */

type WallWindow = { showcaseWall?: { at: () => number } }
const index = (page: Page) => page.evaluate(() => (window as unknown as WallWindow).showcaseWall!.at())

async function openWall(page: Page, query = "") {
  await page.goto(`/showcase/${WALL[0]!.id}/${query}`)
  await expect(page.locator("#showcase")).toHaveAttribute("data-state", "running")
}

test("`?` opens the help and closes it, and Escape closes it too", async ({ page }) => {
  await openWall(page, "?idle=0")
  const help = page.locator("dialog.help")
  await expect(help).toBeHidden()

  await page.keyboard.press("?")
  await expect(help).toBeVisible()
  await page.keyboard.press("?")
  await expect(help).toBeHidden()

  await page.keyboard.press("?")
  await expect(help).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(help).toBeHidden()
})

test("the button opens it, and a click outside closes it without holding the piece", async ({ page }) => {
  await openWall(page, "?idle=0")
  const help = page.locator("dialog.help")

  await page.locator("[data-help-toggle]").click()
  await expect(help).toBeVisible()

  await page.mouse.click(5, 450)
  await expect(help).toBeHidden()
  await expect(page.locator("#showcase")).toHaveAttribute("data-paused", "false")

  // The presence: the same click with nothing open does hold it.
  await page.mouse.click(5, 450)
  await expect(page.locator("#showcase")).toHaveAttribute("data-paused", "true")
})

test("the keys leave the wall alone under the help, and move it again after", async ({ page }) => {
  await openWall(page, "?idle=0")
  await page.keyboard.press("?")
  await expect(page.locator("dialog.help")).toBeVisible()
  await page.keyboard.press("ArrowDown")
  expect(await index(page)).toBe(0)

  await page.keyboard.press("?")
  await page.keyboard.press("ArrowDown")
  expect(await index(page)).toBe(1)
})

test("the wheel leaves the wall alone under the help, and moves it again after", async ({ page }) => {
  await openWall(page, "?idle=0")
  await page.mouse.move(640, 450)
  await page.keyboard.press("?")
  await expect(page.locator("dialog.help")).toBeVisible()
  await page.mouse.wheel(0, 200)
  // The wheel arrives on its own time, so give it some before denying it.
  await page.waitForTimeout(500)
  expect(await index(page)).toBe(0)

  await page.keyboard.press("?")
  await page.mouse.wheel(0, 200)
  await expect.poll(() => index(page)).toBe(1)
})

test("reading it does not count as leaving", async ({ page }) => {
  await openWall(page)
  const root = page.locator("#showcase")
  await page.keyboard.press("?")

  // Past `IDLE_MS` with nothing moving, and then the presence: closed, it goes.
  await page.waitForTimeout(4000)
  await expect(root).toHaveAttribute("data-idle", "false")
  await page.keyboard.press("?")
  await expect(root).toHaveAttribute("data-idle", "true", { timeout: 4000 })
})

test("closed under a cursor resting on its button, the button stays to be pressed again", async ({ page }) => {
  await openWall(page)
  const help = page.locator("dialog.help")
  // By hand, because the furniture may have faded on a slow machine and
  // `click()` waits for a target rather than moving to wake it. The first move
  // wakes it, the second comes to rest.
  const box = (await page.locator("[data-help-toggle]").boundingBox())!
  await page.mouse.move(640, 450)
  await expect(page.locator("#showcase")).toHaveAttribute("data-idle", "false")
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.up()
  await expect(help).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(help).toBeHidden()

  // Past `IDLE_MS`. Faded, the button takes no clicks and the next one would
  // land on the piece and hold it.
  await page.waitForTimeout(3500)
  await page.mouse.down()
  await page.mouse.up()
  await expect(help).toBeVisible()
  await expect(page.locator("#showcase")).toHaveAttribute("data-paused", "false")
})

test("Enter dismisses it rather than following the first link", async ({ page }) => {
  await openWall(page, "?idle=0")
  const before = page.url()
  await page.keyboard.press("?")
  await expect(page.locator("dialog.help")).toBeVisible()
  await page.keyboard.press("Enter")
  await expect(page.locator("dialog.help")).toBeHidden()
  expect(page.url()).toBe(before)
})

test("a drag that starts in the list and ends outside it does not close it", async ({ page }) => {
  await openWall(page, "?idle=0")
  await page.keyboard.press("?")
  const help = page.locator("dialog.help")
  await help.getByText("Last scene").hover()
  await page.mouse.down()
  await page.mouse.move(5, 450, { steps: 5 })
  await page.mouse.up()
  // Closing is synchronous with the click, so a beat is enough to have seen it.
  await page.waitForTimeout(200)
  await expect(help).toBeVisible()
})

test("holding `?` down opens it once rather than flickering", async ({ page }) => {
  await openWall(page, "?idle=0")
  // The second `down` with no `up` between is a repeat, as a held key sends.
  await page.keyboard.down("?")
  await page.keyboard.down("?")
  await expect(page.locator("dialog.help")).toBeVisible()
  await page.keyboard.up("?")
})

test("leaving fullscreen closes it, since the browser keeps that Escape for itself", async ({ page }) => {
  await openWall(page, "?idle=0")
  await page.keyboard.press("f")
  await expect(page.locator("#showcase")).toHaveAttribute("data-fullscreen", "true")
  await page.keyboard.press("?")
  await expect(page.locator("dialog.help")).toBeVisible()

  // Not by pressing Escape: a headless browser hands that to the page, where a
  // real window leaves fullscreen with it.
  await page.evaluate(() => document.exitFullscreen())
  await expect(page.locator("#showcase")).toHaveAttribute("data-fullscreen", "false")
  await expect(page.locator("dialog.help")).toBeHidden()
})

test("a parameter in the list is a link that turns it on", async ({ page }) => {
  await openWall(page, "?idle=0")
  await page.keyboard.press("?")
  await page.getByRole("link", { name: "?shuffle", exact: true }).click()
  await page.waitForURL("**/showcase/?shuffle")
  await expect(page.locator("#showcase")).toHaveAttribute("data-state", "running")
})
