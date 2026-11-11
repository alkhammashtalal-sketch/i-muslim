import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { WORD } from '../src/quran/word-strings'

// Item A7 of 1.3 (decisions 9 and 24 of relay/w1/0072-review-queue/decisions-1.3.md): the word sheet shows each word's
// meaning in the reader's language from a fixed source only. Persian and Tamil from Quran Foundation through our Worker
// (/api/qf/wbw, mocked here with marked test words: no QF call), credited «Quran Foundation»; a QUL language (Turkish)
// from its QUL resource; any other language (German) the English word, said to be English, with the ayah's human
// meaning in the reader's language beside it; and Persian with the Worker's flag off the same as German. Never a
// machine translation. At 390 px (the mobile project). Runs on a build (web or native) with /api mocked from
// data/processed:
//   cd web && BASE_URL=http://localhost:5232 npx playwright test e2e/wbw-1.3.spec.ts --project=mobile
const DATA = path.resolve(import.meta.dirname, '../../data/processed')
const QURAN = path.join(DATA, 'quran.jsonl')
const PUB = path.resolve(import.meta.dirname, '../public')
test.skip(
  !fs.existsSync(QURAN) || !fs.existsSync(path.join(PUB, 'uthmani/hafs.json')) || !fs.existsSync(path.join(PUB, 'qul/tajweed/2.json')) || !fs.existsSync(path.join(PUB, 'qul/wbw/tr/2.json')),
  'needs data/processed, the Uthmanic layer and the QUL layer (built from data/raw and data/sources, outside git)',
)
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS

type Row = { id: string; sura: number; aya: number; page: number; sura_name: string; ref: string; url: string; text: string; text_en?: string; muyassar?: string }
const rows: Row[] = fs.existsSync(QURAN) ? fs.readFileSync(QURAN, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Row).filter((r) => r.sura <= 2) : []
type U = { suras: { sura: number; ayat: { aya: number; words: string[] }[] }[] }
const hafs = fs.existsSync(path.join(PUB, 'uthmani/hafs.json')) ? (JSON.parse(fs.readFileSync(path.join(PUB, 'uthmani/hafs.json'), 'utf8')) as U) : null
const wbw = (lang: string, s: number) => JSON.parse(fs.readFileSync(path.join(PUB, `qul/wbw/${lang}/${s}.json`), 'utf8')) as { a: Record<string, (string | null)[]> }
const pack = (lang: string) => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../src/i18n/packs/${lang}.json`), 'utf8'))
type M = { lang: string; sura: number; aya: number; text: string; footnotes: string | null; translator: string; version: string; source_key: string }
/** The ayah's human meaning in a language, as the Worker sends it (data/processed/meanings*.jsonl). */
function meaningOf(lang: string, sura: number, aya: number): M | null {
  for (const f of ['meanings.jsonl', 'meanings-add60.jsonl', 'meanings-add158.jsonl']) {
    const file = path.join(DATA, f)
    if (!fs.existsSync(file)) continue
    const hit = fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .find((l) => l.startsWith(`{"lang":"${lang}","sura":${sura},"aya":${aya},`))
    if (hit) return JSON.parse(hit) as M
  }
  return null
}
// The native build asks an absolute API origin: the mocked answers allow it.
const CORS = { 'access-control-allow-origin': '*' }

async function readerApi(page: Page, lang: string) {
  await page.route(/\/api\//, (r) => r.fulfill({ status: 404, json: {}, headers: CORS }))
  await page.route(/\/api\/suras$/, (r) =>
    r.fulfill({ headers: CORS, json: [1, 2].map((n) => ({ n, name: rows.find((x) => x.sura === n)!.sura_name, ayat: rows.filter((x) => x.sura === n).length, page: rows.find((x) => x.sura === n)!.page })) }),
  )
  await page.route(/\/api\/sura\/(\d+)/, (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = rows.filter((x) => x.sura === n)
    return r.fulfill({ headers: CORS, json: { n, name: ayat[0].sura_name, basmala: n === 1 ? null : 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', ayat: ayat.map((a) => ({ aya: a.aya, id: a.id, text: a.text, page: a.page, text_en: a.text_en })) } })
  })
  await page.route(/\/api\/passage\/quran:(\d+):(\d+)/, (r) => {
    const [, s, a] = r.request().url().match(/quran:(\d+):(\d+)/)!.map(Number)
    const x = rows.find((y) => y.sura === s && y.aya === a)!
    const m = meaningOf(lang, s, a)
    return r.fulfill({
      headers: CORS,
      json: {
        id: x.id, kind: 'ayah', text: x.text, text_en: x.text_en, ref: x.ref, url: x.url, verified: true,
        tafsir: [{ name: 'التفسير الميسر', text: x.muyassar, ref: x.ref, url: x.url, key: 'muyassar', paragraphs: [x.muyassar] }],
        ayah: { sura: s, aya: a, page: x.page, suraName: x.sura_name, suraAyat: rows.filter((y) => y.sura === s).length },
        ...(m ? { meaning: { lang: m.lang, text: m.text, translator: m.translator, version: m.version, footnotes: m.footnotes, source_key: m.source_key } } : {}),
      },
    })
  })
}
/** Quran Foundation's words through our Worker, mocked: marked test words, one per Complex word. */
async function qfWbw(page: Page, lang: 'fa' | 'ta', on = true) {
  await page.route(new RegExp(`/api/qf/wbw/${lang}/(\\d+)$`), (r) => {
    if (!on) return r.fulfill({ status: 404, headers: CORS, json: { ok: false, error: 'off' } })
    const s = Number(new URL(r.request().url()).pathname.split('/').pop())
    const a = Object.fromEntries(hafs!.suras[s - 1].ayat.map((x) => [String(x.aya), x.words.map((_, i) => `[${lang} test ${x.aya}:${i + 1}]`)]))
    return r.fulfill({ headers: CORS, json: { s, lang, a, source: { name: 'Quran Foundation', url: 'https://quran.foundation' } } })
  })
}
const start = (page: Page) =>
  page.addInitScript(() => localStorage.getItem('imuslim.reader.v1') || localStorage.setItem('imuslim.reader.v1', JSON.stringify({ mode: 'ayah' })))
const ayahSheet = (page: Page) => page.locator('dialog.sheet[open]').filter({ has: page.locator('.ayah-sheet') })
const wordSheet = (page: Page) => page.locator('dialog.sheet[open]').filter({ has: page.getByTestId('word-sheet') })
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(SHOTS, name) })
}
async function openWord(page: Page, lang: string, k: number) {
  await start(page)
  await page.goto(`/quran/2/2?lang=${lang}`)
  await expect(ayahSheet(page)).toBeVisible()
  await ayahSheet(page).getByTestId('ayah-words').getByRole('button').nth(k).click()
  await expect(wordSheet(page)).toBeVisible()
  return wordSheet(page)
}

for (const lang of ['fa', 'ta'] as const)
  test(`${lang}: the word's meaning from Quran Foundation, credited by name, no English and no ayah meaning beside it`, async ({ page }) => {
    await readerApi(page, lang)
    await qfWbw(page, lang)
    const ws = await openWord(page, lang, 1)
    await expect(ws.getByTestId('word-meaning')).toHaveText(`[${lang} test 2:2]`)
    await expect(ws.getByTestId('word-meaning')).toHaveAttribute('data-by', 'qf')
    await expect(ws.getByTestId('word-meaning')).toHaveAttribute('lang', lang)
    await expect(ws.getByTestId('word-meaning-credit')).toHaveText(`${pack(lang)['web/src/quran/word-strings.ts#WORD'].meaningByQf} Quran Foundation`)
    await expect(ws.getByTestId('word-meaning-lang')).toHaveCount(0)
    await expect(ws.getByTestId('word-ayah-meaning')).toHaveCount(0)
    // «التالي»: the next word's own meaning
    await ws.getByTestId('word-next').click()
    await expect(ws.getByTestId('word-meaning')).toHaveText(`[${lang} test 2:3]`)
    await shot(page, `word-sheet-${lang}-390.png`)
  })

test('tr (QUL): the word\'s meaning from QUL\'s Turkish resource, credited to QuranWBW via QUL', async ({ page }) => {
  await readerApi(page, 'tr')
  const ws = await openWord(page, 'tr', 1)
  await expect(ws.getByTestId('word-meaning')).toHaveText(wbw('tr', 2).a['2'][1]!)
  await expect(ws.getByTestId('word-meaning')).toHaveAttribute('data-by', 'qul')
  await expect(ws.getByTestId('word-meaning')).toHaveAttribute('lang', 'tr')
  await expect(ws.getByTestId('word-meaning-credit')).toHaveText(WORD.tr.meaningBy)
  await expect(ws.getByTestId('word-ayah-meaning')).toHaveCount(0)
  await shot(page, 'word-sheet-tr-390.png')
})

test('de (no source): the English word, said to be English, with the ayah\'s human meaning in German beside it', async ({ page }) => {
  await readerApi(page, 'de')
  const ws = await openWord(page, 'de', 1)
  await expect(ws.getByTestId('word-meaning')).toHaveText(wbw('en', 2).a['2'][1]!)
  await expect(ws.getByTestId('word-meaning')).toHaveAttribute('lang', 'en')
  await expect(ws.getByTestId('word-meaning-lang')).toHaveText('Englisch')
  await expect(ws.getByTestId('word-meaning-credit')).toHaveText(pack('de')['web/src/quran/word-strings.ts#WORD'].meaningBy)
  const m = meaningOf('de', 2, 2)!
  await expect(ws.getByTestId('word-ayah-meaning')).toContainText(m.text)
  await expect(ws.getByTestId('word-ayah-meaning').locator('p.translation')).toHaveAttribute('lang', 'de')
  await shot(page, 'word-sheet-de-390.png')
})

test('fa with the Worker\'s QF_WBW off: the English word and the Persian meaning of the ayah, nothing machine-made', async ({ page }) => {
  await readerApi(page, 'fa')
  await qfWbw(page, 'fa', false)
  const ws = await openWord(page, 'fa', 1)
  await expect(ws.getByTestId('word-meaning')).toHaveText(wbw('en', 2).a['2'][1]!)
  await expect(ws.getByTestId('word-meaning')).toHaveAttribute('lang', 'en')
  await expect(ws.getByTestId('word-meaning-lang')).toBeVisible()
  await expect(ws.getByTestId('word-ayah-meaning')).toContainText(meaningOf('fa', 2, 2)!.text)
  await shot(page, 'word-sheet-fa-off-390.png')
})

test('ar: no word meaning, as before', async ({ page }) => {
  await readerApi(page, 'ar')
  const ws = await openWord(page, 'ar', 1)
  await expect(ws.getByTestId('word-text')).toBeVisible()
  await expect(ws.getByTestId('word-meaning')).toHaveCount(0)
  await expect(ws.getByTestId('word-ayah-meaning')).toHaveCount(0)
})
