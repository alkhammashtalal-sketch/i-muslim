import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import ur from '../src/i18n/ur'
import { versionText } from '../src/v2/update/version-text'
// Our server's routes only (/api/… at the root): on vite dev a glob «**/api/**» also caught the app's own modules
// under /src/api/ and the page never started (release 1.3's e2e pass).
const API = /^https?:\/\/[^/]+\/api\//

// The tafsir in the reader's language on the Mushaf's ayah sheet (add-on 0072-add160 §أ1; CLAUDE.md §1, the first
// rule), at 390 wide, in Italian, Urdu, Swahili and Portuguese. Our server's routes are answered here in the Worker's
// own shape from the data next is built from (no Worker, no network): /api/passage/:id?ml= with the ayah, al-Muyassar
// and the language's QuranEnc meaning (text, translator, version, footnotes, key, as worker/src/meaning.ts sends it),
// and /api/mukhtasar/:s/:a?lang= from data/raw/quranenc-mokhtasar (Italian answered 404 with BEFORE=1, as the Worker
// did at 1.2). Held after the change:
//   - Italian: «اشرح لي بلغتي» opens al-Mukhtasar in Italian, its text byte for byte, credited like the others;
//   - Urdu, Swahili, Portuguese: it opens the translator's footnotes on that ayah, byte for byte the QuranEnc row's,
//     labelled «الحواشي · <translator>» with the encyclopedia's version and the translation's link; Urdu's reviewed
//     al-Muyassar (2:255) stays under them;
//   - the Arabic al-Muyassar stays where it was, and nothing scrolls sideways.
//   PROCESSED_DIR=<data/processed> BASE_URL=http://localhost:<port> npx playwright test e2e/tafsir-langs-0072-add160.spec.ts --project=mobile
// SHOTS=<dir> saves one picture per language (<lang>-after.png, or <lang>-before.png with BEFORE=1).
test.use({ serviceWorkers: 'block' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: 390 wide')

const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const RAW = path.join(ROOT, 'data/raw')
const HAVE = fs.existsSync(path.join(PROCESSED, 'quran.jsonl')) && fs.existsSync(path.join(RAW, 'quranenc/MANIFEST.json'))
test.skip(!HAVE, 'the texts come from data/processed and data/raw, outside git')
const BEFORE = process.env.BEFORE === '1'
const SHOTS = process.env.SHOTS ?? ''

type Row = Record<string, string>
const CASES = [
  { lang: 'it', key: 'italian_rwwad', sura: 2, aya: 255 },
  { lang: 'ur', key: 'urdu_junagarhi', sura: 2, aya: 255 },
  { lang: 'sw', key: 'swahili_rwwad', sura: 1, aya: 2 },
  { lang: 'pt', key: 'portuguese_nasr', sura: 2, aya: 255 },
] as const

const manifest = HAVE ? (JSON.parse(fs.readFileSync(path.join(RAW, 'quranenc/MANIFEST.json'), 'utf8')) as { keys: Record<string, { version: string }> }) : { keys: {} }
const quran = new Map<string, Row>()
function quranRow(id: string): Row | undefined {
  if (!quran.size)
    for (const line of fs.readFileSync(path.join(PROCESSED, 'quran.jsonl'), 'utf8').split('\n')) {
      const m = line.match(/^\{"id": ?"(quran:(1|2):\d+)"/)
      if (m) quran.set(m[1], JSON.parse(line))
    }
  return quran.get(id)
}
const raw = (dir: string, s: number) => (JSON.parse(fs.readFileSync(path.join(RAW, dir, `${s}.json`), 'utf8')) as { result: Row[] }).result
/** The translator as next holds it (data/processed/meanings*.jsonl), for the key's language. */
function translatorOf(lang: string): string {
  for (const f of ['meanings.jsonl', 'meanings-add60.jsonl', 'meanings-add158.jsonl']) {
    const p = path.join(PROCESSED, f)
    if (!fs.existsSync(p)) continue
    const text = fs.readFileSync(p, 'utf8')
    const at = text.indexOf(`{"lang":"${lang}","sura":1,"aya":1,`)
    if (at >= 0) return JSON.parse(text.slice(at, text.indexOf('\n', at))).translator
  }
  throw new Error(`no translator for ${lang}`)
}
/** The meaning as worker/src/meaning.ts sends it for a QuranEnc row. */
function meaningOf(lang: string, key: string, sura: number, aya: number) {
  const a = raw(`quranenc/${key}`, sura).find((x) => Number(x.aya) === aya)!
  return { lang, text: a.translation, translator: translatorOf(lang), version: manifest.keys[key].version, footnotes: a.footnotes?.trim() ? a.footnotes : null, source_key: key }
}
function mukhtasarOf(lang: string, sura: number, aya: number) {
  if (lang !== 'it') return null
  const a = raw('quranenc-mokhtasar/italian_mokhtasar', sura).find((x) => Number(x.aya) === aya)!
  return a.translation
}

/** The interface strings of a pack language (web/src/i18n/packs/<lang>.json). */
const stringsOf = (lang: string) =>
  (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../src/i18n/packs/${lang}.json`), 'utf8')) as Record<string, Record<string, string>>)['web/src/i18n#STRINGS'] as unknown as typeof ur

async function open(page: Page, c: (typeof CASES)[number], errors: string[]) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(API, (r) => r.fulfill({ status: 404, json: { ok: false } }))
  await page.route('**/api/sura/*', (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = [...Array(n === 1 ? 7 : 286)].map((_, i) => quranRow(`quran:${n}:${i + 1}`)!).map((q) => ({ aya: Number(q.aya), id: q.id, text: q.text, page: Number(q.page) }))
    return r.fulfill({ json: { n, name: quranRow(`quran:${n}:1`)!.sura_name, basmala: n === 1 ? null : 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', ayat } })
  })
  await page.route('**/api/passage/*', (r) => {
    const u = new URL(r.request().url())
    const id = decodeURIComponent(u.pathname.split('/').pop()!)
    const q = quranRow(id)
    if (!q || u.searchParams.get('with')) return r.fulfill({ status: 404, json: { ok: false } })
    const [, s, a] = id.split(':').map(Number)
    const ml = u.searchParams.get('ml')
    const p = {
      id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true,
      ayah: { sura: s, aya: a, page: Number(q.page), suraName: q.sura_name, suraAyat: s === 1 ? 7 : 286, urlEn: q.url_en },
      tafsir: [{ key: 'muyassar', name: 'التفسير الميسر', text: q.muyassar, paragraphs: [q.muyassar], ref: '', url: q.url.replace('/saadi/', '/muyassar/') }],
    }
    return r.fulfill({ json: ml === c.lang ? { ...p, meaning: meaningOf(c.lang, c.key, s, a) } : p })
  })
  await page.route('**/api/mukhtasar/**', (r) => {
    const u = new URL(r.request().url())
    const [s, a] = u.pathname.split('/').slice(-2).map(Number)
    const lang = u.searchParams.get('lang') ?? ''
    if (lang === 'it' && BEFORE) return r.fulfill({ status: 404, json: { ok: false } }) // the Worker at 1.2 (NOT_SHOWN)
    const text = mukhtasarOf(lang, s, a)
    return r.fulfill({ json: text ? { text, book_title: 'المختصر في تفسير القرآن الكريم', lang, source: 'quranenc', version: '1.0.0', source_key: 'italian_mokhtasar' } : { found: false } })
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`/quran/${c.sura}/${c.aya}?lang=${c.lang}&theme=light`)
  const sheet = page.locator('dialog.sheet[open]')
  await expect(sheet.locator('.meaning-block')).toBeVisible({ timeout: 20_000 })
  await expect(sheet.locator('#muyassar-text')).toBeVisible()
  return sheet
}

for (const c of CASES)
  test(`${c.lang} ${c.sura}:${c.aya}: the tafsir in the reader’s language${BEFORE ? ' (before)' : ''}`, async ({ page }) => {
    const t = c.lang === 'ur' ? ur : stringsOf(c.lang)
    const errors: string[] = []
    const sheet = await open(page, c, errors)
    const m = meaningOf(c.lang, c.key, c.sura, c.aya)
    const btn = sheet.getByRole('button', { name: t.explainMine })
    if (BEFORE) {
      // at 1.2: Urdu opens its reviewed al-Muyassar only; Italian, Swahili and Portuguese have no button here
      if (c.lang === 'ur') await btn.click()
      else await expect(btn).toHaveCount(0)
      await expect(sheet.getByTestId('translator-footnotes')).toHaveCount(0)
      await (c.lang === 'ur' ? sheet.locator('.explain-box').first() : sheet.locator('#muyassar-h')).scrollIntoViewIfNeeded()
    } else {
      await btn.click()
      if (c.lang === 'it') {
        const box = sheet.locator('section.explain-box', { hasText: t.mukhtasarTitle })
        await expect(box.locator('p.explanation')).toHaveText(mukhtasarOf('it', c.sura, c.aya)!, { useInnerText: false })
        expect(await box.locator('p.explanation').evaluate((e) => e.textContent)).toBe(mukhtasarOf('it', c.sura, c.aya))
        await expect(box.locator('p.explanation')).toHaveAttribute('lang', 'it')
        await expect(box.getByRole('link')).toHaveAttribute('href', /quranenc\.com\/en\/browse\/italian_mokhtasar$/)
        await expect(sheet.getByTestId('translator-footnotes')).toHaveCount(0)
        await box.scrollIntoViewIfNeeded()
      } else {
        expect(m.footnotes, 'the case is an ayah with a footnote').toBeTruthy()
        const box = sheet.getByTestId('translator-footnotes')
        await expect(box).toBeVisible()
        // verbatim: the paragraph's text is the row's footnotes, byte for byte
        expect(await box.locator('p.explanation').evaluate((e) => e.textContent)).toBe(m.footnotes)
        await expect(box.locator('p.explanation')).toHaveAttribute('lang', c.lang)
        await expect(box.locator('p.explanation')).toHaveAttribute('dir', c.lang === 'ur' ? 'rtl' : 'ltr')
        await expect(box.locator('.explain-title')).toHaveText(`${t.meaningFootnotes} · ${m.translator}`)
        const link = box.getByRole('link')
        await expect(link).toHaveText(t.quranEncEdition.replace('{v}', versionText(m.version, c.lang)))
        await expect(link).toHaveAttribute('href', new RegExp(`quranenc\\.com/(en|${c.lang})/browse/${c.key}$`))
        // Urdu's reviewed al-Muyassar (published for 2:255) stays, after the footnotes
        if (c.lang === 'ur') await expect(sheet.locator('.explain-box')).toHaveCount(2)
        await box.scrollIntoViewIfNeeded()
      }
    }
    // al-Muyassar in Arabic is still there, the meaning block too, and nothing scrolls sideways
    await expect(sheet.locator('#muyassar-text')).toHaveAttribute('lang', 'ar')
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }))
    expect(w.doc).toBeLessThanOrEqual(w.win)
    expect(errors).toEqual([])
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.screenshot({ path: path.join(SHOTS, `${c.lang}-${BEFORE ? 'before' : 'after'}.png`) })
    }
  })
