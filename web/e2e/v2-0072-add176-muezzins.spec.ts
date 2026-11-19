// Add-on 0072-add176 §٢: every complete muezzin × each of the five prayers, as the iPhone app does it (the web app with
// Capacitor's platform set to «ios» and the app's plugins answered here, as e2e/v2-0072-adhan-settings.spec.ts does):
//   - the right file is fetched: Fajr the muezzin's own Fajr recording (with «الصلاة خير من النوم»), the four his ordinary
//     one; «مطلع الأذان» its clip, «الأذان كاملًا» also its alarm file;
//   - its fingerprint is the manifest's (the SHA-256 handed to AlertSounds.prepare, and the hash in the local name);
//   - the prayer's notification carries that file and the prayer's own name.
// A complete muezzin is read from the server's manifest: approved clips and full files for all five prayers. Heavy (one
// app load per pair): runs in the heavy slot, not by the light agents.
//   BASE_URL=http://localhost:4141 npx playwright test e2e/v2-0072-add176-muezzins.spec.ts --project mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'

type File = { path: string; sha256: string; seconds: number }
type Entry = { id: string; approved: boolean; files: { ios?: File; android?: File } }
const MANIFEST = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../public/sounds/manifest.json'), 'utf8')) as { v: 1; sounds: Entry[] }

const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
type Prayer = (typeof PRAYERS)[number]
const NAME_AR: Record<Prayer, string> = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }
const PLACE_AR: Record<string, string> = { doha: 'الدوحة', egypt: 'مصر' }

// The ids as web/src/native/adhan-sound.ts names them (Doha's those of 1.1–1.2; another muezzin's after two hyphens).
const fajrPart = (p: Prayer) => (p === 'fajr' ? 'fajr-' : '')
const shortId = (p: Prayer, z: string) => (z === 'doha' ? `adhan-${fajrPart(p)}short` : `adhan-${fajrPart(p)}short--${z}`)
const fullId = (p: Prayer, z: string) => (z === 'doha' ? `adhan-full-${p}` : `adhan-${fajrPart(p)}full--${z}`)
const alarmId = (p: Prayer, z: string) => (z === 'doha' ? `adhan-alarm-${p}` : `adhan-${fajrPart(p)}alarm--${z}`)
const entry = (id: string) => MANIFEST.sounds.find((s) => s.id === id && s.approved && s.files.ios)
const complete = (z: string) => PRAYERS.every((p) => entry(shortId(p, z)) && entry(fullId(p, z)) && entry(alarmId(p, z)))
const MUEZZINS = ['doha', ...new Set(MANIFEST.sounds.map((s) => /--([a-z]{3,12})$/.exec(s.id)?.[1]).filter((x): x is string => !!x))].filter(complete)
const localName = (id: string, f: File) => `muslim-${id}-${f.sha256.slice(0, 12)}${f.path.slice(f.path.lastIndexOf('.'))}`

type Call = { plugin: string; method: string; options: { id?: string; url?: string; sha256?: string; name?: string; notifications?: { title: string; body: string; sound?: string; extra: { kind: string } }[] } }

async function asIosApp(page: Page) {
  await pastWelcome(page)
  await page.addInitScript(() => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false }))
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    // The five bells on, and the sound sheet already answered (add-on 0072-add172 §٣), so the settings open directly.
    localStorage.setItem('muslim.push.v1', JSON.stringify({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false }))
    localStorage.setItem('muslim.alertSound.v1', JSON.stringify({ prayer: 'system', asked: true }))
    const calls: unknown[] = []
    ;(window as unknown as { __calls: unknown[] }).__calls = calls
    const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
      AlertSounds: {
        status: () => ({ ready: {} }),
        prepare: () => ({ ok: true }),
        channels: () => ({ ready: {} }),
        timeSensitive: () => ({ setting: 'notSupported' }),
        voices: () => ({ voices: [] }),
        preview: () => ({ ok: true }),
        stopPreview: () => ({}),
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
  })
  await page.route('**/sounds/manifest.json', (r) => r.fulfill({ json: MANIFEST }))
}

const calls = (page: Page) => page.evaluate(() => (window as unknown as { __calls: unknown[] }).__calls) as Promise<Call[]>

test('two complete muezzins at least (add-on 0072-add176 §٢: 1.3 is not built with fewer)', () => {
  expect(MUEZZINS.length).toBeGreaterThanOrEqual(2)
})

for (const z of MUEZZINS) {
  for (const p of PRAYERS) {
    for (const mode of ['short', 'full'] as const) {
      test(`${z} × ${p} (${mode}): the right file, its fingerprint, the notification`, async ({ page }) => {
        await asIosApp(page)
        await page.goto('/')
        await page.getByRole('button', { name: 'الإعدادات' }).first().click()
        const sec = page.getByTestId('adhan-settings')
        await sec.getByTestId(`adhan-${p}`).click()
        const panel = sec.getByTestId(`adhan-${p}-panel`)
        await panel.getByTestId(`adhan-${p}-mode-${mode}`).click()
        const pick = panel.getByTestId(`adhan-${p}-muezzin-${z}`)
        await expect(pick).toHaveText(PLACE_AR[z] ?? z)
        await pick.click()
        await expect(pick).toHaveAttribute('aria-checked', 'true')

        // Fetched: the clip, and for the full adhan the alarm file; Fajr's are the muezzin's own Fajr recording.
        const want = [shortId(p, z), ...(mode === 'full' ? [alarmId(p, z)] : [])]
        for (const id of want) {
          const f = entry(id)!.files.ios!
          await expect
            .poll(async () => (await calls(page)).filter((c) => c.plugin === 'AlertSounds' && c.method === 'prepare' && c.options.id === id).map((c) => [c.options.url?.endsWith(f.path), c.options.sha256, c.options.name]))
            .toContainEqual([true, f.sha256, localName(id, f)])
        }
        // Never another muezzin's file, and never the other kind (Fajr ↔ the four) for this prayer.
        const other = (await calls(page)).filter((c) => c.plugin === 'AlertSounds' && c.method === 'prepare').map((c) => c.options.id ?? '')
        const wrongKind = p === 'fajr' ? other.filter((id) => id === shortId('dhuhr', z) || id === alarmId('dhuhr', z)) : other.filter((id) => id === shortId('fajr', z) || id === alarmId('fajr', z))
        expect(wrongKind).toEqual([])

        // The notification of this prayer rings the clip (no alarm here: AlarmKit answers unsupported, so the full adhan
        // falls back to its clip in the notification), titled with the prayer's name.
        const clip = entry(shortId(p, z))!.files.ios!
        await expect
          .poll(async () => {
            const s = (await calls(page)).filter((c) => c.plugin === 'LocalNotifications' && c.method === 'schedule').pop()
            const n = s?.options.notifications?.find((x) => x.extra.kind === p)
            return n ? { sound: n.sound, named: `${n.title} ${n.body}`.includes(NAME_AR[p]) } : null
          })
          .toEqual({ sound: localName(shortId(p, z), clip), named: true })
      })
    }
  }
}
