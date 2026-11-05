import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { encodePlaces, placeOf } from '../src/quran/mushaf/roots'

// Search by root (add-on 0072-add144 §2): an extra choice in «البحث في القرآن»; search by word stays as it was. Runs on
// the vite dev server (the sura names from next), with the Complex's Hafs text built (scripts/ingest/qurancomplex-uthmani.mjs):
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5231 --strictPort
//   BASE_URL=http://localhost:5231 npx playwright test e2e/roots-0072-add144.spec.ts
// The roots file is answered by the test: a small made-up one, or, with ROOTS_FILE=<a roots.json built by
// scripts/ingest/roots-build.mjs>, that file (the screenshots; SHOTS=<dir>).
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
  await expect(page.getByTestId('search-count')).toContainText('موضعًا')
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
  const link = page.getByTestId('root-source').getByRole('link', { name: 'موقع المدوّنة' })
  await expect(link).toHaveAttribute('href', 'https://corpus.quran.com')
  if (!process.env.ROOTS_FILE) await expect(page.getByTestId('root-two')).toContainText('يختلف المصدران في جذر')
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
