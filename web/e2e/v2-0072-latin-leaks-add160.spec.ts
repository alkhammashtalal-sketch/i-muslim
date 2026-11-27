// No Latin letters left in the next-prayer line and the times page of Urdu, Bengali and Hindi (add-on 0072-add160
// §أ10; final-1.2 decision 22: «PM» and «Riyadh» on the next-prayer line, the Latin source line on the times page).
// The times are CLDR's own day periods in the language (web/src/i18n/digits.ts timeOptions); the adhan's source is
// the sentence in the reader's language, linked. What stays Latin by name: a city's GeoNames name, which the reader's
// language has no labelled name for in our city list (a place found by GPS, or picked in an interface that is not
// Arabic), and CLDR's «AH» in the Hindi Hijri date (decision 2); README in relay/w1/0072-review-queue/latin-1.3/.
//   BASE_URL=http://localhost:4111 LATIN_SHOTS=<dir> npx playwright test e2e/v2-0072-latin-leaks-add160.spec.ts --project mobile
import { expect, test, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'
import { pinLook } from './helpers/look'
// Our server's routes only (/api/… at the root): on vite dev a glob «**/api/**» also caught the app's own modules
// under /src/api/ and the page never started (release 1.3's e2e pass).
const API = /^https?:\/\/[^/]+\/api\//

const SHOTS = process.env.LATIN_SHOTS ?? ''
const TAG = process.env.LATIN_TAG ?? 'after'
// A place picked from the city list in an interface other than Arabic: the list's own (GeoNames) name.
const RIYADH = JSON.stringify({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city', name: 'Riyadh' })
// 14:00 in Riyadh: the next prayer is Asr, after noon («PM» before the fix).
const AT = new Date('2026-11-11T14:00:00+03:00')
const LATIN = /[A-Za-z]/

async function setUp(page: Page) {
  await page.clock.install({ time: AT })
  await page.route(API, (r) => r.abort())
  await pastWelcome(page)
  await page.addInitScript((place) => localStorage.setItem('muslim.place.v1', place), RIYADH)
}

test.skip(({ isMobile }) => !isMobile, 'the phone at 390')

for (const lang of ['ur', 'bn', 'hi'] as const)
  test.describe(`${lang} at 390`, () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test('the home’s next-prayer line: the prayer and its time in the language’s letters', async ({ page }) => {
      // the line `a.dt-nextline` is «الأصلي»'s home, the look this was written for (the default is «السماء في المحراب»
      // since add-on 0072-add255 §2; e2e/helpers/look.ts)
      await pinLook(page)
      await setUp(page)
      await page.goto(`/?lang=${lang}`)
      const line = page.locator('a.dt-nextline')
      await expect(line).toBeVisible({ timeout: 20_000 })
      const main = (await line.locator('.dt-nextline-main').innerText()).trim()
      expect(main, main).not.toMatch(LATIN)
      expect(await line.getAttribute('aria-label')).not.toMatch(/\b(AM|PM|am|pm)\b/)
      // what stays: the city's GeoNames name, by name (no name of it labelled in this language in our list)
      const sub = (await line.locator('.dt-nextline-sub').innerText()).trim()
      expect(sub.replace(/Riyadh/g, ''), sub).not.toMatch(LATIN)
      if (SHOTS) await line.screenshot({ path: `${SHOTS}/${TAG}-nextline-${lang}-390.png` })
    })

    test('the times page: every time in the language’s letters, the adhan’s source without a Latin line', async ({ page }) => {
      await setUp(page)
      await page.goto(`/today/times?lang=${lang}`)
      const rows = page.locator('section.dt-rows')
      await expect(rows).toBeVisible({ timeout: 20_000 })
      const text = await rows.innerText()
      expect(text, text).not.toMatch(LATIN)
      const source = page.getByTestId('adhan-source')
      if (await source.count()) {
        expect(await source.innerText()).not.toMatch(LATIN)
        await expect(source.getByRole('link')).toHaveAttribute('href', /archive\.org/)
      }
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${TAG}-times-${lang}-390.png`, fullPage: true })
    })
  })
