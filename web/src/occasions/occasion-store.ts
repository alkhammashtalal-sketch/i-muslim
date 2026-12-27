// The occasions on the device (occasions-148; the rules in engine.ts, the evidence in relay/w1/topics/occasions.md):
// what the app shows now, applied only when it interrupts nothing. App.tsx tells this file of the launch, of each screen
// change and of each return to the foreground; the Ramadan card, the Ramadan page (and the occasions built later) read
// `useOccasions`. The suhoor's days do not wait for this: they are the native alarms' days, by date (suhoor.ts reads
// engine.ts occasionOnDay with the server's kill switch).
//
// At the first render nothing waits for the network: the last server file kept on the device decides (the launch), then
// the server's answer applies as a return does: at rest, outside the prayers' quiet windows, else at the next screen.
// One thing never waits: an Eid that is not (any more), called off or moved to another day by the server's file, or over
// at its Maghrib, leaves the screen at once, over a reading and in a prayer's quiet window alike (leaveEid); while one is
// shown the file is read again every few minutes, so calling it off reaches a home that lies open (watchEid).
import { useSyncExternalStore } from 'react'
import { totalOffset } from '../daily/hijri'
import { deviceZone, PLACE_EVENT, savedPlace } from '../daily/location'
import { dayTimes, ymdIn, type LatLng, type PrayerOptions, type Ymd } from '../daily/prayer'
import { addDays } from '../native/add-days'
import { inQuiet, quietWindows } from '../native/update-rules'
import { GLOBAL_OFFSET_TTL_MS, lastServerHijri, loadHijriOffset, loadPrayerPrefs, loadServerHijri, prayerOptions, whenServerHijri, type ServerHijri } from '../v2/daily/store'
import { eidsOf } from './eid-rule'
import { activeKeys, isEid, mayApply, occasionsAt, switchAtOf, type DayTimes, type OccasionKey, type OccasionState, type SwitchAt, type Trigger } from './engine'

const zone = () => savedPlace()?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

/** A place's Fajr and Maghrib for the engine with the times screen's options (null without a place: the civil day). */
export function timesAt(place: LatLng | null, opts: PrayerOptions | null): DayTimes | null {
  if (!place || !opts) return null
  return (d: Ymd) => {
    try {
      const t = dayTimes(place, d, opts)
      return { fajr: t.fajr.getTime(), maghrib: t.maghrib.getTime() }
    } catch {
      return null
    }
  }
}
function placeTimes(): DayTimes | null {
  const place = savedPlace()
  return place ? timesAt(place, prayerOptions(loadPrayerPrefs(place))) : null
}
/** An occasion's switch hour as the server's file last read gives it (engine.ts switchAtOf). */
export const switchHour = (key: OccasionKey): SwitchAt => switchAtOf(key, lastServerHijri().occasions)

/** The six bells of yesterday, today and tomorrow at the saved place (review.ts bellTimes, without its module). */
function bells(now: Date): number[] {
  const place = savedPlace()
  if (!place) return []
  try {
    const opts = prayerOptions(loadPrayerPrefs(place))
    const today = ymdIn(now, place.timeZone)
    return [-1, 0, 1].flatMap((k) => {
      const t = dayTimes(place, addDays(today, k), opts)
      return [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map((x) => x.getTime())
    })
  } catch {
    return []
  }
}

/** Within a prayer's quiet window now: nothing is asked of the person then (native/OccasionIcon.tsx). */
export const quietNow = (now = new Date()): boolean => inQuiet(now.getTime(), quietWindows(bells(now)))

/** The total Hijri offset (the person's and the server's) a server file gives. */
const offsetOf = (server: ServerHijri) => totalOffset(loadHijriOffset(), server.offset)

/** Every occasion's state now, with a server file. The months it names are said to who its announcements are for (eid-rule.ts
 *  `kingdom`): elsewhere the month may end another evening. */
function statesAt(server: ServerHijri, now: Date): OccasionState[] {
  const known = eidsOf(server, [zone(), deviceZone()])
  const named = known.kingdom === undefined ? undefined : known.named
  return occasionsAt({ now, timeZone: zone(), offset: offsetOf(server), config: server.occasions, times: placeTimes(), named, ...(import.meta.env.VITE_OCC_LANTERNS === 'on' ? { phoneZone: deviceZone() ?? undefined } : {}) })
}
/** The occasions the date wants now, with a server file. */
export const wantedOccasions = (server: ServerHijri, now = new Date()): OccasionKey[] => activeKeys(statesAt(server, now))

let shown: readonly OccasionKey[] | null = null
/** The offset `shown` was decided with, applied with it and only with it (occasions-148 review): the Ramadan card and
 *  page count their days by this, never by another read (hijri-offset.ts once started at 0), so a true Ramadan day the
 *  engine shows is never «off» on the card. */
let shownOffset = 0
/** Ramadan is shown on the night nobody has said is still its own (engine.ts `waits`): applied with the keys, as the offset is. */
let shownWaits = false
const subs = new Set<() => void>()
const same = (a: readonly OccasionKey[] | null, b: readonly OccasionKey[] | null) => !!a && !!b && a.length === b.length && a.every((k, i) => k === b[i])
function show(next: readonly OccasionKey[], offset: number, waits: boolean) {
  if (same(shown, next) && offset === shownOffset && waits === shownWaits) return
  if (!same(shown, next)) shown = next
  shownOffset = offset
  shownWaits = waits
  if (import.meta.env.VITE_OCC_LANTERNS === 'on') armEidEnd()
  for (const f of subs) f()
}

/** The clock of the last look (the tests give their own). */
let clock = () => new Date()
/** An Eid shown that is an Eid no more, by the server's file, the clock or the city, leaves now; the rest of what is
 *  shown stays as it is until it may change (engine.ts mayApply). */
function leaveEid(server: ServerHijri, now = clock()) {
  if (!shown?.some(isEid)) return
  const wanted = wantedOccasions(server, now)
  show(
    shown.filter((k) => !isEid(k) || wanted.includes(k)),
    shownOffset,
    shownWaits,
  )
}
/** While an Eid is shown, one timer to its Maghrib (the home may lie open past it), and the server's file read again a
 *  little after each read has served its time (store.ts GLOBAL_OFFSET_TTL_MS; whenServerHijri takes the answer); neither
 *  otherwise. */
let eidEnd: ReturnType<typeof setTimeout> | null = null
let eidWatch: ReturnType<typeof setInterval> | null = null
export const EID_WATCH_MS = GLOBAL_OFFSET_TTL_MS + 1000
function armEidEnd() {
  if (eidEnd !== null) clearTimeout(eidEnd)
  if (eidWatch !== null) clearInterval(eidWatch)
  eidEnd = null
  eidWatch = null
  if (!shown?.some(isEid)) return
  const now = clock()
  const at = placeTimes()?.(ymdIn(now, zone()))?.maghrib
  if (at && at > now.getTime()) eidEnd = setTimeout(eidAgain, at - now.getTime() + 500)
  eidWatch = setInterval(() => void loadServerHijri().catch(() => undefined), EID_WATCH_MS)
}
const eidAgain = () => leaveEid(lastServerHijri())
// every good read of the server's file, whoever asked for it
if (import.meta.env.VITE_OCC_LANTERNS === 'on') whenServerHijri((s) => leaveEid(s))
function showNow(server: ServerHijri, now: Date) {
  const s = statesAt(server, now)
  show(activeKeys(s), offsetOf(server), s.some((x) => x.active && x.waits))
}
const first = (now: Date) => showNow(lastServerHijri(), now)

/** Look again: the date and the server now, shown if `trigger` allows (engine.ts mayApply), else kept for later. */
export async function refreshOccasions(trigger: Trigger, atRest: boolean, now = () => new Date()): Promise<readonly OccasionKey[]> {
  if (import.meta.env.VITE_OCC_LANTERNS === 'on') clock = now
  if (shown === null) first(now())
  // over by the clock or the kept file: gone before the network is asked, not after it answers or gives up
  if (import.meta.env.VITE_OCC_LANTERNS === 'on') leaveEid(lastServerHijri(), now())
  const server = await loadServerHijri().catch(() => lastServerHijri())
  const at = now()
  if (import.meta.env.VITE_OCC_LANTERNS === 'on') leaveEid(server, at)
  // A launch's server answer comes after the first screen: from then on it is a return (never over a reading).
  const t: Trigger = trigger === 'launch' ? 'resume' : trigger
  // engine.ts latch, with the offset applied together with the keys
  if (mayApply(t, { now: at.getTime(), atRest, quiet: quietWindows(bells(at)) })) showNow(server, at)
  return shown!
}

/** What shows now (the launch's value from the device's copy at the first call). */
export function shownOccasions(now = new Date()): readonly OccasionKey[] {
  if (shown === null) first(now)
  return shown!
}
/** The offset the occasions shown were decided with (the Ramadan card and page count their days by it). */
export function occasionOffset(now = new Date()): number {
  if (shown === null) first(now)
  return shownOffset
}
const subscribe = (f: () => void) => {
  subs.add(f)
  // another city chosen: an Eid announced for the one before it is not this one's (a listener while anything reads this)
  if (import.meta.env.VITE_OCC_LANTERNS === 'on' && subs.size === 1) window.addEventListener(PLACE_EVENT, eidAgain)
  return () => {
    subs.delete(f)
    if (import.meta.env.VITE_OCC_LANTERNS === 'on' && !subs.size) window.removeEventListener(PLACE_EVENT, eidAgain)
  }
}
export function useOccasions(): readonly OccasionKey[] {
  return useSyncExternalStore(subscribe, () => shownOccasions(), () => shownOccasions())
}
/** Ramadan as it is shown, for what names its day (the card, the page «رمضان»): not on the night nobody has said is still its own,
 *  where the look alone stays up. */
export const shownRamadanDays = () => shownOccasions().includes('ramadan') && !shownWaits
export const useRamadanDays = (): boolean => useSyncExternalStore(subscribe, shownRamadanDays, shownRamadanDays)
export function useOccasionOffset(): number {
  return useSyncExternalStore(subscribe, () => occasionOffset(), () => occasionOffset())
}

/** For the tests and the fake clock: forget what was shown (a cold launch). */
export const resetOccasions = () => {
  shown = null
  shownOffset = 0
  shownWaits = false
  if (import.meta.env.VITE_OCC_LANTERNS === 'on') armEidEnd()
}
