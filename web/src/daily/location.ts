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
// Another city (add-on 0072-add174 §2, «تنبيه عند تغيّر المدينة بعد سفر»): a new reading farther than CITY_CHANGE_M, or
// in another time zone, is never saved by itself: it waits as the pending place, and the times page asks «يبدو أنك في
// مدينة أخرى، أحدّث المواقيت؟». A move within the city (more than GPS_MOVE_M, at most CITY_CHANGE_M, the same zone) is
// kept as before (the decision of 5 November): the times move by about a minute at the most.
import { isNative, platform } from '../native/platform'
import { distanceM } from './mosques'
import type { LatLng } from './prayer'
import { deviceStorage } from '../storage/device'

/** `country`: the ISO code of a city picked from the list (add-on 0071-add13 §1, «تلقائي حسب البلد»); places saved
 *  before it, and located ones, go by their time zone (web/src/daily/method-auto.ts). `nameLang`: the interface language
 *  a picked city's `name` is written in; in another language the name is looked up again (web/src/v2/daily/place.tsx
 *  placeNameIn, 1.3.2 item 2.3). `nameEd`: the edition of that language's names it was taken from (NAMES_EDITION). */
export type Place = LatLng & { timeZone: string; name?: string; source: 'gps' | 'city'; country?: string; nameLang?: string; nameEd?: number }
/** The languages whose names in the list were put right after it shipped, and the edition they are at: a city saved with a name
 *  of an earlier one is named again, once, with nothing asked (Arabic, 25 December 2026: «القدس» for «أورسالم»; and the same city's
 *  name in Persian, Urdu and Kurdish). */
export const NAMES_EDITION: Readonly<Record<string, number | undefined>> = { ar: 2, fa: 2, ur: 2, ku: 2 }
/** One row of data/processed/cities.json: [name, arabicName, lat, lng, countryCode, timeZone, population], and in the app's list
 *  the Arabic name it was shown by before, searched and never shown («استانبول»; scripts/daily/city-names-ar.mjs). */
export type CityRow = [string, string | null, number, number, string, string, number, string?]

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
/** Farther than this from the saved place, or in another time zone, is another city (add-on 0072-add174 §2): asked, never
 *  applied by itself. A minute of the sun's time is about 28 km of longitude at the equator and 14 km at 60°, so 25 km
 *  keeps the prompt for a move that changes the times by a minute or more, and leaves a move across a large city alone. */
export const CITY_CHANGE_M = 25_000
/** The reading of another city waiting for the person's answer, and the one they answered «ليس الآن» to. */
const PENDING_KEY = 'muslim.place.pending.v1'
const DECLINED_KEY = 'muslim.place.declined.v1'
/** What the times page listens to for a new pending place. */
export const PENDING_EVENT = 'muslim:place-pending'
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
export function locate(timeoutMs = 15_000, ask = true): Promise<Place> {
  if (isNative()) return locateNative(timeoutMs, ask)
  return new Promise((resolve, reject) => {
    if (!globalThis.navigator?.geolocation) return reject(new Error('no_geolocation'))
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, source: 'gps' }),
      (e) => reject(new Error(e.code === 1 ? 'denied' : 'unavailable')),
      { enableHighAccuracy: false, maximumAge: 10 * 60_000, timeout: timeoutMs },
    )
  })
}

async function locateNative(timeoutMs: number, ask: boolean): Promise<Place> {
  const { Geolocation } = await import('@capacitor/geolocation')
  // The iPhone's question first, where it has no answer yet: the plugin's own may come minutes late, and the limit below is for the reading,
  // not for the person. What is refused or off is told by the reading, as before; closed with no answer, there is none: the plugin would ask
  // again, late.
  if (ask && platform() === 'ios' && (await (await import('../native/place-ask')).askPlace().catch(() => '')) === 'prompt') throw new Error('unavailable')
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
  } catch (e) {
    // Refused now or before («denied»), or no fix / location services off («unavailable»): the same two messages. By the plugin's own
    // word first: refused once on Android the permission may still be asked for, and its state does not say «denied».
    const st = await Geolocation.checkPermissions().catch(() => null)
    throw new Error((e as { code?: string } | null)?.code === 'OS-PLUG-GLOC-0003' || (st && locationRefused(st)) ? 'denied' : 'unavailable')
  } finally {
    clearTimeout(timer)
  }
}

/** The person refused the location. The approximate one is enough, and on Android the only one asked for (AndroidManifest.xml):
 *  `location` there is both together, and says «denied» of a phone that gave the approximate one. */
export const locationRefused = (st: { location: string; coarseLocation?: string }): boolean => (st.coarseLocation ?? st.location) === 'denied'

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

/** The new position is in another city (add-on 0072-add174 §2): farther than CITY_CHANGE_M, or in another time zone. */
export const otherCity = (from: Place, to: Place): boolean => distanceM(from, to) > CITY_CHANGE_M || (!!to.timeZone && !!from.timeZone && to.timeZone !== from.timeZone)

function readPlace(storage: Pick<Storage, 'getItem'> | undefined, key: string): Place | null {
  try {
    const p = JSON.parse(storage?.getItem(key) ?? 'null') as Place | null
    return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && typeof p.timeZone === 'string' ? p : null
  } catch {
    return null
  }
}
type RW = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>
const drop = (storage: RW | undefined, key: string) => {
  try {
    if (storage?.getItem(key) == null) return
    if (storage.removeItem) storage.removeItem(key)
    else storage?.setItem(key, 'null')
  } catch {}
}

/** The located place of another city waiting for the person's answer, or null. */
export const pendingPlace = (storage: Pick<Storage, 'getItem'> | undefined = deviceStorage): Place | null => readPlace(storage, PENDING_KEY)

/** «نعم، حدّثها»: the pending place becomes the saved one (the one it replaces kept as previousPlace). Returns it, or
 *  null when nothing was waiting. */
export function acceptPendingPlace(storage: RW | undefined = deviceStorage, now = Date.now()): Place | null {
  const next = pendingPlace(storage)
  if (!next) return null
  const before = savedPlace(storage)
  try {
    if (before) storage?.setItem(PREVIOUS_KEY, JSON.stringify(before))
  } catch {}
  savePlace(next, storage, now)
  clearPendingPlace(storage)
  return next
}

/** «ليس الآن»: the times stay; the same city is not asked about again until the person is back or picks a place. */
export function declinePendingPlace(storage: RW | undefined = deviceStorage) {
  const p = pendingPlace(storage)
  try {
    if (p) storage?.setItem(DECLINED_KEY, JSON.stringify(p))
  } catch {}
  drop(storage, PENDING_KEY)
}

/** A place the person chose (a city, or the tap on «استعمل موقعي»): nothing waits any more. */
export function clearPendingPlace(storage: RW | undefined = deviceStorage) {
  drop(storage, PENDING_KEY)
  drop(storage, DECLINED_KEY)
}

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

/** `elsewhere`: another city, waiting for the person's answer (pendingPlace); `declined`: the city they said «ليس الآن» to. */
export type GpsRefresh = 'not-gps' | 'not-due' | 'not-granted' | 'failed' | 'same' | 'moved' | 'elsewhere' | 'declined'
type RefreshDeps = {
  storage?: RW
  now?: () => number
  granted?: () => Promise<boolean>
  read?: (timeoutMs: number) => Promise<Place>
  limitMs?: number
  /** The phone's time zone now (deviceZone); none: the hours alone decide. */
  zone?: () => string | null
}

/** The app's open: read a located place again when it is due and the permission is granted, and keep the new one only
 *  if it moved more than GPS_MOVE_M within the city (the one replaced goes to previousPlace); another city waits for the
 *  person's answer (pendingPlace). Never prompts, never waits for anything the caller needs: call it after the first
 *  screen, without awaiting it. `place` is the saved place afterwards. */
export async function refreshGpsPlace(deps: RefreshDeps = {}): Promise<{ result: GpsRefresh; place: Place | null; pending?: Place }> {
  const storage = deps.storage ?? deviceStorage
  const now = deps.now ?? Date.now
  const before = savedPlace(storage)
  if (before?.source !== 'gps') return { result: 'not-gps', place: before }
  let lastAt: number | null = null
  try {
    const raw = storage?.getItem(GPS_AT_KEY)
    lastAt = raw == null ? null : Number(raw)
  } catch {}
  // A zone the pending or the declined city already has does not make the reading due sooner (the flight is known).
  const zone = deps.zone?.()
  const known = !!zone && [pendingPlace(storage), readPlace(storage, DECLINED_KEY)].some((p) => p?.timeZone === zone)
  if (!gpsRefreshDue(before, lastAt, now(), known ? null : zone)) return { result: 'not-due', place: before }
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
      (deps.read ?? ((ms) => locate(ms, false)))(10_000),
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
  if (!Number.isFinite(next.lat) || !Number.isFinite(next.lng)) return { result: 'same', place: before }
  if (!movedFar(before, next)) {
    // back where the saved place is: nothing waits, and a city declined before may be asked about again
    clearPendingPlace(storage)
    return { result: 'same', place: before }
  }
  const place: Place = { lat: next.lat, lng: next.lng, timeZone: next.timeZone, source: 'gps' }
  if (otherCity(before, place)) {
    const declined = readPlace(storage, DECLINED_KEY)
    if (declined && !otherCity(declined, place)) return { result: 'declined', place: before }
    try {
      storage?.setItem(PENDING_KEY, JSON.stringify(place))
    } catch {}
    return { result: 'elsewhere', place: before, pending: place }
  }
  // a move within the city: kept as before, and a question about another city no longer stands
  clearPendingPlace(storage)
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
        if (result === 'elsewhere') window.dispatchEvent(new Event(PENDING_EVENT))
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

/** Cities whose name (Latin or Arabic, or the Arabic one they had before) starts with the query, the most populous first. `local`: its
 *  name in the reader's language, or the names to look it up by there. */
export function searchCities(rows: CityRow[], q: string, limit = 20, local?: (r: CityRow) => string | undefined | readonly (string | undefined)[]): CityRow[] {
  const f = fold(q)
  if (!f) return []
  const out: CityRow[] = []
  for (const r of rows) {
    if ([r[0], r[1], r[7]].concat(local?.(r) ?? []).some((n) => n && fold(n).startsWith(f))) out.push(r)
    if (out.length >= limit) break
  }
  return out
}

export const placeFromCity = (r: CityRow): Place => ({ lat: r[2], lng: r[3], timeZone: r[5], name: r[1] ?? r[0], source: 'city', country: r[4] })
