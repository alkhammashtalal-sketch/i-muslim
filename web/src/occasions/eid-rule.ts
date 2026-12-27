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
//     began, or names it (`told`). Where it was not, the month may have begun a day or two from the calendar's (two: the one
//     before it was not read either): Arafah is not reminded of, and no fast is called to on a day an Eid or Tashreeq may
//     fall on under any of those (the third of Shawwal, the eighth, the fourteenth and the fifteenth of Dhul-Hijjah).
//     Words read on the day itself or the day before it alone: further off, «يوم عرفة» stands in the calendar as before.
//   - Where the server's announcements are the person's (the Kingdom's zone), the days are kept clear by its calendar as
//     well as by the person's own «±», which may be a day off it. Elsewhere its word of Dhul-Hijjah is not theirs: where the
//     month began a day after the Kingdom's, the calendar's fourteenth is still a day of Tashreeq, so it is left with them.
//   - And where the Kingdom began a month off Umm al-Qura, the calendar here goes by its word for everybody, but their country may have
//     kept to Umm al-Qura (`unmoved`): at −1 the calendar's Arafah is that country's Adha, so it is named as one nobody has vouched
//     for, and nobody is called to its fast (the review of 27 December). A country whose zones the file names has the Kingdom's word.
//   - Elsewhere a day recommended by the person's own «±» alone, which the calendar without it has on an Eid or in Tashreeq, is
//     theirs to know (a country a day after the Kingdom is most years): it is said with the line that the announcement decides (`byOwn`).
//   - «عيد الفطر اليوم» in the home's line and the widgets goes by the civil day, midnight to midnight, as the date beside it
//     does; the ornaments and the greeting go from the day's Fajr to its Maghrib (engine.ts eidNow).
//   - The thirtieth of Sha'ban may be the first of Ramadan until the server names the month: in words read on it or the day
//     before, it is neither called to nor denied («لا يُصام»); it has its name and the line that the announcement decides
//     (`maybeRamadan`). The count to Ramadan does neither (`mayBeFirst`): «بعد يومين» on the twenty-ninth would deny the day after it.
// This file alone answers whether a day is an Eid or of Tashreeq, or may be, and whether it still waits for the announcement:
// the calendar and its lines (fasting-model.ts), the reminders and the seasons, «منبّه السحور» (native/suhoor.ts), the count
// to iftar and «أيام الصيام» in the widgets (native/widget-iftar.ts `waits`, `undecided` here), and the list the phone keeps with
// the app closed (native/fasting-moon.ts, `settledBy` here). None of them reckons it for itself (docs/HIJRI-RULE.md).
// Pure: no clock, no storage. Nothing passed is nothing announced, so a place that forgets to ask says nothing.
import { byComputation, hijriParts, totalOffset } from '../daily/hijri'
import type { Ymd } from '../daily/prayer'
import { announcedHijri, daysApart, eidDays, NO_EID_DAYS, type EidDays, type HijriDay, type OccasionConfig } from './engine'
import { monthNumber, shiftsOf } from '../../../shared/hijri-months'

/** What is known of the Eids for this person now. */
export type Eids = EidDays & {
  /** When the server's file was last read from the server (ms); null: never; absent: not judged. */
  readonly at?: number | null
  /** The server's own Hijri offset, where its announcements are the person's (0 where its word is in the calendar itself,
   *  daily/hijri.ts); absent elsewhere. */
  readonly kingdom?: number
  /** Elsewhere, the same number: its announcements are not the person's, but the calendar here goes by them (`unmoved`). */
  readonly away?: number
  /** The months the server's file names (shared/hijri-months.ts monthNumber): Shawwal among them once the court has completed
   *  Ramadan to thirty, so that day is its word and not the calendar's (`thirtieth`). */
  readonly named?: readonly number[]
}
export const NO_EIDS: Eids = NO_EID_DAYS
/** Whether a civil day is the very day announced for an Eid: its look may begin at the Maghrib before or stay for more days
 *  (engine.ts OccasionConfig), and what names it or greets stands on its day alone. */
export const isDayOf = (eids: Eids, eid: 'eidFitr' | 'eidAdha', day: Ymd): boolean => {
  const at = eid === 'eidFitr' ? eids.fitr : eids.adha
  return !!at && daysApart(at, day) === 0
}

/** The zones the server announces for: the Kingdom's, and any the file names for an Eid. */
const announcing = (cfg: OccasionConfig) => new Set(['Asia/Riyadh', ...(cfg.eidFitr?.zones ?? []), ...(cfg.eidAdha?.zones ?? [])])
/** From the server's file as last read, for a person known by these zones (the saved place's, the phone's own). */
export function eidsOf(server: { offset: number; occasions: OccasionConfig; at?: number | null; months?: Record<string, number> | null; of?: number | null }, zones: readonly (string | null | undefined)[]): Eids {
  const own = zones.filter((z): z is string => !!z)
  const here = announcing(server.occasions)
  // (a file of before `months`: its one number's month, v2/daily/store.ts)
  const named = server.months ? [...shiftsOf(server.months).keys()] : typeof server.of === 'number' ? [server.of] : []
  return { ...eidDays(server.occasions, own), at: server.at ?? null, [own.some((z) => here.has(z)) ? 'kingdom' : 'away']: totalOffset(0, server.offset), ...(named.length ? { named } : {}) }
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
  /** The day after the twenty-ninth of Sha'ban, or a day of Ramadan by the Kingdom's calendar that the person's own «±» still
   *  leaves in Sha'ban, in words read on it or the day before: it may be the first of Ramadan. Neither «لا يُصام» nor a call to
   *  its fast. */
  maybeRamadan: boolean
  /** Elsewhere, in words read on it or the day before: by the person's own «±» alone it is clear of the Eids and Tashreeq; the calendar
   *  without it has one of them there, or the day after one. What is said of its fast is said with the sighting's line. */
  byOwn: boolean
}

type Dated = HijriDay & { readonly year?: number }
const plus = (day: Ymd, k: number): Ymd => {
  const t = new Date(Date.UTC(day.y, day.m - 1, day.d + k))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
const raw = (day: Ymd, offset: number) => hijriParts(new Date(Date.UTC(day.y, day.m - 1, day.d, 12)), offset, 'UTC')
/** 1 for the Fitr, 2 for the Adha, by a Hijri date. */
const eidAt = (h: HijriDay): EidName | null => (h.month === 10 && h.day === 1 ? 'eid_fitr' : h.month === 12 && h.day === 10 ? 'eid_adha' : null)
/** An Eid or a day of Tashreeq by a Hijri date: the days no one fasts of choice (HadeethEnc 10603 and 65519). */
export const forbidden = (h: HijriDay) => (h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13)

/** The read of the server's file that settles a month of the calendar: one made from its second day on, three in the morning in
 *  Riyadh. On its first day the word that it begins a day later may not be written yet (the more cautious of the two limits
 *  there were; the coordinator, 24 December). Ramadan's from the first midnight of it, in Riyadh: its last days are the Eid only
 *  if it began before the calendar's, and that was said two evenings before. */
const monthReadFrom = (day: Ymd, h: HijriDay) => Date.UTC(day.y, day.m - 1, day.d - h.day + (h.month === 9 ? 1 : 2)) - (h.month === 9 ? 3 * 3_600_000 : 0)
/** The server's word of the month of a day has reached the phone: read since then, or the file names it. Not judged where no
 *  time is given. */
const told = (day: Ymd, h: Dated, eids: Eids): boolean =>
  eids.at === undefined || (h.year !== undefined && !!eids.named?.includes(monthNumber(h.year, h.month))) || (typeof eids.at === 'number' && eids.at >= monthReadFrom(day, h))
/** The days a date of the calendar may be off the month announced where the person is, back or on: none once the server's word
 *  came and is theirs; elsewhere a month may begin a day after the Kingdom's; two either way where no word came. `near`: words
 *  read on the day or the day before; further off the calendar's marks stand, but the fourteenth of Dhul-Hijjah. */
const drift = (day: Ymd, h: Dated, eids: Eids, near: boolean): readonly number[] =>
  !told(day, h, eids) ? (near ? [-2, -1, 0, 1, 2] : [-1, 0]) : eids.at === undefined || eids.kingdom !== undefined ? [0] : [-1, 0]
/** Whether an Eid not announced, or Tashreeq, may fall on a day. The second of Shawwal always: Ramadan may be completed. */
const mayBe = (h: HijriDay, off: readonly number[]) => (h.month === 10 && h.day === 2) || off.some((k) => forbidden({ month: h.month, day: h.day + k }))
/** Whether a day may be the first of Ramadan, no word of the month having come. */
const mayBegin = (h: Dated, eids: Eids) => h.month === 8 && h.day === 30 && !(h.year !== undefined && eids.kingdom !== undefined && eids.named?.includes(monthNumber(h.year, 9)))

/** Umm al-Qura's own date of a day for who lives elsewhere, where the Kingdom's word has moved the calendar off it: their country may go
 *  by that one. Null: the two are the same, or the Kingdom's word is theirs. */
function unmoved(day: Ymd, eids: Eids): Dated | null {
  if (eids.kingdom !== undefined || eids.away === undefined) return null
  const [k, c] = [raw(day, eids.away), byComputation(() => raw(day, 0))]
  return !k || !c || (k.day === c.day && k.month === c.month) ? null : c
}

/** The rule, from the calendar's date of a day (`h`, after the offsets). `read`: the civil day its words are read on (by
 *  default the day itself, the strictest: a widget's day, an entry of the phone's calendar). */
export function dayWordOf(day: Ymd, h: HijriDay | null, eids: Eids = NO_EIDS, read: Ymd = day): DayWord | null {
  const at = announcedHijri(day, h, eids)
  if (!at || !h) return null
  const key = eidAt(at)
  const by = (e: Ymd | null) => !!e && Math.abs(daysApart(e, day)) <= 45
  // whichever of the two this day stands near was announced
  const announced = at.month >= 11 ? by(eids.adha) : by(eids.fitr)
  const near = Math.abs(daysApart(read, day)) <= 1
  const said = key && (announced || !near)
  // by the Kingdom's own calendar, where the person's «±» moves theirs off it
  const theirs = eids.kingdom === undefined || announced ? null : raw(day, eids.kingdom)
  // and elsewhere by Umm al-Qura, where the Kingdom has moved the month (not judged where no time is given)
  const judged = near && !announced && eids.at !== undefined
  const kept = judged ? unmoved(day, eids) : null
  const eidThere = !!kept && forbidden(kept)
  const maybeRamadan = near && !announced && (mayBegin(at, eids) || (at.month === 8 && (kept?.month === 9 || (!!theirs && (theirs.month === 9 || mayBegin(theirs, eids))))))
  const noFast = announced ? forbidden(at) : maybeRamadan || eidThere || mayBe(at, drift(day, at, eids, near)) || (!!theirs && mayBe(theirs, drift(day, theirs, eids, near)))
  const plain = judged && !noFast && eids.away !== undefined ? raw(day, eids.away) : null
  return {
    h: at,
    eid: said ? key : null,
    hidden: !!key && !said,
    announced,
    noFast,
    unsure: !announced && near && at.month === 12 && at.day === 9 && (eidThere || !told(day, at, eids)),
    maybeRamadan,
    byOwn: !!plain && plain.day !== at.day && mayBe(plain, [-1, 0]),
  }
}
/** The same by the offset (the person's and the server's, hijri.ts totalOffset). */
export const dayWord = (day: Ymd, offset: number, eids: Eids = NO_EIDS, read: Ymd = day): DayWord | null => dayWordOf(day, raw(day, offset), eids, read)
/** A local date's civil day (the phone's own zone), as the home and the calendar count theirs. */
export const civilOf = (d: Date): Ymd => ({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() })

/** The day of Ramadan a day is by a calendar, counted on past the month's last: the day after a month of twenty-nine is its 30,
 *  after one of thirty its 31. 0 before the month, or where there is no calendar. */
export function ramadanDay(day: Ymd, offset: number): number {
  const h = raw(day, offset)
  if (h?.month === 9) return h.day
  if (h?.month !== 10) return 0
  const last = raw(plus(day, -h.day), offset)
  return last?.month === 9 ? last.day + h.day : 0
}
/** The same by each calendar a person's country may go by: their own first, and elsewhere Umm al-Qura's where the Kingdom has begun the
 *  month on another day (`unmoved`). The Kingdom's is asked for by itself (`kingdom`). */
export function ramadanDays(day: Ymd, offset: number, eids: Eids): number[] {
  const own = ramadanDay(day, offset)
  if (eids.kingdom !== undefined || eids.away === undefined) return [own]
  const kept = byComputation(() => ramadanDay(day, 0))
  return kept === ramadanDay(day, eids.away) ? [own] : [own, kept]
}
/** Whether a day may be of Ramadan by a count (`ramadanDay`): its thirtieth may, until the Eid is announced. */
export const inRamadan = (n: number) => n >= 1 && n <= 30
/** Whether a day the calendar already gives to Shawwal may still be of Ramadan: no Eid is announced, and the Kingdom's calendar (the
 *  person's own where its announcements are not theirs) has it within the month's thirty. The month is over by the announcement. */
export function ramadanMayGoOn(day: Ymd, offset: number, eids: Eids): boolean {
  const w = dayWord(day, offset, eids)
  const n = ramadanDay(day, eids.kingdom ?? offset)
  return !!w && !w.announced && w.h.month === 10 && n > 0 && n <= 30
}
/** The thirtieth day from Ramadan's first by the Kingdom's calendar (the person's own where its announcements are not theirs),
 *  whether the calendar calls it «٣٠ رمضان» or «١ شوال»: `doubt`, it is the month's last or the Eid, and nobody has said which;
 *  `told`, the server has said that the month is thirty (Shawwal named, worker/src/hijri-file.ts). Null: another day, or the
 *  Eid is announced. */
export function thirtieth(day: Ymd, offset: number, eids: Eids): 'told' | 'doubt' | null {
  const by = eids.kingdom ?? offset
  if (dayWord(day, offset, eids)?.announced || ramadanDay(day, by) !== 30) return null
  const h = raw(day, by)
  return h?.month === 9 && eids.kingdom !== undefined && eids.named?.includes(monthNumber(h.year, 10)) ? 'told' : 'doubt'
}
/** The day after the twenty-ninth of Sha'ban by the Kingdom's calendar (the person's own where its announcements are not theirs),
 *  whether the calendar calls it «٣٠ شعبان» or «١ رمضان», until the server has said Ramadan's month to this person: it may be the
 *  first of Ramadan, and nobody has said. */
export function mayBeFirst(day: Ymd, offset: number, eids: Eids): boolean {
  const eve = raw(plus(day, -1), eids.kingdom ?? offset)
  return eve?.month === 8 && eve.day === 29 && !(eids.kingdom !== undefined && eids.named?.includes(monthNumber(eve.year, 9)))
}
/** Whether the announcement still decides a day, as far as this phone knows and in words read on the day itself: the thirtieth of
 *  Ramadan or the Eid; the second of Shawwal, or the Eid; a day that is an Eid or of Tashreeq if its month began a day or two
 *  from the calendar's. Such a day is neither counted nor passed over for a later one by what the app writes ahead
 *  (native/widget-iftar.ts, widget-more.ts). A day known not to be fasted is no such day. */
export function undecided(day: Ymd, offset: number, eids: Eids): boolean {
  const w = dayWord(day, offset, eids)
  if (!w || w.announced) return false
  if (thirtieth(day, offset, eids) === 'doubt') return true
  // elsewhere, where the Kingdom has moved the month: a day of Ramadan by one calendar and not by the other, or an Eid's by Umm al-Qura
  const kept = unmoved(day, eids)
  const counts = ramadanDays(day, offset, eids)
  if ((kept && forbidden(kept)) || (counts.length > 1 && counts.some(inRamadan) && counts.some((n) => n < 1 || n >= 30))) return true
  // after a month of thirty its first day is the Eid without a doubt
  const last = ramadanDay(day, eids.kingdom ?? offset)
  return (eids.kingdom === undefined ? [offset] : [offset, eids.kingdom]).some((by) => {
    const h = raw(day, by)!
    if (h.month === 10 && h.day === 2) return true
    if (h.month === 10 && h.day === 1 && last > 30) return false
    const off = drift(day, h, eids, true)
    return off.length > 1 && off.some((k) => {
      const x = raw(day, by + k)
      return !!x && forbidden(x)
    })
  })
}
/** What is known as it will be once the server's word of the month has reached the phone, the numbers the same: what is planned
 *  by it and not read yet waits (`settledBy`). */
export const onceTold = (eids: Eids): Eids => (eids.at === undefined ? eids : { ...eids, at: Infinity })
/** What is known as the plan of one of the server's numbers takes it, that number added to Umm al-Qura (native/fasting-moon.ts, suhoor.ts). */
export const byNumber = (eids: Eids, global: number): Eids => (eids.kingdom !== undefined ? { ...eids, kingdom: global } : eids.away !== undefined ? { ...eids, away: global } : eids)
/** For a call to a fast on a day, said on `read`, that the rule allows once the month's word has come: from when a read of the
 *  server's file that gives this same calendar settles it (ms), or undefined where it waits for none (the file names the month,
 *  or no month near the calendar's makes the day an Eid's). The phone keeps it with the call, for a read made with the app closed
 *  (native/fasting-moon.ts). */
export function settledBy(day: Ymd, offset: number, eids: Eids, read: Ymd): number | undefined {
  const w = dayWord(day, offset, { ...eids, at: null }, read)
  if (!w || w.announced || !(w.noFast || w.unsure)) return undefined
  return Math.max(...[w.h, eids.kingdom === undefined ? null : raw(day, eids.kingdom)].flatMap((h) => (h ? [monthReadFrom(day, h)] : [])))
}
