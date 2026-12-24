import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { MONTH } from '../src/v2/daily/month/strings-month'

// add-on 0072-add287 §1: the approved 1.3.2 work rescued onto release-134 (branch rescue287), at 390 px.
// - «جدول مواقيت الشهر» at /today/month (scope-1.3.2 row 2.5, add68 §2; r132-month 71615251b): opened from the times
//   screen; a civil month of rows with today marked, the Hijri span, previous/next month, the share image.
// - zh and ja Hijri month names (row 2.1, decision 443; r132-ui c25b89c65): the times screen writes the month's name,
//   not CLDR's number («6 1448»).
// - City names in the interface language (row 2.3, decision 443; r132-ui 3fd3bfb64): Riyadh picked in English is
//   «利雅德» in the Chinese interface.
// SHOTS_DIR (default relay/w1/0072-review-queue/r286/rescue) takes a screenshot of each.
//   cd web && BASE_URL=http://localhost:5241 npx playwright test e2e/rescue-287.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })

const ROOT = path.resolve(import.meta.dirname, '../..')
const SHOTS = process.env.SHOTS_DIR ?? path.join(ROOT, 'relay/w1/0072-review-queue/r286/rescue')
const RIYADH_EN = { lat: 24.688, lng: 46.722, timeZone: 'Asia/Riyadh', name: 'Riyadh', nameLang: 'en', source: 'city', country: 'SA' }

async function at(page: Page, place: object | null = RIYADH_EN) {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00+03:00'))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0 } }))
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  if (place) await page.addInitScript((p) => localStorage.setItem('muslim.place.v1', JSON.stringify(p)), place)
}
const shot = async (page: Page, name: string) => {
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-web-390.png`) })
}

for (const lang of ['ar', 'en', 'ur', 'fr'] as const)
  test(`${lang}: the month's table from the times screen, today marked, the Hijri span, months back and forth, the image`, async ({ page }) => {
    await at(page)
    await page.goto(`/today/times?lang=${lang}`)
    await page.getByTestId('month-open').click()
    await expect(page).toHaveURL(/\/today\/month/)
    const table = page.getByTestId('month-table')
    await expect(table).toBeVisible()
    await expect(table.locator('tbody tr')).toHaveCount(31)
    await expect(table.locator('tbody tr[aria-current=date]')).toHaveCount(1)
    await expect(table.locator('thead th')).toHaveCount(8)
    // opened on today without scrolling sideways: the date column and the Hijri column side by side (seen on the simulator)
    expect(await page.locator('.mt-scroll').evaluate((e) => e.scrollLeft)).toBe(0)
    const [d, hj] = await Promise.all([0, 1].map((i) => table.locator('thead th').nth(i).boundingBox()))
    expect(Math.abs(d!.x - hj!.x)).toBeGreaterThanOrEqual(Math.min(d!.width, hj!.width))
    await expect(page.getByTestId('month-hijri')).not.toBeEmpty()
    await expect(page.getByRole('heading', { name: MONTH[lang].title }).first()).toBeVisible()
    // no page wider than the phone
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await shot(page, `month-${lang}`)
    const first = await page.getByTestId('month-title').innerText()
    await page.getByTestId('month-next').click()
    await expect(page.getByTestId('month-title')).not.toHaveText(first)
    await expect(table.locator('tbody tr')).toHaveCount(31) // January
    await expect(table.locator('tbody tr[aria-current=date]')).toHaveCount(0)
    await page.getByTestId('month-this').click()
    await expect(page.getByTestId('month-title')).toHaveText(first)
    await page.getByTestId('month-share').click()
    await expect(page.getByTestId('month-share-image')).toBeVisible()
    const size = await page.getByTestId('month-share-image').evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])
    expect(size[0]).toBeGreaterThan(600)
    expect(size[1]).toBeGreaterThan(size[0])
    if (lang === 'ar' || lang === 'en') await shot(page, `month-share-${lang}`)
  })

test('no place: the month asks for a city', async ({ page }) => {
  await at(page, null)
  await page.goto('/today/month?lang=ar')
  await expect(page.getByTestId('month-table')).toHaveCount(0)
  await expect(page.getByTestId('month-head')).toBeVisible()
})

for (const lang of ['zh', 'ja'] as const)
  test(`${lang}: the Hijri month is named and Riyadh picked in English is named in the interface's language`, async ({ page }) => {
    await at(page)
    await page.goto(`/today/times?lang=${lang}`)
    const main = page.locator('main')
    await expect(main).toContainText(lang === 'zh' ? '利雅德' : 'リヤド')
    await expect(main).not.toContainText('Riyadh')
    // the Hijri date with a month name, never «… 6 1448» / «1448年6月»
    const text = await main.innerText()
    expect(text).not.toMatch(/1448年6月|\b6 1448\b/)
    expect(text).toMatch(lang === 'zh' ? /主马达/ : /ジュマーダー/)
    await shot(page, `times-${lang}`)
    // the name found again is kept with the place, in this language
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.place.v1') ?? 'null'))
    expect(saved.nameLang).toBe(lang)
    expect(saved.name).toBe(lang === 'zh' ? '利雅德' : 'リヤド')
  })
