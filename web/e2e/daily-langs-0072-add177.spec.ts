import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { NAME_CARD } from '../src/v2/daily/names/strings-name-card'
import { namesRoute } from './names-stub'

// Add-on 0072-add177 §2 (Talal, 15 November 20:44): no orphan Arabic text in the daily path for a reader of another
// language. For each of the 32 languages, 30 days on a clock stub, from the real data files (data/processed/hadith.jsonl,
// web/public/sharh, data/salaf-daily.json and data/method2/web, the Worker's config/hadith-day*.json):
//   D  data, for the 30 days of each language: the hadith of the day (the Worker's rule: its own list of the language,
//      decoded here from config/hadith-day-langs.json and checked against the rows) has HadeethEnc's text in the language
//      or our reviewed «معناه»; the salaf card has its saying's meaning in the language, or is not shown at all
//   U  the home page, one day in each language: the hadith card opened shows the translation or «معناه» under the
//      Arabic; the salaf card opened shows its meaning; the name card shows no Arabic explanation alone, only the link
//      «الشرح بالعربية»
//   npx vite preview --port 5232 && BASE_URL=http://localhost:5232 npx playwright test e2e/daily-langs-0072-add177.spec.ts --project=mobile
const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const HADITH_FILE = path.join(PROCESSED, 'hadith.jsonl')
test.skip(!fs.existsSync(HADITH_FILE), 'needs data/processed/hadith.jsonl (outside git)')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) as T
const LANGS = (fs.readFileSync(path.join(ROOT, 'shared/langs.ts'), 'utf8').match(/\{ code: '([a-z]{2})'/g) ?? []).map((m) => m.slice(9, 11))
const START = Date.parse('2026-11-16T09:00:00+03:00')
const DAYS = 30

type Row = { id: string; lang: string; title: string | null; hadeeth: string; hadeeth_intro?: string | null; attribution: string | null; grade: string | null; tier: string; class: string; mawquf?: boolean; categories: unknown; version?: string }
const rows = new Map<string, Map<string, Row>>()
if (fs.existsSync(HADITH_FILE))
  for (const line of fs.readFileSync(HADITH_FILE, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line) as Row
    if (!rows.has(r.id)) rows.set(r.id, new Map())
    rows.get(r.id)!.set(r.lang, r)
  }
const dayCfg = read<{ tier1_ar: number; categories: string[]; long_seq: number[]; exclude_seq: number[] }>('worker/src/config/hadith-day.json')
const langCfg = read<{ n: number; langs: Record<string, string> }>('worker/src/config/hadith-day-langs.json')
const list = (v: unknown) => (Array.isArray(v) ? v : typeof v === 'string' ? (JSON.parse(v) as unknown[]) : [])
const cats = new Set(dayCfg.categories.map(String))
const seqIds = [...rows.values()]
  .map((m) => m.get('ar'))
  .filter((r): r is Row => !!r && r.tier === '1' && String(r.grade ?? '').trim() === 'صحيح' && !r.mawquf && list(r.categories).some((c) => cats.has(String(c))))
  .map((r) => r.id)
  .sort((a, b) => Number(a) - Number(b))
const skip = new Set([...dayCfg.long_seq, ...dayCfg.exclude_seq])
const riyadhIndex = (t: number) => Math.floor(Date.parse(`${new Date(t + 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00Z`) / 86_400_000)
/** The Worker's rule (worker/src/hadith.ts daySeqIn), decoded from its config. */
function seqsOf(lang: string): number[] {
  const bin = Buffer.from(langCfg.langs[lang] ?? '', 'base64url')
  const out: number[] = []
  for (let k = 0; k < bin.length; k++) for (let j = 0; j < 8; j++) if (bin[k] & (1 << j)) out.push(k * 8 + j)
  return out.filter((s) => s < langCfg.n && !skip.has(s))
}
const dayId = (lang: string, t: number) => {
  const s = seqsOf(lang)
  return s.length ? seqIds[s[riyadhIndex(t) % s.length]] : null
}
/** The Arabic cycle before add-on 0072-add177 (worker/src/hadith.ts daySeq), for the count of orphan days it gave. */
const oldDayId = (t: number) => {
  const n = dayCfg.tier1_ar
  let seq = riyadhIndex(t) % n
  if (skip.has(seq)) {
    seq = (seq + Math.floor(n / 2)) % n
    for (let k = 0; k < n && skip.has(seq); k++) seq = (seq + 1) % n
  }
  return seqIds[seq]
}
const sharhFile = (lang: string, id: string) => path.join(ROOT, `web/public/sharh/${lang}/${id}.json`)
const sharhMemo = new Map<string, boolean>()
const hasSharh = (lang: string, id: string) => {
  const k = `${lang}/${id}`
  if (!sharhMemo.has(k)) sharhMemo.set(k, readSharh(lang, id))
  return sharhMemo.get(k)!
}
const readSharh = (lang: string, id: string) => {
  if (!fs.existsSync(sharhFile(lang, id))) return false
  const r = JSON.parse(fs.readFileSync(sharhFile(lang, id), 'utf8'))
  return r.label === 'ترجمة آلية' && r.mark === 'machine' && (r.rows?.sharh?.sentences ?? []).some((x: string) => x.trim())
}
const humanText = (lang: string, id: string) => rows.get(id)?.get(lang)?.hadeeth?.trim() || null
const understood = (lang: string, id: string) => !!humanText(lang, id) || hasSharh(lang, id)

const salaf = read<{ epoch: string; cards: { n: number }[] }>('data/salaf-daily.json')
const m2Index = read<{ salaf: string[] }>('data/method2/web/index.json')
type M2 = { salaf: { cards: Record<string, { text?: string }> } }
const m2Memo = new Map<string, M2 | null>()
const m2Of = (lang: string) => {
  if (!m2Memo.has(lang)) m2Memo.set(lang, m2Index.salaf.includes(lang) ? read<M2>(`data/method2/web/${lang}.json`) : null)
  return m2Memo.get(lang)!
}
const salafDayIn = (lang: string, t: number) => {
  const m2 = m2Of(lang)
  if (!m2) return null
  const ok = salaf.cards.filter((c) => !!m2.salaf.cards[String(c.n)]?.text?.trim())
  const d = riyadhIndex(t) - Math.floor(Date.parse(`${salaf.epoch}T00:00:00Z`) / 86_400_000)
  return ok.length ? ok[((d % ok.length) + ok.length) % ok.length] : null
}

test('D: 30 days in each of the 31 languages, the hadith of the day and the salaf card in the reader’s language or with its translated «معناه»', () => {
  expect(seqIds.length).toBe(dayCfg.tier1_ar)
  const before: Record<string, number> = {}
  for (const lang of LANGS.filter((l) => l !== 'ar')) {
    before[lang] = 0
    for (let d = 0; d < DAYS; d++) {
      const t = START + d * 86_400_000
      const id = dayId(lang, t)
      expect(id, `${lang} day ${d}: a hadith`).toBeTruthy()
      expect(understood(lang, id!), `${lang} day ${d}: hadith ${id}`).toBe(true)
      if (!understood(lang, oldDayId(t))) before[lang]++
      const c = salafDayIn(lang, t)
      // shown only where the language's method 2 rows are reviewed; there, always with the saying's meaning
      if (m2Of(lang)) expect(m2Of(lang)!.salaf.cards[String(c!.n)]?.text?.trim(), `${lang} day ${d}: salaf`).toBeTruthy()
    }
  }
  test.info().annotations.push({ type: 'orphan hadith days in 30 before add177', description: JSON.stringify(before) })
  console.log(`orphan hadith days in ${DAYS} under the Arabic cycle before add177: ${JSON.stringify(before)}`)
})

/** «الشرح بالعربية» in the language: the ten's table, or the later language's pack (web/src/i18n/packs). */
const sharhInArabic = (lang: string) => {
  const pack = path.join(ROOT, `web/src/i18n/packs/${lang}.json`)
  return fs.existsSync(pack)
    ? (JSON.parse(fs.readFileSync(pack, 'utf8'))['web/src/v2/daily/names/strings-name-card.ts#NAME_CARD'].sharhInArabic as string)
    : NAME_CARD[lang as keyof typeof NAME_CARD].sharhInArabic
}

/** The day's texts: the ayah from the samples, the hadith pair the Worker gives the language that day from the rows. */
async function stub(page: Page) {
  const q = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/samples/quran.sample.jsonl'), 'utf8').split('\n')[0])
  const passage = { id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true, ayah: { sura: q.sura, aya: q.aya, page: q.page, suraName: q.sura_name, suraAyat: 7 } }
  const toHadith = (r: Row) => ({
    id: r.id, lang: r.lang, title: r.title, text: r.hadeeth, intro: r.hadeeth_intro ?? null, attribution: r.attribution, grade: r.grade, explanation: null, hints: [], words: [], reference: null,
    categories: [], class: r.class, tier: r.tier, version: r.version ?? null, url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
  })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url())
    if (u.pathname.startsWith('/api/passage/quran:')) return r.fulfill({ json: passage })
    if (u.pathname === '/api/today') {
      const lang = u.searchParams.get('lang') ?? 'ar'
      const id = lang === 'ar' ? oldDayId(START) : dayId(lang, START)
      const ar = id ? rows.get(id)?.get('ar') : null
      const tr = id && lang !== 'ar' ? rows.get(id)?.get(lang) : null
      return r.fulfill({ json: { day: '2026-11-16', hadith: ar ? { ar: toHadith(ar), ...(tr?.hadeeth?.trim() ? { tr: toHadith(tr) } : {}) } : null } })
    }
    // the name card's hadiths (/api/adhkar/hadith/<id>): the Arabic row with HadeethEnc's row in the language beside it
    const th = u.pathname.match(/^\/api\/adhkar\/hadith\/(\d+)$/)
    if (th) {
      const lang = u.searchParams.get('lang') ?? 'ar'
      const ar = rows.get(th[1])?.get('ar')
      const tr = lang !== 'ar' ? rows.get(th[1])?.get(lang) : null
      if (!ar) return r.fulfill({ status: 404, json: { ok: false } })
      return r.fulfill({
        json: {
          id: ar.id, title: ar.title, text: ar.hadeeth, grade: ar.grade, attribution: ar.attribution, tier: ar.tier, version: ar.version ?? null,
          ...(tr?.hadeeth?.trim() ? { translation: { lang, title: tr.title, text: tr.hadeeth, grade: tr.grade, attribution: tr.attribution, version: tr.version ?? null } } : {}),
        },
      })
    }
    const sh = u.pathname.match(/^\/api\/sharh\/([a-z]{2})\/(\d+)$/)
    if (sh) return fs.existsSync(sharhFile(sh[1], sh[2])) ? r.fulfill({ path: sharhFile(sh[1], sh[2]), contentType: 'application/json' }) : r.fulfill({ status: 404, json: { ok: false } })
    return r.fallback()
  })
  await namesRoute(page)
  await page.route('**/api/**', (r, req) => (/\/api\/(passage|today|names|sharh|adhkar\/hadith)/.test(req.url()) ? r.fallback() : r.fulfill({ status: 404, json: { ok: false } })))
}

for (const lang of LANGS)
  test(`U: ${lang}, the day’s cards opened: the hadith, the salaf saying and the name in the reader’s language`, async ({ page }) => {
    await page.clock.install({ time: new Date(START) })
    await stub(page)
    await page.addInitScript(() => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`/?lang=${lang}&theme=light`)
    await expect(page.locator('.day-date')).toBeVisible({ timeout: 15000 })
    const hadithHead = page.locator('.yd-frame[data-card="hadith"] > .yd-kc')
    await expect(hadithHead).toBeVisible({ timeout: 15000 })
    await hadithHead.click()
    const card = page.locator('.yd-frame[data-card="hadith"] .yd-body .dc-hadith-card')
    await expect(card).toBeVisible()
    if (lang !== 'ar') {
      const id = dayId(lang, START)!
      const human = humanText(lang, id)
      if (human) await expect(card.getByTestId('day-hadith-tr').locator('.dc-tr-text')).toHaveText(human)
      else await expect(card.getByTestId('day-hadith-m2')).toBeVisible()
    }
    // the salaf card: in Arabic, and in each language with reviewed rows, its meaning under the saying; elsewhere absent
    const salafHead = page.locator('.yd-frame[data-card="salaf"] > .yd-kc')
    if (lang === 'ar' || m2Of(lang)) {
      await expect(salafHead).toBeVisible()
      await salafHead.click()
      const s = page.locator('.yd-frame[data-card="salaf"] .yd-body [data-testid="salaf-day"]')
      await expect(s).toBeVisible()
      if (lang !== 'ar') await expect(s.getByTestId('salaf-tr')).toBeVisible()
    } else await expect(salafHead).toHaveCount(0)
    // the name: outside Arabic no Arabic explanation alone in the card, the link «الشرح بالعربية» to the name's page
    const nameHead = page.locator('.yd-frame[data-card="name"] > .yd-kc')
    await expect(nameHead).toBeVisible()
    await nameHead.click()
    const nc = page.locator('.yd-frame[data-card="name"] .yd-body [data-testid="name-day"]')
    await expect(nc).toBeVisible()
    if (lang !== 'ar') {
      await expect(nc.locator('[data-sec="salaf"], [data-sec="heart"], [data-part="khilaf"]')).toHaveCount(0)
      await expect(nc.getByTestId('name-sharh-ar')).toHaveText(sharhInArabic(lang))
    } else await expect(nc.getByTestId('name-sharh-ar')).toHaveCount(0)
  })
