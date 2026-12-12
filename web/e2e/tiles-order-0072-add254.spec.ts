import { expect, test, type Page } from '@playwright/test'
import { SHORTCUTS } from '../src/v2/daily/shortcuts/strings-shortcuts'
import { TODAY } from '../src/v2/daily/strings-today'

// The default order of the «يومك» tiles, add-on 0072-add254 §1 (Talal 26 November 11:55: «هذا هو الترتيب الأساسي …
// يبدأ بهو الله … وينتهي باللي أنا حاطه»): on a fresh install, in Arabic, English and Urdu, the twelve in Talal's order
// (the DOM order is the same in every language; the grid follows the direction, so the first tile is on the right in
// Arabic and Urdu and on the left in English), and a stored order shown as it is and never rewritten.
//   npm run build:native, then vite preview; BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/tiles-order-0072-add254.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

// Ramadan 1.4.0 (Talal 12 Dec 18:00, recs-1212 no. 11): «أهدافي» first of the first row.
const TALAL = ['goals', 'names', 'prayerLesson', 'wuduLesson', 'adhkar', 'qibla', 'tasbih', 'quran', 'times', 'calendar', 'mosques', 'ask']
const ORDER_KEY = 'muslim.shortcuts.order.v1'

async function open(page: Page, lang: string, stored?: string[]) {
  await page.clock.install({ time: new Date('2026-10-25T10:00:00+03:00') })
  await page.clock.resume()
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  // a fresh profile: only «ابدأ» pressed (playwright.config.ts WELCOMED), nothing else stored
  await page.addInitScript(
    ([key, order]) => {
      if (order && !sessionStorage.getItem('seeded')) {
        localStorage.setItem(key as string, order as string)
        sessionStorage.setItem('seeded', '1')
      }
    },
    [ORDER_KEY, stored ? JSON.stringify(stored) : null] as const,
  )
  await page.goto(`/?lang=${lang}`)
  await expect(page.getByTestId('shortcuts')).toBeVisible({ timeout: 30_000 })
}
const ids = (page: Page) => page.locator('[data-testid="shortcuts"] .sc-tile').evaluateAll((els) => els.map((e) => e.getAttribute('data-id')))

for (const lang of ['ar', 'en', 'ur'] as const)
  test(`a fresh install shows Talal's order (${lang})`, async ({ page }) => {
    await open(page, lang)
    expect(await page.evaluate((k) => localStorage.getItem(k), ORDER_KEY)).toBeNull()
    expect(await ids(page)).toEqual(TALAL)
    // the labels, in the language
    const t = TODAY[lang].tools
    const label = (id: string) => page.locator(`[data-testid="shortcuts"] .sc-tile[data-id="${id}"]`)
    await expect(label('names')).toContainText(t.names)
    await expect(label('wuduLesson')).toContainText(SHORTCUTS[lang].wuduLesson)
    await expect(label('ask')).toContainText(SHORTCUTS[lang].ask)
    if (lang === 'ar') {
      const labels = await page.locator('[data-testid="shortcuts"] .sc-tile').evaluateAll((els) => els.map((e) => (e.querySelector('.sc-label')?.textContent ?? '').replace(/\s+/g, ' ').trim()))
      expect(labels).toEqual(['أهدافي', 'هو الله', 'علّمني الصلاة', 'الوضوء', 'الأذكار', 'القبلة', 'المسبحة', 'القرآن', 'المواقيت', 'التقويم', 'المساجد', 'اسأل'])
    }
    // the layout follows the direction: «هو الله» starts the first row, on the right in ar/ur, on the left in en
    const a = (await label('names').boundingBox())!
    const b = (await label('prayerLesson').boundingBox())!
    expect(Math.abs(a.y - b.y)).toBeLessThan(2)
    if (lang === 'en') expect(a.x).toBeLessThan(b.x)
    else expect(a.x).toBeGreaterThan(b.x)
    // nothing is written by showing it
    expect(await page.evaluate((k) => localStorage.getItem(k), ORDER_KEY)).toBeNull()
  })

test('a stored order is shown as the reader kept it, but for «أهدافي» moved once to the first place, even the old default', async ({ page }) => {
  const old = ['prayerLesson', 'wuduLesson', 'names', 'tasbih', 'adhkar', 'quran', 'qibla', 'times', 'calendar', 'mosques', 'goals', 'ask']
  const moved = ['goals', ...old.filter((x) => x !== 'goals')]
  await open(page, 'ar', old)
  expect(await ids(page)).toEqual(moved)
  await page.reload()
  await expect(page.getByTestId('shortcuts')).toBeVisible()
  expect(await ids(page)).toEqual(moved)
  expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), ORDER_KEY))!)).toEqual(moved)
})

test('«إعادة الترتيب الافتراضي» gives Talal\'s order and clears the stored one', async ({ page }) => {
  await open(page, 'ar', ['ask', ...TALAL.slice(0, -1)])
  await page.getByTestId('shortcuts-arrange').click()
  await page.getByRole('button', { name: SHORTCUTS.ar.reset }).click()
  expect(await page.locator('.sc-row').evaluateAll((els) => els.map((e) => e.getAttribute('data-id')))).toEqual(TALAL)
  await page.getByTestId('shortcuts-arrange').click()
  expect(await ids(page)).toEqual(TALAL)
  expect(await page.evaluate((k) => localStorage.getItem(k), ORDER_KEY)).toBeNull()
})
