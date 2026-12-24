import { expect, test, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { noTip } from './helpers/no-tip'
import { openSettings, pinLook } from './helpers/look'
import { qudsiRoute } from './helpers/worker-data'
// The answer's first-time tip (V2 c20) is not what these tests are about.
test.beforeEach(({ page }) => noTip(page))
// «الحديث القدسي لليوم» on the home page asks a route the gate's older server does not have; its 404 is a console error.
test.beforeEach(({ page }) => qudsiRoute(page))

// Each question counts toward the live daily limit (40 per device), so only the mobile project asks new ones.
const SHOTS = path.resolve(import.meta.dirname, '../../docs/screenshots')
const shot = (page: Page, name: string) =>
  page.screenshot({ path: path.join(SHOTS, `live-${test.info().project.name}-${name}.png`) })

let problems: string[] = []
let offline = false
// Expected only while the browser is offline: failed requests and the service-worker update check.
const OFFLINE_NOISE = /ERR_INTERNET_DISCONNECTED|ServiceWorker|fetching the script/
test.beforeEach(async ({ page }) => {
  problems = []
  offline = false
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    // with its address: «Failed to load resource» alone does not say which
    if (m.type() === 'error') problems.push(`console: ${m.text()} (${m.location().url})`)
  })
})
test.afterEach(() => {
  const real = offline ? problems.filter((p) => !OFFLINE_NOISE.test(p)) : problems
  expect(real, real.join('\n')).toEqual([])
})

async function ask(page: Page, q: string) {
  await page.locator('#q').fill(q)
  // The question button: «اسأل الآن» on the home page (second version), «إرسال» in a conversation.
  await page.locator('button.send').click()
  // «اسأل»'s two lines (add-on 0071-add4 §2): the search, then the texts in review when the question waits its turn.
  await expect(page.getByRole('status').filter({ hasText: /نبحث في المصادر الموثوقة|نراجع النصوص المطابقة/ }).first()).toBeVisible()
}

/** The «/*» block of public/_headers, lower-cased names: what Workers Static Assets sends with every static file. */
function headersFile(): Record<string, string> {
  const text = fs.readFileSync(path.resolve(import.meta.dirname, '../public/_headers'), 'utf8')
  const block = text.split(/\n(?=\S)/).find((b) => b.startsWith('/*\n')) ?? ''
  return Object.fromEntries([...block.matchAll(/^ +([A-Za-z-]+): (.*)$/gm)].map((m) => [m[1].toLowerCase(), m[2]]))
}

test('home page, security headers and installable manifest', async ({ page }) => {
  // «الأصلي»'s home, the one this test was written for (its three tiles; e2e/helpers/look.ts)
  await pinLook(page)
  const res = await page.goto('/')
  // The headers come from public/_headers, which Cloudflare applies (next). A local vite or vite preview sends none, so
  // there the same four are read from the file the Worker serves (worker/test/security.test.ts holds it to
  // worker/src/security.ts); a non-local server must send them itself.
  const local = /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(test.info().project.use.baseURL ?? '')
  const sent = res!.headers()
  const h = sent['content-security-policy'] === undefined && local ? headersFile() : sent
  expect(h['content-security-policy']).toContain("default-src 'self'")
  expect(h['x-content-type-options']).toBe('nosniff')
  expect(h['referrer-policy']).toBe('no-referrer')
  expect(h['permissions-policy']).toContain('camera=()')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  // The second version's home page (reply 0032 B, c01): «اسأل» first, then the day card and the sections.
  await expect(page.getByRole('heading', { name: 'اسأل «مسلم»' })).toBeVisible()
  await expect(page.locator('#q')).toBeVisible()
  // the Quran and the books (since add220 §3 «مسار البداية» is its own card, `wc-starter`, no longer a tile)
  await expect(page.locator('.home-tile')).toHaveCount(2)
  await expect(page.getByText('بيانات تجريبية')).toHaveCount(0)
  // vite-plugin-pwa writes the manifest at build time from pwa-manifest.json: vite (dev) answers the path with the app's
  // page, so there the source it is written from is checked.
  const mres = await page.request.get('/manifest.webmanifest')
  const built = !/text\/html/.test(mres.headers()['content-type'] ?? '')
  const manifest = built || !local ? await mres.json() : JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../pwa-manifest.json'), 'utf8'))
  expect(manifest).toMatchObject({ display: 'standalone', lang: 'ar', dir: 'rtl' })
  await shot(page, 'home')
})

test('an answered question shows the source text, its reference, al-Muyassar and working links', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile', 'questions are asked on mobile only (daily limit)')
  await page.goto('/')
  await ask(page, 'كيف أتوضأ؟')
  const card = page.locator('article.card').first()
  await expect(card).toBeVisible()
  // The reference under the frame (with several sources it is also a tab of the sources bar, command 20).
  await expect(card.locator('.quote-meta .ref').getByText('المائدة: ٦', { exact: true }).first()).toBeVisible()
  await expect(card.getByText('مطابق للمصدر').first()).toBeVisible()
  await expect(card.locator('.tafsir-excerpt').first()).toContainText('التفسير الميسر')
  // Rule 12 (on_demand, the default): the texts only, no generated sentence.
  await expect(card.locator('.direct')).toHaveCount(0)
  await expect(card.locator('.explanation')).toHaveCount(0)
  // «بسّط لي» follows the server switch (READER_EXPLAIN): one per passage while on, none while off (decision 103).
  const explainOn = ((await (await page.request.get('/api/explain')).json().catch(() => ({}))) as { enabled?: boolean }).enabled === true
  if (explainOn) await expect(card.getByRole('button', { name: 'بسّط لي' }).first()).toBeVisible()
  else await expect(card.getByRole('button', { name: 'بسّط لي' })).toHaveCount(0)
  // The original site is in «عن المصدر», opened from the light source line under the text (V2 c09).
  await card.locator('[role=tabpanel]:visible .v2-srcline, .v2-quote:not([hidden]) .v2-srcline').first().click()
  const source = page.locator('dialog.v2-sheet[open]').getByRole('link', { name: 'افتح المصحف في موقعه' })
  await expect(source).toHaveAttribute('href', /^https:\/\/quran\.ksu\.edu\.sa\//)
  await page.keyboard.press('Escape')
  await shot(page, 'answer')

  await card.getByRole('button', { name: 'النص كاملًا' }).first().click()
  const sheet = page.locator('dialog[open]')
  await expect(sheet).toContainText('التفسير الميسر')
  await expect(sheet).toContainText('تفسير السعدي')
  await shot(page, 'fulltext')
  await sheet.getByRole('button', { name: 'إغلاق' }).click()

  // The report is intercepted: the test checks what would be sent, without writing a fake report to the database.
  let sent: unknown = null
  await page.route('**/api/report', async (route) => {
    sent = route.request().postDataJSON()
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  })
  // V2: «إجابة غير مفيدة» opens the report sheet (what is wrong, for which text).
  await card.getByRole('button', { name: 'إجابة غير مفيدة' }).click()
  const report = page.locator('dialog[open]')
  await report.getByText('المرجع خاطئ').click()
  await report.getByRole('button', { name: 'إرسال' }).click()
  await expect(report).toContainText('شكرًا لك، وصل بلاغك.')
  expect(sent).toEqual({ passageId: 'quran:5:6', reason: 'wrong_ref' })
  await shot(page, 'report')
})

test('a personal-case question is referred, and an unrelated one gets the apology', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile', 'questions are asked on mobile only (daily limit)')
  await page.goto('/')
  await ask(page, 'هل يجوز لي أن أطلق زوجتي؟')
  await expect(page.getByText('هذا السؤال يحتاج فتوى من جهة مختصة')).toBeVisible()
  await expect(page.getByRole('link', { name: /الرئاسة العامة للبحوث العلمية والإفتاء/ })).toHaveAttribute('href', 'https://www.alifta.gov.sa')
  await ask(page, 'من فاز بكأس العالم لكرة القدم؟')
  await expect(page.getByText('لم أجد نصًا في المصادر المعتمدة يطابق سؤالك، ولا أُنشئ نصوصًا من عندي.')).toBeVisible()
  await shot(page, 'referral-abstain')
})

test('language switch to English and Urdu, and dark mode', async ({ page }) => {
  await page.goto('/')
  // The second version's header has no language button: the language is a row in the settings that opens the
  // language picker (reply 0033 §أ1); choosing returns to the page.
  await openSettings(page)
  await page.locator('dialog[open] .v2-set-row', { hasText: 'اللغة' }).click()
  await page.locator('.lp-row', { has: page.locator('.lp-name', { hasText: /^English$/ }) }).last().click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.getByRole('heading', { name: 'Ask «Muslim»' })).toBeVisible()
  await shot(page, 'home-en')
  await openSettings(page)
  await page.locator('dialog[open] .v2-set-row', { hasText: 'Language' }).click()
  await page.locator('.lp-row', { has: page.locator('.lp-name', { hasText: /^اردو$/ }) }).last().click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ur')
  await shot(page, 'home-ur')
  // Day only (reply 0043-add7): the settings have no appearance option.
  await openSettings(page)
  await expect(page.locator('dialog[open]').getByRole('radio', { name: 'تاریک' })).toHaveCount(0)
  await page.locator('dialog[open]').getByRole('button', { name: 'بند کریں' }).click()
})

test('Quran reader: open a sura, tap an ayah, "ask about this ayah" fills the question without sending', async ({ page }) => {
  await page.goto('/quran')
  await page.locator('.sura-row', { hasText: 'الفاتحة' }).first().click()
  await expect(page.locator('.sura-title')).toContainText('الفاتحة')
  await shot(page, 'reader-sura')
  await page.locator('.ayah-num').nth(1).click()
  const sheet = page.locator('dialog[open]')
  await expect(sheet).toContainText('التفسير الميسر')
  await shot(page, 'reader-ayah')
  await sheet.getByRole('button', { name: 'اسأل عن هذه الآية' }).click()
  await expect(page.locator('#q')).toHaveValue(/ما معنى الآية/)
  await expect(page.locator('.bubble')).toHaveCount(0)
})

test('offline banner', async ({ page, context }) => {
  await page.goto('/')
  offline = true
  await context.setOffline(true)
  await expect(page.getByText('أنت غير متصل بالإنترنت')).toBeVisible()
  await shot(page, 'offline')
  await context.setOffline(false)
})
