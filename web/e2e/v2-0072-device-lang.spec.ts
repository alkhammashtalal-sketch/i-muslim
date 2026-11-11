import { expect, test } from '@playwright/test'
import { langTag } from '../../shared/langs'

// Add-on 0072-add160 §ج1 (chosen by the coordinator on Talal's behalf, add-on 0072-add163 §٧): the first open, with
// nothing saved, takes the phone's language when it is one of the 32; else Arabic in an Arabic-speaking region and
// English elsewhere. The welcome page is drawn as always (its look is locked by v2-0072-first-screen-lock.spec.ts); only
// the language it opens in follows the phone. The language button stays. A saved language wins.
//   cd web && BASE_URL=http://localhost:4221 npx playwright test e2e/v2-0072-device-lang.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.use({ serviceWorkers: 'block', storageState: { cookies: [], origins: [] } })

// The language button's name for each content language (shortNativeName in src/v2/lang/served.ts, from
// data/served-langs.json, which Node cannot import here without an import attribute).
const NAME: Record<string, string> = { ar: 'العربية', ur: 'اردو', fr: 'Français', de: 'Deutsch', ja: '日本語', es: 'Español', nl: 'Nederlands', tr: 'Türkçe' }

// [locale, time zone, interface, content (the language button)]
const PHONES: [string, string, string, string][] = [
  ['ar-SA', 'Asia/Riyadh', 'ar', 'ar'],
  ['ur-PK', 'Asia/Karachi', 'ur', 'ur'],
  ['fr-FR', 'Europe/Paris', 'fr', 'fr'],
  ['de-DE', 'Europe/Berlin', 'de', 'de'],
  ['ja-JP', 'Asia/Tokyo', 'ja', 'ja'],
  ['es-MX', 'America/Mexico_City', 'es', 'es'],
  // not one of the 32: by the region
  ['nl-NL', 'Europe/Amsterdam', 'en', 'nl'],
  ['nl-EG', 'Africa/Cairo', 'ar', 'ar'],
  ['nl', 'Africa/Cairo', 'ar', 'ar'],
]

for (const [locale, timezoneId, lang, content] of PHONES) {
  test.describe(`a phone in ${locale}, ${timezoneId}`, () => {
    test.use({ locale, timezoneId })
    test(`the first open: ${lang}, the language button on the welcome`, async ({ page }) => {
      await page.goto('/')
      await expect(page.getByTestId('welcome')).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('lang', langTag(lang))
      await expect(page.getByTestId('welcome-lang')).toBeVisible()
      await expect(page.locator('.wl-lang-pill bdi')).toHaveText(NAME[content])
      // kept: the next open is the same without asking the phone again
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('imuslim.settings.v1') ?? '{}'))
      expect(saved).toMatchObject({ lang, content })
    })
  })
}

test.describe('a saved language wins over the phone', () => {
  test.use({ locale: 'fr-FR', timezoneId: 'Europe/Paris' })
  test('Turkish kept, on a French phone', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('imuslim.settings.v1')) localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'tr', content: 'tr', fontSize: 'md', simple: false }))
    })
    await page.goto('/')
    await expect(page.getByTestId('welcome')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr')
    await expect(page.locator('.wl-lang-pill bdi')).toHaveText(NAME.tr)
  })
})
