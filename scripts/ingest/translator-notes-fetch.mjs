// Stage another QuranEnc translation of the meanings for its footnotes (decision 11; add-on 0072-add232 §2, add234 §2.3):
// the API's answer per sura exactly as received, with MANIFEST.json (key, list entry, SHA-256 per file), the same layout
// as data/raw/staging-1.3/quranenc/sw/swahili_barawani. Terms: docs/permissions/quranenc-terms.md (no edit, publisher,
// version kept). Two requests a second at most.
//   node scripts/ingest/translator-notes-fetch.mjs <lang> <key> [<lang> <key> ...]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const API = 'https://quranenc.com/api/v1/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const get = async (u) => {
  const r = await fetch(u)
  if (!r.ok) throw new Error(`${u} ${r.status}`)
  return Buffer.from(await r.arrayBuffer())
}
const args = process.argv.slice(2)
if (!args.length || args.length % 2) throw new Error('usage: <lang> <key> ...')
const list = JSON.parse((await get(`${API}translations/list`)).toString('utf8')).translations
for (let i = 0; i < args.length; i += 2) {
  const [lang, key] = [args[i], args[i + 1]]
  const entry = list.find((t) => t.key === key)
  if (!entry) throw new Error(`${key} not in QuranEnc's list`)
  const dir = path.join(ROOT, 'data/raw/staging-1.3/quranenc', lang, key)
  fs.mkdirSync(dir, { recursive: true })
  const files = {}
  let ayat = 0, foot = 0
  for (let s = 1; s <= 114; s++) {
    const buf = await get(`${API}translation/sura/${key}/${s}`)
    fs.writeFileSync(path.join(dir, `${s}.json`), buf)
    files[`${s}.json`] = crypto.createHash('sha256').update(buf).digest('hex')
    for (const a of JSON.parse(buf.toString('utf8')).result ?? []) { ayat++; if (typeof a.footnotes === 'string' && a.footnotes.trim()) foot++ }
    await sleep(500)
  }
  const { language_iso_code, version, last_update, title, description } = entry
  fs.writeFileSync(path.join(dir, 'MANIFEST.json'), JSON.stringify({ key, lang, api: `${API}translation/sura/{key}/{sura}`, list_entry: { language_iso_code, version, last_update, title, description }, fetched_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), files, errors: [], ayat, ayat_with_footnotes: foot }, null, 1) + '\n')
  console.log(lang, key, `v${version}`, title, ayat, 'ayat', foot, 'with footnotes')
}
