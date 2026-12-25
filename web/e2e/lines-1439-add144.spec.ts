import { expect, test, type Page } from '@playwright/test'
import { fontsHere, installPrints, routeCdn, routeSync } from './helpers/packages'

// The 1439 print on its printed lines (add-on 0072-add144 §1): QF's words and V4 glyphs, QUL's 1441 lines
// (web/src/quran/mushaf/lines-1439.ts). As reader-build-0072.spec.ts, on the vite dev server with the page fonts in
// web/public (scripts/qf/mushaf-assets.mjs) and the pages' words from the layouts saved on this Mac (helpers/packages.ts):
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5231 --strictPort
//   BASE_URL=http://localhost:5231 npx playwright test e2e/lines-1439-add144.spec.ts --project mobile
// SHOTS=<folder> [LINE_PAGES=7,226,…] also saves each page's picture (the report's before and after).
test.skip(!fontsHere, 'needs the page fonts and the Complex materials (node scripts/qf/mushaf-assets.mjs) and the Uthmanic layer')
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS

test.beforeEach(async ({ page }) => {
  test.setTimeout(240_000)
  await routeCdn(page)
  await routeSync(page, 'off')
  await page.goto('/quran?lang=ar')
  const views = await installPrints(page, ['v4'])
  expect(views.map((v) => v.status)).toEqual(['ready'])
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('imuslim.reader.v1') ?? '{}')
    localStorage.setItem('imuslim.reader.v1', JSON.stringify({ ...p, edition: 'v4' }))
  })
})
async function open(page: Page, n: number) {
  await page.goto(`/quran/page/${n}`)
  await expect(page.getByTestId('mushaf-reader')).toBeVisible()
  await expect(page.locator(`section.mp[data-page="${n}"] .mw`).first()).toBeVisible({ timeout: 30_000 })
}
const line = (page: Page, n: number, l: number) => page.locator(`section.mp[data-page="${n}"] .mp-line[data-line="${l}"]`)
const at = async (page: Page, n: number, l: number, which: 'first' | 'last') => {
  const items = line(page, n, l).locator(':scope > .mw, :scope > .mw-end')
  const el = which === 'first' ? items.first() : items.last()
  return el.evaluate((x) => ({ end: x.classList.contains('mw-end'), s: Number(x.getAttribute('data-s')), a: Number(x.getAttribute('data-a')), p: Number(x.getAttribute('data-p') ?? 0) }))
}

test('page 7: line 11 ends with the end mark of 2:45 and line 12 starts with 2:46, as printed', async ({ page }) => {
  await open(page, 7)
  expect(await at(page, 7, 11, 'last')).toEqual({ end: true, s: 2, a: 45, p: 0 })
  expect(await at(page, 7, 12, 'first')).toEqual({ end: false, s: 2, a: 46, p: 1 })
  await expect(page.locator('section.mp[data-page="7"] .mp-line')).toHaveCount(15)
})

test('no line of pages 7, 8, 400 starts with an end mark', async ({ page }) => {
  for (const n of [7, 8, 400]) {
    await open(page, n)
    for (let l = 1; l <= 15; l++) {
      if (!(await line(page, n, l).locator(':scope > .mw, :scope > .mw-end').count())) continue
      expect((await at(page, n, l, 'first')).end, `page ${n} line ${l}`).toBe(false)
    }
  }
})

test('page 254: 13:37 «بعد» ends line 6 and «ما» starts line 7, as printed (accepted-diffs row 4 split)', async ({ page }) => {
  await open(page, 254)
  expect(await at(page, 254, 6, 'last')).toEqual({ end: false, s: 13, a: 37, p: 8 })
  expect(await at(page, 254, 7, 'first')).toEqual({ end: false, s: 13, a: 37, p: 9 })
})

test('page 92: 4:91 «كل ما» ends line 12 and line 13 starts with «ردوا», as printed', async ({ page }) => {
  await open(page, 92)
  expect(await at(page, 92, 12, 'last')).toMatchObject({ end: false, s: 4, a: 91, p: 9 })
  expect(await at(page, 92, 13, 'first')).toMatchObject({ end: false, s: 4, a: 91, p: 10 })
})

test('the pictures of the report', async ({ page }) => {
  test.skip(!SHOTS, 'SHOTS not set')
  const pages = (process.env.LINE_PAGES ?? '7,92,226,254,311,341,367,400,454,525').split(',').map(Number)
  for (const n of pages) {
    // The page in its glyphs, or (a page the reader cannot vouch for, as 254 before add144) the Complex's text.
    await page.goto(`/quran/page/${n}`)
    await expect(page.locator(`section.mp[data-page="${n}"] .mw, section.mp[data-page="${n}"] .mp-fallback`).first()).toBeVisible({ timeout: 30_000 })
    await page.waitForTimeout(400)
    await page.locator(`section.mp[data-page="${n}"]`).screenshot({ path: `${SHOTS}/p${n}.png` })
  }
})
