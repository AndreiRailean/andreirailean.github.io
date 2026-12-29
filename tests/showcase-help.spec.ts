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

test("a parameter in the list is a link that turns it on", async ({ page }) => {
  await openWall(page, "?idle=0")
  await page.keyboard.press("?")
  await page.getByRole("link", { name: "?shuffle", exact: true }).click()
  await page.waitForURL("**/showcase/?shuffle")
  await expect(page.locator("#showcase")).toHaveAttribute("data-state", "running")
})
