// Item A1, batches 1, 2 and 3 (decisions-1.3 #28 (ب)): which ayat get al-Tafsir al-Muyassar translated by method 2
// (CLAUDE.md §1), for Malay, German, Portuguese and Urdu.
//
//   node scripts/translate/muyassar-scope.mjs [--json]
//
// The batch: al-Fatiha; Juz' 'Amma (78:1–114:6); and every ayah the app shows by itself:
//   - the ayah of the day (data/daily-ayat.json, web/src/v2/home/daily-ayah.ts);
//   - the lessons (web/src/lessons/{wudu,prayer,hajj}-data.json: every "quran:S:A" they hold);
//   - the adhkar whose box is the ayat themselves (data/adhkar-split.json and data/mawaqif.json `quran` ranges, not
//     `quranLinks`: a link to a whole sura in the reader shows no ayah by itself);
//   - the «المسلم الجديد» path (web/src/starter/new-muslim/path.json: its 8 ayat).
// Batch 2 ("juz' by juz' from the queue", decision 28): Juz' 29 (67:1–77:50), then Juz' 28 (58:1–66:12).
// Batch 3: Juz' 27 (51:31–57:29), then Juz' 26 (46:1–51:30): these juz' cut sura 51, so a range has ayah bounds.
// Minus, per language, the ayat that already have a tafsir shown in that language by the language-barrier audit's own
// rule (scripts/audit/lang-barrier.mjs, kind «tafsir»): al-Mukhtasar from QuranEnc where the language has one served;
// else al-Saʿdi in the language (web/src/config/saadi-translations.json, not `held`); else the footnotes of the shown
// QuranEnc translation of the meanings (or of the other translation web/src/config/translator-notes.json names).
// Minus the ayat that already have a reviewed Muyassar file (web/public/explain/<lang>/<S>_<A>.json).
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x) => path.join(ROOT, ...x)
const has = (f) => fs.existsSync(f)
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '' && v !== 'None'

export const LANGS = ['ms', 'de', 'pt', 'ur', 'ha', 'so', 'yo', 'am', 'ru', 'sw']
/** Decision 147: the seven languages of the 1.2 era, reached only for the ayat BACKLOG_144 names (a named list, never a batch). */
export const BACKLOG_ONLY_LANGS = ['bn', 'en', 'es', 'fr', 'hi', 'id', 'tr']
const AMMA_FIRST = 78
/** Batch 2, in the order it is translated: whole suras, so each juz' is a range of suras. */
export const BATCH2 = [
  { key: 'juz29', from: 67, to: 77, label: "Juz' 29 (67:1–77:50)" },
  { key: 'juz28', from: 58, to: 66, label: "Juz' 28 (58:1–66:12)" },
]
/** Batch 3, in the order it is translated: from S:A to S:A, both included (Juz' 27 and 26 cut sura 51 at 51:30/51:31). */
export const BATCH3 = [
  { key: 'juz27', from: [51, 31], to: [57, 29], label: "Juz' 27 (51:31–57:29)" },
  { key: 'juz26', from: [46, 1], to: [51, 30], label: "Juz' 26 (46:1–51:30)" },
]
/** Batch 4 and after ("juz' by juz' until it is whole", decision 28): Juz' 25 down to Juz' 1, each from its first ayah
 *  to the ayah before the next juz' (web/src/v2/reading/quran-meta.json, the app's own table: never typed here). */
const JUZ_STARTS = JSON.parse(fs.readFileSync(P('web/src/v2/reading/quran-meta.json'), 'utf8')).juz
export const BATCH4 = Array.from({ length: 25 }, (_, i) => 25 - i).map((n) => ({ key: `juz${n}`, n, from: JUZ_STARTS[n - 1], next: JUZ_STARTS[n] }))
/** Is ayah q at or after `from` and before `next` (each [sura, aya])? */
export const inJuz = (q, from, next) => (q.sura > from[0] || (q.sura === from[0] && q.aya >= from[1])) && (q.sura < next[0] || (q.sura === next[0] && q.aya < next[1]))
/** Is ayah q within [from, to] (each [sura, aya])? */
export const inAyahRange = (q, from, to) => (q.sura > from[0] || (q.sura === from[0] && q.aya >= from[1])) && (q.sura < to[0] || (q.sura === to[0] && q.aya <= to[1]))

/** Every ayah of the Mushaf in order: { id, sura, aya, muyassar }. */
let quranCache = null
export function quran() {
  if (quranCache) return quranCache
  quranCache = []
  for (const l of fs.readFileSync(P('data/processed/quran.jsonl'), 'utf8').split('\n')) {
    if (!l.trim()) continue
    const r = JSON.parse(l)
    quranCache.push({ id: r.id, sura: r.sura, aya: r.aya, muyassar: r.muyassar })
  }
  return quranCache
}
export const muyassarOf = (id) => quran().find((r) => r.id === id)?.muyassar ?? null

const idsIn = (file) => [...new Set(fs.readFileSync(P(file), 'utf8').match(/quran:\d{1,3}:\d{1,3}/g) ?? [])]
const rangeIds = (ranges) =>
  ranges.flatMap((r) => quran().filter((q) => q.sura === r.s && (r.from === undefined || q.aya >= r.from) && (r.to === undefined || q.aya <= r.to)).map((q) => q.id))

/** The sets of the batch, each a list of ayah ids, and where it was read from. */
export function batchSets() {
  const fatiha = quran().filter((q) => q.sura === 1).map((q) => q.id)
  const amma = quran().filter((q) => q.sura >= AMMA_FIRST).map((q) => q.id)
  const daily = readJson(P('data/daily-ayat.json')).ayat.map((a) => a.id)
  const lessons = ['wudu', 'prayer', 'hajj'].flatMap((n) => idsIn(`web/src/lessons/${n}-data.json`))
  const adhkarRanges = []
  for (const x of readJson(P('data/adhkar-split.json')).items) if (x.quran && !x.quranLinks) adhkarRanges.push(...x.quran)
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk)
    if (!o || typeof o !== 'object') return
    if (Array.isArray(o.quran) && !o.quranLinks) adhkarRanges.push(...o.quran)
    for (const v of Object.values(o)) walk(v)
  }
  walk(readJson(P('data/mawaqif.json')).situations)
  const adhkar = [...new Set(rangeIds(adhkarRanges))]
  const newMuslim = idsIn('web/src/starter/new-muslim/path.json')
  return {
    fatiha: { from: 'data/processed/quran.jsonl (sura 1)', ids: fatiha },
    amma: { from: "data/processed/quran.jsonl (78:1–114:6, Juz' 'Amma)", ids: amma },
    daily: { from: 'data/daily-ayat.json', ids: [...new Set(daily)] },
    lessons: { from: 'web/src/lessons/{wudu,prayer,hajj}-data.json', ids: [...new Set(lessons)] },
    adhkar: { from: 'data/adhkar-split.json, data/mawaqif.json (quran ranges, not quranLinks)', ids: adhkar },
    newMuslim: { from: 'web/src/starter/new-muslim/path.json', ids: [...new Set(newMuslim)] },
    ...Object.fromEntries(BATCH2.map((j) => [j.key, { from: `data/processed/quran.jsonl (batch 2: ${j.label})`, ids: quran().filter((q) => q.sura >= j.from && q.sura <= j.to).map((q) => q.id) }])),
    ...Object.fromEntries(BATCH3.map((j) => [j.key, { from: `data/processed/quran.jsonl (batch 3: ${j.label})`, ids: quran().filter((q) => inAyahRange(q, j.from, j.to)).map((q) => q.id) }])),
    ...Object.fromEntries(BATCH4.map((j) => [j.key, { from: `data/processed/quran.jsonl (batch 4 and after: Juz' ${j.n}, from ${j.from.join(':')})`, ids: quran().filter((q) => inJuz(q, j.from, j.next)).map((q) => q.id) }])),
  }
}

/** The batch's ayat in Mushaf order, each once. */
export function batchIds() {
  const want = new Set(Object.values(batchSets()).flatMap((s) => s.ids))
  return quran().filter((q) => want.has(q.id)).map((q) => q.id)
}

/** The ayat ("quran:S:A") that have a tafsir in the language by the audit's rule (lang-barrier.mjs, kind «tafsir»). */
export async function coveredByAudit(lang) {
  const { LANG_REGISTRY } = await import(pathToFileURL(P('shared/langs.ts')).href)
  const entry = LANG_REGISTRY.find((l) => l.code === lang)
  const served = readJson(P('data/served-langs.json')).langs.find((x) => x.code === lang)
  const out = new Set()
  const all = () => quran().forEach((q) => out.add(q.id))
  // al-Mukhtasar served: every ayah with a translation in its folder (or all when the folder is absent, as the audit)
  const key = served?.mukhtasar && entry.mokhtasar ? entry.mokhtasar : null
  if (key) {
    const dir = P('data/raw/quranenc-mokhtasar', key)
    if (!has(dir)) return all(), out
    for (const f of fs.readdirSync(dir).filter((x) => /^\d{1,3}\.json$/.test(x)))
      for (const a of readJson(path.join(dir, f)).result ?? []) if (nonEmpty(a.translation)) out.add(`quran:${a.sura}:${a.aya}`)
    return out
  }
  // al-Saʿdi in the language (not held)
  const saadi = has(P('web/src/config/saadi-translations.json')) ? readJson(P('web/src/config/saadi-translations.json')).langs[lang] : null
  if (saadi && !saadi.held && has(P('data/processed/saadi-translations.jsonl')))
    for (const l of fs.readFileSync(P('data/processed/saadi-translations.jsonl'), 'utf8').split('\n')) {
      if (!l.includes(`"lang":"${lang}"`)) continue
      const r = JSON.parse(l)
      if (r.lang === lang && r.source_key === saadi.key && nonEmpty(r.text)) out.add(`quran:${r.sura}:${r.aya}`)
    }
  // the footnotes of the shown QuranEnc translation, and of the one translator-notes.json names
  const footnoted = (dir) => {
    if (!has(dir)) throw new Error(`${path.relative(ROOT, dir)} absent: the footnotes cannot be read (the audit would not count them either)`)
    for (const f of fs.readdirSync(dir).filter((x) => /^\d{1,3}\.json$/.test(x)))
      for (const a of readJson(path.join(dir, f)).result ?? []) if (nonEmpty(a.footnotes)) out.add(`quran:${a.sura}:${a.aya}`)
  }
  if (entry.meanings === 'quranenc' && entry.quranenc) footnoted(P('data/raw/quranenc', entry.quranenc))
  const notes = has(P('web/src/config/translator-notes.json')) ? readJson(P('web/src/config/translator-notes.json')).langs[lang] : null
  if (notes) footnoted(P(notes.staged))
  return out
}

/** The ayat with a reviewed Muyassar file already published in the language. */
export function reviewedIds(lang) {
  const dir = P('web/public/explain', lang)
  if (!has(dir)) return new Set()
  return new Set(fs.readdirSync(dir).map((f) => f.match(/^(\d+)_(\d+)\.json$/)).filter(Boolean).map((m) => `quran:${m[1]}:${m[2]}`))
}

/** Decision 144 (ب), batch 25 second part: the 1.2-era files that translate an ayah word are redone by method 2 and replace
 *  their files by name, so these ayat are admitted though a reviewed file stands or the language's tafsir is shown. A named list, per language, never a rule. */
export const BACKLOG_144 = {
  ms: ['quran:37:35', 'quran:42:13', 'quran:48:26', 'quran:59:23', 'quran:59:24'],
  ur: ['quran:2:255', 'quran:37:35', 'quran:42:13', 'quran:42:53', 'quran:59:23', 'quran:59:24'],
  // decision 147: the 41 published 1.2-era files of the seven languages that translate an ayah's words (2:255, 37:35, 42:13,
  // 42:53, 48:26, 59:23, 59:24), each language only where it has a file (review 26, «ما سُئل عنه» 1)
  bn: ['quran:2:255', 'quran:37:35', 'quran:42:13', 'quran:42:53', 'quran:48:26', 'quran:59:23', 'quran:59:24'],
  en: ['quran:2:255', 'quran:37:35', 'quran:42:13', 'quran:42:53', 'quran:48:26', 'quran:59:23', 'quran:59:24'],
  es: ['quran:37:35', 'quran:42:13', 'quran:42:53', 'quran:48:26', 'quran:59:23', 'quran:59:24'],
  fr: ['quran:42:53', 'quran:59:24'],
  hi: ['quran:2:255', 'quran:37:35', 'quran:42:13', 'quran:42:53', 'quran:48:26', 'quran:59:23', 'quran:59:24'],
  id: ['quran:37:35', 'quran:42:13', 'quran:42:53', 'quran:48:26', 'quran:59:23', 'quran:59:24'],
  tr: ['quran:2:255', 'quran:37:35', 'quran:42:53', 'quran:48:26', 'quran:59:23', 'quran:59:24'],
}

/** Decision 207 (ب): a published 1.2-era file that restates the ayah's words (a run of the decision 204 scan) is admitted
 *  by name though the language's tafsir is shown, so its row can quote the human translation and replace the file. A named
 *  list, per language, never a rule (as BACKLOG_144). */
export const SCAN_207 = {
  ur: ['quran:33:40', 'quran:24:56'],
}

/** The batch for one language: the ids to translate, and what was left out and why. */
export async function scopeOf(lang) {
  const covered = BACKLOG_ONLY_LANGS.includes(lang) ? new Set() : await coveredByAudit(lang)
  const reviewed = reviewedIds(lang)
  const named = new Set([...(BACKLOG_144[lang] ?? []), ...(SCAN_207[lang] ?? [])])
  const ids = []
  const tafsirShown = []
  const alreadyReviewed = []
  for (const id of batchIds()) {
    if (named.has(id)) ids.push(id)
    else if (BACKLOG_ONLY_LANGS.includes(lang)) continue // decision 147: only the named ayat, no batch
    else if (covered.has(id)) tafsirShown.push(id)
    else if (reviewed.has(id)) alreadyReviewed.push(id)
    else ids.push(id)
  }
  return { lang, ids, tafsirShown, alreadyReviewed }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const sets = batchSets()
  const out = { sets: Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, { from: v.from, n: v.ids.length, ids: v.ids }])), batch: batchIds().length, langs: {} }
  for (const l of LANGS) out.langs[l] = await scopeOf(l)
  if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1))
  else {
    for (const [k, v] of Object.entries(out.sets)) console.log(`${k}: ${v.n} (${v.from})`)
    console.log(`batch: ${out.batch} ayat`)
    for (const l of LANGS) {
      const s = out.langs[l]
      console.log(`${l}: ${s.ids.length} to translate; ${s.tafsirShown.length} have a tafsir shown; ${s.alreadyReviewed.length} already reviewed`)
    }
  }
}
