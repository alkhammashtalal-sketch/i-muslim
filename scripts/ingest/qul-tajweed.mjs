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

const MARK = /[\p{M}\p{Cf}ـ۞]/u
/** The letters of a word: its code points without the marks, the tatweel, format characters and «۞». */
/** The encoding differences allowed in the match (add-on 0072-add72 §1, Talal 1 November), and these alone: known
 *  encodings of one written letter or mark, with nothing different in what is read. QUL's code point → the Complex's.
 *  The final ya only at the end of the word (the Complex draws it without dots). */
export const EQUIVALENCES = [
  ['\u065E', '\u08F1', 'open dammatan (tanween)'],
  ['\u0657', '\u08F0', 'open fathatan (tanween)'],
  ['\u0656', '\u08F2', 'open kasratan (tanween)'],
  ['\u0649', '\u064A', 'final ya, ى for ي'],
]
// Built from EQUIVALENCES alone: a mark is the same anywhere in the word; a letter only as the word's last letter.
const ANY = new Map(EQUIVALENCES.filter(([a]) => /\p{M}/u.test(a)).map(([a, b]) => [a, b]))
const FINAL = EQUIVALENCES.filter(([a]) => !/\p{M}/u.test(a)).map(([a, b]) => [new RegExp(`${a}(?=[\\p{M}\\p{Cf}\\u0640]*$)`, 'u'), b])
/** A word with the allowed encodings made one (applied to both texts). */
export const canon = (w) => FINAL.reduce((x, [re, b]) => x.replace(re, b), [...w].map((c) => ANY.get(c) ?? c).join(''))
export const letters = (w) => [...canon(w)].filter((c) => !MARK.test(c)).join('')
/** How a QUL word differs from the Complex's (add72 §1): not at all, only by the allowed encodings, only in marks or
 *  format characters with the same letters (the colours sit on the Complex's letters, and its marks are the ones
 *  shown), or in a letter: a real difference, which leaves the ayah plain. */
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
 *  the open one, which itself marks a tajweed reading (izhar against ikhfa or idgham), so QUL's rule there can contradict
 *  the Complex's script. */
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
/** The spans of one QUL word laid on the Complex's word: [start, end, rule] offsets in the Complex's word. */
export function spansOn(qul, complex) {
  const q = qul.map(([c]) => c).join('')
  const qu = units(q)
  const cu = units(complex)
  if (qu.length !== cu.length) throw new Error(`units ${q} / ${complex}`)
  // each QUL char's rule, by its offset
  const ruleAt = []
  for (const [c, r] of qul) for (let k = 0; k < c.length; k++) ruleAt.push(r)
  const unitRule = qu.map(([s, e]) => {
    const base = ruleAt[s]
    if (base) return base
    // not from a pause sign or other Quranic annotation: QUL and the Complex put some on either side of a small letter
    // (QUL «بَعۡدِهِۚۦ», the Complex «بَعۡدِهِۦۚ»), so its rule would paint the wrong letter
    for (let i = s; i < e; i++) if (ruleAt[i] && !/[\u06D6-\u06DC\u06DE\u06E9]/.test(q[i])) return ruleAt[i]
    return null
  })
  const out = []
  unitRule.forEach((r, i) => {
    const idx = r ? ruleIndex.get(r) : undefined
    if (idx === undefined || RULES[idx].show === false) return
    const [s, e] = cu[i]
    const last = out[out.length - 1]
    if (last && last[2] === idx && last[1] === s) last[1] = e
    else out.push([s, e, idx])
  })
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
    langs[l] = { resource: WBW_RESOURCES[l], url: `https://qul.tarteel.ai/resources/translation/${WBW_RESOURCES[l]}`, bytes: bytes - before }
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
