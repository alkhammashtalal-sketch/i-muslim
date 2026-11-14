// «الأربعون النووية» (an-Nawawi's Forty) from IslamHouse (add-on 0072-add165 §١; the first rule, add-on 0072-add160;
// IslamHouse's written reuse policy in .claude/skills/sources-terms). The same approach as islamhouse-hisn-fetch.mjs:
// IslamHouse API v3 with its public key from its Postman documentation; an-Nawawi is author 7354
// (/main/get-author-items/7354/showall/ar/ar/1/50), his Forty item 5271 (https://islamhouse.com/ar/books/5271/).
// The Arabic item and its attachments' metadata, then its Word file (the edition with no other publisher named) and
// al-Qasim's PDF (checked for its text layer and rights page only). The scan of Dar al-Salam's print is not fetched (a
// picture of a book of another publisher: never OCR'd). With --translations: the list of the item's translations and
// each one's item metadata in our languages (no book file). One request a second, a plain User-Agent naming the app,
// no e-mail. Everything goes under data/raw/staging-1.3/islamhouse-forty/ (outside git) with MANIFEST.json (each
// file's url, IslamHouse's update time, size, the date read and sha256). Resumable: a file already there is kept.
//   node scripts/ingest/islamhouse-forty-fetch.mjs [--translations]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { ALL_LANGS } from '../../shared/langs.ts'

const ROOT = path.resolve(import.meta.dirname, '../..')
const OUT = path.join(ROOT, 'data/raw/staging-1.3/islamhouse-forty')
const API = 'https://api3.islamhouse.com/v3/paV29H2gm56kvLPy/main'
const UA = 'Muslim-app/1.3 (i-muslim source fetch; +https://github.com/alkhammashtalal-sketch/i-muslim)'
const ITEM = 5271
const TRANSLATIONS = process.argv.includes('--translations')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let last = 0
async function get(url, binary = false) {
  const wait = last + 1000 - Date.now()
  if (wait > 0) await sleep(wait)
  last = Date.now()
  const r = await fetch(url, { headers: { 'user-agent': UA } })
  if (r.status === 429) throw new Error(`429 at ${url}: stopped`)
  if (!r.ok) throw new Error(`${r.status} at ${url}`)
  return binary ? Buffer.from(await r.arrayBuffer()) : r.text()
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
const people = (it, kinds) => (it.prepared_by ?? []).filter((p) => kinds.includes(p.kind)).map((p) => p.title || null)

fs.mkdirSync(path.join(OUT, 'ar'), { recursive: true })
const body = await get(`${API}/get-item/${ITEM}/ar/json`)
fs.writeFileSync(path.join(OUT, 'ar', `item-${ITEM}.json`), body)
const it = JSON.parse(body)
const manifest = {
  about: 'IslamHouse API v3, an-Nawawi\'s Forty (item 5271, author 7354); book files outside git. Add-on 0072-add165 §١.',
  api: `${API}/get-item/{id}/{lang}/json`,
  fetched: new Date().toISOString().slice(0, 10),
  userAgent: UA,
  item: { id: ITEM, url: `https://islamhouse.com/ar/books/${ITEM}/`, title: it.title, author: people(it, ['author']), publisher: people(it, ['publisher', 'source']), add_date: it.add_date ? new Date(it.add_date * 1000).toISOString().slice(0, 10) : null },
  files: [],
  translations: [],
}
// the Word file (IslamHouse's own edition) and al-Qasim's PDF; the scan of Dar al-Salam's print is left out
const take = (a) => a.extension_type === 'DOC' || a.extension_type === 'DOCX' || /alQasim\.pdf$/.test(a.url)
for (const a of it.attachments ?? []) {
  if (a.extension_type === 'LINK') continue
  const name = decodeURIComponent(a.url.split('/').pop())
  const rec = { name, url: a.url, type: a.extension_type, description: a.description, size: a.size, updated_at: a.updated_at ? new Date(a.updated_at * 1000).toISOString() : null, fetched: false }
  if (take(a)) {
    const f = path.join(OUT, 'ar', name)
    let buf = fs.existsSync(f) ? fs.readFileSync(f) : null
    if (!buf) {
      buf = await get(a.url, true)
      fs.writeFileSync(f, buf)
    }
    Object.assign(rec, { fetched: true, bytes: buf.length, sha256: sha(buf) })
  }
  manifest.files.push(rec)
  console.log(`ar ${name} ${rec.fetched ? 'fetched' : 'not fetched'} (${a.size})`)
}
if (TRANSLATIONS) {
  const ours = new Set(ALL_LANGS)
  const trBody = await get(`${API}/get-item-translations/${ITEM}/ar/json`)
  fs.writeFileSync(path.join(OUT, `translations-${ITEM}.json`), trBody)
  for (const x of JSON.parse(trBody).filter((x) => ours.has(x.slang) && x.case === 'published')) {
    const dir = path.join(OUT, x.slang)
    fs.mkdirSync(dir, { recursive: true })
    const b = await get(`${API}/get-item/${x.id}/${x.slang}/json`)
    fs.writeFileSync(path.join(dir, `item-${x.id}.json`), b)
    const t = JSON.parse(b)
    manifest.translations.push({
      lang: x.slang,
      id: x.id,
      url: `https://islamhouse.com/${x.slang}/books/${x.id}/`,
      title: t.title ?? null,
      translator: people(t, ['translator']),
      publisher: people(t, ['publisher', 'source']),
      reviewer: people(t, ['reviewer']),
      files: (t.attachments ?? []).filter((a) => a.extension_type !== 'LINK').map((a) => ({ url: a.url, type: a.extension_type, size: a.size, updated_at: a.updated_at ? new Date(a.updated_at * 1000).toISOString() : null })),
    })
    console.log(`${x.slang} ${x.id} ${t.title ?? ''}`)
  }
}
fs.writeFileSync(path.join(OUT, 'MANIFEST.json'), JSON.stringify(manifest, null, 1) + '\n')
console.log(`${manifest.files.filter((f) => f.fetched).length} Arabic files; ${manifest.translations.length} translations listed`)
