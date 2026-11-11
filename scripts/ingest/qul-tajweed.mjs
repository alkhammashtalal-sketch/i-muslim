// The tajweed colours and the word-by-word meanings of the word sheet (add-ons 0072-add65 §3-§4, 0072-add66), from
// QUL's data in data/sources/qul (scripts/ingest/qul-fetch.mjs), laid on the King Fahd Complex's Uthmanic Hafs text
// (web/public/uthmani/hafs.json, scripts/ingest/qurancomplex-uthmani.mjs), which is never changed.
//
//   node scripts/ingest/qul-tajweed.mjs [--if-raw] [--report <file.json>]
//   (--if-raw, run by web's build scripts: does nothing when data/sources/qul or the Hafs file is absent; the word sheet
//    then shows the word without colours and without a meaning.)
//
// The letter test (add65 §4, and the coordinator's rule: «map the tajweed rule spans onto the Complex's words only if
// the letters agree word by word»):
//  - QUL's ayah is split at its spaces (its closing ayah number left out) and compared with the Complex's words of the
//    same ayah, one by one. A word is «exact» when its code points are the Complex's; its letters «agree» when the two
//    are the same once the marks (\p{M}: harakat, sukun, shadda, tanween, small letters drawn above or below, waqf
//    marks), the tatweel, the format characters (ZWNJ) and the rub' mark «۞» (kept apart by the Complex) are left out.
//  - An ayah ships only if it has the Complex's number of words and the letters of every word agree. Otherwise none of
//    it ships: no ayah is coloured in part.
//  - A rule's span is laid on the Complex's word by letters: each letter with the marks that follow it is one unit, in
//    QUL's word and in the Complex's, the same units in the same order since the letters agree; a unit takes the rule
//    of its letter, or of a mark it carries. The output keeps only offsets into the Complex's own word, never QUL's text.
//  - The meanings of the words ship for an ayah under the same test on QUL's word split (each word's text_qpc_hafs).
//
// Output (outside git, CLAUDE.md §7: no full source text in the repository; built before each build):
//   web/public/qul/tajweed/<sura>.json  { s, a: { "<aya>": [[word, start, end, rule], …] } } (only ayat that passed)
//   web/public/qul/wbw/<lang>/<sura>.json  { s, a: { "<aya>": ["meaning", …] } } (only ayat that passed)
//   web/public/qul/index.json (in git): the sources, the hashes in the files' URLs, and the counts.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
function rawDir() {
  const here = path.join(ROOT, 'data/sources/qul')
  if (fs.existsSync(here)) return here
  try {
    const common = execFileSync('git', ['-C', ROOT, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()
    const main = path.join(path.dirname(common), 'data/sources/qul')
    if (fs.existsSync(main)) return main
  } catch {
    // not a git checkout
  }
  return here
}
export const RAW = rawDir()
export const OUT = path.join(ROOT, 'web/public/qul')
const HAFS = path.join(ROOT, 'web/public/uthmani/hafs.json')
const RULES = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/quran/tajweed-rules.json'), 'utf8')).rules
export const WBW_LANGS = ['en', 'ur', 'bn', 'fr', 'id', 'tr', 'hi']
/** QUL's tajweed text this build lays on the Complex's words. QUL's API has two: `text_qpc_hafs_tajweed` (resource 87),
 *  whose letters agree with the Complex's in 6,233 ayat but whose tags are wrong in thousands of places (a madd on a
 *  voweled waw or ya 4,575 times in 2,896 ayat: «يَوۡمِ» 1:4, the «وَ» of «وَإِيَّاكَ» 1:5 as «مدّ لازم»; «أَنۡعَمۡتَ» 1:7 as
 *  an idgham), and `text_uthmani_tajweed`, with none of those, whose letters agree in 3,668 ayat (it writes a final ya
 *  as «ى» where the Complex writes «ي»). A wrong rule's name teaches a mistake, so the second ships, under the same
 *  letter test (docs/sources-quran-reader.md; a question to Talal on the ya). */
export const TAJWEED_FIELD = process.env.QUL_TAJWEED_FIELD || 'text_uthmani_tajweed'
export const TAJWEED_SOURCES = {
  text_qpc_hafs_tajweed: { resource: 87, name: 'QPC Hafs Tajweed', url: 'https://qul.tarteel.ai/resources/quran-script/87' },
  text_uthmani_tajweed: { resource: null, name: 'Uthmani tajweed (QUL verse field text_uthmani_tajweed; rules as in QUL lib/tajweed_rules.rb)', url: 'https://github.com/TarteelAI/quranic-universal-library/blob/main/lib/tajweed_rules.rb' },
}
export const WBW_RESOURCES = { en: 92, ur: 93, bn: 94, fr: 95, id: 96, tr: 99, hi: 44 }
/** Each resource's name as its QUL page gives it (read 12 November 2026, relay/w1/0072-review-queue/wbw-1.3/README.md),
 *  for the credit by name on «المصادر والشكر» (data/sources.json, qul `resources`; add-on 0072-add64 §2). */
export const WBW_NAMES = { en: 'English Word by Word Translation', ur: 'Urdu wbw translation', bn: 'Bengali wbw translation', fr: 'French wbw translation', id: 'Indonesian wbw translation', tr: 'Turkish wbw translation', hi: 'Hindi wbw translation' }
/** QUL's other word-by-word resources in the app's 32 languages, and why none is built (decision 24 of 1.3: a resource
 *  whose page states a restriction is left out; Persian and Tamil come from Quran Foundation, worker/src/qf-wbw.ts). */
export const WBW_LEFT_OUT = {
  ru: { resource: 97, why: 'its page: «Permission is required to use this translation. Contact Quran Academy»' },
  de: { resource: 472, why: 'QUL\'s list: «This resource is © copyrighted.» (Frank Bubenheim and Nadeem), and no copyright information' },
  fa: { resource: 91, why: 'Persian comes from Quran Foundation (decisions 9 and 24 of 1.3)' },
  ta: { resource: 98, why: 'Tamil comes from Quran Foundation (decisions 9 and 24 of 1.3)' },
}

/** The encoding differences allowed in the match: each a named entry, applied to both texts alike, each a known way of
 *  writing the same letter or sign with nothing different in what is read (add-ons 0072-add72 §1 and 0072-add75 §2).
 *  All approved: the first two by add72 §1, the other eleven by add-on 0072-add77 §1 (the coordinator, 1 November), from
 *  the table of every differing pair in the ayat left plain (relay/w1/0072-review-queue/tajweed-diff-pairs.md); 5,940 of
 *  6,236 ayat coloured, and the 296 with a read mark, a letter or a word split of their own stay plain. A difference no entry covers leaves
 *  the ayah in the Complex's letters without colours. The text shown is always the Complex's; these only decide whether
 *  QUL's colour positions can be laid on it. */
export const EQUIVALENCES = [
  { id: 'open-tanween-forms', status: 'approved', what: 'open tanween: QUL U+065E/0657/0656, the Complex U+08F1/08F0/08F2', map: { '\u065E': '\u08F1', '\u0657': '\u08F0', '\u0656': '\u08F2' } },
  { id: 'final-ya', status: 'approved', what: 'the final ya: ى (U+0649) and ي (U+064A), drawn by the Complex without dots', finalMap: { '\u0649': '\u064A' } },
  { id: 'unicode-canonical', status: 'approved', what: 'canonically equivalent sequences (ئ and ي + U+0654; the order of stacked marks, e.g. kasra and shadda)', canonical: true },
  { id: 'regular-tanween-as-open', status: 'approved', what: "QUL's regular tanween U+064B/064C/064D where the Complex writes the open one U+08F0/08F1/08F2 (QUL's rules agree: §2 of the table)", map: { '\u064B': '\u08F0', '\u064C': '\u08F1', '\u064D': '\u08F2' } },
  { id: 'tanween-before-final-alef', status: 'approved', what: 'the tanween (and its marks) written on the final alef or on the letter before it («مَثَلاً» / «مَثَلࣰا»)', moveBeforeFinalAlef: true },
  { id: 'ya-inside-word', status: 'approved', what: 'ى and ي inside the word as well as at its end («شَىۡءٍ» / «شَيۡءࣲ»)', mapAny: { '\u0649': '\u064A' } },
  { id: 'dagger-alef-seat', status: 'approved', what: 'the seat of a dagger alef: ى, a dotless ٮ (U+066E) or a tatweel, unread («وَمِيكَـٰلَ» / «وَمِيكَىٰلَ»)', seat: true },
  { id: 'fatha-before-dagger-alef', status: 'approved', what: 'a fatha written or left implicit before a dagger alef («ٱلصِّرٰطَ» / «ٱلصِّرَٰطَ»)', dropFathaBeforeDagger: true },
  { id: 'zero-signs', status: 'approved', what: "the signs of a letter not read: QUL's U+06E1 (tagged silent) for the Complex's round zero U+0652 or upright zero U+06E0", map: { '\u06E1': '\u0652', '\u06E0': '\u0652' } },
  { id: 'tatweel', status: 'approved', what: 'the tatweel (U+0640), a stretch of the line', drop: '\u0640' },
  { id: 'format-characters', status: 'approved', what: 'format characters (ZWNJ U+200C) before a pause sign', drop: '\u200C\u200D' },
  { id: 'pause-and-hizb-signs', status: 'approved', what: 'pause signs (U+06D6–U+06DC) and «۞» (U+06DE): present, absent, of another kind or on either side of a small letter; no colour is ever taken from them', drop: '\u06D6\u06D7\u06D8\u06D9\u06DA\u06DB\u06DC\u06DE' },
  { id: 'imala-ishmam-signs', status: 'approved', what: 'the imala sign (QUL U+06EA, the Complex U+065C) and the ishmam sign (QUL U+06EB, the Complex U+06EC)', map: { '\u06EA': '\u065C', '\u06EB': '\u06EC' } },
]
/** The entries in use (all on this branch; a set of ids to try others). */
export let ACTIVE = new Set(EQUIVALENCES.map((e) => e.id))
export const setActive = (ids) => (ACTIVE = new Set(ids))

const MARK = /[\p{M}\p{Cf}\u0640\u06DE]/u
const isMark = (c) => MARK.test(c)
/** The order of two marks under Unicode's canonical ordering (as NFD puts them after one letter). */
const before = (a, b) => ('\u0628' + a + b).normalize('NFD') === '\u0628' + a + b
/** A word as atoms {c, i}: its code points after the active entries, each with its offset in the word (or the offset of
 *  the code point it came from). Applied to both texts; equal atoms mean the same written word. */
export function atoms(w) {
  const on = (id) => ACTIVE.has(id)
  let a = []
  for (let i = 0; i < w.length; ) {
    const ch = String.fromCodePoint(w.codePointAt(i))
    const parts = on('unicode-canonical') ? [...ch.normalize('NFD')] : [ch]
    for (const c of parts) a.push({ c, i })
    i += ch.length
  }
  // first the code points mapped or dropped wherever they are, then the rules that look at their neighbours
  for (const e of EQUIVALENCES) {
    if (!on(e.id)) continue
    if (e.map || e.mapAny) a = a.map((x) => ({ ...x, c: (e.map ?? e.mapAny)[x.c] ?? x.c }))
    if (e.drop) a = a.filter((x) => !e.drop.includes(x.c))
  }
  // the rules that look at their neighbours, in the list's order: the seat before the fatha (a ya with a fatha and a
  // dagger alef, «يَٰٓ», is a read ya, not a seat; the test «ـَٰٓأَيُّهَا» guards this order)
  for (const e of EQUIVALENCES) {
    if (!on(e.id)) continue
    if (e.finalMap) {
      let last = a.length - 1
      while (last >= 0 && isMark(a[last].c)) last--
      if (last >= 0 && e.finalMap[a[last].c]) a[last] = { ...a[last], c: e.finalMap[a[last].c] }
    }
    if (e.seat) {
      // a ى/ي/ٮ/tatweel whose marks are the dagger alef alone: the seat, unread
      a = a.filter((x, k) => !(/[\u0649\u064A\u066E\u0640]/.test(x.c) && a[k + 1]?.c === '\u0670' && (k + 2 >= a.length || !isMark(a[k + 2].c) || a[k + 2].c === '\u0653')))
    }
    if (e.dropFathaBeforeDagger) a = a.filter((x, k) => !(x.c === '\u064E' && a.slice(k + 1).find((y) => !['\u0651'].includes(y.c))?.c === '\u0670'))
    if (e.moveBeforeFinalAlef) {
      let last = a.length - 1
      while (last >= 0 && isMark(a[last].c)) last--
      // only the tanween and what QUL writes with it on that alef (shadda, fatha, the small meem of iqlab)
      if (last > 0 && a[last].c === '\u0627' && last < a.length - 1 && a.slice(last + 1).every((x) => '\u064B\u08F0\u064E\u0651\u06E2'.includes(x.c)))
        a = [...a.slice(0, last), ...a.slice(last + 1), a[last]]
    }
  }
  if (on('unicode-canonical')) {
    // stacked marks in canonical order, run by run
    for (let k = 1; k < a.length; k++) for (let j = k; j > 0 && isMark(a[j].c) && isMark(a[j - 1].c) && !before(a[j - 1].c, a[j].c); j--) [a[j - 1], a[j]] = [a[j], a[j - 1]]
  }
  return a
}
/** A word with the active encodings made one. */
export const canon = (w) => atoms(w).map((x) => x.c).join('')
export const letters = (w) => [...canon(w)].filter((c) => !isMark(c)).join('')
/** How a QUL word differs from the Complex's: not at all, only by the active encodings, only in marks (same letters), or
 *  in a letter. Only the first two are coloured (COLOR_MARK_DIFFERENCES false). */
export function difference(q, c) {
  if (q === c) return 'identical'
  if (canon(q) === canon(c)) return 'listed'
  if (letters(q) === letters(c)) return 'marks'
  return 'letters'
}
const ORDER = ['identical', 'listed', 'marks', 'letters']
/** Whether an ayah whose words differ from the Complex's only in marks or format characters (same letters) is coloured.
 *  The colours sit on the Complex's letters by position and the marks shown are the Complex's, so nothing QUL writes is
 *  shown (add72 §1: «الحروف المعروضة دائمًا حروف المجمع … تُطبَّق على حروف المجمع بالموضع»). False colours only the
 *  ayat with no difference beyond EQUIVALENCES (830 of 6,236 on 1 November). False (window 1, 1 November): add72 §1
 *  allows the two listed differences alone, and most mark-only ayat are QUL's regular tanween where the Complex writes
 *  the open one, which itself marks a tajweed reading (izhar against ikhfa or idgham). Measured on 1 November
 *  (add-on 0072-add75 §2): QUL's rule agrees with the Complex's sign everywhere, and the encodings are now named entries
 *  in EQUIVALENCES (the entry regular-tanween-as-open), so this stays false. */
export const COLOR_MARK_DIFFERENCES = false
/** A word's units: each letter with the marks after it (marks before the first letter go with it), as [start, end). */
export function units(w) {
  const out = []
  let lead = -1
  for (let i = 0; i < w.length; ) {
    const ch = String.fromCodePoint(w.codePointAt(i))
    if (!MARK.test(ch)) {
      out.push([lead >= 0 ? lead : i, i + ch.length])
      lead = -1
    } else if (out.length) out[out.length - 1][1] = i + ch.length
    else if (lead < 0) lead = i
    i += ch.length
  }
  return out
}

/** QUL's tagged ayah as words of [char, rule|null] (the tags `<r class=…>`, `<rule class=…>` or `<tajweed class=…>`). */
export function parseTagged(t) {
  const words = [[]]
  const stack = []
  const re = /<(\/?)(?:r|rule|tajweed|span)\b([^>]*)>|([\s\S])/gu
  let m
  while ((m = re.exec(t))) {
    if (m[3] !== undefined) {
      const c = m[3]
      if (/\s/.test(c)) {
        if (words[words.length - 1].length) words.push([])
      } else words[words.length - 1].push([c, stack.length ? stack[stack.length - 1] : null])
    } else if (m[1]) stack.pop()
    else stack.push((/class=['"]?([a-z_]+)/.exec(m[2]) ?? [])[1] ?? null)
  }
  if (!words[words.length - 1].length) words.pop()
  // the closing ayah number (Arabic-Indic digits) is not a word
  if (words.length && words[words.length - 1].every(([c]) => /[٠-٩]/.test(c))) words.pop()
  // «۞» as a word of its own (the Complex keeps it apart, as `hizb`)
  return words.filter((w) => !w.every(([c]) => c === '۞'))
}

const ruleIndex = new Map(RULES.map((r, i) => [r.key, i]))
/** The spans of one QUL word laid on the Complex's word: [start, end, rule] offsets in the Complex's word. The two words'
 *  atoms are the same (the ayah passed), so QUL's k-th atom is the Complex's k-th: each Complex unit (a letter with its
 *  marks) takes the rule of its letter's atom, else of a mark's atom in it. An atom dropped by an entry (a tatweel, a
 *  pause sign, a seat) gives no rule, so no colour comes from a pause sign or lands on a letter QUL did not tag. */
export function spansOn(qul, complex) {
  const q = qul.map(([c]) => c).join('')
  const ruleAt = []
  for (const [c, r] of qul) for (let k = 0; k < c.length; k++) ruleAt.push(r)
  const qa = atoms(q)
  const ca = atoms(complex)
  if (qa.map((x) => x.c).join('') !== ca.map((x) => x.c).join('')) throw new Error(`atoms ${q} / ${complex}`)
  // the rule on each of the Complex's offsets, from QUL's atom at the same place
  const at = new Map()
  ca.forEach((x, k) => {
    const r = ruleAt[qa[k].i] ?? null
    if (r && !at.has(x.i)) at.set(x.i, { r, letter: !isMark(x.c) })
    else if (r && !isMark(x.c)) at.set(x.i, { r, letter: true })
  })
  const out = []
  for (const [s, e] of units(complex)) {
    let r = at.get(s)?.r ?? null
    if (!r) for (let i = s; i < e && !r; i++) r = at.get(i)?.r ?? null
    // a silent letter carrying a read dagger alef or madda («ٱلصَّلَوٰةَ»): the madd is what is read, so it is the colour
    if (r === 'slnt')
      for (let i = s; i < e; i++)
        if (/[\u0670\u0653]/.test(complex[i]) && at.get(i)?.r && at.get(i).r !== 'slnt' && RULES[ruleIndex.get(at.get(i).r)]?.show !== false) {
          r = at.get(i).r
          break
        }
    const idx = r ? ruleIndex.get(r) : undefined
    if (idx === undefined || RULES[idx].show === false) continue
    const last = out[out.length - 1]
    if (last && last[2] === idx && last[1] === s) last[1] = e
    else out.push([s, e, idx])
  }
  return out
}

const stripHtml = (s) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
const isNumberWord = (t) => /^[٠-٩]+$/.test(t ?? '')

export function buildAll({ report } = {}) {
  const hafs = JSON.parse(fs.readFileSync(HAFS, 'utf8'))
  const unknown = new Set()
  const stats = { ayat: 0, shipped: 0, words: 0, exact: 0, agree: 0, wbwAyat: 0, spans: 0, byKind: { identical: 0, listed: 0, marks: 0, letters: 0, count: 0 } }
  const perAyah = []
  const tajweed = {}
  const wbw = Object.fromEntries(WBW_LANGS.map((l) => [l, {}]))
  /** By sura, the ayat whose QUL word split is the Complex's (the word's position is QF's: the word audio, add72 §3). */
  const split_ = {}
  for (const s of hafs.suras) {
    const raw = JSON.parse(fs.readFileSync(path.join(RAW, 'verses', `${s.sura}.json`), 'utf8'))
    const byAya = new Map(raw.verses.map((v) => [Number(v.verse_key.split(':')[1]), v]))
    const langs = Object.fromEntries(
      WBW_LANGS.filter((l) => l !== 'en').map((l) => {
        const f = path.join(RAW, 'wbw', l, `${s.sura}.json`)
        const d = JSON.parse(fs.readFileSync(f, 'utf8'))
        return [l, new Map(d.verses.flatMap((v) => (v.words ?? []).map((w) => [w.location, w.translation?.text ?? null])))]
      }),
    )
    tajweed[s.sura] = {}
    for (const l of WBW_LANGS) wbw[l][s.sura] = {}
    for (const a of s.ayat) {
      stats.ayat++
      const v = byAya.get(a.aya)
      const cw = a.words
      const rec = { s: s.sura, a: a.aya, words: cw.length, exact: 0, agree: 0, kind: 'count', shipped: false, wbw: false }
      if (v) {
        // tajweed
        const qw = parseTagged(v[TAJWEED_FIELD] ?? '')
        for (const w of qw) for (const [, r] of w) if (r && !ruleIndex.has(r)) unknown.add(r)
        if (qw.length === cw.length) {
          const texts = qw.map((w) => w.map(([c]) => c).join(''))
          rec.exact = texts.filter((t, i) => t === cw[i]).length
          rec.agree = texts.filter((t, i) => letters(t) === letters(cw[i])).length
          // the ayah's kind: its worst word
          rec.kind = texts.map((t, i) => difference(t, cw[i])).reduce((k, d) => (ORDER.indexOf(d) > ORDER.indexOf(k) ? d : k), 'identical')
          if (rec.kind !== 'letters' && (COLOR_MARK_DIFFERENCES || rec.kind !== 'marks')) {
            rec.shipped = true
            const spans = []
            qw.forEach((w, i) => {
              for (const [st, en, r] of spansOn(w, cw[i])) spans.push([i, st, en, r])
            })
            stats.spans += spans.length
            tajweed[s.sura][a.aya] = spans
          }
        }
        // word by word: QUL's words of the ayah (not its closing number), under the same letter test
        const words = (v.words ?? []).filter((w) => !isNumberWord(w.text_qpc_hafs ?? w.text))
        const split = words.map((w) => (w.text_qpc_hafs ?? '').replace(/۞/g, '').trim()).filter((t) => t)
        if (split.length === cw.length && split.every((t, i) => letters(t) === letters(cw[i]))) {
          rec.wbw = true
          stats.wbwAyat++
          ;(split_[s.sura] ??= []).push(a.aya)
          wbw.en[s.sura][a.aya] = words.map((w) => (w.translation?.text ? stripHtml(w.translation.text) : null))
          for (const l of WBW_LANGS.filter((x) => x !== 'en'))
            wbw[l][s.sura][a.aya] = words.map((w) => {
              const t = langs[l].get(w.location)
              return t ? stripHtml(t) : null
            })
        }
      }
      stats.words += cw.length
      stats.byKind[rec.kind]++
      stats.exact += rec.exact
      stats.agree += rec.agree
      if (rec.shipped) stats.shipped++
      perAyah.push(rec)
    }
  }
  if (unknown.size) throw new Error(`QUL rule classes not in tajweed-rules.json: ${[...unknown].join(', ')}`)
  if (report) fs.writeFileSync(report, JSON.stringify({ field: TAJWEED_FIELD, stats, perAyah }))
  return { stats, tajweed, wbw, split: split_ }
}

function writeAll({ tajweed, wbw, stats, split }) {
  fs.rmSync(path.join(OUT, 'tajweed'), { recursive: true, force: true })
  fs.rmSync(path.join(OUT, 'wbw'), { recursive: true, force: true })
  const hash = createHash('sha256')
  let bytes = 0
  const put = (rel, data) => {
    const f = path.join(OUT, rel)
    fs.mkdirSync(path.dirname(f), { recursive: true })
    const body = JSON.stringify(data)
    fs.writeFileSync(f, body)
    hash.update(rel).update(body)
    bytes += Buffer.byteLength(body)
  }
  for (const [s, a] of Object.entries(tajweed)) put(`tajweed/${s}.json`, { s: Number(s), a, split: split[s] ?? [] })
  // the rules that occur, for the colour key (a rule that never shows has no line in it)
  const used = [...new Set(Object.values(tajweed).flatMap((a) => Object.values(a).flatMap((sp) => sp.map((x) => x[3]))))].sort((x, y) => x - y)
  const tajweedBytes = bytes
  const langs = {}
  for (const l of WBW_LANGS) {
    const before = bytes
    for (const [s, a] of Object.entries(wbw[l])) put(`wbw/${l}/${s}.json`, { s: Number(s), a })
    langs[l] = { resource: WBW_RESOURCES[l], name: WBW_NAMES[l], url: `https://qul.tarteel.ai/resources/translation/${WBW_RESOURCES[l]}`, bytes: bytes - before }
  }
  const index = {
    about: 'Generated by scripts/ingest/qul-tajweed.mjs: QUL\'s tajweed rules and word-by-word meanings laid on the King Fahd Complex\'s Uthmanic Hafs words (offsets only; the text is the Complex\'s). Only ayat whose letters agree word by word.',
    v: hash.digest('hex').slice(0, 12),
    tajweed: { field: TAJWEED_FIELD, ...TAJWEED_SOURCES[TAJWEED_FIELD], ayat: stats.shipped, of: stats.ayat, bytes: tajweedBytes, rules: used },
    wbw: { by: 'QuranWBW.com, via QUL', ayat: stats.wbwAyat, langs },
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1) + '\n')
  return index
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ifRaw = process.argv.includes('--if-raw')
  const ri = process.argv.indexOf('--report')
  if (!fs.existsSync(path.join(RAW, 'verses')) || !fs.existsSync(HAFS)) {
    if (ifRaw) process.exit(0)
    throw new Error(`missing ${fs.existsSync(HAFS) ? path.join(RAW, 'verses') : HAFS}`)
  }
  const built = buildAll({ report: ri > 0 ? process.argv[ri + 1] : undefined })
  const index = writeAll(built)
  const st = built.stats
  console.log(
    `qul: tajweed ${st.shipped}/${st.ayat} ayat (words exact ${st.exact}/${st.words}, letters agree ${st.agree}/${st.words}), ${st.spans} spans; word by word ${st.wbwAyat} ayat; ${Math.round((index.tajweed.bytes + Object.values(index.wbw.langs).reduce((n, l) => n + l.bytes, 0)) / 1024)} KB`,
  )
}
