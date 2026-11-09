// A Hijri month is never written with a Gregorian month's name, in any built language, in the Android app (add-on
// 0072-add158 §3, build-12). On im29 (Android 10, WebView 74) the calendar's heading read «Mai 1448» in German, «Mei 1448»
// in Swahili and «ሜይ 1448» in Amharic, and «يومك»'s date card «29 Mei 1448» in Swahili, for Jumada I: the web view keeps the
// Umm al-Qura numbers but writes the Gregorian month names (as reply 0067 found on WebView 113 and 145 for the first nine
// languages), and web/src/native/android/hijri.ts named only those nine. It now has every later built language from CLDR
// (hijri-names-later.ts). And on WebView 74 Tamil, Malayalam and Uzbek had no Gregorian dates at all (the root locale's
// «M11»): date-names.ts has them from CLDR, as Urdu and Malay (add-on 0072-add152 §5).
// The old engine here is Node's ICU with those two faults put in; the app asks for each date as it does (digits.ts
// numberLocale), and what it gets is CLDR's, as the iPhone and the browsers write it.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LANG_REGISTRY } from '../../shared/langs'
import { numberLocale } from '../../web/src/i18n/digits'

const Node = Intl.DateTimeFormat
const BUILT = LANG_REGISTRY.filter((l) => l.status === 'built' && l.code !== 'ar').map((l) => l.code as string)
// The languages whose CLDR Umm al-Qura months are numbers («1448年5月»): the engine's numbered month is CLDR's own.
const NUMBERED = ['zh', 'ja']
const monthNo = (at: Date) => Number(new Node('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', timeZone: 'UTC' }).format(at))
// A day in each of the twelve Umm al-Qura months.
const DAYS: Date[] = []
for (let t = Date.UTC(2026, 0, 1, 12); DAYS.length < 12; t += 86_400_000) if (!DAYS.some((d) => monthNo(d) === monthNo(new Date(t)))) DAYS.push(new Date(t))
const gregName = (tag: string, m: number) => new Node(`${tag.split('-u-')[0]}-u-ca-gregory`, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, m - 1, 15)))

/** Android's web view as on WebView 74, 113 and 145: an Umm al-Qura date with the Gregorian month's name and «BC». */
const Broken = function (locales?: string | string[], options?: Intl.DateTimeFormatOptions) {
  const f = new Node(locales, options)
  const ro = f.resolvedOptions()
  if (ro.calendar !== 'islamic-umalqura' || ro.locale.split('-')[0] === 'ar') return f
  const parts = (at?: Date | number) => {
    const m = monthNo(new Date(at ?? Date.now()))
    return f.formatToParts(at).map((p) => (p.type === 'month' && ro.month === 'long' && !/^\p{Nd}+$/u.test(p.value) ? { ...p, value: gregName(ro.locale, m) } : p.type === 'era' ? { ...p, value: 'BC' } : p))
  }
  return Object.create(Node.prototype, {
    format: { value: (at?: Date | number) => parts(at).map((p) => p.value).join('') },
    formatToParts: { value: parts },
    resolvedOptions: { value: () => ro },
  })
} as unknown as typeof Intl.DateTimeFormat
Object.defineProperty(Broken, 'prototype', { value: Node.prototype })

describe('Hijri months in the Android app, every built language (add-on 0072-add158 §3)', () => {
  afterEach(() => {
    Intl.DateTimeFormat = Node
    vi.doUnmock('../../web/src/native/platform')
  })

  it('over the old engine, each of the twelve months is CLDR’s name, never the Gregorian one', async () => {
    vi.resetModules()
    vi.doMock('../../web/src/native/platform', () => ({ isAndroid: () => true, isNative: () => true, platform: () => 'android' }))
    const { installAndroidHijri } = await import('../../web/src/native/android/hijri')
    const { HIJRI_NAMES_LATER } = await import('../../web/src/native/android/hijri-names-later')
    const asked = Object.fromEntries(BUILT.map((l) => [l, numberLocale(l, { ca: 'islamic-umalqura' })]))
    // What the full ICU writes for each (the browsers', the iPhone's), before the old engine is put in.
    // (Pashto where its engine has it: Dari's names, as hijri-names-later.ts has them; CLDR's Pashto has Latin letters.)
    const source = (l: string) => (l === 'ps' ? 'fa-AF-u-ca-islamic-umalqura' : asked[l])
    const want = Object.fromEntries(BUILT.map((l) => [l, DAYS.map((d) => new Node(source(l), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).formatToParts(d).find((p) => p.type === 'month')!.value)]))
    Intl.DateTimeFormat = Broken
    // the fault, as seen on the phone
    expect(new Intl.DateTimeFormat('sw-u-ca-islamic-umalqura', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 9, 15, 12)))).toBe('Mei 1448 BC')
    installAndroidHijri()
    const seen: string[] = []
    for (const l of BUILT)
      for (const [i, d] of DAYS.entries())
        for (const o of [{ day: 'numeric', month: 'long', year: 'numeric' }, { month: 'long', year: 'numeric' }, { month: 'long' }] as Intl.DateTimeFormatOptions[]) {
          const f = new Intl.DateTimeFormat(asked[l], { ...o, timeZone: 'UTC' })
          const month = f.formatToParts(d).find((p) => p.type === 'month')!.value
          const m = monthNo(d)
          if (NUMBERED.includes(l)) {
            expect(HIJRI_NAMES_LATER[l], l).toBeUndefined()
            continue
          }
          expect(month, `${l} (${asked[l]}) month ${m}`).not.toBe(gregName(f.resolvedOptions().locale, m))
          if (o.day) expect(month, `${l} month ${m}`).toBe(want[l][i])
          seen.push(l)
        }
    expect(new Set(seen).size).toBe(BUILT.length - NUMBERED.length)
    // Central Kurdish is Iraqi Arabic's and Pashto Dari's, as digits.ts and the FormatJS polyfill already write them.
    expect(HIJRI_NAMES_LATER.ckb.long[4]).toBe(new Node('ar-IQ-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).formatToParts(DAYS.find((d) => monthNo(d) === 5)).find((p) => p.type === 'month')!.value)
    expect(HIJRI_NAMES_LATER.ps.long[4]).toBe('جمادی‌الاول')
    for (const l of ['ckb', 'ps', 'fa', 'ur']) for (const n of [...(HIJRI_NAMES_LATER[l]?.long ?? []), ...(HIJRI_NAMES_LATER[l]?.short ?? [])]) expect(n, l).not.toMatch(/[A-Za-z]/)
  })

  it('Tamil, Malayalam and Uzbek where the web view has no dates («M11»): CLDR’s, as the iPhone writes them', async () => {
    const { DATE_DATA } = await import('../../web/src/native/android/date-names')
    const { datesOver, missingLanguages } = await import('../../web/src/native/android/dates')
    const LACKS = ['ta', 'ml', 'uz']
    /** WebView 74 for these three: the root locale («2026 M11 6») for any date. */
    const WebView74 = function (locales?: string | string[], options: Intl.DateTimeFormatOptions = {}) {
      const l = typeof locales === 'string' ? locales : locales?.[0]
      if (l && LACKS.includes(l.split('-')[0])) {
        const ext = l.includes('-u-') ? `-u-${l.split('-u-')[1]}` : ''
        const f = new Node(`en${ext}`, options)
        const num = new Node(`en${ext}`, { ...options, ...(options.month ? { month: 'numeric' } : {}) })
        const root = (d?: Date | number) => num.formatToParts(d).map((p) => (p.type === 'month' && options.month !== 'numeric' ? `M${p.value}` : p.value)).join('')
        return Object.create(Node.prototype, {
          format: { value: root },
          formatToParts: { value: (d?: Date | number) => [{ type: 'literal', value: root(d) }] },
          resolvedOptions: { value: () => ({ ...f.resolvedOptions(), locale: l.split('-u-')[0] }) },
        })
      }
      return new Node(locales, options)
    } as unknown as typeof Intl.DateTimeFormat
    Object.defineProperty(WebView74, 'prototype', { value: Node.prototype })
    expect(missingLanguages(WebView74).filter((l) => LACKS.includes(l)).sort()).toEqual(['ml', 'ta', 'uz'])
    for (const l of LACKS) expect(Object.keys(DATE_DATA)).toContain(l)
    const DTF = datesOver(WebView74, new Set(missingLanguages(WebView74)))
    const at = Date.UTC(2026, 10, 9, 9, 5)
    const sp = (x: string) => x.replace(/[  ]/g, ' ')
    for (const l of LACKS)
      for (const ca of ['gregory', 'islamic-umalqura'])
        for (const o of [{ day: 'numeric', month: 'long', year: 'numeric' }, { month: 'long', year: 'numeric' }, { weekday: 'long', day: 'numeric', month: 'long' }] as Intl.DateTimeFormatOptions[]) {
          const tag = numberLocale(l, { ca })
          const got = new DTF(tag, { ...o, timeZone: 'Asia/Riyadh' }).format(at)
          expect(got, `${l} ${ca}`).not.toMatch(/M\d/)
          expect(sp(got), `${l} ${ca} ${JSON.stringify(o)}`).toBe(sp(new Node(tag, { ...o, timeZone: 'Asia/Riyadh' }).format(at)))
        }
    // Uzbek is the app's Cyrillic, not CLDR's default Latin.
    expect(new DTF(numberLocale('uz', { ca: 'gregory' }), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(at)).toMatch(/^ноябр/)
  })
})
