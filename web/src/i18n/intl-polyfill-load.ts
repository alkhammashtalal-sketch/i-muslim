// The FormatJS polyfill for a language the engine lacks (add-on 0072-add159; loaded by intl-polyfill.ts, never by the
// main chunk). FormatJS's own constructors, with CLDR's data for that one language, write its Gregorian dates, its
// numbers and its plural forms; the global Intl constructors hand them only the languages this engine lacks, and every
// other language to the engine as before (the global is wrapped, never replaced wholesale: FormatJS has no Umm al-Qura
// calendar, and its data here is four languages).
//   Time zones: FormatJS carries none without its 800 KB of zone data, so the engine reads the wall time in the zone
//   asked (or the device's), and FormatJS writes that wall time as UTC.
//   Umm al-Qura: the engine's own day, month and year, with CLDR's names and order for the language
//   (intl-hijri-cldr.ts, made from CLDR by web/scripts/android-date-names.mjs). Pashto is not there: CLDR 48 writes its
//   Hijri date with Latin letters inside the Pashto («AH ۱۴۴۸ جمادي اول ۲۶», «ربيع II»), against CLAUDE.md §8, so it
//   keeps the nearby locale of digits.ts (Afghanistan's Dari), as before.
//   Other calendars (Pashto's CLDR default is the Solar Hijri): the nearby locale of digits.ts, as before.
//   Latin letters in Pashto: the same rule for its Gregorian dates. CLDR 48's narrow Pashto weekdays are «S M T W T F S»
//   (the calendar's header at large text); a Pashto date FormatJS would write with a Latin letter is the nearby
//   locale's («ی د س چ پ ج ش»), as before. Its other dates have none (the months, the weekdays, the era «م.»).
import { DateTimeFormat as FjDateTimeFormat } from '@formatjs/intl-datetimeformat'
import { NumberFormat as FjNumberFormat } from '@formatjs/intl-numberformat'
import { PluralRules as FjPluralRules } from '@formatjs/intl-pluralrules'
import { partsMaker } from '../native/android/dates'
import { nearestLocale } from './digits'
import { HIJRI_CLDR } from './intl-hijri-cldr'
import type { IntlNeeds } from './intl-polyfill'

// CLDR's data for each language, from FormatJS: dates, numbers, plural rules (each file its own chunk). Each file hands
// its data to the global constructor's __addLocaleData, which the wrappers below pass to FormatJS's.
const DATA: Record<string, () => Promise<unknown>> = {
  ps: () => Promise.all([import('@formatjs/intl-datetimeformat/locale-data/ps.js'), import('@formatjs/intl-numberformat/locale-data/ps.js'), import('@formatjs/intl-pluralrules/locale-data/ps.js')]),
  ha: () => Promise.all([import('@formatjs/intl-datetimeformat/locale-data/ha.js'), import('@formatjs/intl-numberformat/locale-data/ha.js'), import('@formatjs/intl-pluralrules/locale-data/ha.js')]),
  so: () => Promise.all([import('@formatjs/intl-datetimeformat/locale-data/so.js'), import('@formatjs/intl-numberformat/locale-data/so.js'), import('@formatjs/intl-pluralrules/locale-data/so.js')]),
  bs: () => Promise.all([import('@formatjs/intl-datetimeformat/locale-data/bs.js'), import('@formatjs/intl-numberformat/locale-data/bs.js'), import('@formatjs/intl-pluralrules/locale-data/bs.js')]),
}
// A language whose CLDR default calendar is not the Gregorian (CLDR's calendarPreferenceData for its main region:
// Afghanistan, persian first), written by the nearby locale when a date names no calendar.
const DEFAULT_CALENDAR: Record<string, string> = { ps: 'persian' }
const DATE_KEYS = ['weekday', 'era', 'year', 'month', 'day', 'dateStyle'] as const
// The languages in Arabic script, whose dates take no Latin letter (CLAUDE.md §8).
const ARABIC_SCRIPT = new Set(['ps'])
const LATIN = /[A-Za-z]/

const routed = { dates: new Set<string>(), numbers: new Set<string>(), plurals: new Set<string>() }

type Opts = Intl.DateTimeFormatOptions & { calendar?: string; numberingSystem?: string }
type Part = { type: string; value: string }
const firstTag = (locales?: string | readonly string[]) => (typeof locales === 'string' ? locales : locales?.[0]) ?? ''
const baseOf = (tag: string) => tag.split(/[-_]/)[0].toLowerCase()
/** The nearby locale with the tag's own extension (its calendar and digits): 'en-u-ca-islamic-umalqura'. */
const fallbackTag = (tag: string, lang: string) => `${nearestLocale(lang)}${/-u-.*/.exec(tag)?.[0] ?? ''}`
// Own properties: the prototype's format is a getter, which an assignment cannot override.
const own = (value: unknown) => ({ value, enumerable: false, configurable: true, writable: true })

/** FormatJS's Gregorian date, in the time zone asked, as the engine reads its wall time there. */
function gregorian(Real: typeof Intl.DateTimeFormat, tag: string, lang: string, options: Opts, timeZone: string): Intl.DateTimeFormat {
  const f = new FjDateTimeFormat(tag, { ...options, timeZone: 'UTC' })
  let near: Intl.DateTimeFormat | undefined
  const nearby = () => (near ??= new Real(fallbackTag(tag, lang), options))
  const latin = ARABIC_SCRIPT.has(lang) ? (parts: Part[]) => parts.some((p) => p.type !== 'literal' && LATIN.test(p.value)) : () => false
  const wall = new Real('en-US-u-ca-gregory-nu-latn', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
  const shift = (at?: Date | number): number => {
    const t = at === undefined ? Date.now() : +at
    if (timeZone === 'UTC') return t
    const p = wall.formatToParts(t)
    const v = (k: string) => Number(p.find((x) => x.type === k)?.value)
    const d = new Date(0)
    d.setUTCFullYear(v('year'), v('month') - 1, v('day'))
    d.setUTCHours(v('hour') % 24, v('minute'), v('second'), ((t % 1000) + 1000) % 1000)
    return d.getTime()
  }
  const formatToParts = (at?: Date | number): Part[] => {
    const parts = f.formatToParts(shift(at)) as Part[]
    return latin(parts) ? nearby().formatToParts(at) : parts
  }
  return Object.create(Real.prototype, {
    format: own((at?: Date | number) => formatToParts(at).map((p) => p.value).join('')),
    formatToParts: own(formatToParts),
    resolvedOptions: own(() => ({ ...f.resolvedOptions(), timeZone })),
  }) as Intl.DateTimeFormat
}

/** The Umm al-Qura date from the engine's numbers and CLDR's names and order, or null where the table has no such date. */
function hijri(Real: typeof Intl.DateTimeFormat, tag: string, lang: string, loc: Intl.Locale, options: Opts): Intl.DateTimeFormat | null {
  const ro = new Real(fallbackTag(tag, lang), options).resolvedOptions()
  if (ro.calendar !== 'islamic-umalqura') return null
  const nu = options.numberingSystem ?? loc.numberingSystem ?? new FjNumberFormat(lang).resolvedOptions().numberingSystem
  const parts = partsMaker(Real, lang, 'islamic-umalqura', nu, { ...options, timeZone: ro.timeZone }, HIJRI_CLDR[lang])
  if (!parts) return null
  const resolved = { ...ro, locale: `${loc.baseName}-u-ca-islamic-umalqura`, numberingSystem: nu }
  return Object.create(Real.prototype, {
    format: own((at?: Date | number) => parts(at).map((p: Part) => p.value).join('')),
    formatToParts: own(parts),
    resolvedOptions: own(() => resolved),
  }) as Intl.DateTimeFormat
}

/** A date in a language the polyfill writes, or null where the nearby locale writes it. */
function routedDate(Real: typeof Intl.DateTimeFormat, tag: string, lang: string, options: Opts): Intl.DateTimeFormat | null {
  let loc: Intl.Locale
  try {
    loc = new Intl.Locale(tag)
  } catch {
    return null
  }
  // The time zone's name needs FormatJS's zone data, which is not loaded.
  if (options.timeZoneName) return null
  const timeZone = new Real('en-US', options.timeZone === undefined ? {} : { timeZone: options.timeZone }).resolvedOptions().timeZone
  const calendar = options.calendar ?? loc.calendar ?? DEFAULT_CALENDAR[lang] ?? 'gregory'
  const hasDate = DATE_KEYS.some((k) => options[k] !== undefined)
  if (!hasDate || calendar === 'gregory') return gregorian(Real, tag, lang, options, timeZone)
  if (calendar === 'islamic-umalqura' && HIJRI_CLDR[lang]) return hijri(Real, tag, lang, loc, options)
  return null
}

type Fj = { __addLocaleData(...data: unknown[]): void }
function finish(P: object, Real: { supportedLocalesOf(l: string | string[]): string[]; prototype: object }, fj: Fj) {
  Object.defineProperty(P, 'prototype', { value: Real.prototype })
  Object.defineProperty(P, 'supportedLocalesOf', own(Real.supportedLocalesOf.bind(Real)))
  // Where FormatJS's locale-data files hand their data (they call the global constructor's).
  Object.defineProperty(P, '__addLocaleData', own((...data: unknown[]) => fj.__addLocaleData(...data)))
}

let patched = false
function patch() {
  if (patched) return
  patched = true
  const RealDTF = Intl.DateTimeFormat
  const RealNF = Intl.NumberFormat
  const RealPR = Intl.PluralRules
  const DTF = function (locales?: string | string[], options: Opts = {}) {
    const tag = firstTag(locales)
    const lang = baseOf(tag)
    if (!routed.dates.has(lang)) return new RealDTF(locales, options)
    return routedDate(RealDTF, tag, lang, options) ?? new RealDTF(fallbackTag(tag, lang), options)
  }
  const NF = function (locales?: string | string[], options?: Intl.NumberFormatOptions) {
    return routed.numbers.has(baseOf(firstTag(locales))) ? new FjNumberFormat(locales, options as ConstructorParameters<typeof FjNumberFormat>[1]) : new RealNF(locales, options)
  }
  const PR = function (locales?: string | string[], options?: Intl.PluralRulesOptions) {
    return routed.plurals.has(baseOf(firstTag(locales))) ? new FjPluralRules(locales, options) : new RealPR(locales, options)
  }
  finish(DTF, RealDTF, FjDateTimeFormat as unknown as Fj)
  finish(NF, RealNF, FjNumberFormat as unknown as Fj)
  finish(PR, RealPR, FjPluralRules as unknown as Fj)
  Intl.DateTimeFormat = DTF as unknown as typeof Intl.DateTimeFormat
  Intl.NumberFormat = NF as unknown as typeof Intl.NumberFormat
  ;(Intl as { PluralRules: unknown }).PluralRules = PR
}

/** Makes Intl write the language with FormatJS where `needs` says the engine lacks it. */
export async function installIntl(lang: string, needs: IntlNeeds): Promise<void> {
  const load = DATA[lang]
  if (!load) return
  // What FormatJS's constructors call, where an engine lacks it (Android 10's web view has both).
  if (typeof Intl.getCanonicalLocales !== 'function') await import('@formatjs/intl-getcanonicallocales/polyfill.js')
  if (typeof Intl.Locale !== 'function') await import('@formatjs/intl-locale/polyfill.js')
  patch()
  await load()
  if (needs.dates) routed.dates.add(lang)
  if (needs.numbers) routed.numbers.add(lang)
  if (needs.plurals) routed.plurals.add(lang)
}
