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

type Book = { hadiths: Record<string, { n: number; text: string; takhrij?: string }>; babs: { n: number; title: string; hadiths: number[] }[] }
const ar = have ? (JSON.parse(fs.readFileSync(path.join(DIR, 'riyad-book-ar.json'), 'utf8')) as Book) : { hadiths: {}, babs: [] }
const en = have ? (JSON.parse(fs.readFileSync(path.join(DIR, 'riyad-book-en.json'), 'utf8')) as { rows: Record<string, string> }) : { rows: {} }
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
    const first = page.locator('[data-riyad="1"]')
    await expect(first.locator('blockquote')).toHaveText(ar.hadiths['1'].text, { useInnerText: true })
    if (lang === 'ar') await expect(first.getByTestId('riyad-tr-1')).toHaveCount(0)
    else {
      const tr = first.getByTestId('riyad-tr-1')
      await expect(tr).toBeVisible()
      // the English book's own text for English, and for a language with no book of its own (so marked)
      if (lang === 'en' || lang === 'ur' || lang === 'id') expect(norm(await tr.locator('.txt').innerText())).toBe(norm(en.rows['1']))
      if (lang === 'ur' || lang === 'id') await expect(tr).toHaveAttribute('data-fallback', '')
      if (lang === 'en' || lang === 'tr') await expect(tr).not.toHaveAttribute('data-fallback', '')
      await expect(tr.locator('.src a')).toHaveAttribute('href', /^https:\/\/islamhouse\.com\//)
    }
    await shot(page, `${lang}-chapter-1`)
  })
}

test('a hadith opened by its path, and «اصنع كروت» makes its set with its chapter', async ({ page }) => {
  await open(page, 'en', '/today/riyad/1/7')
  const h = page.locator('[data-riyad="7"]')
  await expect(h).toHaveClass(/is-focus/, { timeout: 60_000 })
  await h.getByTestId('riyad-cards-7').click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible({ timeout: 60_000 })
  await shot(page, 'en-cards-7')
})

test('a hadith the takhrij calls weak: its badge, and no cards (rule 10)', async ({ page }) => {
  const weak = Object.values(ar.hadiths).find((h) => (h as { weak?: boolean }).weak)!
  const bab = ar.babs.find((b) => b.hadiths.includes(weak.n))!
  await open(page, 'ar', `/today/riyad/${bab.n}/${weak.n}`)
  await expect(page.getByTestId(`riyad-weak-${weak.n}`)).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId(`riyad-cards-${weak.n}`)).toHaveCount(0)
  await shot(page, `ar-weak-${weak.n}`)
})
