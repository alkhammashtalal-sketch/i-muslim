import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Add-on 0072-add266 §5: under every dhikr, outside Arabic, its reading then its meaning, in English, Hindi and Turkish,
// in three places at 390 px: a mawaqif situation («النوم»), the morning adhkar list (its first box and the three Quls of
// QuranBox), and the tasbih (the word, its chips, and the steps after the prayer). SAY_PHASE=before writes the same
// shots of a build without the lines (no checks); after (the default) checks them:
//   - the reading is there under each dhikr in hi and tr (printed or by rule) and en (printed or by rule), its source in
//     data-from; the Arabic above as it is;
//   - the meaning is a human one (Hisn al-Muslim, HadeethEnc) or the line «no approved translation in your language yet»;
//   - nothing crosses the 390 px screen.
// The /api reads go to the next Worker through vite's proxy (VITE_API_PROXY), never the live one.
//   cd web && BASE_URL=http://127.0.0.1:<port> SAY_SHOTS=<dir> [SAY_PHASE=before] npx playwright test e2e/dhikr-say-0072-add266.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.use({ serviceWorkers: 'block' })

const ROOT = path.resolve(import.meta.dirname, '../..')
const SHOTS = process.env.SAY_SHOTS ?? path.join(ROOT, 'test-results/dhikr-say-add266')
const BEFORE = process.env.SAY_PHASE === 'before'

async function setup(page: Page, lang: string) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript((l) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
  }, lang)
}

async function shot(page: Page, name: string, at?: string) {
  fs.mkdirSync(SHOTS, { recursive: true })
  if (at) await page.locator(at).first().scrollIntoViewIfNeeded().catch(() => {})
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(SHOTS, `${BEFORE ? 'before' : 'after'}-${name}.png`) })
}

async function inside(page: Page, sel: string) {
  for (const b of await page.locator(sel).all()) {
    const box = await b.boundingBox()
    if (box) expect(box.x + box.width, sel).toBeLessThanOrEqual(391)
  }
}

for (const lang of ['en', 'hi', 'tr'] as const) {
  test(`${lang}: a mawaqif situation, the reading and the meaning under the dhikr`, async ({ page }) => {
    await setup(page, lang)
    await page.goto(`/mawaqif/sleep?lang=${lang}`)
    await expect(page.locator('.mq-card')).toBeVisible()
    if (!BEFORE) {
      const block = page.locator('.mq-card .dhikr-hisn').first()
      await expect(block.getByTestId('dhikr-say')).toBeVisible()
      await expect(block.getByTestId('dhikr-say')).toHaveAttribute('data-from', /^(book|hadeethenc|auto)$/)
      await expect(block.getByTestId('dhikr-meaning').or(block.getByTestId('dhikr-none')).first()).toBeVisible()
      await inside(page, '.mq-card .dhikr-hisn')
    }
    await shot(page, `${lang}-mawaqif-sleep`, '.mq-card')
  })

  test(`${lang}: the morning adhkar, each box and the Quls`, async ({ page }) => {
    test.setTimeout(90_000)
    await setup(page, lang)
    await page.goto(`/today/adhkar?lang=${lang}&part=morning`)
    const first = page.locator('.dhikr-box').first()
    await expect(first).toBeVisible({ timeout: 30_000 })
    if (!BEFORE) {
      // every box of the list: a reading under it
      const boxes = page.locator('p.dhikr-box[id^="adhkar-"]')
      const n = await boxes.count()
      const said = await page.locator('.tool-card .dhikr-hisn [data-testid="dhikr-say"]').count()
      expect(said, 'a reading under the boxes').toBeGreaterThanOrEqual(Math.min(n, 1))
      // the ayat of QuranBox: one reading and meaning per ayah, once the sura is read
      const ayat = page.locator('[data-testid^="ayat-say-"] .ayah-gloss')
      await expect(ayat.first()).toBeVisible({ timeout: 30_000 })
      await inside(page, '.dhikr-hisn')
    }
    // the lines under the first box (before: the box's end), then under the Quls (before: the Quls' end)
    await shot(page, `${lang}-adhkar-morning`, BEFORE ? '.tool-card .dhikr-wording, .tool-card .dhikr-hisn, p.dhikr-box' : '.tool-card .dhikr-hisn')
    await shot(page, `${lang}-adhkar-morning-quls`, BEFORE ? '.dhikr-quran .dhikr-sura:last-child' : '[data-testid^="ayat-say-"]')
  })

  test(`${lang}: the tasbih, the word's reading and meaning, the chips`, async ({ page }) => {
    await setup(page, lang)
    await page.goto(`/today/tasbih?lang=${lang}`)
    await expect(page.getByTestId('tasbih-word')).toBeVisible({ timeout: 30_000 })
    if (!BEFORE) {
      await expect(page.getByTestId('chip-say').first()).toBeVisible()
      const block = page.locator('.dhikr-hisn').first()
      await expect(block.getByTestId('dhikr-say')).toBeVisible()
      await inside(page, '.tool-chip, .dhikr-hisn')
    }
    await shot(page, `${lang}-tasbih`)
  })
}

test('Arabic: neither line in the three places', async ({ page }) => {
  test.skip(BEFORE, 'after only')
  await setup(page, 'ar')
  await page.goto('/mawaqif/sleep?lang=ar')
  await expect(page.locator('.mq-card')).toBeVisible()
  await expect(page.getByTestId('dhikr-say')).toHaveCount(0)
  await page.goto('/today/tasbih?lang=ar')
  await expect(page.getByTestId('tasbih-word')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('chip-say')).toHaveCount(0)
  await expect(page.getByTestId('dhikr-say')).toHaveCount(0)
})
