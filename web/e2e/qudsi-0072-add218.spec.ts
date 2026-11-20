import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { QUDSI } from '../src/v2/home/qudsi/strings-qudsi'
import { HADITH } from '../src/v2/hadith/strings'
import { namesRoute } from './names-stub'
import { numberLocale } from '../src/i18n/digits'

// «الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218; decision 231) on a preview, in Arabic, English and Urdu (an
// RTL language), on the phone's width:
//   Q  the card folded by default under «حديث اليوم»; opened: «N من M — the book», the language's digits, the book's
//      line linking to the hadith's Shamela page, the hadith whole as stored, the takhrij and grade as written, and
//      HadeethEnc's explanation folded; outside Arabic HadeethEnc's own translation under the Arabic
//   H  «حديث اليوم» opened: «N من M2», its own set's number, in the language's digits
// The day's texts are the Worker's answers for the day, built from the real rows (data/processed/qudsi-1.3.json and
// data/processed/hadith.jsonl, outside git) by the Worker's own rule (worker/src/config/qudsi-day.json).
// SHOTS=dir saves each opened card.
//   npx vite preview --port 5261 && BASE_URL=http://localhost:5261 npx playwright test e2e/qudsi-0072-add218.spec.ts --project=mobile
const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const BOOK = path.join(PROCESSED, 'qudsi-1.3.json')
const HADITHS = path.join(PROCESSED, 'hadith.jsonl')
test.skip(!fs.existsSync(BOOK) || !fs.existsSync(HADITHS), 'needs data/processed/qudsi-1.3.json and hadith.jsonl (outside git)')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })

const SHOTS = process.env.SHOTS ?? ''
const START = Date.parse('2026-11-25T09:00:00+03:00')
type BookRow = { n: number; text: string; grade: string; takhrij: string; more?: { text: string; takhrij?: string; grade?: string }[]; page_num: number; url: string; hadeethenc: { id: string } | null }
const book = fs.existsSync(BOOK) ? (JSON.parse(fs.readFileSync(BOOK, 'utf8')) as { m: number; rows: BookRow[] }) : { m: 0, rows: [] }
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config/qudsi-day.json'), 'utf8')) as { m: number; epoch: string; langs: Record<string, number[]> }
type HRow = { id: string; lang: string; title: string | null; hadeeth: string; attribution: string | null; grade: string | null; explanation: string | null; version?: string }
const ids = new Set(book.rows.map((r) => r.hadeethenc?.id).filter(Boolean) as string[])
const he = new Map<string, HRow>()
if (fs.existsSync(HADITHS))
  for (const line of fs.readFileSync(HADITHS, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line) as HRow
    if (ids.has(r.id)) he.set(`${r.id}:${r.lang}`, r)
  }

/** The Worker's rule (worker/src/qudsi.ts qudsiNumber). */
const dayNo = (t: number) => Math.floor(Date.parse(`${new Date(t + 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00Z`) / 86_400_000) - Math.floor(Date.parse(`${cfg.epoch}T00:00:00Z`) / 86_400_000)
const mod = (a: number, n: number) => ((a % n) + n) % n
const numberFor = (lang: string) => (lang === 'ar' ? mod(dayNo(START), cfg.m) + 1 : cfg.langs[lang][mod(dayNo(START), cfg.langs[lang].length)])
const toHadith = (r: HRow) => ({
  id: r.id, lang: r.lang, title: r.title, text: r.hadeeth, intro: null, attribution: r.attribution, grade: r.grade, explanation: r.explanation, hints: [], words: [], reference: null,
  categories: [], class: 'sahih', tier: '1', version: r.version ?? null, url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})
const POS = { n: 412, m: 1056 }

async function stub(page: Page) {
  const q = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/samples/quran.sample.jsonl'), 'utf8').split('\n')[0])
  const h = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/samples/hadith.sample.jsonl'), 'utf8').split('\n')[0])
  const passage = { id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true, ayah: { sura: q.sura, aya: q.aya, page: q.page, suraName: q.sura_name, suraAyat: 7 } }
  const dayHadith = { ...toHadith({ ...h, lang: 'ar' }), url: `https://hadeethenc.com/ar/browse/hadith/${h.id}` }
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url())
    const lang = u.searchParams.get('lang') ?? 'ar'
    if (u.pathname.startsWith('/api/passage/quran:')) return r.fulfill({ json: passage })
    if (u.pathname === '/api/today')
      return r.fulfill({ json: { day: '2026-11-25', hadith: lang === 'ar' ? { ar: dayHadith } : { ar: dayHadith, tr: { ...dayHadith, lang } }, pos: POS } })
    if (u.pathname === '/api/qudsi/today') {
      const n = numberFor(lang)
      const row = book.rows[n - 1]
      const id = row.hadeethenc?.id
      const ar = id ? he.get(`${id}:ar`) : null
      const tr = id && lang !== 'ar' ? he.get(`${id}:${lang}`) : null
      const item = { n, text: row.text, grade: row.grade, takhrij: row.takhrij, more: row.more ?? [], page_num: row.page_num, url: row.url }
      return r.fulfill({ json: { day: '2026-11-25', m: book.m, n, item, he: ar ? { ar: toHadith(ar), ...(tr ? { tr: toHadith(tr) } : {}) } : null } })
    }
    return r.fallback()
  })
  await namesRoute(page)
  await page.route('**/api/**', (r, req) => (/\/api\/(passage|today|names|qudsi)/.test(req.url()) ? r.fallback() : r.fulfill({ status: 404, json: { ok: false } })))
}

/** The app's own digits for the language (web/src/quran/format.ts numFmt). */
const digits = (lang: string, n: number) => new Intl.NumberFormat(numberLocale(lang), { useGrouping: false }).format(n)

for (const lang of ['ar', 'en', 'ur'] as const)
  test(`Q and H: ${lang}, the qudsi card and the hadith of the day numbered`, async ({ page }) => {
    await page.clock.install({ time: new Date(START) })
    await stub(page)
    await page.addInitScript(() => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`/?lang=${lang}&theme=light`)
    await expect(page.locator('.day-date')).toBeVisible({ timeout: 15000 })
    const n = numberFor(lang)
    const row = book.rows[n - 1]
    const s = QUDSI[lang]

    // the card right after «حديث اليوم», folded by default
    const order = await page.locator('.yd-frame').evaluateAll((els) => els.map((e) => e.getAttribute('data-card')))
    expect(order.indexOf('qudsi')).toBe(order.indexOf('hadith') + 1)
    const head = page.locator('.yd-frame[data-card="qudsi"] > .yd-kc')
    await expect(head).toBeVisible({ timeout: 15000 })
    await expect(head).toHaveAttribute('aria-expanded', 'false')
    await expect(head.locator('.yd-k1')).toHaveText(s.title)
    await expect(page.locator('.yd-frame[data-card="qudsi"] [data-testid="qudsi-day"]')).toHaveCount(0)
    await head.click()
    await expect(head).toHaveAttribute('aria-expanded', 'true')
    const card = page.locator('.yd-frame[data-card="qudsi"] .yd-body [data-testid="qudsi-day"]')
    await expect(card).toBeVisible()
    await expect(card.locator('.dc-title')).toHaveText(s.title)
    // «١٢ من ١٦٤ — the book», in the language's digits; the book's line links to the hadith's Shamela page
    const of = s.of.replace('{n}', digits(lang, n)).replace('{m}', digits(lang, book.m))
    await expect(card.getByTestId('qudsi-count')).toHaveText(`${of} — ${s.source}`)
    await expect(card.getByTestId('qudsi-source')).toHaveAttribute('href', row.url)
    // the hadith whole as stored (the line breaks between its paragraphs aside), the takhrij and grade as written
    expect((await card.getByTestId('qudsi-text').innerText()).replace(/\s+/g, ' ').trim()).toBe(row.text.replace(/\s+/g, ' ').trim())
    await expect(card.getByTestId('qudsi-grade')).toContainText(row.takhrij)
    await expect(card.getByTestId('qudsi-grade')).toContainText(row.grade)
    const id = row.hadeethenc?.id
    if (lang !== 'ar') {
      // outside Arabic, HadeethEnc's own translation (the Worker gives only a hadith the reader can understand)
      const tr = he.get(`${id}:${lang}`)!
      await expect(card.getByTestId('qudsi-tr').locator('.dc-tr-label')).toHaveText(HADITH[lang].translation)
      expect((await card.getByTestId('qudsi-tr').locator('.dc-tr-text').innerText()).trim()).toBe(tr.hadeeth.trim())
    } else await expect(card.getByTestId('qudsi-tr')).toHaveCount(0)
    const expl = id ? he.get(`${id}:${lang}`)?.explanation?.trim() : null
    if (expl) {
      const d = card.getByTestId('qudsi-sharh')
      await expect(d).not.toHaveAttribute('open', '')
      await d.locator('summary').click()
      await expect(d.locator('.qd-sharh-text')).toBeVisible()
    }
    // no Latin letters inside the Arabic of the card's own lines in Arabic (CLAUDE.md §8)
    if (lang === 'ar') expect(await card.getByTestId('qudsi-count').innerText()).not.toMatch(/[A-Za-z0-9]/)
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await card.screenshot({ path: path.join(SHOTS, `qudsi-${lang}.png`) })
      // the card's head as the reader sees it on opening
      await card.locator('.dc-title').evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.screenshot({ path: path.join(SHOTS, `qudsi-${lang}-top.png`) })
    }

    // «حديث اليوم»: «N من M2» from its own set
    const hh = page.locator('.yd-frame[data-card="hadith"] > .yd-kc')
    await hh.click()
    const hc = page.locator('.yd-frame[data-card="hadith"] .yd-body .dc-hadith-card')
    await expect(hc.getByTestId('hadith-count')).toHaveText(s.of.replace('{n}', digits(lang, POS.n)).replace('{m}', digits(lang, POS.m)))
    if (SHOTS) await hc.screenshot({ path: path.join(SHOTS, `hadith-${lang}.png`) })
    // the ayah of the day keeps no number
    const ah = page.locator('.yd-frame[data-card="ayah"] > .yd-kc')
    await ah.click()
    await expect(page.locator('.yd-frame[data-card="ayah"] .yd-body [data-testid="hadith-count"], .yd-frame[data-card="ayah"] .yd-body [data-testid="qudsi-count"]')).toHaveCount(0)
  })
