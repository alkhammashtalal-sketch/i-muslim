// Add-on 0072-add267 §3 (and §1 on the listen path): «استمع» beside every sound choice of the settings, as the iPhone app
// shows them (the web app with Capacitor's platform set to «ios» and the app's plugins answered here, as
// e2e/v2-0072-adhan-settings.spec.ts does), in Arabic and English at 390 px. Fajr's rows play Fajr's own files.
// Shots in ADHAN_SHOTS when given; with ADHAN_BEFORE=1 only the shots are taken (the build before the change).
//   BASE_URL=http://localhost:5240 ADHAN_SHOTS=<dir> npx playwright test e2e/v2-0072-add267-listen.spec.ts --project mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'
import { openSettings } from './helpers/look'

const SHOTS = process.env.ADHAN_SHOTS ?? ''
const BEFORE = process.env.ADHAN_BEFORE === '1'
const MANIFEST = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../public/sounds/manifest.json'), 'utf8'))
const CARRIED = {
  'adhan-short': 'muslim-adhan-short-6dee51f16e84.caf',
  'adhan-fajr-short': 'muslim-adhan-fajr-short-269013e1affc.caf',
  'adhan-fajr-short--daghriri': 'muslim-adhan-fajr-short--daghriri-3f96b59c0bf5.caf',
  'adhan-fajr-short--khoj': 'muslim-adhan-fajr-short--khoj-0fcb04e5f855.caf',
  'adhan-fajr-short--afifi': 'muslim-adhan-fajr-short--afifi-6437ca5bfb4a.caf',
  'adhan-fajr-short--surayhi': 'muslim-adhan-fajr-short--surayhi-437b36ed51c0.caf',
  'adhan-fajr-short--hakim': 'muslim-adhan-fajr-short--hakim-2a2c6a638c40.caf',
  'adhan-fajr-tathwib--hakim': 'muslim-adhan-fajr-tathwib--hakim-15b6e17539d6.caf',
  'adhan-alarm-fajr': 'muslim-adhan-alarm-fajr-77c4aff10043.caf',
  'adhan-alarm-dhuhr': 'muslim-adhan-alarm-dhuhr-11f37fde635e.caf',
  'adhan-alarm-asr': 'muslim-adhan-alarm-asr-ca4bea51e9c0.caf',
  'adhan-alarm-maghrib': 'muslim-adhan-alarm-maghrib-283f42f1ebb3.caf',
  'adhan-alarm-isha': 'muslim-adhan-alarm-isha-73d5baa7d387.caf',
}

async function asIosApp(page: Page, lang: string) {
  await pastWelcome(page)
  await page.addInitScript(
    ({ l, carried }) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      // «مطلع الأذان» chosen, so the three rows of «صوت تنبيه الصلاة» show.
      localStorage.setItem('muslim.alertSound.v1', JSON.stringify({ prayer: 'adhan', asked: true }))
      const calls: { plugin: string; method: string; options: unknown }[] = []
      ;(window as unknown as { __calls: typeof calls }).__calls = calls
      const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
        AlertSounds: {
          status: () => ({ ready: {}, bundled: carried }),
          prepare: () => ({ ok: true }),
          channels: () => ({ ready: {} }),
          timeSensitive: () => ({ setting: 'notSupported' }),
          voices: () => ({ voices: [{ id: 'v1', name: 'Maged', lang: 'ar-SA', gender: 'male', quality: 'default' }] }),
          synthesize: () => ({ ok: true, name: 'muslim-spoken-fajr-ar-aaaaaaaaaaaa.caf' }),
          preview: () => ({ ok: true, seconds: 20 }),
          stopPreview: () => ({}),
          diagnose: () => ({ sound: 'enabled' }),
        },
        AdhanAlarm: { available: () => ({ supported: false, auth: 'notDetermined', scheduled: 0 }), configure: () => ({ ok: false, error: 'unsupported', scheduled: 0 }) },
        FajrAlarm: { available: () => ({ supported: false, auth: 'notDetermined', on: false, scheduled: 0 }) },
        LocalNotifications: {
          checkPermissions: () => ({ display: 'granted' }),
          requestPermissions: () => ({ display: 'granted' }),
          getPending: () => ({ notifications: [] }),
          cancel: () => ({}),
          schedule: (o) => ({ notifications: (o as { notifications: { id: number }[] }).notifications.map((n) => ({ id: n.id })) }),
          checkExactNotificationSetting: () => ({ exact_alarm: 'denied' }),
        },
        WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
      }
      const w = window as unknown as Record<string, unknown>
      w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
      w.Capacitor = {
        PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
        nativePromise: async (plugin: string, method: string, options: unknown) => {
          calls.push({ plugin, method, options })
          return answers[plugin]?.[method]?.(options) ?? {}
        },
        nativeCallback: () => 'cb',
      }
    },
    { l: lang, carried: CARRIED },
  )
  await page.route('**/sounds/manifest.json', (r) => r.fulfill({ json: MANIFEST }))
}

const previews = (page: Page) =>
  page.evaluate(() => (window as unknown as { __calls: { plugin: string; method: string; options: Record<string, unknown> }[] }).__calls.filter((c) => c.method === 'preview').map((c) => c.options))

for (const lang of ['ar', 'en'] as const) {
  test(`«استمع» beside every sound choice; Fajr plays Fajr (${lang}, 390)`, async ({ page }) => {
    await asIosApp(page, lang)
    await page.goto('/')
    await openSettings(page)
    const alerts = page.getByTestId('alert-settings')
    await expect(alerts).toBeVisible()
    const sec = page.getByTestId('adhan-settings')
    await sec.getByTestId('adhan-fajr').click()
    const panel = sec.getByTestId('adhan-fajr-panel')
    await expect(panel).toBeVisible()
    await page.waitForTimeout(400)
    const tag = BEFORE ? 'before' : 'after'
    if (SHOTS) {
      await alerts.locator('.v2-set-group').first().screenshot({ path: `${SHOTS}/${tag}-alert-sound-${lang}.png` })
      await sec.getByTestId('adhan-fajr').scrollIntoViewIfNeeded()
      await page.locator('.adhan-prayer').first().screenshot({ path: `${SHOTS}/${tag}-fajr-panel-${lang}.png` })
    }
    if (BEFORE) return

    // «صوت تنبيه الصلاة»: the three, each with «استمع».
    for (const c of ['system', 'calm', 'adhan']) await expect(alerts.getByTestId(`alert-sound-${c}-listen`)).toBeVisible()
    // Fajr: the seven choices, «استمع» beside the five that make a sound, none beside vibrate and silent.
    // (the muezzin's choice below is a radio too: the seven are the sound rows)
    await expect(panel.locator('.sound-rows').first().getByRole('radio')).toHaveCount(7)
    for (const m of ['system', 'full', 'short', 'calm', 'spoken']) await expect(panel.getByTestId(`adhan-fajr-mode-${m}-listen`)).toBeVisible()
    for (const m of ['vibrate', 'silent']) await expect(panel.getByTestId(`adhan-fajr-mode-${m}-listen`)).toHaveCount(0)
    // Decision 411 item 1 (Talal 1 Dec 03:03): Fajr's short choice is «مطلع أذان الفجر»; the other prayers keep «مطلع الأذان».
    const OPENING = { ar: ['مطلع أذان الفجر', 'مطلع الأذان'], en: ['Opening of the Fajr adhan', 'Opening of the adhan'] }[lang]
    // add275: the Fajr clip is named by the adhan's own words, in Arabic letters in every language
    await expect(panel.getByTestId('adhan-fajr-mode-short')).toContainText('الصلاة خير من النوم')
    await sec.getByTestId('adhan-dhuhr').click()
    await expect(sec.getByTestId('adhan-dhuhr-mode-short')).toContainText(OPENING[1])
    await expect(sec.getByTestId('adhan-dhuhr-mode-short')).not.toContainText('الصلاة خير من النوم')
    await sec.getByTestId('adhan-fajr').click()
    // Every «استمع» is at least 44 px to touch, and nothing is wider than the screen.
    for (const b of await page.locator('.sound-listen').all()) {
      const box = (await b.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.width).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

    // Fajr's clip: its own file with «الصلاة خير من النوم»; a second tap stops it.
    const short = panel.getByTestId('adhan-fajr-mode-short-listen')
    await short.click()
    await expect(short).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(async () => (await previews(page)).at(-1)?.name).toBe(CARRIED['adhan-fajr-short'])
    await short.click()
    await expect(short).toHaveAttribute('aria-pressed', 'false')
    // Fajr's full adhan: the carried Fajr adhan, whole.
    await panel.getByTestId('adhan-fajr-mode-full-listen').click()
    await expect.poll(async () => (await previews(page)).at(-1)?.name).toBe(CARRIED['adhan-alarm-fajr'])
    // The calm tone and the phone's sound: native, and one sound at a time (the full adhan's button is no longer pressed).
    await panel.getByTestId('adhan-fajr-mode-calm-listen').click()
    await expect.poll(async () => (await previews(page)).at(-1)?.calm).toBe(true)
    await expect(panel.getByTestId('adhan-fajr-mode-full-listen')).toHaveAttribute('aria-pressed', 'false')
    await alerts.getByTestId('alert-sound-system-listen').click()
    await expect.poll(async () => (await previews(page)).at(-1)?.system).toBe(true)
    // The regular opening from «صوت تنبيه الصلاة».
    await alerts.getByTestId('alert-sound-adhan-listen').click()
    await expect.poll(async () => (await previews(page)).at(-1)?.name).toBe(CARRIED['adhan-short'])
    if (SHOTS) await page.locator('.adhan-prayer').first().screenshot({ path: `${SHOTS}/after-fajr-panel-playing-${lang}.png` })
  })
}
