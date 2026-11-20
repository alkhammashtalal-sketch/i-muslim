// «عن الترجمات» (add-on 0072-add160 §ج5): what a reader of each language reads translated by people and by whom, what
// by machine, and what is still in Arabic or with English only. One small JSON per content language,
// web/src/i18n/about-tr/<code>.json, each a chunk of its own that the page loads (never in the main bundle), built
// here from the app's own data, never typed per language:
//   meaning   data/served-langs.json (the key and version shown) and shared/langs.ts; the translator as next holds it
//             (data/processed/meanings*.jsonl);
//   tafsir    what the ayah panel shows in the tafsir's place (web/src/quran/tafsir-place.ts): al-Mukhtasar, else the
//             translator's footnotes, counted as the audit counts them (data/raw/quranenc-mokhtasar, data/raw/quranenc);
//             English: Ibn Kathir abridged (source ك); Arabic: the original;
//   saadi     al-Saʿdi's tafsir in the language (decision 10, decisions-1.3): the key and version
//             web/src/config/saadi-translations.json names and its ayat with text (data/processed/saadi-translations.jsonl);
//   hadith    HadeethEnc's rows in the language (data/served-langs.json) and its version (data/sources.json);
//   wbw       shared/langs.ts (`wbw: 'qul'` or `'qf'`);
//   muyassarMt the ayat of the reviewed machine translation of al-Muyassar published in the language (web/public/explain);
//   audit     the language-barrier audit (scripts/audit/lang-barrier.mjs, without the interface strings, which have their
//             own gate and change with every new string), grouped as the page shows it; null for a language the audit
//             does not measure (the content languages outside the 32).
//
//   node scripts/i18n/about-translations-build.mjs            writes the files
//   node scripts/i18n/about-translations-build.mjs --if-data  the same, only where data/processed and data/raw are
//                                                              here (web's build); else the files stay as committed
//   node scripts/i18n/about-translations-build.mjs --check    exits 1 when a file differs from the data
// Checked by worker/test/about-translations-0072-add160.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { audit } from '../audit/lang-barrier.mjs'
import { meaningExcluded } from '../index/meaning-exclusions.mjs'

export const ROOT = path.resolve(import.meta.dirname, '../..')
export const OUT_DIR = path.join(ROOT, 'web/src/i18n/about-tr')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const RAW = path.join(ROOT, 'data/raw')
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

/** Whether the data the files are built from is here (a worktree without data/processed keeps the committed files). */
export const hasData = () => fs.existsSync(path.join(PROCESSED, 'hadith.jsonl')) && fs.existsSync(path.join(PROCESSED, 'meanings.jsonl')) && fs.existsSync(path.join(RAW, 'quranenc'))

// The page's groups of the audit's kinds and fields (scripts/audit/lang-barrier.mjs KINDS). The store pages are not
// in the app, and the interface strings are counted by their own gate: neither is here.
export const GROUPS = {
  meaning: ['ayah.meaning'],
  wbw: ['ayah.wbw'],
  tafsir: ['tafsir.*'],
  hadithText: ['hadith.text'],
  hadithMore: ['hadith.*'],
  adhkar: ['adhkar.*'],
  names: ['names.*'],
  salaf: ['salaf.*'],
  lessons: ['lessons.*'],
  fasting: ['fasting.*'],
  fatwas: ['fatwas.*'],
  ask: ['ask.*'],
  cards: ['cards.*'],
  extras: ['widgets.*', 'notifications.*', 'siri.*', 'ui.*'],
}
export const COUNTS = ['human', 'machine', 'englishOnly', 'arabicOnly', 'absent']

/** The group of an audit field (the first group whose pattern matches it, in the order above), or null. */
export function groupOf(kind, field) {
  for (const [g, pats] of Object.entries(GROUPS))
    for (const p of pats) {
      const [k, f] = p.split('.')
      if (k === kind && (f === '*' || f === field)) return g
    }
  return null
}

/** One language's audit row grouped: { group: { human, machine, englishOnly, arabicOnly, absent } }, groups with a text. */
export function groupRow(row) {
  const out = {}
  for (const [kind, cell] of Object.entries(row ?? {}))
    for (const [field, fc] of Object.entries(cell.fields ?? {})) {
      if (kind === 'ui' && field === 'strings') continue
      const g = groupOf(kind, field)
      if (!g) continue
      const o = (out[g] ??= Object.fromEntries(COUNTS.map((c) => [c, 0])))
      for (const c of COUNTS) o[c] += fc[c] ?? 0
    }
  for (const g of Object.keys(out)) if (COUNTS.every((c) => out[g][c] === 0)) delete out[g]
  // the groups in the page's order
  return Object.fromEntries(Object.keys(GROUPS).filter((g) => out[g]).map((g) => [g, out[g]]))
}

/** «quranenc.com (ط): urdu_junagarhi v1.1.3» / «quran.ksu.edu.sa (أ): Basmeih» (data/served-langs.json). */
export function parseMeaningSource(s) {
  const qe = /^quranenc\.com \(ط\): ([a-z_]+) v([\d.]+)$/.exec(s ?? '')
  if (qe) return { source: 'quranenc', key: qe[1], version: qe[2] }
  const ksu = /^quran\.ksu\.edu\.sa \(أ\): (.+)$/.exec(s ?? '')
  if (ksu) return { source: 'ksu', translator: ksu[1] }
  return null
}

/** The translator of each QuranEnc key and version as next holds it (data/processed/meanings*.jsonl, their first row). */
function translators() {
  const out = new Map()
  for (const f of ['meanings.jsonl', 'meanings-add60.jsonl', 'meanings-add158.jsonl', 'meanings-add216.jsonl']) {
    const p = path.join(PROCESSED, f)
    if (!fs.existsSync(p)) continue
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      if (!line.includes('"aya":1,')) continue
      const r = JSON.parse(line)
      if (r.sura === 1 && r.aya === 1 && r.source_key) out.set(`${r.source_key}@${r.version}`, r.translator)
    }
  }
  return out
}

/** Non-empty `field`s in data/raw/<dir>/<n>.json (QuranEnc's files), as the audit counts them; null without the files. */
function countRaw(dir, field, skip = () => false) {
  const d = path.join(RAW, dir)
  if (!fs.existsSync(d)) return null
  let n = 0
  for (const f of fs.readdirSync(d).filter((x) => /^\d{1,3}\.json$/.test(x)))
    for (const a of readJson(path.join(d, f)).result ?? []) if (typeof a[field] === 'string' && a[field].trim() && a[field] !== 'None' && !skip(a)) n++
  return n
}

/** The summary of every content language: { code: summary }. `auditResult` is scripts/audit/lang-barrier.mjs's. */
export async function build(auditResult) {
  const { LANG_REGISTRY } = await import(pathToFileURL(path.join(ROOT, 'shared/langs.ts')).href)
  const entry = Object.fromEntries(LANG_REGISTRY.map((l) => [l.code, l]))
  const served = readJson(path.join(ROOT, 'data/served-langs.json'))
  const sources = readJson(path.join(ROOT, 'data/sources.json'))
  const versions = sources.sources.find((s) => s.id === 'hadeethenc')?.versions ?? {}
  const names = translators()
  const AYAT = served.quran.ayat
  const saadiCfg = readJson(path.join(ROOT, 'web/src/config/saadi-translations.json')).langs
  const saadiN = {}
  const saadiFile = path.join(PROCESSED, 'saadi-translations.jsonl')
  if (fs.existsSync(saadiFile))
    for (const line of fs.readFileSync(saadiFile, 'utf8').split('\n')) {
      if (!line.trim()) continue
      const r = JSON.parse(line)
      if (saadiCfg[r.lang]?.key === r.source_key && !saadiCfg[r.lang].held && typeof r.text === 'string' && r.text.trim()) saadiN[r.lang] = (saadiN[r.lang] ?? 0) + 1
    }
  const out = {}
  for (const l of served.langs) {
    const code = l.code
    const e = entry[code]
    // the meaning of the ayat
    let meaning = { source: 'original' }
    if (code !== 'ar') {
      const m = parseMeaningSource(l.meanings?.source)
      if (!m) throw new Error(`${code}: unknown meaning source «${l.meanings?.source}»`)
      meaning = m.source === 'quranenc' ? { ...m, translator: names.get(`${m.key}@${m.version}`) ?? null } : m
    }
    // the tafsir's place (web/src/quran/tafsir-place.ts; counted as the audit counts it)
    let tafsir = null
    if (code === 'ar') tafsir = { source: 'original' }
    else if (code === 'en') tafsir = { source: 'ibn-kathir-en', ayat: AYAT }
    else if (l.mukhtasar) tafsir = { source: 'mukhtasar', key: l.mukhtasar, ayat: Math.min(AYAT, countRaw(`quranenc-mokhtasar/${l.mukhtasar}`, 'translation') ?? AYAT) }
    else if (meaning.source === 'quranenc') {
      // the footnotes go with a meaning shared/meaning-exclusions.json hides (decisions-1.3 #202 (ب)), as the audit counts them
      const n = countRaw(`quranenc/${meaning.key}`, 'footnotes', (a) => meaningExcluded({ lang: code, sura: Number(a.sura), aya: Number(a.aya), source_key: meaning.key })) ?? 0
      if (n) tafsir = { source: 'footnotes', ayat: Math.min(AYAT, n) }
    }
    // al-Saʿdi in the language, in the same place (web/src/quran/tafsir-place.ts)
    const saadi = saadiCfg[code] && saadiN[code] ? { key: saadiCfg[code].key, version: saadiCfg[code].version, ayat: Math.min(AYAT, saadiN[code]) } : null
    // HadeethEnc in the language
    const hadith = code !== 'ar' && l.hadith?.rows ? { rows: l.hadith.rows, explained: l.hadith.explained, version: versions[code] ?? null } : null
    const explainDir = path.join(ROOT, 'web/public/explain', code)
    const muyassarMt = fs.existsSync(explainDir) ? fs.readdirSync(explainDir).filter((f) => /^\d{1,3}_\d{1,3}\.json$/.test(f)).length : 0
    out[code] = {
      _about: 'scripts/i18n/about-translations-build.mjs (add-on 0072-add160 §ج5): built from the data; do not edit.',
      code,
      meaning,
      tafsir,
      saadi,
      hadith,
      wbw: e?.wbw ?? null,
      muyassarMt,
      audit: auditResult.langs.includes(code) ? groupRow(auditResult.rows[code]) : null,
    }
  }
  return out
}

export const fileOf = (code) => path.join(OUT_DIR, `${code}.json`)
export const serialize = (o) => JSON.stringify(o, null, 1) + '\n'

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)
if (isMain) {
  const args = process.argv.slice(2)
  if (args.includes('--if-data') && !hasData()) {
    console.log('about-translations: data/processed or data/raw not here; the committed files stay')
    process.exit(0)
  }
  if (!hasData()) {
    console.error('about-translations: data/processed and data/raw are needed (PROCESSED_DIR=<dir> for another checkout)')
    process.exit(1)
  }
  const result = await audit({ ui: false })
  const all = await build(result)
  let differ = 0
  for (const [code, s] of Object.entries(all)) {
    const f = fileOf(code)
    const text = serialize(s)
    const same = fs.existsSync(f) && fs.readFileSync(f, 'utf8') === text
    if (args.includes('--check')) {
      if (!same) {
        differ++
        console.error(`DIFFERS ${path.relative(ROOT, f)}`)
      }
    } else if (!same) {
      fs.mkdirSync(OUT_DIR, { recursive: true })
      fs.writeFileSync(f, text)
      differ++
    }
  }
  const stale = fs.existsSync(OUT_DIR) ? fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.json') && !(f.slice(0, -5) in all)) : []
  for (const f of stale) {
    if (args.includes('--check')) console.error(`STALE ${f}`)
    else fs.unlinkSync(path.join(OUT_DIR, f))
  }
  if (args.includes('--check')) {
    if (differ || stale.length) process.exit(1)
    console.log(`about-translations: ${Object.keys(all).length} files match the data`)
  } else console.log(`about-translations: ${Object.keys(all).length} languages, ${differ} file(s) written, ${stale.length} removed → ${path.relative(ROOT, OUT_DIR)}`)
}
