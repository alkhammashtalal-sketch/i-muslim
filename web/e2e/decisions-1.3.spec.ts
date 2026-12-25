import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import recitations from '../src/config/qiraat-recitations.json' with { type: 'json' }
import linksDown from '../src/config/links-down.json' with { type: 'json' }
import notesConfig from '../src/config/translator-notes.json' with { type: 'json' }
import { QIRAAT } from '../src/quran/qiraat-strings'
import { TODAY } from '../src/v2/daily/strings-today'
import { openRow } from './helpers/reader-options'
import { versionText } from '../src/v2/update/version-text'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.
// Our server's routes only (/api/… at the root): on vite dev a glob «**/api/**» also caught the app's own modules
// under /src/api/ and the page never started (release 1.3's e2e pass).
const API = /^https?:\/\/[^/]+\/api\//

// The decisions of relay/w1/0072-review-queue/decisions-1.3.md built in decisions-batch-1.3, at 390 wide on a plain
// web build (vite build + preview), our server's routes answered here (no Worker, nothing from the network):
//   5   «عن هذه القراءة» without the Complex's «القراءات العشر» link while web/src/config/links-down.json lists it;
//   7   the six riwayat mp3quran recites with no Complex text, as audio alone, labelled «تلاوة بهذه الرواية، والنص
//       المعروض حفص», their moshafs listed (nothing played);
//   11  Swahili: Al-Barwani's footnotes in the tafsir's place, verbatim, credited with his name, version and link;
//   13  the city list in French: «Pékin» found and shown, GeoNames' own name beside it.
//   cd web && BASE_URL=http://localhost:4261 npx playwright test e2e/decisions-1.3.spec.ts --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, '390 px only')
const SHOTS = process.env.SHOTS ?? ''
const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(300)
  await page.screenshot({ path: path.join(SHOTS, name) })
}

type Row = Record<string, string>
const quran = new Map<string, Row>()
function quranRow(id: string): Row | undefined {
  if (!quran.size && fs.existsSync(path.join(PROCESSED, 'quran.jsonl')))
    for (const line of fs.readFileSync(path.join(PROCESSED, 'quran.jsonl'), 'utf8').split('\n')) {
      const m = line.match(/^\{"id": ?"(quran:(1|2):\d+)"/)
      if (m) quran.set(m[1], JSON.parse(line))
    }
  return quran.get(id)
}

async function readerApi(page: Page) {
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
}

test.describe('«القراءات» (decisions 5 and 7)', () => {
  test.skip(!fs.existsSync(path.join(PROCESSED, 'quran.jsonl')), 'needs data/processed/quran.jsonl (outside git)')
  test('Arabic: no ten-readings link while it fails; the six audio-only riwayat with their label', async ({ page }) => {
    await readerApi(page)
    const audio: string[] = []
    page.on('request', (r) => /mp3quran/.test(r.url()) && audio.push(r.url()))
    await page.addInitScript(() => localStorage.getItem('imuslim.reader.v1') || localStorage.setItem('imuslim.reader.v1', JSON.stringify({ mode: 'mushaf' })))
    await page.goto('/quran/1?lang=ar')
    await openRow(page, 'qiraat')
    const sheet = page.getByTestId('qiraat-sheet')
    await expect(sheet).toBeVisible()

    // 7: the section, its six riwayat by mp3quran's ids and names, each with the label
    const section = page.getByTestId('qiraat-audio-only')
    await expect(section.locator('h3')).toHaveText(QIRAAT.ar.audioTitle)
    const only = (recitations as { audioOnly: { riwayaId: number; name: { ar: string }; moshafs: unknown[] }[] }).audioOnly
    expect(only.map((x) => x.riwayaId)).toEqual([3, 9, 12, 16, 19, 20])
    for (const x of only) {
      const row = page.getByTestId(`qiraa-audio-${x.riwayaId}`)
      await expect(row).toContainText(x.name.ar)
      await expect(row).toContainText('تلاوة بهذه الرواية، والنص المعروض حفص')
    }
    await section.scrollIntoViewIfNeeded()
    await shot(page, 'd7-ar-audio-only-390.png')
    // its listening sheet: the moshafs, the label again; nothing requested before a press
    await page.getByTestId('qiraa-audio-listen-12').click()
    const listen = page.getByTestId('qiraa-listen')
    await expect(listen.locator('.qr-moshaf')).toHaveCount(only.find((x) => x.riwayaId === 12)!.moshafs.length)
    await expect(page.getByTestId('qiraa-audio-label')).toHaveText('تلاوة بهذه الرواية، والنص المعروض حفص')
    await shot(page, 'd7-ar-audio-listen-390.png')
    expect(audio).toEqual([])
    await page.keyboard.press('Escape')
    await expect(sheet).toBeVisible()

    // 5: «عن هذه القراءة»: the link hidden while the snapshot lists it as failing (the rest as before)
    expect(linksDown.down).toContain('https://fonts.qurancomplex.gov.sa/ten-readings')
    await page.getByTestId('qiraa-about-warsh').click()
    await expect(page.getByTestId('qiraa-about')).toBeVisible()
    await expect(page.getByTestId('qiraa-licence')).toBeVisible()
    await expect(page.getByTestId('qiraa-font-link')).toHaveCount(0)
    await expect(page.getByTestId('qiraa-about').locator('a[href*="qurancomplex"]')).toHaveCount(0)
    await shot(page, 'd5-ar-about-warsh-390.png')
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }))
    expect(w.doc).toBeLessThanOrEqual(w.win)
  })

  test('English: the label names the riwaya the reader shows (Warsh chosen)', async ({ page }) => {
    await readerApi(page)
    await page.addInitScript(() => {
      localStorage.getItem('imuslim.reader.v1') || localStorage.setItem('imuslim.reader.v1', JSON.stringify({ mode: 'mushaf' }))
    })
    await page.goto('/quran/1?lang=en')
    await openRow(page, 'qiraat')
    await expect(page.getByTestId('qiraa-audio-3')).toContainText('A recitation in this narration; the text shown is Hafs')
    await page.getByTestId('qiraa-warsh').click()
    await expect(page.locator('.mushaf[data-mushaf=warsh]')).toBeVisible()
    await openRow(page, 'qiraat')
    await expect(page.getByTestId('qiraa-audio-3')).toContainText('the text shown is Warsh')
    await page.getByTestId('qiraa-audio-3').scrollIntoViewIfNeeded()
    await shot(page, 'd7-en-audio-only-warsh-390.png')
    await page.getByTestId('qiraa-hafs').click()
  })
})

test.describe('Swahili: Al-Barwani\'s footnotes in the tafsir\'s place (decision 11)', () => {
  const sw = notesConfig.langs.sw
  const dir = path.join(ROOT, sw.staged)
  test.skip(!fs.existsSync(path.join(dir, '2.json')) || !fs.existsSync(path.join(PROCESSED, 'quran.jsonl')), 'needs the staged translation and data/processed (outside git)')
  const barawani = (s: number, a: number) => ((JSON.parse(fs.readFileSync(path.join(dir, `${s}.json`), 'utf8')) as { result: Row[] }).result.find((x) => Number(x.aya) === a)?.footnotes ?? '').trim() ? (JSON.parse(fs.readFileSync(path.join(dir, `${s}.json`), 'utf8')) as { result: Row[] }).result.find((x) => Number(x.aya) === a)!.footnotes : null
  const strings = (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../src/i18n/packs/sw.json'), 'utf8')) as Record<string, Record<string, string>>)['web/src/i18n#STRINGS']

  test('2:255: the meaning stays Rowad\'s; under «Eleza kwa lugha yangu», Al-Barwani\'s note verbatim with its credit', async ({ page }) => {
    const note = barawani(2, 255)
    expect(note, 'an ayah Al-Barwani annotated').toBeTruthy()
    await readerApi(page)
    await page.route('**/api/passage/*', (r) => {
      const u = new URL(r.request().url())
      const id = decodeURIComponent(u.pathname.split('/').pop()!)
      const q = quranRow(id)
      if (!q || u.searchParams.get('with')) return r.fulfill({ status: 404, json: { ok: false } })
      const [, s, a] = id.split(':').map(Number)
      return r.fulfill({
        json: {
          id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true,
          ayah: { sura: s, aya: a, page: Number(q.page), suraName: q.sura_name, suraAyat: 286, urlEn: q.url_en },
          tafsir: [{ key: 'muyassar', name: 'التفسير الميسر', text: q.muyassar, paragraphs: [q.muyassar], ref: '', url: q.url }],
          ...(u.searchParams.get('ml') === 'sw' ? { meaning: { lang: 'sw', text: 'Maana ya Rowad', translator: 'Rowad Translation Center', version: '1.0.5', footnotes: null, source_key: 'swahili_rwwad' } } : {}),
        },
      })
    })
    await page.route('**/api/mukhtasar/**', (r) => r.fulfill({ json: { found: false } }))
    await page.route('**/api/translator-notes/**', (r) => {
      const u = new URL(r.request().url())
      const [s, a] = u.pathname.split('/').slice(-2).map(Number)
      const text = u.searchParams.get('lang') === 'sw' ? barawani(s, a) : null
      return r.fulfill({ json: text ? { text, lang: 'sw', translator: sw.translator, version: sw.version, source_key: sw.key } : { found: false } })
    })
    await page.goto('/quran/2/255?lang=sw&theme=light')
    const sheet = page.locator('dialog.sheet[open]')
    await expect(sheet.locator('.meaning-block')).toContainText('Maana ya Rowad')
    await sheet.getByRole('button', { name: strings.explainMine }).click()
    const box = sheet.getByTestId('other-translator-footnotes')
    await expect(box).toBeVisible()
    expect(await box.locator('p.explanation').evaluate((e) => e.textContent)).toBe(note)
    await expect(box.locator('p.explanation')).toHaveAttribute('lang', 'sw')
    await expect(box.locator('.explain-title')).toHaveText(`${strings.meaningFootnotes} · ${sw.translator}`)
    await expect(box.getByRole('link')).toHaveText(strings.quranEncEdition.replace('{v}', versionText(sw.version, 'sw')))
    await expect(box.getByRole('link')).toHaveAttribute('href', /quranenc\.com\/en\/browse\/swahili_barawani$/)
    await expect(sheet.getByTestId('translator-footnotes')).toHaveCount(0) // Rowad has none on 2:255
    await box.scrollIntoViewIfNeeded()
    await shot(page, 'd11-sw-2-255-390.png')
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }))
    expect(w.doc).toBeLessThanOrEqual(w.win)
  })
})

test('the city list in French: «Pékin» found by its French name, GeoNames\' own beside it (decision 13)', async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.goto('/today/times?lang=fr')
  await page.locator('.dt-card .dt-btn-primary').click()
  const sheet = page.locator('dialog.sheet[open]')
  await sheet.getByRole('searchbox', { name: TODAY.fr.searchCity }).fill('Pékin')
  const row = sheet.getByRole('button', { name: /Pékin/ })
  await expect(row).toBeVisible()
  await expect(row.locator('.dt-city-sub')).toContainText('Beijing · CN')
  await shot(page, 'd13-fr-pekin-390.png')
  await row.click()
  await expect(page.locator('.dt-place-btn')).toContainText('Pékin')
})
