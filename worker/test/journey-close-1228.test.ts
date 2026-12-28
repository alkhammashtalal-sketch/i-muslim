// The welcome journey closes by itself once every question is answered, whatever the native side takes over the plan (run 52198146733:
// the last answer kept at 01:30:38, and the page still up, both its buttons held, more than two minutes later on a simulator that had
// stopped). The phone is the real @capacitor/core with a fake native side (as journey-fajr-adhan-1227.test.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type O = Record<string, any>
const phone = vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size } },
  })
  const s = { store, bundled: {} as Record<string, string>, /** what the native side answers `enable` */ answer: { ok: true, scheduled: 14 } as O, given: [] as O[], on: false }
  const take = (o: O) => (s.given.push(o), (s.on = true), s.answer)
  const native: Record<string, Record<string, (o: O) => unknown>> = {
    AdhanAlarm: { available: () => ({ supported: true, auth: 'authorized', scheduled: 0 }), authorize: () => ({ auth: 'authorized' }) },
    FajrAlarm: { available: () => ({ supported: true, auth: 'authorized', on: s.on, scheduled: 0 }), enable: take, setSound: take },
    LocalNotifications: { checkPermissions: () => ({ display: 'granted' }) },
    Geolocation: { checkPermissions: () => ({ location: 'granted', coarseLocation: 'granted' }) },
    AlertSounds: { status: () => ({ ready: {}, bundled: s.bundled }), prepare: () => ({ ok: false }) },
  }
  const g = globalThis as O
  g.fetch = async () => {
    throw new Error('no network')
  }
  g.webkit = { messageHandlers: { bridge: { postMessage() {} } } }
  g.Capacitor = {
    PluginHeaders: Object.entries(native).map(([name, m]) => ({ name, methods: Object.keys(m).map((n) => ({ name: n, rtype: 'promise' })) })),
    nativePromise: async (plugin: string, method: string, options?: O) => {
      const f = native[plugin]?.[method]
      if (!f) throw Object.assign(new Error(`${plugin}.${method}: not answered by this test's phone`), { code: 'UNIMPLEMENTED' })
      return f(options ?? {})
    },
  }
  return s
})
const plan = vi.hoisted(() => ({ asked: 0, made: 0, go: null as null | (() => void), fall: false }))
vi.mock('../../web/src/native/device', () => ({
  rescheduleAlerts: () => (
    plan.asked++,
    new Promise<number>((done, no) => {
      plan.go = () => (plan.fall ? no(new Error('the native side fell')) : (plan.made++, done(1)))
    })
  ),
}))
const J = await import('../../web/src/native/permission-journey-device')
await import('../../web/src/native/fajr-alarm')
await import('../../web/src/native/adhan-always')
await import('../../web/src/native/alarm-strings')

beforeEach(async () => {
  phone.store.clear()
  Object.assign(phone, { bundled: {}, answer: { ok: true, scheduled: 14 }, given: [], on: false })
  Object.assign(plan, { asked: 0, made: 0, go: null, fall: false })
  ;(await import('../../web/src/daily/location')).savePlace({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' } as never)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => vi.useRealTimers())

/** What is left to do now is done, with no time passing. */
const settled = async () => {
  for (let i = 0; i < 50; i++) await new Promise((r) => setImmediate(r))
}
const start = (button: 'startJourney' | 'laterJourney') => {
  const s = { closed: false }
  void J[button]('ar', { off: [], fajr: true, device: { os: 'ios', iosMajor: 26, appleCriticalEntitlement: false } }).then(() => (s.closed = true))
  return s
}
const until = async (f: () => boolean) => {
  for (let i = 0; i < 100 && !f(); i++) await settled()
}

// «موافق، ابدأ» after its last answer; and «لاحقًا», where an update makes the whole plan too (the review of 28 December)
describe.each([['startJourney', 'start'], ['laterJourney', 'later']] as const)('the page closes: %s', (button, how) => {
  it('closes as soon as the plan is made', async () => {
    const s = start(button)
    await until(() => plan.asked === 1)
    expect([plan.asked, s.closed]).toEqual([1, false])
    plan.go!()
    await settled()
    expect(s.closed).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })
  it('closes after PLAN_MS with the native side silent, everything answered kept; and the plan is still made behind it', async () => {
    const s = start(button)
    await until(() => plan.asked === 1)
    await vi.advanceTimersByTimeAsync(J.PLAN_MS - 1)
    await settled()
    expect(s.closed).toBe(false)
    expect(J.loadLedger().done?.how).toBe(how)
    await vi.advanceTimersByTimeAsync(1)
    await settled()
    expect(s.closed).toBe(true)
    expect(plan.made).toBe(0)
    plan.go!()
    await settled()
    expect(plan.made).toBe(1)
  })
  it('closes when the plan falls', async () => {
    plan.fall = true
    const s = start(button)
    await until(() => plan.asked === 1)
    plan.go!()
    await settled()
    expect(s.closed).toBe(true)
  })
  it('is held a few seconds at most', () => {
    expect(J.PLAN_MS).toBeLessThanOrEqual(5000)
  })
})
