import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { QUDSI } from '../src/v2/home/qudsi/strings-qudsi'
import { HADITH } from '../src/v2/hadith/strings'
import { namesRoute } from './names-stub'
import { numberLocale } from '../src/i18n/digits'
import { HOME_CARDS } from '../src/v2/home/yourday/strings'
import { WIDGET_STRINGS } from '../src/native/widget-strings'
import { narratorLine, qudsiTakhrij, takhrijSaid } from '../../worker/src/qudsi-text'

// «الحديث القدسي لليوم» (add-ons 0072-add217–add219, 0072-add225; decisions 231, 250, 251(أ)) on a preview, in Arabic,
// English and Urdu (an RTL language), on the phone's width:
//   Q  the card folded by default right after «اسم الله لليوم» (add-on 0072-add220 §2), in the widget's look (add-on
//      0072-add220 §3, decision 260(ج)): the sky with the title and «حديث N من 164» in the language's digits, then the
//      narrator line (outside Arabic the start of HadeethEnc's translation) with the grade and the takhrij in words;
//      opened: the sky stays as its top with the count, then the hadith whole as stored, the takhrij and grade, and
//      «شارك»; no book, author or Shamela link anywhere (add-on 0072-add225 §1); HadeethEnc's explanation folded;
//      outside Arabic HadeethEnc's own translation under the Arabic
//   H  «حديث اليوم»: «N من M2», its own set's number, in the language's digits, on its card's head
//   A  add-on 0072-add219: arranged in «رتّب يومك» by «أعلى / أسفل», kept after a reload; hidden from the long press's
//      sheet and added back from «+ أضف كرتًا»; a layout saved by an earlier 1.3 build (the card after «حديث اليوم»)
//      gets it right after «اسم الله لليوم»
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
type BookRow = { n: number; text: string; grade: string; takhrij: string; more?: { text: string; takhrij?: string; grade?: string }[]; hadeethenc: { id: string } | null }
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
/** With the day-hadith files in the build (scripts/ingest/hadith-day-bundle.mjs) the card's «N من M2» is the Worker's rule, not the stub's. */
const DAY_FILES = fs.existsSync(path.resolve(import.meta.dirname, '../public/hadith-day/ar.json'))
/** The Worker's dayPos (worker/src/hadith.ts) from the generated files: in the language's own list, else among the Arabic seqs that can take a day. */
function dayPos(lang: string, at: number): { n: number; m: number } | null {
  const day = Math.floor(Date.parse(`${new Date(at + 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00Z`) / 86_400_000)
  const read = (f: string) => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../public/hadith-day/${f}.json`), 'utf8'))
  const own: number[] = lang === 'ar' ? [] : read(lang).seqs
  if (own.length) return { n: (day % own.length) + 1, m: own.length }
  const ar = read('ar') as { n: number; long: number[]; exclude: number[] }
  const skip = new Set([...ar.long, ...ar.exclude])
  let seq = day % ar.n
  if (skip.has(seq)) {
    seq = (seq + Math.floor(ar.n / 2)) % ar.n
    for (let k = 0; k < ar.n && skip.has(seq); k++) seq = (seq + 1) % ar.n
  }
  const list = Array.from({ length: ar.n }, (_, s) => s).filter((s) => !skip.has(s))
  return { n: list.indexOf(seq) + 1, m: list.length }
}
const posFor = (lang: string) => (DAY_FILES ? dayPos(lang, START) ?? POS : POS)

async function stub(page: Page) {
  const q = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/samples/quran.sample.jsonl'), 'utf8').split('\n')[0])
  const h = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/samples/hadith.sample.jsonl'), 'utf8').split('\n')[0])
  const passage = { id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true, ayah: { sura: q.sura, aya: q.aya, page: q.page, suraName: q.sura_name, suraAyat: 7 } }
  const dayHadith = { ...toHadith({ ...h, lang: 'ar' }), url: `https://hadeethenc.com/ar/browse/hadith/${h.id}` }
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => {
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
      // what the Worker sends (worker/src/qudsi.ts): no Shamela link nor page, the takhrij in words by the key
      const more = (row.more ?? []).map((x) => (x.takhrij ? { ...x, takhrij: takhrijSaid(x.takhrij) } : x))
      // the takhrij as the Worker says it since add-on 0072-add240 §2: HadeethEnc's attribution, else the key's words
      const item = { n, text: row.text, grade: row.grade, takhrij: qudsiTakhrij(row.takhrij, row.hadeethenc ? he.get(`${row.hadeethenc.id}:ar`)?.attribution : null), narrator: narratorLine(row.text), more }
      return r.fulfill({ json: { day: '2026-11-25', m: book.m, n, item, he: ar ? { ar: toHadith(ar), ...(tr ? { tr: toHadith(tr) } : {}) } : null } })
    }
    return r.fallback()
  })
  await namesRoute(page)
  await page.route(/^https?:\/\/[^/]+\/api\//, (r, req) => (/\/api\/(passage|today|names|qudsi)/.test(req.url()) ? r.fallback() : r.fulfill({ status: 404, json: { ok: false } })))
}

const norm = (t: string) => t.replace(/\s+/g, ' ').trim()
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
    await expect(page.locator('.v2-home')).toBeVisible({ timeout: 15000 })
    const n = numberFor(lang)
    const row = book.rows[n - 1]
    const s = QUDSI[lang]

    // the card right after «اسم الله لليوم», then «آية اليوم» (add-on 0072-add220 §2), folded by default
    const order = await page.locator('.yd-frame').evaluateAll((els) => els.map((e) => e.getAttribute('data-card')))
    expect(order.indexOf('qudsi')).toBe(order.indexOf('name') + 1)
    expect(order.indexOf('ayah')).toBe(order.indexOf('qudsi') + 1)
    const head = page.locator('.yd-frame[data-card="qudsi"] > [data-yd-head]')
    await expect(head).toBeVisible({ timeout: 15000 })
    await expect(head).toHaveAttribute('aria-expanded', 'false')
    await expect(head).toHaveClass(/\bwc\b/)
    await expect(head.locator('.wc-skytitle')).toHaveText(s.title)
    const count = s.count.replace('{n}', digits(lang, n)).replace('{m}', digits(lang, book.m))
    // add-on 0072-add240 §2: HadeethEnc's attribution of the matched hadith, else the key's words (worker/src/qudsi-text.ts)
    const said = qudsiTakhrij(row.takhrij, row.hadeethenc ? he.get(`${row.hadeethenc.id}:ar`)?.attribution : null)
    const id = row.hadeethenc?.id
    const trRow = id && lang !== 'ar' ? he.get(`${id}:${lang}`) ?? null : null
    // folded: the sky with the count, then the narrator line (outside Arabic the translation's first words), the grade
    // and the takhrij (outside Arabic HadeethEnc's own grade and attribution in the language, where it gives them)
    await expect(head.getByTestId('qudsi-count')).toHaveText(count)
    if (lang === 'ar') await expect(head.getByTestId('qudsi-narrator')).toHaveText(narratorLine(row.text) ?? '')
    else {
      await expect(head.getByTestId('qudsi-narrator')).toHaveAttribute('lang', lang)
      expect(norm(trRow!.hadeeth).startsWith(norm(await head.getByTestId('qudsi-narrator').innerText()).replace(/…$/, ''))).toBe(true)
    }
    await expect(head.locator('.wc-badge')).toHaveText(trRow?.grade?.trim() || row.grade)
    await expect(head.getByTestId('qudsi-takhrij')).toHaveText(trRow?.attribution?.trim() || said)
    await expect(page.locator('.yd-frame[data-card="qudsi"] [data-testid="qudsi-day"]')).toHaveCount(0)
    await head.click()
    await expect(head).toHaveAttribute('aria-expanded', 'true')
    const card = page.locator('.yd-frame[data-card="qudsi"] .yd-body [data-testid="qudsi-day"]')
    await expect(card).toBeVisible()
    // the open card's top: the sky with the title and «حديث ١٢ من ١٦٤»; no book, author or Shamela link (add-on 0072-add225 §1)
    await expect(head.locator('.wc-skytitle')).toHaveText(s.title)
    await expect(head.getByTestId('qudsi-count')).toHaveText(count)
    await expect(page.locator('.yd-frame[data-card="qudsi"] a[href*="shamela"]')).toHaveCount(0)
    expect(await page.locator('.yd-frame[data-card="qudsi"]').innerText()).not.toMatch(/العدوي|الصحيح المسند|Adawi|Musnad/)
    // the hadith whole as stored (the line breaks between its paragraphs aside), the takhrij in words and the grade
    expect(norm(await card.getByTestId('qudsi-text').innerText())).toBe(norm(row.text))
    await expect(card.getByTestId('qudsi-grade')).toContainText(said)
    await expect(card.getByTestId('qudsi-grade')).toContainText(row.grade)
    // «شارك», 44 px at least
    const share = card.getByTestId('qudsi-share')
    await expect(share).toHaveText(WIDGET_STRINGS[lang].share)
    expect((await share.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    if (lang !== 'ar') {
      // outside Arabic, HadeethEnc's own translation (the Worker gives only a hadith the reader can understand)
      const tr = card.getByTestId('qudsi-tr')
      await expect(tr.locator('.wc-h')).toHaveText(HADITH[lang].translation)
      // the translation's own text (the line under it, its grade and attribution, is .wc-src)
      expect((await tr.locator(`> span[lang="${trRow!.lang}"]:not(.wc-src)`).innerText()).trim()).toBe(trRow!.hadeeth.trim())
    } else await expect(card.getByTestId('qudsi-tr')).toHaveCount(0)
    const expl = id ? he.get(`${id}:${lang}`)?.explanation?.trim() : null
    if (expl) {
      const d = card.getByTestId('qudsi-sharh')
      await expect(d).not.toHaveAttribute('open', '')
      await d.locator('summary').click()
      await expect(d.locator('.qd-sharh-text')).toBeVisible()
    }
    // no Latin letters inside the Arabic of the card's own lines in Arabic (CLAUDE.md §8)
    if (lang === 'ar') {
      expect(await head.getByTestId('qudsi-count').innerText()).not.toMatch(/[A-Za-z0-9]/)
      expect(await card.getByTestId('qudsi-grade').innerText()).not.toMatch(/[A-Za-z0-9]/)
    }
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.locator('.yd-frame[data-card="qudsi"]').screenshot({ path: path.join(SHOTS, `qudsi-${lang}.png`) })
      // the card's head as the reader sees it on opening
      await head.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await page.screenshot({ path: path.join(SHOTS, `qudsi-${lang}-top.png`) })
    }

    // «حديث اليوم»: «N من M2» from its own set
    const hh = page.locator('.yd-frame[data-card="hadith"] > [data-yd-head]')
    const m2 = s.of.replace('{n}', digits(lang, posFor(lang).n)).replace('{m}', digits(lang, posFor(lang).m))
    await expect(hh.locator('.wc-headrow .wc-meta')).toHaveText(m2)
    await hh.click()
    const hc = page.locator('.yd-frame[data-card="hadith"] .yd-body [data-testid="wc-hadith-body"]')
    await expect(hc).toBeVisible()
    await expect(hh.locator('.wc-headrow .wc-meta')).toHaveText(m2)
    if (SHOTS) await page.locator('.yd-frame[data-card="hadith"]').screenshot({ path: path.join(SHOTS, `hadith-${lang}.png`) })
    // the ayah of the day keeps no number
    const ah = page.locator('.yd-frame[data-card="ayah"] > [data-yd-head]')
    await ah.click()
    await expect(page.locator('.yd-frame[data-card="ayah"] .yd-body')).toBeVisible()
    await expect(page.locator('.yd-frame[data-card="ayah"] [data-testid="hadith-count"], .yd-frame[data-card="ayah"] [data-testid="qudsi-count"]')).toHaveCount(0)
  })

// ---------- A: add-on 0072-add219 (the place since add-on 0072-add220 §2)
const KEY = 'muslim.home.cards.v1'
async function openHome(page: Page, layout: unknown = null) {
  await page.clock.install({ time: new Date(START) })
  await stub(page)
  await page.addInitScript(
    ([key, saved]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      if (!sessionStorage.getItem('qd-seeded')) {
        if (saved) localStorage.setItem(key as string, JSON.stringify(saved))
        else localStorage.removeItem(key as string)
        sessionStorage.setItem('qd-seeded', '1')
      }
    },
    [KEY, layout] as const,
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?lang=ar&theme=light')
  await expect(page.locator('.v2-home')).toBeVisible({ timeout: 15000 })
  await expect(page.locator('.yd-frame[data-card="qudsi"] > .yd-kc')).toBeVisible({ timeout: 15000 })
}
const cardOrder = (page: Page) => page.locator('.yd-frame').evaluateAll((els) => els.map((e) => e.getAttribute('data-card')))
const fillName = (t: string, name: string) => t.replace('{name}', name)

test('A: arranged by «أعلى / أسفل», kept after a reload; hidden and added back', async ({ page }) => {
  const H = HOME_CARDS.ar
  const title = QUDSI.ar.title
  await openHome(page)
  const before = await cardOrder(page)
  expect(before.indexOf('qudsi')).toBe(before.indexOf('name') + 1)
  // «رتّب يومك»: the card is listed, and «أسفل» moves it below «آية اليوم» (the screen reader's way)
  await page.getByTestId('yd-add').click()
  await page.getByTestId('yd-open-arrange').click()
  await expect(page.getByTestId('yd-arrange')).toBeVisible()
  await expect(page.locator('.yd-rows[data-group="shown"] .yd-row[data-id="qudsi"]')).toHaveCount(1)
  await page.getByRole('button', { name: fillName(H.down, title) }).click()
  const rows = await page.locator('.yd-rows[data-group="shown"] .yd-row').evaluateAll((els) => els.map((e) => e.getAttribute('data-id')))
  expect(rows.indexOf('qudsi')).toBe(rows.indexOf('ayah') + 1)
  await page.locator('dialog[open] .sheet-head .icon-btn').click()
  const moved = await cardOrder(page)
  expect(moved.indexOf('qudsi')).toBe(moved.indexOf('ayah') + 1)
  // reload: its place is kept
  await page.reload()
  await expect(page.locator('.yd-frame[data-card="qudsi"] > .yd-kc')).toBeVisible({ timeout: 15000 })
  expect(await cardOrder(page)).toEqual(moved)
  // the long press's sheet hides it; «+ أضف كرتًا» brings it back in its place
  const head = page.locator('.yd-frame[data-card="qudsi"] > .yd-kc')
  await head.scrollIntoViewIfNeeded()
  const b = (await head.boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + Math.min(30, b.height / 2))
  await page.mouse.down()
  await page.clock.runFor(700)
  await page.mouse.up()
  await page.getByTestId('yd-menu').getByRole('button', { name: H.hideThis }).click()
  await expect(page.locator('.yd-frame[data-card="qudsi"]')).toHaveCount(0)
  await page.getByTestId('yd-add').click()
  await page.locator('.yd-addrow[data-id="qudsi"]').getByRole('button', { name: fillName(H.addNamed, title) }).click()
  await page.locator('dialog[open] .sheet-head .icon-btn').click()
  await expect(page.locator('.yd-frame[data-card="qudsi"] > .yd-kc')).toBeVisible()
  expect(await cardOrder(page)).toEqual(moved)
})

test('A: «وسّع الكل» opens it with the others; «اختصر الكل» folds it', async ({ page }) => {
  const H = HOME_CARDS.ar
  await openHome(page)
  await page.getByTestId('yd-add').click()
  await page.getByTestId('yd-open-arrange').click()
  await page.getByRole('button', { name: H.expandAll, exact: true }).click()
  await page.locator('dialog[open] .sheet-head .icon-btn').click()
  await expect(page.locator('.yd-frame[data-card="qudsi"] [data-testid="qudsi-day"]')).toBeVisible()
  await expect(page.locator('.yd-frame[data-card="qudsi"] > .yd-kc')).toHaveCount(0)
  await page.getByTestId('yd-add').click()
  await page.getByTestId('yd-open-arrange').click()
  await page.getByRole('button', { name: H.compactAll, exact: true }).click()
  await page.locator('dialog[open] .sheet-head .icon-btn').click()
  await expect(page.locator('.yd-frame[data-card="qudsi"] > .yd-kc')).toHaveAttribute('aria-expanded', 'false')
})

test('A: a layout saved by an earlier 1.3 build (the card after «حديث اليوم») gets it right after «اسم الله لليوم», the rest as saved', async ({ page }) => {
  const saved = ['wird', 'shortcuts', 'hadith', 'ayah', 'qudsi', 'mawaqif', 'ramadan', 'name', 'salaf', 'shareAjr', 'nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'weather']
  await openHome(page, { cards: saved.map((id, k) => ({ id, on: k < 10, size: 'compact' })), tilesOff: [], v: 2 })
  const order = await cardOrder(page)
  const expected = ['shortcuts', 'hadith', 'ayah', 'mawaqif', 'ramadan', 'name', 'qudsi', 'salaf', 'shareAjr'].filter((id) => order.includes(id))
  expect(order).toEqual(expected)
})

// Offline (add-on 0072-add236 §2, 1.3.1): with the files in the app's copy (scripts/ingest/qudsi-bundle.mjs, made at build)
// the card needs no server: the qudsi route answers nothing and is never asked, and the day's text is still the book's.
test.describe('the card without the server', () => {
  test.skip(!fs.existsSync(path.join(ROOT, 'web/public/qudsi/ar.json')), 'needs web/public/qudsi (generated at build from data/processed)')
  for (const lang of ['ar', 'en'] as const)
    test(`${lang}: the day's hadith from the app's own files, no request to /api/qudsi`, async ({ page }) => {
      const asked: string[] = []
      await page.clock.install({ time: new Date(START) })
      await stub(page)
      await page.route(/\/api\/(qudsi|today)/, (r) => {
        asked.push(r.request().url())
        return r.abort()
      })
      await page.addInitScript(() => {
        localStorage.setItem('muslim.welcome.v1', '1')
        localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      })
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`/?lang=${lang}&theme=light`)
      await expect(page.locator('.v2-home')).toBeVisible({ timeout: 15000 })
      const n = numberFor(lang)
      const head = page.locator('.yd-frame[data-card="qudsi"] > [data-yd-head]')
      await expect(head).toBeVisible({ timeout: 15000 })
      await head.click()
      const card = page.locator('.yd-frame[data-card="qudsi"] .yd-body [data-testid="qudsi-day"]')
      await expect(head.getByTestId('qudsi-count')).toHaveText(QUDSI[lang].count.replace('{n}', digits(lang, n)).replace('{m}', digits(lang, book.m)))
      expect(norm(await card.getByTestId('qudsi-text').innerText())).toBe(norm(book.rows[n - 1].text))
      // «حديث اليوم» likewise from its files: its «N من M2» is the Worker's rule, and /api/today is never asked
      if (DAY_FILES) {
        const hh = page.locator('.yd-frame[data-card="hadith"] > [data-yd-head]')
        const pos = dayPos(lang, START)!
        await expect(hh.locator('.wc-headrow .wc-meta')).toHaveText(QUDSI[lang].of.replace('{n}', digits(lang, pos.n)).replace('{m}', digits(lang, pos.m)))
      }
      expect(asked).toEqual([])
    })
})
