// «الصلاة القادمة» while an occasion is shown (boards home-ramadan-*, home-fitr, home-adha): in Ramadan the band names the
// countdown and the count stands large under it (the Ramadan page's own words and count: strings-ramadan.ts, ramadan-
// model.ts countdownAt, the fast's days as the occasions engine shows them); on an Eid the band names the Eid and under
// it the greeting, as Ibn Baz gives it from the Salaf (fatwa 2433, occasions.md §3.3), letter for letter and in Arabic in
// every language. OccasionHead.tsx draws the two lines.
import { useMemo } from 'react'
import type { Lang } from '../../../../shared/api'
import type { Place } from '../../daily/location'
import { ymdIn } from '../../daily/prayer'
import { isDayOf, thirtieth } from '../../occasions/eid-rule'
import { useEids } from '../../occasions/eid-store'
import { useOccasionOffset } from '../../occasions/occasion-store'
import { unparted } from '../daily/format'
import { countdownAt, ramadanOf } from '../daily/ramadan/ramadan-model'
import { timeLeft } from '../daily/ramadan/parts/text'
import { RAMADAN } from '../daily/ramadan/strings-ramadan'
import { prayerOptions, type PrayerPrefs } from '../daily/store'
import { TODAY } from '../daily/strings-today'
import { restHeight, SHORT } from '../home/mihrab/foot'
import { HOME } from '../home/strings'
import type { OccasionArt } from './model'

/** «تقبل الله منا ومنك» (Ibn Baz, «حكم التهنئة يوم العيد والمعانقة والمصافحة», binbaz.org.sa/fatwas/2433): never edited,
 *  never translated here. */
export const EID_GREETING = 'تقبل الله منا ومنك'

/** `eid`: which of the two, for its page (native/occasions.ts EID_PAGES). `at`: when the count ends (ms). */
export type HomeOccasion = { title: string; big: string; greeting: boolean; eid?: 'eidFitr' | 'eidAdha'; at?: number }

const can = (prop: string, value: string) => typeof CSS !== 'undefined' && !!CSS.supports?.(prop, value)
/** The air between the lines under the belt while an occasion is shown (the medallion, its label, the band, the count or
 *  the greeting, its meaning, the next prayer's line), before occ-air.ts has measured their ink: the room the screen leaves
 *  above the app's bar shared among them, 2 to 9 px each, so the next prayer's line stands over the bar and nothing of the
 *  mihrab moves. The numbers: the hero (600) and the belt (22), the medallion's part under it (23) and the large line (its
 *  size by its height), all by --s; then the label (16), the band (occBand) and the next prayer's line (17), and the meaning
 *  (16) where there is one. */
export function occGap(o: HomeOccasion, lang: string): string {
  if (!can('top', 'clamp(1px, 2px, 3px)')) return '3px'
  const [px, units, n] = o.greeting && lang !== 'ar' ? [91, 684, 6] : [79, o.greeting ? 695 : 685, 5]
  return `clamp(2px, calc((${can('height', '100dvh') ? '100dvh' : '100vh'} - env(safe-area-inset-bottom, 0px) - var(--v2-nav-h, 60px) - 22px - var(--mh-extra, 0px) - ${px}px - ${units}px * var(--s, 1)) / ${n}), 9px)`
}

/** The band's height while an occasion is shown (TitleBand.tsx `tight`): lower where the greeting's meaning stands under it, and
 *  on a short screen (home/mihrab/foot.ts). */
export const occBand = (o: HomeOccasion, lang: string, short = typeof window !== 'undefined' && restHeight() < SHORT) => (short || (o.greeting && lang !== 'ar') ? 42 : 46)

/** What the home's band and its large line say, or null: no occasion, Ramadan with no city chosen (no count), or a count on a day
 *  nobody has said is Ramadan's thirtieth or the Eid (eid-rule.ts `thirtieth`): the next prayer's own card then, as on any day. */
export function useHomeOccasion(art: OccasionArt | null, lang: Lang, place: Place | null, prefs: PrayerPrefs, now: Date): HomeOccasion | null {
  const offset = useOccasionOffset()
  const eids = useEids()
  const day = place ? ymdIn(now, place.timeZone) : null
  const key = day ? `${day.y}-${day.m}-${day.d}` : ''
  const ramadan = art?.set === 'ramadan'
  // (`eids`: another list with every word of the server's, whose months' shifts move the calendar's days themselves)
  const month = useMemo(() => (ramadan && day ? ramadanOf(day, offset) : null), [ramadan, key, offset, eids]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!art) return null
  // (the look begun at the Maghrib before, or left up after the day, by the server's file: the look alone, and the next prayer's own card)
  if (art.set !== 'ramadan') return !day || !isDayOf(eids, art.set, day) ? null : { title: HOME[lang].occ.names[art.set === 'eidFitr' ? 'eid_fitr' : 'eid_adha'], big: EID_GREETING, greeting: true, eid: art.set }
  const c = place && month ? countdownAt(place, now, month.days, prayerOptions(prefs)) : null
  if (!c || thirtieth(ymdIn(c.at, place!.timeZone), offset, eids) === 'doubt') return null
  const R = RAMADAN[lang]
  return { title: c.kind === 'iftar' ? R.leftIftar : R.leftFajr, big: unparted(timeLeft(c.at.getTime() - now.getTime(), lang, TODAY[lang])), greeting: false, at: c.at.getTime() }
}
