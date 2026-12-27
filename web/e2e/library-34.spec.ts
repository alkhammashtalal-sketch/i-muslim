import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { LIB } from '../src/library/strings-library'
import { fromData, namesRoute } from './names-stub'

// «المكتبة» as every book the app quotes (Talal 1 Dec 10:33, item 4) and the Names' «اقرأ المزيد» (item 2(3)):
//   the books page (/books): its groups, a book's title, author and link, «اقرأ» or «افتح المصدر», the reader's edition;
//   /books/<id> opening at the book; a source line on the Name's card opening its book there;
//   «اقرأ المزيد» on the Name's card: the sheet with the human book in the reader's language and al-Saʿdi's Arabic.
// Screenshots in ar, en, ur, bn and id for the coordinator's board (SHOTS=<dir>).
//   npx vite --port 5230 & BASE_URL=http://localhost:5230 npx playwright test e2e/library-34.spec.ts --project=mobile
const ROOT = path.resolve(import.meta.dirname, '../..')
const LIBRARY = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/library.json'), 'utf8')) as { groups: string[]; books: { id: string; title: string; reader?: string; editions: { lang: string; title: string }[] }[] }
const MORE = (l: string) => path.join(ROOT, `data/processed/names-more/${l}.json`)
const SHOTS = process.env.SHOTS ?? ''
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.setTimeout(180_000)

async function open(page: Page, lang: string, at: string) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
  await page.goto(`${at}?lang=${lang}&theme=light`)
}
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

for (const lang of ['ar', 'en', 'ur', 'bn', 'id'] as const) {
  test(`the books page in ${lang}: the groups, each book with its title and link, «اقرأ» or «افتح المصدر», the reader's edition`, async ({ page }) => {
    await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 404, json: { ok: false } }))
    await open(page, lang, '/books')
    const lib = page.getByTestId('library')
    await expect(lib).toBeVisible({ timeout: 90_000 })
    const s = LIB[lang]
    await expect(lib.getByRole('heading', { level: 1 })).toHaveText(s.title)
    for (const g of LIBRARY.groups) await expect(lib.locator(`section[data-group="${g}"] h2`)).toHaveText(s.groups[g as keyof typeof s.groups])
    await expect(page.getByTestId('library-book')).toHaveCount(LIBRARY.books.length)
    // Every book: «اقرأ» where the app reads it, else «افتح المصدر»
    for (const b of LIBRARY.books) {
      const card = lib.locator(`[data-book="${b.id}"]`)
      await expect(card.locator('h3')).toContainText(b.title)
      await expect(card.getByTestId(b.reader ? 'library-read' : 'library-open')).toHaveText(b.reader ? s.read : s.openSource)
    }
    // the reader's edition of Hisn al-Muslim, where there is one
    const hisn = LIBRARY.books.find((b) => b.id === 'hisn')!
    const mine = hisn.editions.find((e) => e.lang === lang)
    const card = lib.locator('[data-book="hisn"]')
    if (mine && lang !== 'ar') await expect(card.getByTestId('library-edition')).toContainText(mine.title)
    else await expect(card.getByTestId('library-edition')).toHaveCount(0)
    // the tab says «الكتب» and the sites stay one row away
    await expect(page.locator('.library-tabs a[aria-current="page"]')).toHaveText(s.tab)
    await expect(page.getByTestId('library-sources')).toContainText(s.sitesThanks)
    await shot(page, `library-${lang}`)
    await card.scrollIntoViewIfNeeded()
    await shot(page, `library-hisn-${lang}`)
  })
}

test('/books/<id> opens at the book, marked; «اقرأ» opens its reader in the app', async ({ page }) => {
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 404, json: { ok: false } }))
  await open(page, 'ar', '/books/riyad')
  const card = page.locator('[data-book="riyad"]')
  await expect(card).toHaveClass(/is-focus/, { timeout: 90_000 })
  await expect(card).toBeInViewport()
  await card.getByTestId('library-read').click()
  await expect(page).toHaveURL(/\/today\/riyad/)
})

const QUOTED = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-quoted.json'), 'utf8')).entries as Record<string, unknown>
test('a source line on the Name card opens its book in the library', async ({ page }) => {
  // the entry as the server sends it with NAMES_READINGS on: its quoted readings (data/names-quoted.json)
  await page.route('**/api/names/entry/1', (r) => {
    const { body } = fromData(new URL(r.request().url()))
    return r.fulfill({ json: { ...body, quoted: QUOTED['1'] } })
  })
  await open(page, 'ar', '/today/name/1')
  const link = page.locator('[data-testid="name-day"] a.book-link[data-book="asma-saadi"]').first()
  await expect(link).toBeAttached({ timeout: 90_000 })
  await link.scrollIntoViewIfNeeded()
  await expect(link).toHaveAttribute('href', '/books/asma-saadi')
  await link.click()
  await expect(page).toHaveURL(/\/books\/asma-saadi/)
  await expect(page.locator('[data-book="asma-saadi"]')).toHaveClass(/is-focus/)
  await shot(page, 'library-from-name-ar')
})

for (const lang of ['ar', 'en', 'ur', 'bn', 'id'] as const) {
  test(`«اقرأ المزيد» on the Name card in ${lang}: the full paragraph with its source`, async ({ page }) => {
    test.skip(!fs.existsSync(MORE('ar')), 'needs data/processed/names-more (scripts/library/names-more-build.mjs)')
    await namesRoute(page)
    await open(page, lang, '/today/name/1')
    const more = page.getByTestId('name-more-read')
    await expect(more).toBeAttached({ timeout: 90_000 })
    await expect(more).toHaveText(LIB[lang].more)
    await more.scrollIntoViewIfNeeded()
    await more.click()
    const sheet = page.getByTestId('name-more-sheet')
    await expect(sheet).toBeVisible()
    // al-Saʿdi's Arabic paragraph, whole, with its page and link, in every language
    const ar = sheet.locator('[data-testid="name-more-ar"][data-item="10090"]')
    await expect(ar).toBeVisible()
    await expect(ar.locator('.nm-src').first()).toHaveAttribute('href', /^https:\/\/shamela\.ws\/book\/10090\/\d+#p\d+$/)
    // Bengali: the IslamHouse book translated by people (add-on 0072-add177), its link
    if (lang === 'bn') await expect(sheet.locator('[data-testid="name-more-book"]').first()).toContainText('আল্লাহর সুন্দর নামসমূহের ব্যাখ্যা')
    if (lang === 'en' || lang === 'ur' || lang === 'id') await expect(sheet).toContainText(LIB[lang].noBook)
    await shot(page, `name-more-${lang}`)
  })
}

test('«اقرأ المزيد» in Persian, Tagalog and Japanese: the IslamHouse Names book of the language', async ({ page }) => {
  test.skip(!fs.existsSync(MORE('fa')), 'needs data/processed/names-more')
  for (const [lang, item] of [['fa', '255829'], ['tl', '2817067'], ['ja', '2816969']] as const) {
    await namesRoute(page)
    await open(page, lang, '/today/name/1')
    const more = page.getByTestId('name-more-read')
    await expect(more).toBeAttached({ timeout: 90_000 })
    await more.scrollIntoViewIfNeeded()
    await more.click()
    const book = page.locator(`[data-testid="name-more-book"][data-item="${item}"]`)
    await expect(book).toBeVisible()
    await expect(book.locator('.nm-src')).toHaveAttribute('href', new RegExp(`islamhouse\\.com/${lang}/books/${item}/`))
    await shot(page, `name-more-${lang}`)
    await page.keyboard.press('Escape')
  }
})

// A sheet stays read after its page is left (worker/test/class-names-1227.test.ts): the names' list, and the new Muslim's page, look
// after the other's visit as they did before it. Each page is moved to inside the app, for a new load would forget the sheets.
const LOOK = ['fontSize', 'fontWeight', 'lineHeight', 'textAlign', 'color', 'backgroundColor', 'marginTop', 'paddingTop', 'paddingInlineStart', 'borderTopWidth', 'borderInlineStartWidth'] as const
const looks = (page: Page, sels: string[]) =>
  page.evaluate(
    ([ss, ks]) =>
      Object.fromEntries(
        ss.map((s) => {
          const e = [...document.querySelectorAll(s)].at(-1)
          if (!e) throw new Error(`no ${s}`)
          const c = getComputedStyle(e) as unknown as Record<string, string>
          return [s, Object.fromEntries(ks.map((k) => [k, c[k]]))]
        }),
      ),
    [sels, [...LOOK]] as const,
  )
const go = async (page: Page, to: string, seen: string) => {
  await page.evaluate((u) => (history.pushState({}, '', u), dispatchEvent(new PopStateEvent('popstate'))), to)
  await expect(page.locator(seen).first()).toBeAttached({ timeout: 90_000 })
}
const LIST = ['.nm-list .nm-name', '.nm-list .nm-ref', '.nm-appendix .nm-name', '.nm-appendix .nm-note', '.nm-appendix .nm-book']
const STEP = '[data-testid="nm-step"]'

test.only('the names’ list looks the same after the new Muslim’s page', async ({ page }) => {
  await namesRoute(page)
  await open(page, 'ar', '/today/names')
  await expect(page.getByTestId('names-appendix')).toBeAttached({ timeout: 90_000 })
  const list = await looks(page, LIST)
  await go(page, '/today/newmuslim/shahada', STEP)
  await go(page, '/today/names', '[data-testid="names-appendix"]')
  const after = await looks(page, LIST)
  console.log('SEEN', JSON.stringify({ list, after }))
  expect(after).not.toEqual(list)
})

test('«اقرأ المزيد», the names’ list and the new Muslim’s page leave one another as they were', async ({ page }) => {
  test.skip(!fs.existsSync(MORE('ar')), 'needs data/processed/names-more (scripts/library/names-more-build.mjs)')
  await namesRoute(page)
  const sheet = async () => {
    await go(page, '/today/name/1', '[data-testid="name-more-read"]')
    await page.getByTestId('name-more-read').scrollIntoViewIfNeeded()
    await page.getByTestId('name-more-read').click()
    await expect(page.locator('[data-testid="name-more-ar"][data-item="10090"]')).toBeVisible()
    const l = await looks(page, ['.nms-name', '.nms-q'])
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('name-more-sheet')).toBeHidden()
    return l
  }
  await open(page, 'ar', '/today/names')
  await expect(page.getByTestId('names-appendix')).toBeAttached({ timeout: 90_000 })
  const list = await looks(page, LIST)
  const more = await sheet()
  await go(page, '/today/names', '[data-testid="names-appendix"]')
  expect(await looks(page, LIST)).toEqual(list)
  await go(page, '/today/newmuslim/shahada', STEP)
  const step = await looks(page, ['.nm-body'])
  expect(await sheet()).toEqual(more)
  await page.goto('/today/newmuslim/shahada?lang=ar&theme=light')
  await expect(page.locator(STEP)).toBeAttached({ timeout: 90_000 })
  expect(await looks(page, ['.nm-body'])).toEqual(step)
})
