// The four empty screens in the premium design (relay/w1/topics/empty-screens-premium.md B9; web/src/v2/polish/empty),
// on a build with VITE_POLISH_EMPTY=on, in Chrome at the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the
// simulator: so named in the shots), in Arabic and English, by day (12:30) and by night (22:00):
//   1 «من أقوال السلف» at a number not in the list: the day's saying in its frame and the whole list (never a lone link);
//   2 «رياض الصالحين» /today/riyad/1/1: the waiting page while the book loads (never empty: the root cause), then the
//     hadith letter for letter as the book has it, «متفق عليه» from `sahihayn`, the chain and takhrij at 1.9 and ≥ 14 px;
//   3 «اختبر حفظك» with no plan: the lectern, three steps in the paper frame, «اختر سورًا أحفظها» opening the surahs;
//   4 «كلمات القرآن»: «ينتظر بيانات المجمع», the waiting line, and no meaning written;
//   every framed word and icon centred by its ink (helpers/ink.ts, ≤ 1.5 px or 4% of the frame), the night on the lapis.
// SHOTS=<dir> saves each scene; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_EMPTY=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port 5413
//   BASE_URL=http://localhost:5413 SHOTS=<dir> npx playwright test e2e/empty-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { workerRoutes } from './helpers/worker-data'
import { EMPTY_TEXT } from '../src/v2/polish/empty/strings-empty'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(240_000)

const SHOTS = process.env.SHOTS ?? ''
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20 },
] as const
const TIMES = { day: '2026-12-13T12:30:00+03:00', night: '2026-12-13T22:00:00+03:00' } as const
const FRAMES = '.pe-cart, .pe-pill, .pe-tag, .pe-btn, .pe-cta, .pe-cta2, .pe-chip, .pe-sn, .pe-grade, .ph-back'
const BOOK = path.resolve(import.meta.dirname, '../../data/processed/riyad-book/riyad-book-ar.json')
const SAMPLE = path.resolve(import.meta.dirname, '../../data/samples/riyad-book/ar.json')
const book = JSON.parse(fs.readFileSync(fs.existsSync(BOOK) ? BOOK : SAMPLE, 'utf8')) as { hadiths: Record<string, { text: string; sahihayn?: string }> }
const norm = (t: string) => t.replace(/\s+/g, ' ').trim()

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

async function open(page: Page, d: (typeof DEVICES)[number], lang: string, at: keyof typeof TIMES, url: string, o: { holdBook?: boolean } = {}) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.safe > 20 ? 34 : 0, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  // nothing leaves the machine; the Worker's routes (registered after, so tried first) answer from the rows
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['passage', 'sura', 'hadith'], { samples: true }) // PROCESSED_DIR=<main tree>/data/processed for the full rows
  let release = () => {}
  if (o.holdBook) {
    const held = new Promise<void>((ok) => (release = ok))
    await page.route(/riyad-book-ar-[^/]*\.js/, async (r) => {
      await held
      await r.continue()
    })
  }
  await page.addInitScript((l) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
    // Riyadh saved, so the time light is the clock's (with no place the sky stays night)
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
  }, lang)
  await page.goto(url)
  return release
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
}

async function inkAndShot(page: Page, name: string) {
  const r = await inkCentred(page, page.locator(FRAMES), 'both')
  for (const x of r.all as Ink[]) INK.push(`${name} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  await page.evaluate(() => document.querySelector('.pe')?.scrollTo({ top: 0 }))
  await page.waitForTimeout(300)
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true })
    await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`) })
  }
  // by the Mac's font engine (Linux draws the ink 1.5–2 px off)
  if (process.platform !== 'linux') expect(r.bad, `${name}: centred by ink`).toEqual([])
}

for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`
      const E = EMPTY_TEXT[lang]

      test(`1 salaf ${tag}: a number not in the list shows the day's saying and the list`, async ({ page }) => {
        await open(page, d, lang, at, '/today/salaf/999')
        const card = page.getByTestId('salaf-page')
        await expect(card).toBeVisible({ timeout: 90_000 })
        await expect(card).toHaveAttribute('data-fallback', '')
        await expect(page.getByTestId('salaf-premium')).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
        expect(Number(await page.getByTestId('salaf-list').getAttribute('data-count'))).toBeGreaterThan(10)
        await expect(page.locator('.pe-cart').first()).toHaveText(E.dayQuote)
        await settle(page)
        await inkAndShot(page, `salaf-${tag}`)
      })

      test(`2 riyad ${tag}: waits with its banner, then the hadith letter for letter`, async ({ page }) => {
        test.skip(!fs.existsSync(BOOK), 'the book is built from data/processed: without it the page has no book to wait for')
        const release = await open(page, d, lang, at, '/today/riyad/1/1', { holdBook: true })
        await expect(page.getByTestId('riyad-wait')).toBeVisible({ timeout: 90_000 })
        await expect(page.getByTestId('painted-header')).toBeVisible()
        release()
        const text = page.getByTestId('riyad-text')
        await expect(text).toBeVisible({ timeout: 90_000 })
        expect(norm(await text.innerText())).toBe(norm(book.hadiths['1'].text))
        if (book.hadiths['1'].sahihayn === 'both') await expect(page.getByTestId('riyad-agreed')).toHaveText(E.agreed)
        const isnad = await page.locator('.pe-isnad').first().evaluate((e) => {
          const s = getComputedStyle(e)
          return { size: parseFloat(s.fontSize), lh: parseFloat(s.lineHeight) / parseFloat(s.fontSize) }
        })
        expect(isnad.size).toBeGreaterThanOrEqual(14)
        expect(isnad.lh).toBeCloseTo(1.9, 2)
        await settle(page)
        await inkAndShot(page, `riyad-${tag}`)
        // the next hadith: its own text, in place
        await page.getByTestId('riyad-next-hadith').click()
        await expect(page.getByTestId('riyad-hadith')).toHaveAttribute('data-riyad', '2', { timeout: 30_000 })
        expect(norm(await page.getByTestId('riyad-text').innerText())).toBe(norm(book.hadiths['2'].text))
      })

      test(`3 self-test ${tag}: no plan, the lectern, three steps in the frame, the surahs to choose`, async ({ page }) => {
        await open(page, d, lang, at, '/today/selftest')
        await expect(page.getByTestId('self-test-steps')).toBeVisible({ timeout: 90_000 })
        await expect(page.getByTestId('self-test-steps').locator('li')).toHaveCount(3)
        await expect(page.getByTestId('self-test-pick')).toHaveText(E.pickSuras)
        await expect(page.locator('.pe-rahl')).toBeVisible()
        await settle(page)
        await inkAndShot(page, `selftest-${tag}`)
        await page.getByTestId('self-test-pick').click()
        await expect(page.getByTestId('self-test-suras')).toBeVisible({ timeout: 30_000 })
      })

      test(`4 words ${tag}: waiting for the Complex's data, no meaning of ours`, async ({ page }) => {
        await open(page, d, lang, at, '/today/words')
        await expect(page.getByTestId('words-empty')).toBeVisible({ timeout: 90_000 })
        await expect(page.getByTestId('words-waiting')).toHaveText(E.waiting)
        await expect(page.getByTestId('words-later')).toHaveText(E.meaningsLater)
        await settle(page)
        await inkAndShot(page, `words-${tag}`)
      })
    }
