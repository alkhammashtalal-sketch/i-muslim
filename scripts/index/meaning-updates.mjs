// A new version of a QuranEnc translation already on D1 (sources-terms ط: «التحديث مع كل إصدار»; add-on 0072-add158
// §1.6), as an update by key: the ayat whose text or footnotes changed between the old files (kept by
// `quranenc-fetch.mjs --update` in data/raw/quranenc/_old/{key}@{version}/, what next was loaded from) and today's, each
// UPDATE by the primary key (lang, sura, aya), then the version of the language's rows (the (lang) prefix of the key),
// as the Tamil fix of add-on 0072-add158 §1.2 was made. No row is deleted or cleared; nothing is inserted.
//   node scripts/index/meaning-updates.mjs german_rwwad,somali_yacob,yoruba_mikail
//     → data/processed/ayah_translations-158-updates.sql, and per key the ayat changed and the rows the file writes
//   cd worker && bash ../scripts/wr.sh d1 execute imuslim-next --remote --env next --file ../data/processed/ayah_translations-158-updates.sql
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RAW = path.join(ROOT, 'data/raw/quranenc')
const OUT = path.join(ROOT, 'data/processed/ayah_translations-158-updates.sql')
const keys = String(process.argv[2] ?? '').split(',').filter(Boolean)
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
