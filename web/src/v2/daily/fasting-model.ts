// The fasting calendar (add-on 0072-add156 §2): what a day is for the voluntary fast, by its Umm al-Qura date after the
// user's and the global offsets (the calendar's own, so the marks move with the offset), and the hadith behind it from
// data/fasting-days.json (built from our HadeethEnc copy by scripts/ingest/fasting-days-build.mjs, checked by
// worker/test/fasting-days-0072.test.ts). Three kinds of mark, never an order:
//   «يُستحب»       the recommended days of data/calendar-events.json (the same days the calendar dotted before), unless
//                  the day is also one of the days below;
//   «لا يُصام»     the two Eids, the days of Tashreeq (the 13th of Dhul-Hijjah with them, though a white day), the day or
//                  two before 1 Ramadan (but for one whose habitual fast falls on it, as the hadith says) and the 30th of
//                  Sha'ban, the day of doubt;
//   «يُكره إفراده» Friday alone, «إلا مع يوم قبله أو بعده». A Friday that is itself a recommended day next to another
//                  day of the same season (the 15th with the 14th on Thursday, Ashura with Tasu'a) is fasted with it, so
//                  it is not flagged; the weekly Monday-Thursday alone does not count, or no Friday would ever be.
// Not marked: Saturday (the hadith on fasting it alone is disputed), Ramadan (its fast is the obligation; its first and
// last day say «بحسب التقويم، والعبرة بإعلان الرؤية»), and the four days the calendar never marks (calendar-model.ts),
// not even with the Friday hint.
// Nothing here is about travellers, the sick or women in their periods. Pure: no React, no storage.
import data from '../../../../data/fasting-days.json'
import { hijriParts } from '../../daily/hijri'
import { eventsOn, FASTING, neverMarked } from './calendar-model'

export type HDay = { day: number; month: number }
export type FastReason = keyof typeof data.reasons
export type FastHadith = { kind: string; id: string; version: string; quote: Record<string, string>; gradeAr: string; attributionAr: string }
export const FAST_HADITHS = data.reasons as Record<FastReason, FastHadith>

export type FastKind = 'recommended' | 'not' | 'single'
export type FastDay = {
  /** The day's mark; null for no mark. */
  kind: FastKind | null
  /** Why, the first naming the day: the recommended reasons by how particular they are, then «friday». */
  reasons: FastReason[]
  /** «بحسب التقويم، والعبرة بإعلان الرؤية»: the first and last day of Ramadan, the Eids, and the days before Ramadan. */
  sighting: boolean
  ramadan?: 'first' | 'last'
  /** 1 the day before 1 Ramadan, 2 the day before that. */
  beforeRamadan?: 1 | 2
}

/** The recommended reasons, the most particular first (it names the day in the «غدًا» line). */
const REC_ORDER: FastReason[] = ['arafah', 'ashura', 'tasua', 'white_days', 'dhul_hijjah_ten', 'six_shawwal', 'muharram', 'shaban', 'mon_thu']
const NONE: FastDay = { kind: null, reasons: [], sighting: false }

const isRamadan1 = (h: HDay | null) => !!h && h.month === 9 && h.day === 1

/** A day without the Friday rule: `at(k)` the Hijri date k days from it (null without Umm al-Qura). */
function base(at: (k: number) => HDay | null, weekday: number): FastDay | null {
  const h = at(0)
  if (!h) return null
  if (neverMarked(h)) return NONE
  if (h.month === 9) {
    const next = at(1)
    const ramadan = h.day === 1 ? 'first' : next && next.month !== 9 ? 'last' : undefined
    return ramadan ? { kind: null, reasons: [], sighting: true, ramadan } : NONE
  }
  const keys = new Set(eventsOn(h, weekday).map((e) => e.key))
  const not: FastReason[] = []
  if (keys.has('eid_fitr')) not.push('eid_fitr')
  if (keys.has('eid_adha')) not.push('eid_adha')
  if (keys.has('tashreeq')) not.push('tashreeq')
  if (h.month === 8 && h.day === 30) not.push('doubt')
  const before = h.month === 8 ? (isRamadan1(at(1)) ? 1 : isRamadan1(at(2)) ? 2 : 0) : 0
  if (before) not.push('before_ramadan')
  if (not.length) {
    const sighting = not.some((r) => r !== 'tashreeq')
    return { kind: 'not', reasons: not, sighting, ...(before ? { beforeRamadan: before as 1 | 2 } : {}) }
  }
  const rec = REC_ORDER.filter((r) => FASTING.has(r) && keys.has(r))
  return rec.length ? { kind: 'recommended', reasons: rec, sighting: false } : NONE
}

/** A recommended day by a season, not by the weekly Monday and Thursday alone. */
const seasonal = (d: FastDay | null) => !!d && d.kind === 'recommended' && d.reasons.some((r) => r !== 'mon_thu')

/** The day `at(0)` is, its weekday given (0 Sunday … 5 Friday). Null when the Hijri date cannot be computed. */
export function fastDay(at: (k: number) => HDay | null, weekday: number): FastDay | null {
  const d = base(at, weekday)
  // Ramadan (its fast is the obligation), the days not fasted and the four never marked: no Friday hint.
  if (!d || weekday !== 5 || d.kind === 'not' || at(0)!.month === 9 || neverMarked(at(0)!)) return d
  if (d.kind === 'recommended') {
    // Fasted with Thursday or Saturday of the same season: no flag.
    const thu = base((k) => at(k - 1), 4)
    const sat = base((k) => at(k + 1), 6)
    if (seasonal(thu) || seasonal(sat)) return d
    return { ...d, reasons: [...d.reasons, 'friday'] }
  }
  return { kind: 'single', reasons: ['friday'], sighting: false }
}

/** A local date's day (the calendar's and the date card's), with the offset. */
export function fastDayLocal(date: Date, offset: number): FastDay | null {
  const at = (k: number) => hijriParts(new Date(date.getFullYear(), date.getMonth(), date.getDate() + k, 12), offset)
  return fastDay(at, new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).getDay())
}
/** A civil date's day read in UTC (the reminders' planner, reminders.ts: no time zone moves it). */
export function fastDayYmd(d: { y: number; m: number; d: number }, offset: number): FastDay | null {
  const at = (k: number) => hijriParts(new Date(Date.UTC(d.y, d.m - 1, d.d + k, 12)), offset, 'UTC')
  return fastDay(at, new Date(Date.UTC(d.y, d.m - 1, d.d, 12)).getUTCDay())
}

/** The hadiths of a day, one per distinct id, in the order of its reasons; the Ramadan edges show the sighting hadith. */
export function hadithsOf(d: FastDay): { reason: FastReason; h: FastHadith }[] {
  const keys: FastReason[] = d.ramadan ? ['sighting'] : d.reasons
  const seen = new Set<string>()
  const out: { reason: FastReason; h: FastHadith }[] = []
  for (const r of keys) {
    const h = FAST_HADITHS[r]
    if (!h) continue
    // Arafah and Ashura share 65874, the two Eids 4527: each reason keeps its own quote, so only a same quote is merged.
    const k = `${h.id}|${h.quote.ar}`
    if (seen.has(k)) continue
    seen.add(k)
    out.push({ reason: r, h })
  }
  return out
}
