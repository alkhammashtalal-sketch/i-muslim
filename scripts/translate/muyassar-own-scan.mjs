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
// own, does not make a run of five words one. Decision 101: an interjection between dashes does not cut a run (a second reading without it).
// Decision 115: a formula of glorifying or blessing between the ayah's words does not cut it either. A full stop cuts a run only at an
// ayah's end, never inside one ayah (decisions 101 and 106; see wordingRuns). Blind spot: a humanQuotes
// entry with no `ar` covers its whole ayah (decision 163 legacy). The scan only reports: check.mjs --muyassar shows each run as a warning.
import fs from 'node:fs'
import { arWords, ayahWordsOf, foldWord, MUYASSAR_LANGS } from './check.mjs'
import { wordsOf, BREAK, BLESSING, GLORY, keptIn } from './muyassar-hadith-scan.mjs'
import { humanQuoteSpans, quotedRun, EDGE_PARTICLE, loadQuran, rowsOf, withoutInterjections } from './muyassar-quran-scan.mjs'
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

const FORMULA = '\u0001'
/** The Muyassar's words, and the places of its full stops («.», «؟», «!» before a space or the end): { ws, raw, stops }. ws: the words as
 *  wordsOf gives them (folded); raw: the same words unfolded (the open taa of decision 99 is read on the written «ة», which the fold turns
 *  into «ه»); stops: the indexes i with a stop just before word i. Commas, «؛» and «:» are not stops. Decision 115: a formula of glorifying
 *  or blessing that the Muyassar sets between the ayah's words («تعالى», «عز وجل», «عليه السلام»: what wordsOf marks as a BREAK) does not
 *  cut the run, so it is left out here (5:75 «ما المسيح ابن مريم عليه السلام إلا رسول»); the hadith scan's reason for the break (a formula
 *  is not the Prophet's wording) does not hold for the ayah's own words, which must stand consecutively in the ayah anyway. */
function sentenceWords(ar) {
  const ws = []
  const raw = []
  const stops = new Set()
  const blank = (m) => m.split(' ').map(() => FORMULA).join(' ')
  String(ar ?? '')
    .split(/[.؟?!]+(?=\s|$)/)
    .forEach((seg, i) => {
      if (i && ws.length) stops.add(ws.length)
      const r = arWords(seg)
      const f = r.map(foldWord)
      const marked = f.join(' ').replace(BLESSING, blank).replace(GLORY, blank).split(' ')
      for (let k = 0; k < f.length; k++)
        if (marked[k] !== FORMULA) {
          ws.push(f[k])
          raw.push(r[k])
        }
    })
  return { ws, raw, stops }
}

/** A loose key of a word, the same for any two words ayahWordsOf may take for one (its folds: a final «ي» or «ا», the open taa, «أن لا»/«ألا»),
 *  so that a window holding a word no near ayah can match is never read (the checker's matcher is slow on a whole neighbourhood). */
const looseKey = (w) => (/^[وف]?(?:أن|ألا|لا)$/.test(w) ? 'أن' : w.replace(/[يا]+$/, '').replace(/[تهة]$/, 'ه'))
function nearKeys(near) {
  const keys = new Set()
  for (const x of near) {
    for (const m of String(x.text).matchAll(/\S+/g)) for (const w of arWords(m[0])) keys.add(looseKey(foldWord(w)))
    for (const w of wordsOf(x.text)) keys.add(looseKey(w))
  }
  return keys
}

/** The runs of 6+ words of `ar` that are wording of the ayat in `near`, before any declaration is read: [{ words, refs, after }]
 *  (refs: "34:1 (own)", "34:2 (±1)"; after: the Muyassar's next word, BREAK at a full stop, null at the end).
 *  A full stop (review of decision 177, on decisions 101 and 106) cuts a run only where the ayah does not go on across it: the words on its two
 *  sides must be next to each other in one ayah. So a run the Muyassar carries over a stop inside one ayah is one run (39:9 «… رحمة ربه؟
 *  قل …», 2:214 «متى نصر الله؟ ألا إن نصر الله قريب», 2:261 «… مائة حبة. والله يضاعف»), and a stop at an ayah's end cuts: the next
 *  sentence is the Muyassar's own, even when its first word is the next ayah's first word (53:29 «… إلا الحياة الدنيا. ذلك الذي هم عليه …»,
 *  «ذلك» of 53:30; decision 71: a word or two after the sentence boundary stay translated). */
export function wordingRuns(ar, sura, near, n = MIN_OWN_RUN) {
  if (!near.length) return []
  const { ws, raw, stops } = sentenceWords(ar)
  const keys = nearKeys(near)
  const ok = ws.map((w) => keys.has(looseKey(w)))
  const all = `${near.map((x) => x.text).join(' ')} ${SENTINEL}`
  const oneAyah = (a, b) => near.some((x) => ayahWordsOf(`${a} ${b}`, `${x.text} ${SENTINEL}`) !== null)
  const hit = new Array(ws.length).fill(false)
  const bridged = new Set()
  let good = 0
  for (let k = 0; k < Math.min(n - 1, ws.length); k++) good = ok[k] ? good + 1 : 0
  for (let i = 0; i + n <= ws.length; i++) {
    // good: how many words end the window at i + n - 1 with a key of the neighbourhood, in a row
    good = ok[i + n - 1] ? good + 1 : 0
    if (good < n) continue
    const inner = []
    for (let s = i + 1; s < i + n; s++) if (stops.has(s)) inner.push(s)
    if (!inner.every((s) => oneAyah(raw[s - 1], raw[s]))) continue
    if (ayahWordsOf(raw.slice(i, i + n).join(' '), all) === null) continue
    for (let j = i; j < i + n; j++) hit[j] = true
    for (const s of inner) bridged.add(s)
  }
  const cut = (j) => stops.has(j) && !bridged.has(j)
  const out = []
  for (let i = 0; i < ws.length; ) {
    if (!hit[i]) {
      i++
      continue
    }
    let j = i + 1
    while (j < ws.length && hit[j] && !cut(j)) j++
    out.push({ words: ws.slice(i, j), raw: raw.slice(i, j), before: i === 0 ? null : stops.has(i) ? BREAK : ws[i - 1], after: j >= ws.length ? null : stops.has(j) ? BREAK : ws[j] })
    i = j
  }
  for (const r of out) {
    const s = r.raw.join(' ')
    const labels = near.filter((x) => ayahWordsOf(s, `${x.text} ${SENTINEL}`) !== null).map((x) => (x.d === 0 ? `${sura}:${x.aya} (own)` : `${sura}:${x.aya} (±${x.d})`))
    r.refs = labels.length ? labels : [`${sura}:${near[0].aya}–${near[near.length - 1].aya} (a run across ayat)`]
    delete r.raw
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
/** Decision 180: a relative noun («الذين», «التي» …) that heads a clause of the Muyassar's own is read as the particles are. */
const RELATIVE = /^[وف]?(?:الذي|الذين|التي|اللاتي|اللائي|اللذان|اللذين|اللتان|اللتين)$/
const particle = (w) => EDGE_PARTICLE.test(w ?? '') || BARE_PARTICLE.test(w ?? '') || RELATIVE.test(w ?? '')
/** Decision 173 (b) on the trailing edge: a particle (or «و»/«ف» on a subject pronoun: the checker's «وهم», and «ونحن» of 3:84 «… منهم،
 *  ونحن لله وحده منقادون») that opens a clause of the Muyassar's own is not the ayah's wording. It opens the Muyassar's clause when the next
 *  Muyassar word is not the ayah's next word (else the run would go on). A particle that ends the text opens no clause, and the run stands. */
const TRAIL_PRONOUN = /^[وف](?:نحن|أنتم|أنتن|أنت|أنا|هن|هما|أنتما)$/
const trailOut = (w, after) => (particle(w) || TRAIL_PRONOUN.test(w ?? '')) && after != null && after !== BREAK
/** Decision 182 on the leading edge (the reviews' reading of decision 173 there, 2:220 and 34:12): the mirror of a particle that opens the
 *  Muyassar's next clause is a preposition governed by the Muyassar's word before it, whose head stands outside the run: 2:220 «في» of
 *  «فيما ينفعكم» (decision 179), 34:12 «من الجن» of «وسخرنا له», 33:53 «لكم» of «وما ينبغي». A word at the start of the text or of a sentence
 *  has no such head, and stays. A particle at the leading edge, bare or joined («قد» of 60:1, «إذا» of 84:21, «ما» of 34:1, «ولا» of 3:84,
 *  «ثم لا» of 2:262), and a relative noun there, head the ayah's words that follow them, whose verb is the ayah's: they stay (decision 173 (b),
 *  decision 180 (b)). An adverb stays too (33:5 «عند», decision 182). Only a bare preposition is read so: with «و»/«ف» its head is not
 *  known from the word before. */
const PREPOSITION = /^(?:في|فيه|فيها|فيهم|فيكم|من|منه|منها|منهم|منكم|عن|عنه|عنها|عنهم|عنكم|على|عليه|عليها|عليهم|عليكم|علينا|إلى|إليه|إليها|إليهم|إليكم|إلينا|له|لها|لهم|لكم|لنا|لك|به|بها|بهم|بكم|بنا|بك)$/
const leadOut = (w, before) => PREPOSITION.test(w ?? '') && before != null && before !== BREAK
/** The run's words that are the ayah's wording once its excluded edges are left out: under `n` is no run (decision 173: six words whose sixth
 *  opens the Muyassar's clause are five; 33:53 «لكم أن تؤذوا رسول الله ولا أن», both edges out, is five). `before`/`after` undefined: that
 *  edge touches a declared word of the ayah, so it is the ayah's and stays. */
const tooShort = (words, n, before, after) => words.length - (leadOut(words[0], before) ? 1 : 0) - (trailOut(words[words.length - 1], after) ? 1 : 0) < n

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
  if (!cache.has(ck)) {
    // decision 101: an interjection between two dashes does not cut a run; the text is read a second time without it (as the quran scan does)
    const near = neighbourhood(row.id, q)
    const runs = wordingRuns(row.ar, sura, near, n)
    const bare = withoutInterjections(row.ar)
    if (bare !== String(row.ar ?? '')) runs.push(...wordingRuns(bare, sura, near, n))
    // a run read within a longer one (the same words, the interjection left out) is that run
    const inside = (r, x) => x !== r && x.words.length > r.words.length && ` ${x.words.join(' ')} `.includes(` ${r.words.join(' ')} `)
    const same = (r, x) => x.words.join(' ') === r.words.join(' ')
    cache.set(ck, runs.filter((r, i) => !runs.some((x, k) => inside(r, x) || (k < i && same(r, x)))))
  }
  const runs = cache.get(ck)
  if (!runs.length) return []
  const spans = declaredSpans(row, q.ayahText)
  const out = []
  for (const run of runs) {
    if (tooShort(run.words, n, run.before, run.after)) continue
    const cov = coverage(run, spans, row.text ?? '', n)
    if (cov === null) continue
    for (let i = 0; i < run.words.length; ) {
      if (cov[i]) {
        i++
        continue
      }
      const i0 = i
      let j = i
      while (j < run.words.length && !cov[j]) j++
      const words = run.words.slice(i, j)
      i = j
      // decision 173 (b): an edge word next to the run's own declared words (covered) hangs on the ayah's wording: it stands
      if (words.length >= n && !tooShort(words, n, i0 === 0 ? run.before : undefined, j === run.words.length ? run.after : undefined)) out.push({ words, refs: run.refs })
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
