// «المكتبة» in the premium design (relay/w1/topics/library-premium.md B13; web/src/library/premium), on a build with
// VITE_POLISH_LIBRARY=on, in Chrome at the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the simulator: so named
// in the shots, «ليس محاكي»), in Arabic and English, by day (12:30) and by night (22:00):
//   1 the Quran tab: the painted header and no app bar, the gilded switch on «القرآن الكريم», the four shortcuts in their
//     lapis circles, «دروس التجويد» with the lectern, the gold-edged search and switch, the suras; ink, sizes, AA;
//   2 the books tab, reached by the switch (its pill slides to «الكتب»): every book of data/library.json a spine, the
//     ribbon on each book with a `reader`, a shelf wider than the screen slides sideways, no title cut, the spines' text
//     at least 12.5 and every other text at least 13, every spine and button at least 44; ink; by night the lapis;
//   3 a spine pressed: it rises from the shelf, its sheet opens with «اقرأ» only where there is a reader and «افتح
//     المصدر» always, the bar steps away while it is open and comes back when it closes;
//   4 a book's entry (/books/<id>, every source line's link) opens at its sheet; «تقليل الحركة» stops the pill's slide.
// SHOTS=<dir> saves each scene; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_LIBRARY=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port 5411
//   BASE_URL=http://localhost:5411 SHOTS=<dir> npx playwright test e2e/library-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { workerRoutes } from './helpers/worker-data'
import { LBP_TEXT } from '../src/library/premium/strings-library-premium'
import { LIB } from '../src/library/strings-library'
import { ORNATE } from '../playwright.config'

type Book = {
  id: string
  group: string
  lang?: string
  title: string
  titleEn?: string
  reader?: string
  url: string
}
const lib = JSON.parse(fs.readFileSync(new URL('../../data/library.json', import.meta.url), 'utf8')) as { groups: string[]; books: Book[] }
const ORDER = lib.groups.flatMap((g) => lib.books.filter((b) => b.group === g).map((b) => b.id))
const READERS = lib.books.filter((b) => b.reader).map((b) => b.id)

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({
  storageState: ORNATE,
  serviceWorkers: 'block',
  timezoneId: 'Asia/Riyadh',
  bypassCSP: true,
})
test.setTimeout(300_000)

const SHOTS = process.env.SHOTS ?? ''
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, bottom: 34 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, bottom: 0 },
] as const
const TIMES = {
  day: '2026-12-13T12:30:00+03:00',
  night: '2026-12-13T22:00:00+03:00',
} as const
const LANGS = ['ar', 'en'] as const

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

async function open(page: Page, d: (typeof DEVICES)[number], lang: string, at: keyof typeof TIMES, url: string) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['sura'], { samples: true })
  await page.addInitScript((l) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
    localStorage.setItem(
      'muslim.place.v1',
      JSON.stringify({
        lat: 24.6877,
        lng: 46.7219,
        timeZone: 'Asia/Riyadh',
        name: 'الرياض',
        source: 'city',
      }),
    )
  }, lang)
  await page.goto(url)
  await expect(page.getByTestId('library-premium')).toBeVisible({
    timeout: 90_000,
  })
  await expect(page.getByTestId('library-premium')).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
}

const scroller = (page: Page) => page.locator('.pe').first()

async function ink(page: Page, name: string, sel: string, axes: 'y' | 'both') {
  const r = await inkCentred(page, page.locator(sel), axes)
  for (const x of r.all as Ink[])
    INK.push(`${name} ${sel} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  return r.bad
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`) })
}

/** WCAG contrast of an element's computed text colour on the colour its design puts under it. */
async function contrast(page: Page, sel: string, ground: string) {
  return page
    .locator(sel)
    .first()
    .evaluate((el, ground) => {
      const rgb = (c: string) =>
        c
          .match(/[\d.]+/g)!
          .map(Number)
          .slice(0, 3)
      const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
      const lum = ([r, g, b]: number[]) => {
        const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
      }
      const a = lum(rgb(getComputedStyle(el).color))
      const b = lum(hex(ground))
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    }, ground)
}

/** The smallest font size and the smallest height among the matches. */
const minFont = (page: Page, sel: string) =>
  page.locator(sel).evaluateAll((els) => Math.min(...els.filter((e) => (e as HTMLElement).offsetParent || e.getClientRects().length).map((e) => parseFloat(getComputedStyle(e).fontSize))))
const minBox = (page: Page, sel: string, side: 'height' | 'width') => page.locator(sel).evaluateAll((els, side) => Math.min(...els.map((e) => e.getBoundingClientRect()[side as 'height'])), side)

for (const d of DEVICES)
  for (const lang of LANGS)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`
      const P = LBP_TEXT[lang]
      const S = LIB[lang]

      test(`1 Quran tab ${tag}: the header, the switch, the shortcuts, the lectern, the suras; ink, sizes, AA`, async ({ page }) => {
        await open(page, d, lang, at, '/quran')
        await expect(page.locator('header.topbar')).toHaveCount(0)
        await expect(page.getByTestId('painted-header')).toBeVisible()
        await expect(page.getByTestId('lbp-tab-quran')).toHaveAttribute('aria-current', 'page')
        await expect(page.locator('.lbp-tabs')).not.toHaveClass(/is-second/)
        await expect(page.locator('.rd-shortcut .lbp-rd')).toHaveCount(4)
        await expect(page.locator('.library-tabs')).toHaveCount(0)
        const tjw = page.getByTestId('tajweed-lessons-link')
        if (await tjw.count()) {
          await expect(tjw).toHaveClass(/lbp-tjw/)
          await expect(tjw.locator('.lbp-tjw-art')).toBeVisible()
        }
        await expect(page.locator('.sura-row').first()).toBeVisible({
          timeout: 30_000,
        })
        expect(await minFont(page, '.lbp-tab, .rd-shortcut, .lbp-tjw-t, .reader-search input, .lbp .rd-tabs > button, .sura-row-name, .sura-row .small, .sura-num .mkp-n')).toBeGreaterThanOrEqual(13)
        for (const sel of ['.lbp-tab', '.rd-shortcut', '.lbp .rd-tabs > button', '.sura-row', '.ph-back', '.reader-search input', ...((await tjw.count()) ? ['.lbp-tjw'] : [])])
          expect(await minBox(page, sel, 'height'), sel).toBeGreaterThanOrEqual(44)
        expect(await contrast(page, '.lbp-tab[aria-current="page"]', at === 'night' ? '#b98d34' : '#27498a')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.lbp-tab:not([aria-current])', at === 'night' ? '#14244a' : '#fffaee')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.rd-shortcut', '#f4e8cc')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.sura-row-name', at === 'night' ? '#182a52' : '#fbf4e4')).toBeGreaterThanOrEqual(4.5)
        await settle(page)
        const bad = [
          ...(await ink(page, tag, '.ph-back', 'both')),
          ...(await ink(page, tag, '.lbp-tab', 'both')),
          ...(await ink(page, tag, '.lbp-rd', 'both')),
          ...(await ink(page, tag, '.lbp .rd-tabs > button', 'both')),
        ]
        await scroller(page).evaluate((e) => e.scrollTo({ top: 0 }))
        await page.waitForTimeout(400)
        await shot(page, `library-${tag}-1-quran`)
        // (the ink is measured with the Mac's font engine: Linux draws it 1.5–2 px off; here and wherever this file asks it)
        if (process.platform !== 'linux') expect(bad, `${tag}: centred by ink`).toEqual([])
      })

      test(`2 books tab ${tag}: by the switch; every book a spine, the ribbons, shelves slide, no title cut; sizes, ink`, async ({ page }) => {
        await open(page, d, lang, at, '/quran')
        await page.getByTestId('lbp-tab-books').click()
        await expect(page).toHaveURL(/\/books$/)
        await expect(page.locator('.lbp-tabs')).toHaveClass(/is-second/)
        await expect(page.getByTestId('lbp-tab-books')).toHaveAttribute('aria-current', 'page')
        await expect(page.getByTestId('library-shelves')).toBeVisible()
        await expect(page.locator('.lbp-bti')).toHaveText(S.title)
        await expect(page.locator('.lbp-lgd')).toContainText(P.legend)
        const ids = await page.getByTestId('library-spine').evaluateAll((els) => els.map((e) => e.getAttribute('data-book')))
        expect(ids).toEqual(ORDER)
        const ribbons = await page.locator('[data-testid="library-spine"]:has([data-testid="lbp-ribbon"])').evaluateAll((els) => els.map((e) => e.getAttribute('data-book')))
        expect(ribbons).toEqual(ORDER.filter((id) => READERS.includes(id)))
        await settle(page)
        // a shelf wider than the screen slides sideways: the widest one, to its far end
        const scrolls = page.getByTestId('library-shelf-scroll')
        const over = await scrolls.evaluateAll((els) => els.map((e) => e.scrollWidth - e.clientWidth))
        const wi = over.indexOf(Math.max(...over))
        expect(over[wi], 'a shelf wider than the screen').toBeGreaterThan(40)
        const wide = scrolls.nth(wi)
        await wide.scrollIntoViewIfNeeded()
        const left0 = await wide.evaluate((e) => e.scrollLeft)
        await wide.evaluate(
          (e, by) =>
            e.scrollBy({
              left: getComputedStyle(e).direction === 'rtl' ? -by : by,
            }),
          over[wi],
        )
        await page.waitForTimeout(300)
        expect(Math.abs((await wide.evaluate((e) => e.scrollLeft)) - left0)).toBeGreaterThan(over[wi] - 2)
        await wide.evaluate((e) => e.scrollTo({ left: 0, behavior: 'instant' }))
        // no title cut: each title within its panel, the spines' text 12.5 or more, the rest 13 or more
        const cut = await page.getByTestId('library-spine').evaluateAll((els) =>
          els
            .map((e) => {
              const box = e.querySelector('.lbp-spt')!.getBoundingClientRect()
              const s = e.querySelector('.lbp-spt > span') as HTMLElement
              const r = s.getBoundingClientRect()
              return r.height > box.height + 0.5 || r.width > box.width + 0.5 || s.scrollHeight > s.clientHeight + 1 ? e.getAttribute('data-book') : null
            })
            .filter(Boolean),
        )
        expect(cut).toEqual([])
        expect(await minFont(page, '.lbp-spt > span')).toBeGreaterThanOrEqual(12.5)
        expect(await minFont(page, '.lbp-tab, .lbp-bin, .lbp-lgd, .lbp-plate-in, .lbp-link')).toBeGreaterThanOrEqual(13)
        expect(await minBox(page, '[data-testid="library-spine"]', 'width')).toBeGreaterThanOrEqual(44)
        expect(await minBox(page, '[data-testid="library-spine"]', 'height')).toBeGreaterThanOrEqual(44)
        for (const sel of ['.lbp-tab', '.lbp-link', '.ph-back']) expect(await minBox(page, sel, 'height'), sel).toBeGreaterThanOrEqual(44)
        // 23:25's heights for the Arabic titles in Arabic: 166 to 196
        if (lang === 'ar') {
          const hs = await page.getByTestId('library-spine').evaluateAll((els) => els.map((e) => [e.getAttribute('data-book'), e.getBoundingClientRect().height] as const))
          for (const [id, hgt] of hs) if (!lib.books.find((b) => b.id === id)!.lang) expect(hgt, id!).toBeLessThanOrEqual(196.5)
        }
        expect(await contrast(page, '.lbp-bti', at === 'night' ? '#14244a' : '#f3e9d2')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.lbp-bin', at === 'night' ? '#14244a' : '#f3e9d2')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.lbp-lgd', at === 'night' ? '#14244a' : '#f3e9d2')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.lbp-plate-in', '#d9b257')).toBeGreaterThanOrEqual(4.5)
        const bad = [...(await ink(page, tag, '.lbp-tab', 'both')), ...(await ink(page, tag, '.lbp-plate-in', 'both')), ...(await ink(page, tag, '.lbp-link', 'y'))]
        // the ink measure brings each plate into view: the shelves back at their start for the shots
        await page.getByTestId('library-shelf-scroll').evaluateAll((els) => els.forEach((e) => e.scrollTo({ left: 0, behavior: 'instant' })))
        await scroller(page).evaluate((e) => e.scrollTo({ top: 0 }))
        await page.waitForTimeout(400)
        await shot(page, `library-${tag}-2-books`)
        await scroller(page).evaluate((e) => e.scrollTo({ top: 640 }))
        await page.waitForTimeout(500)
        await shot(page, `library-${tag}-3-books-scrolled`)
        if (process.platform !== 'linux') expect(bad, `${tag}: centred by ink`).toEqual([])
      })

      test(`3 spine ${tag}: it rises, its sheet opens with «اقرأ» only with a reader and «افتح المصدر» always; the bar steps away`, async ({ page }) => {
        await open(page, d, lang, at, '/books')
        await settle(page)
        const nav = page.locator('.v2-nav')
        await expect(nav).toBeVisible()
        const spine = page.locator('[data-testid="library-spine"][data-book="riyad"]')
        await spine.scrollIntoViewIfNeeded()
        const y0 = (await spine.boundingBox())!.y
        await spine.click()
        const sheet = page.getByTestId('library-sheet')
        await expect(sheet).toBeVisible()
        await expect(sheet).toHaveAttribute('data-book', 'riyad')
        await expect(spine).toHaveAttribute('aria-expanded', 'true')
        await page.waitForTimeout(400)
        const y1 = (await spine.boundingBox())!.y
        expect(y0 - y1, 'the spine rises 14 px').toBeGreaterThan(12)
        const riyad = lib.books.find((b) => b.id === 'riyad')!
        await expect(page.getByTestId('library-sheet-read')).toHaveAttribute('href', riyad.reader!)
        await expect(page.getByTestId('library-sheet-read')).toContainText(S.read)
        await expect(page.getByTestId('library-sheet-open')).toHaveAttribute('href', riyad.url)
        await expect(page.getByTestId('library-sheet-open')).toContainText(S.openSource)
        await expect(nav).toBeHidden()
        expect(await minFont(page, '.lbp-sh-k, .lbp-sh-by, .lbp-sh-pub, .lbp-cta, .lbp-cta2, .lbp-sh-eds summary')).toBeGreaterThanOrEqual(13)
        for (const sel of ['.lbp-cta', '.lbp-cta2', '.lbp-close']) expect(await minBox(page, sel, 'height'), sel).toBeGreaterThanOrEqual(44)
        expect(await contrast(page, '.lbp-cta', '#27498a')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.lbp-cta2', '#fffaf0')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.lbp-sh-pub', '#f6eedc')).toBeGreaterThanOrEqual(4.5)
        await page.waitForTimeout(500)
        const bad = [...(await ink(page, `${tag}-sheet`, '.lbp-cta', 'both')), ...(await ink(page, `${tag}-sheet`, '.lbp-cta2', 'both')), ...(await ink(page, `${tag}-sheet`, '.lbp-close', 'both'))]
        await shot(page, `library-${tag}-4-sheet`)
        if (process.platform !== 'linux') expect(bad, `${tag}: centred by ink`).toEqual([])
        // closed: gone, the spine back on its shelf, the bar back
        await page.getByTestId('library-sheet-close').click()
        await expect(sheet).toHaveCount(0)
        await expect(spine).toHaveAttribute('aria-expanded', 'false')
        await expect(nav).toBeVisible()
        // a book the app does not hold: no «اقرأ», «افتح المصدر» to its site
        const tabari = lib.books.find((b) => b.id === 'tabari')!
        await page.locator('[data-testid="library-spine"][data-book="tabari"]').click()
        await expect(sheet).toHaveAttribute('data-book', 'tabari')
        await expect(page.getByTestId('library-sheet-read')).toHaveCount(0)
        await expect(page.getByTestId('library-sheet-open')).toHaveAttribute('href', tabari.url)
        await page.keyboard.press('Escape')
        await expect(sheet).toHaveCount(0)
        await expect(nav).toBeVisible()
      })
    }

test('4 entry: /books/<id> opens at its sheet; «اقرأ» opens its reader', async ({ page }) => {
  await open(page, DEVICES[0], 'ar', 'day', '/books/hisn')
  await expect(page.getByTestId('library-sheet')).toHaveAttribute('data-book', 'hisn')
  await expect(page.locator('[data-testid="library-spine"][data-book="hisn"]')).toHaveAttribute('aria-expanded', 'true')
  await page.getByTestId('library-sheet-close').click()
  await page.locator('[data-testid="library-spine"][data-book="mushaf"]').click()
  await page.getByTestId('library-sheet-read').click()
  await expect(page).toHaveURL(/\/quran$/)
  await expect(page.getByTestId('lbp-tab-quran')).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.v2-nav')).toBeVisible()
})

test('5 less motion: the pill and the spines do not slide; the switch still moves the pill', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, DEVICES[1], 'en', 'day', '/books')
  for (const sel of ['.lbp-tabs-pill', '[data-testid="library-spine"]'])
    expect(
      await page
        .locator(sel)
        .first()
        .evaluate((e) => getComputedStyle(e).transitionDuration),
      sel,
    ).toMatch(/^0s/)
  await page.getByTestId('lbp-tab-quran').click()
  await expect(page.locator('.lbp-tabs')).not.toHaveClass(/is-second/)
})
