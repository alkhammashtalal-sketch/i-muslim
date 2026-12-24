// The fixes of the 72 h fake-clock run's findings F1–F3 (relay/w1/0072-review-queue/r140/fake-clock-run-1.md), each on
// the real page code and the real @capacitor/core proxy with a fake phone behind `nativePromise` (as
// android-notify-140.test.ts). Each fails on ramadan-148 (97e1dee32) and passes with the fix:
//   F1 (scenario 15): two taps on the times page's bells within 300 ms, the second before the first answered, lost the
//      first bell, and one bell tapped twice ended on. The page's own toggleBell runs here (page-toggle-bell.ts).
//   F2 (scenarios 4, 4b–4f): the server's Hijri offset was read once per process, so the plans of every warm open sent
//      the offset from before an announcement to the native sides, which took it over their own fresher read.
//   F3 (scenarios 5, 11, 16, 4f): on Android a goal «منبّه» a minute after the suhoor rang its own alarm 60 s after it;
//      the iPhone keeps goal alarms two minutes clear of the suhoor's (GoalActionsCore.wantedAlarms, `apart`).
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { bellPage } from './page-toggle-bell'

type O = Record<string, any>
const phone = vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size
      },
    },
  })
  const g = globalThis as Record<string, any>
  // each cold launch registers the plugins again on the one @capacitor/core: its warning says nothing here
  const warn = console.warn
  console.warn = (...a: unknown[]) => (/already registered/.test(String(a[0])) ? undefined : warn(...a))
  if (typeof g.window === 'undefined') g.window = Object.assign(new EventTarget(), { location: { origin: 'capacitor://localhost', href: 'capacitor://localhost/' } })
  if (typeof g.document === 'undefined') g.document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const state = {
    store,
    display: 'granted' as 'granted' | 'denied' | 'prompt',
    pending: [] as { id: number; at: number; kind?: string }[],
    adhan: [] as { id: number; prayer: string }[],
    /** How long LocalNotifications.schedule takes (a plan on a phone is not instant: the race of F1 needs it). */
    scheduleMs: 0,
    inFlight: 0,
    maxInFlight: 0,
    /** The server's /api/config/hijri `offset` now; null: the read fails (no connection); 'hang': it never answers
     *  (the request ends only when its signal aborts, as a real fetch). */
    server: 0 as number | null | 'hang',
    hijriReads: 0,
    /** SuhoorAlarm.configure's and enable's payloads, in order. */
    suhoor: [] as O[],
    /** What GoalReminders.store was given last. */
    goalItems: [] as O[],
  }
  globalThis.fetch = (async (url: unknown, init?: { signal?: AbortSignal }) => {
    if (/hijri/.test(String(url))) {
      state.hijriReads++
      if (state.server === null) throw new Error('offline')
      if (state.server === 'hang')
        return new Promise((_, reject) => {
          const s = init?.signal
          if (s?.aborted) reject(s.reason)
          s?.addEventListener('abort', () => reject(s.reason ?? new Error('aborted')))
        })
      const offset = state.server
      return { ok: true, status: 200, json: async () => ({ offset }) }
    }
    throw new Error('no network in this test')
  }) as typeof fetch
  const LN = ['schedule', 'update', 'cancel', 'cancelAll', 'getPending', 'registerActionTypes', 'areEnabled', 'getDeliveredNotifications', 'getByIds', 'getAll', 'removeDeliveredNotifications', 'removeDeliveredNotificationsById', 'removeAllDeliveredNotifications', 'createChannel', 'deleteChannel', 'listChannels', 'checkPermissions', 'requestPermissions', 'changeExactNotificationSetting', 'checkExactNotificationSetting']
  const native: Record<string, Record<string, (o: O) => unknown>> = {
    LocalNotifications: {
      checkPermissions: () => ({ display: state.display }),
      requestPermissions: () => {
        if (state.display === 'prompt') state.display = 'granted'
        return { display: state.display }
      },
      getPending: () => ({ notifications: state.pending.map((p) => ({ id: p.id, title: '', body: '' })) }),
      cancel: (o) => {
        const ids = new Set((o.notifications ?? []).map((n: O) => Number(n.id)))
        state.pending = state.pending.filter((p) => !ids.has(p.id))
        return {}
      },
      schedule: async (o) => {
        state.inFlight++
        state.maxInFlight = Math.max(state.maxInFlight, state.inFlight)
        try {
          if (state.scheduleMs) await new Promise((r) => setTimeout(r, state.scheduleMs))
          if (state.display !== 'granted') throw new Error('schedule() without the permission')
          for (const n of o.notifications ?? []) {
            if (state.pending.some((p) => p.id === n.id)) throw new Error(`duplicate id ${n.id}`)
            state.pending.push({ id: n.id, at: new Date(n.schedule.at).getTime(), kind: n.extra?.kind })
          }
          return { notifications: (o.notifications ?? []).map((n: O) => ({ id: n.id })) }
        } finally {
          state.inFlight--
        }
      },
      checkExactNotificationSetting: () => ({ exact_alarm: 'granted' }),
      createChannel: () => ({}),
      listChannels: () => ({ channels: [] }),
      deleteChannel: () => ({}),
      registerActionTypes: () => ({}),
    },
    AdhanService: {
      status: () => ({ exact: true, sdk: 34 }),
      schedule: (o) => {
        // a `note` item is only a guard for a prayer the plugin's notification rings (AdhanGuardRules, F4), no adhan alarm
        state.adhan = (o.items ?? []).filter((i: O) => !i.note).map((i: O) => ({ id: i.id, prayer: i.prayer }))
        return { scheduled: state.adhan.length }
      },
    },
    AlertSounds: { status: () => ({ ready: {} }), channels: () => ({ ready: {} }) },
    SuhoorAlarm: {
      available: () => ({ supported: true, auth: 'authorized', scheduled: 0 }),
      configure: (o) => {
        state.suhoor.push(o)
        return { scheduled: (o.slots ?? []).length }
      },
      enable: (o) => {
        state.suhoor.push(o)
        return { ok: true, scheduled: (o.slots ?? []).length }
      },
      lastStop: () => ({ at: null }),
    },
    GoalReminders: {
      configure: () => ({}),
      store: (o) => {
        state.goalItems = (o.items ?? []).map((i: O) => ({ ...i }))
        return { scheduled: state.goalItems.length }
      },
      alarmStatus: () => ({ supported: false, auth: 'notDetermined' }),
      setAlarms: () => ({ ids: [] }),
      exactStatus: () => ({ exact: true }),
      takeInbox: () => ({ marks: [] }),
      cancelSnooze: () => ({}),
    },
  }
  const promise = (names: string[]) => names.map((name) => ({ name, rtype: 'promise' }))
  g.androidBridge = { postMessage() {} }
  g.Capacitor = {
    PluginHeaders: [
      { name: 'LocalNotifications', methods: promise(LN) },
      { name: 'AdhanService', methods: promise(['status', 'openExactSettings', 'dnd', 'openDndSettings', 'openAppSettings', 'stop', 'schedule']) },
      { name: 'AlertSounds', methods: promise(['status', 'prepare', 'channels', 'voices', 'synthesize', 'preview', 'stopPreview']) },
      { name: 'SuhoorAlarm', methods: promise(['available', 'configure', 'enable', 'lastStop']) },
      { name: 'GoalReminders', methods: promise(['configure', 'store', 'setAlarms', 'alarmStatus', 'alarmAsk', 'exactStatus', 'takeInbox', 'cancelSnooze']) },
    ],
    nativePromise: async (plugin: string, method: string, options?: O) => {
      const f = native[plugin]?.[method]
      if (!f) throw Object.assign(new Error(`${plugin}.${method}: not answered by this test's phone`), { code: 'UNIMPLEMENTED' })
      return f(options ?? {})
    },
  }
  const os = (p: 'android' | 'ios') => {
    if (p === 'android') {
      g.androidBridge = { postMessage() {} }
      delete g.webkit
    } else {
      delete g.androidBridge
      g.webkit = { messageHandlers: { bridge: { postMessage() {} } } }
    }
  }
  return { state, os }
})

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const RIYADH = { lat: 24.688, lng: 46.722, timeZone: 'Asia/Riyadh', name: 'Riyadh', nameLang: 'en', source: 'city' as const }
const s = phone.state
const MIN = 60_000
const HOUR = 60 * MIN
/** 2027-02-06 20:00 Riyadh: two nights before Ramadan 1448 under offset 0 (the run's start, r140/fake-clock-plan.md). */
const T0 = Date.parse('2027-02-06T17:00:00Z')

/** The page as at a cold launch: every module evaluated again (the server offset's cache too). */
async function launch() {
  vi.resetModules()
  return {
    device: await import('../../web/src/native/device'),
    push: await import('../../web/src/v2/daily/push'),
    store: await import('../../web/src/v2/daily/store'),
    suhoor: await import('../../web/src/native/suhoor'),
    goals: await import('../../web/src/daily/goals'),
    goalDevice: await import('../../web/src/native/goal-device'),
  }
}
type Page = Awaited<ReturnType<typeof launch>>

beforeEach(() => {
  phone.os('android')
  s.store.clear()
  s.store.set('muslim.place.v1', JSON.stringify(RIYADH))
  Object.assign(s, { display: 'granted', pending: [], adhan: [], scheduleMs: 0, inFlight: 0, maxInFlight: 0, server: 0, hijriReads: 0, suhoor: [], goalItems: [] })
  vi.setSystemTime(T0)
})
afterAll(() => vi.useRealTimers())

const sorted = (a: readonly string[]) => [...a].sort()
const prayersPending = () => sorted([...new Set(s.pending.map((p) => p.kind ?? '').filter((k) => ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(k)))])
const pageOf = (p: Page) =>
  bellPage({ push: () => p.push as never, place: () => RIYADH, method: 'UmmAlQura', prefs: { asr: 'shafi' }, lang: 'ar' })

describe('F1: two fast taps on the times page\'s bells (scenario 15, PrayerTimes.tsx toggleBell)', () => {
  it('two different bells within 300 ms, the second before the first answered: both hold, in the saved key, the page and the plan', async () => {
    const p = await launch()
    p.push.savePushPrefs({ bells: ['fajr', 'maghrib'], ward: false })
    await p.device.rescheduleAlerts('ar')
    // a plan on the phone takes a while: the second tap comes 30 ms after the first, before it has answered
    s.scheduleMs = 120
    const page = pageOf(p)
    const t0 = performance.now()
    let answered = false
    const one = page.tap('dhuhr').then(() => void (answered = true))
    await new Promise((r) => setTimeout(r, 30))
    expect(answered, 'the first tap has not answered yet').toBe(false)
    const two = page.tap('asr')
    const gap = performance.now() - t0
    await Promise.all([one, two])
    expect(gap).toBeLessThan(300)
    const want = ['asr', 'dhuhr', 'fajr', 'maghrib']
    expect(sorted(p.push.loadPushPrefs().bells), 'saved').toEqual(want)
    expect(sorted(page.push.bells), 'the page').toEqual(want)
    expect(prayersPending(), 'planned').toEqual(want)
    // one plan in the line at a time (the fake phone throws on a duplicate id)
    expect(s.maxInFlight).toBe(1)
  })

  it('the same bell twice within 300 ms comes back to where it started', async () => {
    const p = await launch()
    p.push.savePushPrefs({ bells: ['fajr', 'maghrib'], ward: false })
    await p.device.rescheduleAlerts('ar')
    s.scheduleMs = 120
    const page = pageOf(p)
    const one = page.tap('isha')
    await new Promise((r) => setTimeout(r, 30))
    const two = page.tap('isha')
    await Promise.all([one, two])
    expect(sorted(p.push.loadPushPrefs().bells), 'saved').toEqual(['fajr', 'maghrib'])
    expect(sorted(page.push.bells), 'the page').toEqual(['fajr', 'maghrib'])
    expect(prayersPending(), 'planned').toEqual(['fajr', 'maghrib'])
    expect(s.maxInFlight).toBe(1)
  })

  it('the page saves only through applyAlerts (push.ts tapBell), and never builds a tap on its render\'s `push`', () => {
    const page = read('web/src/v2/daily/PrayerTimes.tsx')
    const tb = page.slice(page.indexOf('const toggleBell = async'), page.indexOf('const state = useMemo('))
    expect(tb).toContain('await tapBell(n, { place, method, asr: prefs.asr, adjust: prefs.adjust, lang })')
    expect(tb).not.toMatch(/\.\.\.push\b|push\.bells/)
    expect(tb).not.toContain('savePushPrefs')
    const push = read('web/src/v2/daily/push.ts')
    const tap = push.slice(push.indexOf('export function tapBell'), push.indexOf('/** After a change of place'))
    expect(tap).toContain('const was = loadPushPrefs()')
    expect(tap).toContain('r: await applyAlerts(next, ctx)')
    expect(tap).not.toContain('savePushPrefs')
  })
})

const suhoorOn = (p: Page) => p.suhoor.saveSuhoorPrefs({ on: true, minutes: 45, monThu: false, white: false, sound: 'default' })
const lastConfigure = () => s.suhoor[s.suhoor.length - 1]

describe('F2: the server\'s Hijri offset across a resume (scenarios 4, 4b–4f)', () => {
  it('the server changes while the app is away: the plan of the next open sends the new offset, and 8 Feb is not given as a suhoor day under it', async () => {
    const p = await launch()
    suhoorOn(p)
    await p.device.rescheduleAlerts('ar')
    expect(lastConfigure().global).toBe(0)
    const reads = s.hijriReads
    // the announcement at hour 20, then the app comes back at 21:00 the next evening (a warm open, the same process)
    s.server = -1
    vi.setSystemTime(T0 + 25 * HOUR)
    await p.device.rescheduleAlerts('ar')
    expect(s.hijriReads).toBeGreaterThan(reads)
    expect(lastConfigure().global).toBe(-1)
    // the native side rings the days tagged with the offset it is given: under −1, 8 Feb is not Ramadan
    const feb8 = (lastConfigure().slots as O[]).find((x) => x.day === '2027-02-08')
    expect(feb8?.globals ?? []).not.toContain(-1)
  })

  it('a return to the foreground reads it again at once (NativeDevice «resume»), even within the short TTL; the calls of one open share one read', async () => {
    const p = await launch()
    suhoorOn(p)
    await p.device.rescheduleAlerts('ar')
    expect(lastConfigure().global).toBe(0)
    s.server = 1
    vi.setSystemTime(T0 + MIN)
    // what NativeDevice's «resume» does before its plan
    ;(p.store as O).forgetGlobalOffset?.()
    await p.device.rescheduleAlerts('ar')
    expect(lastConfigure().global).toBe(1)
    const reads = s.hijriReads
    await Promise.all([p.device.rescheduleAlerts('ar'), p.store.loadGlobalOffset(), p.store.loadGlobalOffset()])
    expect(s.hijriReads, 'one open, one read').toBe(reads)
    expect(lastConfigure().global).toBe(1)
  })

  it('a failed read gives the last offset read well (lastGlobalOffset), never 0 over it', async () => {
    const p = await launch()
    suhoorOn(p)
    s.server = -1
    await p.device.rescheduleAlerts('ar')
    expect(lastConfigure().global).toBe(-1)
    s.server = null
    vi.setSystemTime(T0 + 6 * HOUR)
    await p.device.rescheduleAlerts('ar')
    expect(lastConfigure().global).toBe(-1)
    expect(p.store.lastGlobalOffset()).toBe(-1)
  })

  it('a server that never answers: the read gives up after 4 s with the last offset read well, and a bell tap after the TTL waits no longer (review condition F2)', async () => {
    const p = await launch()
    suhoorOn(p)
    s.server = -1
    await p.device.rescheduleAlerts('ar')
    expect(p.store.lastGlobalOffset()).toBe(-1)
    p.push.savePushPrefs({ bells: ['fajr', 'maghrib'], ward: false })
    // the date was mocked alone (beforeEach): vitest takes fake timers only from real ones
    vi.useRealTimers()
    vi.useFakeTimers({ now: T0 + 6 * HOUR })
    try {
      s.server = 'hang'
      // the read itself
      let read: number | undefined
      void p.store.loadGlobalOffset().then((n) => void (read = n))
      await vi.advanceTimersByTimeAsync(3_900)
      expect(read, 'still waiting at 3.9 s').toBeUndefined()
      await vi.advanceTimersByTimeAsync(200)
      expect(read, 'given up by 4.1 s').toBe(-1)
      // a bell tap after the TTL: its plan reads the offset again, and is held at most as long
      vi.setSystemTime(T0 + 7 * HOUR)
      const page = pageOf(p)
      let answered = false
      const tap = page.tap('dhuhr').then(() => void (answered = true))
      await vi.advanceTimersByTimeAsync(3_900)
      expect(answered, 'the tap waits on the read').toBe(false)
      await vi.advanceTimersByTimeAsync(400)
      expect(answered, 'the tap answered once the read gave up').toBe(true)
      await tap
      expect(sorted(p.push.loadPushPrefs().bells)).toEqual(['dhuhr', 'fajr', 'maghrib'])
      expect(lastConfigure().global).toBe(-1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('NativeDevice forgets the read on every return to the foreground, before its plan', () => {
    const nd = read('web/src/native/NativeDevice.tsx')
    const again = nd.slice(nd.indexOf('const again = () => {'), nd.indexOf('const visible = () =>'))
    expect(again).toContain('forgetGlobalOffset()')
    expect(again.indexOf('forgetGlobalOffset()')).toBeLessThan(again.indexOf('rescheduleAlerts('))
  })
})

/** A goal with an alarm every day at `hm` (the phone's own time), as the run's goals (fakeclock-72h-140.test.ts). */
const goal = (id: string, hm: string, slot: number) => ({ id, title: `هدف ${slot + 1}`, createdAt: '2027-02-06T00:00:00.000Z', doneDays: [], reminder: { on: true, times: [hm], repeat: 'daily', weekdays: [], start: '2027-02-06', span: { kind: 'none' }, style: 'alarm', sound: 'calm', message: '', slot } })
const hmIn = (t: number, zone: string) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t))

describe('F3: Android keeps a goal «منبّه» two minutes clear of the suhoor (scenarios 5, 11, 16, 4f)', () => {
  it('a goal alarm a minute after the suhoor goes to GoalStore as a notification; four minutes after, and on days with no suhoor near, it stays an alarm', async () => {
    const p = await launch()
    suhoorOn(p)
    await p.device.rescheduleAlerts('ar')
    const feb8 = (lastConfigure().slots as O[]).find((x) => x.day === '2027-02-08')!
    expect(feb8).toBeTruthy()
    const zone = p.goalDevice.deviceZone()
    p.goals.saveGoals([goal('g1', hmIn(feb8.at + MIN, zone), 0), goal('g2', hmIn(feb8.at + 4 * MIN, zone), 1)] as never)
    await p.device.rescheduleAlerts('ar')
    const items = s.goalItems
    expect(items.length).toBeGreaterThan(0)
    const suhoorAt = (lastConfigure().slots as O[]).map((x) => x.at as number)
    const near = (t: number) => suhoorAt.some((a) => Math.abs(a - t) < 2 * MIN)
    const g1 = items.filter((i) => i.goal === 'g1')
    const g1Near = g1.filter((i) => near(i.at))
    expect(g1Near.length, 'g1 falls within two minutes of a suhoor on the fasting days').toBeGreaterThan(0)
    expect(g1Near.every((i) => i.style === 'notification'), JSON.stringify(g1Near.map((i) => [i.day, i.style]))).toBe(true)
    // later in the month Fajr is earlier, so the suhoor moves away from g1's fixed time: an alarm again
    expect(g1.filter((i) => !near(i.at)).every((i) => i.style === 'alarm')).toBe(true)
    expect(g1.some((i) => !near(i.at))).toBe(true)
    // g2 is three to four minutes after: never near, always an alarm
    const g2 = items.filter((i) => i.goal === 'g2')
    expect(g2.length).toBeGreaterThan(0)
    expect(g2.every((i) => !near(i.at) && i.style === 'alarm')).toBe(true)
  })

  it('the suhoor off: every goal alarm stays an alarm', async () => {
    const p = await launch()
    const zone = p.goalDevice.deviceZone()
    p.goals.saveGoals([goal('g1', hmIn(T0 + 8 * HOUR + 28 * MIN, zone), 0)] as never)
    await p.device.rescheduleAlerts('ar')
    expect(s.goalItems.length).toBeGreaterThan(0)
    expect(s.goalItems.every((i) => i.style === 'alarm')).toBe(true)
  })

  it('the rule at its edge: under 120 s apart moves to a notification, 120 s stays an alarm (SUHOOR_GOAL_APART_MS)', async () => {
    const { clearOfSuhoorAlarms } = await import('../../web/src/native/android/goal-suhoor')
    const at = T0 + 10 * HOUR
    const items = [119_000, -119_000, 120_000, -120_000].map((d, k) => ({ id: k, at: at + d, style: 'alarm' }))
    expect(clearOfSuhoorAlarms([...items, { id: 9, at, style: 'notification' }], [{ at }]).map((i) => i.style)).toEqual(['notification', 'notification', 'alarm', 'alarm', 'notification'])
  })

  it('the iPhone unchanged: its goal items keep their style, as AlarmKit\'s own busy list keeps them apart (GoalReminders.swift)', async () => {
    phone.os('ios')
    const p = await launch()
    suhoorOn(p)
    const zone = p.goalDevice.deviceZone()
    p.goals.saveGoals([goal('g1', '04:28', 0)] as never)
    await p.goalDevice.goalSide('ar', new Date(T0))
    expect(s.goalItems.length).toBeGreaterThan(0)
    expect(s.goalItems.every((i) => i.style === 'alarm')).toBe(true)
    expect(zone).toBeTruthy()
    const gd = read('web/src/native/goal-device.ts')
    expect(gd.slice(gd.indexOf("if (os === 'android') {"), gd.indexOf('return { alerts: all, alarms: setGoalAlarms }'))).toContain('await GoalReminders.store({ items: all.map(item) })')
  })
})
