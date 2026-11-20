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
 *  a break in the words, so that no run is made of it or runs through it; whole words only (review 30). Review 30 adds the formulas of glorifying Allah
 *  («عز وجل», «سبحانه وتعالى», «جل وعلا», «تبارك وتعالى», and «تعالى» after His name), «عليهم/عليهما السلام» and «صلوات الله وسلامه
 *  عليه/عليهم»: they made 131 of the 900 runs of the first scan («الله سبحانه وتعالى إلى», «إلى الله عز وجل», «الله عز وجل قد»). */
export const BLESSING = /(?<=^| )(?:صلى الله عليه (?:و[اآ]له )?وسلم|رضي الله (?:عنه|عنها|عنهم|عنهما|عنهن)|عليه (?:الصلاه والسلام|السلام)|(?:عليهم|عليهما|عليهن) السلام|صلى الله وسلم عليه|صلوات الله وسلامه (?:عليه|عليهم|عليهما))(?= |$)/g
export const GLORY = /(?<=^| )(?:سبحانه وتعالى|تبارك وتعالى|عز وجل|جل وعلا|جل جلاله)(?= |$)|(?<=(?:^| )(?:الله|ربك|ربه|ربنا|ربكم|ربهم|ربي) )(?:تعالى|سبحانه)(?= |$)/g
export const wordsOf = (s) =>
  arWords(s)
    .map(foldWord)
    .join(' ')
    .replace(BLESSING, ` ${BREAK} `)
    .replace(GLORY, ` ${BREAK} `)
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
/** The Quran's 4-word keys (a hadith that quotes an ayah is not the hadith's wording). rows: [{ text, sura }], in the
 *  mushaf's order. Review 30: the keys run on across the ayat of one sura (30:4–5 «يفرح المؤمنون | بنصر الله» was a run),
 *  and each key is also kept with the «و» or «ف» of its first word off, since a run may begin inside the ayah's words
 *  (8:44 «كلمة الله هي العليا» is 9:40's «وَكَلِمَةُ اللَّهِ هِيَ الْعُلْيَا»). */
export function quranKeys(rows) {
  const set = new Set()
  const add = (ws) => {
    for (let i = 0; i + MIN_RUN <= ws.length; i++) {
      const k = ws.slice(i, i + MIN_RUN)
      set.add(k.join(' '))
      if (/^[وف]../.test(k[0])) set.add([k[0].slice(1), ...k.slice(1)].join(' '))
    }
  }
  let sura = Symbol('none')
  let ws = []
  for (const r of rows) {
    if (r.sura !== sura) {
      add(ws)
      ws = []
      sura = r.sura
    }
    ws.push(...wordsOf(r.text ?? ''))
  }
  add(ws)
  return set
}
/** Review 30: the named common phrases (scripts/translate/muyassar-hadith-common.json): ordinary Arabic that is also in a
 *  hadith, each with its reason, and for a coincidence the ayat it was found in. Every 4-word key inside a phrase is left out,
 *  in every row (no `ayahs`) or in the rows of those ayat only. Returns { all: Set, byAyah: Map<"s:a", Set> }. */
export function commonKeys(list) {
  const all = new Set()
  const byAyah = new Map()
  for (const e of list) {
    const ws = wordsOf(e.run ?? '')
    const keys = []
    for (let i = 0; i + MIN_RUN <= ws.length; i++) keys.push(key(ws, i))
    if (!Array.isArray(e.ayahs) || !e.ayahs.length) keys.forEach((k) => all.add(k))
    else for (const a of e.ayahs) {
      let s = byAyah.get(a)
      if (!s) byAyah.set(a, (s = new Set()))
      keys.forEach((k) => s.add(k))
    }
  }
  return { all, byAyah }
}
export const COMMON_FILE = 'scripts/translate/muyassar-hadith-common.json'
/** The checks a list entry must pass: a run of four words or more, a reason, ayat written "s:a". */
export function commonErrors(list) {
  const errs = []
  list.forEach((e, i) => {
    if (wordsOf(e?.run ?? '').length < MIN_RUN) errs.push(`${COMMON_FILE} #${i + 1}: a run of ${MIN_RUN} words or more`)
    if (!(typeof e?.reason === 'string' && e.reason.trim())) errs.push(`${COMMON_FILE} #${i + 1} «${e?.run}»: no reason`)
    if (e?.ayahs !== undefined && !(Array.isArray(e.ayahs) && e.ayahs.every((a) => /^\d+:\d+$/.test(a)))) errs.push(`${COMMON_FILE} #${i + 1}: ayahs is ["s:a", …]`)
  })
  return errs
}

/** The runs of the Muyassar's Arabic that are a hadith's wording: [{ words, ids }] (ids: the hadith holding most of the run).
 *  opts (review 30): { skip: Set of keys left out besides the Quran's (the common phrases of the row), ayahWords: Set of the
 *  folded words of the ayat the text explains }. A run made only of those ayat's own words is the ayah's wording in the
 *  Muyassar's order, not a hadith's: ha 48:3 «ليغفر الله لك ما تقدم من» is 48:2's «لِيَغْفِرَ لَكَ اللَّهُ مَا تَقَدَّمَ مِن» with
 *  «الله» and «لك» swapped, so no 4-word key of it but the last is the Quran's. */
export function hadithRuns(ar, idx, quran = new Set(), opts = {}) {
  const skip = opts.skip ?? new Set()
  const ws = wordsOf(ar)
  const hit = new Array(ws.length).fill(false)
  for (let i = 0; i + MIN_RUN <= ws.length; i++) {
    const k = key(ws, i)
    const h = idx.get(k)
    if (!h || quran.has(k) || skip.has(k) || !solid(k)) continue
    for (let j = i; j < i + MIN_RUN; j++) hit[j] = true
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
    i = j
    if (opts.ayahWords?.size && run.every((w) => opts.ayahWords.has(w))) continue
    const own = new Map()
    for (let a = 0; a + MIN_RUN <= run.length; a++) for (const id of idx.get(key(run, a)) ?? []) own.set(id, (own.get(id) ?? 0) + 1)
    runs.push({ words: run, ids: [...own.entries()].sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0])).slice(0, 3).map(([id]) => id) })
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
 *  not the Prophet's wording. Returns { runs, unused } (unused: the exceptions that excuse no run, or carry no reason).
 *  scan (review 30): what loadIndexes gives, for the common phrases and the ayah's own words of row.id. */
export function translatedRuns(row, idx, quran, scan = {}) {
  const all = hadithRuns(row.ar, idx, quran, runOpts(row.id, scan)).filter((r) => !keptIn(r, row.text ?? ''))
  const ex = (Array.isArray(row.hadithExceptions) ? row.hadithExceptions : []).map((e) => ({ words: wordsOf(e?.run ?? ''), ok: typeof e?.reason === 'string' && e.reason.trim().length > 0, used: false }))
  const covers = (e, r) => e.ok && e.words.length >= r.words.length && keptIn({ words: r.words }, e.words.join(' '))
  const runs = all.filter((r) => {
    const e = ex.find((x) => covers(x, r))
    if (e) e.used = true
    return !e
  })
  return { runs, unused: ex.filter((e) => !e.used).map((e) => e.words.join(' ')) }
}

/** The options of hadithRuns for one row: its common-phrase keys and the words of its ayat. */
export function runOpts(id, scan = {}) {
  const ref = /^quran:(\d+:\d+)$/.exec(id ?? '')?.[1]
  const c = scan.common
  const skip = c ? new Set([...c.all, ...(ref ? c.byAyah.get(ref) ?? [] : [])]) : new Set()
  return { skip, ayahWords: ref && scan.ayahWordsOf ? scan.ayahWordsOf(id) : null }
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
  const ayah = new Map()
  for (const l of fs.readFileSync(P('data/processed/quran.jsonl'), 'utf8').split('\n')) {
    if (!l.trim()) continue
    const r = JSON.parse(l)
    q.push({ text: r.text, sura: r.sura })
    muy.set(r.id, r.muyassar ?? null)
    ayah.set(r.id, { sura: r.sura, aya: r.aya, text: r.text })
  }
  // the ayat a Muyassar text explains: its own, and its neighbours in the sura that carry the same text (48:2–3)
  const groups = new Map()
  const ayahWordsOf = (id) => {
    if (groups.has(id)) return groups.get(id)
    const a = ayah.get(id)
    const set = new Set()
    if (a) {
      const m = muy.get(id)
      const same = (k) => m && muy.get(`quran:${a.sura}:${k}`) === m
      let lo = a.aya
      let hi = a.aya
      while (same(lo - 1)) lo--
      while (same(hi + 1)) hi++
      for (let k = lo; k <= hi; k++) for (const w of wordsOf(ayah.get(`quran:${a.sura}:${k}`).text)) set.add(w)
    }
    groups.set(id, set)
    return set
  }
  const list = fs.existsSync(P(COMMON_FILE)) ? JSON.parse(fs.readFileSync(P(COMMON_FILE), 'utf8')).phrases : []
  return { idx: hadithIndex(rows), quran: quranKeys(q), muyassar: muy, hadithCount: rows.length, common: commonKeys(list), commonList: list, ayahWordsOf }
}

const refOf = (id) => id.replace(/^quran:/, '')
/** Every published file and every draft row of a language as { id, ar, text, where }. */
export function rowsOf(lang, muy, root = P('.')) {
  const out = []
  const pub = new Map()
  const draft = path.join(root, MUYASSAR_DIR, `${lang}.json`)
  const drafts = fs.existsSync(draft) ? JSON.parse(fs.readFileSync(draft, 'utf8')).rows : []
  // review 30: a row's named exceptions hold for its published file too (the file carries no such field)
  const he = new Map(drafts.filter((r) => Array.isArray(r.hadithExceptions)).map((r) => [r.id, r.hadithExceptions]))
  const dir = path.join(root, 'web/public/explain', lang)
  if (fs.existsSync(dir))
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue
      const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
      pub.set(d.id, d.text)
      if (muy.get(d.id)) out.push({ id: d.id, ar: muy.get(d.id), text: d.text ?? '', hadithExceptions: he.get(d.id), where: 'published', file: `web/public/explain/${lang}/${f}` })
    }
  for (const r of drafts)
    if (!pub.has(r.id) || pub.get(r.id) !== r.text) out.push({ id: r.id, ar: r.ar, text: r.text ?? '', hadithExceptions: r.hadithExceptions, where: pub.has(r.id) ? 'draft (differs from the published file)' : 'draft', file: `${MUYASSAR_DIR}/${lang}.json` })
  return out
}

export async function scanAll({ langs = MUYASSAR_LANGS, root = P('.') } = {}) {
  const scan = await loadIndexes()
  const { idx, quran, muyassar, hadithCount } = scan
  const per = {}
  for (const lang of langs) {
    const found = []
    let n = 0
    for (const row of rowsOf(lang, muyassar, root)) {
      n++
      const { runs } = translatedRuns(row, idx, quran, scan)
      if (runs.length) found.push({ id: row.id, where: row.where, file: row.file, runs: runs.map((r) => ({ run: r.words.join(' '), words: r.words.length, hadith: r.ids })) })
    }
    per[lang] = { scanned: n, found }
  }
  return { hadithCount, per }
}

export function reportMd(res) {
  const L = ['# Hadith wording in the Muyassar translations (decision 154)', '', `HadeethEnc Arabic hadith read: ${res.hadithCount}. A run is 4 or more consecutive words of a hadith (diacritics and punctuation off, across sentences), not found in the Quran (across its ayat), not made only of the words of the ayat the text explains, not inside a named common phrase (${COMMON_FILE}), that the translation gives translated and not as those Arabic words.`, '', '| lang | texts scanned | texts with a run | runs |', '| --- | --- | --- | --- |']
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
