import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import config from '../src/config/saadi-translations.json' with { type: 'json' }
import TR from '../src/i18n/tr'
import { versionText } from '../src/v2/update/version-text'
// Our server's routes only (/api/… at the root): on vite dev a glob «**/api/**» also caught the app's own modules
// under /src/api/ and the page never started (release 1.3's e2e pass).
const API = /^https?:\/\/[^/]+\/api\//

// Decision 10 (relay/w1/0072-review-queue/decisions-1.3.md): al-Saʿdi's tafsir in the reader's language in the
// tafsir's place, at 390 wide on a plain web build, our server's routes answered here (no Worker, nothing from the
// network) from the data next is built from: /api/saadi-tr/:s/:a?lang= from data/processed/saadi-translations.jsonl
// (scripts/ingest/quranenc-saadi-build.mjs), /api/mukhtasar from data/raw/quranenc-mokhtasar. Held:
//   - Russian 2:255: under «Объясните на моём языке», «Тафсир ас-Саади» with the badge «Перевели люди», the text byte
//     for byte, lang ru, QuranEnc's version and the translation's link; the Arabic al-Saʿdi stays under its chip;
//   - Turkish 2:255: al-Mukhtasar first, al-Saʿdi in Turkish after it;
//   - Russian 1:3 (al-Saʿdi left it empty on QuranEnc's page): no al-Saʿdi box, the place as it was;
//   - nothing scrolls sideways.
//   cd web && BASE_URL=http://localhost:<port> npx playwright test e2e/saadi-tr-1.3.spec.ts --project=mobile
// SHOTS=<dir> saves a picture per case.
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, '390 px only')
const SHOTS = process.env.SHOTS ?? ''
const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const SAADI = path.join(PROCESSED, 'saadi-translations.jsonl')
const HAVE = fs.existsSync(path.join(PROCESSED, 'quran.jsonl')) && fs.existsSync(SAADI)
test.skip(!HAVE, 'needs data/processed (outside git)')

type Row = Record<string, string>
const quran = new Map<string, Row>()
function quranRow(id: string): Row | undefined {
  if (!quran.size)
    for (const line of fs.readFileSync(path.join(PROCESSED, 'quran.jsonl'), 'utf8').split('\n')) {
      const m = line.match(/^\{"id": ?"(quran:(1|2):\d+)"/)
      if (m) quran.set(m[1], JSON.parse(line))
    }
  return quran.get(id)
}
const saadi = new Map<string, { text: string; version: string; source_key: string }>()
function saadiOf(lang: string, s: number, a: number) {
  if (!saadi.size)
    for (const line of fs.readFileSync(SAADI, 'utf8').split('\n')) {
      if (!line.trim()) continue
      const r = JSON.parse(line)
      if (r.sura <= 2) saadi.set(`${r.lang}:${r.sura}:${r.aya}`, { text: r.text, version: r.version, source_key: r.source_key })
    }
  return saadi.get(`${lang}:${s}:${a}`) ?? null
}
const mukhtasarOf = (key: string, s: number, a: number) =>
  ((JSON.parse(fs.readFileSync(path.join(ROOT, 'data/raw/quranenc-mokhtasar', key, `${s}.json`), 'utf8')) as { result: Row[] }).result.find((x) => Number(x.aya) === a)?.translation ?? null)
const pack = (lang: string) => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../src/i18n/packs/${lang}.json`), 'utf8')) as Record<string, Record<string, string>>
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(300)
  await page.screenshot({ path: path.join(SHOTS, name) })
}

async function serve(page: Page, opts: { lang: string; meaning: Record<string, unknown>; mukhtasar?: { key: string; version: string } }) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(API, (r) => r.fulfill({ status: 404, json: { ok: false } }))
  await page.route(/\/api\/suras$/, (r) =>
    r.fulfill({ json: [1, 2].map((n) => ({ n, name: quranRow(`quran:${n}:1`)!.sura_name, ayat: n === 1 ? 7 : 286, page: Number(quranRow(`quran:${n}:1`)!.page) })) }),
  )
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
    return r.fulfill({
      json: {
        id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true,
        ayah: { sura: s, aya: a, page: Number(q.page), suraName: q.sura_name, suraAyat: s === 1 ? 7 : 286, urlEn: q.url_en },
        tafsir: [
          { key: 'muyassar', name: 'التفسير الميسر', text: q.muyassar, paragraphs: [q.muyassar], ref: '', url: q.url },
          { key: 'saadi', name: 'تفسير السعدي', text: q.saadi, paragraphs: [q.saadi], ref: '', url: q.url },
        ],
        ...(u.searchParams.get('ml') === opts.lang ? { meaning: opts.meaning } : {}),
      },
    })
  })
  await page.route('**/api/mukhtasar/**', (r) => {
    const u = new URL(r.request().url())
    const [s, a] = u.pathname.split('/').slice(-2).map(Number)
    const text = opts.mukhtasar && u.searchParams.get('lang') === opts.lang ? mukhtasarOf(opts.mukhtasar.key, s, a) : null
    return r.fulfill({ json: text ? { text, book_title: 'المختصر في تفسير القرآن الكريم', lang: opts.lang, source: 'quranenc', version: opts.mukhtasar!.version, source_key: opts.mukhtasar!.key } : { found: false } })
  })
  await page.route('**/api/saadi-tr/**', (r) => {
    const u = new URL(r.request().url())
    const [s, a] = u.pathname.split('/').slice(-2).map(Number)
    const row = saadiOf(u.searchParams.get('lang') ?? '', s, a)
    return r.fulfill({ json: row ? { text: row.text, lang: u.searchParams.get('lang'), version: row.version, source_key: row.source_key } : { found: false } })
  })
}

const RU_MEANING = { lang: 'ru', text: 'Смысл аята', translator: 'Rowwad Translation Center', version: '1.0.1', footnotes: null, source_key: 'russian_rwwad' }

test('Russian 2:255: al-Saʿdi in Russian, verbatim, «Перевели люди», version and link; the Arabic al-Saʿdi stays', async ({ page }) => {
  const row = saadiOf('ru', 2, 255)!
  expect(row, 'al-Saʿdi has 2:255 in Russian').toBeTruthy()
  const p = pack('ru')
  const ui = p['web/src/i18n#STRINGS']
  const reading = p['web/src/v2/reading/strings.ts#READING']
  await serve(page, { lang: 'ru', meaning: RU_MEANING })
  await page.goto('/quran/2/255?lang=ru&theme=light')
  const sheet = page.locator('dialog.sheet[open]')
  await expect(sheet.locator('.meaning-block')).toContainText('Смысл аята')
  await sheet.getByRole('button', { name: ui.explainMine }).click()
  const box = sheet.getByTestId('saadi-translation')
  await expect(box).toBeVisible()
  await expect(box.locator('.explain-title')).toHaveText(reading.srcSaadi)
  await expect(box.locator('.badge')).toHaveText(ui.humanTranslationTag)
  expect(await box.locator('p.explanation').evaluate((e) => e.textContent)).toBe(row.text)
  await expect(box.locator('p.explanation')).toHaveAttribute('lang', 'ru')
  await expect(box.getByRole('link')).toHaveText(ui.quranEncEdition.replace('{v}', versionText(config.langs.ru.version, 'ru')))
  await expect(box.getByRole('link')).toHaveAttribute('href', /quranenc\.com\/en\/browse\/russian_saadi$/)
  await shot(page, 'ru-2-255-390.png')
  // the Arabic al-Saʿdi, under its own chip
  await sheet.getByRole('button', { name: reading.saadi, exact: true }).click()
  await expect(sheet.locator('#saadi-text')).toBeVisible()
  const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }))
  expect(w.doc).toBeLessThanOrEqual(w.win)
})

test('Turkish 2:255: al-Mukhtasar first, then al-Saʿdi in Turkish', async ({ page }) => {
  const row = saadiOf('tr', 2, 255)!
  test.skip(!fs.existsSync(path.join(ROOT, 'data/raw/quranenc-mokhtasar/turkish_mokhtasar/2.json')), 'needs data/raw/quranenc-mokhtasar (outside git)')
  await serve(page, { lang: 'tr', meaning: { lang: 'tr', text: 'Ayetin anlamı', translator: 'Rowwad Translation Center', version: '1.0.0', footnotes: null, source_key: 'turkish_rwwad' }, mukhtasar: { key: 'turkish_mokhtasar', version: '1.0.0' } })
  await page.goto('/quran/2/255?lang=tr&theme=light')
  const sheet = page.locator('dialog.sheet[open]')
  await sheet.getByRole('button', { name: TR.explainMine }).click()
  const boxes = sheet.locator('section.explain-box')
  await expect(boxes).toHaveCount(2)
  await expect(boxes.nth(0)).toHaveAttribute('aria-label', TR.mukhtasarTitle)
  await expect(boxes.nth(1)).toHaveAttribute('data-testid', 'saadi-translation')
  expect(await boxes.nth(1).locator('p.explanation').evaluate((e) => e.textContent)).toBe(row.text)
  await expect(boxes.nth(1).locator('.badge')).toHaveText(TR.humanTranslationTag)
  await expect(boxes.nth(1).getByRole('link')).toHaveAttribute('href', /quranenc\.com\/tr\/browse\/turkish_saadi$/)
  await boxes.nth(1).scrollIntoViewIfNeeded()
  await shot(page, 'tr-2-255-390.png')
})

test('Russian 1:3, left empty on QuranEnc’s page: no al-Saʿdi box, the place as it was', async ({ page }) => {
  expect(saadiOf('ru', 1, 3)).toBeNull()
  await serve(page, { lang: 'ru', meaning: RU_MEANING })
  await page.goto('/quran/1/3?lang=ru&theme=light')
  const sheet = page.locator('dialog.sheet[open]')
  await expect(sheet.locator('.meaning-block')).toContainText('Смысл аята')
  await page.waitForTimeout(800)
  await expect(sheet.getByTestId('saadi-translation')).toHaveCount(0)
  // nothing else in the place for this ayah (no footnote, no reviewed al-Muyassar here): no button either
  await expect(sheet.getByRole('button', { name: pack('ru')['web/src/i18n#STRINGS'].explainMine })).toHaveCount(0)
})
