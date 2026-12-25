// A prayer's bell turned off inside the app, the app closed and not opened again (DELIVERY-1.4 1.27, found by w1 on the iPhone; the
// coordinator, 25 December): on iOS 26 its AlarmKit alarm stayed until the next open and rang. Here the page is the app's own (push.ts
// tapBell, device.ts, notify.ts) over the real @capacitor/core, and the phone behind `nativePromise` keeps what AlarmKit would hold as the
// native side makes it (AdhanAlarm.swift: the alarms of the prayers last configured, at the times of the widgets' file). The iPhone's own
// Swift runs the same in the fake clock (fakeclock-72h-140.test.ts, B1).
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type O = Record<string, any>
type Alarm = { prayer: string; at: number; sound: string }
const phone = vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size } },
  })
  const g = globalThis as O
  if (typeof g.window === 'undefined') g.window = Object.assign(new EventTarget(), { location: { origin: 'capacitor://localhost', href: 'capacitor://localhost/' } })
  g.fetch = (async () => {
    throw new Error('no network in this test')
  }) as typeof fetch
  const s = {
    store,
    /** iOS 26 with alarms allowed; false: iOS 18. */
    ios26: true,
    bundled: {} as Record<string, string>,
    file: null as string | null,
    /** AdhanAlarmConfig.Saved: each prayer the alarm rings, and its clip. */
    adhan: {} as Record<string, string>,
    /** The suhoor's days and the goals' alarms, as last given. */
    suhoor: [] as O[],
    goals: [] as O[],
    /** The notifications pending (AlertPlan.apply hands over the whole set). */
    pending: [] as O[],
    calls: [] as string[],
  }
  const native: Record<string, Record<string, (o: O) => unknown>> = {
    LocalNotifications: { checkPermissions: () => ({ display: 'granted' }), requestPermissions: () => ({ display: 'granted' }), getPending: () => ({ notifications: [] }), registerActionTypes: () => ({}) },
    AlertPlan: { apply: (o) => ((s.pending = o.notifications ?? []), { added: 0, removed: 0, kept: 0, dropped: 0, migrated: 0, silenced: 0, refused: 0 }) },
    AdhanAlarm: {
      available: () => ({ supported: s.ios26, auth: s.ios26 ? 'authorized' : 'notDetermined', scheduled: 0 }),
      configure: (o) => {
        if (!s.ios26) return { ok: false, error: 'unsupported', scheduled: 0 }
        s.adhan = Object.fromEntries((o.prayers ?? []).map((p: O) => [p.prayer, p.sound]))
        return { ok: true, scheduled: 0 }
      },
    },
    FajrAlarm: { available: () => ({ supported: s.ios26, auth: 'authorized', on: false, scheduled: 0 }) },
    SuhoorAlarm: { available: () => ({ supported: s.ios26, auth: s.ios26 ? 'authorized' : 'notDetermined', scheduled: 0 }), configure: (o) => ((s.suhoor = o.slots ?? []), { ok: true, scheduled: 0 }), lastStop: () => ({ at: null }) },
    GoalReminders: { configure: () => ({}), store: () => ({ scheduled: 0 }), setAlarms: (o) => ((s.goals = o.items ?? []), { ids: s.ios26 ? s.goals.map((i) => i.id) : [] }), alarmStatus: () => ({ supported: s.ios26, auth: s.ios26 ? 'authorized' : 'notDetermined' }), takeInbox: () => ({ marks: [] }), exactStatus: () => ({ exact: false }) },
    WidgetBridge: { read: () => ({ json: s.file }), write: (o) => ((s.file = String(o.json)), {}) },
    AlertSounds: { status: () => ({ ready: {}, bundled: s.bundled }), prepare: () => ({ ok: false }), timeSensitive: () => ({ setting: 'enabled' }) },
    PrayerActions: { configure: () => ({}), takeInbox: () => ({ marks: [] }), cancelReminder: () => ({}) },
  }
  g.webkit = { messageHandlers: { bridge: { postMessage() {} } } }
  g.Capacitor = {
    PluginHeaders: Object.entries(native).map(([name, m]) => ({ name, methods: Object.keys(m).map((k) => ({ name: k, rtype: 'promise' })) })),
    nativePromise: async (plugin: string, method: string, options?: O) => {
      const f = native[plugin]?.[method]
      if (!f) throw Object.assign(new Error(`${plugin}.${method}: not answered by this phone`), { code: 'UNIMPLEMENTED' })
      s.calls.push(`${plugin}.${method}`)
      return f(options ?? {})
    },
    nativeCallback: () => 'x',
  }
  return s
})

const { BUNDLED_SOUNDS } = await import('../../web/src/native/alert-sounds')
const device = await import('../../web/src/native/device')
const push = await import('../../web/src/v2/daily/push')
const A = await import('../../web/src/native/adhan-prefs')
const location = await import('../../web/src/daily/location')
const widgets = await import('../../web/src/native/widget-data')

const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' } as never
const CTX = { place: RIYADH, method: 'UmmAlQura', asr: 'shafi', lang: 'ar' } as never
/** What AlarmKit holds: the prayers configured, at every time ahead the widgets' file has (PrayerPlan.prayerSlots). */
const held = (): Alarm[] => {
  const days = (JSON.parse(phone.file ?? '{"days":[]}') as { days: { times: { key: string; at: number }[] }[] }).days
  return days.flatMap((d) => d.times.filter((t) => phone.adhan[t.key] && t.at > Date.now()).map((t) => ({ prayer: t.key, at: t.at, sound: phone.adhan[t.key] })))
}
const of = (prayer: string) => held().filter((a) => a.prayer === prayer)
const rest = (prayer: string) => held().filter((a) => a.prayer !== prayer)
const notified = (kind: string) => phone.pending.filter((n) => n.extra?.kind === kind)
/** The app opened with the five bells on, «منبّه السحور» on for Mondays and Thursdays. */
async function opened(ios26 = true) {
  phone.ios26 = ios26
  push.savePushPrefs({ bells: [...FIVE], ward: false })
  await device.applySuhoor({ on: true, minutes: 45, monThu: true, white: false, sound: 'default', days: [] } as never, 'ar')
  // as NativeDevice.tsx at every open: the plan and the widgets' file
  await Promise.all([device.rescheduleAlerts('ar'), widgets.syncWidgets()])
  await widgets.syncWidgets()
  phone.calls.length = 0
}

beforeEach(() => {
  phone.store.clear()
  Object.assign(phone, { file: null, adhan: {}, suhoor: [], goals: [], pending: [], ios26: true, bundled: BUNDLED_SOUNDS.ios })
  location.savePlace(RIYADH)
  phone.store.set('muslim.alertSound.v1', JSON.stringify({ prayer: 'adhan' }))
})

describe('a bell turned off in the app, iOS 26', () => {
  it('Asr: what stays in AlarmKit once the tap has answered, with no open after it: nothing of Asr; the other prayers and the suhoor as they were', async () => {
    await opened()
    expect(of('asr').length).toBeGreaterThan(3)
    const [others, suhoor] = [rest('asr'), JSON.stringify(phone.suhoor)]
    expect([new Set(others.map((a) => a.prayer)).size, phone.suhoor.length > 0]).toEqual([4, true])
    const { r } = await push.tapBell('asr', CTX)
    // the app is closed here
    expect(r).toBe('ok')
    expect(of('asr')).toEqual([])
    expect(notified('asr')).toEqual([])
    expect(rest('asr')).toEqual(others)
    expect(JSON.stringify(phone.suhoor)).toBe(suhoor)
    expect(FIVE.filter((p) => notified(p).length)).toEqual(['fajr', 'dhuhr', 'maghrib', 'isha'])
  })
  it('turned on again: its alarms are back as they were, set before the notifications that go quiet beside them, and the tap waits for no other write', async () => {
    await opened()
    const before = held()
    await push.tapBell('asr', CTX)
    phone.calls.length = 0
    expect((await push.tapBell('asr', CTX)).r).toBe('ok')
    expect(held()).toEqual(before)
    expect(notified('asr').length).toBeGreaterThan(3)
    const at = (c: string) => phone.calls.lastIndexOf(c)
    expect(at('AdhanAlarm.configure')).toBeGreaterThan(-1)
    expect(at('AdhanAlarm.configure')).toBeLessThan(at('AlertPlan.apply'))
    // the times are the open's: the switch does not wait for the widgets' file to be written again
    expect(phone.calls).not.toContain('WidgetBridge.write')
  })
  it('two bells by two fast taps, then all of them: each goes with its own tap, and at the end AlarmKit holds no prayer', async () => {
    await opened()
    await Promise.all([push.tapBell('asr', CTX), push.tapBell('isha', CTX)])
    expect([...new Set(held().map((a) => a.prayer))].sort()).toEqual(['dhuhr', 'fajr', 'maghrib'])
    for (const p of ['fajr', 'dhuhr', 'maghrib'] as const) await push.tapBell(p, CTX)
    expect([held(), push.loadPushPrefs().bells, FIVE.flatMap(notified)]).toEqual([[], [], []])
    expect(phone.suhoor.length).toBeGreaterThan(0)
  })
  it('the sound of Asr changed to the calm tone or to none, and back to the adhan: its alarm goes and comes the same way', async () => {
    await opened()
    const before = held()
    for (const how of ['calm', 'none'] as const) {
      await device.applyAdhanPrefs(A.withSimple(A.loadAdhanPrefs(), 'adhan', 'asr', how), 'ar')
      expect([how, of('asr'), rest('asr')]).toEqual([how, [], before.filter((a) => a.prayer !== 'asr')])
      // the bell is on: its notification comes, calm or with no sound
      expect(notified('asr').length, how).toBeGreaterThan(3)
      await device.applyAdhanPrefs(A.withSimple(A.loadAdhanPrefs(), 'adhan', 'asr', 'adhan'), 'ar')
      expect(held(), how).toEqual(before)
    }
  })
  it('«الأذان يُسمع دائمًا» off, and the full adhan chosen for Asr: that alarm goes with the bell too', async () => {
    const p = A.loadAdhanPrefs()
    A.saveAdhanPrefs({ ...p, always: false, modes: { ...p.modes, asr: 'full' } })
    await opened()
    expect([...new Set(held().map((a) => a.prayer))]).toEqual(['asr'])
    await push.tapBell('asr', CTX)
    expect(held()).toEqual([])
  })
})

describe('before iOS 26', () => {
  it('no alarm to take away: the notifications are the plan of the bells left, as they were', async () => {
    await opened(false)
    expect(held()).toEqual([])
    const before = phone.pending.filter((n) => n.extra?.kind !== 'asr').map((n) => n.id)
    await push.tapBell('asr', CTX)
    expect([held(), notified('asr')]).toEqual([[], []])
    for (const id of before) expect(phone.pending.map((n) => n.id)).toContain(id)
  })
})

describe('the iPhone’s own renewal (AdhanAlarm.swift renewNow)', () => {
  it('an alarm that rings now, or within the minute, stays only while its prayer is chosen', () => {
    const swift = fs.readFileSync(path.resolve(import.meta.dirname, '../../web/ios/App/App/AdhanAlarm.swift'), 'utf8')
    // by the person's choice (Saved.sounds), so a sound's file away for a moment never cuts an adhan that is ringing
    expect(swift).toContain('let chosen = cfg.sounds[PrayerPlan.adhanPrayer(a.id) ?? ""] != nil')
    expect(swift.match(/PrayerPlan\.isDue\(/g)).toHaveLength(1)
    expect(swift).toContain('due: chosen && PrayerPlan.isDue(fixed: fixed, alerting: a.state == .alerting, now: nowMs)')
  })
})
