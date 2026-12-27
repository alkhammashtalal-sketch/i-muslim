import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { DIST, nativeApp } from './helpers/native-offline'
import { OFFLINE_LINE } from '../src/offline-line/strings'
import { ayatOf } from '../src/native/app-copy'
import { DOWNLOADS } from '../src/quran/download-strings'
import { openSettings } from './helpers/look'
import { closeSheet, openOptions } from './helpers/reader-options'
import { appOpen, pastJourney } from './past-welcome'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// «بلا إنترنت» (B11 of release 1.3, add-on 0072-add160 §ب11): the native build run as the iPhone app (and once as the
// Android app) with no connection, one test per group of screens (the audit: relay/w1/0072-review-queue/offline-1.3/
// audit.md). Each screen shows its content, or one calm line where it needs the connection; no «تعذّر الاتصال» alert.
// Where the app keeps a read once used, the test first reads it with a connection (the Worker answered here from the
// app's own files), then goes offline. Nothing real is fetched from mp3quran or the Worker.
//   cd web && npm run build:native && BASE_URL=http://localhost:4141 npx playwright test e2e/offline-1.3.spec.ts --project mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!fs.existsSync(path.join(DIST, 'offline/manifest.json')), 'the native build (npm run build:native) first')
test.skip(({ isMobile }) => !isMobile, 'the phone app: mobile project only')
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })

const OFF = path.join(DIST, 'offline')
const SILENCE = fs.readFileSync(path.resolve(import.meta.dirname, 'fixtures/silence-8s.mp3'))
/** A real HadeethEnc row from the app's copy («سبب النزول» 65351), standing for the Worker's answer to another id. */
const rowAs = (id: string) => ({ ...JSON.parse(fs.readFileSync(path.join(OFF, 'asbab/65351.ar.json'), 'utf8')), id })

/** No «تعذّر الاتصال» alert anywhere on the page (the offline banner is a status, not an alert). */
async function noAlert(page: Page) {
  const alerts = await page.locator('[role="alert"]:visible').allInnerTexts()
  expect(alerts.filter((t) => t.trim())).toEqual([])
}
/** A page of the app; the welcome page (shown at every launch on the home) passed with «ابدأ», as the reader does. */
async function open(page: Page, url: string) {
  await pastJourney(page)
  await page.goto(url)
  const start = page.getByTestId('welcome-start')
  if (await start.waitFor({ timeout: 3000 }).then(() => true, () => false)) {
    await start.click()
    await start.waitFor({ state: 'hidden' })
    await appOpen(page)
  }
}

test('home «يومك»: the ayah, the name of the day from the app, the salaf, the times; no alert', async ({ context, page }) => {
  await nativeApp(context, page, { lang: 'ar' })
  await open(page, '/?lang=ar')
  await expect(page.locator('.banner-offline')).toBeVisible()
  // «يومك»'s paper cards since add-on 0072-add220 §3: each card's header, folded
  await expect(page.locator('.yd-frame[data-card="ayah"] > [data-yd-head]')).toBeVisible()
  await expect(page.locator('.yd-frame[data-card="name"] > [data-yd-head]')).toBeVisible()
  await noAlert(page)
})

test('home: the day’s hadith read once with a connection shows again with none', async ({ context, page }) => {
  const day = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)
  const { offline } = await nativeApp(context, page, {
    lang: 'ar',
    online: true,
    net: (u) => (u.pathname === '/api/today' ? { body: JSON.stringify({ day, hadith: { ar: rowAs('5503') } }) } : null),
  })
  await open(page, '/?lang=ar')
  await expect(page.locator('.yd-frame[data-card="hadith"] > [data-yd-head]')).toBeVisible()
  await page.waitForTimeout(1500)
  await offline()
  await open(page, '/?lang=ar')
  await expect(page.locator('.yd-frame[data-card="hadith"] > [data-yd-head]')).toBeVisible()
})

test('the Quran: a sura, the ayah sheet with al-Muyassar, a mushaf page; the recitation’s calm line', async ({ context, page }) => {
  await nativeApp(context, page, { lang: 'en' })
  await open(page, '/quran/2/255?lang=en')
  // Ayat al-Kursi and al-Muyassar on it, from the app's copy.
  const sheet = page.getByRole('dialog', { name: /255/ })
  await expect(sheet.getByRole('button', { name: /^Word 7 of 50/ })).toBeVisible()
  await expect(sheet.getByRole('button', { name: /al-Tafsir al-Muyassar/ })).toBeAttached()
  await noAlert(page)
  await open(page, '/quran/page/50?lang=en')
  await expect(page.locator('main')).not.toBeEmpty()
  await noAlert(page)
})

test('the reviewed explanation of an ayah: its words are in the app once, and the panel shows them whole', async ({ context, page }) => {
  // src/native/app-copy.ts: the app's file has the sentences alone; the text the panel shows is the published file's
  const rel = 'explain/en/112_1.json'
  const inApp = JSON.parse(fs.readFileSync(path.join(DIST, rel), 'utf8')) as Record<string, unknown>
  const whole = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../public', rel), 'utf8')) as { text: string }
  expect(Object.keys(inApp)).toContain('sentences')
  expect(Object.keys(inApp)).not.toContain('text')
  await nativeApp(context, page, { lang: 'en' })
  await open(page, '/quran/112/1?lang=en')
  const sheet = page.locator('dialog.sheet[open]')
  await sheet.locator('button.explain-btn').click()
  await expect(sheet.locator('.explain-box p.explanation')).toHaveText(whole.text)
  await noAlert(page)
})

test('the library: the aqeedah books and a book’s chapters from the app', async ({ context, page }) => {
  await nativeApp(context, page, { lang: 'fr' })
  await open(page, '/books?lang=fr')
  // the four the app has whole, each with its «Lire» (the page lists every book the app quotes since 1 December, 1b5ea90a7)
  for (const id of ['usul', 'shurut', 'qawaid-arba', 'tawhid']) await expect(page.locator(`[data-book="${id}"]`).getByTestId('library-read')).toBeAttached()
  await open(page, '/book/usul?lang=fr')
  await expect(page.locator('.book-title')).toBeVisible()
  await noAlert(page)
})

test('a hadith page: one calm line with no connection; read once, it opens with none', async ({ context, page }) => {
  const { offline } = await nativeApp(context, page, {
    lang: 'en',
    online: true,
    net: (u) => (u.pathname === '/api/hadith/5503' ? { body: JSON.stringify({ ar: rowAs('5503') }) } : null),
  })
  await open(page, '/hadith/5503?lang=en')
  await expect(page.locator('.hd-page [data-hadith], .hd-page .hd-text, .hd-page p[lang="ar"]').first()).toBeVisible()
  await page.waitForTimeout(1500)
  await offline()
  await open(page, '/hadith/5503?lang=en')
  await expect(page.locator('.hd-page p[lang="ar"]').first()).toBeVisible()
  await open(page, '/hadith/1751?lang=en')
  await expect(page.getByTestId('offline-line')).toHaveText(OFFLINE_LINE.en.connect)
  await noAlert(page)
})

test('adhkar, «أذكار المواقف» and the tasbih: the texts from the app; a situation’s full hadith says it calmly', async ({ context, page }) => {
  await nativeApp(context, page, { lang: 'fr' })
  await open(page, '/today/adhkar?part=morning&lang=fr')
  await expect(page.locator('main')).toContainText(/\p{Script=Arabic}{3}/u)
  await open(page, '/mawaqif/travel?lang=fr')
  const full = page.getByTestId('mq-full').first()
  if (await full.count()) {
    await full.locator('summary').click()
    await expect(full.getByTestId('offline-line')).toHaveText(OFFLINE_LINE.fr.connect)
  }
  await open(page, '/today/tasbih?lang=fr')
  await expect(page.locator('main')).toContainText('سُبْحَانَ اللهِ')
  await noAlert(page)
})

test('the names: the grid, the day’s card and a name’s page from the app', async ({ context, page }) => {
  await nativeApp(context, page, { lang: 'en' })
  await open(page, '/today/names?lang=en')
  await expect(page.locator('main')).toContainText('الأحد')
  await open(page, '/today/name?lang=en')
  await expect(page.getByTestId('name-day').first()).toBeVisible()
  await open(page, '/today/name/1?lang=en')
  await expect(page.getByTestId('name-day').first()).toBeVisible()
  await noAlert(page)
})

test('lessons, the starting path and «المسلم الجديد» open with no connection', async ({ context, page }) => {
  await nativeApp(context, page, { lang: 'fr' })
  for (const url of ['/today/lesson/wudu', '/today/lesson/prayer', '/today/lesson/hajj', '/start/salah', '/today/newmuslim']) {
    await open(page, `${url}?lang=fr`)
    await expect(page.locator('main, [role="main"], body').first()).not.toBeEmpty()
    await expect.poll(async () => (await page.locator('body').innerText()).length, { message: url }).toBeGreaterThan(200)
    await noAlert(page)
  }
})

test('prayer times, qibla, calendar, Ramadan, goals open with no connection', async ({ context, page }) => {
  await nativeApp(context, page, { lang: 'ar' })
  for (const url of ['/today/times', '/today/qibla', '/today/calendar', '/today/ramadan', '/today/goals']) {
    await open(page, `${url}?lang=ar`)
    await expect.poll(async () => (await page.locator('body').innerText()).length, { message: url }).toBeGreaterThan(200)
    await noAlert(page)
  }
})

test('settings with the adhan’s choices (the app’s own list of sounds), sources and «عن الترجمات»', async ({ context, page }) => {
  await nativeApp(context, page, { lang: 'en' })
  await open(page, '/?lang=en')
  await openSettings(page)
  const adhan = page.getByTestId('adhan-settings')
  await adhan.scrollIntoViewIfNeeded()
  await expect(adhan).toBeVisible()
  await adhan.getByTestId('adhan-dhuhr').click()
  // The muezzins of the app's own manifest are offered with no connection (the files come from the server when chosen).
  await expect(adhan.getByTestId('adhan-dhuhr-panel').getByRole('radio').first()).toBeVisible()
  await page.keyboard.press('Escape')
  for (const url of ['/sources', '/today/translations']) {
    await open(page, `${url}?lang=en`)
    await expect.poll(async () => (await page.locator('body').innerText()).length, { message: url }).toBeGreaterThan(200)
    await noAlert(page)
  }
})

test('«اسأل»: one calm line and the button to ask again, no alert', async ({ context, page }) => {
  await nativeApp(context, page, { lang: 'fr' })
  await open(page, '/?lang=fr')
  await page.locator('#q:visible').fill('Quels sont les piliers de l’islam ?')
  await page.locator('button.send:visible').click()
  const line = page.locator('.turn:last-child').getByTestId('offline-line')
  await expect(line).toContainText(OFFLINE_LINE.fr.connect)
  await expect(line.locator('.btn')).toBeVisible()
  await noAlert(page)
})

test('recitation: the app carries a timing with each end written once, and the ayat are lit at the published times', async ({ context, page }) => {
  // src/native/app-copy.ts: the app's file is shorter; what the player follows is the published file's
  const rel = 'recitation/54/112.json'
  const inApp = JSON.parse(fs.readFileSync(path.join(DIST, rel), 'utf8')) as { ayat: Parameters<typeof ayatOf>[0] }
  const whole = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../public', rel), 'utf8')) as { ayat: [number, number, number][] }
  expect(inApp.ayat.some((a) => typeof a === 'number')).toBe(true)
  expect({ ...inApp, ayat: ayatOf(inApp.ayat) }).toEqual(whole)
  const [, second, third] = whole.ayat
  expect(third[1], 'the silent file is eight seconds long').toBeLessThan(8000)
  await nativeApp(context, page, { lang: 'ar', online: true, net: (u) => (/mp3quran\.net$/.test(u.hostname) ? { body: SILENCE, type: 'audio/mpeg' } : null) })
  await open(page, '/quran/112?lang=ar')
  await page.locator('.listen-bar .listen-main').click()
  await expect(page.locator('#a-1.is-reciting')).toBeVisible({ timeout: 10_000 })
  await expect(page.locator('#a-2.is-reciting')).toBeVisible({ timeout: 10_000 })
  const from = Date.now()
  await expect(page.locator('#a-3.is-reciting')).toBeVisible({ timeout: 10_000 })
  // the second ayah as long as it is recited (the polling's own steps apart)
  expect(Math.abs(Date.now() - from - (second[2] - second[1]))).toBeLessThan(900)
})

for (const os of ['ios', 'android'] as const)
  test(`recitation (${os}): a sura downloaded on the reader’s press plays from the phone with no connection`, async ({ context, page }) => {
    const asked: string[] = []
    const local: string[] = []
    page.on('request', (r) => r.url().includes('/_capacitor_file_') && local.push(r.url()))
    const { offline } = await nativeApp(context, page, {
      lang: 'ar',
      online: true,
      net: (u) => {
        if (!/mp3quran\.net$/.test(u.hostname)) return null
        asked.push(u.pathname)
        return { body: SILENCE, type: 'audio/mpeg' }
      },
    })
    // The Android app's code path (after the helper's «ios»): no RecitationStore, the same download and file.
    if (os === 'android') await page.addInitScript(() => ((window as unknown as { CapacitorCustomPlatform: { name: string } }).CapacitorCustomPlatform = { name: 'android' }))
    await open(page, '/quran/112?lang=ar')
    expect(asked).toEqual([])
    const options = await openOptions(page)
    const dl = options.getByTestId('sura-download')
    await expect(dl).toContainText('نزّل (')
    await dl.click()
    await expect(options.getByTestId('sura-downloaded')).toHaveText(DOWNLOADS.ar.downloaded)
    await closeSheet(page)
    expect(asked).toHaveLength(1)
    await offline()
    await page.evaluate(() => window.dispatchEvent(new Event('offline')))
    const listen = page.locator('.listen-bar .listen-main')
    await expect(listen).toBeEnabled()
    await expect(page.locator('#reading-line')).not.toHaveText('التلاوة تحتاج اتصالًا')
    await listen.click()
    await expect(page.locator('.listen-bar .listen-stop')).toBeVisible()
    // It plays the phone's own file (capacitor://localhost/_capacitor_file_… on iOS), never mp3quran's.
    await expect.poll(() => local.length).toBeGreaterThan(0)
    expect(local[0]).toContain('recitations/')
    expect(asked).toHaveLength(1)
  })
