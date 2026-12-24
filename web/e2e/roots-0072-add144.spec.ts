import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { encodePlaces, placeOf } from '../src/quran/mushaf/roots'

// Search by root (add-on 0072-add144 §2): an extra choice in «البحث في القرآن»; search by word stays as it was. Runs on
// the vite dev server (the sura names from next), with the Complex's Hafs text built (scripts/ingest/qurancomplex-uthmani.mjs):
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5231 --strictPort
//   BASE_URL=http://localhost:5231 npx playwright test e2e/roots-0072-add144.spec.ts
// The roots file is answered by the test: a small made-up one, or, with ROOTS_FILE=<a roots.json built by
// scripts/ingest/roots-build.mjs>, that file (the screenshots; SHOTS=<dir>). Since add-on 0072-add147 §2 the data comes
// from QUL alone while the corpus's file is not here: the line under the results names QUL and the ayat left without a
// root; with the corpus (FIXTURE) it names the corpus, as add144 §2 built it.
const PUB = path.resolve(import.meta.dirname, '../public')
test.skip(!fs.existsSync(path.join(PUB, 'uthmani/hafs.json')), 'needs the Uthmanic layer (node scripts/ingest/qurancomplex-uthmani.mjs)')
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS
const TEXT = (JSON.parse(fs.readFileSync(path.join(PUB, 'uthmani/index.json'), 'utf8')) as { mushafs: { key: string; v: string }[] }).mushafs.find((m) => m.key === 'hafs')!.v

// al-Fatiha 1 is the ayah 0 of the order, al-Fatiha 3 the ayah 2, al-Baqara 2 the ayah 8.
const FIXTURE = {
  v: 1,
  text: TEXT,
  sources: ['qac-0.4', 'qul'],
  roots: { رحم: encodePlaces([placeOf(0, 3), placeOf(0, 4), placeOf(2, 1), placeOf(2, 2)]), كتب: encodePlaces([placeOf(8, 2)]) },
  two: { '1:3:1': ['ر ح م', null] },
}
// As roots-build.mjs writes it today (add147 §2): QUL alone, the two ayat whose words QUL splits differently.
const QUL_FIXTURE = { ...FIXTURE, sources: ['qul'], two: undefined, gaps: ['15:7:1', '37:130:3', '37:130:4'] }
const ROOTS_BUILT = path.join(PUB, 'roots/roots.json')
async function routeRoots(page: Page, body: 'missing' | object = process.env.ROOTS_FILE ? JSON.parse(fs.readFileSync(process.env.ROOTS_FILE, 'utf8')) : FIXTURE) {
  await page.route(/\/roots\/roots\.json$/, (r) =>
    body === 'missing' ? r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>app</title>' }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }),
  )
}
const shot = (page: Page, name: string) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()!.width}.png`, fullPage: false }) : Promise.resolve())

test('search by word is as it was', async ({ page }) => {
  await routeRoots(page)
  await page.goto('/quran/search?lang=ar')
  await page.getByTestId('quran-search').fill('الكتاب')
  await expect(page.getByTestId('search-count')).toContainText('المواضع')
  await expect(page.locator('.ms-result mark').first()).toBeVisible()
  await expect(page.getByTestId('root-source')).toHaveCount(0)
})

test('«الجذر»: the ayat with words of that root, in the Complex\'s text, the words marked; a result opens its page', async ({ page }) => {
  await routeRoots(page)
  await page.goto('/quran/search?lang=ar')
  await page.getByRole('radio', { name: 'الجذر' }).click()
  const field = page.getByTestId('quran-search')
  await expect(field).toHaveAttribute('placeholder', 'اكتب جذرًا، مثل: ر ح م')
  await field.fill('ر ح م')
  await expect(page.getByTestId('search-count')).toContainText(/الجذر \u2068ر ح م\u2069: /)
  const first = page.locator('.ms-result').first()
  await expect(first).toContainText('سورة')
  await expect(first.locator('mark').first()).toBeVisible()
  // The ayah is the Complex's words as they are: the marked word is one of them.
  const words = await page.evaluate(async () => (await (await fetch('/uthmani/hafs.json')).json()).suras[0].ayat[0].words as string[])
  await expect(first.locator('mark').first()).toHaveText(words[2])
  if (!process.env.ROOTS_FILE) {
    const link = page.getByTestId('root-source').getByRole('link', { name: 'موقع المدوّنة' })
    await expect(link).toHaveAttribute('href', 'https://corpus.quran.com')
    await expect(page.getByTestId('root-two')).toContainText('يختلف المصدران في جذر')
  }
  await shot(page, 'root-rhm-ar')
  await first.click()
  // Page 1 opens (in the reader, or in the ayah view where no print is downloaded).
  await expect(page).toHaveURL(/\/quran\/(page\/1|1\/1)(\?|$)/)
})

test('«الجذر»: a word typed whole offers its root; a chip searches it', async ({ page }) => {
  await routeRoots(page)
  await page.goto('/quran/search?lang=ar')
  await page.getByRole('radio', { name: 'الجذر' }).click()
  await page.getByTestId('quran-search').fill('الرحيم')
  const chip = page.getByTestId('root-suggest').getByRole('button', { name: 'ابحث بالجذر ر ح م' })
  await expect(chip).toBeVisible()
  await shot(page, 'root-suggest-ar')
  await chip.click()
  await expect(page.getByTestId('quran-search')).toHaveValue('ر ح م')
  await expect(page.getByTestId('search-count')).toContainText(/الجذر \u2068ر ح م\u2069: /)
})

test('«الجذر» in English: the strings of its language, the ayah in Arabic', async ({ page }) => {
  await routeRoots(page)
  await page.goto('/quran/search?lang=en')
  await page.getByRole('radio', { name: 'Root' }).click()
  await page.getByTestId('quran-search').fill('كتب')
  await expect(page.getByTestId('search-count')).toContainText(/Root \u2068ك ت ب\u2069: /)
  await expect(page.locator('.ms-result .ms-ayah').first()).toHaveAttribute('lang', 'ar')
  await shot(page, 'root-ktb-en')
})

test('«الجذر» without its data: it says it waits for it, as before', async ({ page }) => {
  await routeRoots(page, 'missing')
  await page.goto('/quran/search?lang=ar')
  await page.getByRole('radio', { name: 'الجذر' }).click()
  await expect(page.getByRole('status')).toContainText('بيانات الجذور')
  await expect(page.getByTestId('quran-search')).toHaveAttribute('placeholder', 'اكتب كلمة من القرآن')
})

test('«الجذر» from QUL alone (add147 §2): QUL named and linked, the corpus not, and the two ayat left without a root', async ({ page }) => {
  await routeRoots(page, process.env.ROOTS_FILE ? undefined : QUL_FIXTURE)
  await page.goto('/quran/search?lang=ar')
  await page.getByRole('radio', { name: 'الجذر' }).click()
  await page.getByTestId('quran-search').fill('ر ح م')
  await expect(page.getByTestId('search-count')).toContainText(/الجذر \u2068ر ح م\u2069: /)
  const source = page.getByTestId('root-source')
  await expect(source).toContainText('الجذور من «المكتبة القرآنية الشاملة»، والنص من ملف مجمع الملك فهد، رواية حفص.')
  await expect(source.getByRole('link', { name: 'موقع المكتبة' })).toHaveAttribute('href', 'https://qul.tarteel.ai/resources/morphology/76')
  await expect(source).not.toContainText('المدوّنة')
  await expect(page.getByTestId('root-two')).toHaveCount(0)
  const gaps = page.getByTestId('root-gaps')
  await expect(gaps).toContainText('ويختلف تقسيم بعض الكلمات بين المصدر ونص المجمع، فبقيت بلا جذر هنا في:')
  await expect(gaps).toContainText('الحجر ٧')
  await expect(gaps).toContainText('الصافات ١٣٠')
  // No Latin letter in the Arabic lines under the results (CLAUDE.md §8).
  for (const t of [await source.innerText(), await gaps.innerText()]) expect(/[A-Za-z]/.test(t)).toBe(false)
  await gaps.scrollIntoViewIfNeeded()
  await shot(page, 'root-qul-notice-ar')
})

test('«الجذر» from QUL alone in English: QUL named, the ayat isolated in the sentence', async ({ page }) => {
  await routeRoots(page, process.env.ROOTS_FILE ? undefined : QUL_FIXTURE)
  await page.goto('/quran/search?lang=en')
  await page.getByRole('radio', { name: 'Root' }).click()
  await page.getByTestId('quran-search').fill('رحم')
  await expect(page.getByTestId('root-source')).toContainText('Roots from QUL (Quranic Universal Library).')
  await expect(page.getByTestId('root-source').getByRole('link', { name: 'QUL’s site' })).toHaveAttribute('href', 'https://qul.tarteel.ai/resources/morphology/76')
  await expect(page.getByTestId('root-gaps')).toContainText('so they have no root here, in:')
})

test('«المصادر والشكر» names QUL\'s roots in a build that carries them, not the corpus', async ({ page }) => {
  test.skip(!fs.existsSync(ROOTS_BUILT), 'needs web/public/roots/roots.json (node scripts/ingest/roots-build.mjs)')
  const built = JSON.parse(fs.readFileSync(ROOTS_BUILT, 'utf8')) as { sources: string[] }
  await page.route('**/api/sources/status*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ checked_at: null, pending: [], meaning: null, mukhtasar: null }) }))
  await page.goto('/sources?lang=ar')
  const row = page.locator('[data-source="qul-roots"]')
  await expect(row).toHaveCount(built.sources.includes('qul') ? 1 : 0)
  await expect(page.locator('[data-source="qac"]')).toHaveCount(built.sources.includes('qac-0.4') ? 1 : 0)
  if (!built.sources.includes('qul')) return
  await expect(row).toContainText('جذور الكلمات: المكتبة القرآنية الشاملة')
  await expect(row).toContainText('الحجر ٧، والصافات ١٣٠')
  await row.scrollIntoViewIfNeeded()
  await shot(page, 'sources-qul-roots-ar')
  await row.click()
  await expect(page.getByRole('dialog')).toContainText('لا معلومات حقوق لديهم عنه')
  await shot(page, 'sources-qul-roots-sheet-ar')
})
