// The fasting calendar (add-on 0072-add156 §2): what a day is for the voluntary fast, by its Umm al-Qura date after the
// user's and the global offsets (the calendar's own, so the marks move with the offset), and the hadith behind it from
// data/fasting-days.json (built from our HadeethEnc copy by scripts/ingest/fasting-days-build.mjs, checked by
// worker/test/fasting-days-0072.test.ts). Three kinds of mark, never an order:
//   «يُستحب»       the recommended days of data/calendar-events.json (the same days the calendar dotted before), unless
//                  the day is also one of the days below;
//   «لا يُصام»     the two Eids, the days of Tashreeq (the 13th of Dhul-Hijjah with them, though a white day), the day or
//                  two before 1 Ramadan and the 30th of Sha'ban, the day of doubt (but for a fast of habit, one made up or a
//                  vow, as the hadith and its explanation say: fasting-line.ts `notHabit`);
//   «يُكره إفراده» Friday alone, «إلا مع يوم قبله أو بعده». A Friday that is itself a recommended day next to another
//                  day of the same season (the 15th with the 14th on Thursday, Ashura with Tasu'a) is fasted with it, so
//                  it is not flagged; the weekly Monday-Thursday alone does not count, or no Friday would ever be.
// Not marked: Saturday (the hadith on fasting it alone is disputed), Ramadan (its fast is the obligation; its first and
// last day say «بحسب التقويم، والعبرة بإعلان الرؤية»), and the four days the calendar never marks (calendar-model.ts),
// not even with the Friday hint.
// The two Eids by the one rule (occasions/eid-rule.ts): said, with «لا يُصام», when announced, or by the calendar from two days
// away; the day before an Eid not announced to the day after it, nothing at all is said of its day (it may be the
// thirtieth of Ramadan), and no voluntary fast on a day an Eid or Tashreeq may fall on. An Arafah nobody has vouched for keeps
// its name, with «بحسب التقويم، والعبرة بإعلان الرؤية» in the place of «يُستحب صيامه» (`unsure`).
// Nothing here is about travellers, the sick or women in their periods. Pure: no React, no storage.
import data from '../../../../data/fasting-days.json'
import type { Ymd } from '../../daily/prayer'
import { addDays } from '../../native/add-days'
import { civilOf, dayWord, forbidden, NO_EIDS, type DayWord, type Eids } from '../../occasions/eid-rule'
import { eventsOf, FASTING, neverMarked } from './calendar-model'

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
  /** «بحسب التقويم، والعبرة بإعلان الرؤية»: the first and last day of Ramadan, the Eids, the days before Ramadan, and an Arafah
   *  nobody has vouched for, or the thirtieth of Sha'ban while it may be Ramadan's first (no mark, its name the one reason); and a day
   *  recommended by the person's own «±» alone (eid-rule.ts `byOwn`). */
  sighting: boolean
  ramadan?: 'first' | 'last'
  /** 1 the day before 1 Ramadan, 2 the day before that. */
  beforeRamadan?: 1 | 2
}

/** The recommended reasons, the most particular first (it names the day in the «غدًا» line). */
const REC_ORDER: FastReason[] = ['arafah', 'ashura', 'tasua', 'white_days', 'dhul_hijjah_ten', 'six_shawwal', 'muharram', 'shaban', 'mon_thu']
const NONE: FastDay = { kind: null, reasons: [], sighting: false }

const isRamadan1 = (h: HDay | null) => !!h && h.month === 9 && h.day === 1

/** What `fastDay` is given of a day: its word by the rule, or (a table's day, in a test) its Hijri date alone. */
type Of = DayWord | HDay
const wordOf = (x: Of | null): DayWord | null => (!x ? null : 'h' in x ? x : { h: x, eid: x.month === 10 && x.day === 1 ? 'eid_fitr' : x.month === 12 && x.day === 10 ? 'eid_adha' : null, hidden: false, announced: false, noFast: false, unsure: false, maybeRamadan: false, byOwn: false })

/** A day without the Friday rule: `of(k)` the day k days from it (null without Umm al-Qura). */
function base(of: (k: number) => Of | null, weekday: number): FastDay | null {
  const w = wordOf(of(0))
  if (!w) return null
  const h = w.h
  const at = (k: number) => wordOf(of(k))?.h ?? null
  if (neverMarked(h) || w.hidden) return NONE
  if (w.unsure) return { kind: null, reasons: ['arafah'], sighting: true }
  // the thirtieth of Sha'ban with no word yet of Ramadan: its name, and that the announcement decides
  if (w.maybeRamadan) return h.day === 30 ? { kind: null, reasons: ['doubt'], sighting: true } : NONE
  if (h.month === 9) {
    const next = at(1)
    const ramadan = h.day === 1 ? 'first' : next && next.month !== 9 ? 'last' : undefined
    return ramadan ? { kind: null, reasons: [], sighting: true, ramadan } : NONE
  }
  const keys = new Set(eventsOf(w, weekday).map((e) => e.key))
  const not: FastReason[] = []
  if (keys.has('eid_fitr')) not.push('eid_fitr')
  if (keys.has('eid_adha')) not.push('eid_adha')
  if (keys.has('tashreeq')) not.push('tashreeq')
  if (h.month === 8 && h.day === 30) not.push('doubt')
  const before = h.month === 8 ? (isRamadan1(at(1)) ? 1 : isRamadan1(at(2)) ? 2 : 0) : 0
  if (before) not.push('before_ramadan')
  if (not.length) {
    const sighting = !w.announced && not.some((r) => r !== 'tashreeq')
    return { kind: 'not', reasons: not, sighting, ...(before ? { beforeRamadan: before as 1 | 2 } : {}) }
  }
  const rec = REC_ORDER.filter((r) => FASTING.has(r) && keys.has(r))
  return rec.length ? { kind: 'recommended', reasons: rec, sighting: w.byOwn } : NONE
}

/** A recommended day by a season, not by the weekly Monday and Thursday alone. */
const seasonal = (d: FastDay | null) => !!d && d.kind === 'recommended' && d.reasons.some((r) => r !== 'mon_thu')

/** The day `at(0)` is, its weekday given (0 Sunday … 5 Friday). Null when the Hijri date cannot be computed. */
export function fastDay(at: (k: number) => Of | null, weekday: number): FastDay | null {
  const d = base(at, weekday)
  const w = wordOf(at(0))
  // Ramadan (its fast is the obligation), the days not fasted or that may be an Eid's, and the four never marked: no
  // Friday hint.
  if (!d || !w || weekday !== 5 || d.kind === 'not' || w.h.month === 9 || w.noFast || w.unsure || neverMarked(w.h)) return d
  if (d.kind === 'recommended') {
    // Fasted with Thursday or Saturday of the same season: no flag. Nor beside one left without a mark only because it may yet
    // be a day of Tashreeq or an Eid (the fourteenth of Dhul-Hijjah before its word): the Friday is fasted for its own season,
    // and «recommended» with «disliked alone» on one day would tell the reader two things.
    const left = (k: number) => ((x) => !!x && x.noFast && !forbidden(x.h))(wordOf(at(k)))
    const thu = base((k) => at(k - 1), 4)
    const sat = base((k) => at(k + 1), 6)
    if (seasonal(thu) || seasonal(sat) || left(-1) || left(1)) return d
    return { ...d, reasons: [...d.reasons, 'friday'] }
  }
  return { kind: 'single', reasons: ['friday'], sighting: false }
}

/** A local date's day (the calendar's and the date card's), with the offset. `eids`: what is known of the two Eids;
 *  `read`: today, when the screen is read. */
export const fastDayLocal = (date: Date, offset: number, eids: Eids = NO_EIDS, read: Date = new Date()): FastDay | null => fastDayYmd(civilOf(date), offset, eids, civilOf(read))
/** A civil date's day read in UTC (the reminders' planner, reminders.ts: no time zone moves it). `read`: the civil day its
 *  words are read on, by default the day itself, the strictest (a widget's list). */
export const fastDayYmd = (d: Ymd, offset: number, eids: Eids = NO_EIDS, read: Ymd = d): FastDay | null =>
  fastDay((k) => dayWord(addDays(d, k), offset, eids, read), new Date(Date.UTC(d.y, d.m - 1, d.d, 12)).getUTCDay())

/** The hadiths of a day, one per distinct id, in the order of its reasons; the Ramadan edges, and a day named with no mark, show
 *  the sighting hadith. */
export function hadithsOf(d: FastDay): { reason: FastReason; h: FastHadith }[] {
  const keys: FastReason[] = d.ramadan || (!d.kind && d.sighting) ? ['sighting'] : d.reasons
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
