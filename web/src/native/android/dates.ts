// Dates in the languages Android 10's web view has no data for (add-on 0072-add152 §5). WebView 74 knows the numbers
// of Urdu and Malay (their digits too) but none of their dates: it writes the root locale's «2026 M11 6», «Fri»,
// «18:40» and «1448 جمادی الاول 26», where the iPhone and the browsers write «۶ نومبر، ۲۰۲۶», «جمعہ», «۶:۴۰ PM» and
// «۲۶ جمادی الاول، ۱۴۴۸ ہجری». In the Android app only, for a language the web view lacks (checked once, at start),
// Intl.DateTimeFormat for the Gregorian and Umm al-Qura calendars writes each date the app writes from CLDR's own names
// and order (date-names.ts, made by web/scripts/android-date-names.mjs), with the numbers the web view itself gives
// (in English, then in the language's digits). Any other date, language or calendar is the engine's, as before (and
// the Umm al-Qura month names of android/hijri.ts for the languages it covers).
import { DATE_DATA, type DateData } from './date-names'

const KEYS = ['weekday', 'era', 'year', 'month', 'day', 'hour', 'minute', 'second', 'dateStyle', 'timeStyle', 'dayPeriod'] as const
/** The option set of a date, as date-names.ts keys it: «year:numeric,month:long,day:numeric». */
export const skeleton = (o: Intl.DateTimeFormatOptions) =>
  KEYS.filter((k) => (o as Record<string, unknown>)[k] !== undefined)
    .map((k) => `${k}:${(o as Record<string, unknown>)[k]}`)
    .join(',')
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
type Part = { type: string; value: string }

/** The parts of a date in a language from date-names.ts, or null when it has no such date (the engine writes it).
 *  `data`: another table of the same shape (the polyfill's Umm al-Qura dates, web/src/i18n/intl-hijri-cldr.ts). */
export function partsMaker(
  Real: typeof Intl.DateTimeFormat,
  lang: string,
  calendar: string,
  nu: string,
  options: Intl.DateTimeFormatOptions,
  data: DateData | undefined = DATE_DATA[lang],
): ((at?: Date | number) => Part[]) | null {
  const toks = data?.tpl[`${calendar}|${skeleton(options)}`]
  if (!data || !toks) return null
  const names = data.months[calendar]
  const numbers = new Real(`en-u-ca-${calendar}-nu-latn`, { year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit', hourCycle: 'h23', timeZone: options.timeZone })
  const digits = [1, 2].map((w) => new Intl.NumberFormat(`en-u-nu-${nu}`, { useGrouping: false, minimumIntegerDigits: w }))
  const n = (v: number, w: number) => digits[Math.min(w, 2) - 1].format(v)
  const h24 = toks[0] === 'H'
  // a weekday within a date, where CLDR names it otherwise than alone (date-names.ts weekdayInDate)
  const inDate = toks.filter((t) => t[0] !== "'" && t !== 'H').length > 1 ? data.weekdayInDate?.[calendar] : undefined
  return (at?: Date | number) => {
    const p = numbers.formatToParts(at ?? Date.now())
    const v = (t: string) => p.find((x) => x.type === t)?.value ?? ''
    const year = Number(v('year'))
    const month = Number(v('month'))
    const day = Number(v('day'))
    const hour = Number(v('hour')) % 24
    const minute = Number(v('minute'))
    const wd = WEEK.indexOf(v('weekday'))
    const out: Part[] = []
    for (const t of toks) {
      if (t === 'H') continue
      if (t[0] === "'") out.push({ type: 'literal', value: t.slice(1) })
      else if (t[0] === 'd') out.push({ type: 'day', value: n(day, Number(t[1])) })
      else if (t === 'y') out.push({ type: 'year', value: n(year, 1) })
      else if (t === 'Ml') out.push({ type: 'month', value: names.long[month - 1] })
      else if (t === 'Ms') out.push({ type: 'month', value: names.short[month - 1] })
      else if (t === 'Mn') out.push({ type: 'month', value: n(month, 1) })
      else if (t[0] === 'W') out.push({ type: 'weekday', value: (inDate ?? data.weekday[calendar])[t === 'Ws' ? 'short' : t === 'Wn' ? 'narrow' : 'long'][wd] })
      else if (t[0] === 'h') out.push({ type: 'hour', value: n(h24 ? hour : hour % 12 || 12, Number(t[1])) })
      else if (t[0] === 'm') out.push({ type: 'minute', value: n(minute, Number(t[1])) })
      else if (t === 'a') out.push({ type: 'dayPeriod', value: data.period[hour < 12 ? 0 : 1] })
      // CLDR's own day period (digits.ts timeOptions, add-on 0072-add160 §أ10)
      else if (t === 'B') out.push({ type: 'dayPeriod', value: (minute === 0 ? data.flexAt?.[hour] : undefined) ?? data.flex?.[hour] ?? data.period[hour < 12 ? 0 : 1] })
      else if (t === 'G') out.push({ type: 'era', value: data.era[calendar] })
    }
    return out
  }
}

/** The languages of date-names.ts whose Gregorian month the engine writes as the root locale's «M10». */
export function missingLanguages(Real: typeof Intl.DateTimeFormat = Intl.DateTimeFormat): string[] {
  const at = new Date(Date.UTC(2026, 9, 15, 12))
  return Object.keys(DATE_DATA).filter((l) => {
    try {
      return /^M\d{1,2}$/.test(new Real(`${l}-u-ca-gregory`, { month: 'long', timeZone: 'UTC' }).format(at))
    } catch {
      return false
    }
  })
}

/** Intl.DateTimeFormat over `Real`, writing the missing languages' dates from date-names.ts. */
export function datesOver(Real: typeof Intl.DateTimeFormat, missing: Set<string>): typeof Intl.DateTimeFormat {
  const Patched = function (this: unknown, locales?: string | string[], options: Intl.DateTimeFormatOptions = {}) {
    const f = new Real(locales, options)
    const ro = f.resolvedOptions()
    const lang = ro.locale.split('-')[0]
    if (!missing.has(lang) || (ro.calendar !== 'gregory' && ro.calendar !== 'islamic-umalqura')) return f
    const parts = partsMaker(Real, lang, ro.calendar, ro.numberingSystem, { ...options, timeZone: ro.timeZone })
    if (!parts) return f
    // Own properties: the prototype's format is a getter, which an assignment cannot override.
    const own = (value: unknown) => ({ value, enumerable: false, configurable: true, writable: true })
    return Object.create(Real.prototype, {
      format: own((at?: Date | number) => parts(at).map((p) => p.value).join('')),
      formatToParts: own(parts),
      resolvedOptions: own(() => ro),
    }) as Intl.DateTimeFormat
  } as unknown as typeof Intl.DateTimeFormat
  Object.defineProperty(Patched, 'prototype', { value: Real.prototype })
  if (Real.supportedLocalesOf) Object.defineProperty(Patched, 'supportedLocalesOf', { value: Real.supportedLocalesOf.bind(Real) })
  return Patched
}

let installed = false
/** In the Android app, after android/hijri.ts: once, for the languages this web view has no dates for. */
export function installAndroidDates() {
  if (installed) return
  installed = true
  const missing = new Set(missingLanguages())
  if (missing.size) Intl.DateTimeFormat = datesOver(Intl.DateTimeFormat, missing)
}
