// Level gate without a model (CLAUDE.md §5 step 3) and the disputed-topics list (rule 11).
//
// Languages (decision 29 of 1.3, item A8): each rule of config/gate.json holds phrases for Arabic and English, checked on
// every question as before (the same normalization, phrase for phrase), and for each other language of the registry,
// checked only when the reader's language (`lang`) is that language. A wrong match only refers the reader; it never
// makes an answer.
//
// How a language's phrases match (`gateNorm`):
//   - Latin letters: lowercase, accents and marks dropped (é→e, ş→s, ı→i, ọ→o, ɗ→d), so «Mon mari» and «mon mári»
//     match alike; Vietnamese keeps its marks (in it they tell words apart: «vợ tôi» "my wife", «vô tội» "innocent").
//   - Cyrillic: lowercase; ё→е, and the Uzbek letters ў қ ғ ҳ → у к г х, as they are often typed without them.
//   - Arabic script (ur, fa, ps, ku): the Arabic normalization (normalizeArabic: harakat, alef forms, ى and ة), then
//     their own letters: ی ې ۍ ێ ے ئ → ي (Urdu «لیے» and «لئے» alike), ک → ك, ہ ھ ە ۀ ۃ → ه, ګ → گ, ۆ → و, ڕ → ر, ڵ → ل; the zero-width non-joiner
//     (Persian «می‌خواهم») becomes a space.
//   - Devanagari and Bengali: the nukta dropped (ज़ = ज); Malayalam: the atomic chillu letters as base + virama; the
//     zero-width joiners dropped. Ethiopic: the letters that sound alike written one way (ሐ ኀ → ሀ, ሠ → ሰ, ዐ → አ, ፀ → ጸ).
//   - Words: everything that is not a letter, mark or digit is a space; a phrase matches as whole words.
//   - Chinese, Japanese and Thai are written without spaces between words: there a phrase matches as a substring of the
//     question with spaces and punctuation removed (and Japanese is NFKC-folded: half-width kana, full-width Latin).
//   - A word written «*mem» matches any word ending so (Turkish «ertelemem caiz mi», Uzbek «қилишим жоизми»: the
//     person is in the suffix).
//   - A phrase may hold « … »: its parts must come in order, with at most six words (thirty characters in the three
//     languages above) between them («ฉัน … ได้ไหม»: "may I … ?").
//   - `neutral` (gate.json): per language, ordinary phrases removed from the question before matching, where they would
//     otherwise hold a gate phrase («darf ich fragen», «bolehkah saya bertanya»: "may I ask"); no phrase and no gap
//     spans the place one was removed from.
import { normalizeArabic, tokenize } from './lib/normalize.ts'

/** general: a rule that stops a question asking a ruling in general, skipped with the fix «level» (src/fixes.ts).
 *  Any other key is a language of the registry with its phrases. */
export type GateRule = { level: 'C' | 'D'; why: string; rule?: string; ar: string[]; en: string[]; general?: boolean } & {
  [lang: string]: unknown
}
export type GateHit = { level: 'C' | 'D'; why: string }
/** Per language: phrases removed from the question before its own phrases are matched. */
export type GateNeutral = Record<string, string[] | undefined>

const norm = (s: string) => ` ${tokenize(s).join(' ')} `

/** Written without spaces between words: phrases match as substrings. */
export const GATE_SUBSTRING_LANGS: ReadonlySet<string> = new Set(['zh', 'ja', 'th'])
const ARABIC_SCRIPT = new Set(['ur', 'fa', 'ps', 'ku'])
const CYRILLIC = new Set(['ru', 'uz'])
const KEEP_MARKS = new Set(['vi'])
const LATIN = new Set(['id', 'ms', 'tr', 'fr', 'es', 'sw', 'ha', 'de', 'bs', 'so', 'yo', 'tl', 'vi', 'pt', 'it', 'az'])
const GAP = '…'

const LATIN_EXTRA: Record<string, string> = { ı: 'i', đ: 'd', ɗ: 'd', ƙ: 'k', ɓ: 'b', ƴ: 'y', ø: 'o', ł: 'l' }
const ARABIC_EXTRA: Record<string, string> = {
  'ی': 'ي', 'ې': 'ي', 'ۍ': 'ي', 'ێ': 'ي', 'ے': 'ي', 'ۓ': 'ي', 'ئ': 'ي',
  'ک': 'ك', 'ڪ': 'ك',
  'ہ': 'ه', 'ھ': 'ه', 'ە': 'ه', 'ۀ': 'ه', 'ۃ': 'ه',
  'ګ': 'گ', 'ۆ': 'و', 'ۇ': 'و', 'ۉ': 'و', 'ڕ': 'ر', 'ڵ': 'ل',
}
const CYRILLIC_EXTRA: Record<string, string> = { ё: 'е', ў: 'у', қ: 'к', ғ: 'г', ҳ: 'х' }
const CHILLU: Record<string, string> = { 'ൺ': 'ണ്', 'ൻ': 'ന്', 'ർ': 'ര്', 'ൽ': 'ല്', 'ൾ': 'ള്', 'ൿ': 'ക്' }
// Ethiopic letters that sound alike, each series (seven or eight orders) onto the one usually typed.
const ETHIOPIC_SERIES: [number, number][] = [
  [0x1210, 0x1200], // ሐ → ሀ
  [0x1280, 0x1200], // ኀ → ሀ
  [0x1220, 0x1230], // ሠ → ሰ
  [0x12d0, 0x12a0], // ዐ → አ
  [0x1340, 0x1338], // ፀ → ጸ
]
const ethiopic = (s: string) =>
  s.replace(/[ሀ-፿]/g, (c) => {
    const cp = c.codePointAt(0)!
    for (const [from, to] of ETHIOPIC_SERIES) if (cp >= from && cp < from + 8) return String.fromCodePoint(to + cp - from)
    return c
  })
const mapChars = (s: string, m: Record<string, string>) => s.replace(/./gu, (c) => m[c] ?? c)

/** The question (or a phrase) as the language's phrases are matched: letters folded as described above, then words
 *  separated by single spaces (no spaces at all in Chinese, Japanese and Thai). */
export function gateNorm(s: string, lang: string): string {
  let t = s.normalize('NFKC')
  if (ARABIC_SCRIPT.has(lang)) t = mapChars(normalizeArabic(t.replace(/‌/g, ' ')), ARABIC_EXTRA)
  t = t.toLowerCase()
  if (CYRILLIC.has(lang)) t = mapChars(t, CYRILLIC_EXTRA)
  if (LATIN.has(lang) && !KEEP_MARKS.has(lang)) t = mapChars(t.normalize('NFD').replace(/\p{M}/gu, ''), LATIN_EXTRA).normalize('NFC')
  if (lang === 'hi' || lang === 'bn') t = t.normalize('NFC').replace(/[़়]/g, '')
  if (lang === 'ml') t = mapChars(t, CHILLU)
  if (lang === 'am') t = ethiopic(t)
  t = t.replace(/[​-‍⁠﻿]/g, '')
  return GATE_SUBSTRING_LANGS.has(lang)
    ? t.replace(/[^\p{L}\p{M}\p{N}]+/gu, '')
    : t.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A part of a phrase as a regular expression: its words normalized for the language; a word written «*mem» (outside
 *  the substring languages) is any word ending so. */
function partRe(part: string, lang: string): string {
  if (GATE_SUBSTRING_LANGS.has(lang) || !part.includes('*')) return escapeRe(gateNorm(part, lang))
  return part
    .trim()
    .split(/\s+/)
    .map((w) => (w.startsWith('*') ? `[^\\s|]*${escapeRe(gateNorm(w.slice(1), lang))}` : escapeRe(gateNorm(w, lang))))
    .filter((w) => w && w !== '[^\\s|]*')
    .join(' ')
}

/** Whether a phrase of `lang` occurs in the question `nq` (already gateNorm'ed, with spaces around it outside the
 *  substring languages). */
function phraseIn(nq: string, phrase: string, lang: string): boolean {
  const sub = GATE_SUBSTRING_LANGS.has(lang)
  if (!phrase.includes(GAP) && !phrase.includes('*')) {
    const np = gateNorm(phrase, lang)
    return !!np && (sub ? nq.includes(np) : nq.includes(` ${np} `))
  }
  const parts = phrase.split(GAP).map((p) => partRe(p, lang)).filter(Boolean)
  if (!parts.length) return false
  const re = sub ? new RegExp(parts.join('[^|]{0,30}?'), 'u') : new RegExp(` ${parts.join(' (?:[^\\s|]+ ){0,6}?')} `, 'u')
  return re.test(nq)
}

/** The reader's language as the gate reads it: its own phrases after the neutral ones are taken out. */
function questionFor(q: string, lang: string, neutral: GateNeutral): string {
  const sub = GATE_SUBSTRING_LANGS.has(lang)
  let nq = sub ? gateNorm(q, lang) : ` ${gateNorm(q, lang)} `
  for (const n of neutral[lang] ?? []) {
    const nn = gateNorm(n, lang)
    if (!nn) continue
    nq = sub ? nq.split(nn).join('|') : nq.split(` ${nn} `).join(' | ')
  }
  return nq
}

/** First rule (in file order) with a phrase that occurs as whole words in the question: its Arabic and English phrases
 *  always, and those of the reader's language `lang` (any other language of the registry). With `personalOnly` (the
 *  fix «level», reply 0071 §2.4) the rules marked general are skipped. */
export function gate(q: string, rules: GateRule[], personalOnly = false, lang?: string, neutral: GateNeutral = {}): GateHit | null {
  const nq = norm(q)
  const own = lang && lang !== 'ar' && lang !== 'en' ? lang : null
  const lq = own ? questionFor(q, own, neutral) : ''
  for (const r of rules) {
    if (personalOnly && r.general) continue
    for (const p of [...r.ar, ...r.en]) {
      const np = tokenize(p).join(' ')
      if (np && nq.includes(` ${np} `)) return { level: r.level, why: r.why }
    }
    const list = own ? r[own] : undefined
    if (Array.isArray(list)) for (const p of list) if (typeof p === 'string' && phraseIn(lq, p, own!)) return { level: r.level, why: r.why }
  }
  return null
}

/** True when the question names a topic the Sharia reviewer listed as disputed. */
export function isDisputedTopic(q: string, topics: string[]): boolean {
  const nq = norm(q)
  return topics.some((t) => {
    const nt = tokenize(t).join(' ')
    return nt.length > 0 && nq.includes(` ${nt} `)
  })
}
