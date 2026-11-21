// 1.3.1 (add-on 0072-add232 §3): the human translation of al-Sa'di's «تيسير الكريم الرحمن» by QuranEnc, as the Names explanation
// takes it in place of ours (scripts/names/sharh-human.mjs). The shared part: reading QuranEnc's blocks, cutting them into
// sentences, and the check of a unit that carries one (used by scripts/names/sharh-check.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...p) => path.join(ROOT, ...p)
/** QuranEnc's translation of al-Sa'di in each language of the cards (key, and the file's version and date). */
export const SADI_KEYS = { ur: 'urdu_saadi', fa: 'persian_saadi', ru: 'russian_saadi', id: 'indonesian_saadi', sw: 'swahili_saadi', tr: 'turkish_saadi', zh: 'chinese_saadi' }
export const SADI_LANGS = Object.keys(SADI_KEYS)
export const SADI_BOOK = 'تيسير الكريم الرحمن في تفسير كلام المنان'
export const HUMAN_LABEL = 'ترجمة بشرية'
const LATIN = /[A-Za-zÀ-ɏ]/
const NON_LATIN = new Set(['ur', 'fa', 'zh', 'ru'])

let SADI = null
const FILE = P('data/processed/saadi-translations.jsonl')
/** { lang|sura|aya -> record } of the staged translations, or null when the file is not on this machine (data/processed is outside git). */
export function sadiRecords() {
  if (SADI) return SADI
  if (!fs.existsSync(FILE)) return null
  SADI = new Map()
  for (const l of fs.readFileSync(FILE, 'utf8').split('\n')) {
    if (!l.trim()) continue
    const r = JSON.parse(l)
    SADI.set(`${r.lang}|${r.sura}|${r.aya}`, r)
  }
  return SADI
}

/** The sentences of one ayah's block: the block text without its «[30]» / «(8 - 9)» lead and the verse number QuranEnc puts at the
 *  start of its first sentence («{14}», «{{62}», «{3 - 5}»), cut after . 。 ۔ ! ? ؟ and at line ends. Nothing else is touched. */
export function sentencesOfBlock(text) {
  const t = String(text).replace(/^\s*\(\d+\s*-\s*\d+\)\s*/, '').replace(/\[\d+(?:\s*[-–]\s*\d+)?\]/g, ' ')
  const out = []
  for (const para of t.split(/\n+/)) {
    for (const p of para.split(/(?<=[.。！？!?؟۔…])\s+|(?<=[。！？])/u)) {
      const s = p.replace(/\s+/g, ' ').trim()
      if (s) out.push(s)
    }
  }
  if (out.length) out[0] = out[0].replace(/^\{+\s*\d+(?:\s*-\s*\d+)?\s*\}+\s*/, '')
  return out.filter(Boolean)
}
export const hasLatin = (lang, s) => NON_LATIN.has(lang) && LATIN.test(s)

/** The faults of a unit that holds a human text: `unit.human` { key, version, sura, aya, from, to, url }, `quotes` one human quote, `tr` that quote between « ». */
export function humanFaults(lang, id, unit) {
  const f = []
  const h = unit.human
  if (!h || typeof h !== 'object') return [`${id}: no human source`]
  if (h.kind === 'islamhouse') return islamhouseFaults(lang, id, unit)
  if (SADI_KEYS[lang] !== h.key) f.push(`${id}: ${h.key} is not QuranEnc's al-Sa'di in ${lang}`)
  const q = unit.quotes
  if (!(Array.isArray(q) && q.length === 1 && q[0].kind === 'human' && typeof q[0].text === 'string' && q[0].text.trim())) return [...f, `${id}: a human unit holds one human quote`]
  if (unit.tr !== `«${q[0].text}»`) f.push(`${id}: tr is not the human text between « »`)
  if (!(h.version && h.url && Number.isInteger(h.sura) && Number.isInteger(h.aya) && Number.isInteger(h.from) && Number.isInteger(h.to))) f.push(`${id}: the human source needs its version, link, ayah and sentences`)
  if (/[,،:;؛\-–]$/u.test(q[0].text)) f.push(`${id}: the human text ends inside a sentence`)
  if (hasLatin(lang, q[0].text)) f.push(`${id}: Latin letters in a human text of a language written in another script (QuranEnc's own stray marks: this window is not taken)`)
  const recs = sadiRecords()
  if (recs && Number.isInteger(h.sura)) {
    const r = recs.get(`${lang}|${h.sura}|${h.aya}`)
    const ss = r ? sentencesOfBlock(r.text) : null
    if (!ss) f.push(`${id}: no QuranEnc block for ${h.sura}:${h.aya}`)
    else if (r.version !== h.version) f.push(`${id}: the version is not the staged ${r.version}`)
    else if (ss.slice(h.from - 1, h.to).join(' ') !== q[0].text) f.push(`${id}: the text is not sentences ${h.from}-${h.to} of QuranEnc's block, verbatim`)
  }
  return f
}

const norm = (t) => String(t).replace(/\s+/g, ' ').trim()
/** A unit that takes a passage of a translated book of IslamHouse (the book's text is the same Arabic's translation): `human` { kind:
 *  'islamhouse', id, title, translator, year, url, file }; verbatim in the staged text of the book when this machine has it. */
function islamhouseFaults(lang, id, unit) {
  const f = []
  const h = unit.human
  const q = unit.quotes
  if (!(Array.isArray(q) && q.length === 1 && q[0].kind === 'human' && typeof q[0].text === 'string' && q[0].text.trim())) return [`${id}: a human unit holds one human quote`]
  if (unit.tr !== `«${q[0].text}»`) f.push(`${id}: tr is not the human text between « »`)
  if (!(h.id && h.title && h.translator && h.url && h.file)) f.push(`${id}: an IslamHouse text names its book, its translator, its link and its file`)
  const file = P('data/raw/staging-1.3/islamhouse-names', String(h.file ?? ''))
  if (h.file && fs.existsSync(file) && !norm(fs.readFileSync(file, 'utf8')).includes(norm(q[0].text))) f.push(`${id}: the text is not in ${h.file}, verbatim`)
  if (hasLatin(lang, q[0].text)) f.push(`${id}: Latin letters in a human text of a language written in another script`)
  return f
}
