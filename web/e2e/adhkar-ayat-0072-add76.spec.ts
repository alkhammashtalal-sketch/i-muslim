import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { WORD } from '../src/quran/word-strings'

// Add-on 0072-add76 §4 (Talal, 1 November 18:07): «الآيات القرآنية اللي تُقرأ… يقدر يضغط على الآية يسمعها ويعرف
// تفسيرها». The adhkar's ayat work as in the reader, with 0072-add66's two levels: a tap on an ayah opens the reader's
// own ayah sheet (the ayah, «استمع للآية», the tafsir); a word there opens its word sheet over it, and back returns to
// the ayah sheet; a long press on a word opens the word sheet at once. The box's text is the source's (أ) letter for
// letter. Runs on a plain web build (vite build + preview) with /api mocked from data/processed.
//   cd web && BASE_URL=http://localhost:5241 npx playwright test e2e/adhkar-ayat-0072-add76.spec.ts --project=mobile
// SHOTS=dir saves the box, the ayah sheet and the word sheet there.
const PROC = path.resolve(import.meta.dirname, '../../data/processed')
const QURAN = path.join(PROC, 'quran.jsonl')
const HADITH = path.join(PROC, 'hadith.jsonl')
const PUB = path.resolve(import.meta.dirname, '../public')
test.skip(
  !fs.existsSync(QURAN) || !fs.existsSync(HADITH) || !fs.existsSync(path.join(PUB, 'uthmani/hafs.json')),
  'needs data/processed (quran.jsonl, hadith.jsonl) and the Uthmanic layer (built from data/raw, outside git)',
)
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS
const SURAS = [2, 112, 113, 114]

type Row = { id: string; sura: number; aya: number; page: number; sura_name: string; ref: string; url: string; text: string; text_en?: string; muyassar?: string }
const rows: Row[] = fs.existsSync(QURAN)
  ? fs
      .readFileSync(QURAN, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as Row)
      .filter((r) => SURAS.includes(r.sura))
  : []
const src = (s: number, a: number) => rows.find((r) => r.sura === s && r.aya === a)!.text
type U = { suras: { sura: number; ayat: { aya: number; words: string[] }[] }[] }
const hafs = fs.existsSync(path.join(PUB, 'uthmani/hafs.json')) ? (JSON.parse(fs.readFileSync(path.join(PUB, 'uthmani/hafs.json'), 'utf8')) as U) : null
const cw = (s: number, a: number) => hafs!.suras[s - 1].ayat[a - 1].words
/** The two adhkar whose words are ayat (HadeethEnc's rows as the server sends them, data/processed/hadith.jsonl). */
type H = { id: string; lang: string; title: string; hadeeth: string; grade: string; attribution: string; tier?: string; version?: string }
const hadiths: H[] = []
if (fs.existsSync(HADITH))
  for (const l of fs.readFileSync(HADITH, 'utf8').split('\n')) {
    if (!l.includes('"lang":"ar"') || !/"id":"(6082|6274)"/.test(l)) continue
    hadiths.push(JSON.parse(l) as H)
  }
const ar = (n: number) => n.toLocaleString('ar-u-nu-arab')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }

async function api(page: Page) {
  await page.route(/\/api\/adhkar\/301/, (r) =>
    r.fulfill({
      json: {
        category: '301',
        items: hadiths.map((h) => ({ id: h.id, title: h.title, text: h.hadeeth, grade: h.grade, attribution: h.attribution, tier: h.tier ?? '1', version: h.version ?? null, highlights: [] })),
      },
    }),
  )
  await page.route(/\/api\/suras$/, (r) =>
    r.fulfill({ json: SURAS.map((n) => ({ n, name: rows.find((x) => x.sura === n)!.sura_name, ayat: rows.filter((x) => x.sura === n).length, page: rows.find((x) => x.sura === n)!.page })) }),
  )
  await page.route(/\/api\/sura\/(\d+)/, (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = rows.filter((x) => x.sura === n)
    return r.fulfill({ json: { n, name: ayat[0].sura_name, basmala: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', ayat: ayat.map((a) => ({ aya: a.aya, id: a.id, text: a.text, page: a.page, text_en: a.text_en })) } })
  })
  await page.route(/\/api\/passage\/quran:(\d+):(\d+)/, (r) => {
    const [, s, a] = r.request().url().match(/quran:(\d+):(\d+)/)!.map(Number)
    const x = rows.find((y) => y.sura === s && y.aya === a)!
    return r.fulfill({
      json: {
        id: x.id, kind: 'ayah', text: x.text, text_en: x.text_en, ref: x.ref, url: x.url, verified: true,
        tafsir: [{ name: 'التفسير الميسر', text: x.muyassar, ref: x.ref, url: x.url, key: 'muyassar', paragraphs: [x.muyassar] }],
        ayah: { sura: s, aya: a, page: x.page, suraName: x.sura_name, suraAyat: rows.filter((y) => y.sura === s).length },
      },
    })
  })
  await page.route(/\/api\/(explain|mukhtasar|reviewed|asbab|qf)/, (r) => r.fulfill({ status: 404, json: {} }))
}
const open = async (page: Page, part: 'morning' | 'evening' | 'night') => {
  await page.addInitScript((p) => localStorage.setItem('muslim.place.v1', JSON.stringify(p)), RIYADH)
  await api(page)
  await page.goto(`/today/adhkar?lang=ar&part=${part}`)
}
const ayahSheet = (page: Page) => page.locator('dialog.sheet[open]').filter({ has: page.locator('.ayah-sheet') })
const wordSheet = (page: Page) => page.locator('dialog.sheet[open]').filter({ has: page.getByTestId('word-sheet') })
const ayahIn = (page: Page, box: string, s: number, a: number) => page.locator(`[data-testid="box-${box}"] .ayah[data-sura="${s}"][data-aya="${a}"]`)
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(SHOTS, name) })
}
/** The centre of the k-th word (0-based) of an ayah's text in the box, the marker left out. */
const wordPoint = (page: Page, box: string, s: number, a: number, k: number) =>
  ayahIn(page, box, s, a).evaluate((el, k) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let seen = -1
    for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
      if (n.parentElement?.closest('.ayah-num')) continue
      const re = /[^\s ]+/g
      let m
      while ((m = re.exec(n.data))) {
        if (++seen === k) {
          const r = document.createRange()
          r.setStart(n, m.index)
          r.setEnd(n, m.index + m[0].length)
          const b = r.getBoundingClientRect()
          return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
        }
      }
    }
    return null
  }, k)

test('every ayah in the two lists\' boxes is the source\'s (أ) letter for letter', async ({ page }) => {
  for (const [part, box, ranges] of [
    ['morning', '6082', [[112, 4], [113, 5], [114, 6]]],
    // add-on 0072-add279 §2: the end of al-Baqarah in «أذكار الليل»
    ['night', '6274', [[2, 285, 286]]],
  ] as const) {
    await open(page, part)
    await expect(page.getByTestId(`box-${box}`).locator('.ayah').first()).toBeVisible()
    for (const r of ranges) {
      const [s, from, to] = r.length === 2 ? [r[0], 1, r[1]] : r
      const got = await page.locator(`[data-testid="box-${box}"] .ayah[data-sura="${s}"]`).evaluateAll((els) =>
        els.map((e) => {
          const c = e.cloneNode(true) as HTMLElement
          c.querySelectorAll('.ayah-num').forEach((x) => x.remove())
          return { aya: Number(e.getAttribute('data-aya')), text: (c.textContent ?? '').replace(/ /g, ' ').trim() }
        }),
      )
      const want = []
      for (let a = from; a <= to; a++) want.push({ aya: a, text: src(s, a).trim() })
      expect(got).toEqual(want)
    }
  }
})

test('the two levels in the adhkar: a tap opens the reader\'s ayah sheet; a word there its sheet; back returns to the ayah', async ({ page }) => {
  await open(page, 'morning')
  const a1 = ayahIn(page, '6082', 112, 1)
  await expect(a1).toBeVisible()
  // VoiceOver: the marker is the ayah, «آية ١ من سورة الإخلاص، اضغط مرتين للتفسير»; the words are not read by it.
  await expect(a1.getByRole('button')).toHaveAttribute('aria-label', `آية ${ar(1)} من سورة الإخلاص، اضغط مرتين للتفسير`)
  await expect(a1.locator('[aria-hidden="true"]').first()).toBeAttached()
  await page.getByTestId('box-6082').scrollIntoViewIfNeeded()
  await shot(page, 'adhkar-ayat-box.png')
  // Level 1: the ayah sheet, the ayah alone, «استمع للآية», the tafsir; no word sheet.
  await a1.click()
  await expect(ayahSheet(page)).toBeVisible()
  await expect(wordSheet(page)).toHaveCount(0)
  await expect(ayahSheet(page).locator('[data-ayah="quran:112:1"]')).toBeVisible()
  await expect(ayahSheet(page).locator('.rd-listen')).toBeVisible()
  await expect(ayahSheet(page).locator('.rd-tafsir-text')).toContainText(rows.find((r) => r.sura === 112 && r.aya === 1)!.muyassar!.slice(0, 20))
  await expect(a1).toHaveClass(/is-selected/)
  // Each word its own element, and the faint line the first time.
  const words = ayahSheet(page).getByTestId('ayah-words').getByRole('button')
  const n = cw(112, 1).length
  await expect(words).toHaveCount(n)
  await expect(ayahSheet(page).getByTestId('word-hint')).toBeVisible()
  await shot(page, 'adhkar-ayat-sheet.png')
  // Level 2: a word, its sheet over the ayah sheet, the Complex's word.
  await words.nth(1).click()
  await expect(wordSheet(page)).toBeVisible()
  await expect(wordSheet(page).locator('h2')).toHaveText(`الكلمة ${ar(2)} من ${ar(n)}`)
  await expect(wordSheet(page).getByTestId('word-text')).toHaveText(cw(112, 1)[1])
  await expect(wordSheet(page).getByTestId('word-source')).toHaveText(WORD.ar.source)
  await shot(page, 'adhkar-ayat-word.png')
  // «التالي» moves between the ayah's words; back returns to the ayah sheet, not to the list.
  await wordSheet(page).getByTestId('word-next').click()
  await expect(wordSheet(page).getByTestId('word-text')).toHaveText(cw(112, 1)[2])
  await wordSheet(page).getByTestId('word-back').click()
  await expect(wordSheet(page)).toHaveCount(0)
  await expect(ayahSheet(page)).toBeVisible()
  // The sheet's next ayah is the sura's next, as in the reader.
  await ayahSheet(page).getByRole('button', { name: /الآية التالية/ }).click()
  await expect(ayahSheet(page).locator('[data-ayah="quran:112:2"]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  await expect(page.getByTestId('box-6082')).toBeVisible()
})

test('the end of al-Baqara in the night list: the long press on a word opens its sheet at once; a tap stays a tap', async ({ page }) => {
  await open(page, 'night')
  const a = ayahIn(page, '6274', 2, 286)
  await a.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const p = (await wordPoint(page, '6274', 2, 286, 2))!
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await expect(wordSheet(page)).toBeVisible()
  await page.mouse.up()
  await expect(wordSheet(page).getByTestId('word-text')).toHaveText(cw(2, 286)[2])
  await wordSheet(page).getByTestId('word-back').click()
  await expect(ayahSheet(page).locator('[data-ayah="quran:2:286"]')).toBeVisible()
  await page.keyboard.press('Escape')
  // closed and gone: the dialog's «close» event (a task after Esc) has reached the box, so the next tap is a new one
  await expect(page.locator('.ayah-sheet')).toHaveCount(0)
  // the focus coming back to the list may scroll it: the word's point again
  const q = (await wordPoint(page, '6274', 2, 286, 2))!
  await page.mouse.click(q.x, q.y)
  await expect(ayahSheet(page)).toBeVisible()
  await expect(wordSheet(page)).toHaveCount(0)
  await expect(ayahSheet(page).locator('[data-ayah="quran:2:286"]')).toBeVisible()
})

test('«أذكار المواقف»: the same box; a swipe in its sheet turns the ayah, never the step under it', async ({ page }) => {
  await api(page)
  await page.goto('/mawaqif/sleep?lang=ar')
  const card = page.locator('.mq-card')
  for (let i = 0; i < 15 && (await card.getAttribute('data-hadith')) !== '6274'; i++) await page.getByTestId('mq-next').click()
  await expect(card).toHaveAttribute('data-hadith', '6274')
  const step = await card.getAttribute('data-step')
  const url = page.url()
  // the card is named by its line, not by the ayat's markers
  await expect(card).toHaveAttribute('aria-label', /.+/)
  const a = page.locator('.mq-card .ayah[data-sura="2"][data-aya="285"]')
  await a.click()
  await expect(ayahSheet(page).locator('[data-ayah="quran:2:285"]')).toBeVisible()
  // a swipe toward the next ayah (the finger moving right in Arabic) inside the sheet
  // (real touches, a move a frame: the sheet's ayah follows the finger since Talal's decision of 26 Nov 23:03)
  const box = (await ayahSheet(page).locator('.ayah-sheet').boundingBox())!
  const y = box.y + 80
  const cdp = await page.context().newCDPSession(page)
  const t = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] })
  await t('touchStart', box.x + 60)
  for (let i = 1; i < 5; i++) {
    await t('touchMove', box.x + 60 + i * 40)
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => ok(0))))
  }
  await Promise.all([t('touchMove', box.x + 260), t('touchEnd', box.x + 260)])
  await expect(ayahSheet(page).locator('[data-ayah="quran:2:286"]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card).toHaveAttribute('data-step', step!)
  await expect(card).toHaveAttribute('data-hadith', '6274')
  expect(page.url()).toBe(url)
})

test('the keyboard: Enter on an ayah\'s marker opens its sheet, after a long press as before it', async ({ page }) => {
  await open(page, 'night')
  const a = ayahIn(page, '6274', 2, 286)
  await a.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const p = (await wordPoint(page, '6274', 2, 286, 1))!
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await expect(wordSheet(page)).toBeVisible()
  await page.mouse.up()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.locator('.ayah-sheet')).toHaveCount(0)
  await ayahIn(page, '6274', 2, 285).getByRole('button').focus()
  await page.keyboard.press('Enter')
  await expect(ayahSheet(page).locator('[data-ayah="quran:2:285"]')).toBeVisible()
  await expect(wordSheet(page)).toHaveCount(0)
})
