// «رمضان» (add-ons 0072-add26 §4 and 0072-add34 §ب8): the month's days by the Umm al-Qura calendar with the Hijri
// offset the calendar and the date card apply (the user's and the server's), the month's table from the app's own
// prayer times (web/src/daily/prayer.ts, the user's method, Asr and minutes), and the two countdowns. The end of suhoor
// is the Fajr adhan itself: there is no «imsak» minute before it (Ibn Baz 11916 under the table, data/fatwas.json).
// The page appears from 1 Sha'ban (a countdown to Ramadan) and is complete in Ramadan; before Sha'ban the home shows
// no card. Pure functions: worker/test/ramadan-0072.test.ts.
import { hijriParts } from '../../../daily/hijri'
import { dayTimes, ymdIn, type LatLng, type PrayerOptions, type Ymd } from '../../../daily/prayer'
import { mayBeFirst, NO_EIDS, ramadanMayGoOn, thirtieth, type Eids } from '../../../occasions/eid-rule'
import { governingDay, type DayTimes, type SwitchAt } from '../../../occasions/engine'

const DAY = 86_400_000
/** Apple's limit for a Live Activity: active for up to eight hours (ActivityKit, «Displaying live data…»). */
export const LIVE_MAX_MS = 8 * 3600_000

export type Hijri = { day: number; month: number; year: number }
/** 'off': in the month's days by the date, but the occasions engine does not show Ramadan (the server's kill switch,
 *  or the switch still waiting for the reading to end): no day, no countdown, no home card. The same while nobody has said
 *  whether a day is Ramadan's thirtieth or the Eid, or its first (`waits`, whose card stays) (ramadanShownState). */
export type Phase = 'before' | 'shaban' | 'ramadan' | 'off'

/** A civil day `n` days after `d`. */
export const addDays = (d: Ymd, n: number): Ymd => {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d) + n * DAY)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
const dayNumber = (d: Ymd) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / DAY)
/** Whole days from `a` to `b`. */
export const daysBetween = (a: Ymd, b: Ymd) => dayNumber(b) - dayNumber(a)
export const sameDay = (a: Ymd, b: Ymd) => a.y === b.y && a.m === b.m && a.d === b.d

/** The Hijri date of a civil day, after the offset: the calendar is a table by civil date, so the day is read at its
 *  noon in UTC, whatever the place's time zone (null where the engine has no Umm al-Qura). */
export const hijriOf = (d: Ymd, offset = 0): Hijri | null => hijriParts(new Date(Date.UTC(d.y, d.m - 1, d.d, 12)), offset, 'UTC')

/** The Ramadan that is under way on `from`, or the next one: its Hijri year and its civil days in order (29 or 30). */
export function ramadanOf(from: Ymd, offset = 0): { year: number; days: Ymd[] } | null {
  const h = hijriOf(from, offset)
  if (!h) return null
  // Back to its first day when inside it; else forward to the next first of Ramadan (at most a year and a little).
  let d = from
  if (h.month === 9) d = addDays(from, 1 - h.day)
  else
    for (let i = 0; i < 400; i++) {
      const x = hijriOf(d, offset)
      if (x?.month === 9) break
      d = addDays(d, 1)
    }
  const first = hijriOf(d, offset)
  if (first?.month !== 9) return null
  const days: Ymd[] = []
  for (let i = 0; i < 31; i++) {
    const x = hijriOf(addDays(d, i), offset)
    if (x?.month !== 9) break
    days.push(addDays(d, i))
  }
  return { year: first.year, days }
}

export type RamadanState = {
  phase: Phase
  today: Ymd
  hijri: Hijri
  ramadan: { year: number; days: Ymd[] }
  /** In Ramadan: today's number in the month. */
  dayN?: number
  /** Before Ramadan: whole days until its first day. */
  daysLeft?: number
  /** 'off' on the night after the twenty-ninth of Sha'ban, nobody having said whether Ramadan begins with it: no days left and no
   *  first day, only the month's name and that the announcement decides. */
  waits?: true
}

/** Where the year is for the page and the home's card: Sha'ban (the countdown), Ramadan, or before both. */
export function ramadanState(today: Ymd, offset = 0): RamadanState | null {
  const hijri = hijriOf(today, offset)
  const ramadan = ramadanOf(today, offset)
  if (!hijri || !ramadan) return null
  if (hijri.month === 9) return { phase: 'ramadan', today, hijri, ramadan, dayN: hijri.day }
  return { phase: hijri.month === 8 ? 'shaban' : 'before', today, hijri, ramadan, daysLeft: daysBetween(today, ramadan.days[0]) }
}

/** The state the page and the home's card show (occasions-148): the month by the occasions engine
 *  (occasions/engine.ts), whose «ramadan» is `shown` (on, and applied when it interrupts nothing). Its days run from
 *  switch to switch: with `switchAt` Maghrib (ينتظر المراجع الشرعي, relay/w1/topics/occasions.md §5) the eve's night is
 *  already day 1, and the last day ends at its Maghrib. Not shown yet on the eve: the day as it was (Sha'ban's
 *  countdown); still shown after the last Maghrib (a reading open): the last day as it was; shown off by the server: 'off'.
 *  From the Maghrib of the calendar's twenty-ninth, with no Eid announced (`eids`, occasions/eid-rule.ts): 'off' too. The last
 *  iftar is not said to be the last by a calculation: no countdown to the next Ramadan, and none to an iftar nobody may be
 *  fasting for, until the Eid or the month's thirty is announced. In a calendar of thirty days as well: its thirtieth may be the
 *  Eid all the same, so «ليلة ٣٠ من رمضان» is not said before the announcement (eid-rule.ts `thirtieth`).
 *  And on the night after Sha'ban's twenty-ninth, until the month is said or the next day's Fajr, as the look waits
 *  (engine.ts doubtfulEve): 'off', with `waits`. */
export function ramadanShownState(now: Date, timeZone: string, offset: number, shown: boolean, times: DayTimes | null, switchAt: SwitchAt = 'maghrib', eids: Eids = NO_EIDS): RamadanState | null {
  const today = ymdIn(now, timeZone)
  const day = governingDay(now, timeZone, switchAt, times)
  const civil = ramadanState(today, offset)
  const gov = ramadanState(day, offset)
  if (!civil || !gov) return civil ?? gov
  const inGov = gov.phase === 'ramadan'
  const inCivil = civil.phase === 'ramadan'
  for (const d of [day, today]) {
    const last = hijriOf(d, offset)?.month === 9 && thirtieth(d, offset, eids) === 'doubt' && ramadanState(addDays(d, -1), offset)
    if (last && last.phase === 'ramadan') return { ...last, today, phase: 'off', dayN: undefined }
  }
  if (shown && (inGov || inCivil)) return inGov ? gov : civil
  if (eveOfDoubt(now, today, offset, times, eids)) return { ...civil, phase: 'off', dayN: undefined, daysLeft: undefined, waits: true }
  for (const d of [day, today]) {
    const h = ramadanMayGoOn(d, offset, eids) && hijriOf(d, offset)
    const last = h && ramadanState(addDays(d, -h.day), offset)
    if (last && last.phase === 'ramadan') return { ...last, today, phase: 'off', dayN: undefined }
  }
  // Outside the month by both: exactly as before the engine (Sha'ban's countdown by the civil day).
  if (!inCivil) return civil
  if (!inGov) return gov
  return { ...gov, phase: 'off', dayN: undefined }
}

/** Sha'ban's twenty-ninth, its day and its night to Fajr, while nobody has said whether Ramadan begins tomorrow (eid-rule.ts
 *  mayBeFirst): the whole day waits, as the line over the card does (home/occasions.ts cardHijri), and not from Maghrib alone, or the
 *  card said «يومان» all that day of a month that may begin the next (review, 27 December). Without a place there is no Fajr to end
 *  its night: the civil day alone, as the look goes there. */
function eveOfDoubt(now: Date, today: Ymd, offset: number, times: DayTimes | null, eids: Eids): boolean {
  const t = times?.(today)
  if (!t || !Number.isFinite(t.fajr) || !Number.isFinite(t.maghrib)) return mayBeFirst(addDays(today, 1), offset, eids)
  return (now.getTime() < t.fajr && mayBeFirst(today, offset, eids)) || mayBeFirst(addDays(today, 1), offset, eids)
}

/** The home's card shows from 1 Sha'ban to the last day of Ramadan. */
export const cardShown = (s: RamadanState | null) => s?.phase === 'shaban' || s?.phase === 'ramadan' || !!s?.waits

export type TableRow = {
  n: number
  day: Ymd
  fajr: Date
  sunrise: Date
  dhuhr: Date
  asr: Date
  maghrib: Date
  isha: Date
  /** From the Fajr adhan to the Maghrib adhan. */
  fastMs: number
}

/** The month's table: each day's six times from the same engine and options as the times screen, with Umm al-Qura's
 *  Ramadan Isha on every day of the month as the calendar here counts it (the offset included). */
export function monthTable(at: LatLng, days: Ymd[], opts: PrayerOptions): TableRow[] {
  return days.map((day, i) => {
    const t = dayTimes(at, day, { ...opts, ramadan: true })
    return { n: i + 1, day, fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha, fastMs: t.maghrib.getTime() - t.fajr.getTime() }
  })
}

/** Hours and minutes, «١٢:٣١», in the interface's digits (rounded to the minute). */
export function hoursMinutes(ms: number, locale: string): string {
  const total = Math.round(ms / 60_000)
  const f = (n: number, w: number) => new Intl.NumberFormat(locale, { minimumIntegerDigits: w, useGrouping: false }).format(n)
  return `${f(Math.floor(total / 60), 1)}:${f(total % 60, 2)}`
}

export type Countdown = { kind: 'iftar' | 'suhoor'; at: Date }

/** In Ramadan, what the countdown counts to now: before today's Fajr the end of suhoor (the Fajr adhan); from Fajr to
 *  Maghrib the iftar; after Maghrib the next day's Fajr when that day is in Ramadan. Null outside the month, and after
 *  the last iftar. `days` are the month's civil days; `tz` the place's time zone. */
export function countdownAt(at: LatLng & { timeZone: string }, now: Date, days: Ymd[], opts: PrayerOptions): Countdown | null {
  const today = ymdIn(now, at.timeZone)
  const inMonth = (d: Ymd) => days.some((x) => sameDay(x, d))
  if (inMonth(today)) {
    const t = dayTimes(at, today, { ...opts, ramadan: true })
    if (now < t.fajr) return { kind: 'suhoor', at: t.fajr }
    if (now < t.maghrib) return { kind: 'iftar', at: t.maghrib }
  }
  const tomorrow = addDays(today, 1)
  // After today's Maghrib (on the eve of the first day too): tomorrow's suhoor ends at its Fajr.
  if (inMonth(tomorrow) && now >= dayTimes(at, today, opts).maghrib) return { kind: 'suhoor', at: dayTimes(at, tomorrow, { ...opts, ramadan: true }).fajr }
  return null
}

/** The span a countdown runs over: the day's fast (its Fajr to its Maghrib), or the night before a suhoor's end (the
 *  evening's Maghrib to that Fajr). */
export function countdownSpan(at: LatLng & { timeZone: string }, c: Countdown, opts: PrayerOptions): { from: Date; to: Date } {
  const day = ymdIn(c.at, at.timeZone)
  const from = c.kind === 'iftar' ? dayTimes(at, day, { ...opts, ramadan: true }).fajr : dayTimes(at, addDays(day, -1), { ...opts, ramadan: true }).maghrib
  return { from, to: c.at }
}

/** Whether a countdown can go on the Lock Screen now: Apple keeps a Live Activity for eight hours at most. */
export const liveFits = (c: Countdown, now: Date) => c.at.getTime() - now.getTime() > 60_000 && c.at.getTime() - now.getTime() <= LIVE_MAX_MS
