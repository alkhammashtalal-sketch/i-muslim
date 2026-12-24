// One rule for what the app says of the two Eids, in every place it says it (the second review of 24 December; the
// request of 14:28, «everything on what is established and agreed upon»): the home's line and pill, the calendar and its
// sheets, «غدًا …», the reminders, the widgets' sixty days, the phone's own calendar. The 9th of March 2027 may be the
// thirtieth of Ramadan, and one told «عيد الفطر اليوم» by a calculation may break a fast that is due.
//   - An Eid is «today» or «tomorrow», and a notification speaks of it, by the server's announcement alone: `on`, its day,
//     its zones (engine.ts announcedDay). The days beside it are then counted from it (announcedHijri): Arafah the day
//     before the Adha, Tashreeq the three after it, the six of Shawwal from the day after the Fitr.
//   - Not announced, an Eid is not named at all in words read from the day before its computed day to the day after it. Earlier
//     than that the calendar counts down to it as before, with its line that the announcement decides.
//   - No voluntary fast is named or reminded of on a day that is an Eid or of Tashreeq. The Fitr is known the evening before it
//     alone, so while it is not announced nothing is said for the day after its computed day either (it may be the Eid):
//     the six of Shawwal are reminded of from the third.
//   - Arafah, the Adha and Tashreeq follow the server's offset of the month, for the court announces Dhul-Hijjah days
//     before them (the coordinator, 24 December); the offset is that word only when the file was read since the month
//     began (`told`). Where it was not, Arafah is not reminded of and the fourteenth is left with Tashreeq.
//     Words read on the day itself or the day before it alone: further off, «يوم عرفة» stands in the calendar as before.
//   - Where the server's announcements are the person's (the Kingdom's zone), the days are kept clear by its calendar as
//     well as by the person's own «±», which may be a day off it. Elsewhere its word of Dhul-Hijjah is not theirs: where the
//     month began a day after the Kingdom's, the calendar's fourteenth is still a day of Tashreeq, so it is left with them.
//   - «عيد الفطر اليوم» in the home's line and the widgets goes by the civil day, midnight to midnight, as the date beside it
//     does; the ornaments and the greeting go from the day's Fajr to its Maghrib (engine.ts eidNow).
// Pure: no clock, no storage. Nothing passed is nothing announced, so a place that forgets to ask says nothing.
import { hijriParts, totalOffset } from '../daily/hijri'
import type { Ymd } from '../daily/prayer'
import { announcedHijri, daysApart, eidDays, NO_EID_DAYS, type EidDays, type HijriDay, type OccasionConfig } from './engine'
import { shiftsOf } from '../../../shared/hijri-months'

/** What is known of the Eids for this person now. */
export type Eids = EidDays & {
  /** When the server's file was last read from the server (ms); null: never; absent: not judged. */
  readonly at?: number | null
  /** The server's own Hijri offset, where its announcements are the person's (0 where its word is in the calendar itself,
   *  daily/hijri.ts); absent elsewhere. */
  readonly kingdom?: number
  /** The months the server's file names (shared/hijri-months.ts monthNumber): Shawwal among them once the court has completed
   *  Ramadan to thirty, so that day is its word and not the calendar's (native/suhoor.ts). */
  readonly named?: readonly number[]
}
export const NO_EIDS: Eids = NO_EID_DAYS

/** The zones the server announces for: the Kingdom's, and any the file names for an Eid. */
const announcing = (cfg: OccasionConfig) => new Set(['Asia/Riyadh', ...(cfg.eidFitr?.zones ?? []), ...(cfg.eidAdha?.zones ?? [])])
/** From the server's file as last read, for a person known by these zones (the saved place's, the phone's own). */
export function eidsOf(server: { offset: number; occasions: OccasionConfig; at?: number | null; months?: Record<string, number> | null; of?: number | null }, zones: readonly (string | null | undefined)[]): Eids {
  const own = zones.filter((z): z is string => !!z)
  const here = announcing(server.occasions)
  // (a file of before `months`: its one number's month, v2/daily/store.ts)
  const named = server.months ? [...shiftsOf(server.months).keys()] : typeof server.of === 'number' ? [server.of] : []
  return { ...eidDays(server.occasions, own), at: server.at ?? null, ...(own.some((z) => here.has(z)) ? { kingdom: totalOffset(0, server.offset) } : {}), ...(named.length ? { named } : {}) }
}

export type EidName = 'eid_fitr' | 'eid_adha'
/** What a civil day is for the marks, the words and the reminders. */
export type DayWord = {
  /** Its Hijri date: the calendar's after the offsets, or counted from an Eid announced near it. */
  h: HijriDay
  /** An Eid, and it may be said in words read on `read`. */
  eid: EidName | null
  /** An Eid by the calendar that may not be said: nothing at all is said of the day, not even «لا يُصام». */
  hidden: boolean
  /** Announced, not computed (no «بحسب التقويم» with it). */
  announced: boolean
  /** No voluntary fast on it: the Eids, Tashreeq, and while nothing is announced the days either may fall on. */
  noFast: boolean
  /** By the calendar the day of Arafah, which the server's file has not been read late enough to vouch for (it may be the Adha
   *  itself), in words read on it or the day before: named, and that the announcement decides, with no call to its fast. */
  unsure: boolean
}

const raw = (day: Ymd, offset: number) => hijriParts(new Date(Date.UTC(day.y, day.m - 1, day.d, 12)), offset, 'UTC')
/** 1 for the Fitr, 2 for the Adha, by a Hijri date. */
const eidAt = (h: HijriDay): EidName | null => (h.month === 10 && h.day === 1 ? 'eid_fitr' : h.month === 12 && h.day === 10 ? 'eid_adha' : null)
/** The days an Eid or Tashreeq may reach when it is not announced: the day after the Fitr; the fourth after the Adha where
 *  the server's word of the month has not reached the phone. */
const mayBe = (h: HijriDay, told: boolean) => (h.month === 10 && h.day <= 2) || (h.month === 12 && h.day >= 10 && h.day <= (told ? 13 : 14))
const settled = (h: HijriDay) => (h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13)

/** The rule, from the calendar's date of a day (`h`, after the offsets). `read`: the civil day its words are read on (by
 *  default the day itself, the strictest: a widget's day, an entry of the phone's calendar). */
export function dayWordOf(day: Ymd, h: HijriDay | null, eids: Eids = NO_EIDS, read: Ymd = day): DayWord | null {
  const at = announcedHijri(day, h, eids)
  if (!at || !h) return null
  const key = eidAt(at)
  const near = (e: Ymd | null) => !!e && Math.abs(daysApart(e, day)) <= 45
  // whichever of the two this day stands near was announced
  const announced = at.month >= 11 ? near(eids.adha) : near(eids.fitr)
  const said = key && (announced || Math.abs(daysApart(read, day)) > 1)
  // the server's file read since the second of this Dhul-Hijjah (not judged where no time is given)
  const told = eids.at === undefined || (typeof eids.at === 'number' && eids.at >= Date.UTC(day.y, day.m - 1, day.d - at.day + 2))
  // by the Kingdom's own calendar, where the person's «±» moves theirs off it
  const theirs = eids.kingdom === undefined || announced ? null : raw(day, eids.kingdom)
  return {
    h: at,
    eid: said ? key : null,
    hidden: !!key && !said,
    announced,
    // (the server's word of the month is that of its own zones: `kingdom`)
    noFast: announced ? settled(at) : mayBe(at, told && (eids.at === undefined || eids.kingdom !== undefined)) || (!!theirs && mayBe(theirs, told)),
    unsure: !announced && !told && at.month === 12 && at.day === 9 && Math.abs(daysApart(read, day)) <= 1,
  }
}
/** The same by the offset (the person's and the server's, hijri.ts totalOffset). */
export const dayWord = (day: Ymd, offset: number, eids: Eids = NO_EIDS, read: Ymd = day): DayWord | null => dayWordOf(day, raw(day, offset), eids, read)
/** A local date's civil day (the phone's own zone), as the home and the calendar count theirs. */
export const civilOf = (d: Date): Ymd => ({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() })
