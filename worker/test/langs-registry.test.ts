// The registry of interface languages (shared/langs.ts; add-on 0072-add130 §2, add-on 0072-add152 §3): one entry per
// language, everything else derived from it, and each entry true to CLDR and to the sources' data.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import served from '../../data/served-langs.json'
import { ALL_LANGS, BASE_LANGS, INTERFACE_LANGS, isInterfaceLang, isPackLang, isRegistered, LANG_REGISTRY, langDir, langTag, PACK_LANGS } from '../../shared/langs'
import { HADEETHENC_LANGS } from '../../scripts/ingest/lib/hadeethenc-langs.mjs'
import { MEANING_LANGS } from '../src/meaning'
import { isLang, LANGS, numberLocale } from '../../web/src/i18n'
import messages from '../src/config/messages.json'
import { FROM_SUNNAH } from '../src/hadith-block'
import { PUSH_TEXT } from '../../web/src/daily/notify-text'

const ROOT = path.resolve(import.meta.dirname, '../..')
const WAVE1 = ['fa', 'ru', 'zh', 'sw', 'ha', 'de', 'ps', 'uz', 'bs', 'so']
// wave 2 (add-on 0072-add152 §3 ب3), in the order Talal named it; Kurdish by the sources' code (ku), Central Kurdish
const WAVE2 = ['am', 'yo', 'tl', 'ta', 'ml', 'ku', 'th', 'vi', 'ja', 'pt', 'it', 'az']

describe('the registry', () => {
  it('the ten of CLAUDE.md §4, then waves 1 and 2 in the order Talal named them (add-on 0072-add130 §2)', () => {
    expect(BASE_LANGS).toEqual(['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'])
    expect(PACK_LANGS).toEqual([...WAVE1, ...WAVE2])
    expect(ALL_LANGS).toEqual([...BASE_LANGS, ...WAVE1, ...WAVE2])
    for (const l of LANG_REGISTRY) expect(l.wave, l.code).toBe(WAVE2.includes(l.code) ? 2 : WAVE1.includes(l.code) ? 1 : 0)
    expect(new Set(ALL_LANGS).size).toBe(ALL_LANGS.length)
    for (const l of LANG_REGISTRY) expect(l.strings === 'inline', l.code).toBe(l.wave === 0)
  })

  it('each tag is a valid BCP 47 tag naming the script where the code alone does not (zh-Hans, uz-Cyrl), and CLDR’s language where the sources’ code is not it (ku → ckb, tl → fil)', () => {
    const LANGUAGE: Record<string, string> = { ku: 'ckb', tl: 'fil' }
    for (const l of LANG_REGISTRY) {
      expect(Intl.getCanonicalLocales(l.tag)[0], l.code).toBe(l.tag)
      expect(l.tag.split('-')[0], l.code).toBe(LANGUAGE[l.code] ?? l.code)
    }
    expect(langTag('zh')).toBe('zh-Hans')
    expect(langTag('uz')).toBe('uz-Cyrl')
    // the sources' Kurdish is Central Kurdish in Arabic script; CLDR's plain ku is Kurmanji in Latin letters
    expect(langTag('ku')).toBe('ckb')
    expect(Intl.getCanonicalLocales('tl')[0]).toBe('fil')
    expect(new Intl.DateTimeFormat(numberLocale('ku' as never), { month: 'long' }).format(new Date(2026, 10, 6))).toMatch(/^[\u0600-\u06FF ]+$/)
    // CLDR has no Hijri month names for Central Kurdish («Jumada I» in Latin letters): Iraqi Arabic's stand in, Arabic-Indic digits kept
    const hijri = new Intl.DateTimeFormat(numberLocale('ku' as never, { ca: 'islamic-umalqura' }), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 6, 12)))
    expect(hijri).toMatch(/جمادى/)
    expect(hijri).not.toMatch(/[A-Za-z0-9]/)
    expect(langTag('xx')).toBe('xx')
  })

  it('the direction is the script’s: Persian, Pashto and Central Kurdish right to left, as Arabic and Urdu (add-on 0072-add152 §3 أ4)', () => {
    expect(LANG_REGISTRY.filter((l) => l.dir === 'rtl').map((l) => l.code)).toEqual(['ar', 'ur', 'fa', 'ps', 'ku'])
    for (const l of LANG_REGISTRY) {
      const loc = new Intl.Locale(l.tag) as Intl.Locale & { getTextInfo?: () => { direction?: string }; textInfo?: { direction?: string } }
      const d = (loc.getTextInfo?.() ?? loc.textInfo)?.direction
      if (d) expect(d, l.code).toBe(l.dir)
    }
    expect(langDir('fa')).toBe('rtl')
    expect(langDir('ku')).toBe('rtl')
    expect(langDir('xx')).toBe('ltr')
  })

  it('the digits are CLDR’s default for the tag (add-on 0072-add152 §1), named for Arabic and, by Talal’s decision, Urdu', () => {
    for (const l of LANG_REGISTRY) {
      const cldr = new Intl.NumberFormat(l.tag).resolvedOptions().numberingSystem
      if (l.code === 'ar') expect(l.numbering).toBe('arab')
      else if (l.code === 'ur') expect([cldr, l.numbering]).toEqual(['latn', 'arabext'])
      else expect(l.numbering, l.code).toBe(cldr)
    }
    expect(LANG_REGISTRY.filter((l) => l.numbering === 'arabext').map((l) => l.code)).toEqual(['ur', 'fa', 'ps'])
    // Central Kurdish: Eastern Arabic digits, CLDR's default for ckb (٠١٢٣)
    expect(LANG_REGISTRY.filter((l) => l.numbering === 'arab').map((l) => l.code)).toEqual(['ar', 'ku'])
    // and the interface writes them so in waves 1 and 2 (Urdu's own exception is nb-152's src/i18n/digits.ts)
    for (const code of [...WAVE1, ...WAVE2]) {
      const l = LANG_REGISTRY.find((x) => x.code === code)!
      expect(new Intl.NumberFormat(numberLocale(code as never)).resolvedOptions().numberingSystem, code).toBe(l.numbering)
    }
  })

  it('the meanings are a QuranEnc key next serves: on /translations/list, or Russian’s and Italian’s outside it (add-on 0072-add158 §1.6)', () => {
    const byCode = new Map(served.langs.map((l) => [l.code, l]))
    for (const l of LANG_REGISTRY) {
      if (l.meanings === 'quranenc') {
        expect(l.quranenc, l.code).toBeTruthy()
        expect(MEANING_LANGS as readonly string[], l.code).toContain(l.code)
        expect(byCode.get(l.code)?.meanings.source, l.code).toContain(l.quranenc!)
      }
      if (l.meanings === null) {
        expect(l.quranenc, l.code).toBeNull()
        expect(byCode.has(l.code), l.code).toBe(false)
      }
      if (l.quranencUnlisted) for (const k of l.quranencUnlisted) expect(k, l.code).not.toBe(l.quranenc)
    }
    // add-on 0072-add158 §1.6 (Talal, 8 November): Russian and Italian by the Rowad keys QuranEnc's API serves outside
    // the list; Russian's other key stays unshown. Italian's al-Mukhtasar, kept since reply 0031-add14, is shown since
    // add-on 0072-add160 §أ1 (Talal, 11 November: al-Mukhtasar first in each language)
    const ru = LANG_REGISTRY.find((l) => l.code === 'ru')!
    expect([ru.meanings, ru.quranenc, ru.status]).toEqual(['quranenc', 'russian_rwwad', 'built'])
    expect(ru.quranencUnlisted).toEqual(['russian_aboadel'])
    const it_ = LANG_REGISTRY.find((l) => l.code === 'it')!
    expect([it_.meanings, it_.quranenc, it_.mokhtasar, it_.status]).toEqual(['quranenc', 'italian_rwwad', 'italian_mokhtasar', 'built'])
    expect(LANG_REGISTRY.filter((l) => l.status === 'waiting').map((l) => l.code)).toEqual([])
  })

  it('every language has its HadeethEnc code in the fetch list; Uzbek’s is the Cyrillic one, as its texts are', () => {
    for (const l of LANG_REGISTRY) expect(HADEETHENC_LANGS, l.code).toContain(l.hadeethenc!)
    const raw = path.join(ROOT, 'data/raw/hadeethenc/uz')
    if (fs.existsSync(raw)) {
      const f = fs.readdirSync(raw).find((x) => x.endsWith('.json'))!
      const t = JSON.parse(fs.readFileSync(path.join(raw, f), 'utf8')).hadeeth as string
      expect((t.match(/\p{Script=Cyrillic}/gu) ?? []).length).toBeGreaterThan((t.match(/[A-Za-z]/g) ?? []).length)
    }
  })

  it('the interface languages are the built ones; a waiting one reads English and is never the interface', () => {
    expect(LANGS.map((l) => l.code)).toEqual([...INTERFACE_LANGS])
    for (const l of LANG_REGISTRY) {
      expect(isRegistered(l.code)).toBe(true)
      expect(isInterfaceLang(l.code), l.code).toBe(l.status === 'built')
      expect(isLang(l.code), l.code).toBe(l.status === 'built')
      expect(isPackLang(l.code), l.code).toBe(l.strings === 'pack')
      if (l.status === 'waiting') expect(l.waiting, l.code).toBeTruthy()
    }
    for (const x of ['xx', 'ko', '', null, undefined, 'EN']) expect(isRegistered(x)).toBe(false)
  })

  it('the Worker’s own lines in every registered language: the disputed line, the grade lines, «من السنة», the bells', () => {
    for (const code of ALL_LANGS) {
      for (const k of ['disputed', 'gradeLine', 'gradeNotFound'] as const) expect((messages[k] as Record<string, string>)[code], `${k} ${code}`).toBeTruthy()
      expect((messages.gradeLine as Record<string, string>)[code]).toContain('{grade}')
      expect(FROM_SUNNAH[code], code).toBeTruthy()
      const p = PUSH_TEXT[code]
      expect(p, code).toBeTruthy()
      expect(p.now, code).toContain('{p}')
      expect(p.before, code).toContain('{p}')
      // the minutes as a number ({n}), or in Arabic as the phrase that agrees with it ({min}, decision 105)
      expect(p.before, code).toMatch(code === 'ar' ? /\{min\}/ : /\{n\}/)
      expect(Object.keys(p.prayer).sort()).toEqual(['asr', 'dhuhr', 'fajr', 'isha', 'maghrib'])
    }
    // no Latin letters in the lines of the languages not written in Latin letters
    for (const code of ['fa', 'ps', 'ru', 'uz', 'zh', 'am', 'ta', 'ml', 'ku', 'th', 'ja']) {
      const p = PUSH_TEXT[code]
      for (const t of [p.title, p.now, p.sunrise, p.ward, p.before, ...Object.values(p.prayer)]) expect(t.replace(/\{[a-z]\}/g, ''), code).not.toMatch(/[A-Za-z]/)
      expect((messages.disputed as Record<string, string>)[code], code).not.toMatch(/[A-Za-z]/)
    }
  })
})
