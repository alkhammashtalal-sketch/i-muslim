// CLDR's dates for the languages Android 10's web view has no data for (add-on 0072-add152 §5): WebView 74 writes an
// Urdu or Malay date with the root locale («2026 M11 6», «Fri», «18:40», «1448 جمادی الاول 26») where the iPhone and
// the browsers write CLDR's («۶ نومبر، ۲۰۲۶», «جمعہ», «۶:۴۰ PM», «۲۶ جمادی الاول، ۱۴۴۸ ہجری»). For each of the app's
// languages but Arabic and English: the month names of both calendars (Gregorian and Umm al-Qura), the weekday names,
// AM and PM, and the order of each date the app writes (its option sets, below), from Node's full ICU (its CLDR version
// is written into the file). web/src/native/android/dates.ts writes a date from them only for a language the web view
// lacks (checked once, at start); the numbers come from the web view itself, in the language's digits.
//   cd web && node scripts/android-date-names.mjs
// The same for the Umm al-Qura dates of the languages the FormatJS polyfill writes where the engine lacks them (add-on
// 0072-add159; FormatJS has the Gregorian calendar only), into their own file, a chunk of the polyfill:
//   cd web && node scripts/android-date-names.mjs --langs ha,so,bs --cals islamic-umalqura --out src/i18n/intl-hijri-cldr.ts
import fs from 'node:fs'
import path from 'node:path'

const WEB = path.resolve(import.meta.dirname, '..')
const arg = (k) => {
  const i = process.argv.indexOf(`--${k}`)
  return i > 1 ? process.argv[i + 1] : undefined
}
const OUT = arg('out')
// And three later languages Android 10's web view has no dates for either, which no nearby locale or polyfill writes
// (add-on 0072-add158 §3, build-12: its root locale's «M11» for November in Tamil, Malayalam and Uzbek), keyed as
// dates.ts reads a locale (its first subtag), from CLDR for the app's tag (TAGS: the app's Uzbek is Cyrillic).
const LANGS = arg('langs')?.split(',') ?? ['ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'ta', 'ml', 'uz']
const NU = { ur: 'arabext', bn: 'beng' }
const TAGS = { uz: 'uz-Cyrl' }
const CALS = arg('cals')?.split(',') ?? ['gregory', 'islamic-umalqura']
// Every option set the app formats a date or a time with (gregorianText, hijriWritten, hijriText, hijriDisc, timeOf,
// the day card and its corners, the calendar, the hifz plan, the review date, the verify page).
export const SKELETONS = [
  { weekday: 'long' },
  { weekday: 'short' },
  { weekday: 'narrow' },
  { day: 'numeric', month: 'long', year: 'numeric' },
  { day: 'numeric', month: 'short', year: 'numeric' },
  { day: 'numeric', month: 'long' },
  { day: 'numeric', month: 'short' },
  { month: 'long', year: 'numeric' },
  { weekday: 'long', day: 'numeric', month: 'long' },
  { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  { hour: 'numeric', minute: '2-digit' },
  { dateStyle: 'long' },
  // a time with CLDR's own day periods where its AM and PM are Latin letters (digits.ts timeOptions, add-on 0072-add160 §أ10)
  { hour: 'numeric', minute: '2-digit', dayPeriod: 'short' },
]
const KEYS = ['weekday', 'era', 'year', 'month', 'day', 'hour', 'minute', 'second', 'dateStyle', 'timeStyle', 'dayPeriod']
const skeleton = (o) => KEYS.filter((k) => o[k] !== undefined).map((k) => `${k}:${o[k]}`).join(',')
const tag = (l, ca) => `${TAGS[l] ?? l}-u-ca-${ca}${NU[l] ? `-nu-${NU[l]}` : ''}`
// A Friday, 6 November 2026 (26 Jumada I 1448), 05:04 UTC: a one-digit day and hour show whether each number is padded.
const at = new Date(Date.UTC(2026, 10, 6, 5, 4))
const fmt = (l, ca, o) => new Intl.DateTimeFormat(tag(l, ca), { ...o, timeZone: 'UTC' })

// A day in each month of each calendar.
const monthNum = (ca) => new Intl.DateTimeFormat(`en-u-ca-${ca}-nu-latn`, { month: 'numeric', timeZone: 'UTC' })
const monthDays = (ca) => {
  const days = new Map()
  for (let t = Date.UTC(2026, 0, 1, 12); days.size < 12; t += 86_400_000) {
    const m = Number(monthNum(ca).format(t))
    if (!days.has(m)) days.set(m, new Date(t))
  }
  return days
}
const part = (f, d, type) => f.formatToParts(d).find((p) => p.type === type)?.value ?? ''

const out = {}
for (const l of LANGS) {
  const months = {}
  for (const ca of CALS) {
    const days = monthDays(ca)
    months[ca] = Object.fromEntries(['long', 'short'].map((s) => [s, Array.from({ length: 12 }, (_, i) => part(fmt(l, ca, { day: 'numeric', month: s, year: 'numeric' }), days.get(i + 1), 'month'))]))
  }
  // Sunday first (1 November 2026 is a Sunday), in each calendar: CLDR names the days apart for Umm al-Qura in some
  // languages (Indonesian «Ahad» where the Gregorian has «Minggu»).
  const weekday = Object.fromEntries(CALS.map((ca) => [ca, Object.fromEntries(['long', 'short', 'narrow'].map((s) => [s, Array.from({ length: 7 }, (_, i) => fmt(l, ca, { weekday: s }).format(new Date(Date.UTC(2026, 10, 1 + i, 12))))]))]))
  // Inside a date CLDR may write a weekday otherwise than alone (Malayalam's Tuesday: «ചൊവ്വാഴ്‌ച» alone, «ചൊവ്വാഴ്ച» in
  // «ജൂൺ 22, ചൊവ്വാഴ്ച»): those names too, only where they differ (dates.ts reads them for a weekday within a date).
  const weekdayInDate = Object.fromEntries(CALS.map((ca) => [ca, Object.fromEntries(['long', 'short', 'narrow'].map((s) => [s, Array.from({ length: 7 }, (_, i) => part(fmt(l, ca, { weekday: s, day: 'numeric', month: 'long' }), new Date(Date.UTC(2026, 10, 1 + i, 12)), 'weekday'))]))]))
  const period = [part(fmt(l, 'gregory', { hour: 'numeric', minute: '2-digit' }), new Date(Date.UTC(2026, 10, 6, 6)), 'dayPeriod'), part(fmt(l, 'gregory', { hour: 'numeric', minute: '2-digit' }), new Date(Date.UTC(2026, 10, 6, 18)), 'dayPeriod')]
  // CLDR's own day periods (dayPeriod 'short'), by the hour: at half past each hour, and on the hour where it differs
  // (Tamil's and Malayalam's noon), for the languages whose times write them.
  const flexPart = (h, m) => part(fmt(l, 'gregory', { hour: 'numeric', minute: '2-digit', dayPeriod: 'short' }), new Date(Date.UTC(2026, 10, 6, h, m)), 'dayPeriod')
  const flex = Array.from({ length: 24 }, (_, h) => flexPart(h, 30))
  const flexAt = Object.fromEntries(flex.map((v, h) => [h, flexPart(h, 0)]).filter(([h, v]) => v !== flex[h]))
  const era = Object.fromEntries(CALS.map((ca) => [ca, part(fmt(l, ca, { day: 'numeric', month: 'long', year: 'numeric', era: 'short' }), at, 'era')]))
  const tpl = {}
  for (const ca of CALS)
    for (const o of SKELETONS) {
      const toks = fmt(l, ca, o)
        .formatToParts(at)
        .map((p) => {
          if (p.type === 'literal') return `'${p.value}`
          if (p.type === 'day') return `d${[...p.value].length}`
          if (p.type === 'year') return 'y'
          if (p.type === 'month') {
            if (/^\p{Nd}+$/u.test(p.value)) return 'Mn'
            const t = o.month === 'short' ? 'Ms' : o.month === 'long' || o.dateStyle ? 'Ml' : `M?${o.month}`
            // Where CLDR writes the other width than the one asked (Hausa's Umm al-Qura «Jummaʼa 26 Jum. I» for a long
            // month with its weekday), the width it writes.
            const mi = Number(monthNum(ca).format(at)) - 1
            if (t === 'Ml' && p.value !== months[ca].long[mi] && p.value === months[ca].short[mi]) return 'Ms'
            if (t === 'Ms' && p.value !== months[ca].short[mi] && p.value === months[ca].long[mi]) return 'Ml'
            return t
          }
          if (p.type === 'weekday') return `W${(o.weekday ?? 'long')[0]}`
          if (p.type === 'hour') return `h${[...p.value].length}`
          if (p.type === 'minute') return `m${[...p.value].length}`
          if (p.type === 'dayPeriod') return o.dayPeriod ? 'B' : 'a'
          if (p.type === 'era') return 'G'
          throw new Error(`android-date-names: ${l} ${ca} ${skeleton(o)}: part ${p.type}`)
        })
      // A 24-hour clock has no AM/PM: its hours are written 0–23.
      if (o.hour && !toks.includes('a') && !toks.includes('B')) toks.unshift('H')
      tpl[`${ca}|${skeleton(o)}`] = toks
    }
  const hasFlex = Object.values(tpl).some((t) => t.includes('B'))
  out[l] = { months, weekday, period, era, tpl, ...(hasFlex ? { flex, ...(Object.keys(flexAt).length ? { flexAt } : {}) } : {}), ...(JSON.stringify(weekdayInDate) !== JSON.stringify(weekday) ? { weekdayInDate } : {}) }
}

if (OUT) {
  const file = path.resolve(WEB, OUT)
  fs.writeFileSync(
    file,
    `// Made by web/scripts/android-date-names.mjs --langs ${LANGS.join(',')} --cals ${CALS.join(',')} from CLDR ${process.versions.cldr} (ICU ${process.versions.icu}, Node ${process.versions.node}):
// the ${CALS.join(' and ')} dates of the languages the FormatJS polyfill writes where the engine lacks them (add-on
// 0072-add159), which FormatJS cannot write (it has the Gregorian calendar only): month and weekday names, the era and
// each date the app writes as tokens, in the shape of web/src/native/android/date-names.ts. Read by intl-polyfill-load.ts.
import type { DateData } from '../native/android/date-names'

export const HIJRI_CLDR: Record<string, DateData> = ${JSON.stringify(out, null, 1)}
`,
  )
  console.log(`android-date-names: ${LANGS.length} languages × ${CALS.length} calendars × ${SKELETONS.length} dates, CLDR ${process.versions.cldr} → ${path.relative(WEB, file)}`)
  process.exit(0)
}
const file = path.join(WEB, 'src/native/android/date-names.ts')
fs.writeFileSync(
  file,
  `// Made by web/scripts/android-date-names.mjs from CLDR ${process.versions.cldr} (ICU ${process.versions.icu}, Node ${process.versions.node}): for each language
// but Arabic and English, the month names of the Gregorian and Umm al-Qura calendars, the weekdays of each (Sunday first), AM
// and PM, the eras, and each date the app writes as tokens: d1/d2 day (its least digits), y year, Ml/Ms/Mn month
// long/short/number, Wl/Ws/Wn weekday, h1/h2 hour (H first: a 24-hour clock), m2 minute, a AM/PM, B CLDR's own day
// period (flex by the hour, flexAt on the hour where it differs), G era, and 'text as it is.
export type DateData = {
  months: Record<string, { long: string[]; short: string[] }>
  weekday: Record<string, { long: string[]; short: string[]; narrow: string[] }>
  period: [string, string]
  /** CLDR's own day periods by the hour (0–23, at half past), and on the hour where they differ (token B) */
  flex?: string[]
  flexAt?: Record<string, string>
  era: Record<string, string>
  tpl: Record<string, string[]>
  /** a weekday's names within a date, where CLDR writes them otherwise than alone (Malayalam) */
  weekdayInDate?: Record<string, { long: string[]; short: string[]; narrow: string[] }>
}
export const DATE_DATA: Record<string, DateData> = ${JSON.stringify(out, null, 1)}
`,
)
console.log(`android-date-names: ${LANGS.length} languages × ${CALS.length} calendars × ${SKELETONS.length} dates, CLDR ${process.versions.cldr} → ${path.relative(WEB, file)}`)
