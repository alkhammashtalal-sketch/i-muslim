// The language picker of reply 0033 §أ1: the served languages and their badges from the data, the names, the order,
// the device's language, the search (normalisation, aliases, slips, «أقرب نتيجة», highlights) and the content language.
import { loadWorldNames } from '../../web/src/v2/lang/served'
import { isWorldLang } from '../../shared/world-langs'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import served from '../../data/served-langs.json'
import aliases from '../../data/lang-aliases.json'
import { foldText, normalizeName, searchWord, typedArticle, validRequest } from '../../shared/lang-norm'
import { BADGES, contentDir, contentFor, deviceLang, englishName, nativeName, servedRows, SERVED, shownBadges, uiLangFor, uiName } from '../../web/src/v2/lang/served'
import { BADGES as RULE_BADGES, badgesOf, hadithFull, hadithPercent } from '../../scripts/daily/served-langs-rule.mjs'
import { highlightOrWhole, highlightWords, searchLangs } from '../../web/src/v2/lang/search'
import { MEANING_LANGS } from '../src/meaning'
import { KEYS_216, KEYS_ADD60 } from '../../scripts/ingest/quranenc-fetch.mjs'
import { HADITH_LANGS } from '../src/hadith'
import { ML } from '../../web/src/quran/api'

const ROOT = path.resolve(import.meta.dirname, '../..')
const top = (q: string, ui: 'ar' | 'en' = 'ar') => searchLangs(q, ui)[0]?.row.code

describe('served languages (data/served-langs.json)', () => {
  const codes = served.langs.map((l) => l.code)
  it('are Arabic, English and every language with a human meaning translation served by meaning.ts: 68', () => {
    expect(codes.slice(0, 2)).toEqual(['ar', 'en'])
    expect(new Set(codes)).toEqual(new Set(['ar', 'en', ...MEANING_LANGS]))
    // 31, and QuranEnc's 28 other languages since add-on 0072-add60 §7, the African ones among them, and Russian and
    // Italian since add-on 0072-add158 §1.6 (their Rowad keys outside /translations/list), and the seven of add-on
    // 0072-add216 §1 (QuranEnc's keys outside the list, for languages with the English interface).
    expect(codes.length).toBe(68)
    for (const c of Object.keys(KEYS_216)) expect(codes, c).toContain(c)
    for (const c of ['ru', 'it']) expect(codes, c).toContain(c)
    for (const c of ['sw', 'so', 'am', 'ha', 'yo', 'om', 'rw', 'rn', 'ln', 'aa', 'ak', 'mos', 'nqo']) expect(codes, c).toContain(c)
  })
  it('the badges follow the rule of reply 0033-add2 §2, from each language’s counts in the file', () => {
    const shownAr = served.hadith_shown_ar
    expect(served.langs.find((l) => l.code === 'ar')?.hadith.of_arabic).toBe(shownAr)
    for (const l of served.langs) {
      expect(l.badges, l.code).toEqual(badgesOf({ meanings: l.meanings.rows > 0, mukhtasar: l.mukhtasar !== null, explained: l.hadith.of_arabic, shownAr }))
      expect(l.hadith.percent, l.code).toBe(hadithPercent(l.hadith.of_arabic, shownAr))
      expect(l.hadith.of_arabic, l.code).toBeLessThanOrEqual(l.hadith.explained)
      // «كامل» stands alone; at most «بدون تفسير مترجم» and one hadith badge together.
      if (l.badges.includes('full')) expect(l.badges, l.code).toEqual(['full'])
      expect(l.badges.length, l.code).toBeGreaterThan(0)
      expect(l.badges.filter((b) => b === 'some-hadith-ar' || b === 'hadith-ar').length, l.code).toBeLessThanOrEqual(1)
    }
    const by = (b: string) => served.langs.filter((l) => l.badges.includes(b)).map((l) => l.code).sort()
    expect(by('full')).toContain('ar')
    // And QuranEnc's 28 other languages (add-on 0072-add60 §7): al-Mukhtasar is in none of them.
    // Russian has none in QuranEnc; Italian's, kept since reply 0031-add14, is shown since add-on 0072-add160 §أ1.
    // And the seven of add-on 0072-add216 §1: none either.
    expect(by('no-tafsir')).toEqual(['en', 'ms', 'ur', 'ru', ...Object.keys(KEYS_ADD60), ...Object.keys(KEYS_216)].sort())
    // Malay, as in the reply: no translated tafsir, and some hadiths in Arabic.
    expect(served.langs.find((l) => l.code === 'ms')?.badges).toEqual(['no-tafsir', 'some-hadith-ar'])
  })
  it('the rule itself: «كامل» alone at 90% and over; two badges together; the 90% boundary in whole numbers', () => {
    const all = { meanings: true, mukhtasar: true }
    expect(badgesOf({ ...all, explained: 9, shownAr: 10 })).toEqual(['full'])
    expect(badgesOf({ ...all, explained: 10, shownAr: 10 })).toEqual(['full'])
    expect(badgesOf({ ...all, explained: 8, shownAr: 10 })).toEqual(['some-hadith-ar'])
    expect(badgesOf({ ...all, explained: 0, shownAr: 10 })).toEqual(['hadith-ar'])
    // 90% of 3573 is 3215.7: 3216 reaches it, 3215 does not (no rounding of the percentage decides it).
    expect(hadithFull(3216, 3573)).toBe(true)
    expect(hadithFull(3215, 3573)).toBe(false)
    expect(badgesOf({ ...all, explained: 3216, shownAr: 3573 })).toEqual(['full'])
    expect(badgesOf({ ...all, explained: 3215, shownAr: 3573 })).toEqual(['some-hadith-ar'])
    expect(hadithPercent(3215, 3573)).toBe(90)
    // Two badges: without al-Mukhtasar, and some or no hadiths in that language.
    expect(badgesOf({ meanings: true, mukhtasar: false, explained: 147, shownAr: 3573 })).toEqual(['no-tafsir', 'some-hadith-ar'])
    expect(badgesOf({ meanings: true, mukhtasar: false, explained: 0, shownAr: 3573 })).toEqual(['no-tafsir', 'hadith-ar'])
    // Without al-Mukhtasar but with 90% of the hadiths: only what is missing.
    expect(badgesOf({ meanings: true, mukhtasar: false, explained: 3216, shownAr: 3573 })).toEqual(['no-tafsir'])
    expect(RULE_BADGES).toEqual(['full', 'no-tafsir', 'some-hadith-ar', 'hadith-ar'])
    expect([...BADGES]).toEqual(RULE_BADGES) // the web's order is the build's
  })
  it('the legend has one line for each badge the list shows, in the badges’ order', () => {
    expect(shownBadges(servedRows('ar'))).toEqual(BADGES.filter((b) => served.langs.some((l) => l.badges.includes(b))))
    expect(shownBadges([{ badges: ['hadith-ar'] }, { badges: ['no-tafsir', 'some-hadith-ar'] }])).toEqual(['no-tafsir', 'some-hadith-ar', 'hadith-ar'])
    expect(shownBadges([{ badges: ['full'] }])).toEqual(['full'])
    for (const l of SERVED) expect(l.badges, l.code).toEqual(served.langs.find((x) => x.code === l.code)?.badges)
  })
  // Italian al-Mukhtasar is counted since add-on 0072-add160 §أ1 (shown like the others); the Arabic one never is.
  it('the languages with hadiths are those the worker serves hadiths in; Arabic al-Mukhtasar is never counted', () => {
    for (const l of served.langs) expect(l.hadith.rows > 0, l.code).toBe((HADITH_LANGS as readonly string[]).includes(l.code))
    expect(served.langs.some((l) => typeof l.mukhtasar === 'string' && /arabic_mokhtasar/.test(l.mukhtasar))).toBe(false)
    expect(served.langs.find((l) => l.code === 'it')?.mukhtasar).toBe('italian_mokhtasar')
  })
  it('the Arabic-script languages, and N’Ko (add-on 0072-add60 §7), read right to left, from their own letters', () => {
    expect(served.langs.filter((l) => l.dir === 'rtl').map((l) => l.code).sort()).toEqual(['ar', 'fa', 'ku', 'nqo', 'ps', 'ug', 'ur'])
  })
  // Needs the full data (outside git) and the same ICU as the build (the names come from CLDR).
  it.skipIf(!fs.existsSync(path.join(ROOT, 'data/processed/meanings.jsonl')) || process.versions.icu !== served.icu)('rebuilding from the data gives the same file', async () => {
    const before = fs.readFileSync(path.join(ROOT, 'data/served-langs.json'), 'utf8')
    const { execFileSync } = await import('node:child_process')
    execFileSync('node', [path.join(ROOT, 'scripts/daily/served-langs-build.mjs')], { stdio: 'pipe' })
    expect(fs.readFileSync(path.join(ROOT, 'data/served-langs.json'), 'utf8')).toBe(before)
  }, 60_000)
  it('the web asks meaning.ts for every language it serves a meaning in', () => {
    expect([...ML].sort()).toEqual([...MEANING_LANGS].sort())
  })
  it('every alias belongs to a served language', () => {
    for (const code of Object.keys(aliases.aliases)) expect(codes, code).toContain(code)
    for (const code of codes) expect((aliases.aliases as Record<string, string[]>)[code]?.length ?? 0, code).toBeGreaterThan(0)
  })
})

describe('names and order', () => {
  it('line 1 in the language itself, line 2 in Arabic with the two corrections', () => {
    expect(nativeName('ar')).toBe('العربية')
    expect(nativeName('ur')).toBe('اردو')
    expect(nativeName('es')).toBe('Español')
    expect(nativeName('az')).toBe('Azərbaycan')
    expect(uiName('ur', 'ar')).toBe('الأردية')
    expect(uiName('ms', 'ar')).toBe('الملايوية')
    expect(uiName('fa', 'ar')).toBe('الفارسية')
    expect(englishName('fa')).toBe('Persian')
  })
  it('names come from the data (CLDR at build time), not from a browser that may lack the locale', () => {
    expect(nativeName('as')).toBe('অসমীয়া')
    expect(nativeName('ug')).toBe('ئۇيغۇرچە')
    expect(nativeName('ps')).toBe('پښتو')
    expect(uiName('as', 'ar')).toBe('الأسامية')
    expect(uiName('fa', 'fr')).toBe('Persan')
    for (const l of served.langs) for (const k of ['self', 'ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']) expect((l.names as Record<string, string>)[k], l.code + ' ' + k).toBeTruthy()
  })
  it('QuranEnc’s Kurdish is named as Central Kurdish, in the script of its text', () => {
    expect(nativeName('ku')).toBe('کوردیی ناوەندی')
    expect(contentDir('ku')).toBe('rtl')
  })
  it('the list is ordered by the Arabic name with Intl.Collator("ar"), and holds every served language', () => {
    const rows = servedRows('ar')
    expect(rows).toHaveLength(SERVED.length)
    const names = rows.map((r) => r.ui)
    expect(names).toEqual([...names].sort(new Intl.Collator('ar').compare))
    expect(names.slice(0, 3)).toEqual(['الأذربيجانية', 'الأردية', 'الأسامية'])
  })
  it('the device language is the first served one of navigator.languages', () => {
    expect(deviceLang(['hu-HU', 'ar-SA', 'en'])).toBe('ar')
    // Korean is served since add-on 0072-add216 §1 (korean_hamid)
    expect(deviceLang(['ko-KR', 'ar-SA', 'en'])).toBe('ko')
    // Italian is served since add-on 0072-add158 §1.6
    expect(deviceLang(['it-IT', 'ar-SA', 'en'])).toBe('it')
    expect(deviceLang(['zh-Hans-CN'])).toBe('zh')
    expect(deviceLang(['fil-PH'])).toBe('tl')
    expect(deviceLang(['hu', 'el'])).toBeNull()
    expect(deviceLang(['it', 'ru'])).toBe('it')
    // German is served since add-on 0072-add60 §7 (QuranEnc's german_rwwad), with the English interface.
    expect(deviceLang(['de-DE', 'it'])).toBe('de')
  })
})

describe('content language', () => {
  it('an interface language sets both (the ten, and the built later ones: Persian); any other served language goes with English', () => {
    expect(uiLangFor('ur')).toBe('ur')
    expect(uiLangFor('fa')).toBe('fa')
    expect(uiLangFor('ug')).toBe('en')
    expect(contentFor('ug', 'en')).toBe('ug')
    // the English interface keeps a served language chosen with it before (Persian chosen when it had no interface)
    expect(contentFor('fa', 'en')).toBe('fa')
    expect(contentFor('fa', 'fa')).toBe('fa')
    expect(contentFor('fa', 'ar')).toBe('ar') // the interface was changed elsewhere (?lang=ar): content follows
    expect(contentFor('fr', 'en')).toBe('en')
    expect(contentFor('xx', 'tr')).toBe('tr')
    expect(contentFor(undefined, 'ar')).toBe('ar')
  })
  it('direction: the data first, then the list', () => {
    expect(contentDir('fa')).toBe('rtl')
    expect(contentDir('ur')).toBe('rtl')
    expect(contentDir('tr')).toBe('ltr')
    expect(contentDir('zh')).toBe('ltr')
  })
})

describe('normalisation', () => {
  it('Arabic: no diacritics or tatweel, أ/إ/آ → ا, ة → ه, ى → ي, a leading «ال» dropped', () => {
    expect(normalizeName('العَرَبِيّـة')).toBe('عربيه')
    expect(normalizeName('الأُردية')).toBe('ارديه')
    expect(normalizeName('إنجليزي')).toBe('انجليزي')
    expect(normalizeName('آسامي')).toBe('اسامي')
    expect(normalizeName('فارسى')).toBe('فارسي')
    expect(normalizeName('الف')).toBe('الف') // a short word keeps its letters
  })
  it('only a bare ا+ل is the article: the «أل» of a name stays, so one language is one request text', () => {
    expect(normalizeName('ألماني')).toBe('الماني')
    expect(normalizeName('ألمانية')).toBe('المانيه')
    expect(normalizeName('الألمانية')).toBe('المانيه')
    expect(normalizeName('الأَلمانيّة')).toBe('المانيه') // marks go before the article is looked for
    expect(normalizeName('ألباني')).toBe('الباني')
    expect(normalizeName('الألبانية')).toBe('البانيه')
    expect(normalizeName('إلبي')).toBe('البي')
    expect(normalizeName('الأردية')).toBe('ارديه')
    expect(normalizeName('الْعربية')).toBe('عربيه')
    expect(searchWord('(الألمانية)')).toBe('المانيه')
    expect(typedArticle('الع')).toBe(true)
    expect(typedArticle('ألب')).toBe(false)
    expect(typedArticle('Bahasa الملايو')).toBe(true)
  })
  it('Latin: lower case, no accents; other scripts keep their signs', () => {
    expect(normalizeName('Español')).toBe('espanol')
    expect(normalizeName('  Français  ')).toBe('francais')
    expect(normalizeName('TÜRKÇE')).toBe('turkce')
    expect(normalizeName('हिन्दी')).toBe('हिन्दी')
    expect(searchWord('(kurmancî)')).toBe('kurmanci')
  })
  it('folding is idempotent (the server folds what the device normalised, and gets the same text)', () => {
    for (const s of ['عربي', 'Hmong', 'ارديه', 'الالمانيه', 'ألمانية', 'الألبانية', 'Bahasa Melayu']) expect(foldText(normalizeName(s))).toBe(normalizeName(s))
  })
})

describe('search', () => {
  it('the reply’s cases', () => {
    expect(top('عربي')).toBe('ar')
    expect(top('انقليزي')).toBe('en')
    expect(top('Farsi')).toBe('fa')
    expect(top('اردو')).toBe('ur')
    expect(top('ar')).toBe('ar')
    expect(searchLangs('Hmong', 'ar')).toEqual([])
  })
  it('more names people type, slips and codes', () => {
    expect(top('العربية')).toBe('ar')
    expect(top('Arabic')).toBe('ar')
    expect(top('الانجليزية')).toBe('en')
    expect(top('Englsh')).toBe('en') // one slip
    expect(top('انكلش')).toBe('en') // one slip in an alias
    expect(top('فارسی')).toBe('fa')
    expect(top('تركي')).toBe('tr')
    expect(top('اندونيسي')).toBe('id')
    expect(top('ملايو')).toBe('ms')
    expect(top('Tagalog')).toBe('tl')
    expect(top('Filipino')).toBe('tl')
    expect(top('Bahasa Melayu')).toBe('ms')
    expect(top('espanol')).toBe('es')
    expect(top('中文')).toBe('zh')
    expect(top('Kurdish')).toBe('ku')
    expect(top('fr')).toBe('fr')
    expect(top('Persian', 'en')).toBe('fa')
  })
  it('nothing for what is not a served language, nor a world language of the any-language layer (add-on 0072-add179 §1)', async () => {
    // the world languages' English and Arabic names arrive with the picker (served.ts loadWorldNames)
    await loadWorldNames()
    for (const q of ['Hmong', 'Klingon', 'qq', '١٢٣']) expect(searchLangs(q, 'ar'), q).toEqual([])
    // a language the model quality test listed is found by its own name and its Arabic name; one it did not, not at all
    for (const [q, c] of [['Ελληνικά', 'el'], ['اليونانية', 'el'], ['한국어', 'ko'], ['Zulu', 'zu']] as const)
      if (isWorldLang(c)) expect(searchLangs(q, 'ar')[0]?.row.code, q).toBe(c)
      else expect(searchLangs(q, 'ar'), q).toEqual([])
    // Russian and Italian are served since add-on 0072-add158 §1.6
    for (const [q, c] of [['Italiano', 'it'], ['Русский', 'ru'], ['إيطالي', 'it'], ['الروسية', 'ru']]) expect(searchLangs(q, 'ar')[0]?.row.code, q).toBe(c)
  })
  it('QuranEnc’s other languages (add-on 0072-add60 §7) are found by the names people type', () => {
    expect(top('Deutsch')).toBe('de')
    expect(top('ألماني')).toBe('de')
    expect(top('Swahili')).toBe('sw')
    expect(top('سواحيلي')).toBe('sw')
    expect(top('الصومالية')).toBe('so')
    expect(top('أمهري')).toBe('am')
    expect(top('Hausa')).toBe('ha')
    expect(top('يوروبا')).toBe('yo')
    expect(top('Português')).toBe('pt')
    expect(top('Kinyarwanda')).toBe('rw')
  })
  it('a name that begins with «أل» is not read as the article', () => {
    // «ألباني» was «باني», a part of «اسباني» and «ياباني»; now it is «الباني», Albanian itself since add-on 0072-add60
    // §7 (before it, one slip from «اسباني» at most)
    for (const q of ['ألباني', 'الألبانية']) {
      const r = searchLangs(q, 'ar')
      expect(r.map((h) => h.row.code), q).not.toContain('ja')
      expect(r[0]?.row.code, q).toBe('sq')
    }
    expect(top('أوزبكي')).toBe('uz')
    expect(top('الأوزبكية')).toBe('uz')
    expect(top('أذري')).toBe('az')
    expect(top('الأردية')).toBe('ur')
    expect(searchLangs('الأ', 'ar').map((h) => h.row.code)).toEqual(expect.arrayContaining(['ur', 'es', 'en']))
  })
  it('slips are forgiven only when nothing matches as written; «ال…» finds names while it is typed', () => {
    expect(searchLangs('عربي', 'ar').map((h) => h.row.code)).toEqual(['ar']) // not «صربي» (sr), one slip away
    expect(searchLangs('Englsh', 'ar')[0]).toMatchObject({ tier: 3, slips: 1 })
    expect(searchLangs('ال', 'ar').length).toBeGreaterThan(20)
    expect(searchLangs('الع', 'ar').map((h) => h.row.code)).toContain('ar')
  })
  it('each interface language’s own spelling-slip example finds English', () => {
    const examples = { ar: 'انقليزي', en: 'Englsh', ur: 'انقليزي', id: 'Inggrs', ms: 'Inggeri', tr: 'Ingilzce', fr: 'Anglai', es: 'Ingls', bn: 'ইংরেজী', hi: 'अंग्रेजी' } as const
    for (const [ui, q] of Object.entries(examples)) expect(searchLangs(q, ui as 'ar')[0]?.row.code, ui).toBe('en')
  })
  it('a two-letter query finds only a whole code or a name that begins with it', () => {
    const r = searchLangs('ar', 'ar').map((h) => h.row.code)
    expect(r[0]).toBe('ar')
    expect(r).not.toContain('fa') // «Farsi» holds «ar», but does not begin with it
  })
  it('the matching word is highlighted whole, as on the board', () => {
    expect(highlightWords('العربية', 'عربي')).toEqual([{ text: 'العربية', mark: true }])
    expect(highlightWords('Arabic', 'عربي')).toEqual([{ text: 'Arabic', mark: false }])
    expect(highlightWords('Bahasa Melayu', 'melayu').filter((p) => p.mark).map((p) => p.text)).toEqual(['Melayu'])
    expect(highlightOrWhole('English', 'انقليزي', true)).toEqual([{ text: 'English', mark: true }])
  })
})

describe('request text', () => {
  it('2 to 40 characters, letters and spaces only', () => {
    expect(validRequest('hmong')).toBe(true)
    expect(validRequest('هوسا')).toBe(true)
    expect(validRequest('बोडो')).toBe(true) // a vowel sign is part of the word
    expect(validRequest('a')).toBe(false)
    expect(validRequest('x'.repeat(41))).toBe(false)
    expect(validRequest('x'.repeat(40))).toBe(true)
    expect(validRequest('hmong 2')).toBe(false)
    expect(validRequest('hm-ong')).toBe(false)
    expect(validRequest('<b>')).toBe(false)
    expect(validRequest(' hmong')).toBe(false)
  })
})
