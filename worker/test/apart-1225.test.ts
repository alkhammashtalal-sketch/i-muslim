// The parting of numbers and a source's digits in both looks (the coordinator's decision of 25 Dec 2026, after the council of 24
// Dec, items 2 and 12): in a language whose zero is a dot «٢ · البقرة» reads as «٢٠ البقرة», so beside a number, and between two,
// the comma stands (web/src/i18n/digits.ts countSepOf, countsApart); between two words the dot stays, and so in every other
// language; and in the Arabic interface a source's Latin digits are Arabic.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined, clear: () => undefined, key: () => null, length: 0 })
vi.stubGlobal('location', new URL('https://example.invalid/'))
vi.stubGlobal('__API_BASE__', '')

const { nowPlayingTitle } = await import('../../web/src/quran/media-session')
const { sahihLine } = await import('../../web/src/v2/wird/sahih')
const { countsApart, countSepOf, dotZero } = await import('../../web/src/i18n/digits')
const { joinOf, sepOf } = await import('../../web/src/v2/daily/arabic-marks')
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { ALL_LANGS } = await import('../../shared/langs')
import type { Lang } from '../../shared/api'
import type { Pack } from '../../web/src/i18n/pack-core'
for (const l of ['fa', 'ps', 'ku']) registerPack(l as never, JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Pack)

/** A dot beside a number of the Arabic script, or with one on each side of it in the line. */
const WRONG = /[٠-٩۰-۹][^\n]*[·✦][^\n]*[٠-٩۰-۹]|[٠-٩۰-۹]\s*[·✦]|[·✦]\s*[٠-٩۰-۹]/

describe('beside a number, the comma where a zero is a dot', () => {
  it('the lock screen’s title and a hadith’s numbers, in the languages of the Arabic letter and in the others', () => {
    for (const l of ['ar', 'ur', 'fa', 'ps', 'ku'] as Lang[]) {
      expect(dotZero(l), l).toBe(true)
      for (const line of [nowPlayingTitle(2, 255, l, new Map([[2, 'البقرة']])), sahihLine({ bukhari: 6465, muslim: 783 }, l)]) {
        expect(line, l).not.toMatch(WRONG)
        expect(line, l).toContain('، ')
      }
    }
    expect(nowPlayingTitle(2, 0, 'ar', new Map([[2, 'البقرة']]))).toBe('سورة البقرة')
    expect(sahihLine({ bukhari: 6465, muslim: 783 }, 'ar')).toBe('البخاري ٦٤٦٥، مسلم ٧٨٣')
    expect(sahihLine({ bukhari: 6465, muslim: 783 }, 'en')).toBe('al-Bukhari 6465 · Muslim 783')
    for (const l of (ALL_LANGS as readonly string[]).filter((x) => !dotZero(x))) expect(countSepOf(l), l).toBe(' · ')
  })
  it('between two words the dot stays; where a count comes first, as «۱۱ دن بعد», the comma', () => {
    expect(joinOf('رمضان', 'بعد ١١ يومًا')).toBe('رمضان · بعد ١١ يومًا')
    expect(joinOf('رمضان', '۱۱ دن بعد')).toBe('رمضان، ۱۱ دن بعد')
    expect(sepOf('«حلية الأولياء» لأبي نعيم الأصبهاني، ج3، ص230')).toBe(' · ')
    expect(sepOf('«حلية الأولياء» لأبي نعيم الأصبهاني، ج٣، ص٢٣٠')).toBe('، ')
    expect(countsApart('القواعد المثلى · للشيخ ابن عثيمين', 'ar')).toBe('القواعد المثلى · للشيخ ابن عثيمين')
  })
  it('no line of the app’s code writes a dot against a number, nor asks its look first', () => {
    // (the languages' strings are read by their own tests)
    const files = execFileSync('git', ['ls-files', 'web/src'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => /\.tsx?$/.test(f) && !/\/packs\//.test(f))
    const NUMBER = String.raw`(?:num|n|arabicDigits|timeOf|timeText|hourText|dateText|numFmt\(\w+\))\([^()]*(?:\([^()]*\)[^()]*)*\)`
    const against = new RegExp(String.raw`· \$?\{${NUMBER}\}|\{${NUMBER}\} ·|=> ${NUMBER}\)\.join\(' · '\)`)
    const bad = files.flatMap((f) =>
      read(f)
        .split('\n')
        .map((l, i) => [l, i + 1] as const)
        .filter(([l]) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l) && against.test(l))
        .map(([l, i]) => `${f}:${i} ${l.trim().slice(0, 120)}`),
    )
    expect(bad).toEqual([])
    for (const f of files) expect(read(f), f).not.toMatch(/useApart\(|useDigits\(/)
    // the lines whose number stands inside a string of the app's: the next prayer, the measured date and its count, a
    // download's size, a book's page under a star, an answer's references
    for (const [f, now] of [
      ['v2/daily/HomeSlots.tsx', "countsApart([when, nowText, placeName].filter(Boolean).join(' · '), lang)"],
      ['verify/Verify.tsx', 'countsApart(fmt(v.tally, {'],
      ['verify/Verify.tsx', 'countsApart(fmt(v.honest, {'],
      ['native/MeaningsStrip.tsx', '{countSepOf(lang)}\n            <bdi>{size}</bdi>'],
      ['v2/home/sky/heritage/StarHeritage.tsx', '{sepOf(pagesText(x.pages, lang))}'],
      ['v2/home/sky/heritage/StarHeritage.tsx', '{sepOf(anwaRef)}'],
      ['theme/ramadan/RamadanInk.tsx', 'hourText(h, lang)).join(countSepOf(lang))'],
      // an answer's tafsir by its ayat: «التفسير الميسر – البقرة: ٢٥٥، تفسير السعدي – البقرة: ٢٥٥»
      ['components/Cards.tsx', '{i > 0 && countSepOf(lang)}'],
    ])
      expect(read(`web/src/${f}`), f).toContain(now)
  })
})

describe('a source’s digits in the Arabic interface', () => {
  it('a hadith’s version and references, a saying’s volume and page, an ayah’s number in a name’s reading: the digits alone', () => {
    const hadith = read('web/src/v2/hadith/HadithPage.tsx')
    expect(hadith).toContain("const digits = (x: string) => (lang === 'ar' ? digitsIn(x, 'ar') : x)")
    expect(hadith.match(/digits\(l\)/g)).toHaveLength(2)
    // (a version is written one way wherever it is: v2/update/version-text.ts)
    expect(hadith).toContain('const version = ar.version ? versionText(ar.version, lang) : undefined')
    expect(read('web/src/v2/daily/names/NameEntry.tsx')).toContain("const digits = (x: string) => (lang === 'ar' ? digitsIn(x, 'ar') : x)")
    for (const f of ['web/src/v2/daily/salaf/SalafCard.tsx', 'web/src/v2/polish/empty/SalafPremium.tsx']) expect(read(f), f).toMatch(/lang === 'ar' \? arabicIndicIn\(salafSource\(c(ard)?\)\) : salafSource\(c(ard)?\)/)
    // the hadith's page address, HadeethEnc's own, keeps its digits
    expect(hadith).not.toMatch(/digits\([^)]*url/)
  })
})
