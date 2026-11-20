// [ج] «الصحيح المسند من الأحاديث القدسية» لمصطفى العدوي (دار الصحابة للتراث) from shamela.ws, book 9230, found on the
// author's page shamela.ws/author/1026 (add-on 0072-add218 §2, Talal 20 November 16:30: «خذها من المكتبة»; decision 231).
// Reads the book card and every page in order, at most one request a second, following the page's own «next» button
// until the last page. Saves the raw HTML to data/raw/shamela-qudsi/ (book.html + p<pageId>.html; outside git, CLAUDE.md
// §7). Resumable: a page already saved is not read again. A page that does not load, or has no text block, stops the
// run with its exact error (CLAUDE.md §2: no other source is used).
//
//   node scripts/ingest/qudsi-fetch.mjs
import fs from 'node:fs'
import path from 'node:path'

export const QUDSI_BOOK = 9230
export const QUDSI_AUTHOR = 1026
const ROOT = path.resolve(import.meta.dirname, '../..')
const RAW = path.join(ROOT, 'data/raw/shamela-qudsi')
const UA = 'i-muslim-ingest/0.1 (research; max 1 request per second)'
let last = 0

async function get(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return fs.readFileSync(file, 'utf8')
  const wait = last + 1100 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  last = Date.now()
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  const html = await res.text()
  fs.writeFileSync(file, html)
  return html
}

if (import.meta.url === `file://${process.argv[1]}`) {
  fs.mkdirSync(RAW, { recursive: true })
  const author = await get(`https://shamela.ws/author/${QUDSI_AUTHOR}`, path.join(RAW, 'author.html'))
  if (!author.includes(`book/${QUDSI_BOOK}`)) throw new Error(`book ${QUDSI_BOOK} is not on author page ${QUDSI_AUTHOR}`)
  await get(`https://shamela.ws/book/${QUDSI_BOOK}`, path.join(RAW, 'book.html'))
  let id = 1
  let n = 0
  while (id) {
    const html = await get(`https://shamela.ws/book/${QUDSI_BOOK}/${id}`, path.join(RAW, `p${id}.html`))
    if (!html.includes('class="nass')) throw new Error(`no text block on page ${id}`)
    n++
    id = Number(html.match(/id="bu_load_next" data-next-id="(\d+)"/)?.[1]) || 0
  }
  fs.writeFileSync(path.join(RAW, 'FETCHED_AT.txt'), new Date().toISOString() + '\n')
  console.log(`book ${QUDSI_BOOK}: ${n} pages`)
}
