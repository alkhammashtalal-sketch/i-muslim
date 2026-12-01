// The Arabic «اقرأ المزيد» of «اسم من أسماء الله» (Talal 1 Dec 10:33, item 2(3)): the pages of al-Saʿdi's «تفسير أسماء
// الله الحسنى» (shamela.ws book 10090, source ج by add-on 0072-add157 §1.2) that the cards already quote
// (data/names-quoted.json), read once each, at most one request a second, into data/raw/shamela-10090/p<page>.html
// (outside git, CLAUDE.md §7). Resumable; a page that does not load stops the run with its exact error.
//   node scripts/library/asma-saadi-fetch.mjs
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RAW = path.join(ROOT, 'data/raw/shamela-10090')
const UA = 'i-muslim-ingest/0.1 (research; max 1 request per second)'
let last = 0
async function get(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return
  const wait = last + 1100 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  last = Date.now()
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  fs.writeFileSync(file, await res.text())
}
const quoted = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-quoted.json'), 'utf8')).entries
const pages = new Set()
for (const e of Object.values(quoted))
  for (const part of ['meaning', 'easy', 'deep'])
    for (const it of e[part]) for (const q of it.quotes ?? []) { const m = q.url.match(/^https:\/\/shamela\.ws\/book\/10090\/(\d+)/); if (m) pages.add(Number(m[1])) }
fs.mkdirSync(RAW, { recursive: true })
for (const p of [...pages].sort((a, b) => a - b)) await get(`https://shamela.ws/book/10090/${p}`, path.join(RAW, `p${p}.html`))
fs.writeFileSync(path.join(RAW, 'FETCHED_AT.txt'), `${new Date().toISOString()} ${pages.size} pages\n`)
console.log(`shamela 10090: ${pages.size} pages in ${RAW}`)
