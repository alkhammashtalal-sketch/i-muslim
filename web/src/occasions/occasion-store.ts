// The occasions on the device (occasions-148; the rules in engine.ts, the evidence in relay/w1/topics/occasions.md):
// what the app shows now, applied only when it interrupts nothing. App.tsx tells this file of the launch, of each screen
// change and of each return to the foreground; the Ramadan card, the Ramadan page (and the occasions built later) read
// `useOccasions`. The suhoor's days do not wait for this: they are the native alarms' days, by date (suhoor.ts reads
// engine.ts occasionOnDay with the server's kill switch).
//
// At the first render nothing waits for the network: the last server file kept on the device decides (the launch), then
// the server's answer applies as a return does: at rest, outside the prayers' quiet windows, else at the next screen.
import { useSyncExternalStore } from 'react'
import { totalOffset } from '../daily/hijri'
import { savedPlace } from '../daily/location'
import { dayTimes, ymdIn, type LatLng, type PrayerOptions, type Ymd } from '../daily/prayer'
import { addDays } from '../native/add-days'
import { quietWindows } from '../native/update-rules'
import { lastServerHijri, loadHijriOffset, loadPrayerPrefs, loadServerHijri, prayerOptions, type ServerHijri } from '../v2/daily/store'
import { activeKeys, latch, occasionsAt, switchAtOf, type DayTimes, type OccasionKey, type SwitchAt, type Trigger } from './engine'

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

/** The occasions the date wants now, with a server file. */
export function wantedOccasions(server: ServerHijri, now = new Date()): OccasionKey[] {
  return activeKeys(occasionsAt({ now, timeZone: zone(), offset: totalOffset(loadHijriOffset(), server.offset), config: server.occasions, times: placeTimes() }))
}

let shown: readonly OccasionKey[] | null = null
const subs = new Set<() => void>()
const same = (a: readonly OccasionKey[] | null, b: readonly OccasionKey[] | null) => !!a && !!b && a.length === b.length && a.every((k, i) => k === b[i])
function show(next: readonly OccasionKey[]) {
  if (same(shown, next)) return
  shown = next
  for (const f of subs) f()
}

/** Look again: the date and the server now, shown if `trigger` allows (engine.ts mayApply), else kept for later. */
export async function refreshOccasions(trigger: Trigger, atRest: boolean, now = () => new Date()): Promise<readonly OccasionKey[]> {
  if (shown === null) show(wantedOccasions(lastServerHijri(), now()))
  const server = await loadServerHijri().catch(() => lastServerHijri())
  const at = now()
  // A launch's server answer comes after the first screen: from then on it is a return (never over a reading).
  const t: Trigger = trigger === 'launch' ? 'resume' : trigger
  show(latch(shown, wantedOccasions(server, at), t, { now: at.getTime(), atRest, quiet: quietWindows(bells(at)) }))
  return shown!
}

/** What shows now (the launch's value from the device's copy at the first call). */
export function shownOccasions(now = new Date()): readonly OccasionKey[] {
  if (shown === null) show(wantedOccasions(lastServerHijri(), now))
  return shown!
}
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}
export function useOccasions(): readonly OccasionKey[] {
  return useSyncExternalStore(subscribe, () => shownOccasions())
}
export const useOccasion = (key: OccasionKey): boolean => useOccasions().includes(key)

/** For the tests and the fake clock: forget what was shown (a cold launch). */
export const resetOccasions = () => {
  shown = null
}
