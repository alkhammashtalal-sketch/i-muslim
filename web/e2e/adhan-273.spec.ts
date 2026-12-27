import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'
import { openSettings } from './helpers/look'

// Add-on 0072-add273 (the adhan crisis of the published 1.3.1): the three faults as the iPhone app shows them (the web
// build with Capacitor's platform «ios» and every native call answered here, as adhan-muezzins-425.spec.ts does).
//   (a) «الأذان كاملًا» with AlarmKit allowed: every prayer's notification still carries its clip (build 34: none).
//   (b) Fajr's «استمع» plays a Fajr file with «الصلاة خير من النوم»: his Fajr clip, or his full Fajr adhan.
//   (c) The muezzin list is at the top of the adhan settings under the default «صوت النظام», and a choice holds for
//       the five prayers and for the adhan button of the times page.
//   BASE_URL=http://localhost:<port> ADHAN_SHOTS=<dir> npx playwright test e2e/adhan-273.spec.ts --project mobile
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
const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
type Call = { plugin: string; method: string; options: Record<string, unknown>; result?: Record<string, unknown> }

/** `sound`: the old single setting («system» by default, as a fresh 1.3.1 and an untouched 1.2 have it); `adhan`: the
 *  per-prayer settings stored; `alarm`: AlarmKit allowed (iOS 26). */
async function asIosApp(page: Page, lang: string, o: { sound?: string; adhan?: unknown; alarm?: boolean } = {}) {
  await pastWelcome(page)
  await page.addInitScript(
    ({ l, carried, sound, adhan, alarm }) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      localStorage.setItem('muslim.alertSound.v1', JSON.stringify({ prayer: sound, asked: true }))
      if (adhan && !localStorage.getItem('muslim.adhan.v1')) localStorage.setItem('muslim.adhan.v1', JSON.stringify(adhan))
      if (!localStorage.getItem('muslim.push.v1')) localStorage.setItem('muslim.push.v1', JSON.stringify({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false }))
      const calls: { plugin: string; method: string; options: unknown; result: unknown }[] = []
      ;(window as unknown as { __calls: typeof calls }).__calls = calls
      const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
        AlertSounds: {
          status: () => ({ ready: {}, bundled: carried }),
          prepare: () => ({ ok: false }),
          channels: () => ({ ready: {} }),
          timeSensitive: () => ({ setting: 'notSupported' }),
          voices: () => ({ voices: [] }),
          preview: () => ({ ok: true, seconds: 20 }),
          stopPreview: () => ({}),
          diagnose: () => ({ sound: 'enabled' }),
        },
        AdhanAlarm: {
          available: () => ({ supported: alarm, auth: alarm ? 'authorized' : 'notDetermined', scheduled: 0 }),
          configure: () => ({ ok: alarm, error: alarm ? '' : 'unsupported', scheduled: alarm ? 10 : 0 }),
        },
        FajrAlarm: { available: () => ({ supported: false, auth: 'notDetermined', on: false, scheduled: 0 }) },
        LocalNotifications: {
          checkPermissions: () => ({ display: 'granted' }),
          requestPermissions: () => ({ display: 'granted' }),
          getPending: () => ({ notifications: [] }),
          cancel: () => ({}),
          schedule: (o) => ({ notifications: (o as { notifications: { id: number }[] }).notifications.map((n) => ({ id: n.id })) }),
          checkExactNotificationSetting: () => ({ exact_alarm: 'denied' }),
        },
        // The iPhone's plan (alert-plan-ios.ts, AlertPlan.swift; b76322bcd, 7 Dec): the whole set in one apply. Its log and
        // late count for «فحص الأذان». Without it the proxy throws UNIMPLEMENTED and no notification is planned.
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
    },
    { l: lang, carried: CARRIED, sound: o.sound ?? 'system', adhan: o.adhan ?? null, alarm: !!o.alarm },
  )
  await page.route('**/sounds/manifest.json', (r) => r.fulfill({ json: MANIFEST }))
}
const calls = (page: Page) => page.evaluate(() => (window as unknown as { __calls: Call[] }).__calls)
const previews = async (page: Page) => (await calls(page)).filter((c) => c.plugin === 'AlertSounds' && c.method === 'preview').map((c) => c.options)

test('(a) «الأذان كاملًا» with AlarmKit allowed: every prayer’s notification carries its clip, Fajr the tathwib clip', async ({ page }) => {
  await asIosApp(page, 'ar', { sound: 'adhan', adhan: { modes: Object.fromEntries(FIVE.map((p) => [p, 'full'])) }, alarm: true })
  await page.goto('/today/times')
  // On the iPhone the whole plan goes to AlertPlan.apply (alert-plan-ios.ts, since b76322bcd on 7 Dec), never to the
  // plugin's schedule, whose dates drift (the Fajr adhan 67 minutes late in build 41).
  await expect.poll(async () => (await calls(page)).filter((c) => c.plugin === 'AlertPlan' && c.method === 'apply').length, { timeout: 20_000 }).toBeGreaterThan(0)
  const sched = (await calls(page)).filter((c) => c.plugin === 'AlertPlan' && c.method === 'apply').at(-1)!
  const notes = (sched.options as { notifications: { sound?: string; schedule: { at: Date | string }; extra: { kind: string; at?: number; clip?: string } }[] }).notifications.filter((n) => FIVE.includes(n.extra.kind))
  expect(notes.length).toBeGreaterThanOrEqual(5)
  for (const n of notes) {
    const clip = n.extra.kind === 'fajr' ? CARRIED['adhan-fajr-short'] : CARRIED['adhan-short']
    expect(n.sound, n.extra.kind).toBe(clip)
    // the clip named in its extra too (add284: the native side quiets it beside the alarm), and the alert's own time
    expect(n.extra.clip, n.extra.kind).toBe(clip)
    expect(n.extra.at, n.extra.kind).toBe(new Date(n.schedule.at).getTime())
  }
  expect((await calls(page)).filter((c) => c.plugin === 'LocalNotifications' && c.method === 'schedule')).toEqual([])
  // nothing the native side would refuse (AlertPlan.swift `wanted`: a whole numeric id and extra.at), in any apply
  for (const c of (await calls(page)).filter((c) => c.plugin === 'AlertPlan' && c.method === 'apply')) expect(c.result?.refused).toBe(0)
  // The alarms come with the plan, after the widgets' two writes (device.ts alarmsAfter): waited for, not read at once.
  await expect.poll(async () => (await calls(page)).filter((c) => c.plugin === 'AdhanAlarm' && c.method === 'configure').length, { timeout: 20_000 }).toBeGreaterThan(0)
  const conf = (await calls(page)).filter((c) => c.plugin === 'AdhanAlarm' && c.method === 'configure').at(-1)!
  // add275: a Fajr saved as the whole adhan moves to its «الصلاة خير من النوم» once. add284 («الأذان يُسمع دائمًا»,
  // on by default): every prayer that rings the adhan is an AlarmKit alarm with its carried clip, so the five, Fajr with
  // its tathwib clip (never its whole adhan); «منبّه الفجر» on takes Fajr out (worker/test/fajr-double-134.test.ts).
  const items = (conf.options as { prayers: { prayer: string; sound: string }[] }).prayers
  expect(items.map((x) => x.prayer).sort()).toEqual([...FIVE].sort())
  for (const x of items) expect(x.sound, x.prayer).toBe(x.prayer === 'fajr' ? CARRIED['adhan-fajr-short'] : CARRIED['adhan-short'])
})

for (const lang of ['ar', 'en'] as const) {
  test(`(c) the muezzins at the top of the adhan settings under «صوت النظام», each with his adhan and his Fajr (${lang})`, async ({ page }) => {
    await asIosApp(page, lang)
    await page.goto('/')
    await openSettings(page)
    const sec = page.getByTestId('adhan-settings')
    const list = sec.getByTestId('adhan-muezzins')
    await expect(list).toBeVisible()
    await expect(list.getByRole('radio')).toHaveCount(6) // add275: Hakim too, his Fajr clip carried
    await expect(sec.getByTestId('adhan-muezzin-doha')).toHaveAttribute('aria-checked', 'true')
    // to a hundredth of a point: the browser's own halves gave 43.999755859375 for a row of 44 once (52043330431)
    for (const b of await list.locator('.muezzin-pick, .sound-listen').all()) expect(Math.round((await b.boundingBox())!.height * 100) / 100).toBeGreaterThanOrEqual(44)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    if (SHOTS) {
      await list.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await page.screenshot({ path: `${SHOTS}/settings-muezzins-${lang}-390.png` })
    }
    // (b) Doha's Fajr «استمع»: the Fajr clip the app carries, which opens on «الصلاة خير من النوم».
    await sec.getByTestId('adhan-muezzin-doha-fajr').click()
    await expect.poll(async () => (await previews(page)).at(-1)?.name).toBe(CARRIED['adhan-fajr-short'])
    await sec.getByTestId('adhan-muezzin-doha-fajr').click()
    // Khoj for the five: saved for each prayer, marked, and his own Fajr clip for his Fajr «استمع».
    await sec.getByTestId('adhan-muezzin-khoj').click()
    await expect(sec.getByTestId('adhan-muezzin-khoj')).toHaveAttribute('aria-checked', 'true')
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.adhan.v1') ?? '{}').muezzin)).toEqual(Object.fromEntries(FIVE.map((p) => [p, 'khoj'])))
    // under «صوت النظام», picking him turns the five to his opening clip (so the notification rings his voice)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.adhan.v1') ?? '{}').modes)).toEqual(Object.fromEntries(FIVE.map((p) => [p, 'short'])))
    // «الفجر: الأذان كاملًا»: his whole Fajr adhan
    await sec.getByTestId('adhan-fajr-full-listen').click()
    await expect.poll(async () => String((await previews(page)).at(-1)?.url ?? '')).toMatch(/\/sounds\/adhan-fajr-full--khoj\.m4a$/)
    await sec.getByTestId('adhan-fajr-full-listen').click()
    await sec.getByTestId('adhan-muezzin-khoj-fajr').click()
    await expect.poll(async () => (await previews(page)).at(-1)?.name).toBe(CARRIED['adhan-fajr-short--khoj']) // add275: carried
    await sec.getByTestId('adhan-muezzin-khoj-fajr').click()
    await sec.getByTestId('adhan-muezzin-khoj-listen').click()
    await expect.poll(async () => String((await previews(page)).at(-1)?.url ?? '')).toMatch(/\/sounds\/adhan-short--khoj\.caf$/)
    if (SHOTS) {
      await list.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await page.screenshot({ path: `${SHOTS}/settings-muezzins-khoj-${lang}-390.png` })
    }
  })
}

test('(c) the narrowest phone (320): the list fits, nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await asIosApp(page, 'ar')
  await page.goto('/')
  await openSettings(page)
  const list = page.getByTestId('adhan-muezzins')
  await expect(list).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  if (SHOTS) {
    await list.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await page.screenshot({ path: `${SHOTS}/settings-muezzins-ar-320.png` })
  }
})

test('(b)(c) the times page: Fajr’s button plays the chosen muezzin’s own «الصلاة خير من النوم»', async ({ page }) => {
  await asIosApp(page, 'ar', { adhan: { muezzin: Object.fromEntries(FIVE.map((p) => [p, 'afifi'])) } })
  await page.goto('/today/times')
  await page.getByTestId('adhan-fajr').click()
  // add275: «الصلاة خير من النوم» alone, in his voice, from the app; never the whole Fajr adhan
  await expect.poll(async () => (await previews(page)).at(-1)?.name, { timeout: 20_000 }).toBe(CARRIED['adhan-fajr-short--afifi'])
})

test('(b) the times page with Doha: Fajr’s button plays «الصلاة خير من النوم» alone, the clip the app carries (add275)', async ({ page }) => {
  await asIosApp(page, 'ar')
  await page.goto('/today/times')
  await page.getByTestId('adhan-fajr').click()
  await expect.poll(async () => (await previews(page)).at(-1)?.name, { timeout: 20_000 }).toBe(CARRIED['adhan-fajr-short'])
  if (SHOTS) await page.locator('section.dt-rows').screenshot({ path: `${SHOTS}/times-fajr-playing-ar.png` })
})
