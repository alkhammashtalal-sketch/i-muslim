// Add-ons 0072-add161 §١ and 0072-add163 §٣: «لكل صلاة صوتها» in the settings, as the iPhone app shows it (the web app
// with Capacitor's platform set to «ios» and the app's plugins answered here, as e2e/v2-0072-alerts.spec.ts does), in
// Arabic, English and Urdu at 390 px. Shots in ADHAN_SHOTS when it is given.
//   BASE_URL=http://localhost:4141 ADHAN_SHOTS=<dir> npx playwright test e2e/v2-0072-adhan-settings.spec.ts --project mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'
import { openSettings } from './helpers/look'
import { rawControls } from './helpers/raw-controls'

const SHOTS = process.env.ADHAN_SHOTS ?? ''
const MANIFEST = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../public/sounds/manifest.json'), 'utf8'))

async function asIosApp(page: Page, lang: string) {
  await pastWelcome(page)
  await page.addInitScript((l) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
    // A city chosen, as the iqama reminder (like every reminder) needs one.
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    const calls: { plugin: string; method: string; options: unknown; result: unknown }[] = []
    ;(window as unknown as { __calls: typeof calls }).__calls = calls
    const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
      AlertSounds: {
        status: () => ({ ready: {} }),
        prepare: () => ({ ok: true }),
        channels: () => ({ ready: {} }),
        timeSensitive: () => ({ setting: 'notSupported' }),
        voices: () => ({ voices: [{ id: 'v1', name: 'Maged', lang: 'ar-SA', gender: 'male', quality: 'default' }] }),
        synthesize: () => ({ ok: true, name: 'muslim-spoken-dhuhr-ar-aaaaaaaaaaaa.caf' }),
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
      // The iPhone's plan (alert-plan-ios.ts, AlertPlan.swift; b76322bcd, 7 Dec): a tap's whole set in one apply. Without
      // it the proxy throws UNIMPLEMENTED, applyLocal returns 'error' and the switch springs back.
      AlertPlan: {
        apply: (o) => {
          // as AlertPlan.swift's `wanted` (153-155): an entry without a whole, non-negative numeric id or without a
          // numeric extra.at is refused, never added
          const ns = (o as { notifications: { id?: unknown; extra?: { at?: unknown } }[] }).notifications
          const ok = ns.filter((n) => typeof n.id === 'number' && Number.isInteger(n.id) && n.id >= 0 && !!n.extra && typeof n.extra === 'object' && typeof n.extra.at === 'number' && Number.isFinite(n.extra.at))
          return { added: ok.length, removed: 0, kept: 0, dropped: 0, migrated: 0, silenced: 0, refused: ns.length - ok.length }
        },
        log: () => ({ text: '', count: 0 }),
        late: () => ({ count: 0, maxSec: 0 }),
      },
      WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
    }
    const w = window as unknown as Record<string, unknown>
    w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
    w.Capacitor = {
      PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
      nativePromise: async (plugin: string, method: string, options: unknown) => {
        const result = answers[plugin]?.[method]?.(options) ?? {}
        calls.push({ plugin, method, options, result })
        return result
      },
      nativeCallback: () => 'cb',
    }
  }, lang)
  await page.route('**/sounds/manifest.json', (r) => r.fulfill({ json: MANIFEST }))
}

const L = {
  ar: { settings: 'الإعدادات', section: 'لكل صلاة صوتها', dhuhr: 'الظهر', system: 'صوت النظام', short: 'مطلع الأذان', full: 'الأذان كاملًا', doha: 'الدوحة', fallback: 'يُسمع مطلع الأذان في التنبيه، والأذان كاملًا داخل التطبيق.', iqama: 'تذكير الإقامة' },
  en: { settings: 'Settings', section: 'A sound for each prayer', dhuhr: 'Dhuhr', system: 'System sound', short: 'Opening of the adhan', full: 'Full adhan', doha: 'Doha', fallback: 'The opening of the adhan plays in the alert, and the full adhan inside the app.', iqama: 'Iqama reminder' },
  ur: { settings: 'ترتیبات', section: 'ہر نماز کی اپنی آواز', dhuhr: 'ظہر', system: 'سسٹم کی آواز', short: 'اذان کا آغاز', full: 'مکمل اذان', doha: 'دوحہ', fallback: 'اطلاع میں اذان کا آغاز سنائی دیتا ہے، اور مکمل اذان ایپ کے اندر۔', iqama: 'اقامت کی یاد دہانی' },
} as const
/** Fajr's clip by its words, Arabic in every language (add275; adhan-strings.ts tathwibLabel). */
const TATHWIB = 'الصلاة خير من النوم'

for (const lang of ['ar', 'en', 'ur'] as const) {
  const t = L[lang]
  test(`«لكل صلاة صوتها»: a fresh install’s defaults, a prayer’s own choice stored, the iqama reminder (${lang}, 390)`, async ({ page }) => {
    await asIosApp(page, lang)
    await page.goto('/')
    await openSettings(page)
    const sec = page.getByTestId('adhan-settings')
    await expect(sec).toBeVisible()
    await expect(sec.getByText(t.section, { exact: true })).toBeVisible()
    // The five prayers on a fresh install, nothing stored: the adhan, since «الأذان يُسمع دائمًا» is on by default (add284,
    // Talal 4 Dec 18:43: «الأذان دائمًا… إلا لو المستخدم دخل في الإعدادات ولغى»), so the old «صوت النظام» reads as the
    // opening of the adhan (adhan-prefs.ts modeFor): Fajr its «الصلاة خير من النوم», the four «مطلع الأذان».
    for (const p of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
      await expect(sec.getByTestId(`adhan-${p}`)).toHaveAttribute('aria-expanded', 'false')
      await expect(sec.getByTestId(`adhan-${p}`)).toContainText(p === 'fajr' ? TATHWIB : t.short)
    }
    expect(await page.evaluate(() => localStorage.getItem('muslim.adhan.v1'))).toBeNull()
    if (SHOTS) await sec.screenshot({ path: `${SHOTS}/adhan-settings-${lang}.png` })

    // Dhuhr opened: the seven choices, the opening of the adhan checked, so the muezzins listed under them (as for any
    // adhan choice); the full adhan chosen.
    await sec.getByTestId('adhan-dhuhr').click()
    const panel = sec.getByTestId('adhan-dhuhr-panel')
    await expect(panel.locator('[role=radio][data-testid^="adhan-dhuhr-mode-"]')).toHaveCount(7)
    await expect(panel.getByTestId('adhan-dhuhr-muezzins')).toBeVisible()
    await expect(panel.getByRole('radio', { name: t.short, exact: true })).toHaveAttribute('aria-checked', 'true')
    await expect(panel.getByRole('radio', { name: t.system, exact: true })).toHaveAttribute('aria-checked', 'false')
    await panel.getByRole('radio', { name: t.full, exact: true }).click()
    await expect(panel.getByRole('radio', { name: t.full, exact: true })).toHaveAttribute('aria-checked', 'true')
    await expect(panel.getByRole('radio', { name: t.doha, exact: true })).toHaveAttribute('aria-checked', 'true')
    await expect(panel.getByText(t.fallback)).toBeVisible()
    // add267 §3: «استمع» beside each choice that makes a sound.
    await expect(panel.getByTestId('adhan-dhuhr-mode-full-listen')).toBeVisible()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('muslim.adhan.v1'))).toBe(JSON.stringify({ modes: { dhuhr: 'full' } }))
    // The other four untouched.
    await expect(sec.getByTestId('adhan-asr')).toContainText(t.short)
    if (SHOTS) await sec.screenshot({ path: `${SHOTS}/adhan-dhuhr-full-${lang}.png` })

    // The iqama reminder: off, then on with each prayer's minutes.
    const iq = sec.getByRole('switch', { name: t.iqama })
    await expect(iq).toHaveAttribute('aria-checked', 'false')
    await iq.click()
    await expect(iq).toHaveAttribute('aria-checked', 'true')
    await expect(sec.locator('select.adhan-select')).toHaveCount(5)
    // The tap's plan reached the iPhone's native side (AlertPlan.apply): the five prayers' iqama reminders, each with its
    // own time in its extra; nothing through the plugin's schedule.
    type Note = { schedule: { at: Date | string }; extra: { kind: string; at?: number } }
    const applied = () =>
      page.evaluate(() => (window as unknown as { __calls: { plugin: string; method: string; options: { notifications: Note[] } }[] }).__calls.filter((c) => c.plugin === 'AlertPlan' && c.method === 'apply').map((c) => c.options.notifications))
    await expect.poll(async () => [...new Set(((await applied()).at(-1) ?? []).map((n) => n.extra.kind).filter((k) => k.startsWith('iq')))].sort()).toEqual(['iqAsr', 'iqDhuhr', 'iqFajr', 'iqIsha', 'iqMaghrib'])
    for (const n of ((await applied()).at(-1) ?? []).filter((x) => x.extra.kind.startsWith('iq'))) expect(n.extra.at, n.extra.kind).toBe(new Date(n.schedule.at).getTime())
    expect(await page.evaluate(() => (window as unknown as { __calls: { plugin: string; method: string }[] }).__calls.filter((c) => c.plugin === 'LocalNotifications' && c.method === 'schedule').length)).toBe(0)
    // nothing the native side would refuse (AlertPlan.swift `wanted`: a whole numeric id and extra.at), in any apply
    const refused = await page.evaluate(() => (window as unknown as { __calls: { plugin: string; method: string; result: { refused?: number } }[] }).__calls.filter((c) => c.plugin === 'AlertPlan' && c.method === 'apply').map((c) => c.result.refused))
    expect(refused.length).toBeGreaterThan(0)
    expect(refused.every((r) => r === 0), JSON.stringify(refused)).toBe(true)
    if (SHOTS) await sec.screenshot({ path: `${SHOTS}/adhan-iqama-${lang}.png` })

    // The iqama's five list boxes in the app's own look, as every control here (final-review-1224 أ4.2).
    await expect(sec.locator('select.adhan-select').first()).toBeVisible()
    expect(await page.evaluate(rawControls)).toEqual([])

    // Nothing wider than the screen, and every label and hint 12 px from the card's edges.
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(wide).toBeLessThanOrEqual(0)
    const tight = await sec.evaluate((g) => {
      const box = g.getBoundingClientRect()
      const out: string[] = []
      for (const el of g.querySelectorAll<HTMLElement>('.row-label, .v2-set-hint')) {
        const r = el.getBoundingClientRect()
        if (r.width === 0) continue
        if (r.left - box.left < 12 || box.right - r.right < 12) out.push(`${el.textContent?.slice(0, 30)}: ${Math.round(r.left - box.left)}/${Math.round(box.right - r.right)}`)
      }
      return out
    })
    expect(tight).toEqual([])
  })
}
