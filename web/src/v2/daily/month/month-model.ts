// «جدول مواقيت الشهر» (ROADMAP 1.2 from add-on 0072-add68 §2, scope-1.3.2 row 2.5): a civil month's six times for
// the saved place, from the one engine the times screen uses (web/src/daily/prayer.ts dayTimes, with the same
// options from store.ts prayerOptions(resolvePrayer(…))): the method, the Asr school, the user's minutes, the
// high-latitude rule and Umm al-Qura's Ramadan Isha as the daily times apply them. No second calculation here.
// Each day carries its Hijri date by Umm al-Qura with the offset the calendar and the date card apply. Pure functions:
// worker/test/month-0072.test.ts.
import { dayTimes, type LatLng, type PrayerOptions, type Ymd } from '../../../daily/prayer'
import { hijriOf, type Hijri } from '../ramadan/ramadan-model'

/** The page's path (in strings-month.ts, which the times screen imports for the entry's words: this module and the
 *  engine's month stay in the page's own chunk). */
export { MONTH_PATH } from './strings-month'

export type MonthRow = {
  day: Ymd
  /** 0 Sunday … 6 Saturday, of the civil date. */
  weekday: number
  /** Umm al-Qura after the offset; null where the device has no Umm al-Qura. */
  hijri: Hijri | null
  fajr: Date
  sunrise: Date
  dhuhr: Date
  asr: Date
  maghrib: Date
  isha: Date
}

/** Days in a civil month (m 1–12). */
export const monthLength = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()

/** The civil month `n` months after (y, m). */
export function shiftMonth(y: number, m: number, n: number): { y: number; m: number } {
  const i = y * 12 + (m - 1) + n
  return { y: Math.floor(i / 12), m: (i % 12) + 1 }
}

/** Every day of the civil month (y, m) at a place, with the times screen's options. */
export function monthRows(at: LatLng, y: number, m: number, opts: PrayerOptions, hijriOffset = 0): MonthRow[] {
  const out: MonthRow[] = []
  for (let d = 1; d <= monthLength(y, m); d++) {
    const day = { y, m, d }
    const t = dayTimes(at, day, opts)
    out.push({
      day,
      weekday: new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay(),
      hijri: hijriOf(day, hijriOffset),
      fajr: t.fajr,
      sunrise: t.sunrise,
      dhuhr: t.dhuhr,
      asr: t.asr,
      maghrib: t.maghrib,
      isha: t.isha,
    })
  }
  return out
}

/** The Hijri months a civil month spans, in order (one or two, rarely three never: a civil month is at most 31 days). */
export function hijriSpan(rows: MonthRow[]): Hijri[] {
  const out: Hijri[] = []
  for (const r of rows) if (r.hijri && !out.some((h) => h.month === r.hijri!.month && h.year === r.hijri!.year)) out.push(r.hijri)
  return out
}

/** Whether a row's Hijri cell names its month: the first row, and each 1st of a Hijri month. */
export const namesHijriMonth = (rows: MonthRow[], i: number) => !!rows[i].hijri && (i === 0 || rows[i].hijri!.day === 1)

/** A civil noon in UTC, the date the interface formats a civil day with (whatever the time zone). */
export const civilNoon = (d: Ymd) => new Date(Date.UTC(d.y, d.m - 1, d.d, 12))
