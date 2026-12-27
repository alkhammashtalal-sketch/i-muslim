// The iPhone's alerts and the network (the independent review of 27 Dec, spec/r91/ios.md): a first open with a weak network had no alert at
// all until every text of the widgets had been read or given up, a minute and more, and a person who closed the app before it had none.
// Now the plan waits a moment, goes by what the phone holds, and what the network says later plans again. The harness is
// bell-off-alarm-1225.test.ts's: the app's own page (device.ts, notify.ts, widget-data.ts) over a phone behind `nativePromise`.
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

// The announcement's read is given up after 4 s of the clock (store.ts GLOBAL_OFFSET_TIMEOUT_MS): on a busy machine the first plan alone took
// longer (GitHub's Intel Mac and ours under load, 27 December), so the word said after it was said to nobody. Here the read lives on: what
// is asked is what the page does with a word that comes after the plan, not how fast this machine plans.
vi.mock('../../web/src/anylang/timeout', () => ({ afterMs: () => new AbortController().signal }))

const { BUNDLED_SOUNDS } = await import('../../web/src/native/alert-sounds')
const device = await import('../../web/src/native/device')
const push = await import('../../web/src/v2/daily/push')
const A = await import('../../web/src/native/adhan-prefs')
const location = await import('../../web/src/daily/location')
const widgets = await import('../../web/src/native/widget-data')
const store = await import('../../web/src/v2/daily/store')

const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' } as never
const CTX = { place: RIYADH, method: 'UmmAlQura', asr: 'shafi', lang: 'ar' } as never
/** What AlarmKit holds: the prayers configured, at every time ahead the widgets' file has (PrayerPlan.prayerSlots). */
const held = (): Alarm[] => {
  const days = (JSON.parse(phone.file ?? '{"days":[]}') as { days: { times: { key: string; at: number }[] }[] }).days
  return days.flatMap((d) => d.times.filter((t) => phone.adhan[t.key] && t.at > Date.now()).map((t) => ({ prayer: t.key, at: t.at, sound: phone.adhan[t.key] })))
}
const of = (prayer: string) => held().filter((a) => a.prayer === prayer)
const notified = (kind: string) => phone.pending.filter((n) => n.extra?.kind === kind)
/** A read that never comes; let go at the end of its test. */
const open = new Set<() => void>()
const never = () => new Promise<Response>((_, no) => void open.add(() => no(new Error('the test is over'))))
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** Until `ok`, or `ms` have passed: how long it took, or null. */
const until = async (ok: () => boolean, ms: number): Promise<number | null> => {
  const from = Date.now()
  while (!ok()) {
    if (Date.now() - from > ms) return null
    await wait(20)
  }
  return Date.now() - from
}
/** Well over what a plan may wait (moment.ts, widget-data.ts syncTimes: 1.5 s each) on a busy machine; before the repair it never came. */
const SOON = 12_000

beforeEach(() => {
  phone.store.clear()
  Object.assign(phone, { file: null, adhan: {}, suhoor: [], goals: [], pending: [], ios26: true, bundled: BUNDLED_SOUNDS.ios, allowed: 'granted', plans: [], global: null, net: never })
  phone.calls.length = 0
  store.forgetGlobalOffset()
  location.savePlace(RIYADH)
  phone.store.set('muslim.alertSound.v1', JSON.stringify({ prayer: 'adhan' }))
})

const JEDDAH = { lat: 21.4858, lng: 39.1925, timeZone: 'Asia/Riyadh', name: 'جدة', source: 'city' } as never
const bellsOn = () => push.savePushPrefs({ bells: [...FIVE], ward: false })
const hijri = (offset: number) => new Response(JSON.stringify({ offset }), { headers: { 'content-type': 'application/json' } })
/** Every read ends at the end of a test, so nothing of it runs on into the next. */
afterEach(async () => {
  phone.net = async () => {
    throw new Error('no network')
  }
  for (const end of open) end()
  open.clear()
  await device.rescheduleAlerts('ar')
  await widgets.syncWidgets()
})

describe('a weak network on iPhone', () => {
  it('a first open whose reads never come: the five prayers are planned, and their alarms set at this place’s times, within a moment', async () => {
    bellsOn()
    void device.rescheduleAlerts('ar')
    expect(await until(() => phone.plans.length > 0, SOON)).not.toBeNull()
    for (const p of FIVE) {
      expect(notified(p).length, p).toBeGreaterThan(3)
      expect(of(p).length, p).toBeGreaterThan(3)
    }
    // the alarm first, so the notification beside it goes quiet
    expect(phone.calls.indexOf('AdhanAlarm.configure')).toBeLessThan(phone.calls.indexOf('AlertPlan.apply'))
    // the same times in both: no adhan twice
    const alarms = new Set(held().map((a) => a.at))
    for (const n of FIVE.flatMap(notified)) expect(alarms.has(n.extra.at)).toBe(true)
  }, 60_000)

  it('the server’s announcement comes after the plan: planned once more with it, and not again', async () => {
    bellsOn()
    phone.store.set('muslim.suhoor.v1', JSON.stringify({ on: true, minutes: 45, monThu: true, white: false, sound: 'default', days: [] }))
    let say = (_: Response) => {}
    const answer = new Promise<Response>((r) => (say = r))
    phone.net = (url) => (url.includes('config/hijri') ? answer.then((r) => r.clone()) : never())
    void device.rescheduleAlerts('ar')
    expect(await until(() => phone.plans.length > 0, SOON)).not.toBeNull()
    expect([phone.plans.length, phone.global]).toEqual([1, 0])
    say(hijri(1))
    expect(await until(() => phone.plans.length > 1, SOON)).not.toBeNull()
    expect(phone.global).toBe(1)
    await wait(2_500)
    expect(phone.plans.length).toBe(2)
  }, 60_000)

  it('the announcement says what the phone knew: nothing is planned again', async () => {
    bellsOn()
    const at = Date.now()
    phone.store.set('muslim.hijri.server.v1', JSON.stringify({ at, occasions: {} }))
    let give = (_: Response) => {}
    const answer = new Promise<Response>((r) => (give = r))
    // the offline layer's answer: the copy the phone kept, with the time it was read
    phone.net = (url) => (url.includes('config/hijri') ? answer.then((r) => r.clone()) : never())
    void device.rescheduleAlerts('ar')
    expect(await until(() => phone.plans.length > 0, SOON)).not.toBeNull()
    give(new Response(JSON.stringify({ offset: 0 }), { headers: { 'x-read-at': String(at) } }))
    await wait(2_500)
    expect(phone.plans.length).toBe(1)
  }, 60_000)

  it('moved to another city while the widgets were still being written for the first: the alarms keep the new city’s times', async () => {
    bellsOn()
    let letGo = () => {}
    const gate = new Promise<void>((r) => (letGo = r))
    phone.net = () => gate.then(() => Promise.reject(new Error('no network')))
    const first = widgets.syncWidgets()
    await wait(50)
    location.savePlace(JEDDAH)
    void device.rescheduleAlerts('ar')
    expect(await until(() => phone.plans.length > 0, SOON)).not.toBeNull()
    const jeddah = notified('dhuhr').map((n) => n.extra.at)
    expect(of('dhuhr').map((a) => a.at)).toEqual(expect.arrayContaining(jeddah))
    const writes: string[] = []
    let last = phone.file
    const watch = setInterval(() => phone.file !== last && writes.push((last = phone.file)!), 1)
    letGo()
    await first
    await widgets.syncWidgets()
    clearInterval(watch)
    // neither at the end nor for a moment before it
    for (const f of [...writes, phone.file!]) {
      phone.file = f
      expect(of('dhuhr').map((a) => a.at)).toEqual(expect.arrayContaining(jeddah))
    }
  }, 60_000)

  it('opened again another week with reads that never come: the days ahead are written and their alarms set, the file’s texts as they were', async () => {
    bellsOn()
    phone.net = async (url) => {
      if (url.includes('config/hijri')) return hijri(0)
      throw new Error('404')
    }
    await device.rescheduleAlerts('ar')
    await widgets.syncWidgets()
    // the file as a good network had left it eight days ago, with a word of its own in each part
    const file = JSON.parse(phone.file!)
    file.days = file.days.map((d: O) => ({ ...d, date: d.date, times: d.times.map((t: O) => ({ ...t, at: t.at - 8 * 86_400_000 })) }))
    file.more.khatma = { ...file.more.khatma, kept: 'before' }
    file.adhkar = { ...file.adhkar, kept: 'before' }
    file.tasbih.steps = [{ zikr: 'before', target: 33 }]
    phone.file = JSON.stringify(file)
    const first = of('fajr').at(-1)!.at
    phone.plans.length = 0
    phone.net = never
    store.forgetGlobalOffset()
    void device.rescheduleAlerts('ar')
    expect(await until(() => phone.plans.length > 0, SOON)).not.toBeNull()
    expect(of('fajr').at(-1)!.at).toBeGreaterThan(first)
    const now = JSON.parse(phone.file!)
    expect([now.more.khatma.kept, now.adhkar.kept, now.tasbih.steps[0].zikr]).toEqual(['before', 'before', 'before'])
    // what follows the place and the days alone is made now
    expect(now.more.geo).toEqual({ lat: 24.7, lng: 46.7 })
  }, 60_000)

  it('a good network: one plan, with the whole of the widgets’ texts asked for as before', async () => {
    bellsOn()
    const asked = new Set<string>()
    phone.net = async (url) => {
      asked.add(url)
      if (url.includes('config/hijri')) return hijri(0)
      throw new Error('404')
    }
    await device.rescheduleAlerts('ar')
    expect(phone.plans.length).toBe(1)
    await wait(2_000)
    expect(phone.plans.length).toBe(1)
    expect(asked.size).toBeGreaterThan(5)
    // the file is written for the plan, once: nothing was late
    expect(phone.calls.filter((c) => c === 'WidgetBridge.write')).toHaveLength(1)
  }, 60_000)
})

describe('the language changed on the welcome while the news is on its way', () => {
  it('the last plan is in the language asked for last, whichever plan the news replaces', async () => {
    bellsOn()
    const title = () => phone.plans.at(-1)?.notifications.find((n: O) => n.extra.kind === 'dhuhr')?.title as string | undefined
    for (const [changed, read] of [[800, 2_600], [2_200, 3_200]] as const) {
      phone.plans = []
      store.forgetGlobalOffset()
      phone.net = async (url) => {
        if (!url.includes('config/hijri')) throw new Error('404')
        await wait(read)
        return hijri(0)
      }
      void device.rescheduleAlerts('ar')
      await wait(changed)
      void device.rescheduleAlerts('en')
      await wait(read + 3_500)
      expect(title(), `${changed}/${read}`).toBeTruthy()
      expect(title()!, `${changed}/${read}`).not.toMatch(/[\u0600-\u06ff]/)
    }
  }, 60_000)
})

describe('the notifications refused, the alarms allowed (iOS 26)', () => {
  const plan = async () => {
    phone.net = async () => {
      throw new Error('no network')
    }
    phone.allowed = 'denied'
    await device.rescheduleAlerts('ar')
  }
  it('the prayers whose bell is on ring by their alarms, with no notification; the one whose bell is off does not', async () => {
    push.savePushPrefs({ bells: ['fajr', 'dhuhr', 'maghrib', 'isha'], ward: false })
    await plan()
    expect(phone.pending).toEqual([])
    expect([...new Set(held().map((a) => a.prayer))].sort()).toEqual(['dhuhr', 'fajr', 'isha', 'maghrib'])
    for (const p of ['fajr', 'dhuhr', 'maghrib', 'isha']) expect(of(p).length, p).toBeGreaterThan(3)
  })
  it('every bell off, or no place: no alarm', async () => {
    push.savePushPrefs({ bells: [], ward: false })
    await plan()
    expect(held()).toEqual([])
    bellsOn()
    for (const k of [...phone.store.keys()]) if (/place/i.test(k)) phone.store.delete(k)
    await plan()
    expect(held()).toEqual([])
  })
})
