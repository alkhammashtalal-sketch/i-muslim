// A screen whose file cannot be had never leaves an empty page (web/src/components/PageStands.tsx; the independent review of
// occ-store-1225, 25 December, finding 1). The web app as it is built, on a first visit: the service worker holds nothing yet.
//   cd web && npm run build && npx vite preview --port <p> & BASE_URL=http://localhost:<p> [SHOTS=<dir>] npx playwright test e2e/page-stands-1225.spec.ts --project=mobile --workers=1
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, webkit, type Page } from '@playwright/test'
import { WELCOMED } from '../playwright.config'
import { TOOLS } from '../src/v2/daily/strings-tools'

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
  const before = page.getByRole('heading', { level: 1, name: TOOLS.ar.tasbihTitle })
  await expect(before).toBeVisible({ timeout: 30_000 })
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
  await expect(before).toBeVisible()
})

// The qudsi hadith a notification names is read from the site's own files (v2/home/qudsi/bundle.ts); on the phone they are the
// app's. The book's first hadith stands for them, of the repository's samples.
for (const lang of ['ar', 'en'] as const)
  test(`the qudsi hadith whose text did not arrive: the page says so, and reads it again when asked (${lang})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'one project: the size is set here')
    const row = (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../data/samples/qudsi-1.3.sample.json'), 'utf8')) as { rows: { n: number; text: string; grade: string }[] }).rows[0]
    let gone = true
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.abort())
    // (the Arabic's file, and a language's own: its numbers and its translations, here none)
    const files: Record<string, object> = {
      ar: { v: 1, m: 164, epoch: '2026-11-20', source: { name: '', url: '', note: '' }, items: [{ n: row.n, text: row.text, grade: row.grade, takhrij: '', narrator: null, more: [] }], he: {} },
      en: { v: 1, lang: 'en', numbers: [], tr: {} },
    }
    await page.route((u) => u.pathname.startsWith('/qudsi/'), (r) => (gone ? r.abort('internetdisconnected') : r.fulfill({ json: files[/(\w+)\.json$/.exec(new URL(r.request().url()).pathname)![1]] })))
    await page.goto(`/today/qudsi/1?lang=${lang}`)
    const said = page.getByTestId('qudsi-page').getByRole('alert')
    await expect(said).toContainText(TOOLS[lang].failed, { timeout: 30_000 })
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `qudsi-lost-${lang}.png`) })
    gone = false
    await said.getByRole('button', { name: TOOLS[lang].retry }).click()
    // in Arabic the hadith whole; in English this one has no translation in that file: the page's own line, never the Arabic alone
    if (lang === 'ar') await expect(page.getByTestId('qudsi-text').first()).toContainText(row.text.slice(0, 24), { timeout: 30_000 })
    else await expect(page.getByTestId('qudsi-none')).toBeVisible({ timeout: 30_000 })
    await expect(said).toHaveCount(0)
  })

test('and in WebKit, the iPhone’s engine', async ({}, info) => {
  test.skip(info.project.name !== 'mobile', 'one project')
  test.skip(process.platform === 'linux', 'Playwright’s WebKit is the Mac’s here')
  test.skip(!fs.existsSync(webkit.executablePath()), 'Playwright’s WebKit is not installed here (npx playwright install webkit)')
  // (not the config's Chrome: with its channel WebKit refused to open, and until 27 December 2026 the refusal was taken for «not installed» and this was skipped)
  const b = await webkit.launch({ channel: undefined })
  const c = await b.newContext({ baseURL: info.project.use.baseURL, storageState: WELCOMED, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', viewport: { width: 390, height: 844 } })
  await walk(await c.newPage(), 'ar', 'page-stands-webkit-ar')
  await b.close()
})
