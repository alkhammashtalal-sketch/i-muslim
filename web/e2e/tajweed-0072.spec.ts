import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { WORD } from '../src/quran/word-strings'
import { chooseMode, openRow } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// Add-ons 0072-add65 §3-§4 and 0072-add66 (Talal 1 November): the two levels of touch in the reader. A tap in the reading
// opens the ayah sheet as before; each word of the ayah there is its own element and opens the word sheet over it (the
// Complex's Uthmanic word coloured by its tajweed, the rules' names, the meaning word by word, «السابق»/«التالي», the
// source lines); back returns to the ayah sheet; a long press in the reading opens the word sheet at once; VoiceOver
// reads «آية ٥ من سورة …، اضغط مرتين للتفسير»; «التجويد الملوّن» colours the page without changing a line. Runs on a
// plain web build (vite build + preview) with /api mocked from data/processed.
//   cd web && BASE_URL=http://localhost:5241 npx playwright test e2e/tajweed-0072.spec.ts --project=mobile
const QURAN = path.resolve(import.meta.dirname, '../../data/processed/quran.jsonl')
const PUB = path.resolve(import.meta.dirname, '../public')
test.skip(
  !fs.existsSync(QURAN) || !fs.existsSync(path.join(PUB, 'uthmani/hafs.json')) || !fs.existsSync(path.join(PUB, 'qul/tajweed/2.json')),
  'needs data/processed/quran.jsonl, the Uthmanic layer and the QUL layer (built from data/raw and data/sources, outside git)',
)
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS

type Row = { id: string; sura: number; aya: number; page: number; sura_name: string; ref: string; url: string; text: string; text_en?: string; muyassar?: string }
const rows: Row[] = fs.existsSync(QURAN) ? fs.readFileSync(QURAN, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Row).filter((r) => r.sura <= 2) : []
type U = { suras: { sura: number; ayat: { aya: number; words: string[]; hizb?: boolean }[] }[] }
const hafs = fs.existsSync(path.join(PUB, 'uthmani/hafs.json')) ? (JSON.parse(fs.readFileSync(path.join(PUB, 'uthmani/hafs.json'), 'utf8')) as U) : null
const cw = (s: number, a: number) => hafs!.suras[s - 1].ayat[a - 1].words
const tj2 = fs.existsSync(path.join(PUB, 'qul/tajweed/2.json')) ? (JSON.parse(fs.readFileSync(path.join(PUB, 'qul/tajweed/2.json'), 'utf8')) as { a: Record<string, number[][]> }) : null
const ar = (n: number) => n.toLocaleString('ar-u-nu-arab')
/** A screenshot for the review page, once a sheet's rise (0.22 s) has ended. */
const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(SHOTS!, name) })
}

async function readerApi(page: Page) {
  await page.route(/\/api\/suras$/, (r) =>
    r.fulfill({ json: [1, 2].map((n) => ({ n, name: rows.find((x) => x.sura === n)!.sura_name, ayat: rows.filter((x) => x.sura === n).length, page: rows.find((x) => x.sura === n)!.page })) }),
  )
  await page.route(/\/api\/sura\/(\d+)/, (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = rows.filter((x) => x.sura === n)
    return r.fulfill({ json: { n, name: ayat[0].sura_name, basmala: n === 1 ? null : 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', ayat: ayat.map((a) => ({ aya: a.aya, id: a.id, text: a.text, page: a.page, text_en: a.text_en })) } })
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
const start = (page: Page, prefs: Record<string, unknown>) =>
  page.addInitScript((p) => localStorage.getItem('imuslim.reader.v1') || localStorage.setItem('imuslim.reader.v1', JSON.stringify(p)), prefs)
const ayahSheet = (page: Page) => page.locator('dialog.sheet[open]').filter({ has: page.locator('.ayah-sheet') })
const wordSheet = (page: Page) => page.locator('dialog.sheet[open]').filter({ has: page.getByTestId('word-sheet') })

/** The centre of the k-th word (0-based) of an ayah's text on the page, from the text itself (the marker left out). */
const wordPoint = (page: Page, aya: number, k: number) =>
  page.locator(`#a-${aya}`).evaluate((el, k) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let seen = -1
    for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
      if (n.parentElement?.closest('.ayah-num')) continue
      const re = /[^\s ]+/g
      let m
      while ((m = re.exec(n.data))) {
        if (m[0] === '۞') continue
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

test('the two levels: a tap opens the ayah sheet as before; a word there opens its sheet; back returns to the ayah', async ({ page }) => {
  await readerApi(page)
  await start(page, { mode: 'mushaf' })
  await page.goto('/quran/2?lang=ar')
  await expect(page.locator('.mushaf[data-mushaf=hafs]')).toBeVisible()
  // Level 1: the tap, exactly as before: the ayah sheet, its tafsir; no word sheet.
  await page.locator('#a-5').click()
  await expect(ayahSheet(page)).toBeVisible()
  await expect(wordSheet(page)).toHaveCount(0)
  await expect(ayahSheet(page).locator('.rd-tafsir-text')).toBeVisible()
  // Each word its own element; the faint line the first time.
  const words = ayahSheet(page).getByTestId('ayah-words').getByRole('button')
  const n = cw(2, 5).length
  await expect(words).toHaveCount(n)
  // no promise of a pronunciation while the word's «استمع» is hidden (add-on 0072-add72 §3)
  await expect(ayahSheet(page).getByTestId('word-hint')).toHaveText(WORD.ar.hintNoAudio)
  await expect(words.nth(2)).toHaveAttribute('aria-label', `الكلمة ${ar(3)} من ${ar(n)}، اضغط مرتين لمعناها`)
  if (SHOTS) await shot(page, 'a-ayah-sheet-words.png')
  // Level 2: a word: its sheet over the ayah sheet, the Complex's word, the source lines.
  await words.nth(2).click()
  await expect(wordSheet(page)).toBeVisible()
  await expect(wordSheet(page).locator('h2')).toHaveText(`الكلمة ${ar(3)} من ${ar(n)}`)
  await expect(wordSheet(page).getByTestId('word-text')).toHaveText(cw(2, 5)[2])
  await expect(wordSheet(page).getByTestId('word-source')).toHaveText(WORD.ar.source)
  await expect(wordSheet(page)).toContainText(WORD.ar.sameReading)
  // No machine voice and no «استمع» for a word (no word timings fit our recitations): the word is hidden from VoiceOver.
  await expect(wordSheet(page).getByTestId('word-text')).toHaveAttribute('aria-hidden', 'true')
  await expect(wordSheet(page).getByRole('button', { name: /استمع/ })).toHaveCount(0)
  await expect(wordSheet(page).getByTestId('word-listen')).toHaveCount(0)
  if (SHOTS) await shot(page, 'a-word-sheet.png')
  // Back, three ways: each returns to the ayah sheet, not to the reading.
  await wordSheet(page).getByTestId('word-back').click()
  await expect(wordSheet(page)).toHaveCount(0)
  await expect(ayahSheet(page)).toBeVisible()
  await words.nth(0).click()
  await wordSheet(page).getByRole('button', { name: 'إغلاق' }).click()
  await expect(wordSheet(page)).toHaveCount(0)
  await expect(ayahSheet(page)).toBeVisible()
  await words.nth(1).click()
  await page.keyboard.press('Escape')
  await expect(wordSheet(page)).toHaveCount(0)
  await expect(ayahSheet(page)).toBeVisible()
  // The faint line is the first time only.
  await page.keyboard.press('Escape')
  await page.locator('#a-6').click()
  await expect(ayahSheet(page).getByTestId('ayah-words')).toBeVisible()
  await expect(page.getByTestId('word-hint')).toHaveCount(0)
})

test('the word sheet: «السابق» and «التالي» between the ayah\'s words, disabled at the two ends; the rules named', async ({ page }) => {
  await readerApi(page)
  await start(page, { mode: 'ayah' })
  await page.goto('/quran/2/4?lang=ar')
  await expect(ayahSheet(page)).toBeVisible()
  const words = ayahSheet(page).getByTestId('ayah-words').getByRole('button')
  const n = cw(2, 4).length
  await words.first().click()
  const ws = wordSheet(page)
  await expect(ws.getByTestId('word-prev')).toHaveAttribute('aria-disabled', 'true')
  await ws.getByTestId('word-next').click()
  await expect(ws.locator('h2')).toHaveText(`الكلمة ${ar(2)} من ${ar(n)}`)
  await expect(ws.getByTestId('word-text')).toHaveText(cw(2, 4)[1])
  await expect(ws.getByTestId('word-prev')).toHaveAttribute('aria-label', `السابق، الكلمة ${ar(1)} من ${ar(n)}`)
  await ws.getByTestId('word-prev').click()
  await expect(ws.getByTestId('word-text')).toHaveText(cw(2, 4)[0])
  for (let i = 1; i < n; i++) await ws.getByTestId('word-next').click()
  await expect(ws.locator('h2')).toHaveText(`الكلمة ${ar(n)} من ${ar(n)}`)
  await expect(ws.getByTestId('word-next')).toHaveAttribute('aria-disabled', 'true')
  await ws.getByTestId('word-next').click({ force: true })
  await expect(ws.locator('h2')).toHaveText(`الكلمة ${ar(n)} من ${ar(n)}`)
  // The rules of a coloured word, by name: the ones the data has for this word.
  const spans = tj2?.a['4']
  if (spans) {
    const w = spans.find((s) => s[3] !== undefined)![0]
    await ws.getByTestId('word-prev').click()
    for (let i = n - 2; i > w; i--) await ws.getByTestId('word-prev').click()
    await expect(ws.locator('.word-rules li').first()).toBeVisible()
    await expect(ws.locator('[data-testid=word-text] .tj').first()).toBeVisible()
  }
})

test('the long press: a word held in the reading opens its sheet at once, over its ayah sheet; a tap stays a tap', async ({ page }) => {
  await readerApi(page)
  await start(page, { mode: 'mushaf' })
  await page.goto('/quran/2?lang=ar')
  await expect(page.locator('.mushaf[data-mushaf=hafs]')).toBeVisible()
  await page.locator('#a-3').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const p = (await wordPoint(page, 3, 2))!
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await expect(wordSheet(page)).toBeVisible()
  await page.mouse.up()
  await expect(wordSheet(page).getByTestId('word-text')).toHaveText(cw(2, 3)[2])
  await expect(wordSheet(page).locator('h2')).toHaveText(`الكلمة ${ar(3)} من ${ar(cw(2, 3).length)}`)
  // Its back is the ayah sheet of that ayah.
  await wordSheet(page).getByTestId('word-back').click()
  await expect(ayahSheet(page)).toBeVisible()
  await expect(ayahSheet(page).locator('[data-ayah="quran:2:3"]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  // A short press is the tap of before: the ayah sheet only.
  await page.mouse.click(p.x, p.y)
  await expect(ayahSheet(page)).toBeVisible()
  await expect(wordSheet(page)).toHaveCount(0)
})

test('the long press in «آية» (the reading text): the word tied to its Complex word', async ({ page }) => {
  await readerApi(page)
  await start(page, { mode: 'ayah' })
  await page.goto('/quran/2?lang=ar')
  await expect(page.locator('#a-21')).toBeVisible()
  await page.locator('#a-21').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  // 2:21 «يَا أَيُّهَا النَّاسُ …»: the reading's third word is the Complex's second («ٱلنَّاسُ»).
  const p = (await wordPoint(page, 21, 2))!
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await page.mouse.up()
  await expect(wordSheet(page).getByTestId('word-text')).toHaveText(cw(2, 21)[1])
})

test('the long press on an ayah that opens with «۞» (2:26, the reading text): the word held, not its neighbour', async ({ page }) => {
  await readerApi(page)
  await start(page, { mode: 'ayah' })
  await page.goto('/quran/2?lang=ar')
  await page.locator('#a-26').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  // the reading's second word «اللَّهَ» (after «إِنَّ»; «۞» is not a word) is the Complex's second, «ٱللَّهَ»
  for (const k of [0, 1]) {
    const p = (await wordPoint(page, 26, k))!
    await page.mouse.move(p.x, p.y)
    await page.mouse.down()
    await page.waitForTimeout(700)
    await page.mouse.up()
    await expect(wordSheet(page).getByTestId('word-text')).toHaveText(cw(2, 26)[k])
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  }
  // and the next ordinary tap is a tap: no word sheet carried over
  await page.locator('#a-27').click()
  await expect(ayahSheet(page)).toBeVisible()
  await expect(wordSheet(page)).toHaveCount(0)
})

test('copying is in the ayah sheet («انسخ مع المصدر»), now that the reading\'s text is not selected by a drag (add72 §4)', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard permissions')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await readerApi(page)
  await start(page, { mode: 'mushaf' })
  await page.goto('/quran/2/5?lang=ar')
  await expect(ayahSheet(page)).toBeVisible()
  expect(await page.locator('#a-5').evaluate((el) => getComputedStyle(el).userSelect)).toBe('none')
  await ayahSheet(page).getByRole('button', { name: 'انسخ مع المصدر' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain(rows.find((r) => r.sura === 2 && r.aya === 5)!.text.split(' ')[0])
  expect(copied).toMatch(/البقرة/)
})

test('VoiceOver: each ayah of the reading is «آية ٥ من سورة …، اضغط مرتين للتفسير», its words not read', async ({ page }) => {
  await readerApi(page)
  await start(page, { mode: 'mushaf' })
  await page.goto('/quran/2?lang=ar')
  await expect(page.locator('.mushaf[data-mushaf=hafs]')).toBeVisible()
  const name = rows.find((r) => r.sura === 2)!.sura_name
  await expect(page.locator('#a-5 .ayah-num')).toHaveAttribute('aria-label', `آية ${ar(5)} من سورة ${name}، اضغط مرتين للتفسير`)
  // the ayah's words are hidden from the screen reader (no machine voice reads the Quran)
  const visible = await page.locator('#a-5').evaluate((el) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let out = ''
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement?.closest('[aria-hidden=true], .ayah-num')) out += (n as Text).data
    return out.trim()
  })
  expect(visible).toBe('')
  await page.goto('/quran/2?lang=en')
  await expect(page.locator('#a-5 .ayah-num')).toHaveAttribute('aria-label', 'Ayah 5 of Surah 2, double-tap for the tafsir')
})

test('«التجويد الملوّن»: off by default; on, the page and the ayah sheet coloured, with a key, and not one line changed', async ({ page }) => {
  await readerApi(page)
  await start(page, { mode: 'mushaf' })
  await page.goto('/quran/2?lang=ar')
  await expect(page.locator('.mushaf[data-mushaf=hafs]')).toBeVisible()
  await expect(page.locator('.mushaf .tj')).toHaveCount(0)
  const box = async () => page.locator('.mushaf section').first().evaluate((el) => ({ h: el.getBoundingClientRect().height, lines: Math.round(el.getBoundingClientRect().height) }))
  await page.evaluate(() => document.fonts.ready)
  const before = await box()
  await openRow(page, 'display')
  const sw = page.getByTestId('tajweed-switch')
  await expect(sw).toHaveAttribute('aria-checked', 'false')
  await expect(page.locator('dialog.sheet[open]').getByRole('switch', { name: WORD.ar.switchLabel })).toBeVisible()
  await sw.click()
  await expect(sw).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('tajweed-key')).toBeVisible()
  await expect(page.getByTestId('tajweed-riwaya')).toHaveText(WORD.ar.keyRiwaya)
  await expect(page.getByTestId('tajweed-key')).toContainText('مدّ ٢ أو ٤ أو ٦ جوازًا')
  if (SHOTS) await page.getByTestId('tajweed-key').screenshot({ path: path.join(SHOTS, 'a-tajweed-key.png') })
  await page.keyboard.press('Escape')
  await expect(page.locator('.mushaf .tj').first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const after = await box()
  expect(after.h).toBe(before.h)
  // Each coloured piece is the Complex's own text: the page's words are unchanged (2:77, one of al-Baqara's coloured
  // ayat since only exact matches are coloured, window 1's choice on add72 §1).
  await page.locator('#a-77').scrollIntoViewIfNeeded()
  const t77 = await page.locator('#a-77').evaluate((el) => {
    const c = el.cloneNode(true) as HTMLElement
    c.querySelectorAll('.ayah-num').forEach((n) => n.remove())
    return (c.textContent ?? '').replace(/ /g, ' ').trim()
  })
  expect(t77).toBe(cw(2, 77).join(' '))
  // 2:57 and 2:61, where QUL's pause marks differ from the Complex's: the page draws the Complex's, marks included (add77 §1)
  for (const aya of [57, 61]) {
    await page.locator(`#a-${aya}`).evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await expect(page.locator(`#a-${aya} .tj`).first()).toBeVisible()
    const shown = await page.locator(`#a-${aya}`).evaluate((el) => {
      const c = el.cloneNode(true) as HTMLElement
      c.querySelectorAll('.ayah-num').forEach((n) => n.remove())
      return (c.textContent ?? '').replace(/\u00A0/g, ' ').trim()
    })
    expect(shown).toBe(cw(2, aya).join(' '))
  }
  if (SHOTS) {
    await page.locator('#a-77').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await shot(page, 'a-page-tajweed.png')
  }
  // The ayah sheet: the Uthmanic script, coloured.
  await page.locator('#a-77').click()
  await expect(ayahSheet(page).locator('.ayah-uthmani .tj').first()).toBeVisible()
  // its source is the Complex's, and «مطابق للمصدر» (which is (أ)'s text against D1) is not over it
  await expect(ayahSheet(page).getByTestId('ayah-uthmani-source')).toHaveText(WORD.ar.source)
  await expect(ayahSheet(page).locator('.badge-verified')).toHaveCount(0)
  if (SHOTS) await shot(page, 'a-ayah-sheet-tajweed.png')
})

test('the meaning word by word in the reader\'s language (English), from QUL, never a machine translation', async ({ page }) => {
  await readerApi(page)
  await start(page, { mode: 'ayah' })
  await page.goto('/quran/2/2?lang=en')
  await expect(ayahSheet(page)).toBeVisible()
  await ayahSheet(page).getByTestId('ayah-words').getByRole('button').nth(1).click()
  const wbw = JSON.parse(fs.readFileSync(path.join(PUB, 'qul/wbw/en/2.json'), 'utf8')) as { a: Record<string, (string | null)[]> }
  await expect(wordSheet(page).getByTestId('word-meaning')).toHaveText(wbw.a['2'][1]!)
  await expect(wordSheet(page)).toContainText(WORD.en.meaningBy)
  if (SHOTS) await shot(page, 'a-word-sheet-en.png')
})

test('«آية», then «الخط والحجم» (which loads the Hafs file), closed, then «صفحة»: the page view, not the loading line', async ({ page }) => {
  await readerApi(page)
  await start(page, { mode: 'ayah' })
  await page.goto('/quran/2?lang=ar')
  await expect(page.locator('#a-1')).toBeVisible()
  await openRow(page, 'display')
  await expect(page.getByTestId('mushaf-hafs')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  await chooseMode(page, 'mushaf')
  await expect(page.locator('.mushaf[data-mushaf=hafs]')).toBeVisible()
  await expect(page.locator('.sura [role=status]')).toHaveCount(0)
})
