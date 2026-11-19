#!/usr/bin/env node
// Decision 156: a run of MIN_RUN (6) or more consecutive words of the Muyassar's Arabic that is also an ayah's wording in
// ANOTHER sura (43:40 ← 2:272, 41:12 ← 7:54 …) is still ayah wording though no quote marker stands about it: it is quoted, never
// translated (CLAUDE.md §1, fixed point 3). The scan compares each Muyassar text with the whole Quran (the runs run on across
// the ayat of a sura, as in the hadith scan), not only the ayat nearby (check.mjs partialQuotesOf reads those).
//
//   node scripts/translate/muyassar-quran-scan.mjs [--out <file.md>] [--json <file>] [lang …]
//
// A run is left out when it is made only of the words of the ayat the text itself explains (those are the nearby check's),
// or (review 31) when it is those ayat's own wording in their order but for at most two words the Muyassar adds or changes
// (WINDOW_EDITS): the Muyassar restating its own ayah, where the words happen to be another ayah's too (11:25 «… إلى قومه فقال»
// is 23:23; 29:16 «ذلكم خير لكم إن كنتم تعلمون ما»). Those are judged by the window rule, and the human translation shown above
// is the explained ayah's. When the row quotes it (`partialQuotes`: the span's Arabic, or a `humanQuotes` ayah of that reference), or when the
// translation keeps its Arabic bytes (Urdu, Bengali, Hindi, a kept ayah).
import fs from 'node:fs'
import path from 'node:path'
import { MUYASSAR_DIR, MUYASSAR_LANGS } from './check.mjs'
import { wordsOf, BREAK, keptIn } from './muyassar-hadith-scan.mjs'
import { P } from './sources.mjs'

export const MIN_QURAN_RUN = 6
/** Review 31: a run within this many word edits (a word added, dropped or changed) of the wording of the ayat the text explains
 *  is the Muyassar restating its own ayah, not a quote of another. Six-word runs that need three or more edits stay (41:38 «الذين
 *  عند ربك لا يستكبرون عن», 7:206, which decision 156 names). */
export const WINDOW_EDITS = 2
const solid = (ws, i, n) => !ws.slice(i, i + n).includes(BREAK)
/** The «و»/«ف» before a word, and «في ما» written as one word: no edit when the run is read against the explained ayat. */
const bare = (w) => w.replace(/^[وف](?=..)/, '')
const joined = (ws) => ws.reduce((o, w, i) => (w === 'ما' && ws[i - 1] === 'في' ? (o[o.length - 1] = 'فيما', o) : (o.push(w), o)), [])
/** The fewest word edits that make `run` a stretch of `seq` (anywhere in it). */
export function windowEdits(run, seq) {
  const a = joined(run).map(bare)
  const b = joined(seq).map(bare)
  let prev = new Array(b.length + 1).fill(0)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return Math.min(...prev)
}
/** Review 31 (decision 101): the Muyassar's interjection between two dashes («لن نؤمن لك -يا موسى- حتى نرى الله جهرة», 7:155
 *  against 2:55) does not cut a run: the text is read a second time without it. */
const withoutInterjections = (ar) => String(ar ?? '').replace(/-\s*[^-\n]{1,40}?\s*-/g, ' ')

/** The Quran's 6-word keys: Map key → Set of "s:a" where the key starts (a key runs on across the ayat of a sura). rows: [{ sura, aya, text }]. */
export function quranRunIndex(rows, n = MIN_QURAN_RUN) {
  const idx = new Map()
  let sura = null
  let ws = []
  let at = []
  const flush = () => {
    for (let i = 0; i + n <= ws.length; i++) {
      const k = ws.slice(i, i + n).join(' ')
      let s = idx.get(k)
      if (!s) idx.set(k, (s = new Set()))
      for (const a of new Set(at.slice(i, i + n))) s.add(`${sura}:${a}`)
    }
  }
  for (const r of rows) {
    if (r.sura !== sura) {
      flush()
      sura = r.sura
      ws = []
      at = []
    }
    for (const w of wordsOf(r.text ?? '')) {
      ws.push(w)
      at.push(r.aya)
    }
  }
  flush()
  return idx
}

/** The runs of `ar` (the Muyassar's Arabic of the ayah `ref` "s:a") that are ayah wording of another sura, less the quoted ones.
 *  opts: { ownWords: Set of the words of the ayat the text explains, quoted: [{ words }] spans the row quotes }.
 *  Returns [{ words, refs }]. */
export function crossSuraRuns(ar, ref, idx, opts = {}, n = MIN_QURAN_RUN) {
  const runs = runsOf(wordsOf(ar), ref, idx, opts, n)
  const seen = new Set(runs.map((r) => r.words.join(' ')))
  const inside = (r) => [...seen].some((k) => ` ${k} `.includes(` ${r.words.join(' ')} `))
  for (const r of runsOf(wordsOf(withoutInterjections(ar)), ref, idx, opts, n)) if (!inside(r)) runs.push(r)
  return runs
}

/** Review 32: the edge words that may open the Muyassar's next clause: «ثم», or «و»/«ف» on a particle («ولا», «فما», «وقد» …), never
 *  a word that only begins with the letter («في», «فيها», «والأرض», «وجوه»): such a word is the other ayah's wording, and the
 *  quote that leaves it out is one word short (the longest match comes first, triage §1.3). */
export const EDGE_PARTICLE = /^(?:ثم|[وف](?:لا|ما|لم|لن|إن|ان|أن|قد|لو|لما|هو|هي|هم|إذ|اذ|إذا|اذا))$/
/** A run the row quotes: its words stand consecutively in the quoted ayah's words, or (decision 156, triage §1.4) all but one edge
 *  word that is a «و»/«ف»/«ثم» particle opening the Muyassar's next clause (15:86 «… في السماء ولا» ← 3:5; the quote is the six words). */
function quotedRun(words, text, n) {
  if (keptIn({ words }, text)) return true
  if (words.length - 1 < n) return false
  const particle = (w) => EDGE_PARTICLE.test(w)
  return (particle(words[0]) && keptIn({ words: words.slice(1) }, text)) || (particle(words[words.length - 1]) && keptIn({ words: words.slice(0, -1) }, text))
}

function runsOf(ws, ref, idx, opts, n) {
  const sura = String(ref).split(':')[0]
  const hit = new Array(ws.length).fill(null)
  for (let i = 0; i + n <= ws.length; i++) {
    if (!solid(ws, i, n)) continue
    const refs = idx.get(ws.slice(i, i + n).join(' '))
    if (!refs) continue
    const other = [...refs].filter((r) => r.split(':')[0] !== sura)
    if (!other.length) continue
    for (let j = i; j < i + n; j++) hit[j] = [...(hit[j] ?? []), ...other]
  }
  const runs = []
  for (let i = 0; i < ws.length; ) {
    if (!hit[i]) {
      i++
      continue
    }
    let j = i
    while (j < ws.length && hit[j]) j++
    const words = ws.slice(i, j)
    const refs = [...new Set(hit.slice(i, j).flat())].slice(0, 4)
    i = j
    if (opts.ownWords?.size && words.every((w) => opts.ownWords.has(w))) continue
    if (opts.ownSeq?.length && windowEdits(words, opts.ownSeq) <= WINDOW_EDITS) continue
    if ((opts.quoted ?? []).some((q) => quotedRun(words, q.words.join(' '), n))) continue
    runs.push({ words, refs })
  }
  return runs
}

/** The spans a row quotes: partialQuotes' Arabic, and the Arabic of its humanQuotes' ayat (by the data's text). */
export function quotedSpans(row, ayahText) {
  const out = []
  for (const p of Array.isArray(row?.partialQuotes) ? row.partialQuotes : []) out.push({ words: wordsOf(typeof p === 'string' ? ayahText(p) ?? '' : p?.ar ?? '') })
  for (const q of Array.isArray(row?.humanQuotes) ? row.humanQuotes : []) if (q?.ref) out.push({ words: wordsOf(ayahText(q.ref) ?? '') })
  return out.filter((q) => q.words.length)
}

export function loadQuran() {
  const rows = []
  const muy = new Map()
  const text = new Map()
  for (const l of fs.readFileSync(P('data/processed/quran.jsonl'), 'utf8').split('\n')) {
    if (!l.trim()) continue
    const r = JSON.parse(l)
    rows.push({ sura: r.sura, aya: r.aya, text: r.text })
    muy.set(r.id, r.muyassar ?? null)
    text.set(`${r.sura}:${r.aya}`, r.text)
  }
  const idx = quranRunIndex(rows)
  /** the words of the ayat a Muyassar text explains: the ayah's own and the neighbours of the sura sharing its text */
  /** the words, in order, of the ayat a Muyassar text explains: the ayah's own and the neighbours of the sura sharing its text */
  const ownSeqOf = (id) => {
    const m = /^quran:(\d+):(\d+)$/.exec(id)
    if (!m) return []
    const same = (k) => muy.get(`quran:${m[1]}:${k}`) === muy.get(id)
    let lo = Number(m[2])
    let hi = lo
    while (same(lo - 1)) lo--
    while (same(hi + 1)) hi++
    const out = []
    for (let k = lo; k <= hi; k++) out.push(...wordsOf(text.get(`${m[1]}:${k}`) ?? ''))
    return out
  }
  const ownWordsOf = (id) => new Set(ownSeqOf(id))
  return { idx, muyassar: muy, ayahText: (ref) => text.get(ref), ownWordsOf, ownSeqOf }
}

/** One row's runs: row = { id, ar, text, partialQuotes?, humanQuotes? }. */
export function rowRuns(row, q) {
  const ref = row.id.replace(/^quran:/, '')
  const quoted = quotedSpans(row, q.ayahText)
  const runs = crossSuraRuns(row.ar, ref, q.idx, { ownWords: q.ownWordsOf(row.id), ownSeq: q.ownSeqOf?.(row.id), quoted })
  // the translation keeps the run's Arabic bytes (Urdu, Bengali, Hindi, a kept ayah)
  return runs.filter((r) => !keptIn(r, row.text ?? ''))
}

/** Every published file and draft row of a language, as the hadith scan reads them, with the draft's quotes. */
export function rowsOf(lang, muy, root = P('.')) {
  const out = []
  const pub = new Map()
  const draft = path.join(root, MUYASSAR_DIR, `${lang}.json`)
  const drafts = fs.existsSync(draft) ? JSON.parse(fs.readFileSync(draft, 'utf8')).rows : []
  const dr = new Map(drafts.map((r) => [r.id, r]))
  const dir = path.join(root, 'web/public/explain', lang)
  if (fs.existsSync(dir))
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue
      const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
      pub.set(d.id, d.text)
      if (muy.get(d.id)) out.push({ id: d.id, ar: muy.get(d.id), text: d.text ?? '', partialQuotes: dr.get(d.id)?.partialQuotes, humanQuotes: dr.get(d.id)?.humanQuotes, where: 'published' })
    }
  for (const r of drafts) if (pub.get(r.id) !== r.text) out.push({ id: r.id, ar: r.ar, text: r.text ?? '', partialQuotes: r.partialQuotes, humanQuotes: r.humanQuotes, where: pub.has(r.id) ? 'draft (differs from the published file)' : 'draft (not published)' })
  return out
}

export function scanAll({ langs = MUYASSAR_LANGS, root = P('.'), quran = loadQuran() } = {}) {
  const per = {}
  for (const lang of langs) {
    const found = []
    let n = 0
    for (const row of rowsOf(lang, quran.muyassar, root)) {
      n++
      const runs = rowRuns(row, quran)
      if (runs.length) found.push({ id: row.id, where: row.where, runs: runs.map((r) => ({ run: r.words.join(' '), words: r.words.length, refs: r.refs })) })
    }
    per[lang] = { scanned: n, found }
  }
  return per
}

export function reportMd(per) {
  const L = ['# Ayah wording of another sura in the Muyassar translations (decision 156)', '', `A run is ${MIN_QURAN_RUN} or more consecutive words of the Muyassar's Arabic that are also an ayah's wording in another sura, with no quote marker (an interjection between dashes does not cut it): it is quoted, not translated. Left out: runs made only of the ayat the text explains, runs within ${WINDOW_EDITS} word edits of those ayat's own wording (the Muyassar restating its ayah, review 31), runs the row quotes (partialQuotes, humanQuotes), and runs whose Arabic bytes the translation keeps.`, '', '| lang | texts | with a run | runs |', '| --- | --- | --- | --- |']
  for (const [lang, d] of Object.entries(per)) L.push(`| ${lang} | ${d.scanned} | ${d.found.length} | ${d.found.reduce((a, f) => a + f.runs.length, 0)} |`)
  for (const [lang, d] of Object.entries(per)) {
    if (!d.found.length) continue
    L.push('', `## ${lang}`, '')
    for (const f of d.found) for (const r of f.runs) L.push(`- ${f.id.replace(/^quran:/, '')} (${f.where}): «${r.run}» (${r.words} words), also ${r.refs.join(', ')}`)
  }
  return L.join('\n') + '\n'
}

async function main() {
  const a = process.argv.slice(2)
  const val = (f) => (a.includes(f) ? a[a.indexOf(f) + 1] : null)
  const langs = a.filter((x, i) => !x.startsWith('--') && a[i - 1] !== '--out' && a[i - 1] !== '--json')
  const per = scanAll({ langs: langs.length ? langs : MUYASSAR_LANGS })
  if (val('--out')) fs.writeFileSync(val('--out'), reportMd(per))
  if (val('--json')) fs.writeFileSync(val('--json'), JSON.stringify(per, null, 1))
  for (const [l, d] of Object.entries(per)) console.log(`${l}: ${d.scanned} texts, ${d.found.length} with a run, ${d.found.reduce((x, f) => x + f.runs.length, 0)} runs`)
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => (console.error(e), process.exit(1)))
