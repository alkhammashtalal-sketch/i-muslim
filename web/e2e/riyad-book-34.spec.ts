import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { RIYAD } from '../src/v2/riyad/strings-riyad'

// «رياض الصالحين» in the library (decision 420; web/src/v2/riyad): the entry on «المصادر والشكر», the index of its books
// and chapters, a chapter with its hadiths letter for letter from the book's files, the human translation under each
// (the English book's where the language has none, so marked), and «اصنع كروت» opening the builder with the hadith's
// set. Screenshots in ar, en, ur, id and tr for the coordinator's board (SHOTS=<dir>).
// Reads the book's files (data/processed/riyad-book, outside git: scripts/ingest/riyad-book-build.py and -langs.py).
//   npx vite --port 5231 & BASE_URL=http://localhost:5231 npx playwright test e2e/riyad-book-34.spec.ts --project=mobile
const DIR = path.resolve(import.meta.dirname, '../../data/processed/riyad-book')
const have = fs.existsSync(path.join(DIR, 'riyad-book-ar.json')) && fs.existsSync(path.join(DIR, 'riyad-book-en.json'))
test.skip(!have, 'needs data/processed/riyad-book (scripts/ingest/riyad-book-build.py and riyad-book-langs.py)')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.setTimeout(180_000)

type Book = { hadiths: Record<string, { n: number; text: string; grade?: string; attribution?: string; weak?: boolean }>; babs: { n: number; title: string; hadiths: number[] }[] }
const ar = have ? (JSON.parse(fs.readFileSync(path.join(DIR, 'riyad-book-ar.json'), 'utf8')) as Book) : { hadiths: {}, babs: [] }
const en = have ? (JSON.parse(fs.readFileSync(path.join(DIR, 'riyad-book-en.json'), 'utf8')) as { rows: Record<string, string> }) : { rows: {} }
const trBook = have && fs.existsSync(path.join(DIR, 'riyad-book-tr.json')) ? (JSON.parse(fs.readFileSync(path.join(DIR, 'riyad-book-tr.json'), 'utf8')) as { rows: Record<string, string> }) : { rows: {} }
/** The first hadith a language's book (or, with none of its own, the English book) has: the one the test opens. */
const firstOf = (rows: Record<string, string>) => Math.min(...Object.keys(rows).map(Number))
const norm = (t: string) => t.replace(/\s+/g, ' ').trim()
const SHOTS = process.env.SHOTS ?? ''

async function open(page: Page, lang: string, at: string) {
  // nothing leaves the machine, and no server route answers: the screen reads the app's own files only
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 404, json: { ok: false } }))
  await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
  await page.goto(`${at}?lang=${lang}&theme=light`)
  await expect(page.getByTestId('riyad')).toBeAttached({ timeout: 90_000 })
}
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

test('the library lists the book, and its entry opens it', async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 404, json: { ok: false } }))
  await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
  await page.goto('/sources?lang=ar&theme=light')
  const entry = page.getByTestId('riyad-entry')
  await expect(entry).toBeVisible({ timeout: 90_000 })
  await expect(entry).toContainText(RIYAD.ar.title)
  await entry.click()
  await expect(page).toHaveURL(/\/today\/riyad/)
  await expect(page.getByTestId('riyad-index')).toBeVisible({ timeout: 60_000 })
})

for (const lang of ['ar', 'en', 'ur', 'id', 'tr'] as const) {
  test(`${lang}: the index, chapter 1 with its hadiths as the book has them, and the translation under each`, async ({ page }) => {
    await open(page, lang, '/today/riyad')
    await expect(page.getByTestId('riyad-index')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('riyad-bab-1')).toContainText(ar.babs[0].title)
    await expect(page.getByTestId('riyad-bab-372')).toBeAttached()
    await shot(page, `${lang}-index`)
    await page.getByTestId('riyad-bab-1').click()
    await expect(page.getByTestId('riyad-chapter')).toHaveAttribute('data-bab', '1')
    await expect(page.locator('[data-riyad="1"] blockquote')).toHaveText(ar.hadiths['1'].text, { useInnerText: true })
    await shot(page, `${lang}-chapter-1`)
    if (lang === 'ar') {
      await expect(page.locator('[data-testid^="riyad-tr-"]')).toHaveCount(0)
      return
    }
    // a hadith the language's book has (Turkish), or the English book has (English, and Urdu and Indonesian, which have no book)
    const rows = lang === 'tr' ? trBook.rows : en.rows
    const n = firstOf(rows)
    const bab = ar.babs.find((b) => b.hadiths.includes(n))!
    await open(page, lang, `/today/riyad/${bab.n}/${n}`)
    const h = page.locator(`[data-riyad="${n}"]`)
    await expect(h.locator('blockquote')).toHaveText(ar.hadiths[String(n)].text, { useInnerText: true, timeout: 60_000 })
    const tr = h.getByTestId(`riyad-tr-${n}`)
    await expect(tr).toBeVisible()
    expect(norm(await tr.locator('.txt').innerText())).toBe(norm(rows[String(n)]))
    if (lang === 'ur' || lang === 'id') await expect(tr).toHaveAttribute('data-fallback', '')
    else await expect(tr).not.toHaveAttribute('data-fallback', '')
    await expect(tr.locator('.src a')).toHaveAttribute('href', /^https:\/\/islamhouse\.com\//)
    await h.scrollIntoViewIfNeeded()
    await shot(page, `${lang}-hadith-${n}`)
  })
}

test('a hadith opened by its path, and «اصنع كروت» makes its set with its chapter', async ({ page }) => {
  await open(page, 'en', '/today/riyad/1/7')
  const h = page.locator('[data-riyad="7"]')
  await expect(h).toHaveClass(/is-focus/, { timeout: 60_000 })
  await h.getByTestId('riyad-cards-7').click()
  await expect(page.getByTestId('cards-sheet')).toBeVisible({ timeout: 60_000 })
  const preview = page.getByTestId('cards-preview')
  await expect(preview).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
  // the hadith, then the cover and the closing card: three at least
  expect(Number(await preview.getAttribute('data-count'))).toBeGreaterThanOrEqual(3)
  await page.waitForTimeout(1500)
  await shot(page, 'en-cards-7')
})

test('the takhrij line is HadeethEnc’s grade and attribution, letter for letter; none where HadeethEnc has the hadith not', async ({ page }) => {
  const graded = Object.values(ar.hadiths).find((h) => h.grade && h.attribution && !h.weak)!
  const bare = Object.values(ar.hadiths).find((h) => !h.grade && !h.attribution)!
  const babOf = (n: number) => ar.babs.find((b) => b.hadiths.includes(n))!.n
  await open(page, 'ar', `/today/riyad/${babOf(graded.n)}/${graded.n}`)
  const line = page.getByTestId(`riyad-grade-${graded.n}`)
  await expect(line).toBeVisible({ timeout: 60_000 })
  await expect(line).toContainText(graded.grade!)
  await expect(line).toContainText(graded.attribution!)
  await expect(page.locator('.ry-text').first()).not.toContainText('أخرجه :')
  await line.scrollIntoViewIfNeeded()
  await shot(page, `ar-grade-${graded.n}`)
  await open(page, 'ar', `/today/riyad/${babOf(bare.n)}/${bare.n}`)
  await expect(page.locator(`[data-riyad="${bare.n}"]`)).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId(`riyad-grade-${bare.n}`)).toHaveCount(0)
})

test('a hadith HadeethEnc grades weak: its badge, and no cards (rule 10)', async ({ page }) => {
  const weak = Object.values(ar.hadiths).find((h) => h.weak)
  test.skip(!weak, 'no hadith of the book is matched to a weak HadeethEnc row')
  const bab = ar.babs.find((b) => b.hadiths.includes(weak!.n))!
  await open(page, 'ar', `/today/riyad/${bab.n}/${weak!.n}`)
  await expect(page.getByTestId(`riyad-grade-${weak!.n}`)).toHaveAttribute('data-weak', '', { timeout: 60_000 })
  await expect(page.getByTestId(`riyad-cards-${weak!.n}`)).toHaveCount(0)
})
