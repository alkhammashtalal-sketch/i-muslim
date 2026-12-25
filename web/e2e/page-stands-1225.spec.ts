// A screen whose file cannot be had never leaves an empty page (web/src/components/PageStands.tsx; the independent review of
// occ-store-1225, 25 December, finding 1). The web app as it is built, on a first visit: the service worker holds nothing yet.
//   cd web && npm run build && npx vite preview --port <p> & BASE_URL=http://localhost:<p> [SHOTS=<dir>] npx playwright test e2e/page-stands-1225.spec.ts --project=mobile --workers=1
import path from 'node:path'
import { expect, test, webkit, type Page } from '@playwright/test'
import { WELCOMED } from '../playwright.config'

const SHOTS = process.env.SHOTS
const WORDS = {
  ar: { lost: 'تعذّر الاتصال. تحقّق من الشبكة وحاول مرة أخرى.', again: 'أعد المحاولة' },
  en: { lost: 'Could not connect. Check your network and try again.', again: 'Try again' },
} as const

test.use({ storageState: WELCOMED, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', viewport: { width: 390, height: 844 } })

async function walk(page: Page, lang: keyof typeof WORDS, name: string) {
  let gone = true
  let asked = 0
  // the line drops while the library's file is on its way: what is refused is that file alone
  await page.route(/\/assets\/Books-[^/]+\.js$/, (r) => (asked++, gone ? r.abort('connectionreset') : r.continue()))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.goto(`/books?lang=${lang}`)
  const card = page.getByTestId('page-stands')
  await expect(card.getByRole('alert')).toContainText(WORDS[lang].lost, { timeout: 30_000 })
  expect(asked).toBeGreaterThan(0)
  // the card alone in the middle of the page, no wider than it, its button a finger wide
  const at = await card.evaluate((el) => {
    const c = el.querySelector('.card')!.getBoundingClientRect()
    const b = el.querySelector('button')!.getBoundingClientRect()
    return { left: c.left, right: innerWidth - c.right, mid: (c.top + c.bottom) / 2 - innerHeight / 2, button: Math.min(b.width, b.height), wide: document.documentElement.scrollWidth - innerWidth }
  })
  expect(at.left).toBeGreaterThanOrEqual(8)
  expect(Math.abs(at.left - at.right)).toBeLessThanOrEqual(1)
  expect(Math.abs(at.mid)).toBeLessThanOrEqual(2)
  expect(at.button).toBeGreaterThanOrEqual(43.5)
  expect(at.wide).toBeLessThanOrEqual(0)
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
  // the line back, and the button: the same page, whole
  gone = false
  await card.getByRole('button', { name: WORDS[lang].again }).click()
  await expect(page).toHaveURL(/\/books/)
  await expect(page.getByTestId('page-stands')).toHaveCount(0)
  await expect(page.locator('main')).toContainText(/\S/, { timeout: 30_000 })
}

for (const lang of ['ar', 'en'] as const)
  test(`the library's file lost on the way: the card, and its button opens the library (${lang})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'one project: the size is set here')
    await walk(page, lang, `page-stands-${lang}`)
  })

test('a file that a release took away is a fault of ours, and Back from the card is the page before it', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'one project: the size is set here')
  // the server's answer for a file it no longer has: the app's own page (worker/wrangler.jsonc, single-page-application)
  await page.route(/\/assets\/Books-[^/]+\.js$/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>muslim</title>' }))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.goto('/today/tasbih?lang=ar')
  const before = page.locator('main h1, main h2').first()
  await expect(before).toContainText(/\S/, { timeout: 30_000 })
  const words = await before.innerText()
  // the app's own way to the library, in the same document
  await page.evaluate(() => {
    history.pushState(null, '', '/books')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  const card = page.getByTestId('page-stands')
  await expect(card.getByRole('alert')).toContainText('حدث خطأ من جهتنا', { timeout: 30_000 })
  await page.goBack()
  await expect(card).toHaveCount(0)
  await expect(page).toHaveURL(/\/today\/tasbih/)
  await expect(before).toHaveText(words)
})

test('and in WebKit, the iPhone’s engine', async ({}, info) => {
  test.skip(info.project.name !== 'mobile', 'one project')
  test.skip(process.platform === 'linux', 'Playwright’s WebKit is the Mac’s here')
  const b = await webkit.launch().catch(() => null)
  test.skip(!b, 'Playwright’s WebKit is not installed here (npx playwright install webkit)')
  const c = await b!.newContext({ baseURL: info.project.use.baseURL, storageState: WELCOMED, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', viewport: { width: 390, height: 844 } })
  await walk(await c.newPage(), 'ar', 'page-stands-webkit-ar')
  await b!.close()
})
