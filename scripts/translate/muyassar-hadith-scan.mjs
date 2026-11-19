#!/usr/bin/env node
// Decision 154: the Prophet's wording that the Muyassar gives with no «رواه». The checker (check.mjs) raises only a text that
// says «رواه البخاري / مسلم / متفق عليه»; this scan reads the Muyassar's Arabic against the Arabic of every HadeethEnc
// hadith in data/processed/hadith.jsonl: a run of MIN_RUN or more consecutive words of a hadith (folded as ayahWordsOf folds
// them, diacritics and punctuation aside, so a run crosses a sentence boundary) that the translation gives translated, not as
// those Arabic words, is a hadith's wording translated by machine, which is never done (CLAUDE.md §1 rule 3, decision 113).
// A run that is also in the Quran (the hadith quotes an ayah) is not a hadith's wording and is left out.
//
//   node scripts/translate/muyassar-hadith-scan.mjs [--out <file.md>] [--json <file>] [lang …]
// With no --out it prints the totals. It reads the published files (web/public/explain/<lang>) and the draft rows
// (data/method2/muyassar/<lang>.json) of every language.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { arWords, foldWord, MUYASSAR_DIR, MUYASSAR_LANGS } from './check.mjs'
import { P } from './sources.mjs'

export const MIN_RUN = 4
/** A folded word: diacritics and punctuation off, the folds of ayahWordsOf on. */
export const BREAK = '|'
/** The formulas of blessing that frame a hadith and that the Muyassar says of anyone: not the Prophet's wording. Each becomes
 *  a break in the words, so that no run is made of it or runs through it. */
const BLESSING = /(?:صلى الله عليه (?:واله )?وسلم|رضي الله (?:عنه|عنها|عنهم|عنهما|عنهن)|عليه (?:الصلاه والسلام|السلام)|صلى الله وسلم عليه)/g
export const wordsOf = (s) =>
  arWords(s)
    .map(foldWord)
    .join(' ')
    .replace(BLESSING, ` ${BREAK} `)
    .split(' ')
    .filter(Boolean)
const key = (ws, i) => ws.slice(i, i + MIN_RUN).join(' ')
const solid = (k) => !k.includes(BREAK)

/** The index of the hadith: Map of a 4-word key → Set of HadeethEnc ids. rows: [{ id, hadeeth }]. */
export function hadithIndex(rows) {
  const idx = new Map()
  for (const r of rows) {
    const ws = wordsOf(r.hadeeth ?? '')
    for (let i = 0; i + MIN_RUN <= ws.length; i++) {
      const k = key(ws, i)
      if (!solid(k)) continue
      let s = idx.get(k)
      if (!s) idx.set(k, (s = new Set()))
      s.add(String(r.id))
    }
  }
  return idx
}
/** The Quran's 4-word keys (a hadith that quotes an ayah is not the hadith's wording). rows: [{ text }]. */
export function quranKeys(rows) {
  const set = new Set()
  for (const r of rows) {
    const ws = wordsOf(r.text ?? '')
    for (let i = 0; i + MIN_RUN <= ws.length; i++) set.add(key(ws, i))
  }
  return set
}

/** The runs of the Muyassar's Arabic that are a hadith's wording: [{ words, ids }] (ids: the hadith holding most of the run). */
export function hadithRuns(ar, idx, quran = new Set()) {
  const ws = wordsOf(ar)
  const hit = new Array(ws.length).fill(false)
  const ids = new Map()
  for (let i = 0; i + MIN_RUN <= ws.length; i++) {
    const k = key(ws, i)
    const h = idx.get(k)
    if (!h || quran.has(k) || !solid(k)) continue
    for (let j = i; j < i + MIN_RUN; j++) hit[j] = true
    for (const id of h) ids.set(id, (ids.get(id) ?? 0) + 1)
  }
  const runs = []
  for (let i = 0; i < ws.length; ) {
    if (!hit[i]) {
      i++
      continue
    }
    let j = i
    while (j < ws.length && hit[j]) j++
    const run = ws.slice(i, j)
    const own = new Map()
    for (let a = 0; a + MIN_RUN <= run.length; a++) for (const id of idx.get(key(run, a)) ?? []) own.set(id, (own.get(id) ?? 0) + 1)
    runs.push({ words: run, ids: [...own.entries()].sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0])).slice(0, 3).map(([id]) => id) })
    i = j
  }
  return runs
}
/** A run the translation keeps as Arabic: its words stand consecutively in the folded words of the text. */
export function keptIn(run, text) {
  const t = wordsOf(text)
  const w = run.words
  for (let i = 0; i + w.length <= t.length; i++) if (w.every((x, k) => t[i + k] === x)) return true
  return false
}
/** The runs of one row that the translation gives translated, less those the row names in `hadithExceptions`
 *  ([{ run: <Arabic words>, reason }], as `termExceptions`): ordinary Arabic that is also found in a hadith («في سبيل الله»),
 *  not the Prophet's wording. Returns { runs, unused } (unused: the exceptions that excuse no run, or carry no reason). */
export function translatedRuns(row, idx, quran) {
  const all = hadithRuns(row.ar, idx, quran).filter((r) => !keptIn(r, row.text ?? ''))
  const ex = (Array.isArray(row.hadithExceptions) ? row.hadithExceptions : []).map((e) => ({ words: wordsOf(e?.run ?? ''), ok: typeof e?.reason === 'string' && e.reason.trim().length > 0, used: false }))
  const covers = (e, r) => e.ok && e.words.length >= r.words.length && keptIn({ words: r.words }, e.words.join(' '))
  const runs = all.filter((r) => {
    const e = ex.find((x) => covers(x, r))
    if (e) e.used = true
    return !e
  })
  return { runs, unused: ex.filter((e) => !e.used).map((e) => e.words.join(' ')) }
}

export async function loadIndexes() {
  const rows = []
  const rl = readline.createInterface({ input: fs.createReadStream(P('data/processed/hadith.jsonl')), crlfDelay: Infinity })
  for await (const l of rl) {
    if (!l.startsWith('{"lang":"ar"')) continue
    const r = JSON.parse(l)
    rows.push({ id: r.id, hadeeth: r.hadeeth })
  }
  const q = []
  const muy = new Map()
  for (const l of fs.readFileSync(P('data/processed/quran.jsonl'), 'utf8').split('\n')) {
    if (!l.trim()) continue
    const r = JSON.parse(l)
    q.push({ text: r.text })
    muy.set(r.id, r.muyassar ?? null)
  }
  return { idx: hadithIndex(rows), quran: quranKeys(q), muyassar: muy, hadithCount: rows.length }
}

const refOf = (id) => id.replace(/^quran:/, '')
/** Every published file and every draft row of a language as { id, ar, text, where }. */
export function rowsOf(lang, muy, root = P('.')) {
  const out = []
  const pub = new Map()
  const dir = path.join(root, 'web/public/explain', lang)
  if (fs.existsSync(dir))
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue
      const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
      pub.set(d.id, d.text)
      if (muy.get(d.id)) out.push({ id: d.id, ar: muy.get(d.id), text: d.text ?? '', where: 'published', file: `web/public/explain/${lang}/${f}` })
    }
  const draft = path.join(root, MUYASSAR_DIR, `${lang}.json`)
  if (fs.existsSync(draft))
    for (const r of JSON.parse(fs.readFileSync(draft, 'utf8')).rows)
      if (!pub.has(r.id) || pub.get(r.id) !== r.text) out.push({ id: r.id, ar: r.ar, text: r.text ?? '', where: pub.has(r.id) ? 'draft (differs from the published file)' : 'draft', file: `${MUYASSAR_DIR}/${lang}.json` })
  return out
}

export async function scanAll({ langs = MUYASSAR_LANGS, root = P('.') } = {}) {
  const { idx, quran, muyassar, hadithCount } = await loadIndexes()
  const per = {}
  for (const lang of langs) {
    const found = []
    let n = 0
    for (const row of rowsOf(lang, muyassar, root)) {
      n++
      const { runs } = translatedRuns(row, idx, quran)
      if (runs.length) found.push({ id: row.id, where: row.where, file: row.file, runs: runs.map((r) => ({ run: r.words.join(' '), words: r.words.length, hadith: r.ids })) })
    }
    per[lang] = { scanned: n, found }
  }
  return { hadithCount, per }
}

export function reportMd(res) {
  const L = ['# Hadith wording in the Muyassar translations (decision 154)', '', `HadeethEnc Arabic hadith read: ${res.hadithCount}. A run is 4 or more consecutive words of a hadith (diacritics and punctuation off, across sentences), not found in the Quran, that the translation gives translated and not as those Arabic words.`, '', '| lang | texts scanned | texts with a run | runs |', '| --- | --- | --- | --- |']
  for (const [lang, d] of Object.entries(res.per)) L.push(`| ${lang} | ${d.scanned} | ${d.found.length} | ${d.found.reduce((a, f) => a + f.runs.length, 0)} |`)
  for (const [lang, d] of Object.entries(res.per)) {
    if (!d.found.length) continue
    L.push('', `## ${lang}`, '')
    for (const f of d.found) for (const r of [...f.runs].sort((a, b) => b.words - a.words)) L.push(`- ${refOf(f.id)} (${f.where}; \`${f.file}\`): «${r.run}» (${r.words} words), HadeethEnc ${r.hadith.join(', ')}`)
  }
  return L.join('\n') + '\n'
}

async function main() {
  const a = process.argv.slice(2)
  const val = (f) => (a.includes(f) ? a[a.indexOf(f) + 1] : null)
  const langs = a.filter((x, i) => !x.startsWith('--') && a[i - 1] !== '--out' && a[i - 1] !== '--json')
  const res = await scanAll({ langs: langs.length ? langs : MUYASSAR_LANGS })
  if (val('--out')) fs.writeFileSync(val('--out'), reportMd(res))
  if (val('--json')) fs.writeFileSync(val('--json'), JSON.stringify(res, null, 1))
  for (const [l, d] of Object.entries(res.per)) console.log(`${l}: ${d.scanned} texts, ${d.found.length} with a run, ${d.found.reduce((x, f) => x + f.runs.length, 0)} runs`)
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => (console.error(e), process.exit(1)))
