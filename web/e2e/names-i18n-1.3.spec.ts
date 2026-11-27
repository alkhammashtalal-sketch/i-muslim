import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { expandCard } from './helpers/yourday-open'
import { DATA, namesRoute } from './names-stub'

// The Beautiful Names outside Arabic (add-on 0072-add177 §3د, add-on 0072-add178 §3.4; decisions 132–135 of 1.3) at
// 390 px, in Persian (right to left), English and Thai (left to right; Thai for its script and the evidence's links)
// and Spanish (the IslamHouse book):
//   - on the name's page, the home card «اسم الله اليوم», the names list and the book's grid with its sheet: the name in
//     Arabic, and under it its pronunciation and its meaning in the reader's language (data/names-i18n/<lang>.json);
//   - our meaning marked «ترجمة آلية», the mark at AA contrast (4.5) on the card's lapis header, measured on its pixels;
//   - the evidence's HadeethEnc link where the meaning quotes a hadith HadeethEnc has not translated in the language;
//   - the book's explanation (IslamHouse, data/processed/names-books) under «معنى الاسم عند العلماء», folded under its
//     title on the name's page (the home card keeps no «معنى الاسم» outside Arabic), with its credit;
//   - nothing overlaps, and no two lines touch.
// The names routes from the server under test where it has them, else this branch's data (e2e/names-stub.ts); the
// rest of the card (its ayah, hadith and quotes) from the server under test:
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5231 --strictPort --host 127.0.0.1
//   BASE_URL=http://127.0.0.1:5231 npx playwright test e2e/names-i18n-1.3.spec.ts --project=mobile
// SHOTS=<dir> writes each screen checked.
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.skip(!process.env.BASE_URL || /\/\/i-muslim\.alkhammashtalal/.test(process.env.BASE_URL ?? ''), 'previews and next only, never the live link')

const ROOT = path.resolve(import.meta.dirname, '../..')
type Gloss = { lang: string; tag: string; script: string; pron: Record<string, string> | null; meaning: Record<string, { text: string; human?: unknown; evidence?: { text: string; source: string }[] }> }
const GLOSS = (l: string) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/names-i18n/${l}.json`), 'utf8')) as Gloss
const BOOKS = (l: string) => path.join(ROOT, `data/processed/names-books/web/${l}.json`)
const SHOTS = process.env.SHOTS
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: false })
}
const EPOCH = Date.parse(`${DATA.epoch}T09:00:00Z`)
const dayOf = (n: number) => new Date(EPOCH + (n - 1) * 86_400_000)
const nameOf = (n: number) => DATA.entries.find((e) => e.n === n)!.name
// Card 15, الأول: its meaning quotes Muslim 2713 (HadeethEnc 6335), in Thai with no Thai translation of it, so linked.
const N = 15

/** The page never scrolls sideways. */
async function noSideScroll(page: Page) {
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(sw).toBeLessThanOrEqual(iw)
}

/** No two of these boxes overlap, top to bottom in this order; and inside each, no two lines of its text touch (the
 *  line boxes of its text, as the browser lays them). Measured together, once nothing moves (a sheet slides in). */
async function stacked(boxes: Locator[]) {
  for (const b of boxes) await expect(b).toBeVisible()
  const page = boxes[0].page()
  // a running animation with an end (a sheet sliding in); the default look's sky keeps its endless ones (add-on
  // 0072-add255 §2), which never settle and move nothing measured here
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity))
  const handles = await Promise.all(boxes.map((b) => b.elementHandle()))
  const got = await page.evaluate(
    (els) =>
      els.map((el) => {
        const r = el!.getBoundingClientRect()
        // the text's line boxes: one per line, merged across the inline pieces of the same line
        const rg = document.createRange()
        rg.selectNodeContents(el!)
        const lines: { top: number; bottom: number }[] = []
        for (const q of [...rg.getClientRects()].filter((x) => x.width > 0.5 && x.height > 0.5).sort((a, b) => a.top - b.top)) {
          const last = lines[lines.length - 1]
          if (last && q.top < last.bottom - Math.min(q.height, last.bottom - last.top) / 2) last.bottom = Math.max(last.bottom, q.bottom)
          else lines.push({ top: q.top, bottom: q.bottom })
        }
        const touch = lines.slice(1).filter((l, i) => l.top < lines[i].bottom - 0.5).length
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, vw: innerWidth, touch, cls: (el as HTMLElement).className }
      }),
    handles,
  )
  for (const g of got) {
    expect(g.touch, `lines touching in ${g.cls}`).toBe(0)
    expect(g.left).toBeGreaterThanOrEqual(-0.5)
    expect(g.right).toBeLessThanOrEqual(g.vw + 0.5)
  }
  for (let i = 1; i < got.length; i++) expect(got[i].top, `${got[i].cls} under ${got[i - 1].cls}`).toBeGreaterThanOrEqual(got[i - 1].bottom - 0.5)
}

/** No link inside a link anywhere on the page (invalid HTML: a tap and a screen reader reach only one of them). */
async function noNestedLinks(page: Page) {
  expect(await page.evaluate(() => document.querySelectorAll('a a, a button, button a').length)).toBe(0)
}

const luminance = ([r, g, b]: number[]) => {
  const c = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b)
}

/** The contrast of the mark's text against the ground under it, on the screen's pixels: the ground pictured with the
 *  mark's ink made transparent, and the lightest ground (its 95th percentile, so a lone star speck is not the ground). */
async function markContrast(page: Page, mark: Locator) {
  await mark.scrollIntoViewIfNeeded()
  const ink = await mark.evaluate((el) => getComputedStyle(el).color)
  const rgb = ink.match(/[\d.]+/g)!.slice(0, 3).map(Number)
  const box = (await mark.boundingBox())!
  await mark.evaluate((el) => {
    ;(el as HTMLElement).style.setProperty('color', 'transparent', 'important')
    ;(el as HTMLElement).style.setProperty('border-color', 'transparent', 'important')
  })
  const png = await page.screenshot({ clip: box, animations: 'disabled' })
  await mark.evaluate((el) => {
    ;(el as HTMLElement).style.removeProperty('color')
    ;(el as HTMLElement).style.removeProperty('border-color')
  })
  const px = await page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const x = c.getContext('2d')!
    x.drawImage(img, 0, 0)
    const d = x.getImageData(0, 0, c.width, c.height).data
    const out: number[][] = []
    for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]])
    return out
  }, png.toString('base64'))
  const L = px.map(luminance).sort((a, b) => a - b)
  const inkL = luminance(rgb)
  const ground = inkL > L[Math.floor(L.length / 2)] ? L[Math.floor(L.length * 0.95)] : L[Math.floor(L.length * 0.05)]
  return (Math.max(inkL, ground) + 0.05) / (Math.min(inkL, ground) + 0.05)
}

/** The gloss under the Arabic name in the card's header: the pronunciation and the meaning as the file has them, our
 *  meaning marked and the mark legible on the lapis, the evidence's link where there is one; all in order, apart. */
async function headerGloss(page: Page, card: Locator, lang: string) {
  const g = GLOSS(lang)
  const name = nameOf(N)
  const gloss = card.locator('.nc-head [data-testid="name-gloss"][data-place="head"]')
  const pron = gloss.getByTestId('name-pron')
  const mean = gloss.getByTestId('name-meaning')
  await expect(pron).toHaveText(g.pron![name])
  await expect(pron).toHaveAttribute('lang', g.script === 'Arab' ? 'ar' : g.tag)
  await expect(mean).toContainText(g.meaning[String(N)].text)
  await expect(mean).toHaveAttribute('lang', g.tag)
  await expect(mean).toHaveAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr')
  // a quote kept in Arabic inside a left-to-right meaning: set apart right to left, its marks and words in order
  const quotes = lang === 'fa' ? [] : (g.meaning[String(N)].text.match(/«[^«»]*[\u0600-\u06ff][^«»]*»/g) ?? [])
  const ar = mean.getByTestId('name-meaning-ar')
  await expect(ar).toHaveCount(quotes.length)
  for (const [i, q] of quotes.entries()) {
    await expect(ar.nth(i)).toHaveText(q)
    await expect(ar.nth(i)).toHaveAttribute('dir', 'rtl')
    await expect(ar.nth(i)).toHaveAttribute('lang', 'ar')
  }
  if (lang === 'th') expect(quotes.length).toBeGreaterThan(0)
  // our meaning (method 2): «ترجمة آلية» in the interface's language, at AA on the lapis
  const machine = !g.meaning[String(N)].human
  const mark = mean.getByTestId('m2-mark')
  await expect(mark).toHaveCount(machine ? 1 : 0)
  if (machine) expect(await markContrast(page, mark), `«ترجمة آلية» on the lapis in ${lang}`).toBeGreaterThanOrEqual(4.5)
  // the evidence's HadeethEnc page in the reader's language, where the meaning quotes a hadith by it
  const ids = [...new Set((g.meaning[String(N)].evidence ?? []).map((e) => /HadeethEnc hadith (\d+)/.exec(e.source)?.[1]).filter(Boolean))]
  const refs = mean.getByTestId('name-evidence-ref')
  await expect(refs).toHaveCount(ids.length)
  for (const [i, id] of ids.entries()) {
    await expect(refs.nth(i)).toHaveAttribute('href', `https://hadeethenc.com/${lang}/browse/hadith/${id}`)
    await expect(refs.nth(i)).toHaveAttribute('target', '_blank')
  }
  // the name, its pronunciation, its meaning and the line under them: in order, none over another, no lines touching
  await stacked([card.locator('.nc-head .nc-name'), pron, mean, card.getByTestId('name-line')])
  return { ids }
}

for (const lang of ['fa', 'en', 'th'])
  test.describe(`${lang} at 390`, () => {
    test(`the name's page: the pronunciation and meaning under the Arabic name, the mark legible, the evidence linked`, async ({ page }) => {
      await namesRoute(page)
      await page.clock.setFixedTime(dayOf(N))
      await page.goto(`/today/name/${N}?lang=${lang}&theme=light`)
      const p = page.getByTestId('name-page')
      await expect(p).toHaveAttribute('data-n', String(N))
      const card = p.getByTestId('name-day')
      await expect(card.locator('.nc-head .nc-name')).toHaveAttribute('lang', 'ar')
      const { ids } = await headerGloss(page, card, lang)
      if (lang === 'th') expect(ids.length).toBeGreaterThan(0)
      await noSideScroll(page)
      await shot(page, `name-page-${lang}`)
    })

    test(`the home card «اسم الله اليوم»: the same under the name`, async ({ page }) => {
      await namesRoute(page)
      await page.clock.setFixedTime(dayOf(N))
      // «يومك» folds every card since add-on 0072-add177 §0, and the folded card opens on the large widget's pages since
      // add-on 0072-add220 §3 (its own specs): the whole card «اسم الله اليوم» is the expanded size's, the reader's choice
      await expandCard(page, 'name')
      await page.goto(`/?lang=${lang}&theme=light`)
      const card = page.getByTestId('name-day')
      await expect(card).toHaveAttribute('data-mode', 'home')
      await expect(card).toHaveAttribute('data-n', String(N))
      await headerGloss(page, card, lang)
      await noSideScroll(page)
      await card.scrollIntoViewIfNeeded()
      await shot(page, `name-home-${lang}`)
    })

    test(`the names list: each name in Arabic, its pronunciation and meaning under it, apart`, async ({ page }) => {
      const g = GLOSS(lang)
      await namesRoute(page)
      await page.goto(`/today/names?lang=${lang}&theme=light`)
      const items = page.getByTestId('names-list').locator('li')
      await expect(items).toHaveCount(DATA.entries.length)
      const withGloss = await items.locator('[data-testid="name-gloss"]').count()
      // every card the file gives a meaning or a pronunciation to
      const want = DATA.entries.filter((e) => g.pron?.[e.name] || g.meaning[String(e.n)]?.text?.trim()).length
      expect(withGloss).toBe(want)
      for (const i of [0, 14, 50, items.count().then((c) => c - 1)]) {
        const li = items.nth(await i)
        await li.scrollIntoViewIfNeeded()
        const n = Number(await li.locator(':scope > a').getAttribute('data-n'))
        const e = DATA.entries.find((x) => x.n === n)!
        const gl = li.getByTestId('name-gloss')
        if (g.pron?.[e.name]) await expect(gl.getByTestId('name-pron')).toHaveText(g.pron[e.name])
        if (g.meaning[String(n)]?.text) await expect(gl.getByTestId('name-meaning')).toContainText(g.meaning[String(n)].text)
        const parts = [li.locator('.nm-name'), ...(g.pron?.[e.name] ? [gl.getByTestId('name-pron')] : []), ...(g.meaning[String(n)]?.text ? [gl.getByTestId('name-meaning')] : [])]
        await stacked(parts)
      }
      await noNestedLinks(page)
      await noSideScroll(page)
      await shot(page, `names-list-${lang}`)
    })

    test(`«هو الله»: the book's grid (a server with no list) with each pronunciation, and its sheet with the meaning`, async ({ page }) => {
      const g = GLOSS(lang)
      await namesRoute(page)
      await page.route('**/api/names/list', (r) => r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } }))
      await page.goto(`/today/names?lang=${lang}&theme=light`)
      await expect(page.locator('.tool-head h1')).toBeVisible()
      const cells = page.locator('.names-grid button')
      await expect(cells).toHaveCount(99)
      // الأول: its Arabic, its pronunciation alone under it (the meaning is in its sheet)
      const cell = cells.filter({ has: page.locator('.n', { hasText: /^الأول$/ }) }).first()
      await cell.scrollIntoViewIfNeeded()
      await expect(cell.getByTestId('name-pron')).toHaveText(g.pron!['الأول'])
      await expect(cell.getByTestId('name-meaning')).toHaveCount(0)
      await stacked([cell.locator('.n'), cell.getByTestId('name-pron')])
      await noSideScroll(page)
      await shot(page, `names-grid-${lang}`)
      await cell.click()
      const sheet = page.locator('[data-testid="name-gloss"][data-place="sheet"]')
      await expect(sheet.getByTestId('name-pron')).toHaveText(g.pron!['الأول'])
      await expect(sheet.getByTestId('name-meaning')).toContainText(g.meaning[String(N)].text)
      await stacked([page.locator('.name-big'), sheet.getByTestId('name-pron'), sheet.getByTestId('name-meaning')])
      await shot(page, `names-sheet-${lang}`)
    })
  })

test.describe('es at 390: the IslamHouse book under «معنى الاسم عند العلماء»', () => {
  test.skip(!fs.existsSync(BOOKS('es')), 'data/processed/names-books/web/es.json absent')
  const book = () => JSON.parse(fs.readFileSync(BOOKS('es'), 'utf8')) as { books: { item: number; title: string; author: string[]; translator: string[]; url: string }[]; sections: Record<string, { book: number; heading: string }>; cards: Record<string, string[]> }

  test("the name's page: the book's section with its title, author, translator and link, after the scholars' words", async ({ page }) => {
    const f = book()
    const sec = f.sections[f.cards[String(N)][0]]
    const b = f.books[sec.book]
    await namesRoute(page)
    await page.clock.setFixedTime(dayOf(N))
    await page.goto(`/today/name/${N}?lang=es&theme=light`)
    const meaning = page.getByTestId('name-page').locator('[data-sec="meaning"]')
    const d = meaning.getByTestId('name-islamhouse-book')
    await d.scrollIntoViewIfNeeded()
    await expect(d).toHaveAttribute('data-item', String(b.item))
    await expect(d.locator('.nb-title')).toHaveText(b.title)
    for (const who of [...b.author, ...b.translator]) await expect(d.locator('.nb-by')).toContainText(who)
    await expect(d.locator('.nb-h').first()).toHaveText(sec.heading)
    const credit = d.locator('.nb-src a')
    await expect(credit).toHaveAttribute('href', b.url)
    await expect(credit).toContainText('IslamHouse')
    // the last part of «معنى الاسم», under the scholars' words
    expect(await meaning.evaluate((el) => el.querySelector('[data-testid="name-islamhouse-book"]') === [...el.querySelectorAll('[data-testid="name-islamhouse-book"], .nd-part, blockquote')].pop())).toBe(true)
    // folded under its title (a native disclosure: the keyboard and the screen reader know it), opened by it
    expect(await d.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false)
    await expect(d.locator('.nb-sec').first()).toBeHidden()
    await d.locator('summary').click()
    expect(await d.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(true)
    await stacked([d.locator('.nb-head'), d.locator('.nb-sec').first(), d.locator('.nb-src')])
    await noSideScroll(page)
    await shot(page, 'name-book-es-page')
  })
})
