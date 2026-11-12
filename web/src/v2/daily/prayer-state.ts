// The next and previous of the five prayers, and a minute clock (from PrayerTimes.tsx, add-on 0072-add160 §ب12): the
// home page's line and cards read them without the prayer times screen's code, which loads when that screen opens.
import { useEffect, useState } from 'react'
import { dayTimes, ymdIn, type DayTimes } from '../../daily/prayer'
import type { Place } from '../../daily/location'
import { prayerOptions, resolvePrayer, type PrayerChoices } from './store'

export type Five = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
const FIVE: Five[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
const DAY = 86_400_000

/** A minute clock: re-renders on each minute. */
export function useNow(stepMs = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), stepMs)
    return () => clearInterval(id)
  }, [stepMs])
  return now
}

/** Today's times, the next of the five and the previous one, for a place, at an instant. «تلقائي حسب البلد» follows
 *  the place given here, so a change of place changes the method, the Asr and the minutes with it. `known`: today's
 *  times when the caller has them already, from the same resolved options (the home's line reads them from the adhan
 *  object the date card's sky reads: web/src/v2/daily/day-clock.ts). */
export function prayerState(place: Place, now: Date, choices: PrayerChoices, known?: DayTimes) {
  const opts = prayerOptions(resolvePrayer(choices, place))
  const today = known ?? dayTimes(place, ymdIn(now, place.timeZone), opts)
  let next: { name: Five; at: Date } | null = null
  for (const n of FIVE) if (today[n] > now) (next ??= { name: n, at: today[n] })
  let prev: { name: Five; at: Date }
  if (!next) {
    const tomorrow = dayTimes(place, ymdIn(new Date(now.getTime() + DAY), place.timeZone), opts)
    next = { name: 'fajr', at: tomorrow.fajr }
    prev = { name: 'isha', at: today.isha }
  } else if (next.name === 'fajr') {
    const yesterday = dayTimes(place, ymdIn(new Date(now.getTime() - DAY), place.timeZone), opts)
    prev = { name: 'isha', at: yesterday.isha }
  } else prev = { name: FIVE[FIVE.indexOf(next.name) - 1], at: today[FIVE[FIVE.indexOf(next.name) - 1]] }
  return { today, next, prev }
}
