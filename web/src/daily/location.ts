// The user's place (reply 0031-add10, §4): navigator.geolocation on a tap only; the coordinates stay on the device
// (localStorage) and are never sent to our server. Who declines picks a city from the GeoNames list (CC BY 4.0,
// «© GeoNames», geonames.org), which carries its own time zone. In the iOS/Android app the position comes from
// @capacitor/geolocation (reply 0033 §ب3), still only from the tap on «استعمل موقعي»: the system asks once, with the
// app's own permission text (ios/App/App/*.lproj/InfoPlist.strings), and the web view's second prompt never shows.
//
// A located place is read again when the app opens (Talal's decision of 5 November, «مع GPS يُحدَّث عند الفتح عند الحاجة
// مع حفظ السابق»; refreshGpsPlace below): only when the permission is already granted, never with a prompt, at most once
// every GPS_REFRESH_EVERY_MS, one position and no watch, nothing in the background. The saved place changes only when the
// new one is more than GPS_MOVE_M away, and the one it replaces is kept. A city picked from the list never changes.
import { isNative } from '../native/platform'
import { distanceM } from './mosques'
import type { LatLng } from './prayer'
import { deviceStorage } from '../storage/device'

/** `country`: the ISO code of a city picked from the list (add-on 0071-add13 §1, «تلقائي حسب البلد»); places saved
 *  before it, and located ones, go by their time zone (web/src/daily/method-auto.ts). */
export type Place = LatLng & { timeZone: string; name?: string; source: 'gps' | 'city'; country?: string }
/** One row of data/processed/cities.json: [name, arabicName, lat, lng, countryCode, timeZone, population]. */
export type CityRow = [string, string | null, number, number, string, string, number]

const KEY = 'muslim.place.v1'
/** When a located place was last read (the tap on «استعمل موقعي», or the last refresh tried), in ms since 1970. */
const GPS_AT_KEY = 'muslim.place.gpsAt.v1'
/** The located place a refresh replaced, kept as it was. */
const PREVIOUS_KEY = 'muslim.place.previous.v1'
/** What usePlace (web/src/v2/daily/place.tsx) and the app's device part listen to for a new place. */
export const PLACE_EVENT = 'muslim:place'
/** What the app's native part sends when the clock, the time zone or the day changed (web/src/native/time-watch.ts). */
export const TIME_EVENT = 'muslim:timechange'
/** A located place is read again on open at most this often. */
export const GPS_REFRESH_EVERY_MS = 3 * 3600_000
/** And replaced only when the new position is farther than this from it. */
export const GPS_MOVE_M = 10_000
/** After a flight (add-on 0072-add163 §٥, idea #2): the phone's time zone is no longer the located place's, so the place is
 *  read again at the next open without waiting the hours, at most this often while the two differ. */
export const GPS_ZONE_RETRY_MS = 15 * 60_000
/** The time zone the phone is in now. */
export const deviceZone = (): string | null => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null
  } catch {
    return null
  }
}

export function savedPlace(storage: Pick<Storage, 'getItem'> | undefined = deviceStorage): Place | null {
  try {
    const p = JSON.parse(storage?.getItem(KEY) ?? 'null') as Place | null
    return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && typeof p.timeZone === 'string' ? p : null
  } catch {
    return null
  }
}

export function savePlace(p: Place, storage: Pick<Storage, 'setItem'> | undefined = deviceStorage, now = Date.now()) {
  try {
    storage?.setItem(KEY, JSON.stringify(p))
    // a position just read: the next refresh is GPS_REFRESH_EVERY_MS from now
    if (p.source === 'gps') storage?.setItem(GPS_AT_KEY, String(now))
  } catch {}
}

/** Ask the browser (or, in the app, the system) for the position (call only from a tap). The time zone is the device's. */
export function locate(timeoutMs = 15_000): Promise<Place> {
  if (isNative()) return locateNative(timeoutMs)
  return new Promise((resolve, reject) => {
    if (!globalThis.navigator?.geolocation) return reject(new Error('no_geolocation'))
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, source: 'gps' }),
      (e) => reject(new Error(e.code === 1 ? 'denied' : 'unavailable')),
      { enableHighAccuracy: false, maximumAge: 10 * 60_000, timeout: timeoutMs },
    )
  })
}

async function locateNative(timeoutMs: number): Promise<Place> {
  const { Geolocation } = await import('@capacitor/geolocation')
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    // Our own limit as well as the plugin's: on Android 10 (im29) a coarse reading never answers and the plugin's
    // timeout never fires, so «نحدّد موقعك…» stayed for good (add146; the refresh on open has had the same guard
    // since f58354cd). Past the limit it is «unavailable», as for no fix.
    const pos = await Promise.race([
      Geolocation.getCurrentPosition({ enableHighAccuracy: false, maximumAge: 10 * 60_000, timeout: timeoutMs }),
      new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('timeout')), timeoutMs + 1000))),
    ])
    return { lat: pos.coords.latitude, lng: pos.coords.longitude, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, source: 'gps' }
  } catch {
    // Refused now or before («denied»), or no fix / location services off («unavailable»): the same two messages.
    const st = await Geolocation.checkPermissions().catch(() => null)
    throw new Error(st?.location === 'denied' ? 'denied' : 'unavailable')
  } finally {
    clearTimeout(timer)
  }
}

/** The located place a refresh replaced, or null. */
export function previousPlace(storage: Pick<Storage, 'getItem'> | undefined = deviceStorage): Place | null {
  try {
    const p = JSON.parse(storage?.getItem(PREVIOUS_KEY) ?? 'null') as Place | null
    return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? p : null
  } catch {
    return null
  }
}

/** A refresh is due: the place was located (a city never is), and it was last read GPS_REFRESH_EVERY_MS ago or more,
 *  never, or at a time after now (the clock moved back); or, given the phone's time zone (`zone`) and it is not the
 *  place's (a flight), GPS_ZONE_RETRY_MS ago or more. Still in the foreground only, with the permission already granted
 *  (refreshGpsPlace): nothing in the background. */
export function gpsRefreshDue(place: Place | null, lastAt: number | null, now: number, zone?: string | null): boolean {
  if (place?.source !== 'gps') return false
  if (lastAt === null || !Number.isFinite(lastAt)) return true
  if (lastAt > now + 60_000) return true
  if (zone && zone !== place.timeZone && now - lastAt >= GPS_ZONE_RETRY_MS) return true
  return now - lastAt >= GPS_REFRESH_EVERY_MS
}

/** The new position is far enough from the saved one to replace it. */
export const movedFar = (from: LatLng, to: LatLng): boolean => distanceM(from, to) > GPS_MOVE_M

/** Whether the position may be read with no prompt: the permission is already granted. Asks nothing: on the web the
 *  Permissions API's state (no API, no refresh), in the app Capacitor's checkPermissions (either precise or approximate
 *  location granted). Any error is a no. */
export async function locationGranted(): Promise<boolean> {
  try {
    if (isNative()) {
      const { Geolocation } = await import('@capacitor/geolocation')
      const st = await Geolocation.checkPermissions()
      return st.location === 'granted' || st.coarseLocation === 'granted'
    }
    const perms = globalThis.navigator?.permissions
    if (!perms?.query || !globalThis.navigator?.geolocation) return false
    return (await perms.query({ name: 'geolocation' as PermissionName })).state === 'granted'
  } catch {
    return false
  }
}

export type GpsRefresh = 'not-gps' | 'not-due' | 'not-granted' | 'failed' | 'same' | 'moved'
type RefreshDeps = {
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  now?: () => number
  granted?: () => Promise<boolean>
  read?: (timeoutMs: number) => Promise<Place>
  limitMs?: number
  /** The phone's time zone now (deviceZone); none: the hours alone decide. */
  zone?: () => string | null
}

/** The app's open: read a located place again when it is due and the permission is granted, and keep the new one only
 *  if it moved more than GPS_MOVE_M (the one replaced goes to previousPlace). Never prompts, never waits for anything
 *  the caller needs: call it after the first screen, without awaiting it. `place` is the saved place afterwards. */
export async function refreshGpsPlace(deps: RefreshDeps = {}): Promise<{ result: GpsRefresh; place: Place | null }> {
  const storage = deps.storage ?? deviceStorage
  const now = deps.now ?? Date.now
  const before = savedPlace(storage)
  if (before?.source !== 'gps') return { result: 'not-gps', place: before }
  let lastAt: number | null = null
  try {
    const raw = storage?.getItem(GPS_AT_KEY)
    lastAt = raw == null ? null : Number(raw)
  } catch {}
  if (!gpsRefreshDue(before, lastAt, now(), deps.zone?.())) return { result: 'not-due', place: before }
  if (!(await (deps.granted ?? locationGranted)())) return { result: 'not-granted', place: before }
  // the attempt counts, so a phone with no fix does not try at every open
  try {
    storage?.setItem(GPS_AT_KEY, String(now()))
  } catch {}
  let next: Place
  // the reading's own timeout, and ours beside it: a location service that never answers (seen on the Android 10
  // emulator) leaves the saved place as it is
  const limit = deps.limitMs ?? 15_000
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    next = await Promise.race([
      (deps.read ?? locate)(10_000),
      new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('timeout')), limit))),
    ])
  } catch {
    return { result: 'failed', place: before }
  } finally {
    clearTimeout(timer)
  }
  // the person may have picked a place while the position was read: theirs stays
  const current = savedPlace(storage)
  if (current?.source !== 'gps' || current.lat !== before.lat || current.lng !== before.lng) return { result: 'not-gps', place: current }
  if (!Number.isFinite(next.lat) || !Number.isFinite(next.lng) || !movedFar(before, next)) return { result: 'same', place: before }
  const place: Place = { lat: next.lat, lng: next.lng, timeZone: next.timeZone, source: 'gps' }
  try {
    storage?.setItem(PREVIOUS_KEY, JSON.stringify(before))
  } catch {}
  savePlace(place, storage, now())
  return { result: 'moved', place }
}

/** refreshGpsPlace a moment after the app opens, each time it comes back to the screen (the throttle decides), and when
 *  the app's native part says the clock or the time zone changed («muslim:timechange», web/src/native/time-watch.ts),
 *  with the phone's time zone (a flight makes it due); PLACE_EVENT when the place moved. Returns the cleanup (for a
 *  React effect). */
export function startGpsRefresh(delayMs = 2000): () => void {
  let busy = false
  const run = () => {
    if (busy || globalThis.document?.visibilityState === 'hidden') return
    busy = true
    void refreshGpsPlace({ zone: deviceZone })
      .then(({ result }) => {
        if (result === 'moved') window.dispatchEvent(new Event(PLACE_EVENT))
      })
      .catch(() => undefined)
      .finally(() => (busy = false))
  }
  const t = setTimeout(run, delayMs)
  const visible = () => document.visibilityState === 'visible' && run()
  document.addEventListener('visibilitychange', visible)
  const w = globalThis.window as (Window & typeof globalThis) | undefined
  w?.addEventListener?.(TIME_EVENT, run)
  return () => {
    clearTimeout(t)
    document.removeEventListener('visibilitychange', visible)
    w?.removeEventListener?.(TIME_EVENT, run)
  }
}

const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ًͯ-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase().trim()

/** Cities whose name (Latin or Arabic) starts with the query, the most populous first. */
export function searchCities(rows: CityRow[], q: string, limit = 20, local?: (r: CityRow) => string | undefined): CityRow[] {
  const f = fold(q)
  if (!f) return []
  const out: CityRow[] = []
  for (const r of rows) {
    const l = local?.(r)
    if (fold(r[0]).startsWith(f) || (r[1] && fold(r[1]).startsWith(f)) || (l && fold(l).startsWith(f))) out.push(r)
    if (out.length >= limit) break
  }
  return out
}

export const placeFromCity = (r: CityRow): Place => ({ lat: r[2], lng: r[3], timeZone: r[5], name: r[1] ?? r[0], source: 'city', country: r[4] })
