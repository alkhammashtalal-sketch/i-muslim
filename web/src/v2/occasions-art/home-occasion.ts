// «الصلاة القادمة» while an occasion is shown (boards home-ramadan-*, home-fitr, home-adha): in Ramadan the band names the
// countdown and the count stands large under it (the Ramadan page's own words and count: strings-ramadan.ts, ramadan-
// model.ts countdownAt, the fast's days as the occasions engine shows them); on an Eid the band names the Eid and under
// it the greeting, as Ibn Baz gives it from the Salaf (fatwa 2433, occasions.md §3.3), letter for letter and in Arabic in
// every language. OccasionHead.tsx draws the two lines.
import { useMemo } from 'react'
import type { Lang } from '../../../../shared/api'
import type { Place } from '../../daily/location'
import { ymdIn } from '../../daily/prayer'
import { useOccasionOffset } from '../../occasions/occasion-store'
import { duration } from '../daily/format'
import { countdownAt, ramadanOf } from '../daily/ramadan/ramadan-model'
import { RAMADAN } from '../daily/ramadan/strings-ramadan'
import { prayerOptions, type PrayerPrefs } from '../daily/store'
import { TODAY } from '../daily/strings-today'
import { HOME } from '../home/strings'
import type { OccasionArt } from './model'

/** «تقبل الله منا ومنك» (Ibn Baz, «حكم التهنئة يوم العيد والمعانقة والمصافحة», binbaz.org.sa/fatwas/2433): never edited,
 *  never translated here. */
export const EID_GREETING = 'تقبل الله منا ومنك'

export type HomeOccasion = { title: string; big: string; greeting: boolean }

/** What the home's band and its large line say, or null: no occasion, or Ramadan with no city chosen (no count). */
export function useHomeOccasion(art: OccasionArt | null, lang: Lang, place: Place | null, prefs: PrayerPrefs, now: Date): HomeOccasion | null {
  const offset = useOccasionOffset()
  const day = place ? ymdIn(now, place.timeZone) : null
  const key = day ? `${day.y}-${day.m}-${day.d}` : ''
  const ramadan = art?.set === 'ramadan'
  const month = useMemo(() => (ramadan && day ? ramadanOf(day, offset) : null), [ramadan, key, offset]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!art) return null
  if (art.set !== 'ramadan') return { title: HOME[lang].occ.names[art.set === 'eidFitr' ? 'eid_fitr' : 'eid_adha'], big: EID_GREETING, greeting: true }
  const c = place && month ? countdownAt(place, now, month.days, prayerOptions(prefs)) : null
  if (!c) return null
  const R = RAMADAN[lang]
  return { title: c.kind === 'iftar' ? R.leftIftar : R.leftFajr, big: duration(c.at.getTime() - now.getTime(), lang, TODAY[lang]), greeting: false }
}
