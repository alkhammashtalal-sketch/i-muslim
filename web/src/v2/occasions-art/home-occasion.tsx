// «الصلاة القادمة» while an occasion is shown (boards home-ramadan-*, home-fitr, home-adha): in Ramadan the band names the
// countdown and the count stands large under it (the Ramadan page's own words and count: strings-ramadan.ts, ramadan-
// model.ts countdownAt, the fast's days as the occasions engine shows them); on an Eid the band names the Eid and under
// it the greeting, as Ibn Baz gives it from the Salaf (fatwa 2433, occasions.md §3.3), letter for letter and in Arabic in
// every language. The next prayer's line stays under it, always.
import { useMemo, useRef, type CSSProperties } from 'react'
import type { Lang } from '../../../../shared/api'
import type { Place } from '../../daily/location'
import { ymdIn } from '../../daily/prayer'
import { useOccasionOffset } from '../../occasions/occasion-store'
import { duration, fill } from '../daily/format'
import { countdownAt, ramadanOf } from '../daily/ramadan/ramadan-model'
import { RAMADAN } from '../daily/ramadan/strings-ramadan'
import { prayerOptions, type PrayerPrefs } from '../daily/store'
import { TODAY } from '../daily/strings-today'
import { useFit } from '../home/mihrab/fit'
import { HOME } from '../home/strings'
import type { OccasionArt } from './model'
import { OCC_ART } from './strings'

/** «تقبل الله منا ومنك» (Ibn Baz, «حكم التهنئة يوم العيد والمعانقة والمصافحة», binbaz.org.sa/fatwas/2433): never edited,
 *  never translated here. */
export const EID_GREETING = 'تقبل الله منا ومنك'

// Their look, written here and not in a style sheet, so a build without VITE_OCC_LANTERNS carries nothing of it (a style
// sheet's import is kept whether its component is or not).
const BIG: CSSProperties = { margin: '2px 20px 0', textAlign: 'center', fontFamily: 'var(--mh-amiri)', fontWeight: 700, fontSize: 'clamp(2rem, 9.8vw, 2.375rem)', lineHeight: 1.26, color: '#13306b' }
const GREETING: CSSProperties = { ...BIG, margin: '5px 20px 0', fontSize: 'clamp(1.75rem, 8.6vw, 2.25rem)', lineHeight: 1.6 }
const NEXT: CSSProperties = { display: 'block', margin: '2px 24px 6px', textAlign: 'center', font: '400 0.875rem/1.6 var(--mh-plex)', color: '#5b4630', textDecoration: 'none' }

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

/** The large line, whole in its room in every language (fit.ts). */
export function OccasionBig({ o }: { o: HomeOccasion }) {
  const ref = useRef<HTMLSpanElement>(null)
  useFit(ref, undefined, [o.big])
  return (
    <p style={o.greeting ? GREETING : BIG} data-testid="occ-big" data-kind={o.greeting ? 'greeting' : 'count'} {...(o.greeting ? { lang: 'ar', dir: 'rtl' } : {})}>
      <span ref={ref} className="mh-fit">
        {o.big}
      </span>
    </p>
  )
}

/** «الصلاة القادمة الظهر، بعد ساعتين و٧ دقائق»: one line, the whole of it the way to the times. */
export function NextLine({ lang, prayer, when, onOpen }: { lang: Lang; prayer: string; when: string; onOpen: () => void }) {
  return (
    <a style={NEXT} href="/today/times" onClick={(e) => (e.preventDefault(), onOpen())} data-testid="occ-next">
      {fill(OCC_ART[lang].nextLine, { p: prayer, when })}
    </a>
  )
}
