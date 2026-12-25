// The next and previous of the five prayers, and a minute clock (from PrayerTimes.tsx, add-on 0072-add160 §ب12): the
// home page's line and cards read them without the prayer times screen's code, which loads when that screen opens.
import { useEffect, useState } from 'react'
import { dayTimes, ymdIn, type DayTimes } from '../../daily/prayer'
import { prayerNow, type Five, type PrayerNow } from '../../daily/prayer-window'
import type { Place } from '../../daily/location'
import { prayerOptions, resolvePrayer, type PrayerChoices } from './store'

export type { Five, PrayerNow }
const FIVE: Five[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
const DAY = 86_400_000

/** A minute clock: re-renders on each minute, and at once when the app comes back from the background (add-on
 *  0072-add271 §5: the visibility change, Capacitor's «resume» and pageshow, as day-clock.ts). */
export function useNow(stepMs = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const id = setInterval(tick, stepMs)
    const onVisible = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', onVisible)
    document.addEventListener('resume', tick)
    window.addEventListener('pageshow', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      document.removeEventListener('resume', tick)
      window.removeEventListener('pageshow', tick)
    }
  }, [stepMs])
  return now
}

/** Today's times, the next of the five and the previous one, and the prayer whose time is current (add-on 0072-add271
 *  §1: `now`, from the one source, web/src/daily/prayer-window.ts), for a place, at an instant. «تلقائي حسب البلد»
 *  follows the place given here, so a change of place changes the method, the Asr and the minutes with it. `known`:
 *  today's times when the caller has them already, from the same resolved options (the home's line reads them from the
 *  adhan object the date card's sky reads: web/src/v2/daily/day-clock.ts). The times themselves are dayTimes's. */
export function prayerState(place: Place, now: Date, choices: PrayerChoices, known?: DayTimes) {
  const opts = prayerOptions(resolvePrayer(choices, place))
  const today = known ?? dayTimes(place, ymdIn(now, place.timeZone), opts)
  // Yesterday's and tomorrow's civil dates at the place: a day either side of today's noon, in the place's zone.
  const noon = new Date(today.dhuhr.getTime())
  const yesterday = dayTimes(place, ymdIn(new Date(noon.getTime() - DAY), place.timeZone), opts)
  const tomorrow = dayTimes(place, ymdIn(new Date(noon.getTime() + DAY), place.timeZone), opts)
  const cur = prayerNow(yesterday, today, tomorrow, now)
  const next: { name: Five; at: Date } = { name: cur.next, at: cur.nextAt }
  // the last of the three days' before it: after midnight the next may still be yesterday's Maghrib or Isha
  // (no Array.at here: the home stands on this line, and iOS 15.0 to 15.3 has none)
  const before = [yesterday, today, tomorrow].flatMap((d) => FIVE.map((name) => ({ name, at: d[name] }))).filter((x) => x.at < next.at)
  const prev = before[before.length - 1]
  return { today, next, prev, now: cur }
}
