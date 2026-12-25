// Latin letters left inside the languages not written in them (add-on 0072-add160 §أ10, «الأشياء الصغيرة»; CLAUDE.md
// §8; final-1.2 decisions 2 and 22): «PM» on the next-prayer line and the times page in Urdu, Bengali and Hindi (and
// Tamil and Malayalam), the adhan's Latin source line on the times page, «Muslim» in Bengali and Hindi, the English
// iPhone menu path in their voice tip, and «Transliteration» in the Arabic lessons. What stays in Latin letters is named
// here, each with its reason (relay/w1/0072-review-queue/latin-1.3/README.md): CLDR's own Hijri words (decision 2),
// the reciters' names mp3quran writes in Latin or does not write in the language (add-on 0072-add158 §1.6), the
// located city's GeoNames name, and the names of works, datasets and products kept by the audit (lang-barrier.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { latinLeft } from '../../scripts/audit/lang-barrier.mjs'
import { LANG_REGISTRY, writtenInLatin } from '../../shared/langs'
import type { Lang } from '../../shared/api'
import { numberLocale, timeOptions } from '../../web/src/i18n/digits'
import { timeOf } from '../../web/src/v2/daily/format'
import { DATE_DATA } from '../../web/src/native/android/date-names'
import { datesOver, partsMaker } from '../../web/src/native/android/dates'
import { MAWAQIF } from '../../web/src/v2/daily/mawaqif/strings-mawaqif'
import { ANDROID } from '../../web/src/native/android/strings'
import { VOICE_MODE } from '../../web/src/voice/voicemode-strings'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const LATIN = /[A-Za-z]/
const NON_LATIN = LANG_REGISTRY.map((l) => l.code).filter((c) => !writtenInLatin(c)) as Lang[]
// every hour of a day in Riyadh, on the hour and at half past
const HOURS = Array.from({ length: 48 }, (_, i) => new Date(Date.UTC(2026, 10, 10, 21 + Math.floor(i / 2), (i % 2) * 30)))

/** The exceptions that stay in Latin letters, each with why (the README lists them for Talal). */
const KEPT = {
  // Decision 2 (final-1.2, Talal's recommendation to keep CLDR): CLDR's own Umm al-Qura words, not hand-written names.
  hijri: { hi: ['AH'], ru: ['AH'], ps: ['AH', 'II'], ta: ['AH'], th: ['I', 'II'], ja: ['AH'], uz: ['AH', 'Muharram', 'Safar', 'Rabi', 'I', 'II', 'Jumada', 'Rajab', 'Sha', 'ban', 'Ramadan', 'Shawwal', 'Dhu', 'l', 'Qi', 'dah', 'Hijjah'] } as Record<string, string[]>,
  // Add-on 0072-add158 §1.6: no mp3quran list in these languages, so mp3quran's English names; and the few names
  // mp3quran's own Bengali, Russian, Malayalam and Thai lists write in Latin letters (read ids); Russian 4 is
  // mp3quran's «Абу Бакр Aль Шатри», a Latin «A» inside the Cyrillic, as its list writes it. Russian 256 and 259 are
  // lists of keywords there («Коран,Аудио,Библиотека,MP3,…»), so its English names (reciter-name-rule.mjs, 25 December).
  recitersAll: ['hi', 'am', 'ta', 'ja'],
  // mp3quran writes these names in Latin letters in its own list of the language; with those added in 1.3 (add-on
  // 0072-add160 §ب3), as its lists of 11 November 2026 give them.
  recitersSome: {
    bn: [340, 10904, 10905, 10906, 10908, 10913, 10917, 10918],
    ru: [4, 136, 256, 259, 283, 297, 306, 307, 314, 316, 340, 10904, 10905, 10906, 10908, 10913, 10917, 10918],
    // Uzbek (decision 14, decisions-1.3): mp3quran's Russian (Cyrillic) name; English where the Russian list writes
    // Latin, and for 256 and 259, whose Russian rows are lists of keywords («Коран,Аудио,Библиотека,MP3,…»), not names.
    uz: [4, 136, 256, 259, 283, 297, 306, 307, 314, 316, 340, 10904, 10905, 10906, 10908, 10913, 10917, 10918],
    ml: [10904, 10905, 10906, 10908, 10913, 10917, 10918],
    th: [10904, 10905, 10906, 10908, 10913, 10917, 10918],
  } as Record<string, number[]>,
}

describe('the time of day in the reader’s letters (digits.ts timeOptions)', () => {
  it('the languages not written in Latin letters are the audit’s fifteen', () => {
    expect([...NON_LATIN].sort()).toEqual(['am', 'ar', 'bn', 'fa', 'hi', 'ja', 'ku', 'ml', 'ps', 'ru', 'ta', 'th', 'ur', 'uz', 'zh'].sort())
  })

  it('no Latin letter in any time of any of them, every hour (no exception)', () => {
    for (const l of NON_LATIN)
      for (const d of HOURS) {
        const t = timeOf(d, l, 'Asia/Riyadh')
        expect(t, `${l} ${d.toISOString()}`).not.toMatch(LATIN)
      }
  })

  it('Urdu, Bengali and Hindi write CLDR’s own day periods where they wrote PM', () => {
    const at = new Date(Date.UTC(2026, 10, 11, 14, 30)) // 17:30 in Riyadh, the next-prayer line's Maghrib
    expect(timeOf(at, 'ur', 'Asia/Riyadh')).toBe('۵:۳۰ سہ پہر')
    expect(timeOf(at, 'bn', 'Asia/Riyadh')).toBe('৫:৩০ বিকাল')
    expect(timeOf(at, 'hi', 'Asia/Riyadh')).toBe('शाम 5:30')
    expect(timeOptions(numberLocale('ta'))).toHaveProperty('dayPeriod', 'short')
    expect(timeOptions(numberLocale('ml'))).toHaveProperty('dayPeriod', 'short')
  })

  it('Arabic, English and the 24-hour languages are as before (the first screen does not change)', () => {
    const at = new Date(Date.UTC(2026, 10, 11, 14, 30))
    for (const l of ['ar', 'en', 'fa', 'ru', 'zh', 'tr', 'fr', 'id', 'ms', 'am'] as Lang[]) {
      expect(timeOptions(numberLocale(l)), l).not.toHaveProperty('dayPeriod')
      expect(timeOf(at, l, 'Asia/Riyadh'), l).toBe(new Intl.DateTimeFormat(numberLocale(l), { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: '2-digit' }).format(at))
    }
    expect(timeOf(at, 'ar', 'Asia/Riyadh')).toBe('٥:٣٠ م')
    expect(timeOf(at, 'en', 'Asia/Riyadh').replace(/\s/g, ' ')).toBe('5:30 PM')
  })

  it('an engine without the dayPeriod option keeps the plain time', () => {
    const Real = Intl.DateTimeFormat
    const NoOption = function (locales?: string | string[], options: Intl.DateTimeFormatOptions = {}) {
      const { dayPeriod: _drop, ...rest } = options
      return new Real(locales, rest)
    } as unknown as typeof Intl.DateTimeFormat
    Intl.DateTimeFormat = NoOption
    try {
      expect(timeOptions('ur-u-nu-arabext')).not.toHaveProperty('dayPeriod')
    } finally {
      Intl.DateTimeFormat = Real
    }
  })

  it('Android 10’s web view: the date tables write the same day periods as the full ICU, every hour', () => {
    const o: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', dayPeriod: 'short', timeZone: 'UTC' }
    for (const lang of Object.keys(DATE_DATA)) {
      const loc = numberLocale(lang)
      const want = new Intl.DateTimeFormat(loc, o)
      const make = partsMaker(Intl.DateTimeFormat, lang, 'gregory', want.resolvedOptions().numberingSystem, o)!
      expect(make, lang).not.toBeNull()
      for (let h = 0; h < 24; h++)
        for (const m of [0, 1, 30, 59]) {
          const at = Date.UTC(2026, 10, 6, h, m)
          expect(make(at).map((p) => p.value).join('').replace(/[  ]/g, ' '), `${lang} ${h}:${m}`).toBe(want.format(at).replace(/[  ]/g, ' '))
        }
    }
    // over a web view that lacks Urdu's dates, the patched Intl gives the same choice as the full ICU
    const DTF = datesOver(Intl.DateTimeFormat, new Set(['ur']))
    const at = Date.UTC(2026, 10, 11, 14, 30)
    expect(new DTF('ur-u-nu-arabext', { hour: 'numeric', minute: '2-digit', dayPeriod: 'short', timeZone: 'Asia/Riyadh' }).format(at)).toBe('۵:۳۰ سہ پہر')
  })
})

describe('what stays in Latin letters, by name', () => {
  it('the Hijri date: only CLDR’s own words, per language (decision 2), in every month', () => {
    for (const l of NON_LATIN) {
      const seen = new Set<string>()
      for (let d = 0; d < 360; d += 15) {
        const at = new Date(Date.UTC(2026, 0, 1 + d, 12))
        const t = new Intl.DateTimeFormat(numberLocale(l, { ca: 'islamic-umalqura' }), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(at)
        for (const w of t.match(/[A-Za-z]+/g) ?? []) seen.add(w)
      }
      for (const w of seen) expect(KEPT.hijri[l] ?? [], `${l}: «${w}»`).toContain(w)
    }
  })

  it('the reciters: Latin names only where mp3quran gives no other (add-on 0072-add158 §1.6)', () => {
    // recitation.json's and those added in 1.3 (recitation-more.json, add-on 0072-add160 §ب3)
    const rec = [...JSON.parse(read('web/src/config/recitation.json')).reciters, ...JSON.parse(read('web/src/config/recitation-more.json')).reciters] as { read: number; name: { ar: string; en: string } }[]
    const names = JSON.parse(read('web/src/config/reciter-names.json')).names as Record<string, Record<string, string>>
    for (const l of NON_LATIN.filter((x) => x !== 'ar')) {
      const latin = rec.filter((r) => LATIN.test((names[l]?.[String(r.read)] ?? r.name.en).replace(/MP3/g, ''))).map((r) => r.read)
      if (KEPT.recitersAll.includes(l)) expect(latin.length, l).toBe(rec.length)
      else expect(latin.sort((a, b) => a - b), l).toEqual(KEPT.recitersSome[l] ?? [])
    }
  })

  it('the located city: its name in the reader’s language where GeoNames has one (decision 13), else GeoNames’ own name', () => {
    const place = read('web/src/v2/daily/place.tsx')
    expect(place).toMatch(/export const cityName = \(r: CityRow, lang: Lang\) => \(lang === 'ar' && r\[1\] \? r\[1\] : \(localCityName\(r, lang\) \?\? r\[0\]\)\)/)
    // Riyadh in each language not written in Latin letters: in its own letters, but Uzbek (GeoNames has no Cyrillic
    // Uzbek name for it; the other names' letters are checked in worker/test/city-names-d13.test.ts)
    const rows = JSON.parse(read('web/public/geo/cities.json')).rows as [string, string, number, number, string][]
    const riyadh = rows.findIndex((r) => r[0] === 'Riyadh' && r[4] === 'SA')
    const missing = NON_LATIN.filter((l) => l !== 'ar' && !(JSON.parse(read(`web/public/geo/names/${l}.json`)).names as Record<string, string>)[riyadh])
    expect(missing).toEqual(['uz'])
  })

  it('the names of works and products the audit keeps, and nothing of ours', () => {
    for (const kept of ['KFGQPC Nastaleeq 15 lines layout', 'Uthmani Tajweed', 'Word root', 'GNU General Public License', 'Content Sync', 'Flickr', 'Deep Star Maps 2020', 'CGI Moon Kit', 'ChatGPT', '6 Astra', 'iPhone XS', 'Amiri Quran', 'Englsh', '设置 → App → 日历'])
      expect(latinLeft(`نص ${kept} نص`), kept).toBeNull()
    expect(latinLeft('«${AR(n)}» ركعات')).toBeNull()
    expect(latinLeft('Muslim আইকন')).toBeNull()
    expect(latinLeft('Settings → Accessibility')).toEqual(['Settings', 'Accessibility'])
  })
})

describe('the fixed spots', () => {
  it('Bengali and Hindi: the voice tip in their own letters; the app’s name stays «Muslim» (CLAUDE.md §8: «مسلم», and "Muslim" in other languages — never a third spelling)', () => {
    for (const l of ['bn', 'hi'] as Lang[]) {
      const m = MAWAQIF[l]
      const a = ANDROID[l]
      expect(latinLeft(VOICE_MODE[l].iosTip), `${l} iosTip`).toBeNull()
      for (const [k, v] of Object.entries({ iconBody: a.iconBody, icon0: a.iconSteps[0], voice1: m.voiceSteps[1], car3: m.carSteps[3], nfc3: m.nfcSteps[3], iosOnly: m.iosOnly, ...Object.fromEntries(m.phrases.map((p, i) => [`phrase${i}`, p])) })) {
        expect(v, `${l} ${k}`).toContain('Muslim')
        expect(v, `${l} ${k}`).not.toMatch(/মুসলিম|मुस्लिम/)
      }
    }
  })

  it('the Arabic lessons: the transliteration’s source line in Arabic, right to left', () => {
    for (const f of ['web/src/lessons/wudu/lesson.js', 'web/src/lessons/prayer/lesson.js']) {
      const s = read(f)
      expect(s, f).toContain("translitH: 'النطق', qfSrc: 'النطق اللاتيني · Quran Foundation',")
      expect(s, f).toContain("lang: state.lang === 'ar' ? null : 'en', dir: state.lang === 'ar' ? 'rtl' : 'ltr', text: t.qfSrc")
    }
  })

  it('the times page: the adhan’s Latin source line only in a language written in Latin letters', () => {
    const s = read('web/src/v2/daily/PrayerTimes.tsx')
    expect(s).toMatch(/\{writtenInLatin\(lang\) \? \(\s*<>\s*<p>\{al\.adhanFrom\}<\/p>\s*<p dir="ltr" lang="en">/)
    expect(s).toMatch(/\) : \(\s*<p>\s*<a className="text-link" href=\{ADHAN_CREDIT\.url\}[^>]*>\s*\{al\.adhanFrom\}\s*<\/a>/)
  })
})
