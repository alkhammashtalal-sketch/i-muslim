// A phone whose app is not opened (the independent review of 27 Dec, spec/r91/ios.md, 2): before iOS 26, or with the alarms refused, the
// adhan is a notification, and the iPhone keeps 64: a week of a person's reminders. Nothing planned the next, so after a week the adhan
// stopped, and in Ramadan the suhoor. Now each plan hands over what follows it (web/src/native/later-ios.ts) and the background refresh puts the
// nearest into the room left (AlertPlan.swift moonNow). The page here is the app's own (device.ts, notify.ts); the native step is
// SuhoorPlanCore.moonPlan's rule written again (`refresh`), and that rule itself runs on the Mac (swift/suhoor-148-main.swift «closed»).
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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
  // The network: `net` answers each read, or never (a weak one); a read given up (its signal) ends as the system ends it.
  g.fetch = ((url: string, init?: RequestInit) =>
    new Promise<Response>((ok, no) => {
      init?.signal?.addEventListener('abort', () => no(new DOMException('given up', 'AbortError')))
      s.net(String(url)).then(ok, no)
    })) as typeof fetch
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
    /** Whether the notifications are allowed; the plans handed over, and the days the suhoor was told for each offset. */
    allowed: 'granted',
    plans: [] as O[],
    global: null as number | null,
    net: (async () => { throw new Error('no network') }) as (url: string) => Promise<Response>,
  }
  const native: Record<string, Record<string, (o: O) => unknown>> = {
    LocalNotifications: { checkPermissions: () => ({ display: s.allowed }), requestPermissions: () => ({ display: s.allowed }), getPending: () => ({ notifications: [] }), registerActionTypes: () => ({}) },
    AlertPlan: { apply: (o) => (s.plans.push(o), (s.pending = o.notifications ?? []), { added: 0, removed: 0, kept: 0, dropped: 0, migrated: 0, silenced: 0, refused: 0 }) },
    AdhanAlarm: {
      available: () => ({ supported: s.ios26, auth: s.ios26 ? 'authorized' : 'notDetermined', scheduled: 0 }),
      configure: (o) => {
        if (!s.ios26) return { ok: false, error: 'unsupported', scheduled: 0 }
        s.adhan = Object.fromEntries((o.prayers ?? []).map((p: O) => [p.prayer, p.sound]))
        return { ok: true, scheduled: 0 }
      },
    },
    FajrAlarm: { available: () => ({ supported: s.ios26, auth: 'authorized', on: false, scheduled: 0 }) },
    SuhoorAlarm: { available: () => ({ supported: s.ios26, auth: s.ios26 ? 'authorized' : 'notDetermined', scheduled: 0 }), configure: (o) => ((s.suhoor = o.slots ?? []), (s.global = o.global ?? null), { ok: true, scheduled: 0 }), lastStop: () => ({ at: null }) },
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
const { dayTimes } = await import('../../web/src/daily/prayer')
const { addDays } = await import('../../web/src/native/add-days')
const widgets = await import('../../web/src/native/widget-data')
const store = await import('../../web/src/v2/daily/store')

const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' } as never
const CTX = { place: RIYADH, method: 'UmmAlQura', asr: 'shafi', lang: 'ar' } as never
beforeEach(() => {
  phone.store.clear()
  Object.assign(phone, { file: null, adhan: {}, suhoor: [], goals: [], pending: [], ios26: false, bundled: BUNDLED_SOUNDS.ios, allowed: 'granted', plans: [], global: null, net: async () => new Response('{"offset":0}') })
  phone.calls.length = 0
  store.forgetGlobalOffset()
  location.savePlace(RIYADH)
  phone.store.set('muslim.alertSound.v1', JSON.stringify({ prayer: 'adhan' }))
})

afterEach(() => vi.useRealTimers())

const JEDDAH = { lat: 21.4858, lng: 39.1925, timeZone: 'Asia/Riyadh', name: 'جدة', source: 'city' } as never
const DAY = 86_400_000
const HOUR = 3_600_000
const EVERY = [-2, -1, 0, 1, 2]
type Later = { id: number; at: number; kind: string; globals: number[]; needs?: number; ramadan?: true; notification: O }
const later = (): Later[] => phone.plans.at(-1)!.later?.items ?? []
const dayIn = (t: number) => new Date(t + 3 * HOUR).toISOString().slice(0, 10)

/** The phone from its last plan on, the app closed: what rings, and the most it held. */
function closed(days: number, o: { everyHours?: number; global?: (t: number) => number; stopAt?: number } = {}) {
  const from = Date.now()
  let pending = phone.pending.map((n) => ({ id: n.id as number, at: n.extra.at as number, kind: n.extra.kind as string }))
  const rang: { id: number; at: number; kind: string }[] = []
  let most = pending.length
  for (let t = from; t <= from + days * DAY; t += HOUR) {
    rang.push(...pending.filter((p) => p.at <= t))
    pending = pending.filter((p) => p.at > t)
    if ((t - from) % ((o.everyHours ?? 12) * HOUR) || t > from + (o.stopAt ?? days) * DAY) continue
    // SuhoorPlanCore.moonPlan, for the fasting alerts and then for the days after the plan (laterCap), the number read just now:
    // what is not right goes; the nearest that is right and not pending comes, in the room
    const g = o.global?.(t) ?? 0
    for (const [list, cap] of [[(phone.plans.at(-1)!.moon?.items ?? []) as Later[], 64], [later(), 56]] as const) {
      pending = pending.filter((p) => !list.some((i) => !i.globals.includes(g) && i.id === p.id && i.at === p.at))
      for (const i of list) if (i.globals.includes(g) && i.at > t + 5_000 && (i.needs ?? 0) <= t && !pending.some((p) => p.id === i.id) && pending.length < cap) pending.push({ id: i.id, at: i.at, kind: i.kind })
    }
    most = Math.max(most, pending.length)
  }
  return { rang: rang.sort((a, b) => a.at - b.at), most }
}
/** Each day of `days` from tomorrow: its five times, by the engine the times page reads. */
const fiveOf = (days: number) => {
  const [y, m, d] = dayIn(Date.now()).split('-').map(Number)
  return Array.from({ length: days }, (_, k) => addDays({ y, m, d }, k + 1)).flatMap((day) => {
    const t = dayTimes(RIYADH, day, { method: 'UmmAlQura', asr: 'shafi' } as never) as unknown as Record<string, Date>
    return FIVE.map((p) => t[p].getTime())
  })
}
/** Every reminder of a fresh install on, and the five bells. */
async function opened(at: string, suhoor = false) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(at))
  push.savePushPrefs({ bells: [...FIVE], ward: true })
  phone.store.set('muslim.adhkarReminders.v1', JSON.stringify({ morning: true, morningMin: 15, evening: true, eveningMin: 15 }))
  if (suhoor) phone.store.set('muslim.suhoor.v1', JSON.stringify({ on: true, minutes: 45, monThu: false, white: false, sound: 'default', days: [] }))
  await device.rescheduleAlerts('ar')
}
const five = (x: { kind: string }) => (FIVE as readonly string[]).includes(x.kind)

describe('an iPhone before iOS 26 whose app is not opened', () => {
  it('calls the five prayers of every day for sixty days, each once and at its time; never more than 64 waiting', async () => {
    await opened('2026-12-27T09:00:00Z')
    const plan = phone.pending.filter((n) => five(n.extra)).map((n) => n.extra.at)
    // what the plan alone held: about a week
    expect(Math.max(...plan) - Date.now()).toBeLessThan(13 * DAY)
    const { rang, most } = closed(59)
    const adhan = rang.filter(five)
    expect(new Set(adhan.map((a) => a.id)).size).toBe(adhan.length)
    const at = new Set(adhan.map((a) => a.at))
    expect(fiveOf(58).filter((t) => !at.has(t))).toEqual([])
    expect(most).toBeLessThanOrEqual(64)
  })
  it('the system lets it run only once in five days, then not at all: every prayer up to nine days after its last run', async () => {
    await opened('2026-12-27T09:00:00Z')
    const { rang } = closed(35, { everyHours: 120, stopAt: 20 })
    const at = new Set(rang.filter(five).map((a) => a.at))
    expect(fiveOf(29).filter((t) => !at.has(t))).toEqual([])
  })
  it('in Ramadan the suhoor of every day too, by the number in force: a day later announced, the eve of it is silent', async () => {
    await opened('2027-02-01T09:00:00Z', true)
    const suhoor = (global?: (t: number) => number) => closed(45, { global }).rang.filter((x) => x.kind === 'suhoor').map((x) => dayIn(x.at))
    const plain = suhoor()
    expect([plain[0], new Set(plain).size === plain.length, plain.length]).toEqual(['2027-02-08', true, 30])
    // the first of the month a day later, read by the phone itself on 7 February
    const late = suhoor((t) => (t > Date.parse('2027-02-07T18:00:00Z') ? -1 : 0))
    expect([late[0], late.includes('2027-02-08')]).toEqual(['2027-02-09', false])
  })
  it('the list is the days after the plan, whole as the plan’s own, nothing else in it; another city, or a bell off, and it is made again', async () => {
    await opened('2026-12-27T09:00:00Z')
    const shown = new Set(phone.pending.map((n) => n.id))
    expect(later().length).toBeGreaterThan(200)
    expect(later().every((i) => !shown.has(i.id) && five(i) && i.globals.join() === EVERY.join())).toBe(true)
    const [a, b] = [phone.pending.find((n) => n.extra.kind === 'asr')!, later().find((i) => i.kind === 'asr')!.notification]
    expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort())
    expect([b.sound, b.actionTypeId, b.extra.clip, b.body]).toEqual([a.sound, a.actionTypeId, a.extra.clip, a.body])
    const asr = later().filter((i) => i.kind === 'asr').map((i) => i.at)
    location.savePlace(JEDDAH)
    push.savePushPrefs({ bells: ['asr', 'isha'], ward: true })
    await device.rescheduleAlerts('ar')
    expect(new Set(later().map((i) => i.kind))).toEqual(new Set(['asr', 'isha']))
    expect(later().filter((i) => i.kind === 'asr' && asr.includes(i.at))).toEqual([])
    push.savePushPrefs({ bells: [], ward: true })
    await device.rescheduleAlerts('ar')
    expect(phone.plans.at(-1)).not.toHaveProperty('later')
  })
})

describe('an Eid announced while the app is closed', () => {
  it('of the list, only the suhoor of a day in doubt waits for the read: the thirtieth of Ramadan, never a prayer', async () => {
    await opened('2027-02-20T12:00:00+03:00', true)
    const doubtful = later().filter((i) => new Set(i.globals).size < 5)
    expect(doubtful.length).toBeGreaterThan(0)
    expect(doubtful.every((i) => i.kind === 'suhoor')).toBe(true)
    // the morning of 9 March: the thirtieth, or the Eid if announced on the evening of the eighth
    expect(doubtful.map((i) => dayIn(i.at))).toContain('2027-03-09')
    expect(later().filter(five).every((i) => new Set(i.globals).size === 5)).toBe(true)
  })
})

describe('the iPhone’s side', () => {
  const APP = '../../web/ios/App/App'
  /** The code without its comments. */
  const code = (f: string) => fs.readFileSync(path.resolve(import.meta.dirname, APP, f), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n')
  it('the list is kept with each plan, in place of the last one’s, before the plan is set, on the one line', () => {
    const c = code('AlertPlan.swift')
    const apply = c.slice(c.indexOf('@objc func apply('), c.indexOf('@objc func log('))
    expect(apply).toContain('let later = AlertPlanner.moon(call.getObject("later"))')
    const [line, keep, set] = ['await AlertSerial.run {', 'SuhoorPlanCore.saveMoon(later, key: SuhoorPlanCore.laterKey)', 'await AlertPlanner.applyNow(list)'].map((x) => apply.indexOf(x))
    expect([line > 0, keep > line, set > keep]).toEqual([true, true, true])
    // (none given: the one kept is forgotten)
    expect(code('SuhoorPlanCore.swift')).toContain('else { d.removeObject(forKey: key) }')
  })
  it('it is put in by the background refresh, after the alarms and before the goals, and after «صليت»; never by an open, whose page plans', () => {
    const bg = code('MuslimBackground.swift')
    const at = bg.indexOf('if reason == "background" { await AlertSerial.run { await AlertPlanner.moonNow(later: true) } }')
    // (the goals after it: they took the room, and with many of them a day only a part of the prayers rang)
    expect(at).toBeGreaterThan(0)
    expect(bg.indexOf('await AlertSerial.run { await GoalActions.topUp() }')).toBeGreaterThan(at)
    expect(at).toBeGreaterThan(bg.indexOf('await AdhanAlarmScheduler.renew()'))
    expect(bg.split('later: true')).toHaveLength(2)
    // the refresh is asked for while there is a list
    expect(bg).toContain('if UserDefaults.standard.data(forKey: SuhoorPlanCore.laterKey) != nil { needed = true }')
    // …and before a suhoor of it whose day may be announced an Eid, for the read that says so; the prayers are right under all
    // five offsets, and ask for no more than the twelve hours
    expect(bg).toContain('SuhoorPlanCore.loadMoon(key: SuhoorPlanCore.laterKey).map { SuhoorPlanCore.Moon(items: $0.items.filter { Set($0.globals).count < 5 }) }')
    expect(bg).toContain('SuhoorPlanCore.moonRefreshAt(doubtful, now: nowMs)')
    // …and while the adhan's alarms are set, also where the notifications are refused
    expect(bg).toContain('if !AdhanAlarmConfig.load().sounds.isEmpty { needed = true }')
    const pa = code('PrayerActions.swift')
    const prayed = pa.slice(pa.indexOf('if action == PrayerActionsCore.prayedAction {'), pa.indexOf('let id = mark.map(PrayerActionsCore.snoozeID)'))
    expect(prayed.indexOf('await AlertSerial.run { await AlertPlanner.moonNow(later: true) }')).toBeGreaterThan(prayed.indexOf('PrayerActionsCore.add(m, to: .standard)'))
    // the system is answered once, when it is done
    expect(prayed.match(/completionHandler\(\)/g)).toHaveLength(1)
    expect(prayed.indexOf('completionHandler()')).toBeGreaterThan(prayed.indexOf('moonNow(later: true)'))
  })
  it('a prayer it adds is quiet beside its alarm, as the plan’s own; within the 64, eight left for an announcement', () => {
    const now = code('AlertPlan.swift').split('static func moonNow(')[1].split('static func moon(')[0]
    expect(now).toContain('let audible = AlertPlanCore.audible(w.item, at: at, alarms: times, keep: keepSound)')
    expect(now).toContain('follows: AlertPlanCore.follows(w.item), clip: w.item.clip')
    expect(now).toContain('cap: later ? SuhoorPlanCore.laterCap : 64)')
    expect(code('SuhoorPlanCore.swift')).toContain('static let laterCap = 56')
  })
})
