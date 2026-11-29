import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { QUDSI } from '../src/v2/home/qudsi/strings-qudsi'

// The qudsi page's line (build 34, Talal 29 Nov: «أضف سطر سبب فراغ صفحة القدسي في 34»): /today/qudsi/<n> where the
// reader's language has no HadeethEnc translation and no reviewed «معناه» of hadith n says so in one calm line instead
// of a blank page; the rule is unchanged (no Arabic hadith without its meaning, CLAUDE.md §1; no machine translation).
//   - en, hadith 1 (HadeethEnc 65120: no English row, no «معناه»): the line, and no hadith;
//   - en, hadith 4 (HadeethEnc has its English): the hadith with its translation, and no line;
//   - ar, hadiths 1 and 4: the hadith as before, and no line.
// Reads the app's own files (web/public/qudsi, scripts/ingest/qudsi-bundle.mjs from data/processed, outside git).
//   npx vite --port 5231 & BASE_URL=http://localhost:5231 npx playwright test e2e/qudsi-line-34.spec.ts --project=mobile
const PUB = path.resolve(import.meta.dirname, '../public/qudsi')
const have = fs.existsSync(path.join(PUB, 'ar.json')) && fs.existsSync(path.join(PUB, 'en.json'))
test.skip(!have, 'needs web/public/qudsi (node scripts/ingest/qudsi-bundle.mjs, from data/processed)')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
// a dev server compiles the app's modules on a fresh page: room for that
test.setTimeout(120_000)

type Item = { n: number; text: string }
const ar = have ? (JSON.parse(fs.readFileSync(path.join(PUB, 'ar.json'), 'utf8')) as { items: Item[] }) : { items: [] }
const en = have ? (JSON.parse(fs.readFileSync(path.join(PUB, 'en.json'), 'utf8')) as { tr: Record<string, { text: string }> }) : { tr: {} }
const norm = (t: string) => t.replace(/\s+/g, ' ').trim()

async function open(page: Page, lang: 'ar' | 'en', n: number) {
  // nothing leaves the machine, and no server route answers: the page reads the app's own files only
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  // the server's routes only (a dev server's own modules live under /src/api/ too)
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 404, json: { ok: false } }))
  await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
  await page.goto(`/today/qudsi/${n}?lang=${lang}&theme=light`)
  await expect(page.getByTestId('qudsi-page')).toBeAttached({ timeout: 60_000 })
}

test('the data: English has hadith 4 and not hadith 1 (the case this line is for)', () => {
  expect(en.tr['1']).toBeUndefined()
  expect(en.tr['4']?.text?.trim()).toBeTruthy()
})

test('en, hadith 1: the line says why, and no Arabic hadith alone', async ({ page }) => {
  await open(page, 'en', 1)
  const line = page.getByTestId('qudsi-none')
  await expect(line).toBeVisible({ timeout: 30_000 })
  await expect(line).toHaveText(QUDSI.en.none)
  await expect(page.getByTestId('qudsi-day')).toHaveCount(0)
  await expect(page.getByTestId('qudsi-text')).toHaveCount(0)
  expect(await page.getByTestId('qudsi-page').innerText()).not.toMatch(/[؀-ۿ]/)
})

test('en, hadith 4: the hadith with its translation, and no line', async ({ page }) => {
  await open(page, 'en', 4)
  await expect(page.getByTestId('qudsi-day')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('qudsi-tr')).toBeVisible()
  await expect(page.locator('[data-testid="qudsi-page"] [data-n="4"]')).toHaveCount(1)
  await expect(page.getByTestId('qudsi-none')).toHaveCount(0)
})

for (const n of [1, 4])
  test(`ar, hadith ${n}: unchanged, the hadith whole and no line`, async ({ page }) => {
    await open(page, 'ar', n)
    await expect(page.getByTestId('qudsi-day')).toBeVisible({ timeout: 30_000 })
    const item = ar.items.find((x) => x.n === n)!
    expect(norm(await page.getByTestId('qudsi-text').first().innerText())).toBe(norm(item.text))
    await expect(page.getByTestId('qudsi-none')).toHaveCount(0)
  })
