// Dates in the languages Android 10's web view has no data for (add-on 0072-add152 §5): on im29 (WebView 74) Urdu and
// Malay dates came out as the root locale's «2026 M11 6», «Fri», «18:40», «1448 جمادی الاول 26». web/src/native/android/
// dates.ts writes them from CLDR (date-names.ts). Here a web view without those languages is Node's ICU with their tags
// read as the root locale («und»), and the patched Intl must write exactly what Node writes for the real language.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DATE_DATA } from '../../web/src/native/android/date-names'
import { datesOver, missingLanguages, partsMaker, skeleton } from '../../web/src/native/android/dates'
import { numberLocale } from '../../web/src/i18n/digits'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RealDTF = Intl.DateTimeFormat
const LACKS = ['ur', 'ms']
/** A web view like WebView 74: Urdu and Malay known for their numbers but not their dates, which come out as the root
 *  locale's («M11» for a month's name, the numbers in a year-month-day order); everything else Node's. */
const WebView74 = function (locales?: string | string[], options: Intl.DateTimeFormatOptions = {}) {
  const l = typeof locales === 'string' ? locales : locales?.[0]
  const base = l?.split('-')[0]
  if (l && base && LACKS.includes(base)) {
    const ext = l.includes('-u-') ? `-u-${l.split('-u-')[1]}` : ''
    const f = new RealDTF(`en${ext}`, options)
    const ro = f.resolvedOptions()
    const num = new RealDTF(`en${ext}`, { ...options, ...(options.month ? { month: 'numeric' } : {}) })
    const root = (d?: Date | number) => num.formatToParts(d).map((p) => (p.type === 'month' && options.month !== 'numeric' ? `M${p.value}` : p.value)).join('')
    return Object.create(RealDTF.prototype, {
      format: { value: root },
      formatToParts: { value: (d?: Date | number) => [{ type: 'literal', value: root(d) }] },
      resolvedOptions: { value: () => ({ ...ro, locale: l.split('-u-')[0] }) },
    })
  }
  return new RealDTF(locales, options)
} as unknown as typeof Intl.DateTimeFormat
Object.defineProperty(WebView74, 'prototype', { value: RealDTF.prototype })

/** The spaces ICU varies by tag and time zone (U+202F, U+00A0 or a plain space before AM/PM) read as one. */
const sp = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ')
const SKELETONS: Intl.DateTimeFormatOptions[] = [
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
]
// Days and hours that test each part: one and two digits, midnight, noon, the evening, each weekday, both calendars.
const DATES = [Date.UTC(2026, 10, 6, 15, 40), Date.UTC(2026, 0, 1, 0, 0), Date.UTC(2026, 2, 19, 9, 5), Date.UTC(2027, 5, 21, 21, 59), Date.UTC(2026, 6, 12, 12, 0), Date.UTC(2026, 11, 31, 23, 30), Date.UTC(2026, 3, 14, 3, 1)]

describe('the dates the web view lacks', () => {
  it('the web view without Urdu and Malay is found out; Node itself lacks none', () => {
    expect(missingLanguages(WebView74).sort()).toEqual(['ms', 'ur'])
    expect(missingLanguages(RealDTF)).toEqual([])
    expect(new WebView74('ur-u-ca-gregory', { month: 'long', timeZone: 'UTC' }).format(DATES[0])).toBe('M11')
  })

  it('every date the app writes, in every language of the table, both calendars: what the full ICU writes', () => {
    for (const lang of Object.keys(DATE_DATA))
      for (const ca of ['gregory', 'islamic-umalqura'])
        for (const o of SKELETONS)
          for (const tz of ['Asia/Riyadh', 'Asia/Karachi', 'UTC']) {
            const loc = numberLocale(lang, { ca })
            const want = new RealDTF(loc, { ...o, timeZone: tz })
            const nu = want.resolvedOptions().numberingSystem
            const make = partsMaker(RealDTF, lang, ca, nu, { ...o, timeZone: tz })!
            expect(make, `${lang} ${ca} ${skeleton(o)}`).not.toBeNull()
            for (const d of DATES) {
              expect(sp(make(d).map((p) => p.value).join('')), `${lang} ${ca} ${skeleton(o)} ${tz} ${new Date(d).toISOString()}`).toBe(sp(want.format(d)))
              expect(make(d).map((p) => p.type), `${lang} ${ca} ${skeleton(o)}`).toEqual(want.formatToParts(d).map((p) => p.type))
            }
          }
  })

  it('over a web view without them: Urdu and Malay as the iPhone writes them; the others the engine’s own', () => {
    const DTF = datesOver(WebView74, new Set(missingLanguages(WebView74)))
    const at = DATES[0]
    expect(new DTF('ur-u-ca-gregory-nu-arabext', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(at)).toBe('۶ نومبر، ۲۰۲۶')
    expect(new DTF('ur-u-nu-arabext', { weekday: 'long', timeZone: 'Asia/Riyadh' }).format(at)).toBe('جمعہ')
    expect(new DTF('ur-u-nu-arabext', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(at)).toBe('۶:۴۰ PM')
    expect(new DTF('ur-u-ca-islamic-umalqura-nu-arabext', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(at)).toBe('۲۶ جمادی الاول، ۱۴۴۸ ہجری')
    expect(new DTF('ms-u-ca-gregory', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(at)).toBe('Jumaat, 6 November 2026')
    expect(new DTF('ms', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(at)).toMatch(/^6:40\sPTG$/u)
    // the parts too (the day card's Hijri disc reads them), and the calendar the engine resolved
    const disc = new DTF('ur-u-ca-islamic-umalqura-nu-arabext', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' })
    expect(disc.formatToParts(at).find((p) => p.type === 'month')?.value).toBe('جمادی الاول')
    expect(disc.resolvedOptions().calendar).toBe('islamic-umalqura')
    // a language the web view has, and an option set the table does not hold: the engine's
    expect(new DTF('fr', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(at)).toBe(new RealDTF('fr', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(at))
    expect(new DTF('ur', { second: '2-digit', timeZone: 'UTC' }).format(at)).toBe(new WebView74('ur', { second: '2-digit', timeZone: 'UTC' }).format(at))
  })

  it('installed in the Android app after the Hijri names, and the table is the generator’s', () => {
    const boot = fs.readFileSync(path.join(ROOT, 'web/src/native/boot.ts'), 'utf8')
    expect(boot).toMatch(/if \(isAndroid\(\)\) \{\s*installAndroidHijri\(\)\s*installAndroidDates\(\)\s*\}/)
    const gen = fs.readFileSync(path.join(ROOT, 'web/scripts/android-date-names.mjs'), 'utf8')
    for (const o of SKELETONS) expect(gen, skeleton(o)).toContain(JSON.stringify(o).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'").replace(/,/g, ', ').replace(/^\{/, '{ ').replace(/\}$/, ' }'))
    expect(Object.keys(DATE_DATA).sort()).toEqual(['bn', 'es', 'fr', 'hi', 'id', 'ml', 'ms', 'ta', 'tr', 'ur', 'uz'])
  })
})
