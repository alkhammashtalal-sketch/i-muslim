import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { DIST, nativeApp } from './helpers/native-offline'
import { appOpen, pastJourney } from './past-welcome'

// The offline audit of the 1.3.1 regression (add-on 0072-add252 §3.3, «airplane mode on a fresh install»): the native
// build as the iPhone app on a fresh profile that has never been online, the network off from the first request
// (e2e/helpers/native-offline.ts). What add-on 0072-add236 §2 put inside the app must work with no connection:
//   the home «يومك» with no alert; «الحديث القدسي لليوم» and «حديث اليوم» opened, their text from the app's own files;
//   al-Fatiha's recitation in «علّمني الصلاة» played from the app's file (lessons/fatiha); the adhan's preview in the
//   settings («استمع») from the app's own sounds. Nothing asked of the network on any of them.
//   cd web && npm run build:native && BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/offline-252.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!fs.existsSync(path.join(DIST, 'offline/manifest.json')), 'the native build (npm run build:native) first')
test.skip(({ isMobile }) => !isMobile, 'the phone app: mobile project only')
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })

async function noAlert(page: Page) {
  const alerts = await page.locator('[role="alert"]:visible').allInnerTexts()
  expect(alerts.filter((t) => t.trim())).toEqual([])
}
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
const asked = (page: Page) => page.evaluate(() => (window as unknown as { __failed: string[] }).__failed)

for (const lang of ['ar', 'en'] as const)
  test(`${lang}: the home, the qudsi hadith and the day's hadith with no connection, from the app's files`, async ({ context, page }) => {
    const { refused } = await nativeApp(context, page, { lang })
    await open(page, `/?lang=${lang}`)
    await expect(page.locator('.v2-home')).toBeVisible({ timeout: 15000 })
    await expect(page.locator('.banner-offline')).toBeVisible()
    // the day's hadith in a language other than Arabic comes with that language's content pack, not with the app
    // (add-on 0072-add236 §2, hadith-day/<lang>.json): on a fresh install offline it is the qudsi card alone
    for (const id of lang === 'ar' ? ['qudsi', 'hadith'] : ['qudsi']) {
      const head = page.locator(`.yd-frame[data-card="${id}"] > [data-yd-head]`)
      await head.scrollIntoViewIfNeeded()
      await expect(head, id).toBeVisible({ timeout: 15000 })
      if ((await head.getAttribute('aria-expanded')) === 'false') await head.click()
      const body = page.locator(`.yd-frame[data-card="${id}"] .yd-body`)
      await expect(body, id).toBeVisible()
      // its text, not a waiting or a «no connection» line
      expect((await body.innerText()).trim().length, id).toBeGreaterThan(40)
    }
    expect((await page.locator('.yd-frame[data-card="qudsi"] [data-testid="qudsi-text"]').innerText()).trim().length).toBeGreaterThan(20)
    await noAlert(page)
    // the qudsi and day-hadith routes are never asked (the widgets' refresh asks /api/adhkar/hadith network-first and
    // takes the app's copy when refused: offline.ts networkFirst)
    // and out of Arabic the widgets' sixty days: their hadith is in that language's pack, not in the app (native/widget-data.ts), and
    // is asked for as soon as the reminders on from the first opening have the widgets written; and the day's hadith itself, asked of
    // the server while that pack's file is not on the device (v2/hadith/api.ts getToday, 27 December 2026)
    const packs = (u: string) => lang !== 'ar' && /\/api\/today(\/days)?(\?|$)/.test(u)
    expect(refused.filter((u) => /\/api\/(qudsi|today|hadith\/)/.test(u) && !packs(u))).toEqual([])
    expect((await asked(page)).filter((u) => /qudsi|today/.test(u) && !packs(u))).toEqual([])
  })

test('al-Fatiha in «علّمني الصلاة» plays the app\'s own file with no connection', async ({ context, page }) => {
  const { refused } = await nativeApp(context, page, { lang: 'ar' })
  // what the lesson's player is given (a media element's loads are not always seen as requests): every Audio made
  await page.addInitScript(() => {
    const A = window.Audio
    const w = window as unknown as { __audio: string[] }
    w.__audio = []
    window.Audio = function (src?: string) {
      if (src) w.__audio.push(src)
      return new A(src)
    } as unknown as typeof Audio
  })
  const files = () => page.evaluate(() => (window as unknown as { __audio: string[] }).__audio.filter((u) => /\/lessons\/fatiha\//.test(u)))
  await open(page, '/today/lesson/prayer?lang=ar&prayer=fajr&still=1')
  // forward to the first step with al-Fatiha's «استمع»
  // al-Fatiha's own button by its name (the lesson's mode buttons are pressed buttons too)
  const listen = page.locator('#lsn-prayer').getByRole('button', { name: 'استمع للفاتحة' })
  for (let i = 0; i < 40 && !(await listen.isVisible().catch(() => false)); i++) {
    const next = page.locator('#lsn-prayer [data-act="next"], #lsn-prayer .next, #lsn-prayer button:has-text("التالي")').first()
    await next.click()
    await page.waitForTimeout(150)
  }
  await expect(listen).toBeVisible()
  await listen.click()
  // pressed, it is named «إيقاف مؤقت»
  await expect(page.locator('#lsn-prayer').getByRole('button', { name: 'إيقاف مؤقت' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await files()).length, { timeout: 10000 }).toBeGreaterThan(0)
  expect((await files())[0]).toBe('/lessons/fatiha/abdulrahman-sudais-r1-001.mp3')
  expect(refused.filter((u) => /mp3quran/.test(u))).toEqual([])
  await noAlert(page)
})

test('the adhan\'s preview («استمع») in the settings: the app\'s own sound, nothing from the network', async ({ context, page }) => {
  const { refused } = await nativeApp(context, page, { lang: 'ar' })
  await open(page, '/?lang=ar')
  await page.locator('[data-testid=mihrab-settings], header .v2-actions button[aria-haspopup="dialog"]').filter({ visible: true }).last().click()
  const adhan = page.getByTestId('adhan-settings')
  await adhan.scrollIntoViewIfNeeded()
  await expect(adhan).toBeVisible()
  await adhan.getByTestId('adhan-dhuhr').click()
  const panel = adhan.getByTestId('adhan-dhuhr-panel')
  await expect(panel).toBeVisible()
  // «استمع» shows for a sound the app can play (since add248 the phone's own sound, the default, has none): the
  // adhan's opening, which the app carries (sounds/adhan-short)
  await panel.getByRole('radio', { name: 'مطلع الأذان' }).click()
  // add267 §3: «استمع» sits beside each choice that makes a sound
  const play = panel.getByTestId('adhan-dhuhr-mode-short-listen')
  await play.scrollIntoViewIfNeeded()
  // what the home asked before (its network-first reads, offline.ts) is not the preview's
  const before = refused.length
  await play.click()
  await page.waitForTimeout(800)
  // no «تعذّر التشغيل» line, and nothing refused
  await expect(adhan.getByText(/تعذّر|failed/i)).toHaveCount(0)
  expect(refused.slice(before)).toEqual([])
  await noAlert(page)
})
