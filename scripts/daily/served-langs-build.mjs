// The languages «مسلم» serves content in, and the badges of each (reply 0033 §أ1; the rule of reply 0033-add2 §2),
// computed from the data next is built from, never from a list on a board:
//   ar   the original texts: the Quran (quran.jsonl), al-Muyassar and al-Saʿdi beside it, HadeethEnc's Arabic rows
//        with their explanation;
//   en   Sahih International beside the Quran (quran.jsonl text_en, source أ) and HadeethEnc's English rows;
//   the rest: a human translation of the meanings in data/processed/meanings.jsonl (what worker/src/meaning.ts
//        serves: QuranEnc's 27 keys, source ط, and the Ayat archive's Bengali and Malay, source أ), and in
//        meanings-add60.jsonl (QuranEnc's 28 other languages, add-on 0072-add60 §7) when it is there.
// For each: the meanings (rows, source), al-Mukhtasar as QuranEnc serves it (its *_mokhtasar keys in
// data/raw/quranenc-mokhtasar, with all 114 suras fetched; Arabic is stored and never shown, so it does not count:
// worker/src/mukhtasar.ts; Italian is shown since add-on 0072-add160 §أ1), and HadeethEnc's rows in that language (data/processed/hadith.jsonl and
// hadith_weak.jsonl, both loaded on next and shown: the weak with their badge) with how many carry an explanation, and
// how many of those are hadiths shown in Arabic (the Arabic rows of the same two files): `of_arabic`, and its share of
// the Arabic rows, `percent`. Then the badges (scripts/daily/served-langs-rule.mjs; reply 0033-add2 §2), which say
// what is missing:
//   «كامل»                   (full)            meanings, al-Mukhtasar, and hadiths with their explanation for 90% or
//                                              more of the hadiths shown in Arabic (Arabic: the originals); alone;
//   «بدون تفسير مترجم»       (no-tafsir)       no al-Mukhtasar in that language;
//   «بعض الأحاديث بالعربية»  (some-hadith-ar)  hadiths with their explanation for less than 90%, and more than none;
//   «الأحاديث بالعربية»      (hadith-ar)       no hadith with its explanation in that language.
// Also the direction of the content's script, read from the meanings' own letters (Kurdish in QuranEnc is Central
// Kurdish in Arabic script, though CLDR's «ku» is Kurmanji in Latin letters: its own name is read under «ckb»), and
// each language's names from Intl.DisplayNames (CLDR, Node's full ICU): in itself, and in the ten interface languages.
// They are written here rather than asked of the browser, because a browser with trimmed locale data (Chrome has no
// Assamese, Uyghur or Pashto display names) answers in its own default language instead: «الأسامية» as Assamese's
// own name.
//   node scripts/daily/served-langs-build.mjs      → data/served-langs.json (tracked; checked in worker/test)
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { BADGES, badgesOf, hadithPercent } from './served-langs-rule.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x) => path.join(ROOT, ...x)
// PROCESSED_DIR=<dir> reads the processed files from another checkout's data/processed (a worktree has none).
const PROC = (f) => (process.env.PROCESSED_DIR ? path.join(path.resolve(process.env.PROCESSED_DIR), f) : P('data/processed', f))
const QURAN = PROC('quran.jsonl')
const MEANINGS = PROC('meanings.jsonl')
const MEANINGS_ADD60 = PROC('meanings-add60.jsonl')
// Russian and Italian (add-on 0072-add158 §1.6: QuranEnc's keys outside /translations/list, taken as they are)
const MEANINGS_ADD158 = PROC('meanings-add158.jsonl')
// the seven of the 16 with the English interface that had none (add-on 0072-add216 §1: QuranEnc's keys outside the list)
const MEANINGS_ADD216 = PROC('meanings-add216.jsonl')
const HADITH = PROC('hadith.jsonl')
const HADITH_WEAK = PROC('hadith_weak.jsonl')
// HadeethEnc's six of the 16 (add-on 0072-add216 §1), built apart (hadeethenc-build.mjs --add216); read when present
// and the eleven served languages of add-on 0072-add269 (hadeethenc-build.mjs --add269), the same way
const HADITH_216 = [PROC('hadith-add216.jsonl'), PROC('hadith_weak-add216.jsonl'), PROC('hadith-add269.jsonl'), PROC('hadith_weak-add269.jsonl')].filter((f) => fs.existsSync(f))
const MOKHTASAR = P('data/raw/quranenc-mokhtasar')
const OUT = P('data/served-langs.json')

for (const f of [QURAN, MEANINGS, HADITH, HADITH_WEAK, path.join(MOKHTASAR, 'MANIFEST.json')])
  if (!fs.existsSync(f)) throw new Error(`${path.relative(ROOT, f)} is missing (run the ingest first)`)

// The key prefix → language code, as scripts/ingest/quranenc-mokhtasar-build.mjs stores them.
const MOKHTASAR_LANG = {
  arabic: 'ar', french: 'fr', spanish: 'es', italian: 'it', bosnian: 'bs', turkish: 'tr', azeri: 'az', serbian: 'sr', uzbek: 'uz', kyrgyz: 'ky',
  indonesian: 'id', tagalog: 'tl', chinese: 'zh', uyghur: 'ug', japanese: 'ja', vietnamese: 'vi', thai: 'th', khmer: 'km', persian: 'fa',
  kurdish: 'ku', pashto: 'ps', hindi: 'hi', bengali: 'bn', telugu: 'te', malayalam: 'ml', assamese: 'as', tamil: 'ta', sinhalese: 'si', fulani: 'ff',
}
// Stored, never served (worker/src/mukhtasar.ts NOT_SHOWN). Italian is served since add-on 0072-add160 §أ1.
const MOKHTASAR_NOT_SHOWN = new Set(['ar'])

async function* lines(file) {
  const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })
  for await (const l of rl) if (l.trim()) yield JSON.parse(l)
}

// Strong letters of the Arabic script (Arabic, Persian, Urdu, Pashto, Uyghur, Kurdish) against any other letter; and
// of N'Ko (QuranEnc's Bambara in N'Ko letters, add-on 0072-add60 §7), also written right to left.
const ARABIC_SCRIPT = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/gu
const NKO_SCRIPT = /[߀-߿]/gu
const ANY_LETTER = /\p{L}/gu
const scriptOf = (texts) => {
  let arab = 0
  let nko = 0
  let all = 0
  for (const t of texts) {
    arab += (t.match(ARABIC_SCRIPT) ?? []).length
    nko += (t.match(NKO_SCRIPT) ?? []).length
    all += (t.match(ANY_LETTER) ?? []).length
  }
  return all && arab / all > 0.5 ? 'Arab' : all && nko / all > 0.5 ? 'Nkoo' : 'other'
}

// 1. The Quran, its two tafsirs and Sahih International (source أ).
const quran = { ayat: 0, text: 0, en: 0, muyassar: 0, saadi: 0 }
const sampleEn = []
for await (const r of lines(QURAN)) {
  if (r.kind !== 'ayah') continue
  quran.ayat++
  if (String(r.text ?? '').trim()) quran.text++
  if (String(r.text_en ?? '').trim()) {
    quran.en++
    if (sampleEn.length < 50) sampleEn.push(r.text_en)
  }
  if (String(r.muyassar ?? '').trim()) quran.muyassar++
  if (String(r.saadi ?? '').trim()) quran.saadi++
}
if (quran.ayat !== 6236) throw new Error(`quran.jsonl has ${quran.ayat} ayat, not 6236`)

// 2. The human translations of the meanings (what ayah_translations holds on next).
const meanings = new Map() // lang → { rows, source_key, translator, version, sample: [] }
for await (const r of (async function* () {
  yield* lines(MEANINGS)
  if (fs.existsSync(MEANINGS_ADD60)) yield* lines(MEANINGS_ADD60)
  if (fs.existsSync(MEANINGS_ADD158)) yield* lines(MEANINGS_ADD158)
  if (fs.existsSync(MEANINGS_ADD216)) yield* lines(MEANINGS_ADD216)
})()) {
  if (!String(r.text ?? '').trim()) continue
  const m = meanings.get(r.lang) ?? { rows: 0, source_key: r.source_key ?? null, translator: r.translator ?? null, version: r.version ?? null, sample: [] }
  m.rows++
  if (m.sample.length < 50) m.sample.push(r.text)
  meanings.set(r.lang, m)
}

// 3. Al-Mukhtasar as QuranEnc serves it: every key with its 114 suras fetched, minus those never shown.
const manifest = JSON.parse(fs.readFileSync(path.join(MOKHTASAR, 'MANIFEST.json'), 'utf8'))
const mukhtasar = new Map() // lang → key
for (const key of Object.keys(manifest.keys)) {
  const lang = MOKHTASAR_LANG[key.replace(/_mokhtasar$/, '')]
  if (!lang) throw new Error(`no language for ${key}`)
  if (MOKHTASAR_NOT_SHOWN.has(lang)) continue
  const dir = path.join(MOKHTASAR, key)
  const suras = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^\d{1,3}\.json$/.test(f)).length : 0
  if (suras !== 114) throw new Error(`${key}: ${suras} suras fetched, not 114`)
  mukhtasar.set(lang, key)
}

// 4. HadeethEnc rows per language (both files: what load-hadith.mjs loads on next), how many carry an explanation,
// and which ids those are; the hadiths shown in Arabic are the Arabic rows.
const hadith = new Map() // lang → { rows, explained, ids: Set of the ids with an explanation }
for (const file of [HADITH, HADITH_WEAK, ...HADITH_216])
  for await (const r of lines(file)) {
    const h = hadith.get(r.lang) ?? { rows: 0, explained: 0, ids: new Set() }
    h.rows++
    if (String(r.explanation ?? '').trim()) {
      h.explained++
      h.ids.add(String(r.id))
    }
    hadith.set(r.lang, h)
  }
const shownAr = new Set()
for (const file of [HADITH, HADITH_WEAK]) for await (const r of lines(file)) if (r.lang === 'ar') shownAr.add(String(r.id))
if (!shownAr.size) throw new Error('no Arabic hadith rows')

// Names by Intl.DisplayNames, only from a locale that really resolves to that language (never a fallback locale).
const UI = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']
// Where CLDR has no name (add-on 0072-add60 §7): Afar's and Mossi's own names are their English ones (CLDR has no locale
// for either), and Maguindanao, which CLDR does not name at all, takes the name in QuranEnc's own title of its
// translation in each interface language (data/raw/quranenc/list-{lang}.json: «الترجمة الفلبينية (المجندناو)»).
// And three Arabic names as QuranEnc's Arabic titles write them, where CLDR's would mislead: Afar «العفرية» (CLDR's
// «الأفارية» reads as Avar), Kirundi «الكيروندية» (CLDR «الرندي»), and N'Ko «الإنكو» (QuranEnc's Bambara in N'Ko letters).
const SELF_AS_ENGLISH = new Set(['aa', 'mos'])
const QURANENC_NAMES = {
  aa: { ar: 'العفرية' },
  rn: { ar: 'الكيروندية' },
  nqo: { ar: 'الإنكو' },
  mdh: { self: 'Maguindanaon', ar: 'المجندناو', en: 'Maguindanaon', ur: 'مجندناو', id: 'Maguindanao', ms: 'Maguindanaon', tr: 'Mecindanao', fr: 'maguindanaon', es: 'magindánao', bn: 'মিন্দানাও', hi: 'मगिंदनाओ' },
  // add-on 0072-add216 §1: the seven with QuranEnc's keys outside the list. CLDR has no Dagbani or Iranun, Yao in two
  // of the ten, and no own name of Circassian or Yao; the own names and the Arabic ones as the sources write them
  // (shared/world-langs.json, from IslamHouse's directory), the rest CLDR's where it has them.
  dag: { self: 'Dagbanli', ar: 'الدغبانية', en: 'Dagbani', ur: 'داگبانی', id: 'Dagbani', ms: 'Dagbani', tr: 'Dagbani', fr: 'dagbani', es: 'dagbani', bn: 'ডাগবানি', hi: 'दगबानी' },
  ilp: { self: 'Iranun', ar: 'الإيرانونية', en: 'Iranun', ur: 'ایرانون', id: 'Iranun', ms: 'Iranun', tr: 'Iranun', fr: 'iranun', es: 'iranun', bn: 'ইরানুন', hi: 'इरानुन' },
  kbd: { self: 'Адыгэбзэ', ar: 'الشركسية', en: 'Circassian' },
  lg: { ar: 'اللوغندية' },
  luy: { ar: 'اللوهيا' },
  yao: { self: 'Ciyaawo', ar: 'الياؤو', ur: 'یاؤ', ms: 'Yao' },
}
const nameIn = (locale, code) => {
  const given = QURANENC_NAMES[code]?.[locale === code ? 'self' : locale]
  if (given) return given
  if (locale === code && SELF_AS_ENGLISH.has(code)) return nameIn('en', code)
  const dn = new Intl.DisplayNames([locale], { type: 'language', fallback: 'none' })
  const got = dn.resolvedOptions().locale.split('-')[0]
  if (got !== locale.split('-')[0] && !(locale === 'tl' && got === 'fil')) throw new Error(`no ${locale} names in this ICU (${got})`)
  const n = dn.of(code)
  if (!n) throw new Error(`no name for ${code} in ${locale}`)
  return n
}

// 5. Every language with content, and its badges.
const codes = ['ar', 'en', ...[...meanings.keys()].filter((c) => c !== 'ar' && c !== 'en')]
const langs = []
for (const code of codes) {
  const h = hadith.get(code) ?? { rows: 0, explained: 0, ids: new Set() }
  const ofArabic = [...h.ids].filter((id) => shownAr.has(id)).length
  let m
  if (code === 'ar') m = { rows: quran.text, source: 'quran.ksu.edu.sa (أ): the Quran, al-Muyassar and al-Saʿdi', script: 'Arab' }
  else if (code === 'en') m = { rows: quran.en, source: 'quran.ksu.edu.sa (أ): Sahih International', script: scriptOf(sampleEn) }
  else {
    const x = meanings.get(code)
    m = { rows: x.rows, source: x.source_key ? `quranenc.com (ط): ${x.source_key} v${x.version}` : `quran.ksu.edu.sa (أ): ${x.translator}`, script: scriptOf(x.sample) }
  }
  const hasMeanings = code === 'ar' ? quran.text === 6236 && quran.muyassar > 0 && quran.saadi > 0 : m.rows > 0
  const hasMukhtasar = code === 'ar' ? true : mukhtasar.has(code)
  const badges = badgesOf({ meanings: hasMeanings, mukhtasar: hasMukhtasar, explained: ofArabic, shownAr: shownAr.size })
  const self = code === 'ku' && m.script === 'Arab' ? 'ckb' : code
  langs.push({
    code,
    ...(self !== code ? { names_as: self } : {}),
    names: { self: nameIn(self, self), ...Object.fromEntries(UI.map((u) => [u, nameIn(u, code)])) },
    dir: m.script === 'Arab' || m.script === 'Nkoo' ? 'rtl' : 'ltr',
    badges,
    meanings: { rows: m.rows, source: m.source },
    mukhtasar: code === 'ar' ? 'the original (al-Muyassar and al-Saʿdi)' : (mukhtasar.get(code) ?? null),
    hadith: { rows: h.rows, explained: h.explained, of_arabic: ofArabic, percent: hadithPercent(ofArabic, shownAr.size) },
  })
}

const out = {
  icu: process.versions.icu,
  _about:
    'The languages next serves content in (reply 0033 §أ1), built by scripts/daily/served-langs-build.mjs from data/processed/quran.jsonl, meanings.jsonl, hadith.jsonl, hadith_weak.jsonl and data/raw/quranenc-mokhtasar; checked in worker/test/lang-picker.test.ts. badges (reply 0033-add2 §2, scripts/daily/served-langs-rule.mjs), saying what is missing: «full» = «كامل» (meanings, al-Mukhtasar, and hadiths with their explanation for 90% or more of the hadiths shown in Arabic; Arabic: the originals; alone), «no-tafsir» = «بدون تفسير مترجم» (no al-Mukhtasar), «some-hadith-ar» = «بعض الأحاديث بالعربية» (hadiths with their explanation for less than 90% of those shown in Arabic, and more than none), «hadith-ar» = «الأحاديث بالعربية» (none). hadith: rows and explained in that language; of_arabic, the explained rows whose hadith is shown in Arabic; percent, of_arabic over hadith_shown_ar.',
  quran: { ayat: quran.ayat, sahih_international: quran.en, muyassar: quran.muyassar, saadi: quran.saadi },
  hadith_shown_ar: shownAr.size,
  langs,
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n')
console.log(`${langs.length} languages → ${path.relative(ROOT, OUT)}; hadiths shown in Arabic: ${shownAr.size}`)
for (const b of BADGES) console.log(`${b}: ${langs.filter((l) => l.badges.includes(b)).map((l) => l.code).join(', ') || '—'}`)
console.log('| lang | badges | hadith rows | explained | of the Arabic | percent |')
for (const l of langs) console.log(`| ${l.code} | ${l.badges.join(' + ')} | ${l.hadith.rows} | ${l.hadith.explained} | ${l.hadith.of_arabic} | ${l.hadith.percent}% |`)
