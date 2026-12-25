import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { closeSheet, openOptions, openRow } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// Add-on 0072-add160 §ب2: «القراءات» in the reader. Hafs stays the default and a reader who changes nothing sees only the
// button; the sheet lists the Complex's eight riwayat by their reader; «عن هذه القراءة» with the licence and the
// Complex's own pages; «الفروق عن حفص» equal to a recomputation from the comparison file and the two texts; a riwaya
// chosen shows its own text in its font; mp3quran's recitations by riwaya listed (no audio is requested here).
// Runs on a plain web build (vite build + preview), at 390 px, in Arabic and English. The Arabic half opens the
// Complex's own «هذا المصحف الكريم» pages, rendered from its PDFs outside git (data/sources/qurancomplex-tarif) into
// web/public/mushaf/about by scripts/qf/mushaf-assets.mjs, which no build runs:
//   node scripts/qf/mushaf-assets.mjs --only=about        (macOS; from the repository's root, before the build)
//   cd web && BASE_URL=http://localhost:4171 npx playwright test e2e/qiraat-0072-add160.spec.ts --project=mobile
const QURAN = path.resolve(import.meta.dirname, '../../data/processed/quran.jsonl')
const UTH = path.resolve(import.meta.dirname, '../public/uthmani')
const ABOUT = path.resolve(import.meta.dirname, '../public/mushaf/about/index.json')
test.skip(!fs.existsSync(QURAN) || !fs.existsSync(path.join(UTH, 'diff/warsh-letters.json')), 'needs data/processed/quran.jsonl and the Uthmanic layer with its comparison files (built from data/raw, outside git)')
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS

type Row = { id: string; sura: number; aya: number; page: number; sura_name: string; ref: string; url: string; text: string }
const rows: Row[] = fs.existsSync(QURAN) ? fs.readFileSync(QURAN, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Row).filter((r) => r.sura <= 2) : []
type U = { suras: { sura: number; ayat: { aya: number; words: string[] }[] }[] }
const uth = (key: string) => JSON.parse(fs.readFileSync(path.join(UTH, `${key}.json`), 'utf8')) as U
const diff = (key: string, level: string) => JSON.parse(fs.readFileSync(path.join(UTH, 'diff', `${key}-${level}.json`), 'utf8')) as { suras: number[][] }
const recitations = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../src/config/qiraat-recitations.json'), 'utf8')) as { riwayat: Record<string, unknown[]> }

async function readerApi(page: Page) {
  await page.route(/\/api\/suras$/, (r) =>
    r.fulfill({ json: [1, 2].map((n) => ({ n, name: rows.find((x) => x.sura === n)!.sura_name, ayat: rows.filter((x) => x.sura === n).length, page: rows.find((x) => x.sura === n)!.page })) }),
  )
  await page.route(/\/api\/sura\/(\d+)/, (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = rows.filter((x) => x.sura === n)
    return r.fulfill({ json: { n, name: ayat[0].sura_name, basmala: n === 1 ? null : 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', ayat: ayat.map((a) => ({ aya: a.aya, id: a.id, text: a.text, page: a.page })) } })
  })
  await page.route(/\/api\/(explain|mukhtasar|reviewed|asbab|qf|passage)/, (r) => r.fulfill({ status: 404, json: {} }))
  // nothing is requested from mp3quran in these tests
  await page.route(/mp3quran\.net/, (r) => r.abort())
}

/** The changes the sheet must list for a sura: the file's spans over the two texts' words. */
function expected(key: string, level: string, sura: number) {
  const words = (k: string) => uth(k).suras[sura - 1].ayat.flatMap((a) => a.words)
  const h = words('hafs')
  const r = words(key)
  const spans = diff(key, level).suras[sura - 1]
  const out: { riwaya: string; hafs: string }[] = []
  for (let i = 0; i < spans.length; i += 4) out.push({ hafs: h.slice(spans[i], spans[i + 1]).join(' ') || '—', riwaya: r.slice(spans[i + 2], spans[i + 3]).join(' ') || '—' })
  return out
}
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  await page.waitForTimeout(400) // the sheet's opening (≤ 200 ms)
  await page.screenshot({ path: path.join(SHOTS, name), fullPage: false })
}

test.describe('«القراءات»', () => {
  test.beforeEach(({ isMobile }) => test.skip(!isMobile, '390 px only'))

  test('Arabic: Hafs as before, the sheet, about, the comparison, a riwaya chosen, and back to Hafs', async ({ page }) => {
    expect(fs.existsSync(ABOUT), 'the Complex\'s about pages: node scripts/qf/mushaf-assets.mjs --only=about, then build').toBe(true)
    await readerApi(page)
    await page.addInitScript(() => localStorage.getItem('imuslim.reader.v1') || localStorage.setItem('imuslim.reader.v1', JSON.stringify({ mode: 'mushaf' })))
    await page.goto('/quran/1?lang=ar')
    // a reader who changes nothing: Hafs, and «القراءات» a row of «…» with Hafs its value
    await expect(page.locator('.mushaf[data-mushaf=hafs]')).toBeVisible()
    await expect((await openOptions(page)).getByTestId('open-qiraat').locator('.rdr-row-label')).toHaveText('القراءات')
    await closeSheet(page)
    await expect(page.getByTestId('qiraat-sheet')).toHaveCount(0)
    await shot(page, 'qiraat-ar-reader-390.png')

    await openRow(page, 'qiraat')
    const sheet = page.getByTestId('qiraat-sheet')
    await expect(sheet).toBeVisible()
    for (const k of ['hafs', 'shubah', 'warsh', 'qalun', 'bazzi', 'qunbul', 'douri', 'susi']) await expect(page.getByTestId(`qiraa-${k}`)).toBeVisible()
    await expect(page.getByTestId('qiraa-hafs')).toHaveAttribute('aria-pressed', 'true')
    // the readers in the Complex's order (Hafs's first), named as the Complex names them
    // (then, since decision 7 of decisions-1.3, the riwayat in recitation only: e2e/decisions-1.3.spec.ts)
    await expect(sheet.locator('h3')).toHaveText(['قراءة عاصم الكوفي', 'قراءة نافع المدني', 'قراءة ابن كثير المكي', 'قراءة أبي عمرو البصري', 'روايات بالتلاوة وحدها'])
    await shot(page, 'qiraat-ar-sheet-390.png')

    // «عن هذه القراءة» for Warsh: the reader and his two narrators, the count, the licence, the Complex's pages
    await page.getByTestId('qiraa-about-warsh').click()
    const about = page.getByTestId('qiraa-about')
    await expect(about).toContainText('نافع المدني')
    await expect(about).toContainText('ورش')
    await expect(about).toContainText('قالون')
    await expect(about).toContainText(/[٦6][٬,]?[٢2][١1][٤4]/)
    await expect(page.getByTestId('qiraa-licence')).toContainText('الاستعمال والنسخ والتوزيع مجانًا، بلا بيع ولا تعديل')
    await shot(page, 'qiraat-ar-about-warsh-390.png')
    await page.getByTestId('qiraa-pages').click()
    await expect(page.locator('figure.ms-about img').first()).toBeVisible()
    await shot(page, 'qiraat-ar-about-pages-390.png')
    // Esc goes back one sheet: the pages, then «عن هذه القراءة», to the list
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('qiraa-about')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeVisible()

    // «الفروق عن حفص» for Warsh in al-Fatiha, both levels, equal to the file over the two texts
    await page.getByTestId('qiraa-diff-warsh').click()
    for (const level of ['letters', 'exact']) {
      await page.getByTestId(`qiraa-level-${level}`).click()
      const want = expected('warsh', level, 1)
      await expect(page.getByTestId('qiraa-change')).toHaveCount(want.length)
      const got = await page.getByTestId('qiraa-change').evaluateAll((els) =>
        els.map((el) => ({ riwaya: el.querySelector('[data-side=riwaya]')!.textContent, hafs: el.querySelector('[data-side=hafs]')!.textContent })),
      )
      expect(got).toEqual(want)
      if (level === 'letters') await shot(page, 'qiraat-ar-diff-warsh-fatiha-390.png')
    }
    await page.keyboard.press('Escape')
    await expect(sheet).toBeVisible()

    // «استمع بها»: mp3quran's moshafs of Warsh, listed (not played here)
    await page.getByTestId('qiraa-listen-warsh').click()
    await expect(page.getByTestId('qiraa-listen').locator('.qr-moshaf')).toHaveCount(recitations.riwayat.warsh.length)
    await shot(page, 'qiraat-ar-listen-warsh-390.png')
    await page.keyboard.press('Escape')
    await expect(sheet).toBeVisible()

    // choosing Warsh: its own text, in its font, with its source line; then Hafs again, as it was
    await page.getByTestId('qiraa-warsh').click()
    await expect(page.getByTestId('qiraat-sheet')).toBeHidden()
    await expect(page.locator('.mushaf[data-mushaf=warsh]')).toBeVisible()
    await expect(page.getByTestId('mushaf-source')).toContainText('رواية ورش عن نافع المدني')
    await shot(page, 'qiraat-ar-warsh-text-390.png')
    await openRow(page, 'qiraat')
    await page.getByTestId('qiraa-hafs').click()
    await expect(page.locator('.mushaf[data-mushaf=hafs]')).toBeVisible()
  })

  test('English: the sheet in English, names in Arabic with their transliteration, Shu‘ba\'s differences in al-Baqara', async ({ page }) => {
    await readerApi(page)
    await page.addInitScript(() => localStorage.getItem('imuslim.reader.v1') || localStorage.setItem('imuslim.reader.v1', JSON.stringify({ mode: 'mushaf' })))
    await page.goto('/quran/2?lang=en')
    await expect((await openOptions(page)).getByTestId('open-qiraat').locator('.rdr-row-label')).toHaveText('Readings')
    await closeSheet(page)
    await openRow(page, 'qiraat')
    await expect(page.getByRole('dialog', { name: 'Readings and narrations' })).toBeVisible()
    await expect(page.getByTestId('qiraa-susi')).toContainText('رواية السوسي عن أبي عمرو البصري')
    await expect(page.getByTestId('qiraa-susi')).toContainText('as-Susi ‘an Abi ‘Amr')
    await shot(page, 'qiraat-en-sheet-390.png')
    await page.getByTestId('qiraa-diff-shubah').click()
    const want = expected('shubah', 'letters', 2)
    await expect(page.getByTestId('qiraa-change')).toHaveCount(want.length)
    await expect(page.getByTestId('qiraa-diff-count')).toHaveText(`Places: ${want.length}`)
    await expect(page.getByTestId('qiraa-diff')).toContainText('in Surah 2,')
    const got = await page.getByTestId('qiraa-change').evaluateAll((els) => els.map((el) => ({ riwaya: el.querySelector('[data-side=riwaya]')!.textContent, hafs: el.querySelector('[data-side=hafs]')!.textContent })))
    expect(got).toEqual(want)
    await shot(page, 'qiraat-en-diff-shubah-baqara-390.png')
    await page.keyboard.press('Escape')
    await page.getByTestId('qiraa-about-bazzi').click()
    await expect(page.getByTestId('qiraa-pages-none')).toBeVisible()
    await expect(page.getByTestId('qiraa-licence')).toContainText('use, copy and distribute free of cost, never sold or modified')
    await shot(page, 'qiraat-en-about-bazzi-390.png')
  })
})
