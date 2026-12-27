// Each language's own digits (add-on 0072-add152 §1, Talal: «تكون نفس أرقام اللغة»): web/src/i18n/digits.ts gives the
// locale every interface number is written with (Intl, CLDR's default numbering system, Urdu arabext by Talal's
// decision), and no file of the interface writes digits by a hand-made table any more.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DIGITS, digitsIn, namedNumbering, numberingSystem, numberLocale, toWesternDigits } from '../../web/src/i18n/digits'
import { displayRef } from '../../web/src/quran/format'
import { arabicIndicIn } from '../../web/src/v2/daily/arabic-marks'
import { digitsLocale } from '../../web/src/daily/notify-text'
import { gregorianText, hijriWritten, timeOf } from '../../web/src/v2/daily/format'
import { hijriDisc } from '../../web/src/v2/home/hijri-disc'

const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
const WANT: Record<string, string> = { ar: 'arab', ur: 'arabext', bn: 'beng', en: 'latn', id: 'latn', ms: 'latn', tr: 'latn', fr: 'latn', es: 'latn', hi: 'latn' }
const ROOT = path.resolve(import.meta.dirname, '../..')
const only = (s: string, sys: string) => {
  const all = Object.entries(DIGITS).filter(([k]) => k !== sys).map(([, d]) => d).join('')
  return [...s].every((c) => !all.includes(c))
}

describe('the locale of each language', () => {
  it('the ten languages: Arabic ٠١٢, Urdu ۰۱۲ (Talal), Bengali ০১২, Hindi and the Latin ones 012 (CLDR)', () => {
    for (const lang of LANGS) {
      expect(numberingSystem(lang), lang).toBe(WANT[lang])
      const n = new Intl.NumberFormat(numberLocale(lang)).format(1234567890)
      expect(only(n, WANT[lang]), `${lang} ${n}`).toBe(true)
      expect([...n].some((c) => DIGITS[WANT[lang]].includes(c)), `${lang} ${n}`).toBe(true)
    }
    expect(numberLocale('ar')).toBe('ar-u-nu-arab')
    expect(numberLocale('ur')).toBe('ur-u-nu-arabext')
    expect(numberLocale('bn')).toBe('bn-u-nu-beng')
    expect(numberLocale('en')).toBe('en')
    expect(numberLocale('hi')).toBe('hi')
  })

  it('later languages: Persian and Pashto arabext, any other its CLDR default', () => {
    expect(numberingSystem('fa')).toBe('arabext')
    expect(numberingSystem('ps')).toBe('arabext')
    expect(namedNumbering('mr')).toBeNull()
    expect(numberLocale('mr')).toBe('mr')
  })

  it('a calendar and a region go in one extension, the keys in order', () => {
    expect(numberLocale('ar', { ca: 'gregory' })).toBe('ar-u-ca-gregory-nu-arab')
    expect(numberLocale('ur', { ca: 'islamic-umalqura' })).toBe('ur-u-ca-islamic-umalqura-nu-arabext')
    expect(numberLocale('ar', { ca: 'islamic-umalqura', region: 'SA' })).toBe('ar-SA-u-ca-islamic-umalqura-nu-arab')
    expect(numberLocale('en', { ca: 'gregory' })).toBe('en-u-ca-gregory')
    for (const lang of LANGS) expect(() => new Intl.DateTimeFormat(numberLocale(lang, { ca: 'gregory' }))).not.toThrow()
  })

  it('dates, times and the Hijri date in the language’s digits', () => {
    const at = new Date(Date.UTC(2026, 10, 6, 9, 41))
    for (const lang of LANGS) {
      const g = gregorianText(at, lang, { day: 'numeric', month: 'long', year: 'numeric' }, 'Asia/Riyadh')
      const t = timeOf(at, lang, 'Asia/Riyadh')
      const h = hijriWritten(at, lang, { day: 'numeric', month: 'long', year: 'numeric' }, 'Asia/Riyadh') ?? ''
      const d = hijriDisc(lang, at, 'Asia/Riyadh')
      for (const s of [g, t, h, d?.day ?? '', d?.year ?? '', d?.full ?? '']) expect(only(s, WANT[lang]), `${lang} «${s}»`).toBe(true)
      expect([...g].some((c) => DIGITS[WANT[lang]].includes(c)), `${lang} ${g}`).toBe(true)
    }
  })

  it('the Arabic year has its «هـ» on the home, and where the engine names no era among the parts too (Android 10)', () => {
    const at = new Date(Date.UTC(2026, 11, 27, 9))
    const whole = hijriDisc('ar', at, 'Asia/Riyadh')
    expect(whole).toMatchObject({ day: '١٨', month: 'رجب', year: '١٤٤٨هـ' })
    const real = Intl.DateTimeFormat.prototype.formatToParts
    Intl.DateTimeFormat.prototype.formatToParts = function (d) {
      return real.call(this, d).filter((p) => p.type !== 'era')
    }
    try {
      expect(hijriDisc('ar', at, 'Asia/Riyadh')!.year).toBe('١٤٤٨هـ')
      expect(hijriDisc('en', at, 'Asia/Riyadh')!.year).toBe('1448')
    } finally {
      Intl.DateTimeFormat.prototype.formatToParts = real
    }
  })

  it('the bells’ minutes take the same locale', () => {
    for (const lang of LANGS) expect(digitsLocale(lang)).toBe(numberLocale(lang))
  })
})

describe('strings we compose', () => {
  it('a reference in the Arabic and Urdu interfaces in their digits; quoted as it is in the others', () => {
    expect(displayRef('البقرة: 255', 'ar')).toBe('البقرة: ٢٥٥')
    expect(displayRef('البقرة: 255', 'ur')).toBe('البقرة: ۲۵۵')
    for (const lang of ['en', 'bn', 'hi', 'fr'] as const) expect(displayRef('البقرة: 255', lang)).toBe('البقرة: 255')
    expect(arabicIndicIn('ج10، ص29')).toBe('ج١٠، ص٢٩')
    expect(digitsIn('2:255', 'bn')).toBe('২:২৫৫')
  })

  it('a number typed in any of the digits is read', () => {
    expect(toWesternDigits('٢:٢٥٥')).toBe('2:255')
    expect(toWesternDigits('۲:۲۵۵')).toBe('2:255')
    expect(toWesternDigits('২:২৫৫')).toBe('2:255')
    expect(toWesternDigits('२५५')).toBe('255')
    expect(toWesternDigits('Al-Baqarah 255')).toBe('Al-Baqarah 255')
  })

  it('no hand-made digit table left in the interface’s code (only digits.ts reads typed digits back)', () => {
    const hits: string[] = []
    const walk = (d: string) => {
      for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, f.name)
        if (f.isDirectory()) walk(p)
        else if (/\.(ts|tsx)$/.test(f.name) && !/\.test\./.test(f.name) && !p.endsWith(path.join('i18n', 'digits.ts'))) {
          const s = fs.readFileSync(p, 'utf8')
          if (/'٠١٢٣٤٥٦٧٨٩'|'۰۱۲۳۴۵۶۷۸۹'|'০১২৩৪৫৬৭৮৯'/.test(s)) hits.push(path.relative(ROOT, p))
          if (/lang === 'ar' \? 'ar(-SA)?-u-nu-arab' : lang/.test(s)) hits.push(`${path.relative(ROOT, p)} (own locale rule)`)
        }
      }
    }
    walk(path.join(ROOT, 'web/src'))
    expect(hits).toEqual([])
  })

  it('the Urdu and Bengali interface strings write their numbers in their digits', () => {
    const ur = fs.readFileSync(path.join(ROOT, 'web/src/i18n/ur.ts'), 'utf8')
    const bn = fs.readFileSync(path.join(ROOT, 'web/src/i18n/bn.ts'), 'utf8')
    expect(ur).toContain('۵۰۰ حروف')
    expect(ur).toContain('۲:۲۵۵')
    expect(bn).toContain('২:২৫৫')
  })
})
