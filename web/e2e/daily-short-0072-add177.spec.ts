import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { HOME } from '../src/v2/home/strings'
import { HOME_CARDS } from '../src/v2/home/yourday/strings'
import { namesRoute } from './names-stub'

// Add-on 0072-add177 §0 (Talal, 15 November 20:44): every card of «يومك» compact, for new and existing readers. A card
// that opens in place is one line, its title and a glimpse (the first words of the ayah or hadith in Arabic, with «…»;
// the name itself), and that line is the card's header: a button with aria-expanded and «مطوي / موسّع» said in the
// reader's language; a tap opens the card under it and a second folds it, the focus staying on the header; Enter and
// Space too; 180 ms, none with reduced motion. «وسّع الكل / اختصر الكل» kept. On a preview (never a deployed link):
//   npx vite preview --port 5232 && BASE_URL=http://localhost:5232 npx playwright test e2e/daily-short-0072-add177.spec.ts --project=mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const DAY = new Date('2026-10-25T10:00:00+03:00')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const KEY = 'muslim.home.cards.v1'
const SAMPLES = path.resolve(import.meta.dirname, '../../data/samples')
const firstLine = (f: string) => JSON.parse(fs.readFileSync(path.join(SAMPLES, f), 'utf8').split('\n')[0]) as Record<string, unknown>
const q = firstLine('quran.sample.jsonl')
const h = firstLine('hadith.sample.jsonl')
/** HadeethEnc's English row stands in here: the sample's own words. */
const EN_TEXT = 'Actions are only by intentions, and every person shall have only what he intended (the sample stands in for HadeethEnc’s English).'

/** The day's texts from the repository's samples (the sources' own rows), as e2e/v2-0072-home-cards.spec.ts. */
async function stubDay(page: Page) {
  const passage = { id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true, ayah: { sura: q.sura, aya: q.aya, page: q.page, suraName: q.sura_name, suraAyat: 7 } }
  const hadith = {
    id: h.id, lang: 'ar', title: h.title, text: h.hadeeth, intro: null, attribution: h.attribution ?? null, grade: h.grade ?? null, explanation: null, hints: [], words: [], reference: null,
    categories: [], class: 'sahih', tier: '', version: h.version ?? null, url: `https://hadeethenc.com/ar/browse/hadith/${h.id}`,
  }
  // outside Arabic the day's hadith comes with HadeethEnc's row in the language (add-on 0072-add177 §2): the sample's
  // English row stands in for it here
  const en = { ...hadith, lang: 'en', text: EN_TEXT }
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url())
    if (u.pathname.startsWith('/api/passage/quran:')) return r.fulfill({ json: passage })
    if (u.pathname === '/api/today') return r.fulfill({ json: { day: '2026-10-25', hadith: u.searchParams.get('lang') === 'ar' ? { ar: hadith } : { ar: hadith, tr: en } } })
    return r.fallback()
  })
  await namesRoute(page)
  await page.route('**/api/**', (r, req) => (/\/api\/(passage|today|names)/.test(req.url()) ? r.fallback() : r.fulfill({ status: 404, json: { ok: false } })))
}

async function setup(page: Page, o: { layout?: unknown; reduce?: boolean } = {}) {
  await page.clock.install({ time: DAY })
  if (o.reduce) await page.emulateMedia({ reducedMotion: 'reduce' })
  await stubDay(page)
  await page.addInitScript(
    ([place, key, layout]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      if (!sessionStorage.getItem('yd-seeded')) {
        if (layout) localStorage.setItem(key as string, JSON.stringify(layout))
        else localStorage.removeItem(key as string)
        sessionStorage.setItem('yd-seeded', '1')
      }
    },
    [RIYADH, KEY, o.layout ?? null] as const,
  )
}

async function open(page: Page, lang: string) {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/?lang=${lang}&theme=light`)
  await expect(page.locator('.day-date')).toBeVisible({ timeout: 15000 })
  await expect(page.locator('[data-card="ayah"] .yd-kc')).toBeVisible()
  await expect(page.locator('[data-card="hadith"] .yd-kc')).toBeVisible()
  await page.clock.runFor(500)
}

const head = (page: Page, id: string) => page.locator(`.yd-frame[data-card="${id}"] > .yd-kc`)
const stored = (page: Page) => page.evaluate((k) => localStorage.getItem(k), KEY)

for (const lang of ['ar', 'en'] as const) {
  const H = HOME_CARDS[lang]
  test.describe(`${lang}`, () => {
    test('a new reader: every card folded, one line each, nothing stored', async ({ page }) => {
      await setup(page)
      await open(page, lang)
      // the sections of «يومك» under the date card, each folded; no card body drawn
      await expect(page.locator('.yd-body')).toHaveCount(0)
      await expect(page.locator('.dc-ayah-card, .dc-hadith-card, .nc')).toHaveCount(0)
      await expect(page.locator('.yd-kgrid')).toBeVisible()
      for (const id of ['ayah', 'hadith']) {
        const b = head(page, id)
        await expect(b, id).toBeVisible()
        await expect(b).toHaveAttribute('aria-expanded', 'false')
        // one line: the title and the glimpse side by side, the header 56 px and no taller than a line of text allows
        const box = (await b.boundingBox())!
        expect(box.height, id).toBeGreaterThanOrEqual(44)
        expect(box.height, id).toBeLessThan(80)
        const t = (await b.locator('.yd-k1').boundingBox())!
        const g = (await b.locator('.yd-k2').boundingBox())!
        expect(Math.abs(t.y + t.height / 2 - (g.y + g.height / 2)), id).toBeLessThan(14)
      }
      expect(await stored(page)).toBeNull()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    })

    test('the glimpse: the ayah’s and the hadith’s first whole words in Arabic with «…»; the name itself', async ({ page }) => {
      await setup(page)
      await open(page, lang)
      const ayah = head(page, 'ayah').locator('.yd-k2')
      await expect(ayah).toHaveAttribute('lang', 'ar')
      // the ayah's words are not read by the machine voice (CLAUDE.md §11): hidden from screen readers, its reference said
      await expect(ayah).toHaveAttribute('aria-hidden', 'true')
      const at = (await ayah.textContent())!
      const text = String(q.text)
      expect(at.endsWith('…') || at === text).toBe(true)
      const a = at.replace(/…$/, '')
      expect(text.startsWith(a)).toBe(true)
      if (at.endsWith('…')) expect(text[a.length]).toMatch(/\s/)
      // the hadith: outside Arabic the first words of HadeethEnc's translation (the lead's decision), else the Arabic
      const hd = (await head(page, 'hadith').locator('.yd-k2').textContent())!
      const body = lang === 'ar' ? String(h.hadeeth) : EN_TEXT
      const hb = hd.replace(/…$/, '')
      expect(body.startsWith(hb)).toBe(true)
      await expect(head(page, 'hadith').locator('.yd-k2')).toHaveAttribute('lang', lang)
      await expect(head(page, 'ayah').locator('.yd-k1')).toHaveText(HOME[lang].ayahDayTitle)
      await expect(head(page, 'hadith').locator('.yd-k1')).toHaveText(HOME[lang].hadithDayTitle)
    })

    test('a tap opens the card under its line and a second folds it; the focus stays on the header', async ({ page }) => {
      await setup(page)
      await open(page, lang)
      const b = head(page, 'ayah')
      await b.click()
      const body = page.locator('.yd-frame[data-card="ayah"] .yd-body')
      await expect(body.locator('.dc-ayah-card')).toBeVisible()
      await expect(b).toHaveAttribute('aria-expanded', 'true')
      // aria-controls names the card's body
      expect(await body.getAttribute('id')).toBe(await b.getAttribute('aria-controls'))
      await expect(b).toBeFocused()
      // the header stays above its card
      expect((await b.boundingBox())!.y).toBeLessThan((await body.boundingBox())!.y)
      expect(await body.evaluate((e) => getComputedStyle(e).animationDuration)).toBe('0.18s')
      await b.click()
      await expect(body).toHaveCount(0)
      await expect(b).toHaveAttribute('aria-expanded', 'false')
      await expect(b).toBeFocused()
      expect(new URL(page.url()).pathname).toBe('/')
    })

    test('the keyboard: Enter opens, Space folds, the focus on the header', async ({ page }) => {
      await setup(page)
      await open(page, lang)
      const b = head(page, 'hadith')
      await b.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('.yd-frame[data-card="hadith"] .yd-body .dc-hadith-card')).toBeVisible()
      await expect(b).toHaveAttribute('aria-expanded', 'true')
      await expect(b).toBeFocused()
      await page.keyboard.press('Space')
      await expect(page.locator('.yd-frame[data-card="hadith"] .yd-body')).toHaveCount(0)
      await expect(b).toHaveAttribute('aria-expanded', 'false')
      await expect(b).toBeFocused()
    })

    test('the screen reader: a button named by its title, its state in aria-expanded alone, aria-controls on its body', async ({ page }) => {
      await setup(page)
      await open(page, lang)
      const b = head(page, 'hadith')
      await expect(b).toHaveAttribute('aria-expanded', 'false')
      // no word of ours beside the state: the screen reader says it in its own voice, once
      await expect(b.locator('.sr-only')).toHaveCount(0)
      await b.click()
      await expect(b).toHaveAttribute('aria-expanded', 'true')
      await expect(page.locator(`[id="${await b.getAttribute('aria-controls')}"]`)).toBeVisible()
      // the ayah's header is named by its reference, not its words
      const ay = await head(page, 'ayah').ariaSnapshot()
      expect(ay).not.toContain(String(q.text).split(/\s+/)[0])
    })

    test('with reduced motion the card opens with no motion', async ({ page }) => {
      await setup(page, { reduce: true })
      await open(page, lang)
      await head(page, 'hadith').click()
      const body = page.locator('.yd-frame[data-card="hadith"] .yd-body')
      await expect(body.locator('.dc-hadith-card')).toBeVisible()
      expect(await body.evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
      expect(await head(page, 'hadith').locator('.yd-turn svg').evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0s')
    })

    test('an existing reader whose cards were expanded: folded too, the order and the hidden cards kept', async ({ page }) => {
      const earlier = { cards: [{ id: 'hadith', on: true, size: 'expanded' }, { id: 'shortcuts', on: true, size: 'expanded' }, { id: 'ayah', on: true, size: 'expanded' }, { id: 'name', on: false, size: 'expanded' }], tilesOff: [] }
      await setup(page, { layout: earlier })
      await open(page, lang)
      await expect(page.locator('.dc-hadith-card, .dc-ayah-card')).toHaveCount(0)
      const order = await page.locator('.yd-frame').evaluateAll((els) => els.map((e) => e.getAttribute('data-card')))
      // the reader's order kept (the cards it lacked go in at their default places), the hidden card not drawn
      expect(order.indexOf('hadith')).toBeLessThan(order.indexOf('shortcuts'))
      expect(order.indexOf('shortcuts')).toBeLessThan(order.indexOf('ayah'))
      expect(order).not.toContain('name')
      for (const id of ['hadith', 'ayah']) await expect(head(page, id)).toHaveAttribute('aria-expanded', 'false')
    })

    test('«وسّع الكل» then «اختصر الكل», kept after a reload', async ({ page }) => {
      await setup(page)
      await open(page, lang)
      await page.getByTestId('yd-add').click()
      await page.getByTestId('yd-open-arrange').click()
      await page.getByRole('button', { name: H.expandAll, exact: true }).click()
      await page.locator('dialog[open] .sheet-head .icon-btn').click()
      await expect(page.locator('.dc-ayah-card')).toBeVisible()
      await expect(page.locator('[data-card="ayah"] .yd-kc')).toHaveCount(0)
      expect(JSON.parse((await stored(page))!).v).toBe(2)
      await page.reload()
      await expect(page.locator('.dc-ayah-card')).toBeVisible({ timeout: 15000 })
      await page.getByTestId('yd-add').click()
      await page.getByTestId('yd-open-arrange').click()
      await page.getByRole('button', { name: H.compactAll, exact: true }).click()
      await page.locator('dialog[open] .sheet-head .icon-btn').click()
      await expect(head(page, 'ayah')).toHaveAttribute('aria-expanded', 'false')
      expect(await stored(page)).toBeNull()
    })
  })
}
