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
//
// Decision 245 (b), as decision 201 (b) did for the own scan: a «و»/«ف» at the head of a run's first word is read without it, on the
// Muyassar's side and on the ayah's (20:7 «فإن الله لا يخفى عليه شيء» is 3:5 «إن الله لا يخفى عليه شيء»), and a quote that says the run
// with or without that letter declares it.
import fs from 'node:fs'
import path from 'node:path'
import { MUYASSAR_DIR, MUYASSAR_LANGS } from './check.mjs'
import { wordsOf, BREAK, keptIn } from './muyassar-hadith-scan.mjs'
import { P } from './sources.mjs'

/** The rules of the later decisions, each by its name, that a measurement may turn off (MUYASSAR_SCAN_OFF=name,name …): what a rule
 *  brings is what goes when it is off. Read by this scan ('lead-conj') and the own scan. Empty in use. */
export const SCAN_OFF = new Set(String(process.env.MUYASSAR_SCAN_OFF ?? '').split(',').filter(Boolean))
/** Decision 245 (b): the word without a «و»/«ف» at its head (two letters left at least), or null. */
export const leadBare = (w) => (!SCAN_OFF.has('lead-conj') && /^[وف]../.test(w ?? '') ? w.slice(1) : null)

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
export const withoutInterjections = (ar) => String(ar ?? '').replace(/-\s*[^-\n]{1,40}?\s*-/g, ' ')

/** The Quran's 6-word keys: Map key → Set of "s:a" where the key starts (a key runs on across the ayat of a sura). rows: [{ sura, aya, text }]. */
export function quranRunIndex(rows, n = MIN_QURAN_RUN) {
  const idx = new Map()
  let sura = null
  let ws = []
  let at = []
  const flush = () => {
    for (let i = 0; i + n <= ws.length; i++) {
      // decision 245 (b): the key is read without the «و»/«ف» of its first word too
      const keys = [ws.slice(i, i + n).join(' ')]
      const b = leadBare(ws[i])
      if (b) keys.push([b, ...ws.slice(i + 1, i + n)].join(' '))
      for (const k of keys) {
        let s = idx.get(k)
        if (!s) idx.set(k, (s = new Set()))
        for (const a of new Set(at.slice(i, i + n))) s.add(`${sura}:${a}`)
      }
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
/** A run the row quotes: its words stand consecutively in the quoted span's words, or (decision 156, triage §1.4) all but one edge
 *  word that is a «و»/«ف»/«ثم» particle opening the Muyassar's next clause (15:86 «… في السماء ولا» ← 3:5; the quote is the six words).
 *  Decision 163: a span whose quote declares an `edge` word (the one word beside its `ar` in the ayah that serves the Muyassar's own clause,
 *  «شيء» in 15:86, «أولئك» in 57:19) leaves that word out on its own side only (`lo` before the span, `hi` after it), and the rest of the run
 *  must then begin the span (or end it) where the edge stands beside it in the ayah (review 33: an edge of one side, or the same word met
 *  elsewhere, hid a translated word of another ayah's run). An edge particle may go at the other end, as before. */
export function quotedRun(words, q, n) {
  const sw = q.words
  const text = sw.join(' ')
  if (keptIn({ words }, text)) return true
  // decision 245 (b): the run's first word, or the quote's, read without its «و»/«ف»
  const bw = leadBare(words[0])
  const bs = leadBare(sw[0])
  if (bw && keptIn({ words: [bw, ...words.slice(1)] }, text)) return true
  if (bs && (keptIn({ words }, [bs, ...sw.slice(1)].join(' ')) || (bw && keptIn({ words: [bw, ...words.slice(1)] }, [bs, ...sw.slice(1)].join(' '))))) return true
  const particle = (w) => words.length - 1 >= n && EDGE_PARTICLE.test(w ?? '')
  if (particle(words[0]) && keptIn({ words: words.slice(1) }, text)) return true
  if (particle(words[words.length - 1]) && keptIn({ words: words.slice(0, -1) }, text)) return true
  const prefix = (ws) => ws.length > 0 && ws.length <= sw.length && ws.every((x, k) => sw[k] === x)
  const suffix = (ws) => ws.length > 0 && ws.length <= sw.length && ws.every((x, k) => sw[sw.length - ws.length + k] === x)
  if (q.lo && words[0] === q.lo) {
    if (prefix(words.slice(1))) return true
    if (particle(words[words.length - 1]) && prefix(words.slice(1, -1))) return true
  }
  if (q.hi && words[words.length - 1] === q.hi) {
    if (suffix(words.slice(0, -1))) return true
    if (particle(words[0]) && suffix(words.slice(1, -1))) return true
  }
  return false
}

function runsOf(ws, ref, idx, opts, n) {
  const sura = String(ref).split(':')[0]
  const hit = new Array(ws.length).fill(null)
  for (let i = 0; i + n <= ws.length; i++) {
    if (!solid(ws, i, n)) continue
    // decision 245 (b): and the key without the «و»/«ف» of the Muyassar's first word
    const b = leadBare(ws[i])
    const refs = new Set([...(idx.get(ws.slice(i, i + n).join(' ')) ?? []), ...((b && idx.get([b, ...ws.slice(i + 1, i + n)].join(' '))) || [])])
    if (!refs.size) continue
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
    if ((opts.quoted ?? []).some((q) => quotedRun(words, q, n))) continue
    runs.push({ words, refs })
  }
  return runs
}

/** Decision 163: the Arabic a `humanQuotes` entry says is its `ar` (the words of the run, whole words of the ayah `ref`), not the whole ayah
 *  by assumption. The entries of one ayah whose `ar` lie side by side in it (42:11: «لكم من أنفسكم أزواجا» and «لتسكنوا إليها وجعل») are one span
 *  of their union. An entry with no `ar` is still read as the whole ayah, as before (a language whose rows are not yet given theirs); an `edge` word
 *  (one word beside `ar` in the ayah) is left outside the span, declared, on its own side: `lo` (the ayah word before the span) or `hi` (the
 *  word after it). An `ar` that is not consecutive words of its ayah covers nothing (review 33; the checker names it). Returns [{ words, edge, lo?, hi? }]. */
export function humanQuoteSpans(quotes, ayahText) {
  const out = []
  const by = new Map()
  for (const q of quotes) {
    if (!q?.ref) continue
    const aw = wordsOf(ayahText(q.ref) ?? '')
    const w = typeof q.ar === 'string' && q.ar.trim() ? wordsOf(q.ar) : null
    if (!w) {
      out.push({ words: aw, edge: [] })
      continue
    }
    let at = -1
    for (let i = 0; i + w.length <= aw.length && at < 0; i++) if (w.every((x, k) => aw[i + k] === x)) at = i
    if (at < 0) continue
    else {
      if (!by.has(q.ref)) by.set(q.ref, { aw, parts: [] })
      by.get(q.ref).parts.push({ s: at, e: at + w.length, edge: wordsOf(q.edge ?? '') })
    }
  }
  const tails = new Map() // "S:A" → the span that ends the ayah (its words), for the join below
  const heads = new Map() // "S:A" → the span that begins the ayah
  for (const [ref, { aw, parts }] of by.entries()) {
    parts.sort((a, b) => a.s - b.s)
    const merged = []
    for (const p of parts) {
      const last = merged[merged.length - 1]
      if (last && p.s <= last.e) {
        last.e = Math.max(last.e, p.e)
        last.edge.push(...p.edge)
      } else merged.push({ ...p, edge: [...p.edge] })
    }
    for (const m of merged) {
      const span = { words: aw.slice(m.s, m.e), edge: m.edge }
      if (m.s > 0 && m.edge.includes(aw[m.s - 1])) span.lo = aw[m.s - 1]
      if (m.e < aw.length && m.edge.includes(aw[m.e])) span.hi = aw[m.e]
      out.push(span)
      if (m.e === aw.length) tails.set(ref, span)
      if (m.s === 0) heads.set(ref, span)
    }
  }
  // add239 §1.3: the Muyassar may say one run of an ayah's wording that goes across two ayat (16:27–28: «ما كانوا يعبدون من دون الله» is
  // the end of 37:22 and the beginning of 37:23). Two quotes of consecutive ayat of one sura, the first ending its ayah and the second
  // beginning the next, cover that run together; each is still checked on its own against the human translation of its ayah
  // (humanQuoteArErrors), so the joined words are the Quran's own, in order.
  for (const [ref, tail] of tails) {
    const [s, a] = ref.split(':').map(Number)
    const head = heads.get(`${s}:${a + 1}`)
    if (head) out.push({ words: [...tail.words, ...head.words], edge: [] })
  }
  return out
}

/** The spans a row quotes: partialQuotes' Arabic, and the Arabic its humanQuotes say (decision 163: their `ar`; the whole ayah when an entry has none). */
export function quotedSpans(row, ayahText) {
  const out = []
  for (const p of Array.isArray(row?.partialQuotes) ? row.partialQuotes : []) out.push({ words: wordsOf(typeof p === 'string' ? ayahText(p) ?? '' : p?.ar ?? ''), edge: [] })
  out.push(...humanQuoteSpans(Array.isArray(row?.humanQuotes) ? row.humanQuotes : [], ayahText))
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
      if (muy.get(d.id)) out.push({ id: d.id, ar: muy.get(d.id), text: d.text ?? '', partialQuotes: dr.get(d.id)?.partialQuotes, humanQuotes: dr.get(d.id)?.humanQuotes, hadithQuotes: dr.get(d.id)?.hadithQuotes, hadithExceptions: dr.get(d.id)?.hadithExceptions, where: 'published' })
    }
  for (const r of drafts) if (pub.get(r.id) !== r.text) out.push({ id: r.id, ar: r.ar, text: r.text ?? '', partialQuotes: r.partialQuotes, humanQuotes: r.humanQuotes, hadithQuotes: r.hadithQuotes, hadithExceptions: r.hadithExceptions, where: pub.has(r.id) ? 'draft (differs from the published file)' : 'draft (not published)' })
  return out
}

export function scanAll({ langs = MUYASSAR_LANGS, root = P('.'), quran = loadQuran() } = {}) {
  const per = {}
  for (const lang of langs) {
    const found = []
    let n = 0
    let noAr = 0
    for (const row of rowsOf(lang, quran.muyassar, root)) {
      n++
      noAr += (Array.isArray(row.humanQuotes) ? row.humanQuotes : []).filter((q) => !(typeof q?.ar === 'string' && q.ar.trim())).length
      const runs = rowRuns(row, quran)
      if (runs.length) found.push({ id: row.id, where: row.where, runs: runs.map((r) => ({ run: r.words.join(' '), words: r.words.length, refs: r.refs })) })
    }
    per[lang] = { scanned: n, found, noAr }
  }
  return per
}

export function reportMd(per) {
  const L = ['# Ayah wording of another sura in the Muyassar translations (decision 156)', '', `A run is ${MIN_QURAN_RUN} or more consecutive words of the Muyassar's Arabic that are also an ayah's wording in another sura, with no quote marker (an interjection between dashes does not cut it): it is quoted, not translated. Left out: runs made only of the ayat the text explains, runs within ${WINDOW_EDITS} word edits of those ayat's own wording (the Muyassar restating its ayah, review 31), runs the row quotes (partialQuotes, and the Arabic «ar» that each humanQuotes entry says, decision 163: a run that «ar» does not cover is a run, whole-ayah assumed only for an entry with no «ar»), and runs whose Arabic bytes the translation keeps.`, '', '| lang | texts | with a run | runs | humanQuotes with no «ar» (read as the whole ayah) |', '| --- | --- | --- | --- | --- |']
  for (const [lang, d] of Object.entries(per)) L.push(`| ${lang} | ${d.scanned} | ${d.found.length} | ${d.found.reduce((a, f) => a + f.runs.length, 0)} | ${d.noAr ?? 0} |`)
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
  for (const [l, d] of Object.entries(per)) console.log(`${l}: ${d.scanned} texts, ${d.found.length} with a run, ${d.found.reduce((x, f) => x + f.runs.length, 0)} runs${d.noAr ? `, ${d.noAr} humanQuotes without ar` : ''}`)
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => (console.error(e), process.exit(1)))
