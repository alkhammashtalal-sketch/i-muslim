// The translated books of an-Nawawi's Forty (item 5271) and Riyad al-Salihin (item 111275) from IslamHouse, for their
// hadith-by-hadith build (add-ons 0072-add177 §3أ and 0072-add178 §2; the first rule, add-on 0072-add160; IslamHouse's
// written reuse policy in .claude/skills/sources-terms). The approach of islamhouse-hisn-fetch.mjs: IslamHouse API v3
// with its public key from its Postman documentation, one request a second, a plain User-Agent naming the app, no
// e-mail. The item's translations in our languages, each one's metadata, and of its files the text ones first: every
// DOCX and DOC, and a PDF only where the item has no Word file (or with --pdf, every PDF too). Into
// data/raw/staging-1.3/islamhouse-<book>/<lang>/ (outside git) with MANIFEST.json (each item's url, translator,
// publisher, each file's url, IslamHouse's update time, size, sha256 and the date read). Resumable: a file already
// there is kept.
//   node scripts/ingest/islamhouse-books-fetch.mjs --book forty|riyad|bulugh [--pdf] [--lang xx]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { ALL_LANGS } from '../../shared/langs.ts'

const BOOKS = { forty: 5271, riyad: 111275, bulugh: 2827180 }
const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null)
const BOOK = arg('--book')
if (!BOOKS[BOOK]) throw new Error('--book forty|riyad|bulugh')
const ITEM = BOOKS[BOOK]
const ONLY = arg('--lang')
const ALL_PDF = process.argv.includes('--pdf')
const ROOT = path.resolve(import.meta.dirname, '../..')
const OUT = path.join(ROOT, `data/raw/staging-1.3/islamhouse-${BOOK}`)
const API = 'https://api3.islamhouse.com/v3/paV29H2gm56kvLPy/main'
const UA = 'Muslim-app/1.3 (i-muslim source fetch; +https://github.com/alkhammashtalal-sketch/i-muslim)'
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
const iso = (t) => (t ? new Date(t * 1000).toISOString() : null)

fs.mkdirSync(OUT, { recursive: true })
const mf = path.join(OUT, 'MANIFEST.json')
const manifest = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : {}
manifest.about = `IslamHouse API v3, item ${ITEM} (${BOOK}) and its translations in our languages; book files outside git. Add-ons 0072-add177 §3أ, 0072-add178 §2.`
manifest.api = `${API}/get-item/{id}/{lang}/json`
manifest.userAgent = UA
manifest.items = manifest.items ?? []
const ours = new Set(ALL_LANGS)
const trBody = await get(`${API}/get-item-translations/${ITEM}/ar/json`)
fs.writeFileSync(path.join(OUT, `translations-${ITEM}.json`), trBody)
const list = JSON.parse(trBody).filter((x) => ours.has(x.slang) && x.case === 'published' && (!ONLY || x.slang === ONLY))
for (const x of list) {
  const dir = path.join(OUT, x.slang)
  fs.mkdirSync(dir, { recursive: true })
  const b = await get(`${API}/get-item/${x.id}/${x.slang}/json`)
  fs.writeFileSync(path.join(dir, `item-${x.id}.json`), b)
  const t = JSON.parse(b)
  const atts = (t.attachments ?? []).filter((a) => a.extension_type !== 'LINK')
  const word = atts.some((a) => a.extension_type === 'DOC' || a.extension_type === 'DOCX')
  const files = []
  for (const a of atts) {
    const name = decodeURIComponent(a.url.split('/').pop())
    const rec = { name, url: a.url, type: a.extension_type, size: a.size, updated_at: iso(a.updated_at), fetched: false }
    const want = a.extension_type === 'DOC' || a.extension_type === 'DOCX' || (a.extension_type === 'PDF' && (ALL_PDF || !word))
    if (want && !/\.(rar|zip)$/i.test(name)) {
      const f = path.join(dir, name)
      let buf = fs.existsSync(f) ? fs.readFileSync(f) : null
      if (!buf) {
        buf = await get(a.url, true)
        fs.writeFileSync(f, buf)
      }
      Object.assign(rec, { fetched: true, bytes: buf.length, sha256: sha(buf), read: new Date().toISOString().slice(0, 10) })
    }
    files.push(rec)
  }
  const item = {
    lang: x.slang,
    id: x.id,
    url: `https://islamhouse.com/${x.slang}/books/${x.id}/`,
    title: t.title ?? null,
    translator: people(t, ['translator']),
    publisher: people(t, ['publisher', 'source']),
    reviewer: people(t, ['reviewer']),
    files,
  }
  manifest.items = manifest.items.filter((i) => !(i.lang === item.lang && i.id === item.id)).concat(item)
  fs.writeFileSync(mf, JSON.stringify(manifest, null, 1) + '\n')
  console.log(`${x.slang} ${x.id} ${files.filter((f) => f.fetched).map((f) => f.name).join(', ')}`)
}
console.log(`${list.length} translations`)
