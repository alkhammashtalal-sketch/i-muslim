// A located place read again on the app's open (Talal's decisions of 5 November, relay/w1/0072-talal-final-1.2.md,
// «الموقع»): web/src/daily/location.ts refreshGpsPlace and its caller. Only with the permission already granted (no
// prompt), at most once every GPS_REFRESH_EVERY_MS, replaced only past GPS_MOVE_M with the previous one kept; a chosen
// city never changes; no watch and no background.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const native = vi.hoisted(() => ({ on: false, perms: { location: 'granted', coarseLocation: 'granted' } as Record<string, string>, calls: 0, throws: false }))
vi.mock('../../web/src/native/platform', () => ({ isNative: () => native.on, isAndroid: () => false, platform: () => (native.on ? 'ios' : 'web') }))
vi.mock('../../web/node_modules/@capacitor/geolocation/dist/plugin.cjs.js', () => ({
  Geolocation: {
    checkPermissions: async () => {
      native.calls++
      if (native.throws) throw new Error('Location services are not enabled')
      return native.perms
    },
    requestPermissions: async () => {
      throw new Error('must never be asked')
    },
    getCurrentPosition: async () => {
      throw new Error('not in these tests')
    },
  },
}))

import {
  GPS_MOVE_M,
  GPS_REFRESH_EVERY_MS,
  gpsRefreshDue,
  locationGranted,
  movedFar,
  previousPlace,
  refreshGpsPlace,
  savedPlace,
  savePlace,
  startGpsRefresh,
  type Place,
} from '../../web/src/daily/location'

const WEB = path.resolve(import.meta.dirname, '../../web')

class Mem {
  m = new Map<string, string>()
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
}

const RIYADH: Place = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'gps' }
const CITY: Place = { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', name: 'مكة', source: 'city', country: 'SA' }
const T0 = Date.UTC(2026, 10, 5, 6, 0)
// 0.05° of latitude is about 5.6 km; 0.2° about 22 km
const near = (p: Place, dLat: number): Place => ({ ...p, lat: p.lat + dLat, timeZone: 'Asia/Riyadh', source: 'gps' })

function setup(place: Place | null, lastAt?: number) {
  const storage = new Mem()
  if (place) storage.setItem('muslim.place.v1', JSON.stringify(place))
  if (lastAt !== undefined) storage.setItem('muslim.place.gpsAt.v1', String(lastAt))
  return storage
}

describe('gpsRefreshDue and movedFar', () => {
  it('only a located place, never a city or no place', () => {
    expect(gpsRefreshDue(null, null, T0)).toBe(false)
    expect(gpsRefreshDue(CITY, null, T0)).toBe(false)
    expect(gpsRefreshDue(CITY, T0 - 10 * GPS_REFRESH_EVERY_MS, T0)).toBe(false)
    expect(gpsRefreshDue(RIYADH, null, T0)).toBe(true)
  })
  it('at most once every few hours; a time in the future (the clock moved back) counts as due', () => {
    expect(GPS_REFRESH_EVERY_MS).toBe(3 * 3600_000)
    expect(gpsRefreshDue(RIYADH, T0 - GPS_REFRESH_EVERY_MS + 1, T0)).toBe(false)
    expect(gpsRefreshDue(RIYADH, T0 - GPS_REFRESH_EVERY_MS, T0)).toBe(true)
    expect(gpsRefreshDue(RIYADH, T0, T0)).toBe(false)
    expect(gpsRefreshDue(RIYADH, T0 + 3600_000, T0)).toBe(true)
    expect(gpsRefreshDue(RIYADH, Number.NaN, T0)).toBe(true)
  })
  it('moved: more than 10 km', () => {
    expect(GPS_MOVE_M).toBe(10_000)
    expect(movedFar(RIYADH, near(RIYADH, 0.05))).toBe(false)
    expect(movedFar(RIYADH, near(RIYADH, 0.0899))).toBe(false) // 9.996 km
    expect(movedFar(RIYADH, near(RIYADH, 0.09))).toBe(true) // 10.007 km
    expect(movedFar(RIYADH, near(RIYADH, 0.2))).toBe(true)
  })
})

describe('refreshGpsPlace', () => {
  const read = (p: Place) => vi.fn(async () => p)
  const granted = (v: boolean) => vi.fn(async () => v)

  it('a city never changes: no permission check, no read, nothing written', async () => {
    const storage = setup(CITY)
    const g = granted(true)
    const r = read(near(RIYADH, 1))
    expect(await refreshGpsPlace({ storage, now: () => T0, granted: g, read: r })).toEqual({ result: 'not-gps', place: CITY })
    expect(g).not.toHaveBeenCalled()
    expect(r).not.toHaveBeenCalled()
    expect([...storage.m.keys()]).toEqual(['muslim.place.v1'])
  })
  it('no saved place: nothing at all', async () => {
    const storage = setup(null)
    const r = read(RIYADH)
    expect((await refreshGpsPlace({ storage, now: () => T0, granted: granted(true), read: r })).result).toBe('not-gps')
    expect(r).not.toHaveBeenCalled()
    expect(storage.m.size).toBe(0)
  })
  it('read within the last few hours: not again', async () => {
    const storage = setup(RIYADH, T0 - 3600_000)
    const g = granted(true)
    const r = read(near(RIYADH, 1))
    expect((await refreshGpsPlace({ storage, now: () => T0, granted: g, read: r })).result).toBe('not-due')
    expect(g).not.toHaveBeenCalled()
    expect(r).not.toHaveBeenCalled()
  })
  it('the permission not granted (prompt or denied): no read, and the next open checks again', async () => {
    const storage = setup(RIYADH)
    const r = read(near(RIYADH, 1))
    expect((await refreshGpsPlace({ storage, now: () => T0, granted: granted(false), read: r })).result).toBe('not-granted')
    expect(r).not.toHaveBeenCalled()
    expect(storage.getItem('muslim.place.gpsAt.v1')).toBeNull()
    expect(savedPlace(storage)).toEqual(RIYADH)
  })
  it('moved less than 10 km: the saved place stays exactly as it was, and the attempt is counted', async () => {
    const storage = setup(RIYADH, T0 - GPS_REFRESH_EVERY_MS)
    const r = read(near(RIYADH, 0.05))
    expect(await refreshGpsPlace({ storage, now: () => T0, granted: granted(true), read: r })).toEqual({ result: 'same', place: RIYADH })
    expect(r).toHaveBeenCalledTimes(1)
    expect(savedPlace(storage)).toEqual(RIYADH)
    expect(storage.getItem('muslim.place.gpsAt.v1')).toBe(String(T0))
    expect(previousPlace(storage)).toBeNull()
  })
  it('moved more than 10 km within the city (at most 25 km, the same zone): saved as a located place, the previous one kept', async () => {
    const storage = setup(RIYADH, T0 - 5 * GPS_REFRESH_EVERY_MS)
    const across = near(RIYADH, 0.2) // about 22 km
    const out = await refreshGpsPlace({ storage, now: () => T0, granted: granted(true), read: read(across) })
    expect(out).toEqual({ result: 'moved', place: across })
    expect(savedPlace(storage)).toEqual(across)
    expect(previousPlace(storage)).toEqual(RIYADH)
    expect(storage.getItem('muslim.place.gpsAt.v1')).toBe(String(T0))
    // and the next open within the hours does nothing
    const r = read(RIYADH)
    expect((await refreshGpsPlace({ storage, now: () => T0 + 60_000, granted: granted(true), read: r })).result).toBe('not-due')
    expect(r).not.toHaveBeenCalled()
  })
  it('another city (add-on 0072-add174 §2) is never saved by itself: it waits with the device’s time zone of the new reading', async () => {
    const storage = setup(RIYADH)
    const cairo: Place = { lat: 30.0444, lng: 31.2357, timeZone: 'Africa/Cairo', source: 'gps' }
    const out = await refreshGpsPlace({ storage, now: () => T0, granted: granted(true), read: read(cairo) })
    expect(out).toEqual({ result: 'elsewhere', place: RIYADH, pending: cairo })
    expect(savedPlace(storage)).toEqual(RIYADH)
  })
  it('no fix (timeout, services off): the saved place stays, and the attempt counts so the next open does not retry', async () => {
    const storage = setup(RIYADH)
    const r = vi.fn(async () => {
      throw new Error('unavailable')
    })
    expect(await refreshGpsPlace({ storage, now: () => T0, granted: granted(true), read: r })).toEqual({ result: 'failed', place: RIYADH })
    expect(savedPlace(storage)).toEqual(RIYADH)
    expect(storage.getItem('muslim.place.gpsAt.v1')).toBe(String(T0))
    expect((await refreshGpsPlace({ storage, now: () => T0 + 60_000, granted: granted(true), read: r })).result).toBe('not-due')
    expect(r).toHaveBeenCalledTimes(1)
  })
  it('a reading that never answers: given up after the limit, the saved place kept, counted as an attempt', async () => {
    const storage = setup(RIYADH)
    const r = vi.fn(() => new Promise<Place>(() => {}))
    expect(await refreshGpsPlace({ storage, now: () => T0, granted: granted(true), read: r, limitMs: 20 })).toEqual({ result: 'failed', place: RIYADH })
    expect(storage.getItem('muslim.place.gpsAt.v1')).toBe(String(T0))
  })
  it('a reading that is not a number changes nothing', async () => {
    const storage = setup(RIYADH)
    const out = await refreshGpsPlace({ storage, now: () => T0, granted: granted(true), read: read({ ...RIYADH, lat: Number.NaN }) })
    expect(out.result).toBe('same')
    expect(savedPlace(storage)).toEqual(RIYADH)
  })
  it('a city picked while the position was read stays the person’s choice', async () => {
    const storage = setup(RIYADH)
    const r = vi.fn(async () => {
      savePlace(CITY, storage, T0)
      return near(RIYADH, 1)
    })
    expect(await refreshGpsPlace({ storage, now: () => T0, granted: granted(true), read: r })).toEqual({ result: 'not-gps', place: CITY })
    expect(savedPlace(storage)).toEqual(CITY)
    expect(previousPlace(storage)).toBeNull()
  })
  it('a new located place from the tap meanwhile is not overwritten', async () => {
    const storage = setup(RIYADH)
    const tapped = near(RIYADH, 0.5)
    const r = vi.fn(async () => {
      savePlace(tapped, storage, T0)
      return near(RIYADH, 2)
    })
    expect((await refreshGpsPlace({ storage, now: () => T0, granted: granted(true), read: r })).result).toBe('not-gps')
    expect(savedPlace(storage)).toEqual(tapped)
  })
  it('the tap on «استعمل موقعي» (savePlace of a located place) counts as a reading; a city does not', () => {
    const storage = new Mem()
    savePlace(RIYADH, storage, T0)
    expect(storage.getItem('muslim.place.gpsAt.v1')).toBe(String(T0))
    const s2 = new Mem()
    savePlace(CITY, s2, T0)
    expect(s2.getItem('muslim.place.gpsAt.v1')).toBeNull()
  })
})

describe('locationGranted: the state only, never a prompt', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    native.on = false
    native.throws = false
    native.calls = 0
    native.perms = { location: 'granted', coarseLocation: 'granted' }
  })
  const web = (state: string | null, geo = true) => {
    const query = vi.fn(async () => ({ state }))
    const getCurrentPosition = vi.fn()
    vi.stubGlobal('navigator', { permissions: state === null ? undefined : { query }, geolocation: geo ? { getCurrentPosition, watchPosition: vi.fn() } : undefined })
    return { query, getCurrentPosition }
  }
  it('web: granted only when the Permissions API says granted', async () => {
    const a = web('granted')
    expect(await locationGranted()).toBe(true)
    expect(a.query).toHaveBeenCalledWith({ name: 'geolocation' })
    expect(a.getCurrentPosition).not.toHaveBeenCalled()
    web('prompt')
    expect(await locationGranted()).toBe(false)
    web('denied')
    expect(await locationGranted()).toBe(false)
  })
  it('web: no Permissions API or no geolocation: no', async () => {
    web(null)
    expect(await locationGranted()).toBe(false)
    web('granted', false)
    expect(await locationGranted()).toBe(false)
  })
  it('web: a query that throws: no', async () => {
    vi.stubGlobal('navigator', { permissions: { query: async () => Promise.reject(new Error('x')) }, geolocation: {} })
    expect(await locationGranted()).toBe(false)
  })
  it('the app: Capacitor checkPermissions, precise or approximate granted; prompt, denied or an error is a no', async () => {
    native.on = true
    expect(await locationGranted()).toBe(true)
    native.perms = { location: 'denied', coarseLocation: 'granted' }
    expect(await locationGranted()).toBe(true)
    native.perms = { location: 'prompt', coarseLocation: 'prompt' }
    expect(await locationGranted()).toBe(false)
    native.perms = { location: 'denied', coarseLocation: 'denied' }
    expect(await locationGranted()).toBe(false)
    native.perms = { location: 'prompt-with-rationale', coarseLocation: 'prompt-with-rationale' }
    expect(await locationGranted()).toBe(false)
    native.throws = true
    expect(await locationGranted()).toBe(false)
    expect(native.calls).toBe(6)
  })
})

describe('startGpsRefresh: after the first screen, on return to the screen, never at boot', () => {
  let listeners: Record<string, () => void>
  let events: string[]
  beforeEach(() => {
    vi.useFakeTimers()
    listeners = {}
    events = []
    const doc = {
      visibilityState: 'visible',
      addEventListener: (t: string, f: () => void) => (listeners[t] = f),
      removeEventListener: (t: string) => delete listeners[t],
    }
    vi.stubGlobal('document', doc)
    vi.stubGlobal('window', { dispatchEvent: (e: Event) => events.push(e.type) })
    vi.stubGlobal('navigator', { permissions: { query: async () => ({ state: 'prompt' }) }, geolocation: {} })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  it('nothing runs synchronously; the refresh waits for its delay; the cleanup removes the listener', async () => {
    const query = vi.fn(async () => ({ state: 'prompt' }))
    vi.stubGlobal('navigator', { permissions: { query }, geolocation: {} })
    const stop = startGpsRefresh(2000)
    expect(query).not.toHaveBeenCalled()
    expect(Object.keys(listeners)).toEqual(['visibilitychange'])
    stop()
    await vi.advanceTimersByTimeAsync(5000)
    expect(query).not.toHaveBeenCalled()
    expect(listeners).toEqual({})
  })
  it('after the delay: a located place in another city waits for the answer and is announced to the times page (add-on 0072-add174 §2); one reading, no watch', async () => {
    const mem = new Mem()
    mem.setItem('muslim.place.v1', JSON.stringify(RIYADH))
    vi.stubGlobal('localStorage', mem)
    const getCurrentPosition = vi.fn((ok: (p: unknown) => void, _err: unknown, opts: { enableHighAccuracy: boolean }) => {
      expect(opts.enableHighAccuracy).toBe(false)
      ok({ coords: { latitude: 21.4858, longitude: 39.1925 } })
    })
    const watchPosition = vi.fn()
    vi.stubGlobal('navigator', { permissions: { query: async () => ({ state: 'granted' }) }, geolocation: { getCurrentPosition, watchPosition } })
    const stop = startGpsRefresh(2000)
    await vi.advanceTimersByTimeAsync(1999)
    expect(getCurrentPosition).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await vi.waitFor(() => expect(events).toEqual(['muslim:place-pending']))
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(watchPosition).not.toHaveBeenCalled()
    expect(JSON.parse(mem.getItem('muslim.place.v1')!)).toEqual(RIYADH)
    expect(JSON.parse(mem.getItem('muslim.place.pending.v1')!)).toMatchObject({ lat: 21.4858, lng: 39.1925, source: 'gps' })
    // back to the screen within the hours: throttled, no second reading
    listeners.visibilitychange()
    await vi.advanceTimersByTimeAsync(10)
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
    stop()
  })
  it('hidden when the delay ends: nothing; back on the screen: it runs then; nearby: no event', async () => {
    const mem = new Mem()
    mem.setItem('muslim.place.v1', JSON.stringify(RIYADH))
    vi.stubGlobal('localStorage', mem)
    const getCurrentPosition = vi.fn((ok: (p: unknown) => void) => ok({ coords: { latitude: RIYADH.lat + 0.01, longitude: RIYADH.lng } }))
    vi.stubGlobal('navigator', { permissions: { query: async () => ({ state: 'granted' }) }, geolocation: { getCurrentPosition } })
    ;(document as { visibilityState: string }).visibilityState = 'hidden'
    const stop = startGpsRefresh(2000)
    await vi.advanceTimersByTimeAsync(3000)
    expect(getCurrentPosition).not.toHaveBeenCalled()
    listeners.visibilitychange()
    await vi.advanceTimersByTimeAsync(10)
    expect(getCurrentPosition).not.toHaveBeenCalled()
    ;(document as { visibilityState: string }).visibilityState = 'visible'
    listeners.visibilitychange()
    await vi.waitFor(() => expect(getCurrentPosition).toHaveBeenCalledTimes(1))
    await vi.advanceTimersByTimeAsync(10)
    expect(events).toEqual([])
    expect(JSON.parse(mem.getItem('muslim.place.v1')!)).toEqual(RIYADH)
    stop()
  })
  it('a city: the timer and the return do nothing, not even a permission check', async () => {
    const mem = new Mem()
    mem.setItem('muslim.place.v1', JSON.stringify(CITY))
    vi.stubGlobal('localStorage', mem)
    const query = vi.fn(async () => ({ state: 'granted' }))
    const getCurrentPosition = vi.fn()
    vi.stubGlobal('navigator', { permissions: { query }, geolocation: { getCurrentPosition } })
    const stop = startGpsRefresh(2000)
    await vi.advanceTimersByTimeAsync(3000)
    listeners.visibilitychange()
    await vi.advanceTimersByTimeAsync(10)
    expect(query).not.toHaveBeenCalled()
    expect(getCurrentPosition).not.toHaveBeenCalled()
    expect(JSON.parse(mem.getItem('muslim.place.v1')!)).toEqual(CITY)
    stop()
  })
})

describe('the caller and the rules around it', () => {
  const loc = fs.readFileSync(path.join(WEB, 'src/daily/location.ts'), 'utf8')
  const app = fs.readFileSync(path.join(WEB, 'src/App.tsx'), 'utf8')
  it('App.tsx starts it in an effect, never awaited', () => {
    expect(app).toMatch(/useEffect\(\(\) => startGpsRefresh\(\), \[\]\)/)
    expect(app).not.toMatch(/await\s+(refreshGpsPlace|startGpsRefresh)/)
  })
  it('no watch, no background, no «Always», no permission request in the location code', () => {
    expect(loc).not.toMatch(/watchPosition|requestPermissions|backgroundGeolocation|Always|clearWatch/)
  })
  it('usePlace listens to the same event the refresh sends', () => {
    expect(fs.readFileSync(path.join(WEB, 'src/v2/daily/place.tsx'), 'utf8')).toMatch(/const EVENT = PLACE_EVENT/)
  })
})
