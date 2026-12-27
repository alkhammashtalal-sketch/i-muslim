// «التقويم» in the premium design (relay/w1/topics/calendar-premium.md B16), behind VITE_POLISH_CALENDAR: what it draws
// beyond the classic screen, computed from the app's own functions only. No Hijri date, offset, fasting rule or
// occasion is computed here in a new way:
//   - the month, its days and their marks: calendar-model.ts monthAround and fasting-model.ts fastDayLocal, as the
//     classic screen reads them (Calendar.tsx);
//   - «الأيام البيض» on the grid: the days whose events (calendar-model.ts eventsOn) hold white_days, so the 13th of
//     Dhul-Hijjah (Tashreeq), Ramadan's 13th–15th and the 15th of Sha'ban (never marked) carry no glow, as they carry no
//     dot;
//   - «القادم»: the white days by the home's own occasion (home/occasions.ts OCCASIONS, holdsOn and beginsOn, the loop of
//     nextOccasion for that one occasion), Ramadan by the Ramadan page's own state (ramadan-model.ts ramadanState: its
//     first day and the days left), and the home's next occasion (nextOccasion) when it is neither;
//   - the moon's phase: SunCalc's getMoonIllumination (github.com/mourner/suncalc 2.1.4, BSD-2-Clause), drawn, never
//     used for a date.
// Pure: no React, no storage (worker/test/calendar-premium-140.test.ts).
import { getMoonIllumination } from 'suncalc'
import { hijriParts } from '../../../daily/hijri'
import { NO_EIDS, type Eids } from '../../../occasions/eid-rule'
import type { CalDay } from '../../daily/calendar-model'
import { ramadanState } from '../../daily/ramadan/ramadan-model'
import { beginsOn, holdsOn, nextOccasion, OCCASIONS, type Occasion, type OccasionKey } from '../../home/occasions'

const DAY = 86_400_000

/** The moon on a date: SunCalc's lit fraction (0 new, 1 full), its phase (0 → 1, 0.5 full) and whether it waxes. */
export type Moon = { fraction: number; phase: number; waxing: boolean }
export function moonOf(date: Date): Moon {
  const m = getMoonIllumination(date)
  return { fraction: m.fraction, phase: m.phase, waxing: m.waxing }
}

/** The lit part of a moon of radius `r` centred at 0,0 as an SVG path: the lit limb's half circle and the terminator, an
 *  ellipse of half-width r·|1 − 2·fraction| bulging toward the lit side while a crescent and away from it when gibbous.
 *  Waxing lit on the right, as the crescent is drawn on the app's sky (home/sky). Empty for a new moon. */
export function moonPath(m: Pick<Moon, 'fraction' | 'waxing'>, r: number): string {
  const f = Math.max(0, Math.min(1, m.fraction))
  if (f < 0.005) return ''
  const w = Math.round(r * Math.abs(1 - 2 * f) * 1000) / 1000
  const right = m.waxing
  const crescent = f < 0.5
  const outer = right ? 1 : 0
  const term = right === crescent ? 0 : 1
  return `M0 ${-r}A${r} ${r} 0 0 ${outer} 0 ${r}A${w} ${r} 0 0 ${term} 0 ${-r}Z`
}

/** The rows the month takes in a seven-day grid (its first day's weekday leaves that many cells empty). */
export const gridRows = (month: CalDay[]) => Math.ceil(((month[0]?.weekday ?? 0) + month.length) / 7)

/** A white day on the grid: one whose events hold «الأيام البيض» (none on an Eid, a Tashreeq day, in Ramadan or on the
 *  four days never marked). */
export const isWhite = (d: CalDay) => d.events.some((e) => e.key === 'white_days')

const at = (today: Date, k: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + k, 12)

/** The white days' next turn, as the home's line counts them: today when one of the three is today (`days` 0), else
 *  the next 13th that begins them; with the 13th's and 15th's local dates. Null without Umm al-Qura. */
export function nextWhiteDays(today: Date, offset: number, horizon = 400): { days: number; from: Date; to: Date } | null {
  const o = OCCASIONS.find((x) => x.key === 'white_days')
  if (!o) return null
  for (let i = 0; i <= horizon; i++) {
    const h = hijriParts(at(today, i), offset)
    if (!h) return null
    if (i === 0 ? holdsOn(o, h) : beginsOn(o, h)) {
      const from = at(today, i - (h.day - o.day))
      return { days: i, from, to: at(from, o.to - o.day) }
    }
  }
  return null
}

const ymdOf = (d: Date) => ({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() })

/** Ramadan's next turn by the Ramadan page's own state: its year, its first civil day (local noon) and the days left;
 *  null in Ramadan itself (the home's next occasion, the Eid, is the row then) or without Umm al-Qura. */
export function nextRamadan(today: Date, offset: number): { year: number; first: Date; days: number } | null {
  const st = ramadanState(ymdOf(today), offset)
  if (!st || st.phase === 'ramadan' || st.daysLeft === undefined) return null
  const f = st.ramadan.days[0]
  return { year: st.ramadan.year, first: new Date(f.y, f.m - 1, f.d, 12), days: st.daysLeft }
}

export type Upcoming =
  | { kind: 'white'; days: number; from: Date; to: Date }
  | { kind: 'ramadan'; days: number; first: Date; year: number }
  | { kind: 'occasion'; days: number; first: Date; key: OccasionKey }

/** «القادم»: the home's next occasion first when it is neither of the two (an Eid, Arafah, Ashura, a sacred month), then
 *  the white days and Ramadan, nearest first. `eids`: what is known of the two Eids (home/occasions.ts nextOccasion).
 *  `unsaid`: the day may be Ramadan's or an Eid's with nobody having said (cardHijri): nothing is counted, as the home's
 *  line counts nothing, or the thirtieth of Ramadan said «رمضان ١٤٤٩ بعد ٣٢٥ يومًا» (review, 27 December). */
export function upcoming(today: Date, offset: number, eids: Eids = NO_EIDS, unsaid = false): Upcoming[] {
  if (unsaid) return []
  const t = at(today, 0)
  const out: Upcoming[] = []
  const w = nextWhiteDays(t, offset)
  if (w) out.push({ kind: 'white', ...w })
  const r = nextRamadan(t, offset)
  if (r) out.push({ kind: 'ramadan', ...r })
  const n = nextOccasion(t, (d) => hijriParts(d, offset), undefined, eids)
  if (n && n.occasion.key !== 'white_days' && n.occasion.key !== 'ramadan') out.push({ kind: 'occasion', days: n.days, first: at(t, n.days), key: n.occasion.key })
  return out.sort((a, b) => a.days - b.days)
}

/** The Hijri day of an occasion's first day (for the moon drawn beside its row). */
export const occasionOf = (key: OccasionKey): Occasion | undefined => OCCASIONS.find((o) => o.key === key)

/** Whole local days from `a` to `b` (both local noons). */
export const daysFrom = (a: Date, b: Date) => Math.round((at(b, 0).getTime() - at(a, 0).getTime()) / DAY)

/** The way the month comes in: the next from the left in a right-to-left language, from the right otherwise; the
 *  previous the other way (px of the start). */
export const slideOf = (way: 'next' | 'prev', rtl: boolean) => ((way === 'next') === rtl ? -24 : 24)
