// Formatting for the daily screens: every number, time and date through Intl in the interface language (Arabic with
// Eastern Arabic digits, like the rest of the interface), plural forms through Intl.PluralRules.
import type { Lang } from '../../../../shared/api'
import { numberLocale } from '../../i18n'
import { hijriFormat } from '../../daily/hijri'
import { timeOptions } from '../../i18n/digits'
import type { Plural } from './strings-today'

export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`))

const loc = (lang: Lang) => numberLocale(lang)

/** «٣:٠٠ م» / "3:00 PM" in the place's time zone; «۳:۰۰ سہ پہر», «शाम 5:30» where CLDR's AM and PM are Latin letters
 *  in a language not written in them (timeOptions, add-on 0072-add160 §أ10). */
export const timeOf = (d: Date, lang: Lang, timeZone: string) => new Intl.DateTimeFormat(loc(lang), { timeZone, ...timeOptions(loc(lang)) }).format(d)

/** An hour without its «ص/م», where the head of its column or the prayer's name says which: «٥:٠٨». */
export const clockText = (d: Date, lang: Lang, timeZone: string) =>
  new Intl.DateTimeFormat(loc(lang), { timeZone, ...timeOptions(loc(lang)) })
    .formatToParts(d)
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim()

/** A number in the interface language's digits. */
export const num = (n: number, lang: Lang, digits = 0) =>
  new Intl.NumberFormat(loc(lang), { maximumFractionDigits: digits, useGrouping: false }).format(n)

/** Arabic «minutes» after «بـ» or bare: «بدقيقة» (1), «بدقيقتين» (2), «بـ٥ دقائق» (3 to 10), «بـ١٥ دقيقة» (11 and over). The noun
 *  agrees with the number in Arabic, so the strings take `{min}` and this fills it (add-on decision 105). `by: false` drops the «بـ». */
export function arMinutes(n: number, by = true): string {
  const b = by ? 'بـ' : ''
  if (n === 1) return by ? 'بدقيقة' : 'دقيقة'
  if (n === 2) return by ? 'بدقيقتين' : 'دقيقتين'
  return `${b}${num(n, 'ar')} ${n >= 3 && n <= 10 ? 'دقائق' : 'دقيقة'}`
}

/** The plural form for n. */
export function plural(p: Plural, n: number, lang: Lang, vars: Record<string, string | number> = {}) {
  const rule = n === 0 && p.zero ? 'zero' : (new Intl.PluralRules(lang).select(n) as keyof Plural)
  return fill(p[rule] ?? p.other, { n: num(n, lang), ...vars })
}

/** A time left («ساعتين و٣٥ دقيقة», "2 hours 35 minutes"), in the forms that follow «بعد» / "in". */
export function duration(ms: number, lang: Lang, st: { hours: Plural; minutes: Plural; hm: string }): string {
  const total = Math.max(1, Math.round(ms / 60_000))
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (!hours) return plural(st.minutes, minutes, lang)
  if (!minutes) return plural(st.hours, hours, lang)
  return fill(st.hm, { h: plural(st.hours, hours, lang), m: plural(st.minutes, minutes, lang) })
}

/** A text whose numbers never part from the word after them at a line's end: «٧ ساعات» / «و٤٧ دقيقة». */
export const unparted = (s: string) => s.replace(/(\p{Nd}) (?=\p{L})/gu, '$1\u00a0')

/** A distance: metres under 1 km (rounded to 10), else km with one decimal. */
export const distanceText = (m: number, lang: Lang) =>
  m < 1000
    ? new Intl.NumberFormat(loc(lang), { style: 'unit', unit: 'meter', unitDisplay: 'short' }).format(Math.round(m / 10) * 10)
    : new Intl.NumberFormat(loc(lang), { style: 'unit', unit: 'kilometer', unitDisplay: 'short', maximumFractionDigits: 1 }).format(m / 1000)

const gregTag = (lang: Lang) => numberLocale(lang, { ca: 'gregory' })

/** The Gregorian date written in the interface language («١٣ أكتوبر»), in a time zone. */
export const gregorianText = (d: Date, lang: Lang, opts: Intl.DateTimeFormatOptions, timeZone?: string) =>
  new Intl.DateTimeFormat(gregTag(lang), { ...opts, ...(timeZone ? { timeZone } : {}) }).format(d)

/** The Hijri date (Umm al-Qura, named explicitly, with the months announced: daily/hijri.ts) written in the interface
 *  language, or null without the calendar. `offset`: the days added to `d` before its date is read; the weekday stays d's. */
export function hijriWritten(d: Date, lang: Lang, opts: Intl.DateTimeFormatOptions, timeZone?: string, offset = 0): string | null {
  try {
    const f = new Intl.DateTimeFormat(numberLocale(lang, { ca: 'islamic-umalqura', region: lang === 'ar' ? 'SA' : undefined }), {
      ...opts,
      ...(timeZone ? { timeZone } : {}),
    })
    return f.resolvedOptions().calendar === 'islamic-umalqura' ? hijriFormat(f, d, opts.month, offset) : null
  } catch {
    return null
  }
}
