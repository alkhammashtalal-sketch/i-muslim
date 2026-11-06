// Search by root's data (add-on 0072-add144 §2, Talal 5 November; add-on 0072-add147 §2): each word of the King Fahd
// Complex's Hafs text (web/public/uthmani/hafs.json, scripts/ingest/qurancomplex-uthmani.mjs) with its root.
//   - Today, from QUL's word roots alone (Quranic Universal Library, Tarteel; scripts/ingest/qul-roots-fetch.mjs):
//     Talal left the choice of source to us (add147 §2), and the Quranic Arabic Corpus's file is not here (its download
//     form asks for an e-mail address).
//   - When the corpus's own file arrives (University of Leeds, version 0.4), it becomes the base and QUL the comparison,
//     word by word, as add144 §2 asked; that path is kept as it was.
// Nothing of either source's text is shipped: only the roots and our words' places.
//
//   node scripts/ingest/roots-build.mjs            # the corpus and QUL when the corpus's file is here, else QUL alone;
//                                                  # writes web/public/roots/roots.json and the report
//   node scripts/ingest/roots-build.mjs --if-raw   # run by web's build scripts: nothing when QUL or the text is not here
//   node scripts/ingest/roots-build.mjs --qul-only [--out <file>]   # QUL alone even if the corpus's file is here
//
// Inputs (outside git, CLAUDE.md §7), in data/sources of the main checkout:
//   qul-roots/<sura>.json                              QUL's preview, word by word
//   quranic-corpus/quranic-corpus-morphology-0.4.txt   (optional) the corpus's own download
//                                                      (https://corpus.quran.com/download/), as it came (its terms: no
//                                                      change to the file)
// and scripts/ingest/roots-decisions.json (in git): a difference settled by a printed dictionary, with its page; and
// `exclude`: a word a check against the dictionary found in conflict (scripts/ingest/roots-sample.mjs), or that a licence
// keeps out, left out of roots.json altogether (add-on 0072-add148 §1).
// Rules (add144 §2): a word goes under the root both sources give. Where they differ, the dictionaries' decision, if
// one is written, else under both roots, marked (`two`), and listed in the report. Words are matched to ours by place,
// and only when the ayah has the same number of words; otherwise only runs of the same letters are matched and the rest
// is reported, never forced (roots.ts matchWords). A word no source could be matched to is listed in the data (`gaps`),
// and the root tab names its ayah. No root of our own.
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
/** The data's credit when QUL is a source: the library and its resource, no person's name (CLAUDE.md §14); and, since
 *  QUL's credits page gives its morphology's origin as the Quranic Arabic Corpus (add-on 0072-add149 §2), that corpus,
 *  its link and its licence, as its terms of use ask («its source (the Quranic Arabic Corpus) is clearly indicated, and a
 *  link is made to http://corpus.quran.com»). Its copyright line names a person: whether the data carries it waits for
 *  Talal (CLAUDE.md §14; relay prep-147). */
export const QUL_NOTICE = 'Word roots: QUL (Quranic Universal Library), Tarteel, https://qul.tarteel.ai/resources/morphology/76 (Quranic morphology, «Word root»). Used under QUL\'s FAQ (https://qul.tarteel.ai/faq), the source credited. Origin of the morphology, per QUL\'s credits (https://qul.tarteel.ai/credits): the Quranic Arabic Corpus, http://corpus.quran.com, under the GNU General Public License, version 3 (https://corpus.quran.com/license.jsp), with its terms of use. Only the roots are used; the text is the King Fahd Complex\'s Hafs file.'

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
export function buildRoots(suras, base, other, decisions = [], exclude = []) {
  const decided = new Map(decisions.map((d) => [d.loc, rootKey(d.root)]))
  // A word whose root a check found in conflict, or that a licence keeps out (add-on 0072-add148 §1): never published.
  const excluded = new Map(exclude.map((x) => [x.loc, x]))
  const roots = new Map()
  const two = {}
  const report = { agree: 0, bothNone: 0, differ: [], onlyBase: [], onlyOther: [], decided: [], count: { base: [], other: [] }, letters: { base: [], other: [] }, unmatched: [], excluded: [], words: 0 }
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
        if (excluded.has(loc)) {
          report.excluded.push({ loc, word, base: rb ? rootLabel(rb) : (rb ?? null), other: ro ? rootLabel(ro) : (ro ?? null), why: excluded.get(loc).why })
          return
        }
        if (!B || !O) {
          // One source in this build (a preview): its root, as it gives it.
          const r = B ? rb : ro
          if (r) put(r, place)
          else if (r === undefined) report.unmatched.push({ loc, word })
          return
        }
        if (rb === undefined && ro === undefined) {
          report.unmatched.push({ loc, word }) // matched in neither (also in the report's counts)
          return
        }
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

/** The words of ours no source's word could be matched to (the sources split the words differently from the Complex's
 *  text; never forced), so they have no root here: "s:a:w", in the mushaf's order. */
export const gapsOf = (report) => report.unmatched.map((u) => u.loc)

function main() {
  const args = process.argv.slice(2)
  const ifRaw = args.includes('--if-raw')
  const at = args.indexOf('--out')
  const out = at >= 0 ? args[at + 1] : OUT
  if (at >= 0 && !out) throw new Error('--out needs a file')
  // The corpus is the base when its file is here (add144 §2); else QUL alone (add147 §2).
  const withCorpus = !args.includes('--qul-only') && fs.existsSync(CORPUS_FILE)
  const missing = [!fs.existsSync(HAFS) && HAFS, !fs.existsSync(path.join(QUL_DIR, '114.json')) && QUL_DIR].filter(Boolean)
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
  const corpusText = withCorpus ? fs.readFileSync(CORPUS_FILE, 'utf8') : null
  const corpus = corpusText && parseCorpus(corpusText)
  const { decisions, exclude = [] } = JSON.parse(fs.readFileSync(DECISIONS, 'utf8'))
  const { roots, two, report } = buildRoots(hafs.suras, corpus ?? qul, corpus ? qul : null, decisions, exclude)
  const data = {
    v: 1,
    text,
    sources: corpus ? ['qac-0.4', 'qul'] : ['qul'],
    // QUL credited; and, with the corpus, its terms: its copyright notice «reproduced appropriately in all works derived
    // from» its file, word for word (in the data only; the app shows no person's name, CLAUDE.md §14).
    notice: corpusText ? `${corpusNotice(corpusText)}\n${QUL_NOTICE}` : QUL_NOTICE,
    roots: Object.fromEntries([...roots.entries()].sort(([x], [y]) => (x < y ? -1 : 1)).map(([r, ps]) => [r, encodePlaces(ps)])),
    ...(Object.keys(two).length ? { two } : {}),
    ...(gapsOf(report).length ? { gaps: gapsOf(report) } : {}),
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
    excluded: report.excluded.length,
    onlyBase: report.onlyBase.length,
    onlyOther: report.onlyOther.length,
    countMismatch: { base: report.count.base.length, other: report.count.other.length },
    letterMismatch: { base: report.letters.base.length, other: report.letters.other.length },
    gaps: gapsOf(report),
  }
  const reportFile = out === OUT ? REPORT : out.replace(/\.json$/, '') + '.report.json'
  fs.mkdirSync(path.dirname(reportFile), { recursive: true })
  fs.writeFileSync(reportFile, JSON.stringify({ ...sum, report }, null, 1))
  console.log(JSON.stringify(sum))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
