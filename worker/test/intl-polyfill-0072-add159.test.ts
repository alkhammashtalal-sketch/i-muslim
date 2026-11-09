// The FormatJS polyfill for Pashto, Hausa, Somali and Bosnian (add-on 0072-add159), forced here as on an engine that
// lacks the four (Chrome, Android's web view): each language's Gregorian dates, weekday and month names come from the
// CLDR data shipped with FormatJS (its locale-data files, read here apart), its Umm al-Qura line from CLDR as Node's
// ICU writes it (what Safari writes; intl-hijri-cldr.ts), its digits by CLDR's default numbering system (add152 §1),
// and the languages the engine has (ar, en, ur…) are written by the engine exactly as before.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { DIGITS, markPolyfilled, numberingSystem } from '../../web/src/i18n/digits'
import { HIJRI_CLDR } from '../../web/src/i18n/intl-hijri-cldr'
import { gregorianText, hijriWritten, num, plural, timeOf } from '../../web/src/v2/daily/format'
import { hijriText } from '../../web/src/daily/hijri'
import { hijriDisc } from '../../web/src/v2/home/hijri-disc'
import { numberLocale } from '../../web/src/i18n/digits'

const WEB = path.resolve(import.meta.dirname, '../../web')
const LANGS = ['ps', 'ha', 'so', 'bs'] as const
type L = (typeof LANGS)[number]
// The engine's own constructors, before the polyfill wraps them: Node's full ICU (CLDR 48), which has the four.
const RealDTF = Intl.DateTimeFormat
const RealNF = Intl.NumberFormat

/** A FormatJS locale-data file's data, read apart from the app (the file hands it to Intl.<ctor>.__addLocaleData). */
function shipped(pkg: string, ctor: string, lang: string) {
  let data: Record<string, unknown> | undefined
  const fake = { [ctor]: { __addLocaleData: (d: { data: Record<string, unknown> }) => (data = d.data) } }
  new Function('Intl', 'globalThis', fs.readFileSync(path.join(WEB, `node_modules/@formatjs/${pkg}/locale-data/${lang}.js`), 'utf8'))(fake, { Intl: fake })
  if (!data) throw new Error(`no data in ${pkg}/${lang}`)
  return data as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
}
const DTF_DATA = Object.fromEntries(LANGS.map((l) => [l, shipped('intl-datetimeformat', 'DateTimeFormat', l)]))
const NF_DATA = Object.fromEntries(LANGS.map((l) => [l, shipped('intl-numberformat', 'NumberFormat', l)]))

// Friday 6 November 2026 22:30 UTC: Saturday the 7th in Riyadh; 26 Jumada I 1448.
const AT = new Date(Date.UTC(2026, 10, 6, 22, 30))
const sp = (s: string) => s.replace(/[  ]/g, ' ')
const digitsOf = (s: string) => [...s].filter((c) => /\p{Nd}/u.test(c))
// The engine's text for the four and for the others, read before the polyfill.
const before: Record<string, string> = {}
const OTHERS = ['ar', 'en', 'ur', 'fr', 'bn', 'fa', 'ckb', 'yo'] as const

beforeAll(async () => {
  for (const l of OTHERS) {
    before[`${l} greg`] = gregorianText(AT, l as never, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, 'Asia/Riyadh')
    before[`${l} hijri`] = hijriText(AT, l, 0, 'Asia/Riyadh') ?? ''
    before[`${l} time`] = timeOf(AT, l as never, 'Asia/Riyadh')
    before[`${l} num`] = num(1234.5, l as never, 1)
  }
  const { installIntl } = await import('../../web/src/i18n/intl-polyfill-load')
  for (const l of LANGS) {
    await installIntl(l, { dates: true, numbers: true, plurals: true })
    markPolyfilled(l)
  }
})

describe('the polyfill installed for ps, ha, so, bs', () => {
  it('the global constructors are wrapped, the engine kept underneath', () => {
    expect(Intl.DateTimeFormat).not.toBe(RealDTF)
    expect(Intl.NumberFormat).not.toBe(RealNF)
    expect(new Intl.DateTimeFormat('en')).toBeInstanceOf(RealDTF)
  })

  it.each(LANGS)('%s: the tag is the language itself, with its CLDR digits', (l) => {
    expect(numberLocale(l, { ca: 'gregory' }).split('-u-')[0]).toBe(l)
    // CLDR's default numbering system, as FormatJS ships it (the first of the data's list): Pashto arabext, the rest latn.
    expect(numberingSystem(l)).toBe(NF_DATA[l].numbers.nu[0])
    expect(NF_DATA[l].numbers.nu[0]).toBe(l === 'ps' ? 'arabext' : 'latn')
  })

  it.each(LANGS)('%s: the twelve Gregorian months, by their names in the shipped data', (l) => {
    const names = DTF_DATA[l].month.long as string[]
    for (let m = 0; m < 12; m++) {
      const text = gregorianText(new Date(Date.UTC(2026, m, 15, 12)), l, { day: 'numeric', month: 'long' }, 'UTC')
      expect(text).toContain(names[m])
      expect(text).not.toMatch(/M\d/)
    }
  })

  it.each(LANGS)('%s: the seven weekdays, by their names in the shipped data (Sunday first)', (l) => {
    const d = DTF_DATA[l]
    const long = ((d.weekdayStandalone ?? d.weekday).long as string[])
    const short = ((d.weekdayStandalone ?? d.weekday).short as string[])
    for (let i = 0; i < 7; i++) {
      const at = new Date(Date.UTC(2026, 10, 1 + i, 12))
      expect(gregorianText(at, l, { weekday: 'long' }, 'UTC')).toBe(long[i])
      expect(gregorianText(at, l, { weekday: 'short' }, 'UTC')).toBe(short[i])
    }
  })

  it.each(LANGS)('%s: every Gregorian date the app writes is CLDR\'s, as the engine with the language writes it', (l) => {
    const tag = numberLocale(l, { ca: 'gregory' })
    for (const o of [
      { day: 'numeric', month: 'long', year: 'numeric' },
      { day: 'numeric', month: 'short', year: 'numeric' },
      { day: 'numeric', month: 'long' },
      { day: 'numeric', month: 'short' },
      { month: 'long', year: 'numeric' },
      { weekday: 'long', day: 'numeric', month: 'long' },
      { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
      { weekday: 'long' },
      { dateStyle: 'long' },
    ] as Intl.DateTimeFormatOptions[]) {
      const ours = gregorianText(AT, l, o, 'UTC')
      expect(sp(ours), `${l} ${JSON.stringify(o)}`).toBe(sp(new RealDTF(tag, { ...o, timeZone: 'UTC' }).format(AT)))
      for (const c of digitsOf(ours)) expect(DIGITS[NF_DATA[l].numbers.nu[0]]).toContain(c)
    }
  })

  it('the day card\'s date and the calendar\'s range, word for word', () => {
    const o = { day: 'numeric', month: 'long', year: 'numeric' } as const
    expect(gregorianText(AT, 'ps', o, 'UTC')).toBe('۲۰۲۶ نومبر ۶')
    expect(gregorianText(AT, 'ha', o, 'UTC')).toBe('6 Nuwamba, 2026')
    expect(gregorianText(AT, 'so', o, 'UTC')).toBe('Noofeembar 6, 2026')
    expect(gregorianText(AT, 'bs', o, 'UTC')).toBe('6. novembar 2026.')
    expect(gregorianText(AT, 'bs', { weekday: 'long' }, 'UTC')).toBe('petak')
  })

  it('the time zone asked: the engine\'s wall time there, written by FormatJS', () => {
    expect(gregorianText(AT, 'bs', { day: 'numeric', month: 'long' }, 'Asia/Riyadh')).toBe('7. novembar')
    expect(gregorianText(AT, 'ps', { weekday: 'long' }, 'Asia/Riyadh')).toBe(DTF_DATA.ps.weekday.long[6])
    // The clock: CLDR's own pattern (HH:mm for Hausa and Bosnian, as ECMA-402 takes the pattern's width).
    expect(timeOf(AT, 'bs', 'Asia/Riyadh')).toBe('01:30')
    expect(timeOf(AT, 'ha', 'Asia/Riyadh')).toBe('01:30')
    expect(sp(timeOf(AT, 'so', 'Asia/Riyadh'))).toBe('1:30 GH')
    expect(timeOf(AT, 'ps', 'Asia/Riyadh')).toBe('۱:۳۰')
    expect(timeOf(new Date(Date.UTC(2026, 10, 6, 9, 5)), 'bs', 'America/New_York')).toBe('04:05')
  })

  it.each(['ha', 'so', 'bs'] as const)('%s: the Umm al-Qura line, CLDR\'s names and order (as Safari writes it)', (l) => {
    const tag = `${l}-u-ca-islamic-umalqura`
    const o = { day: 'numeric', month: 'long', year: 'numeric' } as const
    expect(hijriText(AT, l, 0, 'Asia/Riyadh')).toBe(new RealDTF(tag, { ...o, timeZone: 'Asia/Riyadh' }).format(AT))
    expect(hijriWritten(AT, l, { month: 'long', year: 'numeric' }, 'UTC')).toBe(new RealDTF(tag, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(AT))
    expect(hijriWritten(AT, l, { weekday: 'long', day: 'numeric', month: 'long' }, 'UTC')).toBe(new RealDTF(tag, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(AT))
    // The twelve months, each a day of it in 1448.
    const monthOf = new RealDTF('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', timeZone: 'UTC' })
    const seen = new Set<number>()
    for (let t = Date.UTC(2026, 5, 20, 12); seen.size < 12; t += 86_400_000) {
      const m = Number(monthOf.format(t))
      if (seen.has(m)) continue
      seen.add(m)
      const disc = hijriDisc(l, new Date(t), 'UTC')!
      expect(disc.month).toBe(HIJRI_CLDR[l].months['islamic-umalqura'].long[m - 1])
      expect(disc.month).toBe(new RealDTF(tag, { ...o, timeZone: 'UTC' }).formatToParts(t).find((x) => x.type === 'month')?.value)
    }
  })

  it.each(['ha', 'so', 'bs'] as const)('%s: every Umm al-Qura date the app writes, on days across the year, as the engine with the language writes it', (l) => {
    const tag = `${l}-u-ca-islamic-umalqura`
    const days = [Date.UTC(2026, 10, 6, 15, 40), Date.UTC(2026, 0, 1, 0, 0), Date.UTC(2026, 2, 19, 9, 5), Date.UTC(2027, 5, 21, 21, 59), Date.UTC(2026, 6, 12, 12, 0), Date.UTC(2026, 11, 31, 23, 30), Date.UTC(2026, 3, 14, 3, 1)]
    for (const o of [
      { weekday: 'long' },
      { day: 'numeric', month: 'long', year: 'numeric' },
      { day: 'numeric', month: 'short', year: 'numeric' },
      { day: 'numeric', month: 'long' },
      { day: 'numeric', month: 'short' },
      { month: 'long', year: 'numeric' },
      { weekday: 'long', day: 'numeric', month: 'long' },
      { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
    ] as Intl.DateTimeFormatOptions[])
      for (const t of days) expect(sp(hijriWritten(new Date(t), l, o, 'UTC') ?? ''), `${l} ${JSON.stringify(o)} ${new Date(t).toISOString()}`).toBe(sp(new RealDTF(tag, { ...o, timeZone: 'UTC' }).format(t)))
  })

  it('the Umm al-Qura names, word for word', () => {
    expect(hijriText(AT, 'so', 0, 'UTC')).toBe('Jumada al-awwal 26, 1448 AH')
    expect(hijriText(AT, 'bs', 0, 'UTC')).toBe('26. džumade i 1448. AH')
    expect(hijriText(AT, 'ha', 0, 'UTC')).toBe('1448 AH 26 Jumada I')
  })

  it('Pashto: no Latin letter in its dates; where CLDR writes one, the nearby locale as before', () => {
    // CLDR 48's Pashto Hijri date reads «AH ۱۴۴۸ جمادي اول ۲۶»: it keeps Dari's (fa-AF), as before the polyfill.
    expect(new RealDTF('ps-u-ca-islamic-umalqura-nu-arabext', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(AT)).toMatch(/[A-Za-z]/)
    expect(HIJRI_CLDR.ps).toBeUndefined()
    expect(hijriText(AT, 'ps', 0, 'UTC')).toBe('۲۶ جمادی‌الاول ۱۴۴۸ ه‍.ق.')
    // CLDR's narrow Pashto weekdays are «S M T W T F S»: the calendar's header keeps Dari's.
    const narrow = Array.from({ length: 7 }, (_, i) => gregorianText(new Date(2026, 9, 11 + i, 12), 'ps', { weekday: 'narrow' }))
    expect(narrow.join(' ')).toBe('ی د س چ پ ج ش')
    for (let m = 0; m < 12; m++) expect(gregorianText(new Date(Date.UTC(2026, m, 15, 12)), 'ps', { day: 'numeric', month: 'long', year: 'numeric' }, 'UTC')).not.toMatch(/[A-Za-z]/)
  })

  it('numbers and plural forms by CLDR', () => {
    expect(num(1234.5, 'bs', 1)).toBe('1234,5')
    expect(num(1234.5, 'ps', 1)).toBe('۱۲۳۴٫۵')
    expect(num(1234.5, 'ha', 1)).toBe('1234.5')
    expect(plural({ one: 'jedan', few: 'nekoliko', other: 'više' } as never, 3, 'bs')).toBe('nekoliko')
    expect(plural({ one: 'one', other: 'other' } as never, 1, 'ha')).toBe('one')
  })

  it.each(OTHERS)('%s: written by the engine exactly as before', (l) => {
    expect(gregorianText(AT, l as never, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, 'Asia/Riyadh')).toBe(before[`${l} greg`])
    expect(hijriText(AT, l, 0, 'Asia/Riyadh') ?? '').toBe(before[`${l} hijri`])
    expect(timeOf(AT, l as never, 'Asia/Riyadh')).toBe(before[`${l} time`])
    expect(num(1234.5, l as never, 1)).toBe(before[`${l} num`])
  })
})
