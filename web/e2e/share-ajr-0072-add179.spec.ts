import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { HOME_CARDS } from '../src/v2/home/yourday/strings'
import { cardsStrings } from '../src/v2/cards/strings'
import { APP_STORE_URL } from '../src/native/share-text'
import { namesRoute } from './names-stub'
import { pinLook } from './helpers/look'

// «الأصلي»'s home (its date card `.day-date`), the look this spec was written for: the default is «السماء في المحراب»
// since add-on 0072-add255 §2 (e2e/helpers/look.ts)
test.beforeEach(({ page }) => pinLook(page))

// Add-on 0072-add179 §2 (Talal, 17 November 10:42): the «شاركهم الأجر» card of «يومك», after the day's texts, below the
// date card (the first-screen lock above it unchanged: e2e/v2-0072-first-screen-lock.spec.ts, 13/13), in Arabic,
// English and Urdu at 390, 375 (SE) and 360:
//   F  folded by default: one header, its three discs, the title with the line under it, aria-expanded false, inside
//      the screen; below the date card
//   O  a tap opens it in place (the discs, «شارك تطبيق مسلم», «شارك العلم», each 44 px at least, AA), a second folds it
//   M  the discs slide in (sa-in, 180 ms) and with reduced motion not at all
//   S  «شارك تطبيق مسلم» hands the share sheet the invitation and the App Store link, never a link of ours; with no
//      sheet the same text is copied and said; «شارك العلم» opens the builder of share cards
// SHOTS=dir saves each language and width folded and opened. On a preview (never a deployed link):
//   npx vite preview --port 5233 && BASE_URL=http://localhost:5233 npx playwright test e2e/share-ajr-0072-add179.spec.ts --project=mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const SHOTS = process.env.SHOTS ?? ''
// 44 px to touch (.yd-btn min-height): a box at a fractional place reads 43.99997 in floating point (0.00003 px, far under
// the 1/64 px the layout counts in), so the measure allows that and no more.
const MIN_TAP = 44 - 0.01
const DAY = new Date('2026-10-25T10:00:00+03:00')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const SAMPLES = path.resolve(import.meta.dirname, '../../data/samples')
const firstLine = (f: string) => JSON.parse(fs.readFileSync(path.join(SAMPLES, f), 'utf8').split('\n')[0]) as Record<string, unknown>
const q = firstLine('quran.sample.jsonl')
const h = firstLine('hadith.sample.jsonl')
const WIDTHS = [
  [390, 844],
  [375, 667],
  [360, 780],
] as const

/** The day's texts from the repository's samples, as e2e/daily-short-0072-add177.spec.ts; the share sheet and the
 *  clipboard recorded in the page (`share: false`: a browser with no share sheet). */
async function setup(page: Page, o: { reduce?: boolean; share?: boolean } = {}) {
  await page.clock.install({ time: DAY })
  if (o.reduce) await page.emulateMedia({ reducedMotion: 'reduce' })
  const passage = { id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true, ayah: { sura: q.sura, aya: q.aya, page: q.page, suraName: q.sura_name, suraAyat: 7 } }
  const hadith = {
    id: h.id, lang: 'ar', title: h.title, text: h.hadeeth, intro: null, attribution: h.attribution ?? null, grade: h.grade ?? null, explanation: null, hints: [], words: [], reference: null,
    categories: [], class: 'sahih', tier: '', version: h.version ?? null, url: `https://hadeethenc.com/ar/browse/hadith/${h.id}`,
  }
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => {
    const u = new URL(r.request().url())
    if (u.pathname.startsWith('/api/passage/quran:')) return r.fulfill({ json: passage })
    if (u.pathname === '/api/today') return r.fulfill({ json: { day: '2026-10-25', hadith: { ar: hadith, tr: { ...hadith, lang: u.searchParams.get('lang') ?? 'en' } } } })
    return r.fallback()
  })
  await namesRoute(page)
  await page.route(/^https?:\/\/[^/]+\/api\//, (r, req) => (/\/api\/(passage|today|names)/.test(req.url()) ? r.fallback() : r.fulfill({ status: 404, json: { ok: false } })))
  await page.addInitScript(
    ([place, share]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.removeItem('muslim.home.cards.v1')
      const w = window as unknown as { __shared: unknown[]; __copied: string[] }
      w.__shared = []
      w.__copied = []
      Object.defineProperty(navigator, 'share', { configurable: true, value: share ? async (d: unknown) => void w.__shared.push(d) : undefined })
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void w.__copied.push(t) } })
    },
    [RIYADH, o.share !== false] as const,
  )
}

async function open(page: Page, lang: string, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.goto(`/?lang=${lang}&theme=light`)
  await expect(page.locator('.day-date')).toBeVisible({ timeout: 15000 })
  await expect(page.locator('[data-card="ayah"] .yd-kc')).toBeVisible()
  await page.clock.runFor(500)
}

const head = (page: Page) => page.locator('.yd-frame[data-card="shareAjr"] > .yd-kc')
const body = (page: Page) => page.locator('.yd-frame[data-card="shareAjr"] .yd-body')

/** The contrast of each visible text inside `sel` against its card's plain background (AA: 4.5, 3 when large). */
const lowContrast = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const out: string[] = []
    const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number)
    const lum = (c: number[]) => {
      const v = c.slice(0, 3).map((x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
    }
    for (const e of document.querySelectorAll(`${sel} *`)) {
      if (![...e.childNodes].some((n) => n.nodeType === 3 && /[\p{L}\p{N}]/u.test(n.textContent ?? ''))) continue
      const r = e.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) continue
      let bg: number[] | null = null
      for (let a: Element | null = e; a && !bg; a = a.parentElement) {
        const c = rgb(getComputedStyle(a).backgroundColor)
        if ((c[3] ?? 1) >= 0.99) bg = c
      }
      bg ??= [255, 255, 255]
      const cs = getComputedStyle(e)
      const fg = rgb(cs.color)
      const ratio = (Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05)
      const large = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && parseInt(cs.fontWeight) >= 700)
      if (ratio < (large ? 3 : 4.5)) out.push(`${ratio.toFixed(2)} «${(e.textContent ?? '').trim().slice(0, 30)}»`)
    }
    return out
  }, sel)

for (const lang of ['ar', 'en', 'ur'] as const) {
  const H = HOME_CARDS[lang]
  for (const [width, height] of WIDTHS) {
    test.describe(`${lang} at ${width}`, () => {
      test('F, O: folded below the date card, opened in place, folded again; inside the screen, AA', async ({ page }) => {
        await setup(page)
        await open(page, lang, width, height)
        const b = head(page)
        await b.scrollIntoViewIfNeeded()
        await expect(b).toBeVisible()
        await expect(b).toHaveAttribute('aria-expanded', 'false')
        await expect(b.locator('.yd-k1')).toHaveText(H.shareTitle)
        await expect(b.locator('.yd-k2')).toHaveText(H.shareSub)
        await expect(b.locator('.sa-disc')).toHaveCount(3)
        await expect(body(page)).toHaveCount(0)
        // below the date card: the first screen above it is the locked one
        const date = (await page.locator('.day-date').boundingBox())!
        const hb = (await b.boundingBox())!
        expect(hb.y).toBeGreaterThan(date.y + date.height)
        expect(hb.height).toBeGreaterThanOrEqual(MIN_TAP)
        expect(hb.x).toBeGreaterThanOrEqual(0)
        expect(hb.x + hb.width).toBeLessThanOrEqual(width)
        // the title and its line one under the other
        const t = (await b.locator('.yd-k1').boundingBox())!
        const l = (await b.locator('.yd-k2').boundingBox())!
        expect(l.y).toBeGreaterThanOrEqual(t.y + t.height - 2)
        expect(await lowContrast(page, '.yd-frame[data-card="shareAjr"]')).toEqual([])
        if (SHOTS) await b.screenshot({ path: path.join(SHOTS, `share-ajr-${lang}-${width}-folded.png`), animations: 'disabled' })

        await b.click()
        await expect(b).toHaveAttribute('aria-expanded', 'true')
        const card = body(page).locator('.sa-card')
        await expect(card).toBeVisible()
        await expect(card.locator('.sa-disc')).toHaveCount(3)
        const app = card.getByTestId('share-app')
        const know = card.getByTestId('share-knowledge')
        await expect(app).toHaveText(H.shareApp)
        await expect(know).toHaveText(cardsStrings(lang).make)
        for (const x of [app, know]) {
          const r = (await x.boundingBox())!
          expect(r.height).toBeGreaterThanOrEqual(MIN_TAP)
          expect(r.x).toBeGreaterThanOrEqual(0)
          expect(r.x + r.width).toBeLessThanOrEqual(width)
        }
        // the header says the title and the line; the body does not draw them twice (kept for screen readers)
        expect(await card.locator('.sa-head').evaluate((e) => getComputedStyle(e).position)).toBe('absolute')
        expect(await lowContrast(page, '.yd-frame[data-card="shareAjr"]')).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
        await page.clock.runFor(300)
        // the discs at rest (their 180 ms slide finished), not caught half faded
        if (SHOTS) await page.locator('.yd-frame[data-card="shareAjr"]').screenshot({ path: path.join(SHOTS, `share-ajr-${lang}-${width}-open.png`), animations: 'disabled' })

        await b.click()
        await expect(b).toHaveAttribute('aria-expanded', 'false')
        await expect(body(page)).toHaveCount(0)
        await expect(b).toBeFocused()
      })
    })
  }

  test(`M: ${lang}, the discs slide in, and with reduced motion not at all`, async ({ page }) => {
    await setup(page)
    await open(page, lang, 390, 844)
    await head(page).click()
    const disc = body(page).locator('.sa-disc').first()
    expect(await disc.evaluate((e) => getComputedStyle(e).animationName)).toBe('sa-in')
    expect(await disc.evaluate((e) => parseFloat(getComputedStyle(e).animationDuration))).toBeLessThanOrEqual(0.2)
    expect(await body(page).evaluate((e) => parseFloat(getComputedStyle(e).animationDuration))).toBeLessThanOrEqual(0.2)

    const still = await page.context().newPage()
    await setup(still, { reduce: true })
    await open(still, lang, 390, 844)
    await head(still).click()
    expect(await body(still).locator('.sa-disc').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
    expect(await body(still).evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
    await still.close()
  })

  test(`S: ${lang}, «شارك تطبيق مسلم» shares the invitation and the App Store link; with no sheet it is copied; «شارك العلم» opens the builder`, async ({ page }) => {
    await setup(page)
    await open(page, lang, 390, 844)
    await head(page).click()
    await body(page).getByTestId('share-app').click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared.length)).toBe(1)
    const shared = (await page.evaluate(() => (window as unknown as { __shared: { title?: string; text?: string; url?: string }[] }).__shared[0]))!
    expect(shared).toEqual({ title: H.shareApp, text: `${H.shareInvite}\n${APP_STORE_URL}` })
    expect(JSON.stringify(shared)).not.toMatch(/workers\.dev|i-muslim/)

    await body(page).getByTestId('share-knowledge').click()
    await expect(page.locator('dialog[open]')).toBeVisible({ timeout: 15000 })

    const bare = await page.context().newPage()
    await setup(bare, { share: false })
    await open(bare, lang, 390, 844)
    await head(bare).click()
    await body(bare).getByTestId('share-app').click()
    await expect(body(bare).getByTestId('share-app-said')).toHaveText(H.copied)
    expect(await bare.evaluate(() => (window as unknown as { __copied: string[] }).__copied)).toEqual([`${H.shareInvite}\n${APP_STORE_URL}`])
    await bare.close()
  })
}
