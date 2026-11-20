// Build data/processed/meanings.jsonl, the translations of the meanings for D1's ayah_translations (reply 0032 A):
//   27 languages from QuranEnc (data/raw/quranenc, from quranenc-fetch.mjs): text and footnotes as received, the
//   version from MANIFEST, the translator as QuranEnc's title names him in that language when it is one of our ten
//   interface languages (list-{lang}.json), else in English; the part after « - » in the title.
//   Bengali and Malay stay from the Ayat archive (data/processed/ayah_translations.jsonl from ksu-build.mjs) as they
//   are; the archive's Urdu, Indonesian, Turkish, French and Spanish are replaced by QuranEnc. English stays Sahih
//   International (passages.text_en), with no row here.
//   The 28 languages of add-on 0072-add60 §7 (KEYS_ADD60), built the same way, go to data/processed/meanings-add60.jsonl,
//   so meanings.jsonl (the 27 and the archive's two) stays as it was.
//   Russian and Italian (KEYS_158, add-on 0072-add158 §1.6: QuranEnc's keys outside /translations/list, taken as they
//   are) go to data/processed/meanings-add158.jsonl, their translator from the title QuranEnc's home page gives them
//   (MANIFEST.json).
//   The seven of add-on 0072-add216 §1 (KEYS_216, also outside the list) go to data/processed/meanings-add216.jsonl, the
//   same way; `--add216` builds that file alone and leaves the others as they are.
// Checks (any failure stops): 6,236 ayat per language, no empty text, exactly the (sura, aya) pairs of quran.jsonl.
//   node scripts/ingest/quranenc-build.mjs
import fs from 'node:fs'
import path from 'node:path'
import { KEYS, KEYS_158, KEYS_216, KEYS_ADD60, PARTIAL_216 } from './quranenc-fetch.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RAW = path.join(ROOT, 'data/raw/quranenc')
const PROCESSED = path.join(ROOT, 'data/processed')
const KEEP_FROM_ARCHIVE = ['bn', 'ms']
const UI = new Set(['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'])

const manifest = JSON.parse(fs.readFileSync(path.join(RAW, 'MANIFEST.json'), 'utf8'))
const lists = {}
const listOf = (loc) => (lists[loc] ??= (() => {
  const j = JSON.parse(fs.readFileSync(path.join(RAW, `list-${loc}.json`), 'utf8'))
  return new Map((j.translations ?? j).map((t) => [t.key, t.title]))
})())
const nameOf = (lang, key) => {
  // a key outside /translations/list (add-on 0072-add158 §1.6): the title read from QuranEnc's home page, in English
  const title = (UI.has(lang) ? listOf(lang) : listOf('en')).get(key) ?? listOf('en').get(key) ?? (manifest.keys?.[key]?.listed === false ? manifest.keys[key].title : null)
  if (!title) throw new Error(`no title for ${key}`)
  // «Language - Translator»; some titles have no space before the dash («Traducción al Español- Isa García»).
  const m = title.match(/^(.*\S)\s*-\s+(\S.*)$/)
  // a home-page title that names no translator («Filipino Translation (Iranun)», add216): the card's «Translated by» line
  const by = !m && manifest.keys?.[key]?.listed === false ? manifest.keys[key].translated_by : null
  return (m ? m[2] : by ?? title).trim().replace(/\.$/, '')
}

const pairs = new Set(
  fs.readFileSync(path.join(PROCESSED, 'quran.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => r.kind === 'ayah').map((r) => `${r.sura}:${r.aya}`),
)
if (pairs.size !== 6236) throw new Error(`quran.jsonl has ${pairs.size} ayat`)

const out = []
const check = (lang, rows) => {
  const seen = new Set(rows.map((r) => `${r.sura}:${r.aya}`))
  const empty = rows.filter((r) => !String(r.text ?? '').trim())
  const extra = [...seen].filter((k) => !pairs.has(k))
  const missing = [...pairs].filter((k) => !seen.has(k))
  if (rows.length !== 6236 || seen.size !== 6236 || empty.length || extra.length || missing.length)
    throw new Error(`${lang}: ${rows.length} rows, ${empty.length} empty, ${extra.length} extra, ${missing.length} missing`)
}
function quranEnc(lang, key) {
  const v = manifest.keys?.[key]
  if (!v) throw new Error(`${key} not in MANIFEST: fetch first`)
  const translator = nameOf(lang, key)
  const rows = []
  for (let s = 1; s <= 114; s++) {
    const j = JSON.parse(fs.readFileSync(path.join(RAW, key, `${s}.json`), 'utf8'))
    for (const a of j.result ?? j) rows.push({ lang, sura: Number(a.sura), aya: Number(a.aya), text: a.translation, footnotes: a.footnotes?.trim() ? a.footnotes : null, translator, version: v.version, source_key: key })
  }
  // a key QuranEnc serves in part (add216: Circassian, suras 1–3): its ayat with text, exactly as many as recorded
  const part = PARTIAL_216[key]
  if (part) {
    check(lang, rows.map((r) => ({ ...r, text: r.text || '-' })))
    const kept = rows.filter((r) => String(r.text ?? '').trim())
    if (kept.length !== part) throw new Error(`${key}: ${kept.length} ayat with text, not ${part}`)
    console.log(`${lang} ${key} v${v.version} · ${translator}: ${kept.length} of 6236 (QuranEnc's text so far), ${kept.filter((r) => r.footnotes).length} with footnotes`)
    return kept
  }
  check(lang, rows)
  console.log(`${lang} ${key} v${v.version} · ${translator}: ${rows.length}, ${rows.filter((r) => r.footnotes).length} with footnotes`)
  return rows
}
// Written only when it changed: other checkouts read the same data/processed.
const writeIfChanged = (file, body) => {
  const p = path.join(PROCESSED, file)
  const same = fs.existsSync(p) && fs.readFileSync(p, 'utf8') === body
  if (!same) fs.writeFileSync(p, body)
  return same ? 'unchanged' : 'written'
}
const build216 = () => {
  const m216 = Object.entries(KEYS_216).flatMap(([lang, key]) => quranEnc(lang, key))
  const was216 = writeIfChanged('meanings-add216.jsonl', m216.map((r) => JSON.stringify(r)).join('\n') + '\n')
  console.log(`meanings-add216.jsonl: ${m216.length} rows, ${new Set(m216.map((r) => r.lang)).size} languages (${was216})`)
}
if (process.argv.includes('--add216')) {
  build216()
  process.exit(0)
}
for (const [lang, key] of Object.entries(KEYS)) out.push(...quranEnc(lang, key))
const archive = fs.readFileSync(path.join(PROCESSED, 'ayah_translations.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l))
for (const lang of KEEP_FROM_ARCHIVE) {
  const rows = archive.filter((r) => r.lang === lang).map((r) => ({ lang, sura: r.sura, aya: r.aya, text: r.text, footnotes: null, translator: r.translator, version: null, source_key: null }))
  check(lang, rows)
  out.push(...rows)
  console.log(`${lang} (Ayat archive) · ${rows[0].translator}: ${rows.length}`)
}
const was = writeIfChanged('meanings.jsonl', out.map((r) => JSON.stringify(r)).join('\n') + '\n')
console.log(`meanings.jsonl: ${out.length} rows, ${new Set(out.map((r) => r.lang)).size} languages (${was})`)
const more = Object.entries(KEYS_ADD60).flatMap(([lang, key]) => quranEnc(lang, key))
const was60 = writeIfChanged('meanings-add60.jsonl', more.map((r) => JSON.stringify(r)).join('\n') + '\n')
console.log(`meanings-add60.jsonl: ${more.length} rows, ${new Set(more.map((r) => r.lang)).size} languages (${was60})`)
const m158 = Object.entries(KEYS_158).flatMap(([lang, key]) => quranEnc(lang, key))
const was158 = writeIfChanged('meanings-add158.jsonl', m158.map((r) => JSON.stringify(r)).join('\n') + '\n')
console.log(`meanings-add158.jsonl: ${m158.length} rows, ${new Set(m158.map((r) => r.lang)).size} languages (${was158})`)
build216()
