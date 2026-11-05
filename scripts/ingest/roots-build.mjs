// Search by root's data (add-on 0072-add144 §2, Talal 5 November): each word of the King Fahd Complex's Hafs text
// (web/public/uthmani/hafs.json, scripts/ingest/qurancomplex-uthmani.mjs) with its root, from the Quranic Arabic Corpus
// (University of Leeds, version 0.4; the base) compared word by word with QUL's word roots (the comparison;
// scripts/ingest/qul-roots-fetch.mjs). Nothing of either source's text is shipped: only the roots and our words' places.
//
//   node scripts/ingest/roots-build.mjs            # both sources; writes web/public/roots/roots.json and the report
//   node scripts/ingest/roots-build.mjs --if-raw   # run by web's build scripts: nothing when a source is not here
//   node scripts/ingest/roots-build.mjs --qul-only --out <file>   # a local preview from QUL alone (never into web/public)
//
// Inputs (outside git, CLAUDE.md §7), in data/sources of the main checkout:
//   quranic-corpus/quranic-corpus-morphology-0.4.txt   the corpus's own download (https://corpus.quran.com/download/),
//                                                      as it came (its terms: no change to the file)
//   qul-roots/<sura>.json                              QUL's preview, word by word
// and scripts/ingest/roots-decisions.json (in git): a difference settled by a printed dictionary, with its page.
// Rules (add144 §2): a word goes under the root both sources give. Where they differ, the dictionaries' decision, if
// one is written, else under both roots, marked (`two`), and listed in the report. Words are matched to ours by place,
// and only when the ayah has the same number of words; otherwise only runs of the same letters are matched and the rest
// is reported, never forced (roots.ts matchWords). No root of our own.
// Output: web/public/roots/roots.json (outside git) and data/sources/roots-build/report.json (counts and every case).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { letters } from '../../web/src/quran/mushaf/letters.ts'
import { encodePlaces, matchWords, placeOf, rootKey, rootLabel } from '../../web/src/quran/mushaf/roots.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
function sourcesDir() {
  try {
    const common = execFileSync('git', ['-C', ROOT, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()
    return path.join(path.dirname(common), 'data/sources')
  } catch {
    return path.join(ROOT, 'data/sources')
  }
}
const SOURCES = sourcesDir()
export const CORPUS_FILE = path.join(SOURCES, 'quranic-corpus/quranic-corpus-morphology-0.4.txt')
const QUL_DIR = path.join(SOURCES, 'qul-roots')
const HAFS = path.join(ROOT, 'web/public/uthmani/hafs.json')
const INDEX = path.join(ROOT, 'web/public/uthmani/index.json')
const OUT = path.join(ROOT, 'web/public/roots/roots.json')
const REPORT = path.join(SOURCES, 'roots-build/report.json')
const DECISIONS = path.join(ROOT, 'scripts/ingest/roots-decisions.json')

// Buckwalter, as the corpus writes its forms and roots (https://corpus.quran.com/java/buckwalter.jsp): the letters and
// hamza seats; the marks are dropped (the comparison is by letters alone, letters.ts).
const BW = {
  "'": 'ء', '>': 'أ', '&': 'ؤ', '<': 'إ', '}': 'ئ', A: 'ا', b: 'ب', p: 'ة', t: 'ت', v: 'ث', j: 'ج', H: 'ح', x: 'خ', d: 'د', '*': 'ذ', r: 'ر', z: 'ز', s: 'س', $: 'ش', S: 'ص', D: 'ض', T: 'ط', Z: 'ظ', E: 'ع', g: 'غ', f: 'ف', q: 'ق', k: 'ك', l: 'ل', m: 'م', n: 'ن', h: 'ه', w: 'و', Y: 'ى', y: 'ي', '{': 'ٱ', '|': 'آ',
}
export const fromBuckwalter = (s) => [...s].map((c) => BW[c] ?? '').join('')

/** The corpus file: "s:a" → its words in order, each { form (Arabic letters), root (Arabic, or null) }. A word is
 *  its segments (s:a:w:k); its root is the ROOT: feature of the segment that has one. */
export function parseCorpus(text) {
  const words = new Map()
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\((\d+):(\d+):(\d+):(\d+)\)\t([^\t]*)\t([^\t]*)\t(.*)$/)
    if (!m) continue
    const [, s, a, w, , form, , feats] = m
    const key = `${s}:${a}`
    if (!words.has(key)) words.set(key, [])
    const list = words.get(key)
    const i = Number(w) - 1
    list[i] ??= { form: '', root: null }
    list[i].form += fromBuckwalter(form)
    const r = feats.match(/(?:^|\|)ROOT:([^|]+)/)
    if (r && !list[i].root) list[i].root = fromBuckwalter(r[1])
  }
  for (const [k, list] of words) if (Array.from(list, (x) => !x).some(Boolean)) throw new Error(`corpus ${k}: a word number is missing`)
  return words
}

/** The corpus file's own header (its copyright notice and terms of use), word for word. */
export const corpusNotice = (text) =>
  text
    .split(/\r?\n/)
    .filter((l) => l.startsWith('#'))
    .join('\n')

/** QUL's preview files: "s:a" → [{ form, root }]. */
export function readQul(dir) {
  const words = new Map()
  for (let s = 1; s <= 114; s++) {
    const f = path.join(dir, `${s}.json`)
    if (!fs.existsSync(f)) return null
    for (const a of JSON.parse(fs.readFileSync(f, 'utf8')).ayat) words.set(`${s}:${a.aya}`, a.words.map(([form, root]) => ({ form, root })))
  }
  return words
}

/**
 * The mapping, pure (tested in worker/test/roots-0072-add144.test.ts): our ayat, the base source's words and the
 * comparison's (either may be null), and the written decisions → { roots: rootKey → places, two, report }.
 */
export function buildRoots(suras, base, other, decisions = []) {
  const decided = new Map(decisions.map((d) => [d.loc, rootKey(d.root)]))
  const roots = new Map()
  const two = {}
  const report = { agree: 0, bothNone: 0, differ: [], onlyBase: [], onlyOther: [], decided: [], count: { base: [], other: [] }, letters: { base: [], other: [] }, words: 0 }
  const put = (root, place) => {
    if (!roots.has(root)) roots.set(root, [])
    roots.get(root).push(place)
  }
  let ayah = 0
  for (const s of suras)
    for (const a of s.ayat) {
      const key = `${s.sura}:${a.aya}`
      const side = (src, name) => {
        if (!src) return null
        const theirs = src.get(key)
        if (!theirs) {
          report.count[name].push({ ayah: key, ours: a.words.length, theirs: 0 })
          return { map: new Map(), list: [] }
        }
        const m = matchWords(a.words, theirs.map((t) => t.form), letters)
        if (!m.sameCount) report.count[name].push({ ayah: key, ours: a.words.length, theirs: theirs.length, unmatched: m.unmatched.map((w) => ({ w, word: a.words[w - 1] })) })
        for (const w of m.unequal) report.letters[name].push({ loc: `${key}:${w}`, ours: a.words[w - 1], theirs: theirs[w - 1].form })
        return { map: m.map, list: theirs }
      }
      const B = side(base, 'base')
      const O = side(other, 'other')
      a.words.forEach((word, i) => {
        const w = i + 1
        report.words++
        const rootOf = (S) => {
          if (!S) return undefined // that source is not in this build
          const t = S.map.get(w)
          return t === undefined ? undefined : S.list[t - 1].root ? rootKey(S.list[t - 1].root) : null
        }
        const rb = rootOf(B)
        const ro = rootOf(O)
        const loc = `${key}:${w}`
        const place = placeOf(ayah, w)
        if (!B || !O) {
          // One source in this build (a preview): its root, as it gives it.
          const r = B ? rb : ro
          if (r) put(r, place)
          return
        }
        if (rb === undefined && ro === undefined) return // matched in neither: in the report's counts
        if (rb === undefined || ro === undefined) {
          const r = rb ?? ro
          if (r) put(r, place)
          ;(rb === undefined ? report.onlyOther : report.onlyBase).push({ loc, word, root: r ? rootLabel(r) : null })
          return
        }
        if (rb === ro) {
          if (rb) {
            report.agree++
            put(rb, place)
          } else report.bothNone++
          return
        }
        if (decided.has(loc)) {
          const r = decided.get(loc)
          put(r, place)
          report.decided.push({ loc, word, base: rb && rootLabel(rb), other: ro && rootLabel(ro), root: rootLabel(r), by: decisions.find((d) => d.loc === loc) })
          return
        }
        for (const r of [rb, ro]) if (r) put(r, place)
        two[loc] = [rb && rootLabel(rb), ro && rootLabel(ro)]
        report.differ.push({ loc, word, base: rb && rootLabel(rb), other: ro && rootLabel(ro) })
      })
      ayah++
    }
  return { roots, two, report }
}

function main() {
  const args = process.argv.slice(2)
  const ifRaw = args.includes('--if-raw')
  const qulOnly = args.includes('--qul-only')
  const out = qulOnly ? args[args.indexOf('--out') + 1] : OUT
  if (qulOnly && (!out || args.indexOf('--out') < 0)) throw new Error('--qul-only needs --out <file>')
  if (qulOnly && path.resolve(out).startsWith(path.join(ROOT, 'web/public'))) throw new Error('a preview from QUL alone never goes into web/public')
  const missing = [!fs.existsSync(HAFS) && HAFS, !qulOnly && !fs.existsSync(CORPUS_FILE) && CORPUS_FILE, !fs.existsSync(path.join(QUL_DIR, '114.json')) && QUL_DIR].filter(Boolean)
  if (missing.length) {
    const msg = `roots: not built; missing ${missing.join(', ')}`
    if (ifRaw) {
      console.log(msg)
      return
    }
    throw new Error(msg)
  }
  const hafs = JSON.parse(fs.readFileSync(HAFS, 'utf8'))
  const text = JSON.parse(fs.readFileSync(INDEX, 'utf8')).mushafs.find((m) => m.key === 'hafs').v
  const qul = readQul(QUL_DIR)
  const corpusText = qulOnly ? null : fs.readFileSync(CORPUS_FILE, 'utf8')
  const corpus = corpusText && parseCorpus(corpusText)
  const decisions = JSON.parse(fs.readFileSync(DECISIONS, 'utf8')).decisions
  const { roots, two, report } = buildRoots(hafs.suras, corpus ?? qul, corpus ? qul : null, decisions)
  const data = {
    v: 1,
    text,
    sources: corpus ? ['qac-0.4', 'qul'] : ['qul'],
    // The corpus's terms: its copyright notice «reproduced appropriately in all works derived from» its file, word for word.
    ...(corpusText ? { notice: corpusNotice(corpusText) } : {}),
    roots: Object.fromEntries([...roots.entries()].sort(([x], [y]) => (x < y ? -1 : 1)).map(([r, ps]) => [r, encodePlaces(ps)])),
    ...(Object.keys(two).length ? { two } : {}),
  }
  const json = JSON.stringify(data)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, json)
  const sha = createHash('sha256').update(json).digest('hex')
  const sum = {
    built: new Date().toISOString(),
    sources: data.sources,
    text,
    out: path.relative(ROOT, out),
    sha256: sha,
    bytes: json.length,
    roots: roots.size,
    words: report.words,
    placed: [...roots.values()].reduce((n, ps) => n + ps.length, 0),
    agree: report.agree,
    bothNone: report.bothNone,
    differ: report.differ.length,
    decided: report.decided.length,
    onlyBase: report.onlyBase.length,
    onlyOther: report.onlyOther.length,
    countMismatch: { base: report.count.base.length, other: report.count.other.length },
    letterMismatch: { base: report.letters.base.length, other: report.letters.other.length },
  }
  const reportFile = qulOnly ? out.replace(/\.json$/, '') + '.report.json' : REPORT
  fs.mkdirSync(path.dirname(reportFile), { recursive: true })
  fs.writeFileSync(reportFile, JSON.stringify({ ...sum, report }, null, 1))
  console.log(JSON.stringify(sum))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
