// The Hijri date (reply 0031-add10, §5): Intl with the Umm al-Qura calendar named explicitly
// (…-u-ca-islamic-umalqura). Never plain `islamic` (a day off at times) nor plain ar-SA (Gregorian in some engines).
// When the engine lacks Umm al-Qura (Intl.supportedValuesOf('calendar')), nothing is shown: no fallback table.
// Offsets: the user's (±1/±2), and what the server's config says after the Supreme Court's announcement: a shift for each
// month and the Eids' own days (shared/hijri-months.ts), which the device's stores put here (setHijriCalendar) and every
// date read or written below goes by. Before the server's file was ever read, Umm al-Qura alone.

import { computedDate, computedStart, dateIn, dayNumber, monthNumber, type HijriCalendar } from '../../../shared/hijri-months'
import { namedHijriFormat, namedHijriParts, numberLocale } from '../i18n/digits'

export const HIJRI_NOTE = 'وفق تقويم أم القرى، والعبرة في رمضان والعيدين بإعلان المحكمة العليا'

let supported: boolean | undefined
export function umalquraSupported(): boolean {
  return (supported ??= check())
}
function check(): boolean {
  try {
    const list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('calendar')
    if (list) return list.includes('islamic-umalqura')
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura').resolvedOptions().calendar === 'islamic-umalqura'
  } catch {
    return false
  }
}

const DAY = 86_400_000

const partsFormat = new Map<string, Intl.DateTimeFormat>()

type Set_ = { readonly calendar: HijriCalendar | null; readonly key: string }
/** The calendar by the server's file as last read, for this person (v2/daily/store.ts); null: none was ever read. */
let set: Set_ | null = null
/** Puts the calendar the dates go by; true when it is another than before. */
export function setHijriCalendar(calendar: HijriCalendar | null | undefined): boolean {
  const was = set?.key ?? ''
  set = calendar === undefined ? null : { calendar, key: calendar ? JSON.stringify([calendar.first, calendar.starts, calendar.rest]) : '' }
  return (set?.key ?? '') !== was
}
/** Changes whenever the calendar does: a key for what is kept of it. */
export const hijriCalendarKey = () => set?.key ?? ''
/** `f` by Umm al-Qura alone, the two offsets summed as they are given: the native alarms' days, computed for each number
 *  the server may send (native/suhoor.ts suhoorSlotsByGlobal). */
export function byComputation<T>(f: () => T): T {
  const kept = set
  set = null
  try {
    return f()
  } finally {
    set = kept
  }
}

/** Day, month, year for an instant (in `timeZone`, default the device's), after `offsetDays`: Umm al-Qura's, with the
 *  months the server announced. */
export function hijriParts(at: Date, offsetDays = 0, timeZone?: string): { day: number; month: number; year: number } | null {
  const h = computedParts(at, offsetDays, timeZone)
  const c = set?.calendar
  if (!h || !c) return h
  const start = computedStart(monthNumber(h.year, h.month))
  return start === null ? h : dateIn(c, start + h.day - 1, h)
}
function computedParts(at: Date, offsetDays = 0, timeZone?: string): { day: number; month: number; year: number } | null {
  if (!umalquraSupported()) return null
  // One formatter per time zone, kept: the calendar's three years of occasions read about 1,500 days at once (reply 0062).
  let f = partsFormat.get(timeZone ?? '')
  if (!f) partsFormat.set(timeZone ?? '', (f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', ...(timeZone ? { timeZone } : {}) })))
  const p = f.formatToParts(new Date(at.getTime() + offsetDays * DAY))
  const n = (t: string) => Number.parseInt(p.find((x) => x.type === t)?.value ?? '', 10)
  const r = { day: n('day'), month: n('month'), year: n('year') }
  return Number.isFinite(r.day) && Number.isFinite(r.month) && Number.isFinite(r.year) ? r : null
}

/** The date written in a language (Arabic default), e.g. «٢١ ربيع الآخر ١٤٤٨ هـ». */
export function hijriText(at: Date, lang = 'ar', offsetDays = 0, timeZone?: string): string | null {
  if (!umalquraSupported()) return null
  const tag = numberLocale(lang, { ca: 'islamic-umalqura', region: lang === 'ar' ? 'SA' : undefined })
  return hijriFormat(new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'long', year: 'numeric', ...(timeZone ? { timeZone } : {}) }), at, 'long', offsetDays)
}

/** The day whose Umm al-Qura date is the one to write for `at`, and the number of the day where that calendar has no such
 *  day (the thirtieth of a month it gives twenty-nine). */
function written(f: Intl.DateTimeFormat, at: Date, offsetDays: number): { on: Date; day30: boolean } | null {
  const c = set?.calendar
  if (!c && !offsetDays) return null
  const on = new Date(at.getTime() + offsetDays * DAY)
  const ro = f.resolvedOptions()
  const h = c && ro.calendar === 'islamic-umalqura' ? computedParts(on, 0, ro.timeZone) : null
  const start = h && computedStart(monthNumber(h.year, h.month))
  if (!h || start == null) return offsetDays ? { on, day30: false } : null
  const n = start + h.day - 1
  const to = dateIn(c!, n, h)!
  if (to.day === h.day && to.month === h.month) return offsetDays ? { on, day30: false } : null
  const m = computedStart(monthNumber(to.year, to.month))!
  const day30 = to.day === 30 && computedDate(m + 29)!.month !== to.month
  return { on: new Date(on.getTime() + (m + to.day - 1 - (day30 ? 1 : 0) - n) * DAY), day30 }
}
/** A date's parts by the formatter, in the calendar above and after `offsetDays`: its day, month and year; the weekday is
 *  the day's own. */
export function hijriFormatParts(f: Intl.DateTimeFormat, at: Date, month: Intl.DateTimeFormatOptions['month'], offsetDays = 0): Intl.DateTimeFormatPart[] {
  const w = written(f, at, offsetDays)
  if (!w) return namedHijriParts(f, at, month)
  const weekday = f.resolvedOptions().weekday ? f.formatToParts(at).find((p) => p.type === 'weekday')?.value : undefined
  const digits = f.resolvedOptions().numberingSystem
  return namedHijriParts(f, w.on, month).map((p) =>
    p.type === 'weekday' && weekday ? { ...p, value: weekday } : p.type === 'day' && w.day30 ? { ...p, value: new Intl.NumberFormat(`en-u-nu-${digits}`).format(30) } : p,
  )
}
export const hijriFormat = (f: Intl.DateTimeFormat, at: Date, month: Intl.DateTimeFormatOptions['month'], offsetDays = 0): string =>
  !offsetDays && !set?.calendar
    ? namedHijriFormat(f, at, month)
    : hijriFormatParts(f, at, month, offsetDays)
        .map((p) => p.value)
        .join('')

const within2 = (n: number) => Math.max(-2, Math.min(2, Math.trunc(n) || 0))
/** What is added to a day before its date is read: the user's own (±2), and the server's number (±2) where the server's
 *  word is not in the calendar itself (setHijriCalendar). While an Eid announced to the person is the word, from the day
 *  before it to the end of its month, their own «±» rests: never «١ شوال» over «عيد الفطر غدًا». */
export function totalOffset(user: number, global: number): number {
  if (!set) return within2(user) + within2(global)
  const now = new Date()
  const n = dayNumber({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() })
  return set.calendar?.rest.some(([a, b]) => n >= a && n <= b) ? 0 : within2(user)
}
