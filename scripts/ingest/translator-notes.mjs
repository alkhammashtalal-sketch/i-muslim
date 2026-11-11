// The footnotes of another QuranEnc translation of the meanings in the tafsir's place (decision 11, relay/w1/
// 0072-review-queue/decisions-1.3.md; source ط): for Swahili, Ali Mohsin Al-Barwani's translation (swahili_barawani
// v1.0.1, staged by the translations' inventory in data/raw/staging-1.3/quranenc/sw/swahili_barawani with its
// MANIFEST.json: QuranEnc's API answer per sura and its SHA-256). Each ayah's footnotes exactly as QuranEnc gives them
// (never edited, never translated), only where the translator wrote one. The meaning shown stays the language's own
// (Rowad's for Swahili); these notes sit after its own footnotes, credited to their translator, version and link.
//
//   node scripts/ingest/translator-notes.mjs            writes data/processed/translator-notes.sql (outside git)
//   cd worker && ../scripts/wr.sh d1 execute imuslim-next --env next --remote --file ../data/processed/translator-notes.sql
//   (the second step is the coordinator's: INSERT OR REPLACE into tafsir_translations, source 'quranenc-notes')
//
// Checks (any failure stops): the staged files' SHA-256 equal their manifest, the manifest's version equals the
// config's (web/src/config/translator-notes.json), 114 suras, every (sura, aya) one of quran.jsonl's 6,236.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
export const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/config/translator-notes.json'), 'utf8'))
export const SOURCE = 'quranenc-notes'
export const OUT = path.join(ROOT, 'data/processed/translator-notes.sql')
const nonEmpty = (s) => typeof s === 'string' && s.trim() !== ''

/** The rows of one language: { lang, sura, aya, text, version, source_key }, the footnotes verbatim. */
export function rowsOf(lang) {
  const c = CONFIG.langs[lang]
  const dir = path.join(ROOT, c.staged)
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'MANIFEST.json'), 'utf8'))
  if (manifest.key !== c.key) throw new Error(`${lang}: manifest key ${manifest.key}, config ${c.key}`)
  if (manifest.list_entry?.version !== c.version) throw new Error(`${lang}: manifest version ${manifest.list_entry?.version}, config ${c.version}`)
  if (manifest.list_entry?.title !== c.title) throw new Error(`${lang}: manifest title ${manifest.list_entry?.title}, config ${c.title}`)
  const files = Object.keys(manifest.files)
  if (files.length !== 114) throw new Error(`${lang}: ${files.length} suras in the manifest`)
  const rows = []
  for (let s = 1; s <= 114; s++) {
    const buf = fs.readFileSync(path.join(dir, `${s}.json`))
    const sha = crypto.createHash('sha256').update(buf).digest('hex')
    if (sha !== manifest.files[`${s}.json`]) throw new Error(`${lang} ${s}.json: SHA-256 ${sha} is not the manifest's`)
    for (const a of JSON.parse(buf.toString('utf8')).result ?? [])
      if (nonEmpty(a.footnotes)) rows.push({ lang, sura: Number(a.sura), aya: Number(a.aya), text: a.footnotes, version: c.version, source_key: c.key })
  }
  return rows
}

export function sqlOf(rows) {
  const q = (s) => `'${String(s).replace(/'/g, "''")}'`
  const out = []
  for (let i = 0; i < rows.length; i += 40)
    out.push(
      `INSERT OR REPLACE INTO tafsir_translations (source, lang, sura, aya, text, version, source_key) VALUES\n${rows
        .slice(i, i + 40)
        .map((r) => `(${q(SOURCE)}, ${q(r.lang)}, ${r.sura}, ${r.aya}, ${q(r.text)}, ${q(r.version)}, ${q(r.source_key)})`)
        .join(',\n')};`,
    )
  return out.join('\n') + '\n'
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pairs = new Set(
    fs.readFileSync(path.join(ROOT, 'data/processed/quran.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => r.kind === 'ayah').map((r) => `${r.sura}:${r.aya}`),
  )
  if (pairs.size !== 6236) throw new Error(`quran.jsonl has ${pairs.size} ayat`)
  const rows = Object.keys(CONFIG.langs).flatMap((l) => rowsOf(l))
  const stray = rows.filter((r) => !pairs.has(`${r.sura}:${r.aya}`))
  if (stray.length) throw new Error(`${stray.length} rows outside quran.jsonl`)
  fs.writeFileSync(OUT, sqlOf(rows))
  for (const l of Object.keys(CONFIG.langs)) console.log(`${l} ${CONFIG.langs[l].key} v${CONFIG.langs[l].version}: ${rows.filter((r) => r.lang === l).length} ayat with footnotes`)
  console.log(`${rows.length} rows → ${path.relative(ROOT, OUT)} (${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB)`)
}
