// «حصن المسلم» (Hisn al-Muslim) translations from IslamHouse (decision 15 of 1.3; the first rule, add-on 0072-add160;
// IslamHouse's written reuse policy in .claude/skills/sources-terms). IslamHouse API v3 with its public key from its
// Postman documentation (https://documenter.getpostman.com/view/7929737/TzkyMfPc): the translations of the Arabic
// original (item 2522, /main/get-item-translations/2522/ar), then each one's item in our languages
// (/main/get-item/{id}/{lang}), then its book files. One request a second, a plain User-Agent naming the app, no e-mail.
// Per item: DOC or DOCX when it has one (Word's text keeps the order of the letters), else its PDFs; covers, images and
// PSD files and scans over 62 MB are not fetched. Everything goes under data/raw/staging-1.3/islamhouse-hisn/ (outside git) with
// MANIFEST.json: each item's id, page, translator, publisher, the attachment's update time (IslamHouse's version mark)
// and size, the date read and sha256. Resumable: a file already there with its size is kept.
//   node scripts/ingest/islamhouse-hisn-fetch.mjs [--meta-only]
// Add-on 0072-add216 §1 (decision 235 (ب) of 1.3): named items of languages outside shared/langs.ts, alone, into their
// own manifest, so the first run's MANIFEST.json and translations-2522.json stay as they are:
//   node scripts/ingest/islamhouse-hisn-fetch.mjs --items 886880:aa,2332:ilp,… --manifest MANIFEST-add216.json
// Add-on 0072-add269 (every edition in every served language): the same, with its own manifest and case:
//   node scripts/ingest/islamhouse-hisn-fetch.mjs --items 2846933:nl,… --manifest MANIFEST-add269.json --case add269
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { ALL_LANGS } from '../../shared/langs.ts'

const ROOT = path.resolve(import.meta.dirname, '../..')
const OUT = path.join(ROOT, 'data/raw/staging-1.3/islamhouse-hisn')
const API = 'https://api3.islamhouse.com/v3/paV29H2gm56kvLPy/main'
const UA = 'Muslim-app/1.3 (i-muslim source fetch; +https://github.com/alkhammashtalal-sketch/i-muslim)'
const META_ONLY = process.argv.includes('--meta-only')
const arg = (k) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : undefined)
const ITEMS = arg('items')?.split(',').map((x) => {
  const [id, slang] = x.split(':')
  if (!/^\d+$/.test(id) || !/^[a-z]{2,3}$/.test(slang ?? '')) throw new Error(`--items: «${x}» is not id:lang`)
  return { id: Number(id), slang, case: arg('case') ?? 'add216' }
})
const MANIFEST_NAME = arg('manifest') ?? 'MANIFEST.json'
if (!/^MANIFEST[\w-]*\.json$/.test(MANIFEST_NAME)) throw new Error(`--manifest: «${MANIFEST_NAME}» is not MANIFEST*.json`)
if (ITEMS && MANIFEST_NAME === 'MANIFEST.json') throw new Error('--items needs its own --manifest, so MANIFEST.json stays as it is')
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

fs.mkdirSync(OUT, { recursive: true })
const ours = new Set(ALL_LANGS)
let list = []
if (!ITEMS) {
  const trBody = await get(`${API}/get-item-translations/2522/ar/json`)
  fs.writeFileSync(path.join(OUT, 'translations-2522.json'), trBody)
  list = JSON.parse(trBody)
}
const manifest = {
  about: 'IslamHouse API v3, Hisn al-Muslim (2522) and its translations in our languages; book files outside git. Decision 15 of 1.3.',
  api: `${API}/get-item/{id}/{lang}/json`,
  fetched: new Date().toISOString().slice(0, 10),
  userAgent: UA,
  items: [],
}
// the Arabic edition with the book's numbering, read for the numbers only (the Arabic shown is HadeethEnc's)
const wanted = ITEMS ?? [{ id: 2522, slang: 'ar', case: 'published' }, ...list.filter((x) => ours.has(x.slang) && x.slang !== 'ar')]
const skipName = /cover|\.psd$|\.png$|\.jpe?g$/i
// a book file over 62 MB is a scan of the printed book (bs 196.7 MB, ur 78.6 MB): not fetched
const MB = (s) => {
  const m = /([\d.]+)\s*(MB|KB)/.exec(s ?? '')
  return m ? Number(m[1]) / (m[2] === 'KB' ? 1024 : 1) : 0
}
for (const x of wanted) {
  const dir = path.join(OUT, x.slang)
  fs.mkdirSync(dir, { recursive: true })
  const body = await get(`${API}/get-item/${x.id}/${x.slang}/json`)
  fs.writeFileSync(path.join(dir, `item-${x.id}.json`), body)
  const it = JSON.parse(body)
  const entry = {
    lang: x.slang,
    id: x.id,
    case: x.case,
    url: `https://islamhouse.com/${x.slang}/books/${x.id}/`,
    title: it.title ?? null,
    translator: (it.prepared_by ?? []).filter((p) => p.kind === 'translator').map((p) => p.title),
    publisher: (it.prepared_by ?? []).filter((p) => p.kind === 'publisher' || p.kind === 'source').map((p) => p.title || null),
    author: (it.prepared_by ?? []).filter((p) => p.kind === 'author').map((p) => p.title || null),
    reviewer: (it.prepared_by ?? []).filter((p) => p.kind === 'reviewer').map((p) => p.title || null),
    add_date: it.add_date ? new Date(it.add_date * 1000).toISOString().slice(0, 10) : null,
    files: [],
    error: it.error ?? null,
  }
  const atts = (it.attachments ?? []).filter((a) => /^(PDF|DOCX?)$/.test(a.extension_type) && !skipName.test(a.url) && MB(a.size) <= 62)
  const word = atts.filter((a) => a.extension_type !== 'PDF')
  const pick = x.slang === 'ar' ? atts.filter((a) => a.extension_type !== 'PDF').slice(0, 1).concat(atts.filter((a) => a.extension_type === 'PDF').slice(0, 1)) : word.length ? word : atts
  for (const a of atts) {
    const name = decodeURIComponent(a.url.split('/').pop())
    const f = path.join(dir, name)
    const take = pick.includes(a) && !META_ONLY
    const rec = { name, url: a.url, type: a.extension_type, size: a.size, updated_at: a.updated_at ? new Date(a.updated_at * 1000).toISOString() : null, fetched: false }
    if (take) {
      let buf = fs.existsSync(f) ? fs.readFileSync(f) : null
      if (!buf) {
        buf = await get(a.url, true)
        fs.writeFileSync(f, buf)
      }
      Object.assign(rec, { fetched: true, bytes: buf.length, sha256: sha(buf) })
    }
    entry.files.push(rec)
  }
  manifest.items.push(entry)
  console.log(`${x.slang} ${x.id} ${entry.files.filter((r) => r.fetched).map((r) => `${r.name} (${r.size})`).join(', ') || '(no file)'}`)
}
fs.writeFileSync(path.join(OUT, MANIFEST_NAME), JSON.stringify(manifest, null, 1) + '\n')
console.log(`${manifest.items.length} items; ${manifest.items.flatMap((i) => i.files).filter((f) => f.fetched).length} files`)
