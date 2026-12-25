import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { adhkarOut, hadithPair, HAVE_ROWS, workerRoutes } from './helpers/worker-data'

// IslamHouse's books on screen (add-on 0072-add178 §2; decisions 15 and 134 of 1.3), each a human translation shown as
// it is under the Arabic, which stays, credited with the book, its translator or publisher and IslamHouse, linking the
// book's page:
//   - «حصن المسلم» under the adhkar's boxes and «أذكار المواقف» in Persian, Turkish, Chinese and Japanese, and every one
//     of the 34 Hindi rows read by OCR (decision 134; 20 then, 34 since the two engines of add-on 0072-add269);
//   - an-Nawawi's Forty in Russian, Thai, Persian and Turkish: the book's line breaks kept, gone with «أخفِ النص»;
//   - Riyad al-Salihin on the hadith page in Turkish, English and Persian, only where HadeethEnc has no translation, its
//     honorifics written out as words (the Persian book's symbol font read as the words it draws);
//   - the IslamHouse row of «المصادر والشكر» in Persian (right to left) and Turkish (left to right).
// The Worker's routes are answered from data/processed (helpers/worker-data.ts), nothing leaves the page. The Forty's and
// Riyad's files are chunks read from data/processed (outside git): run on vite dev in a tree where it is linked:
//   cd web && npx vite --port 5231 --strictPort --host 127.0.0.1
//   BASE_URL=http://127.0.0.1:5231 npx playwright test e2e/islamhouse-1.3.spec.ts --project=mobile
// SHOTS=<dir> writes a screenshot of each screen checked.
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAVE_ROWS, 'data/processed absent')
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.use({ serviceWorkers: 'block' })

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = <T>(f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) as T
const has = (f: string) => fs.existsSync(path.join(ROOT, f))
const SHOTS = process.env.SHOTS
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

type Book = { lang: string; source: { url: string; title: string; by: string | null }; rows: Record<string, { text: string }> }
// Our server's routes only (/api/… at the root; on vite dev «**/api/**» also caught the app's modules under /src/api/).
const API = /^https?:\/\/[^/]+\/api\//

async function quiet(page: Page) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(API, (r) => r.abort())
  // registered after the two above, so these answer first
  await workerRoutes(page, ['hadith', 'adhkar'])
}

/** The page never scrolls sideways. */
async function noSideScroll(page: Page) {
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(sw).toBeLessThanOrEqual(iw)
}

/** The meaning block: its text the book's row as it is, in the book's language, marked a human translation, and the
 *  credit linking the book's page with the translator or publisher and IslamHouse, once (beside it, since add-on
 *  0072-add264, the credit of the edition the reading is from, where it is another); inside its card, nothing cut. */
async function isTheBook(m: Locator, book: Book, text: string, credit: string) {
  const txt = m.locator('.txt')
  await expect(txt).toHaveText(text)
  await expect(txt).toHaveAttribute('lang', book.lang)
  await expect(m.locator('[data-human]')).toBeVisible()
  const a = m.locator(`[data-testid="${credit}"][href="${book.source.url}"]`)
  await expect(a).toHaveCount(1)
  await expect(a).toHaveAttribute('target', '_blank')
  await expect(a).toContainText('IslamHouse')
  if (book.source.by) await expect(a).toContainText(book.source.by)
  const r = await m.evaluate((el) => {
    const card = el.closest('.tool-card, .mq-card, .wd-forty-item, .hd-main') as HTMLElement | null
    const b = el.getBoundingClientRect()
    const c = (card ?? document.body).getBoundingClientRect()
    const t = el.querySelector('.txt') as HTMLElement
    const s = el.querySelector('.src') as HTMLElement
    return { l: b.left, r: b.right, cl: c.left, cr: c.right, vw: innerWidth, tOver: t.scrollWidth - t.clientWidth, sOver: s.scrollWidth - s.clientWidth }
  })
  expect(r.l).toBeGreaterThanOrEqual(r.cl - 0.5)
  expect(r.r).toBeLessThanOrEqual(r.cr + 0.5)
  expect(r.r).toBeLessThanOrEqual(r.vw)
  expect(r.tOver).toBeLessThanOrEqual(1)
  expect(r.sOver).toBeLessThanOrEqual(1)
}

/** Right under the Arabic it translates: the element before it holds the Arabic, and it starts below that one's end. */
async function underTheArabic(m: Locator) {
  const r = await m.evaluate((el) => {
    const prev = el.previousElementSibling as HTMLElement | null
    return {
      ar: !!prev && (prev.getAttribute('lang') === 'ar' || !!prev.querySelector('[lang="ar"]')),
      top: el.getBoundingClientRect().top,
      bottom: prev?.getBoundingClientRect().bottom ?? Infinity,
    }
  })
  expect(r.ar).toBe(true)
  expect(r.top).toBeGreaterThanOrEqual(r.bottom - 0.5)
}

// «حصن المسلم» -------------------------------------------------------------------------------------------------------

const HISN = (lang: string) => read<Book>(`data/hisn-meanings/${lang}.json`)
/** «أذكار المواقف»'s sections on the adhkar page (web/src/v2/daily/mawaqif/mawaqif-model.ts ADHKAR_SECTIONS). */
const SECTIONS: Record<string, string[]> = { travel: ['travel'], sleep: ['sleep', 'waking'], toilet: ['toilet'], food: ['food'], fasting: ['fasting'] }
const sectionOf = (situation: string) => Object.keys(SECTIONS).find((k) => SECTIONS[k].includes(situation))
/** The categories after the morning and evening lists, in their chips' order at the end of the row (adhkar-model.ts CATS). */
const CATS = ['465', '313', '302', '303', '306', '307', '308']

async function partRow(page: Page, book: Book, k: string) {
  const id = k.split(':')[1]
  const card = page.locator(`.tool-card[data-hadith="${id}"]`)
  await expect(card).toHaveCount(1)
  await expect(card.getByTestId(`box-${id}`)).toHaveAttribute('lang', 'ar')
  const m = card.getByTestId(`hisn-${k}`)
  await m.scrollIntoViewIfNeeded()
  await isTheBook(m, book, book.rows[k].text, 'hisn-credit')
  await underTheArabic(m)
}

/** A row of «أذكار المواقف» («mq:<situation>-<step>»): on the situation's own page, at its step. */
async function situationRow(page: Page, book: Book, k: string) {
  const [sit, step] = k.slice(3).split(/-(?=\d+$)/)
  await page.goto(`/mawaqif/${sit}?lang=${book.lang}`)
  const card = page.locator('.mq-card')
  await expect(card).toBeVisible()
  for (let i = 0; i < 30 && (await card.getAttribute('data-step')) !== step; i++) await page.getByTestId('mq-next').click()
  await expect(card).toHaveAttribute('data-step', step)
  const m = card.getByTestId(`hisn-${k}`)
  await isTheBook(m, book, book.rows[k].text, 'hisn-credit')
  await underTheArabic(m)
  await noSideScroll(page)
}

/** A row of another category («<id>»): its chip, then the hadith's card. The meaning stands under the dhikr's box, so
 *  it shows where the Worker sends the box (a reviewed highlight, worker/src/adhkar-rules.ts highlightFor), and is not
 *  on screen while the highlight waits for review (the audit counts it so, scripts/audit/lang-barrier.mjs). */
async function categoryRow(page: Page, book: Book, id: string): Promise<boolean> {
  const cat = CATS.find((c) => adhkarOut(c, book.lang)?.items.some((x) => x.id === id))
  expect(cat, `the category holding ${id}`).toBeTruthy()
  const boxed = adhkarOut(cat!, book.lang)!.items.find((x) => x.id === id)!.highlights.length > 0
  await page.goto(`/today/adhkar?lang=${book.lang}`)
  const chips = page.locator('.tool-chips .tool-chip')
  await chips.nth((await chips.count()) - CATS.length + CATS.indexOf(cat!)).click()
  const card = page.locator(`.tool-card[data-hadith="${id}"]`)
  await card.scrollIntoViewIfNeeded()
  await expect(card).toBeVisible()
  const m = card.getByTestId(`hisn-${id}`)
  if (boxed) await isTheBook(m, book, book.rows[id].text, 'hisn-credit')
  else await expect(m).toHaveCount(0)
  await noSideScroll(page)
  return boxed
}

for (const lang of ['fa', 'tr', 'zh', 'ja'])
  test(`${lang}: «حصن المسلم» under each box of the adhkar and of «أذكار المواقف», credited, the layout whole`, async ({ page }) => {
    test.setTimeout(180_000)
    const book = HISN(lang)
    const keys = Object.keys(book.rows)
    await quiet(page)
    // the morning and evening lists: each row of the book under its box, and nothing credited to the book that is not its
    // own (a dhikr it lacks may show HadeethEnc's or another book's meaning since add-on 0072-add266, with its own credit: one of
    // the three publishers say-model.ts reads)
    for (const part of ['morning', 'evening'] as const) {
      await page.goto(`/today/adhkar?lang=${lang}&part=${part}`)
      await expect(page.locator('.tool-card').first()).toBeVisible()
      for (const k of keys.filter((x) => x.startsWith(`${part}:`))) await partRow(page, book, k)
      for (const m of await page.locator('.dhikr-hisn[data-testid^="hisn-"]').all()) {
        const k = (await m.getAttribute('data-testid'))!.slice('hisn-'.length)
        if (await m.locator(`[data-testid="hisn-credit"][href="${book.source.url}"]`).count()) expect(book.rows[k], `${k}: credited to the book`).toBeTruthy()
        else if (await m.getByTestId('dhikr-meaning').count()) await expect(m.getByTestId('hisn-credit').first()).toHaveAttribute('href', /^https:\/\/(?:islamhouse|hadeethenc|binwahaf)\.com\//)
      }
      await noSideScroll(page)
      await shot(page, `hisn-${lang}-${part}`)
    }
    // «أذكار المواقف» on the adhkar page (its sections) and on a situation's page
    const mq = keys.filter((x) => x.startsWith('mq:'))
    expect(mq.length).toBeGreaterThan(0)
    const section = mq.map((k) => sectionOf(k.slice(3).split(/-(?=\d+$)/)[0])).find(Boolean)
    if (section) {
      await page.goto(`/today/adhkar?lang=${lang}&part=${section}`)
      await expect(page.locator('.tool-card').first()).toBeVisible()
      for (const k of mq.filter((x) => SECTIONS[section].includes(x.slice(3).split(/-(?=\d+$)/)[0]))) {
        const m = page.getByTestId(`hisn-${k}`)
        await m.scrollIntoViewIfNeeded()
        await isTheBook(m, book, book.rows[k].text, 'hisn-credit')
        await underTheArabic(m)
      }
      await noSideScroll(page)
      await shot(page, `hisn-${lang}-section-${section}`)
    }
    await situationRow(page, book, mq[0])
    await shot(page, `hisn-${lang}-${mq[0].replace(':', '-')}`)
  })

test('hi: the 34 rows read by OCR: each under its box where the app shows the box, none where it waits for review', async ({ page }) => {
  test.setTimeout(300_000)
  const book = HISN('hi')
  const keys = Object.keys(book.rows)
  expect(keys).toHaveLength(34)
  await quiet(page)
  let shown = 0
  for (const part of ['morning', 'evening'] as const) {
    await page.goto(`/today/adhkar?lang=hi&part=${part}`)
    await expect(page.locator('.tool-card').first()).toBeVisible()
    for (const k of keys.filter((x) => x.startsWith(`${part}:`))) (await partRow(page, book, k), shown++)
  }
  for (const k of keys.filter((x) => x.startsWith('mq:'))) (await situationRow(page, book, k), shown++)
  const waiting: string[] = []
  for (const id of keys.filter((x) => !x.includes(':'))) if (await categoryRow(page, book, id)) shown++
  else waiting.push(id)
  await shot(page, 'hisn-hi-category')
  // the rows of the two lists and of «أذكار المواقف» are all on screen; one of another category may stand behind a
  // highlight proposed in 0031-add17 and not yet reviewed (it shows once reviewed, with no change here)
  test.info().annotations.push({ type: 'hi', description: `${shown} of ${keys.length} on screen; waiting for their highlight's review: ${waiting.join(', ') || 'none'}` })
  expect(shown + waiting.length).toBe(keys.length)
  expect(shown).toBeGreaterThanOrEqual(keys.filter((x) => x.includes(':')).length)
})

// The Forty ------------------------------------------------------------------------------------------------------------

const FORTY_DIR = 'data/processed/forty-meanings'
const lines = (s: string) => s.split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean)

for (const lang of ['ru', 'th', 'fa', 'tr'])
  test(`${lang}: the Forty from IslamHouse under the Arabic, its line breaks kept, hidden with «أخفِ النص»`, async ({ page }) => {
    test.skip(!has(`${FORTY_DIR}/${lang}.json`), `${FORTY_DIR}/${lang}.json absent`)
    const book = read<Book>(`${FORTY_DIR}/${lang}.json`)
    // a hadith whose translation runs over more than one line in the book
    const id = Object.keys(book.rows).find((k) => lines(book.rows[k].text).length > 1) ?? Object.keys(book.rows)[0]
    await quiet(page)
    await page.goto(`/today/forty?lang=${lang}`)
    const item = page.locator(`li.wd-forty-item[data-hadith="${id}"]`)
    await item.scrollIntoViewIfNeeded()
    await item.locator('.wd-forty-head').click()
    const m = item.getByTestId(`forty-meaning-${id}`)
    await isTheBook(m, book, book.rows[id].text, 'forty-credit')
    await underTheArabic(m)
    // the book's lines, each its own line on screen
    expect(await m.locator('.txt').evaluate((el) => getComputedStyle(el).whiteSpace)).toBe('pre-line')
    expect(lines(await m.locator('.txt').innerText())).toEqual(lines(book.rows[id].text))
    await noSideScroll(page)
    await shot(page, `forty-${lang}`)
    // «أخفِ النص» (for reciting from memory): the Arabic hidden, and its translation with it; then both back
    const hide = item.locator('.wd-btn-row .dt-btn[aria-pressed]')
    await hide.click()
    await expect(hide).toHaveAttribute('aria-pressed', 'true')
    await expect(item.locator('.wd-hadith-text')).toHaveClass(/is-hidden/)
    await expect(item.getByTestId(`forty-meaning-${id}`)).toHaveCount(0)
    await hide.click()
    await expect(item.getByTestId(`forty-meaning-${id}`).locator('.txt')).toHaveText(book.rows[id].text)
  })

// Riyad al-Salihin on the hadith page ------------------------------------------------------------------------------------

const RIYAD_DIR = 'data/processed/riyad-meanings'
// The honorifics as each book writes them out (the Persian book's τ and ρ glyphs read as these words in the build).
const HONORIFIC: Record<string, RegExp> = {
  tr: /sallallahu aleyhi vesellem|Allah (Ondan|Onlardan|Ondan ve babasından) razı olsun/,
  en: /May Allah be pleased with (him|her|them)|\(PBUH\)/,
  fa: /صلى الله عليه وسلم|رضي الله عنه|رضی الله عنه|رضی الله عنها|رضي الله عنها/,
}
// The symbol fonts' leftovers the build drops (scripts/ingest/islamhouse-riyad-build.py ODD): none on screen.
const ODD = /[Ͱ-Ͽ∃∉∈⇓⊇∩⎝⎠⎞⌠⎟⎜⎮]/

for (const lang of ['tr', 'en', 'fa'])
  test(`${lang}: Riyad al-Salihin under the hadith only where HadeethEnc has no translation, its honorifics written out`, async ({ page }) => {
    test.skip(!has(`${RIYAD_DIR}/${lang}.json`), `${RIYAD_DIR}/${lang}.json absent`)
    const book = read<Book>(`${RIYAD_DIR}/${lang}.json`)
    await quiet(page)
    // the HadeethEnc rows the hadith page reads (helpers/worker-data.ts)
    const ids = Object.keys(book.rows)
    const without = ids.find((id) => { const p = hadithPair(id, lang); return p && !p.tr && HONORIFIC[lang].test(book.rows[id].text) })!
    const withTr = ids.find((id) => !!hadithPair(id, lang)?.tr)!
    expect(without, 'a Riyad hadith HadeethEnc has not translated, with an honorific').toBeTruthy()
    expect(withTr, 'a Riyad hadith HadeethEnc has translated').toBeTruthy()

    await page.goto(`/hadith/${without}?lang=${lang}&theme=light`)
    const m = page.getByTestId(`riyad-meaning-${without}`)
    await isTheBook(m, book, book.rows[without].text, 'riyad-credit')
    await expect(page.locator('.hd-tr')).toHaveCount(0)
    // under the Arabic text's frame
    const r = await m.evaluate((el) => ({ prev: el.previousElementSibling?.className ?? '', top: el.getBoundingClientRect().top, bottom: el.previousElementSibling!.getBoundingClientRect().bottom }))
    expect(r.prev).toContain('hd-frame')
    expect(r.top).toBeGreaterThanOrEqual(r.bottom - 0.5)
    const shown = await m.locator('.txt').innerText()
    expect(shown).toMatch(HONORIFIC[lang])
    expect(shown).not.toMatch(ODD)
    await noSideScroll(page)
    await shot(page, `riyad-${lang}-${without}`)

    // HadeethEnc's translation where it has one, and no Riyad block beside it
    await page.goto(`/hadith/${withTr}?lang=${lang}&theme=light`)
    await expect(page.locator('.hd-tr .hd-tr-text')).toBeVisible()
    await expect(page.locator('.hd-riyad-meaning')).toHaveCount(0)
  })

test('the Riyad books on screen hold no symbol-font leftover', () => {
  for (const lang of ['tr', 'en', 'fa']) {
    if (!has(`${RIYAD_DIR}/${lang}.json`)) continue
    const book = read<Book>(`${RIYAD_DIR}/${lang}.json`)
    expect(Object.entries(book.rows).filter(([, r]) => ODD.test(r.text)).map(([id]) => id), lang).toEqual([])
  }
})

// «المصادر والشكر» -----------------------------------------------------------------------------------------------------

for (const [lang, dir] of [['fa', 'rtl'], ['tr', 'ltr']] as const)
  test(`${lang}: the IslamHouse row of «المصادر والشكر» wraps within its row (${dir})`, async ({ page }) => {
    await quiet(page)
    await page.goto(`/sources?lang=${lang}&theme=light`)
    await expect(page.locator('html')).toHaveAttribute('dir', dir)
    const row = page.locator('.sr-row[data-source="islamhouse"]')
    await row.scrollIntoViewIfNeeded()
    await expect(row).toBeVisible()
    const r = await row.evaluate((el) => {
      const box = (q: string) => (el.querySelector(q) as HTMLElement | null)?.getBoundingClientRect() ?? null
      const sub = el.querySelector('.sr-row-sub') as HTMLElement
      const lh = parseFloat(getComputedStyle(sub).lineHeight) || 20
      return {
        row: el.getBoundingClientRect().toJSON(),
        text: box('.sr-row-text')?.toJSON(),
        meta: box('.sr-row-meta')?.toJSON() ?? null,
        chev: box('.sr-row-chev')?.toJSON() ?? null,
        over: sub.scrollWidth - sub.clientWidth,
        lines: Math.round(sub.getBoundingClientRect().height / lh),
        vw: innerWidth,
      }
    })
    // more than one line, none cut, inside the row and the screen
    expect(r.lines).toBeGreaterThan(1)
    expect(r.over).toBeLessThanOrEqual(1)
    expect(r.row.left).toBeGreaterThanOrEqual(0)
    expect(r.row.right).toBeLessThanOrEqual(r.vw)
    expect(r.text!.left).toBeGreaterThanOrEqual(r.row.left - 0.5)
    expect(r.text!.right).toBeLessThanOrEqual(r.row.right + 0.5)
    // the version and the chevron beside the text, never over it
    for (const o of [r.meta, r.chev].filter((x): x is DOMRect => !!x)) expect(o.right <= r.text!.left + 0.5 || o.left >= r.text!.right - 0.5).toBe(true)
    await noSideScroll(page)
    await shot(page, `sources-${lang}`)
  })
