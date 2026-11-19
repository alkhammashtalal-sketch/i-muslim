// Add-on 0072-add178 §3.4 (tier 3 of the Beautiful Names): finds, in a scholar's Arabic sentence, the runs of three
// words or more that are the words of an ayah (data/processed/quran.jsonl) or of a hadith (data/processed/hadith.jsonl,
// the Arabic rows), by decisions-1.3 #114 / #133 rule A: such a run is never translated by us; it is quoted in its human
// translation (a whole ayah: the app's ayah-meaning data in the language) or kept in Arabic between « ».
//
//   node scripts/names/sharh-runs.mjs            prints how many unique texts have runs
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...p) => path.join(ROOT, ...p)
export const RUN_MIN = 3
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭ​-‏ـ]/g
/** A word without vowel marks, hamza forms folded, no punctuation. */
export const norm = (w) =>
  w.normalize('NFD').replace(MARKS, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^ء-ي]/g, '')
/** The words of a text with their offsets: [{ w, s, e }]; punctuation-only tokens are skipped. */
export function tokens(text) {
  const out = []
  const re = /\S+/g
  let m
  while ((m = re.exec(text))) {
    const w = norm(m[0])
    if (w) out.push({ w, s: m.index, e: m.index + m[0].length })
  }
  return out
}
/** Strip the trailing/leading marks that are not letters (a comma, a brace) from a span's ends. */
function trimSpan(text, s, e) {
  while (s < e && !/[ء-يٱ-ۓ]/.test(text[s])) s++
  while (e > s && !/[ء-يؐ-ًؚ-ٰٟۖ-ۭ]/.test(text[e - 1])) e--
  return [s, e]
}

/** Function words and pious formulas: a run made of them alone (على أن لا، الله عز وجل، صلى الله عليه وسلم) is common Arabic, not
 *  the words of an ayah or a hadith. A run counts as an ayah's or a hadith's words (rule A, decisions-1.3 #114) when it has at
 *  least CONTENT_MIN content words, and, for a hadith, at least HADITH_MIN words in all (measured on the 1,128 texts:
 *  the three-word hadith hits are all common collocations). */
export const CONTENT_MIN = 2
export const HADITH_MIN = 4
const STOP = new Set(
  ('من في علي الي عن ان ان ما لا لم لن لما هو هي هم هن هذا هذه ذلك تلك الذي التي الذين اذا اذ او ثم كل قد كان كانت يكون تكون ليس ليست بعض غير ' +
    'بل حتي مع بين عند عندما بها به له لها لهم عليه عليها عليهم منه منها فيه فيها عنه عنها اي ايضا وقد كما انه انها لان لكن الا ' +
    'الله عز وجل سبحانه وتعالي تعالي النبي رسول صلي وسلم رضي عنه عنهما عنها قال قالت يقول وقال انا انت نحن ابن عباس عكرمه ابراهيم السلام قالها').split(' '),
)
const isStop = (w) => STOP.has(w) || STOP.has(w.replace(/^[وفبكل]/, '')) || STOP.has(w.replace(/^(ال)/, ''))
export const contentWords = (ws) => ws.filter((w) => !isStop(w)).length

let idx = null
/** The 3-gram indexes of the Quran and of the hadith text (built once). */
export async function index() {
  if (idx) return idx
  const quran = new Map() // 3-gram -> [{ id, i }]
  const ayat = new Map() // id -> normalized words
  for (const l of fs.readFileSync(P('data/processed/quran.jsonl'), 'utf8').split('\n')) {
    if (!l.trim()) continue
    const d = JSON.parse(l)
    if (d.kind !== 'ayah' || !d.text) continue
    const ws = tokens(d.text).map((t) => t.w)
    ayat.set(d.id, { ws, sura: d.sura, aya: d.aya, text: d.text, text_en: d.text_en })
    for (let i = 0; i + RUN_MIN <= ws.length; i++) {
      const k = ws.slice(i, i + RUN_MIN).join(' ')
      if (!quran.has(k)) quran.set(k, [])
      quran.get(k).push({ id: d.id, i })
    }
  }
  const hadith = new Map()
  const hws = new Map()
  const rl = readline.createInterface({ input: fs.createReadStream(P('data/processed/hadith.jsonl')), crlfDelay: Infinity })
  for await (const l of rl) {
    if (!l.includes('"lang": "ar"') && !l.includes('"lang":"ar"')) continue
    const d = JSON.parse(l)
    if (d.lang !== 'ar' || !d.hadeeth) continue
    const ws = tokens(d.hadeeth).map((t) => t.w)
    hws.set(d.id, ws)
    for (let i = 0; i + RUN_MIN <= ws.length; i++) {
      const k = ws.slice(i, i + RUN_MIN).join(' ')
      if (!hadith.has(k)) hadith.set(k, [])
      hadith.get(k).push({ id: d.id, i })
    }
  }
  idx = { quran, ayat, hadith, hws }
  return idx
}

/** Longest common run starting at word a of A and b of B. */
const ext = (A, a, B, b) => {
  let n = 0
  while (a + n < A.length && b + n < B.length && A[a + n] === B[b + n]) n++
  return n
}

/** The runs of an Arabic sentence: [{ s, e, text, kind: 'ayah'|'hadith', id, whole?: bool }], non-overlapping, longest first. */
export async function runsOf(text) {
  const { quran, ayat, hadith, hws } = await index()
  const T = tokens(text)
  const W = T.map((t) => t.w)
  const found = []
  for (let a = 0; a + RUN_MIN <= W.length; a++) {
    const k = W.slice(a, a + RUN_MIN).join(' ')
    for (const h of quran.get(k) ?? []) {
      const B = ayat.get(h.id).ws
      const n = ext(W, a, B, h.i)
      found.push({ a, n, kind: 'ayah', id: h.id, b: h.i, blen: B.length })
    }
    for (const h of hadith.get(k) ?? []) {
      const n = ext(W, a, hws.get(h.id), h.i)
      found.push({ a, n, kind: 'hadith', id: h.id, b: h.i, blen: hws.get(h.id).length })
    }
  }
  found.sort((x, y) => y.n - x.n || (x.kind === 'ayah' ? -1 : 1) - (y.kind === 'ayah' ? -1 : 1) || x.a - y.a)
  const taken = new Array(W.length).fill(false)
  const out = []
  for (const f of found) {
    let ok = true
    for (let i = f.a; i < f.a + f.n; i++) if (taken[i]) ok = false
    if (!ok) continue
    for (let i = f.a; i < f.a + f.n; i++) taken[i] = true
    const [s, e] = trimSpan(text, T[f.a].s, T[f.a + f.n - 1].e)
    const ws = W.slice(f.a, f.a + f.n)
    if (contentWords(ws) < CONTENT_MIN || (f.kind === 'hadith' && f.n < HADITH_MIN)) continue
    out.push({ s, e, text: text.slice(s, e), kind: f.kind, id: f.id, words: f.n, whole: f.kind === 'ayah' && f.b === 0 && f.n === f.blen })
  }
  return out.sort((x, y) => x.s - y.s)
}
export const ayahOf = async (id) => (await index()).ayat.get(id)

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const q = JSON.parse(fs.readFileSync(P('data/names-quoted.json'), 'utf8')).entries
  const texts = new Set()
  for (const v of Object.values(q)) for (const t of ['meaning', 'easy', 'deep']) for (const it of v[t]) {
    if (it.kind === 'simple') { texts.add(it.text); for (const x of it.quotes ?? []) texts.add(x.text) }
    if (it.kind === 'quote') for (const x of it.quotes) texts.add(x.text)
  }
  let withRuns = 0, runs = 0, whole = 0, hd = 0
  for (const t of texts) { const r = await runsOf(t); if (r.length) withRuns++; runs += r.length; whole += r.filter((x) => x.whole).length; hd += r.filter((x) => x.kind === 'hadith').length }
  console.log(`${texts.size} unique texts, ${withRuns} with runs, ${runs} runs (${whole} whole ayat, ${hd} hadith)`)
}
