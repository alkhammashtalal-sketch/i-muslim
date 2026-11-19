// Add-on 0072-add177 §3د (Talal): the Beautiful Names outside Arabic, tier 1: under the Arabic name, its meaning in the
// reader's language. Its source, in the order of CLAUDE.md §1: a human translation (an IslamHouse names book in the
// language, matched name by name; `mark: "human"` with its source), else method 2 from the app's own short Arabic
// meaning of the name: the first «قراءة ميسرة» sentence of its card (data/names-quoted.json `easy`, a plain sentence of
// ours shown beside the scholar's words it simplifies), never an ayah or a hadith.
//
//   node scripts/names/i18n-check.mjs [lang …]          check data/method2/names/<lang>.json (all languages if none)
//   node scripts/names/i18n-check.mjs scope              the Arabic of each card, numbered (what is translated)
//   node scripts/names/i18n-check.mjs add <lang> <chunk.json>
//        chunk: { "_translator": "<model>", "<n>": ["<translation>", "<English back-translation, optional>"], … }; the Arabic is
//        taken from the data itself, every row checked, and a chunk with any fault refused whole.
//
// The checks, for each row:
//   1. its Arabic is byte for byte the card's short meaning now (a changed Arabic makes the row stale: refused);
//   2. the name: the translation writes the card's name as the names screens pronounce it in the language's script
//      (data/names-pron.json; in Arabic script the name as the card writes it), so the reader sees one name, not two;
//      and «الله» in the Arabic is the language glossary's own rendering (scripts/translate/glossary, `w.allah`);
//   3. no Arabic letter outside the name in a language not written in Arabic script; in one that is, not the Arabic
//      again; no Latin letter in a language not written in Latin letters (scripts/translate/check.mjs NON_LATIN);
//   4. machine rows are marked «ترجمة آلية», a draft with no reviewer or a reviewed row with its reviewer and the
//      reviewer's own back-translation into English (`back`, written by the independent review against the Arabic); a human row carries its book, its link and the translator as the book names them;
//   5. Thai is checked like the rest (decisions-1.3 #132 lifts the exclusion of #113): machine rows marked «ترجمة آلية»; a Thai
//      Muslim speaker's reading is a later improvement, asked in «ما يحتاجك».
// Exit code 1 on any fault. Checked in worker/test/names-i18n-0072-add177.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { NAMES, SCRIPT_OF, pronIn } from './pron.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...p) => path.join(ROOT, ...p)
export const NAMES_M2_DIR = 'data/method2/names'
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

/** The languages: every one of the registry but Arabic (shared/langs.ts), in its order. */
export const LANGS = Object.keys(SCRIPT_OF)
export const ARABIC_SCRIPT = new Set(['ur', 'fa', 'ps', 'ku'])
/** The cards whose Arabic sentence quotes three words or more of an ayah or a hadith (decisions-1.3 #133). */
export const RULE_A_ROWS = new Set([15, 16, 17, 50, 85, 93])
const NON_LATIN = new Set(['ur', 'fa', 'ps', 'ku', 'zh', 'ru', 'uz', 'am', 'ta', 'ml', 'th', 'ja', 'bn', 'hi'])
const AR_LETTER = /[ء-يٱ-ۓۺ-ۿ]/g
const LATIN_LETTER = /[A-Za-zÀ-ɏḀ-ỿ]/

/** The cards and the short Arabic meaning of each: the first `simple` item of its «قراءة ميسرة». */
export function scope() {
  const daily = readJson(P('data/names-daily.json'))
  const quoted = readJson(P('data/names-quoted.json')).entries
  return daily.entries.map((e) => {
    const s = (quoted[String(e.n)]?.easy ?? []).find((it) => it.kind === 'simple' && typeof it.text === 'string' && it.text.trim())
    return { n: e.n, name: e.name, ar: s ? s.text : null }
  })
}

/** Arabic with no vowel marks, split into words (to compare a sentence with a hadith's wording). */
const bareWords = (t) => t.normalize('NFD').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u200B-\u200F]/g, '').replace(/[^\u0621-\u064A\s]/g, ' ').split(/\s+/).filter(Boolean)
/** True when the two texts share three words or more in a row. */
export function shareRun(a, b, n = 3) {
  const A = bareWords(a)
  const B = bareWords(b)
  const grams = new Set()
  for (let i = 0; i + n <= B.length; i++) grams.add(B.slice(i, i + n).join(' '))
  for (let i = 0; i + n <= A.length; i++) if (grams.has(A.slice(i, i + n).join(' '))) return true
  return false
}
/** The Arabic sentences a card's data holds (names-quoted.json): every quote text and every plain sentence of its three tiers. */
let quotedCache = null
export function cardSentences(n) {
  quotedCache ??= readJson(P('data/names-quoted.json')).entries
  const e = quotedCache[String(n)] ?? {}
  const out = []
  for (const tier of ['meaning', 'easy', 'deep']) for (const it of e[tier] ?? []) {
    if (typeof it.text === 'string' && it.text.trim()) out.push({ text: it.text, tier, plain: true })
    for (const q of it.quotes ?? []) if (typeof q.text === 'string') out.push({ text: q.text, tier, author: q.author || q.by, book: q.book, ref: q.ref })
  }
  return out
}

const BY_AR = new Map(NAMES.map((e) => [e.ar, e]))
/** The name as the language's script pronounces it (the Arabic as written in Arabic script). */
export const nameIn = (lang, ar) => (ARABIC_SCRIPT.has(lang) ? ar : BY_AR.get(ar) ? pronIn(BY_AR.get(ar), SCRIPT_OF[lang]) : null)

export function allahIn(lang) {
  const f = P('scripts/translate/glossary', `${lang}.json`)
  if (!fs.existsSync(f)) return null
  const t = readJson(f).terms ?? {}
  return (t['w.allah'] ?? t['s.allah'])?.render ?? null
}

/** The names of «الله» and the card's own name that the Arabic sentence says (as whole words). */
function namesSaid(ar, card) {
  const word = (w) => new RegExp(`(^|[^\\u0621-\\u064A])${w}([^\\u0621-\\u064A]|$)`).test(ar)
  const out = []
  const own = card.name === 'الله' ? [] : card.name === 'القابض الباسط' || card.name === 'المقدم المؤخر' ? card.name.split(' ') : [card.name]
  for (const n of own) if (word(n)) out.push(n)
  return { own: out, allah: word('الله') }
}

/** The faults of one row, given the card it translates. */
export function rowFaults(lang, row, card) {
  const f = []
  if (!card) return [`${row.id}: no such card`]
  if (row.ar !== card.ar) f.push(`${row.id}: the Arabic is not the card's short meaning now`)
  const tr = typeof row.tr === 'string' ? row.tr.trim() : ''
  if (!tr) return [...f, `${row.id}: empty`]
  if (row.mark === 'human') {
    const s = row.source ?? {}
    if (!(s.book && /^https:\/\/islamhouse\.com\//.test(s.url ?? '') && s.translator !== undefined)) f.push(`${row.id}: a human row needs its book, link and translator`)
    return f
  }
  const said = namesSaid(card.ar, card)
  let rest = tr
  // Rule A (decisions-1.3 #114, #133): a run of three words or more of an ayah or a hadith is quoted in its human
  // translation (`kind: "human"`, with its source), or kept in Arabic (`kind: "arabic"`, a part of the Arabic sentence),
  // between quotation marks; only the words around it are ours. The quoted text is not checked as our words.
  const quotes = Array.isArray(row.quotes) ? row.quotes : []
  // Decision 135 (ج): where a language has no human translation of the hadith, the meaning line is a scholar's sentence of the
  // card itself, translated by method 2 (`basis`: the sentence, its scholar and book; it shares no three words in a row with
  // the hadith), and the hadith's Arabic follows it as evidence (`kind: "evidence"`, with its reference in `source`), last in
  // the line, never part of the meaning.
  const evidence = quotes.filter((q) => q?.kind === 'evidence')
  if (evidence.length) {
    const basis = Array.isArray(row.basis) ? row.basis : []
    const known = cardSentences(row.n)
    if (evidence.length !== 1) f.push(`${row.id}: one evidence quote only`)
    if (!basis.length) f.push(`${row.id}: an evidence quote needs the scholar's sentence it stands after (basis)`)
    for (const b of basis) {
      if (!(b && typeof b.ar === 'string' && b.ar.trim() && b.author && b.book)) f.push(`${row.id}: a basis sentence needs its Arabic, its scholar and its book`)
      else if (!known.some((k) => k.text.includes(b.ar))) f.push(`${row.id}: a basis sentence is not in the card's data`)
      else if (evidence.some((q) => shareRun(b.ar, q.text))) f.push(`${row.id}: a basis sentence quotes the hadith's wording`)
    }
    const last = evidence[0]
    if (!/hadeethenc/i.test(last.source ?? '')) f.push(`${row.id}: the evidence quote names its HadeethEnc reference`)
    if (!tr.trimEnd().endsWith(`«${last.text}»`)) f.push(`${row.id}: the evidence quote ends the line, between « »`)
  }
  for (const q of quotes) {
    if (!(q && typeof q.text === 'string' && q.text.trim() && (q.kind === 'human' || q.kind === 'arabic' || q.kind === 'evidence') && typeof q.source === 'string' && q.source.trim())) f.push(`${row.id}: a quote needs its text, its kind (human, arabic or evidence) and its source`)
    else if (!tr.includes(q.text)) f.push(`${row.id}: the quote is not in the translation`)
    else if (q.kind === 'arabic' && !card.ar.includes(q.text)) f.push(`${row.id}: an Arabic quote is not a part of the Arabic sentence`)
    else rest = rest.split(q.text).join(' ')
  }
  if (RULE_A_ROWS.has(row.n) && !quotes.length) f.push(`${row.id}: this card's sentence quotes an ayah or a hadith (rule A): it needs its quote`)
  for (const n of said.own) {
    const p = nameIn(lang, n)
    if (!p || !tr.includes(p)) f.push(`${row.id}: the name «${n}» is not written «${p}»`)
    else rest = rest.split(p).join(' ')
  }
  if (said.allah) {
    const a = allahIn(lang)
    if (a && !tr.includes(a)) f.push(`${row.id}: «الله» is not the glossary's «${a}»`)
    else if (a) rest = rest.split(a).join(' ')
  }
  if (ARABIC_SCRIPT.has(lang)) {
    if (tr === card.ar) f.push(`${row.id}: the Arabic again`)
  } else if ((rest.match(AR_LETTER) ?? []).length) f.push(`${row.id}: Arabic letters outside the name`)
  if (NON_LATIN.has(lang) && LATIN_LETTER.test(rest)) f.push(`${row.id}: Latin letters in a language not written in them`)
  // The back-translation into English is the reviewer's (an independent one, read against the Arabic); a draft may
  // carry the translator's, a reviewed row must carry one.
  if (row.status === 'reviewed' && !(typeof row.back === 'string' && row.back.trim())) f.push(`${row.id}: reviewed with no back-translation`)
  if (row.label !== 'ترجمة آلية') f.push(`${row.id}: not marked «ترجمة آلية»`)
  if (row.status === 'reviewed' ? !row.reviewer : row.status !== 'draft' || row.reviewer) f.push(`${row.id}: status and reviewer disagree`)
  return f
}

const fileOf = (lang) => P(NAMES_M2_DIR, `${lang}.json`)
export const readFile = (lang) => (fs.existsSync(fileOf(lang)) ? readJson(fileOf(lang)) : null)

export function header(lang) {
  return {
    lang,
    set: 'names',
    about:
      "The Beautiful Names' short meaning in the language (add-on 0072-add177 §3د, tier 1), shown under the Arabic name with its pronunciation. A human translation first (`mark: \"human\"`: an IslamHouse names book in the language, matched name by name, its words as the book gives them, with the book, the translator and the link), else method 2 (CLAUDE.md §1, rule 2): `ar` is the card's own short meaning byte for byte (the first «قراءة ميسرة» sentence of data/names-quoted.json, a plain sentence of the app's, never an ayah or a hadith), `tr` its translation with the name written as the names screens pronounce it, `back` the translation back into English for the reviewer. Draft until an independent review by another model passes it; shown then marked «ترجمة آلية» with the Arabic name beside it (scripts/names/i18n-build.mjs).",
    source: 'data/names-quoted.json `easy` (the first `simple` item of each card)',
    label: 'ترجمة آلية',
    rows: [],
  }
}

function writeFile(lang, d) {
  d.rows.sort((a, b) => a.n - b.n)
  fs.mkdirSync(P(NAMES_M2_DIR), { recursive: true })
  const f = fileOf(lang)
  const tmp = `${f}.tmp-${process.pid}`
  fs.writeFileSync(tmp, JSON.stringify(d, null, 1) + '\n')
  fs.renameSync(tmp, f)
}

/** Check every language's file; returns the faults. */
export function checkAll(langs = LANGS) {
  const cards = new Map(scope().map((c) => [c.n, c]))
  const faults = []
  for (const lang of langs) {
    const d = readFile(lang)
    if (!d) continue
    const seen = new Set()
    for (const r of d.rows) {
      if (seen.has(r.n)) faults.push(`${lang} ${r.id}: twice`)
      seen.add(r.n)
      if (r.id !== `name-${r.n}.meaning`) faults.push(`${lang} ${r.id}: the id is not name-<n>.meaning`)
      faults.push(...rowFaults(lang, r, cards.get(r.n)).map((x) => `${lang} ${x}`))
    }
  }
  return faults
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, ...args] = process.argv.slice(2)
  if (cmd === 'scope') {
    for (const c of scope()) console.log(`${c.n}\t${c.name}\t${c.ar}`)
  } else if (cmd === 'add') {
    const [lang, chunkFile] = args
    if (!LANGS.includes(lang)) throw new Error(`no language ${lang}`)
    const chunk = readJson(chunkFile)
    const translator = chunk._translator
    if (!translator) throw new Error('the chunk names no _translator')
    const cards = new Map(scope().map((c) => [c.n, c]))
    const d = readFile(lang) ?? header(lang)
    const rows = []
    const faults = []
    for (const [k, v] of Object.entries(chunk)) {
      if (k.startsWith('_')) continue
      const n = Number(k)
      const card = cards.get(n)
      const row = { id: `name-${n}.meaning`, n, ar: card?.ar ?? null, tr: String(v[0] ?? '').trim(), ...(v[1] ? { back: String(v[1]).trim() } : {}), mark: 'machine', label: 'ترجمة آلية', translator, status: 'draft', reviewer: null }
      faults.push(...rowFaults(lang, row, card))
      if (d.rows.some((r) => r.n === n && r.status === 'reviewed')) faults.push(`${row.id}: already reviewed; a reviewed row is replaced only by name after a review`)
      rows.push(row)
    }
    if (faults.length) {
      console.error(faults.join('\n'))
      console.error(`refused: ${faults.length} fault(s), nothing written`)
      process.exit(1)
    }
    d.rows = [...d.rows.filter((r) => !rows.some((x) => x.n === r.n)), ...rows]
    writeFile(lang, d)
    console.log(`${lang}: ${rows.length} row(s) written, ${d.rows.length} in the file`)
  } else {
    const picked = [cmd, ...args].filter((x) => x && !x.startsWith('--'))
    const langs = picked.length ? picked : LANGS
    const faults = checkAll(langs)
    for (const lang of langs) {
      const d = readFile(lang)
      if (!quiet()) console.log(`${lang}: ${d ? `${d.rows.length} rows (${d.rows.filter((r) => r.status === 'reviewed').length} reviewed, ${d.rows.filter((r) => r.mark === 'human').length} human)` : 'no file'}`)
    }
    if (faults.length) {
      console.error(faults.join('\n'))
      process.exit(1)
    }
    console.log(`names i18n: no fault`)
  }
}
function quiet() {
  return process.argv.includes('--quiet')
}
