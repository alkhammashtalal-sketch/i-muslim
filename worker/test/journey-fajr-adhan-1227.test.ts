// «منبّه الفجر» set by the welcome journey (the independent review of 27 Dec, spec/r91/ios.md): it rang the phone's own alarm tone, on by
// default, while the adhan is always the app's («يكون الأذان دائمًا … مو منبه الجوال»). It takes the Fajr adhan of the chosen muezzin and
// keeps it at every return; a calm tone or none chosen for Fajr, and an alarm set before, stay as the person has them.
// The phone is the real @capacitor/core with a fake native side behind `nativePromise` (as journey-late-probe-140.test.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest'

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
vi.mock('../../web/src/native/device', () => ({ rescheduleAlerts: async () => 0 }))

const { BUNDLED_SOUNDS } = await import('../../web/src/native/alert-sounds')
const { shortId } = await import('../../web/src/native/adhan-sound')
const A = await import('../../web/src/native/adhan-prefs')
const J = await import('../../web/src/native/permission-journey-device')
const F = await import('../../web/src/native/fajr-alarm')

const IOS = BUNDLED_SOUNDS.ios as Record<string, string>
const FAJR = (z: string = A.DEFAULT_MUEZZIN) => IOS[shortId('fajr', z as never)]
const OTHER = A.MUEZZINS.find((z) => z !== A.DEFAULT_MUEZZIN && FAJR(z))!
const KEY = 'muslim.fajrAlarm.v1'
const start = async () => J.startJourney('ar', { off: [], fajr: true, device: { os: 'ios', iosMajor: 26, appleCriticalEntitlement: false } })

beforeEach(async () => {
  phone.store.clear()
  Object.assign(phone, { bundled: IOS, answer: { ok: true, scheduled: 14 }, given: [], on: false })
  // a place already: the location step reads no position
  phone.store.set('muslim.push.v1', JSON.stringify({ bells: ['fajr'], ward: false }))
  ;(await import('../../web/src/daily/location')).savePlace({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' } as never)
})

describe('the Fajr alarm the welcome journey sets', () => {
  it('rings the Fajr adhan the app carries, and is saved so', async () => {
    expect(FAJR()).toMatch(/\.(caf|wav)$/)
    await start()
    expect(phone.given.map((x) => x.sound)).toEqual([FAJR()])
    expect(F.loadAlarmPrefs()).toEqual({ on: true, sound: 'adhan', file: FAJR() })
  })
  it('of the muezzin chosen for Fajr, and still his after coming back to the app', async () => {
    expect(OTHER).toBeTruthy()
    A.saveAdhanPrefs(A.withMuezzin(A.loadAdhanPrefs(), 'fajr', OTHER))
    await start()
    expect(phone.given.map((x) => x.sound)).toEqual([FAJR(OTHER)])
    expect(await F.refreshAlarmSoundNow('ar')).toBe(false)
    expect(phone.given).toHaveLength(1)
    expect(F.loadAlarmPrefs().file).toBe(FAJR(OTHER))
  })
  it('the place only just given, its times not written yet: the phone holds the alarm on, and the app says so too', async () => {
    phone.answer = { ok: false, error: 'noData', scheduled: 0 }
    await start()
    expect(F.loadAlarmPrefs()).toEqual({ on: true, sound: 'adhan', file: FAJR() })
  })
  it('refused by the system: not saved on', async () => {
    phone.answer = { ok: false, error: 'denied', scheduled: 0 }
    await start()
    expect(phone.store.get(KEY)).toBeUndefined()
  })
  it('a calm tone or none chosen for Fajr: the phone’s alarm sound, as before', async () => {
    for (const how of ['calm', 'none'] as const) {
      phone.store.delete(KEY)
      phone.given = []
      A.saveAdhanPrefs(A.withSimple(A.loadAdhanPrefs(), 'system', 'fajr', how))
      await start()
      expect([how, phone.given.map((x) => x.sound), F.loadAlarmPrefs()]).toEqual([how, [null], { on: true, sound: 'default' }])
    }
  })
  it('an alarm the person set before is not touched', async () => {
    phone.store.set(KEY, JSON.stringify({ on: true, sound: 'default' }))
    await start()
    expect([phone.given, phone.store.get(KEY)]).toEqual([[], JSON.stringify({ on: true, sound: 'default' })])
  })
})
