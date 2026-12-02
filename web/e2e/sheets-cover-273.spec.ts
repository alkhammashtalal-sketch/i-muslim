import { expect, test, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'

// Add-on 0072-add273 §4 on the phone (Talal 2 December 18:54 and 18:55, build 35): a move along «اختر تصميمك» in the
// cards sheet turned the name behind it, on iOS, where Chrome's touch did not. Whatever path a move takes to the page
// under a sheet, the page does not turn, and the sheet keeps its set:
//   - real touch drags across the page above the sheet, the sheet's head and the strip, both ways, while it is open: the
//     name stays;
//   - the same drag with the sheet closed still turns it (the rule takes nothing else away).
// The sheet's set held while it is open (CardsSheet.tsx `held`) is checked by worker/test/sheets-cover-273.test.ts: a name
// changed under the sheet can only come from a turn, which this rule now stops.
//   BASE_URL=http://localhost:5262 PROCESSED_DIR=<repo>/data/processed npx playwright test sheets-cover-273 --project=mobile
test.skip(!HAVE_ROWS, 'data/processed (the rows D1 is loaded from) is not in this tree (PROCESSED_DIR)')
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'checked on the phone')
test.describe.configure({ timeout: 180_000 })
test.beforeEach(({ page }) => workerRoutes(page, ['passage', 'hadith', 'adhkar', 'sura']))

const NAME = 44
const EPOCH = Date.parse('2026-10-22T09:00:00Z')

async function openName(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await namesRoute(page, { quoted: false })
  await page.clock.setFixedTime(new Date(EPOCH + (NAME - 1) * 86_400_000))
  await page.goto(`/today/name/${NAME}?lang=ar&theme=light`)
  await expect(page.getByTestId('name-day')).toBeVisible()
}
async function openSheet(page: Page) {
  await page.getByTestId('name-cards').click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
}
const nameN = (page: Page) => page.getByTestId('name-page').getAttribute('data-n')

/** A finger's drag across the screen at height `y` (real touch events, CDP): what WebKit gives the page is its business. */
async function drag(page: Page, y: number, dx: number) {
  const cdp = await page.context().newCDPSession(page)
  const x0 = 195 - dx / 2
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] })
  for (let k = 1; k <= 12; k++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (dx * k) / 12, y: y + k * 0.3 }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
  await page.waitForTimeout(800)
}

test('drags across everywhere while the cards sheet is open turn nothing (the page above it, the strip, the sheet); closed, a drag turns', async ({ page }) => {
  await openName(page)
  await openSheet(page)
  const line = await page.getByTestId('cards-count').textContent()
  const strip = (await page.getByTestId('cards-styles').boundingBox())!
  // above the sheet (the page shows there, under the dialog's backdrop), the sheet's head, the strip, both ways
  for (const y of [40, 120, strip.y + strip.height / 2]) for (const dx of [260, -260]) await drag(page, y, dx)
  expect(await nameN(page)).toBe(String(NAME))
  await expect(page.getByTestId('cards-count')).toHaveText(line!)
  // closed: the same drag on the page turns the name (the rule takes nothing else away)
  await page.locator('dialog.sheet[open] .sheet-head .icon-btn').first().click()
  await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  await drag(page, 400, 260)
  await expect.poll(() => nameN(page), { timeout: 10_000 }).not.toBe(String(NAME))
})
