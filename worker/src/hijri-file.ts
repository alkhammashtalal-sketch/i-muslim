// The Hijri file as the server sends it (web/public/config/hijri.json; web/src/occasions/engine.ts): the deployed bytes,
// but an Eid's `on: true` only from its announcement's hour by the server's own clock, 19:00 in Riyadh on the day before its
// `date`. A phone whose clock runs ahead, a file deployed a day early, or a date typed before the Supreme Court has spoken,
// tells nobody «عيد» while a day of fasting may be due (the second review of 24 December). Turning one off, the offset and
// the rest are never held back. Nor is a date further than three days from the calendar's Eid (a month mistyped) an Eid.
// What an Eid's date says of its month is no secret for that long: on the evening the court completes Ramadan to thirty, the
// Eid typed is two days away, and the day between is «٣٠ رمضان», a day of fasting; held back with the Eid, every phone wrote
// «١ شوال» on it and the published versions «عيد الفطر اليوم» (the recheck of 24 December). So from 19:00 of the evening its
// month can first be spoken of, the month's shift goes into `months`, where the operator has not written it; and Dhul-Hijjah's
// with the announcement that begins it, ten days before the Adha. It stays there once the Eid is said: its day is the Kingdom's
// word, and a phone elsewhere goes by `months` alone. So does a month on Umm al-Qura's own day where the months named before it
// would carry it off that day: words that leave a month of 28 or 31 days, where the later one stands for everyone (Shawwal 1449 a
// day early, Dhul-Hijjah on its day: from the evening of Arafah, Karachi went a day ahead of it, 27 December 2026).
// And for the readers of one number (the versions before `months`, and the native alarms, which know `offset` alone): where the
// file has `months`, `offset` is the shift of the month it is about now, with the Eid the Kingdom announced; so Ramadan's never
// stands in Shawwal, with nobody to set it back. Read once at night it serves the next day: from 19:00 of a 29th it is the
// month's to come; but where nobody has spoken of that month, the one under way goes on to its thirtieth, and its number with it
// (the Mac window's reviewer, 24 December: at −1 it went back to 0, and 1.3.4 called the thirtieth «عيد الفطر»). Pure: the clock
// is given (worker/test/eid-gate-1224.test.ts, hijri-months-1224.test.ts, eid-doubt-1224.test.ts, moon-word-1224.test.ts).
import { calendarOf, computedDate, dayNumber, eidMonth, monthAbout, monthKey, monthNumber, parseMonths, shiftOf, shiftsOf, startIn } from '../../shared/hijri-months'

/** Nineteen o'clock in Riyadh (UTC+3, no summer time), in milliseconds of the UTC day: sixteen. */
export const ANNOUNCED_AT_MS = 16 * 3_600_000
const DAY_MS = 86_400_000
const EIDS = ['eidFitr', 'eidAdha'] as const
/** The day of its month each Eid is. */
const NTH = { eidFitr: 1, eidAdha: 10 } as const
const RIYADH_MS = 3 * 3_600_000

type Eid = { on?: unknown; date?: unknown; zones?: unknown }
type HijriFile = { offset?: unknown; months?: unknown; occasions?: Record<string, Eid | null | undefined> }

/** «2027-03-09» as a civil day; null where it is no real day. */
function civil(date: unknown): { y: number; m: number; d: number } | null {
  const m = typeof date === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null
  if (!m) return null
  const day = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) }
  return new Date(dayNumber(day) * DAY_MS).toISOString().slice(0, 10) === date ? day : null
}
/** The first moment the server says `on: true` for an Eid of this civil day; null where it is no real day. */
export function announcedFrom(date: unknown): number | null {
  const day = civil(date)
  return day && (dayNumber(day) - 1) * DAY_MS + ANNOUNCED_AT_MS
}
/** Announced for the Kingdom: its zone named, or none. */
const kingdoms = (e: Eid) => (Array.isArray(e.zones) ? e.zones : 'zones' in e ? [] : ['Asia/Riyadh']).includes('Asia/Riyadh')

/** The file's text at `now` (ms, the server's clock): the same text when nothing is to be held back or added. */
export function hijriFileAt(text: string, now: number): string {
  let file: HijriFile
  try {
    file = JSON.parse(text)
  } catch {
    return text
  }
  let changed = false
  // (a file of before `months`, with its number typed by hand, stays as typed)
  const months = parseMonths(file?.months) ?? (Number(file?.offset) ? null : {})
  for (const key of EIDS) {
    const e = file?.occasions?.[key]
    if (!e || typeof e !== 'object' || e.on !== true) continue
    const day = civil(e.date)
    const month = day && eidMonth(day, key === 'eidFitr' ? 'fitr' : 'adha')
    const from = announcedFrom(e.date) ?? Infinity
    // (an engine with no Umm al-Qura judges no date)
    const said = now >= from && (!!month || !computedDate(dayNumber(day!)))
    if (!said) {
      e.on = false
      changed = true
    }
    // the evening of the 29th before its month, at the earliest: the day before the month's first, or two when it is completed
    if (!month || !months || !kingdoms(e) || now < from - NTH[key] * DAY_MS) continue
    const name = monthKey(month.month)
    if (name in months || Math.abs(month.shift) > 2) continue
    if (said && !month.shift && !shiftOf(calendarOf(shiftsOf(months)), month.month)) continue
    months[name] = month.shift
    file.months = months
    changed = true
  }
  const offset = offsetNow(file, now)
  if (offset !== null && offset !== file.offset) {
    file.offset = offset
    changed = true
  }
  return changed ? JSON.stringify(file) : text
}

/** The one number the file's `months` come to at `now`: the shift of the month Riyadh's day is in, and from 19:00 on its
 *  29th of the month to come, or on its thirtieth day still its own while the month to come has no word. Null where the file has
 *  no `months`, or the engine no Umm al-Qura: then `offset` as typed. */
function offsetNow(file: HijriFile | null, now: number): number | null {
  const months = parseMonths(file?.months)
  if (!months) return null
  // an Eid's day as announced for the Kingdom, once it may be said
  const day = (key: (typeof EIDS)[number]) => {
    const e = file?.occasions?.[key]
    return e?.on === true && kingdoms(e) ? civil(e.date) : null
  }
  const [shifts, fitr, adha] = [shiftsOf(months), day('eidFitr'), day('eidAdha')]
  const cal = calendarOf(shifts, { fitr, adha })
  const local = now + RIYADH_MS
  const n = Math.floor(local / DAY_MS)
  const evening = local - n * DAY_MS >= ANNOUNCED_AT_MS + RIYADH_MS
  const about = monthAbout(cal, n, evening)
  if (about === null) return null
  const within = (s: number) => Math.max(-2, Math.min(2, s))
  // the day the number is for is the thirtieth of the month before, and nobody has said that the next has begun: the number stays
  // while a phone that adds it still finds that day in the month (one begun early, of twenty-nine by Umm al-Qura, has none)
  const said = shifts.has(about) || (fitr && eidMonth(fitr, 'fitr')?.month === about) || (adha && eidMonth(adha, 'adha')?.month === about)
  const [first, own] = [startIn(cal, about - 1), within(shiftOf(cal, about - 1))]
  const on = n + (evening ? 1 : 0)
  if (!said && first !== null && on === first + 29) {
    const h = computedDate(on + own)
    if (h && monthNumber(h.year, h.month) === about - 1) return own
  }
  return within(shiftOf(cal, about))
}
