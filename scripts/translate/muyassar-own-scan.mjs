#!/usr/bin/env node
// Decision 177: the gap in check.mjs. Six or more consecutive words of the Muyassar's Arabic that are the wording of the ayah it
// explains, or of the four ayat before and after it, are ayah wording: quoted, never translated (CLAUDE.md §1, fixed point 3). The
// checker saw such a run only when a row declared it (partialQuotesOf), the decision-156 scan leaves the explained ayat's own words
// out on purpose, and the four-word rule catches only Arabic bytes copied into the translation. That is how ha 34:1
// «ما في السموات وما في الأرض» and ms 3:109 passed.
//
//   node scripts/translate/muyassar-own-scan.mjs [--json <file>] [lang …]
//
// A run is found with the checker's own ayahWordsOf (its folds: «السموات»/«السماوات», the open taa, the tanween alif …). It is covered
// when the row declares it: a humanQuotes `ar` (with its `edge`, as decision 163 reads it), a partialQuotes span (the transliteration
// spans of a Latin-script row are these), a braced quote of the Muyassar, hadithQuotes or hadithExceptions, or the Arabic bytes kept in
// the translation. Decision 173: a particle («قد», «إن», «إلا», «و»/«ف» on a particle, «ثم» …) in the sixth place, which opens a clause of the Muyassar's
// own, does not make a run of five words one. The scan only reports: check.mjs --muyassar shows each run as a warning.
import fs from 'node:fs'
import { ayahWordsOf, MUYASSAR_LANGS } from './check.mjs'
import { wordsOf, BREAK, keptIn } from './muyassar-hadith-scan.mjs'
import { humanQuoteSpans, quotedRun, EDGE_PARTICLE, loadQuran, rowsOf } from './muyassar-quran-scan.mjs'
import { P } from './sources.mjs'

export const MIN_OWN_RUN = 6
export const OWN_RADIUS = 4
/** A stretch of a declared span this long, found in a run, covers those words (a declaration of part of a longer run). */
const MIN_STRETCH = 3
/** ayahWordsOf wants a strict part of the ayah: a run that is a whole short ayah is read against it with a word added. */
const SENTINEL = 'ظظظظظظ'

/** The explained ayat of `id` (the ayah, or the ayat of its sura that share its Muyassar text), the four ayat before and after them:
 *  [{ aya, text, d }], d = 0 for the explained ones, else the distance from them. q: { ayahText(ref), muyassar?: Map }. */
export function neighbourhood(id, q) {
  const m = /^quran:(\d+):(\d+)$/.exec(id)
  if (!m) return []
  const sura = Number(m[1])
  const aya = Number(m[2])
  const mine = q.muyassar?.get(id)
  const same = (k) => k === aya || (q.muyassar && mine != null && q.muyassar.get(`quran:${sura}:${k}`) === mine)
  let lo = aya
  let hi = aya
  while (same(lo - 1)) lo--
  while (same(hi + 1)) hi++
  const out = []
  for (let k = lo - OWN_RADIUS; k <= hi + OWN_RADIUS; k++) {
    const text = k >= 1 ? q.ayahText(`${sura}:${k}`) : undefined
    if (text) out.push({ aya: k, text, d: k < lo ? lo - k : k > hi ? k - hi : 0 })
  }
  return out
}

/** The runs of 6+ words of `ar` that are wording of the ayat in `near`, before any declaration is read. Decision 173 is applied here
 *  to a run of exactly six words that opens or ends with a particle. Returns [{ words, refs }] (refs: "34:1", "34:2 (+1)"). */
/** The Muyassar's words, a full stop («.», «؟», «!» before a space or the end) cutting a run: the next sentence is the Muyassar's own beginning
 *  (53:29 «… إلا الحياة الدنيا. ذلك الذي هم عليه …», where «ذلك» is the first word of 53:30 by chance). Commas and «؛» do not cut. */
const tokens = (ar) => String(ar ?? '').split(/[.؟?!]+(?=\s|$)/).flatMap((seg, i) => (i ? [BREAK, ...wordsOf(seg)] : wordsOf(seg)))
export function wordingRuns(ar, sura, near, n = MIN_OWN_RUN) {
  if (!near.length) return []
  const ws = tokens(ar)
  const all = `${near.map((x) => x.text).join(' ')} ${SENTINEL}`
  const hit = new Array(ws.length).fill(false)
  for (let i = 0; i + n <= ws.length; i++) {
    const win = ws.slice(i, i + n)
    if (win.includes(BREAK)) continue
    if (ayahWordsOf(win.join(' '), all) !== null) for (let j = i; j < i + n; j++) hit[j] = true
  }
  const out = []
  for (let i = 0; i < ws.length; ) {
    if (!hit[i]) {
      i++
      continue
    }
    let j = i
    while (j < ws.length && hit[j]) j++
    out.push({ words: ws.slice(i, j), after: ws[j] ?? null })
    i = j
  }
  for (const r of out) {
    const s = r.words.join(' ')
    const labels = near.filter((x) => ayahWordsOf(s, `${x.text} ${SENTINEL}`) !== null).map((x) => (x.d === 0 ? `${sura}:${x.aya} (own)` : `${sura}:${x.aya} (±${x.d})`))
    r.refs = labels.length ? labels : [`${sura}:${near[0].aya}–${near[near.length - 1].aya} (a run across ayat)`]
  }
  return out
}

/** The spans a row declares, as { words, edge?, lo?, hi?, raw? } (words as wordsOf gives them; raw the Arabic with its marks, when the row has it). */
export function declaredSpans(row, ayahText) {
  const out = []
  for (const s of humanQuoteSpans(Array.isArray(row?.humanQuotes) ? row.humanQuotes : [], ayahText)) out.push(s)
  for (const q of Array.isArray(row?.humanQuotes) ? row.humanQuotes : []) if (typeof q?.ar === 'string' && q.ar.trim()) out.push({ words: wordsOf(q.ar), edge: [], raw: q.ar })
  const ar = String(row?.ar ?? '')
  const list = Array.isArray(row?.partialQuotes) ? row.partialQuotes : []
  for (const p of list) if (p && typeof p === 'object' && typeof p.ar === 'string') out.push({ words: wordsOf(p.ar), edge: [], raw: p.ar })
  // the Muyassar's own braces and, when the row names an unmarked partial quote by its ref, the spans it marks in «…» or "…"
  for (const m of ar.matchAll(/\{([^}]*)\}|﴿([^﴾]*)﴾/g)) out.push({ words: wordsOf((m[1] ?? m[2]).replace(/\(\d+:\d+\)/, ' ')), edge: [] })
  if (list.some((p) => typeof p === 'string')) for (const m of ar.matchAll(/«([^»]+)»|"([^"]+)"|“([^”]+)”/g)) out.push({ words: wordsOf(m[1] ?? m[2] ?? m[3]), edge: [] })
  for (const h of Array.isArray(row?.hadithQuotes) ? row.hadithQuotes : []) if (typeof h?.ar === 'string') out.push({ words: wordsOf(h.ar), edge: [] })
  for (const e of Array.isArray(row?.hadithExceptions) ? row.hadithExceptions : []) if (typeof e?.run === 'string') out.push({ words: wordsOf(e.run), edge: [] })
  return out.filter((s) => s.words.length)
}

/** The particles that may stand at the edge of a run: the checker's own (decision 156 review 32: «ثم», «و»/«ف» on a particle) and the bare ones
 *  the Muyassar's clause opens with («قد», «إن», «أن», «ما», «لا», «إلا», «لقد» …). */
const BARE_PARTICLE = /^(?:قد|إن|ان|أن|لقد|لا|لم|لن|ما|إذ|إذا|إلا|الا|لو|لما)$/
const particle = (w) => EDGE_PARTICLE.test(w ?? '') || BARE_PARTICLE.test(w ?? '')
/** Decision 173 on a run read: exactly six words whose sixth is a particle are five words and the opening of a clause of the Muyassar's own.
 *  The run is exactly six because the next Muyassar word is not the ayah's next word: the verb or the predicate that the particle opens is the
 *  Muyassar's. A particle that ends the text opens no clause, and the run stands. */
const dropped173 = (words, n, after) => words.length === n && particle(words[words.length - 1]) && after != null && after !== BREAK

/** The words of `run` that a declared span covers: the whole run (as decision 156 reads a quote), or the stretches of 3+ words it shares with one. */
function coverage(run, spans, text, n) {
  const words = run.words
  const str = words.join(' ')
  for (const s of spans) {
    if (quotedRun(words, s, n)) return null
    if (s.raw && words.length >= 2 && ayahWordsOf(str, s.raw) !== null) return null
  }
  if (keptIn(run, text)) return null
  const cov = new Array(words.length).fill(false)
  for (const s of spans)
    for (let i = 0; i < words.length; i++)
      for (let t = 0; t < s.words.length; t++) {
        let l = 0
        while (i + l < words.length && t + l < s.words.length && words[i + l] === s.words[t + l]) l++
        if (l >= Math.min(MIN_STRETCH, s.words.length)) for (let k = 0; k < l; k++) cov[i + k] = true
      }
  return cov
}

const wordingCache = new WeakMap()
/** One row's uncovered runs: row = { id, ar, text, partialQuotes?, humanQuotes?, hadithQuotes?, hadithExceptions? }; q as loadQuran gives. */
export function ownAyahRuns(row, q, n = MIN_OWN_RUN) {
  const sura = Number(/^quran:(\d+):/.exec(row.id)?.[1])
  let cache = wordingCache.get(q)
  if (!cache) wordingCache.set(q, (cache = new Map()))
  const ck = `${row.id}\n${row.ar}`
  if (!cache.has(ck)) cache.set(ck, wordingRuns(row.ar, sura, neighbourhood(row.id, q), n))
  const spans = declaredSpans(row, q.ayahText)
  const out = []
  for (const run of cache.get(ck)) {
    if (dropped173(run.words, n, run.after)) continue
    const cov = coverage(run, spans, row.text ?? '', n)
    if (cov === null) continue
    for (let i = 0; i < run.words.length; ) {
      if (cov[i]) {
        i++
        continue
      }
      let j = i
      while (j < run.words.length && !cov[j]) j++
      const words = run.words.slice(i, j)
      i = j
      if (words.length >= n && !dropped173(words, n, j <= run.words.length - 1 ? run.words[j] : run.after)) out.push({ words, refs: run.refs })
    }
  }
  return out
}

export function scanOwn({ langs = MUYASSAR_LANGS, quran = loadQuran(), root = P('.') } = {}) {
  const per = {}
  for (const lang of langs) {
    const found = []
    let n = 0
    for (const row of rowsOf(lang, quran.muyassar, root)) {
      n++
      const runs = ownAyahRuns(row, quran)
      if (runs.length) found.push({ id: row.id, where: row.where, runs: runs.map((r) => ({ run: r.words.join(' '), words: r.words.length, refs: r.refs })) })
    }
    per[lang] = { scanned: n, found }
  }
  return per
}

async function main() {
  const a = process.argv.slice(2)
  const val = (f) => (a.includes(f) ? a[a.indexOf(f) + 1] : null)
  const langs = a.filter((x, i) => !x.startsWith('--') && a[i - 1] !== '--out' && a[i - 1] !== '--json')
  const per = scanOwn({ langs: langs.length ? langs : MUYASSAR_LANGS })
  if (val('--json')) fs.writeFileSync(val('--json'), JSON.stringify(per, null, 1))
  for (const [l, d] of Object.entries(per)) console.log(`${l}: ${d.scanned} texts, ${d.found.length} with a run, ${d.found.reduce((x, f) => x + f.runs.length, 0)} runs`)
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => (console.error(e), process.exit(1)))
