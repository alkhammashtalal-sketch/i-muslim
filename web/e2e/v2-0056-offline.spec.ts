import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { DOWNLOADS } from '../src/quran/download-strings'
import { RECITATION } from '../src/quran/recitation-strings'
import { OFFLINE_SEARCH } from '../src/offline-search/strings'
import { OFFLINE_LINE } from '../src/offline-line/strings'
import offlineSearch from '../src/config/offline-search.json' with { type: 'json' }
import AR from '../src/i18n/ar'
import { fakeRecitation } from './helpers/fake-recitation'
import { workerRoutes } from './helpers/worker-data'
import { closeSheet, openOptions } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// Reply 0056 on a preview of next (never the live link): (أ) a sura downloaded from «استمع», played with no
// connection, listed in «التنزيلات» with its size, and deleted; the whole Mushaf asked first, then paused; (ب) «اسأل»
// with no connection: switched off for the first version (0057-add1), so the connection card as before. Nothing real is fetched from mp3quran (the local silent file).
//   cd web && BASE_URL=… npx playwright test e2e/v2-0056-offline.spec.ts --workers=2
// (أ)'s reader routes (/api/sura, /api/suras, /api/passage) are answered from the rows D1 is loaded from
// (e2e/helpers/worker-data.ts), so no Worker is needed (release 1.3's e2e pass); without those rows, the server's.
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.use({ serviceWorkers: 'block' })

const SHOTS = process.env.SHOTS
const SILENCE = fs.readFileSync(path.resolve(import.meta.dirname, 'fixtures/silence-8s.mp3'))
const OFF = path.resolve(import.meta.dirname, '../ios/App/App/public/offline')

/** mp3quran answered by the silent file, readable by the page (the real CDN sends Access-Control-Allow-Origin: *). */
async function fakeCdn(page: Page) {
  await fakeRecitation(page)
  await page.route(/cdn\.mp3quran\.net/, (r) =>
    r.fulfill({ status: 200, contentType: 'audio/mpeg', headers: { 'access-control-allow-origin': '*', 'content-length': String(SILENCE.length) }, body: SILENCE }),
  )
}
/** The app's own copy of the suras and adhkar (the iOS app carries them as /offline/…). */
async function appFiles(page: Page) {
  await page.route(/\/offline\/(.+\.json)$/, (r) => {
    const rel = r.request().url().match(/\/offline\/(.+\.json)$/)![1]
    const f = path.join(OFF, rel)
    return fs.existsSync(f) ? r.fulfill({ contentType: 'application/json', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' })
  })
}

test.describe('(أ) a downloaded recitation', () => {
  test.beforeEach(({ page }) => workerRoutes(page, ['sura', 'passage']))
  test('download a sura, play it with no connection, see it in «التنزيلات» with its size, delete it', async ({ page, context }) => {
    await fakeCdn(page)
    const t = DOWNLOADS.ar
    await page.goto('/quran/112?lang=ar')
    const options = await openOptions(page)
    const dl = options.getByTestId('sura-download')
    await expect(dl).toContainText('نزّل (')
    await dl.click()
    await expect(options.getByTestId('sura-downloaded')).toHaveText(t.downloaded)
    if (SHOTS) await options.screenshot({ path: path.join(SHOTS, 'sura-downloaded-ar.png') })
    await closeSheet(page)
    // No connection: «استمع» still plays this sura, from the device; the player's line never says why it could not.
    await context.setOffline(true)
    await page.evaluate(() => window.dispatchEvent(new Event('offline')))
    const listen = page.locator('.listen-bar .listen-main')
    await expect(listen).toBeEnabled()
    await expect(page.locator('#reading-line')).not.toHaveText(RECITATION.ar.offline)
    await listen.click()
    await expect(page.locator('.listen-bar .listen-stop')).toBeVisible()
    await expect(page.locator('#reading-line')).not.toHaveText(RECITATION.ar.offline)
    await page.locator('.listen-bar .listen-stop').click()
    await context.setOffline(false)
    await page.goto('/quran/downloads?lang=ar')
    await expect(page.getByTestId('downloads-total')).toContainText('المجموع:')
    const card = page.locator('[data-testid^="downloads-"]').filter({ has: page.locator('.rd-row') }).first()
    await expect(card).toContainText('سورة واحدة، ')
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'downloads-ar.png'), fullPage: true })
    await card.getByRole('button', { name: t.removeReciter }).click()
    await card.locator('[data-testid^="downloads-delete-"]').click()
    await expect(page.locator('.rd-empty')).toHaveText(t.empty)
    await page.goto('/quran/112?lang=ar')
    await expect((await openOptions(page)).getByTestId('sura-download')).toBeVisible()
  })

  test('the whole Mushaf: its size, asked first, then sura by sura, paused and resumed', async ({ page }) => {
    await fakeCdn(page)
    const t = DOWNLOADS.ar
    await page.goto('/quran/reciters?lang=ar')
    const box = page.getByTestId('mushaf-download')
    await expect(box).toContainText('١١٤ سورة، نحو')
    await page.getByTestId('mushaf-ask').click()
    await expect(box).toContainText('يُحفظ على جهازك المصحف كاملًا بصوت')
    await page.getByTestId('mushaf-start').click()
    await expect(box).toContainText('على جهازك')
    await page.getByTestId('mushaf-pause').click()
    await expect(page.getByTestId('mushaf-resume')).toBeVisible()
    await expect(box).toContainText(t.paused)
    if (SHOTS) await box.screenshot({ path: path.join(SHOTS, 'mushaf-paused-ar.png') })
  })

  test('at 135% text, in Arabic and English: nothing wider than the page, every control 44 px or more', async ({ page }) => {
    await fakeCdn(page)
    await page.setViewportSize({ width: 375, height: 812 })
    for (const lang of ['ar', 'en'] as const) {
      for (const url of [`/quran/112?lang=${lang}`, `/quran/reciters?lang=${lang}`]) {
        await page.goto(url)
        await page.evaluate(() => (document.documentElement.style.fontSize = '135%'))
        await page.waitForTimeout(200)
        const bad = await page.evaluate(() => {
          const out: string[] = []
          const W = document.documentElement.clientWidth
          for (const el of document.querySelectorAll<HTMLElement>('.dl-card *, .dl-button, .dl-progress, .listen-bar *')) {
            const r = el.getBoundingClientRect()
            if (r.width && (r.left < -1 || r.right > W + 1)) out.push(`${el.className || el.tagName} ${Math.round(r.left)}–${Math.round(r.right)}`)
          }
          for (const b of document.querySelectorAll<HTMLElement>('.dl-card button, .dl-button')) if (b.getBoundingClientRect().height < 44) out.push(`small ${b.className}`)
          return out
        })
        expect(bad, `${url} at 135%`).toEqual([])
        if (SHOTS && url.includes('reciters')) await page.getByTestId('mushaf-download').screenshot({ path: path.join(SHOTS, `mushaf-${lang}-135.png`) })
      }
    }
  })
})

test.describe('(ب) «اسأل» with no connection', () => {
  // 0057-add1: the search by words is switched off for the first version (web/src/config/offline-search.json); with
  // no connection «اسأل» says it is offline, and the voice buttons stay as before. Since «بلا إنترنت» (B11 of 1.3) the
  // card says it in one calm line (web/src/offline-line/strings.ts), with its button to ask again.
  test('switched off: the calm connection card, no search line, the voice buttons as they were', async ({ page, context }) => {
    expect(offlineSearch.enabled).toBe(false)
    await appFiles(page)
    await page.goto('/?lang=ar')
    await expect(page.locator('.voice-toggle').first()).toBeVisible()
    await context.setOffline(true)
    await page.evaluate(() => window.dispatchEvent(new Event('offline')))
    await expect(page.locator('.voice-toggle').first()).toBeVisible()
    const box = page.locator('textarea').first()
    await box.fill('آية الكرسي')
    await box.press('Enter')
    await expect(page.locator('.banner-offline')).toHaveText(AR.offline)
    await expect(page.locator('.turn:last-child [data-testid="offline-line"]')).toContainText(OFFLINE_LINE.ar.connect)
    await expect(page.locator('.turn:last-child [data-testid="offline-line"] .btn')).toBeVisible()
    await expect(page.getByTestId('offline-results')).toHaveCount(0)
    await expect(page.getByText(OFFLINE_SEARCH.ar.line)).toHaveCount(0)
  })
})
