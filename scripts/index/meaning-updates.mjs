// A new version of a QuranEnc translation already on D1 (sources-terms ط: «التحديث مع كل إصدار»; add-on 0072-add158
// §1.6), as an update by key: the ayat whose text or footnotes changed between the old files (kept by
// `quranenc-fetch.mjs --update` in data/raw/quranenc/_old/{key}@{version}/, what next was loaded from) and today's, each
// UPDATE by the primary key (lang, sura, aya), then the version of the language's rows (the (lang) prefix of the key),
// as the Tamil fix of add-on 0072-add158 §1.2 was made. No row is deleted or cleared; nothing is inserted.
//   node scripts/index/meaning-updates.mjs german_rwwad,somali_yacob,yoruba_mikail
//     → data/processed/ayah_translations-158-updates.sql, and per key the ayat changed and the rows the file writes
//   cd worker && bash ../scripts/wr.sh d1 execute imuslim-next --remote --env next --file ../data/processed/ayah_translations-158-updates.sql
//
// The versions read for 1.3 (add-on 0072-add160 §أ1), staged read only in data/raw/staging-1.3/quranenc/{lang}/{key}/
// with their MANIFEST.json (version, sha256 of each file): each is checked as quranenc-build.mjs checks a translation
// (6,236 ayat, no empty text, exactly today's (sura, aya) pairs), plus: every file's sha256 is its MANIFEST's, every
// footnote mark [n] in an ayah has its footnote and the reverse, and no ayah's text or footnote reads as English in a
// language that is not English (Somali 1.0.27's 1:1, final-1.2 decision 7). A key that passes is written as above
// against what next holds (data/raw/quranenc/{key}, MANIFEST.json's version); one that fails is not written, and its
// reasons are listed. Nothing in data/raw is changed.
//   node scripts/index/meaning-updates.mjs --staged vietnamese_rwwad,somali_yacob [--out <dir>]
//     → <dir>/ayah_translations-1.3-updates.sql and <dir>/meaning-updates-1.3.json (default dir: data/processed)
import fs from 'node:fs'
import path from 'node:path'
import { stagedProblems } from '../ingest/quranenc-staged-check.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RAW = path.join(ROOT, 'data/raw/quranenc')
const STAGED = process.argv[2] === '--staged'
const arg = (name) => {
  const i = process.argv.indexOf(name)
  return i > 0 ? process.argv[i + 1] : undefined
}
const OUT_DIR = arg('--out') ? path.resolve(arg('--out')) : path.join(ROOT, 'data/processed')
const OUT = STAGED ? path.join(OUT_DIR, 'ayah_translations-1.3-updates.sql') : path.join(ROOT, 'data/processed/ayah_translations-158-updates.sql')
const keys = String(process.argv[STAGED ? 3 : 2] ?? '').split(',').filter(Boolean)
if (!keys.length) throw new Error('name the keys, e.g. german_rwwad,somali_yacob')
const manifest = JSON.parse(fs.readFileSync(path.join(RAW, 'MANIFEST.json'), 'utf8'))
const q = (s) => (s == null ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`)
const foot = (a) => (a.footnotes?.trim() ? a.footnotes : null)

function ayat(dir) {
  const m = new Map()
  for (let s = 1; s <= 114; s++) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, `${s}.json`), 'utf8'))
    for (const a of j.result ?? j) m.set(`${Number(a.sura)}:${Number(a.aya)}`, a)
  }
  if (m.size !== 6236) throw new Error(`${dir}: ${m.size} ayat`)
  return m
}

const out = []
const report = []

// -- 1.3: the staged versions ------------------------------------------------------------------------------------
if (STAGED) {
  for (const key of keys) {
    const now = manifest.keys?.[key]
    if (!now) throw new Error(`${key}: not in data/raw/quranenc/MANIFEST.json`)
    const dir = path.join(ROOT, 'data/raw/staging-1.3/quranenc', now.lang, key)
    const sm = JSON.parse(fs.readFileSync(path.join(dir, 'MANIFEST.json'), 'utf8'))
    const version = sm.list_entry?.version
    if (!version || (sm.home_card?.version && sm.home_card.version !== version)) throw new Error(`${key}: no single version in the staged MANIFEST`)
    if (sm.list_entry?.title && sm.list_entry.title !== now.title) throw new Error(`${key}: the title changed (${now.title} → ${sm.list_entry.title})`)
    const before = ayat(path.join(RAW, key))
    const after = ayat(dir)
    const why = stagedProblems(now.lang, before, after, sm.files, dir)
    const changed = []
    for (const [k, a] of after) {
      const b = before.get(k)
      if (b && (b.translation !== a.translation || foot(b) !== foot(a))) changed.push(k)
    }
    const take = !why.length
    if (take) {
      for (const k of changed) {
        const a = after.get(k)
        const [sura, aya] = k.split(':').map(Number)
        out.push(`UPDATE ayah_translations SET text = ${q(a.translation)}, footnotes = ${q(foot(a))} WHERE lang = ${q(now.lang)} AND sura = ${sura} AND aya = ${aya};`)
      }
      out.push(`UPDATE ayah_translations SET version = ${q(version)} WHERE lang = ${q(now.lang)};`)
    }
    report.push({ key, lang: now.lang, from: now.version, to: version, taken: take, ayat_changed: changed.length, changed: changed.length <= 200 ? changed : changed.slice(0, 200), rows_written_at_most: take ? changed.length + 6236 : 0, problems: why })
  }
  for (const s of out) if (Buffer.byteLength(s) > 95_000) throw new Error(`a statement is ${Buffer.byteLength(s)} bytes`)
  fs.mkdirSync(OUT_DIR, { recursive: true })
  fs.writeFileSync(OUT, out.join('\n') + (out.length ? '\n' : ''))
  fs.writeFileSync(path.join(OUT_DIR, 'meaning-updates-1.3.json'), JSON.stringify(report, null, 1) + '\n')
  console.table(report.map(({ changed, problems, ...r }) => ({ ...r, problems: problems.length })))
  for (const r of report) for (const p of r.problems.slice(0, 10)) console.log(`${r.key} not taken: ${p}`)
  console.log(`${OUT}: ${out.length} statements; rows written at most ${report.reduce((a, r) => a + r.rows_written_at_most, 0)}`)
  process.exit(0)
}

for (const key of keys) {
  const now = manifest.keys?.[key]
  if (!now?.previous) throw new Error(`${key}: no previous version in MANIFEST.json (fetch with --update first)`)
  const oldDir = path.join(RAW, '_old', `${key}@${now.previous}`)
  const before = ayat(oldDir)
  const after = ayat(path.join(RAW, key))
  let changed = 0
  for (const [k, a] of after) {
    const b = before.get(k)
    if (!b) throw new Error(`${key} ${k}: not in the old version`)
    if (b.translation === a.translation && foot(b) === foot(a)) continue
    const [sura, aya] = k.split(':').map(Number)
    out.push(`UPDATE ayah_translations SET text = ${q(a.translation)}, footnotes = ${q(foot(a))} WHERE lang = ${q(now.lang)} AND sura = ${sura} AND aya = ${aya};`)
    changed++
  }
  out.push(`UPDATE ayah_translations SET version = ${q(now.version)} WHERE lang = ${q(now.lang)};`)
  report.push({ key, lang: now.lang, from: now.previous, to: now.version, ayat_changed: changed, rows_written_at_most: changed + 6236 })
}
for (const s of out) if (Buffer.byteLength(s) > 95_000) throw new Error(`a statement is ${Buffer.byteLength(s)} bytes`)
fs.writeFileSync(OUT, out.join('\n') + '\n')
console.table(report)
console.log(`${path.relative(ROOT, OUT)}: ${out.length} statements, ${(fs.statSync(OUT).size / 1e3).toFixed(1)} KB; rows written at most ${report.reduce((a, r) => a + r.rows_written_at_most, 0)}`)
