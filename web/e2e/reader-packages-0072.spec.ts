import { expect, test, type Page } from '@playwright/test'
import { fontsHere, installPrints, routeCdn, routeSync } from './helpers/packages'
import { openRow } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// The prints as optional downloads (Talal, 5 Nov 2026, relay/w1/0072-talal-final-1.2.md «القارئ ١ الحجم», «QCF في
// بلا صفحات», «المعلّم», decision 8). Vite dev with the API proxied to next; QF's CDN answered from web/public/qcf
// (helpers/packages.ts), REAL_CDN=1 for the real one, and the pages' words from the layouts saved on this Mac:
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5241 --strictPort
//   BASE_URL=http://localhost:5241 npx playwright test e2e/reader-packages-0072.spec.ts --project mobile
test.skip(!fontsHere, 'needs web/public/qcf and the Complex materials (node scripts/qf/mushaf-assets.mjs)')
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS
// After the sheet's opening motion (≤ 200 ms), so the picture is the sheet at rest.
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()!.width}.png` })
}
const sheet = (page: Page) => page.locator('dialog.sheet[open]')

async function openSheet(page: Page, lang = 'ar') {
  await page.goto(`/quran/2?lang=${lang}`)
  await openRow(page, 'masahif')
  await expect(sheet(page).getByTestId('print-v2')).toBeVisible()
}
const keptFiles = (page: Page) =>
  page.evaluate(async () => (typeof caches === 'undefined' ? 0 : (await (await caches.open('mushaf-packages')).keys()).length))

// (the prints are offered while our server's pages are on: routeSync; off, no download is, which qf-compliance-140.spec.ts holds)
test('«المصاحف» from the text view: three prints, nothing on the device, each size written before it downloads', async ({ page }) => {
  await routeCdn(page)
  await routeSync(page, 'off')
  await openSheet(page)
  const s = sheet(page)
  for (const [k, size] of [['v4', '٥٣٫٦'], ['v2', '٩٧٫٨'], ['v1', '٤٨٫٠']] as const) {
    await expect(s.getByTestId(`download-${k}`)).toHaveText(new RegExp(`نزّل \\(${size} م\\.ب\\)`))
    await expect(s.getByTestId(`print-${k}`).locator('.ms-pick')).toBeDisabled()
  }
  // The text view is what is read, at once: the basic reader needs nothing downloaded.
  await expect(s.getByTestId('text-mode')).toHaveAttribute('aria-pressed', 'true')
  await expect(s.getByTestId('qcf-text')).not.toBeChecked()
  expect(await keptFiles(page)).toBe(0)
  await shot(page, 'sheet-ar')
})

test('the English sheet', async ({ page }) => {
  await routeCdn(page)
  await routeSync(page, 'off')
  await openSheet(page, 'en')
  await expect(sheet(page).getByTestId('download-v4')).toHaveText('Download (53.6 MB)')
  await shot(page, 'sheet-en')
})

test('the online preview: a page in the print\'s own font from QF\'s CDN, checked, nothing kept', async ({ page }) => {
  const cdn = await routeCdn(page)
  await routeSync(page, 'off')
  await openSheet(page)
  const card = sheet(page).getByTestId('print-v4')
  await card.getByTestId('preview-btn-v4').click()
  await expect(card.getByTestId('preview-v4').locator('.mp .mw').first()).toBeVisible({ timeout: 30_000 })
  await expect(card.getByTestId('preview-v4').locator('.mp-fallback')).toHaveCount(0)
  await expect(card).toContainText('ولا يُحفظ منها شيء')
  // Two page fonts (page 51 and page 1 for the bismillah's face), nothing else, and nothing kept on the device.
  expect(cdn.urls.sort()).toEqual(['https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p1.woff2', 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p51.woff2'])
  expect(await keptFiles(page)).toBe(0)
  await card.scrollIntoViewIfNeeded()
  await shot(page, 'preview-ar')
})

test('download: the progress, a stop that keeps what came, the resume to 604 of 604, then the print is chosen', async ({ page }) => {
  test.setTimeout(240_000)
  const cdn = await routeCdn(page, { urls: [], delayMs: 15 })
  await routeSync(page, 'off')
  await openSheet(page)
  const card = sheet(page).getByTestId('print-v1')
  await card.getByTestId('download-v1').click()
  const row = card.getByTestId('pkg-v1')
  await expect(row).toHaveAttribute('data-status', 'downloading')
  await expect(row.locator('progress')).toBeVisible()
  await expect(row).toContainText(/يُنزَّل… .+ من ٤٨٫٠ م\.ب/)
  await expect.poll(() => cdn.urls.length).toBeGreaterThan(60)
  await card.scrollIntoViewIfNeeded()
  await shot(page, 'download-progress-ar')
  await card.getByTestId('cancel-v1').click()
  await expect(row).toHaveAttribute('data-status', 'partial')
  await expect(row).toContainText('وما نُزّل محفوظ')
  const asked = cdn.urls.length
  cdn.delayMs = 0
  await card.getByTestId('resume-v1').click()
  await expect(row).toHaveAttribute('data-status', 'ready', { timeout: 180_000 })
  // Resumed, not restarted: each of the 605 files asked once (a stopped request at most once more).
  expect(new Set(cdn.urls).size).toBe(605)
  expect(cdn.urls.length).toBeLessThanOrEqual(605 + 4)
  expect(asked).toBeLessThan(605)
  // no Content Sync: the print is whole and reads its words online, and says so.
  await expect(row).toHaveAttribute('data-words', 'unavailable')
  await expect(row).toContainText('تصل من خادمنا مع الاتصال')
  await card.locator('.ms-pick').click()
  await expect(page.getByTestId('mushaf-reader')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('mushaf-reader')).toHaveAttribute('data-edition', 'v1')
  await expect(page.locator('.mp .mw').first()).toBeVisible({ timeout: 30_000 })
})

test('a downloaded print with its words works with no connection: a page never opened draws from the device', async ({ page, context }) => {
  test.setTimeout(300_000)
  await routeCdn(page)
  await routeSync(page, 'on')
  await page.goto('/quran/2?lang=ar')
  const [v] = await installPrints(page, ['v4'])
  // 604 fonts, the Complex's frame and QCF4_QBSML, its five «هذا المصحف الكريم» pages.
  expect(v).toMatchObject({ status: 'ready', files: 611, words: 'synced' })
  await page.evaluate(() => localStorage.setItem('imuslim.reader.v1', JSON.stringify({ edition: 'v4', mode: 'mushaf' })))
  await page.goto('/quran/page/50')
  await expect(page.locator('.mp[data-page="50"] .mw').first()).toBeVisible({ timeout: 30_000 })
  // The header from the package (a data: URL), not from the server.
  expect(await page.locator('.mp-frame').evaluate((el) => getComputedStyle(el).backgroundImage)).toMatch(/^url\("data:image\/png;base64,/)
  // No connection at all from here: every request fails, and the browser says it is offline.
  await context.setOffline(true)
  const asked: string[] = []
  await page.route('**/*', (r) => {
    asked.push(r.request().url())
    return r.abort('internetdisconnected')
  })
  // To page 300 by the reader's own slider, as a person would.
  await page.locator('.mp-head, .mp-foot').first().click()
  await page.locator('.mr-slider input[type=range]').fill('300')
  await page.locator('.mp-foot').first().click()
  await expect(page.locator('.mp[data-page="300"] .mw').first()).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.mp[data-page="300"] .mp-fallback')).toHaveCount(0)
  // Neither a page's words nor a font was asked for (the tools' bar asks the reciters' list, which fails quietly).
  expect(asked.filter((u) => /\/api\/qf\/(page|mushaf)|verses\.quran\.foundation/.test(u))).toEqual([])
  await shot(page, 'offline-p300-ar')
  // And the sheet says it works offline.
  await page.locator('.mp-head, .mp-foot').first().click()
  await page.getByRole('button', { name: 'المصاحف' }).click()
  await expect(sheet(page).getByTestId('pkg-v4')).toHaveAttribute('data-words', 'synced')
  await expect(sheet(page).getByTestId('pkg-v4')).toContainText('وتعمل بلا إنترنت')
  await sheet(page).getByTestId('print-v4').scrollIntoViewIfNeeded()
  await shot(page, 'offline-sheet-ar')
})

test('a file that does not match its fingerprint: not kept, the download stops, and it says why', async ({ page }) => {
  await routeCdn(page, { urls: [], swap: (u) => (u.endsWith('/v1/woff2/p30.woff2') ? 'qcf/v1/p31.woff2' : null) })
  await routeSync(page, 'off')
  await openSheet(page)
  const card = sheet(page).getByTestId('print-v1')
  await card.getByTestId('download-v1').click()
  const row = card.getByTestId('pkg-v1')
  await expect(row).toHaveAttribute('data-status', 'failed', { timeout: 60_000 })
  await expect(row).toHaveAttribute('data-error', 'integrity')
  await expect(row.getByRole('alert')).toHaveText('وصل ملف لا يطابق أصله، فلم يُحفظ وتوقف التنزيل.')
  const has30 = await page.evaluate(async () => !!(await (await caches.open('mushaf-packages')).match(`${location.origin}/__mushaf-packages__/v1/p30.woff2`)))
  expect(has30).toBe(false)
  await expect(card.locator('.ms-pick')).toBeDisabled()
})

test('delete: the files go, and the reader goes back to «نص المصحف بلا صفحات»', async ({ page }) => {
  test.setTimeout(180_000)
  await routeCdn(page)
  await routeSync(page, 'off')
  await page.goto('/quran/2?lang=ar')
  await installPrints(page, ['v1'])
  await page.evaluate(() => localStorage.setItem('imuslim.reader.v1', JSON.stringify({ edition: 'v1', mode: 'mushaf' })))
  await page.goto('/quran/page/50')
  await expect(page.locator('.mp .mw').first()).toBeVisible({ timeout: 30_000 })
  await page.locator('.mp-head, .mp-foot').first().click()
  await page.getByRole('button', { name: 'المصاحف' }).click()
  await sheet(page).getByTestId('delete-v1').click()
  await sheet(page).getByTestId('delete-yes-v1').click()
  await expect(page.getByTestId('mushaf-reader')).toHaveCount(0, { timeout: 20_000 })
  await expect(page.locator('.mushaf[data-mushaf=hafs]')).toBeVisible({ timeout: 20_000 })
  expect(await keptFiles(page)).toBe(0)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('imuslim.reader.v1') ?? '{}').edition)).toBe('text')
})

test('where colour fonts or their palettes are not drawn, the 1439 print is not offered (feature detection)', async ({ page }) => {
  await page.addInitScript(() => {
    const real = CSS.supports.bind(CSS)
    CSS.supports = ((a: string, b?: string) => (String(a).startsWith('font-palette') ? false : b === undefined ? real(a) : real(a, b))) as typeof CSS.supports
  })
  await routeCdn(page)
  await routeSync(page, 'off')
  await openSheet(page)
  await expect(sheet(page).getByTestId('print-v4')).toHaveCount(0)
  await expect(sheet(page).getByTestId('print-v2')).toBeVisible()
  await expect(sheet(page).getByTestId('print-v1')).toBeVisible()
})

test('«نص المصحف بلا صفحات» in the 1422 glyphs is a choice: off, the Complex\'s text as before; on, the same words in QCF V2 where they match', async ({ page }) => {
  await routeCdn(page)
  await routeSync(page, 'off')
  await page.goto('/quran/1?lang=ar')
  await expect(page.locator('.mushaf[data-mushaf=hafs]')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.qcf-page')).toHaveCount(0)
  const text = await page.locator('.mushaf-text').innerText()
  expect(text.length).toBeGreaterThan(100)
  await openRow(page, 'masahif')
  await sheet(page).getByTestId('qcf-text').check()
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.locator('.qcf-page[data-qcf-page="1"] .qcf-word').first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('qcf-credit')).toBeVisible()
  await shot(page, 'qcf-text-ar')
  // Off again: the Complex's text, unchanged.
  await openRow(page, 'masahif')
  await sheet(page).getByTestId('qcf-text').uncheck()
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.locator('.mushaf-text').first()).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.qcf-page')).toHaveCount(0)
  expect(await page.locator('.mushaf-text').innerText()).toBe(text)
})

test('«المعلّم»: al-Husary\'s Muallim follows the page\'s ayat as timed, and a note on him opens the app\'s own report form', async ({ page }) => {
  // one page, on both projects: on a wide screen the recitation begins with the page that faces it
  await page.setViewportSize({ width: 390, height: 844 })
  test.setTimeout(180_000)
  await routeCdn(page)
  await routeSync(page, 'off')
  // The server as it will answer once ca7119cc is on next (passed [12]): the reciter and his timings (sura 3).
  await page.route(/\/api\/qf\/extras$/, (r) => r.fulfill({ json: { reciters: true, pages: true, sync: false } }))
  await page.route(/\/api\/qf\/reciters$/, (r) => r.fulfill({ json: { reciters: [], muallim: { read: 100012, qf: 12, name: { ar: 'محمود خليل الحصري (المعلّم)', en: 'Mahmoud Khalil Al-Husary (Muallim)' }, suras: Array.from({ length: 114 }, (_, i) => i + 1) }, candidates: [], muallimCandidate: { qf: 12, name: 'Mahmoud Khalil Al-Husary' }, source: { name: 'Quran Foundation', url: 'https://quran.foundation' } } }))
  await page.route(/\/api\/qf\/recitation\/12\/(\d+)$/, (r) => {
    const sura = Number(r.request().url().match(/\/(\d+)$/)![1])
    return r.fulfill({ json: { sura, read: 100012, qf: 12, audio: `https://download.quranicaudio.com/qdc/khalil_al_husary/muallim/${sura}.mp3`, bytes: 1, ayat: Array.from({ length: 200 }, (_, i) => [i + 1, i * 1500, i * 1500 + 1400]), words: {} } })
  })
  const fs = await import('node:fs')
  const path = await import('node:path')
  const SILENCE = fs.readFileSync(path.resolve(import.meta.dirname, 'fixtures/silence-8s.mp3'))
  await page.route(/download\.quranicaudio\.com/, (r) => r.fulfill({ status: 200, contentType: 'audio/mpeg', headers: { 'accept-ranges': 'bytes' }, body: SILENCE }))
  const reports: unknown[] = []
  await page.route(/\/api\/report$/, async (r) => {
    reports.push(r.request().postDataJSON())
    return r.fulfill({ json: { ok: true } })
  })
  await page.goto('/quran/2?lang=ar')
  await installPrints(page, ['v1'])
  await page.evaluate(() => localStorage.setItem('imuslim.reader.v1', JSON.stringify({ edition: 'v1', mode: 'mushaf' })))
  await page.goto('/quran/page/50')
  await expect(page.locator('.mp .mw').first()).toBeVisible({ timeout: 30_000 })
  await page.locator('.mp-head, .mp-foot').first().click()
  await page.getByRole('button', { name: 'المعلّم' }).click()
  // Page 50 opens Al Imran: ayah 1 first, then ayah 2 at 1.5 s, as the timings say.
  await expect(page.locator('.mw.is-reciting[data-s="3"][data-a="1"]').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.mw.is-reciting[data-s="3"][data-a="2"]').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.mw.is-reciting[data-a="1"]')).toHaveCount(0)
  await page.getByTestId('muallim-note').click()
  const form = page.locator('dialog[open]').last()
  await expect(form).toContainText('تلاوة المعلّم، الآية')
  await expect(form.getByRole('radio', { name: 'غير ذلك' })).toBeChecked()
  await shot(page, 'muallim-note-ar')
  await form.locator('textarea').fill('صوت المقطع منخفض')
  await form.getByRole('button', { name: /أرسل/ }).click()
  await expect.poll(() => reports.length).toBe(1)
  expect(reports[0]).toMatchObject({ kind: 'other', loc: { type: 'ayah', source: 'qf', lang: 'ar' }, note: 'صوت المقطع منخفض' })
  expect((reports[0] as { loc: { id: string } }).loc.id).toMatch(/^3:\d+$/)
})
