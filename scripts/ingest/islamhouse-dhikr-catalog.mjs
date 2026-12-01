// Add-on 0072-add269 (Talal, 1 December 2026 02:37): the search for every human edition of every dhikr and text the app
// shows, IslamHouse's part. For each served language (data/served-langs.json), every item IslamHouse lists in its
// categories of remembrance, supplication, the Names and Attributes, and the rain prayer, with its translators, its
// files (type and size: a DOC, DOCX or PDF; a PDF's text layer is checked after the fetch) and its page; and, refreshed,
// the translations of Hisn al-Muslim (2522). Metadata only: no book file is fetched here (islamhouse-hisn-fetch.mjs
// fetches the editions chosen). IslamHouse API v3 with its public key from its Postman documentation
// (https://documenter.getpostman.com/view/7929737/TzkyMfPc), one request a second, a plain User-Agent naming the app,
// no e-mail; IslamHouse's written reuse policy in .claude/skills/sources-terms.
//   node scripts/ingest/islamhouse-dhikr-catalog.mjs [--langs nl,sq]
// Writes data/raw/staging-1.3/islamhouse-dhikr/catalog.json (outside git): { fetched, categories, langs: { <code>:
// { items: [...], errors: [...] } }, hisn2522: [...] }. Resumable per language: a language already in the file is kept.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const OUT = path.join(ROOT, 'data/raw/staging-1.3/islamhouse-dhikr')
const FILE = path.join(OUT, 'catalog.json')
const API = 'https://api3.islamhouse.com/v3/paV29H2gm56kvLPy/main'
const UA = 'Muslim-app/1.3 (i-muslim source fetch; +https://github.com/alkhammashtalal-sketch/i-muslim)'
// the categories' source ids (IslamHouse /categories/showall/en: «source_id»), read 1 December 2026
export const CATEGORIES = {
  193841: 'Remembrance of Allah',
  732299: 'Supplications after Five Daily Prayers',
  729118: 'Merits of Allah’s Remembrance',
  729119: 'Teachings of Prophet Muhammad in Remembrance of Allah',
  729127: 'Remembrance of Allah during Calamities',
  729128: 'Occasional Remembrance of Allah',
  728014: 'Supplications',
  729130: 'Merit of Supplication',
  729134: 'Supplication from Prophetic Sunnah',
  316851: 'Tawhid of Names and Attributes',
  732314: 'Prayer for Seeking Rain',
}
const arg = (k) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : undefined)
const served = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/served-langs.json'), 'utf8')).langs.map((l) => l.code)
const LANGS = (arg('langs')?.split(',') ?? served).filter((l) => l !== 'ar')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let last = 0
async function get(url) {
  const wait = last + 1000 - Date.now()
  if (wait > 0) await sleep(wait)
  last = Date.now()
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60_000) })
  if (r.status === 429) throw new Error(`429 at ${url}: stopped`)
  if (!r.ok) return { error: `HTTP ${r.status}` }
  return r.json()
}
const people = (it) => (it.prepared_by ?? []).map((p) => ({ kind: p.kind, title: p.title ?? null, id: p.source_id ?? p.id ?? null }))
const files = (it) => (it.attachments ?? []).map((a) => ({ ext: a.extension_type, size: a.size, url: a.url, description: a.description ?? null }))

fs.mkdirSync(OUT, { recursive: true })
const cat = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { about: 'add-on 0072-add269: IslamHouse items in its dhikr, supplication, Names and rain categories per served language (metadata only)', api: API, categories: CATEGORIES, langs: {} }
const save = () => fs.writeFileSync(FILE, JSON.stringify(cat, null, 1) + '\n')

if (!cat.hisn2522) {
  const t = await get(`${API}/get-item-translations/2522/ar/json`)
  cat.hisn2522 = Array.isArray(t) ? t.map((x) => ({ id: x.id, slang: x.slang })) : { error: t.error ?? 'not a list' }
  cat.hisn2522_read = new Date().toISOString()
  save()
}
for (const lang of LANGS) {
  if (cat.langs[lang]) continue
  const items = new Map()
  const errors = []
  for (const [cid, cname] of Object.entries(CATEGORIES)) {
    for (let page = 1; page <= 20; page++) {
      const j = await get(`${API}/get-category-items/${cid}/showall/${lang}/${lang}/${page}/50/json`)
      if (j?.error || !Array.isArray(j?.data)) {
        if (j?.code !== 204 && !(j?.data?.error ?? '').includes('no items')) errors.push({ category: cid, page, error: j?.error ?? j?.data?.error ?? 'no data list' })
        break
      }
      for (const it of j.data) {
        const prev = items.get(it.id)
        if (prev) {
          prev.categories.push(Number(cid))
          continue
        }
        items.set(it.id, {
          id: it.id,
          type: it.type,
          title: it.title ?? null,
          source_language: it.source_language ?? null,
          translated_language: it.translated_language ?? null,
          url: `https://islamhouse.com/${lang}/${it.type}/${it.id}/`,
          add_date: it.add_date ? new Date(it.add_date * 1000).toISOString().slice(0, 10) : null,
          update_date: it.update_date ? new Date(it.update_date * 1000).toISOString().slice(0, 10) : null,
          prepared_by: people(it),
          files: files(it),
          categories: [Number(cid)],
        })
      }
      const pages = j.links?.pages_number ?? 1
      if (page >= pages) break
    }
  }
  cat.langs[lang] = { read: new Date().toISOString(), items: [...items.values()], errors }
  save()
  console.log(`${lang}: ${items.size} items${errors.length ? `, ${errors.length} errors` : ''}`)
}
cat.fetched = new Date().toISOString().slice(0, 10)
save()
console.log('done')
