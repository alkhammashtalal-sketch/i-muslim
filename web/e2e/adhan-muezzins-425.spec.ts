import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'
import { openSettings } from './helpers/look'

const SHOTS = process.env.ADHAN_SHOTS ?? ''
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


// Decision 425 (Talal 1 Dec 15:32): the muezzins as a list like the reciters': medallion, name, mosque, «استمع»; Doha
// first and checked by default; Hakim under «الأذان كاملًا» alone. As the iPhone app (Capacitor's platform «ios»), at 390.
//   BASE_URL=http://localhost:5230 ADHAN_SHOTS=<dir> npx playwright test e2e/adhan-muezzins-425.spec.ts --project mobile
const L = {
  ar: { afifi: 'أحمد عفيفي', hakim: 'محمد ماجد حكيم', madinah: 'المسجد النبوي', makkah: 'المسجد الحرام', doha: 'الدوحة' },
  en: { afifi: 'Ahmed Afifi', hakim: 'Muhammad Majid Hakim', madinah: "The Prophet's Mosque", makkah: 'Al-Masjid al-Haram', doha: 'Doha' },
  ur: { afifi: 'أحمد عفيفي', hakim: 'محمد ماجد حكيم', madinah: 'مسجدِ نبوی', makkah: 'مسجد حرام', doha: 'دوحہ' },
} as const

for (const lang of ['ar', 'en', 'ur'] as const) {
  test(`the muezzins like the reciters: name, mosque, medallion; Hakim for the full adhan only (${lang}, 390)`, async ({ page }) => {
    const t = L[lang]
    await asIosApp(page, lang)
    await page.goto('/')
    await openSettings(page)
    const sec = page.getByTestId('adhan-settings')
    await sec.getByTestId('adhan-fajr').click()
    const panel = sec.getByTestId('adhan-fajr-panel')
    await panel.getByTestId('adhan-fajr-mode-full').click()
    const list = panel.getByTestId('adhan-fajr-muezzins')
    await expect(list.getByRole('radio')).toHaveCount(6)
    await expect(panel.getByTestId('adhan-fajr-muezzin-doha')).toHaveAttribute('aria-checked', 'true')
    await expect(panel.getByTestId('adhan-fajr-muezzin-doha')).toContainText(t.doha)
    await expect(panel.getByTestId('adhan-fajr-muezzin-afifi')).toContainText(t.afifi)
    await expect(panel.getByTestId('adhan-fajr-muezzin-afifi')).toContainText(t.madinah)
    await expect(panel.getByTestId('adhan-fajr-muezzin-daghriri')).toContainText(t.makkah)
    await expect(panel.getByTestId('adhan-fajr-muezzin-hakim')).toContainText(t.hakim)
    await expect(panel.locator('.muezzin-pick .rd-avatar[data-initial]')).toHaveCount(6)
    for (const b of await list.locator('.muezzin-pick, .sound-listen').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    await panel.getByTestId('adhan-fajr-muezzin-afifi').click()
    await expect(panel.getByTestId('adhan-fajr-muezzin-afifi')).toHaveAttribute('aria-checked', 'true')
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.adhan.v1') ?? '{}').muezzin?.fajr)).toBe('afifi')
    await page.waitForTimeout(300)
    if (SHOTS) {
      await panel.scrollIntoViewIfNeeded()
      await panel.screenshot({ path: `${SHOTS}/muezzins-full-${lang}.png` })
    }
    // «الصلاة خير من النوم» (add275): Hakim is offered too, his first tathwib carried as his Fajr clip.
    await panel.getByTestId('adhan-fajr-mode-short').click()
    await expect(list.getByRole('radio')).toHaveCount(6)
    await expect(panel.getByTestId('adhan-fajr-muezzin-hakim')).toHaveCount(1)
    if (SHOTS) await panel.screenshot({ path: `${SHOTS}/muezzins-short-${lang}.png` })
  })
}
