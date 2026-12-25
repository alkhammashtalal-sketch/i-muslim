import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// «سماء» names (add-on 0072-add157 §3): a star's card in English, Hindi, Japanese and Arabic. The Arabic name first in
// every language («الشعرى اليمانية» for Sirius, the brightest star of the whole-sky map at 04:00 in Riyadh on 3 November
// 2026), its pronunciation in the reader's letters under it, its constellation in Arabic with its pronunciation, and no
// name of a god of any mythology anywhere on the card. Runs on vite dev like v2-0072-sky-options.spec.ts:
//   BASE_URL=http://localhost:5241 [SKY_SHOTS=<dir>] npx playwright test e2e/v2-0072-add157-sky-names.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const SHOTS = process.env.SKY_SHOTS ?? ''
const MYTH = /\b(Castor|Pollux|Atlas|Electra|Maia|Merope|Taygeta|Celaeno|Asterope|Pleione|Alcyone|Porrima|Andromeda|Perseus|Hercules|Pegasus|Cassiopeia|Cepheus|Orion|Eridanus|Isis)\b|(^|[\s·])यम($|[\s·])|वासुकि|जटायू|उच्चै|गरुड|शौरि|देवयानी/

async function setup(page: Page, lang: string) {
  await page.clock.setFixedTime(new Date('2026-11-03T04:00:00+03:00'))
  await page.addInitScript(
    ([lang, place]) => {
      if (sessionStorage.getItem('sky-seeded')) return
      sessionStorage.setItem('sky-seeded', '1')
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, look: 'maghribi' }))
    },
    [lang, RIYADH] as const,
  )
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.goto(`/?lang=${lang}`)
  await page.locator('[data-testid=sky-top]').waitFor({ timeout: 30_000 })
  await page.waitForFunction(() => (document.querySelector<HTMLCanvasElement>('.sky-win')?.width ?? 0) > 300, null, { timeout: 30_000 })
  await page.waitForTimeout(300)
}

async function siriusCard(page: Page) {
  const pad = page.locator('[data-testid=sky-pad]')
  await pad.focus()
  await page.keyboard.press('+')
  await page.locator('[data-testid=sky-wide]').click()
  await expect(page.locator('[data-testid=sky-viewer]')).toBeVisible()
  await page.waitForTimeout(300)
  const vp = page.locator('[data-testid=sky-viewer-pad]')
  const vb = (await vp.boundingBox())!
  const [sx, sy] = (await vp.getAttribute('data-stars'))!.split(' ')[0].split(',').map(Number)
  await page.mouse.click(vb.x + sx, vb.y + sy)
  const sc = page.locator('[data-testid=sky-card-star]')
  await expect(sc).toBeVisible()
  return sc
}

// spelt by the one rule set of the Names, the adhkar and the sky (shared/pron-schemes.ts) since decision 410 (Talal,
// 1 December; built and accepted in 414): the ʿayn and the long vowels written, the article's capital, the sun letter doubled
const CASES = [
  { lang: 'en', pron: 'Ash-Shiʿrā al-Yamāniyya', script: /[A-Za-z]/, cons: 'الكلب الأكبر · Al-Kalb al-Akbar' },
  { lang: 'hi', pron: 'अश-शिअरा अल-यमानिय्या', script: /[ऀ-ॿ]/, cons: 'الكلب الأكبر · अल-कल्ब अल-अक्बर' },
  { lang: 'ja', pron: 'アッ・シラー・アル・ヤマーニイヤ', script: /[゠-ヿ]/, cons: 'الكلب الأكبر · アル・カルブ・アル・アクバル' },
]

for (const c of CASES) {
  test(`${c.lang}: Sirius's card begins with «الشعرى اليمانية», its pronunciation in the language's letters, no myth name`, async ({ page }) => {
    await setup(page, c.lang)
    const sc = await siriusCard(page)
    await expect(sc.locator('h3')).toHaveText('الشعرى اليمانية')
    await expect(sc.locator('.sky-card-lead')).toHaveText(c.pron)
    // the first row: the Arabic name with its pronunciation; the constellation in Arabic first
    await expect(sc.locator('dd').first()).toContainText('الشعرى اليمانية')
    await expect(sc.locator('dd').first().locator('.sky-card-sub')).toHaveText(c.pron)
    const [cAr, cPron] = c.cons.split(' · ')
    await expect(sc).toContainText(cAr)
    await expect(sc).toContainText(cPron)
    const text = await sc.innerText()
    expect(text).toMatch(c.script)
    expect(text).not.toMatch(MYTH)
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.screenshot({ path: path.join(SHOTS, `sky-star-card-${c.lang}.png`), animations: 'disabled' })
    }
  })
}

test('ar: the card as before, Arabic words only: «الشعرى اليمانية» in «الكلب الأكبر»', async ({ page }) => {
  await setup(page, 'ar')
  const sc = await siriusCard(page)
  await expect(sc.locator('h3')).toHaveText('الشعرى اليمانية')
  await expect(sc).toContainText('الكلب الأكبر')
  expect(await sc.innerText()).not.toMatch(/[A-Za-z]/)
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'sky-star-card-ar.png'), animations: 'disabled' })
})
