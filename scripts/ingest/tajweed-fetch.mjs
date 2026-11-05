// The tajweed lessons' sources (add-ons 0072-add122 §3, 0072-add127 §3-§4, 0072-add147 §4), fetched as they are:
//  - [ج] shamela.ws book 9632, «تحفة الأطفال والغلمان في تجويد القرآن» with al-Dabbaa's commentary: its card and
//    its eight pages, page by page (no other copy, no other site);
//  - IslamHouse (islamhouse.com), approved for human translations only (add127 §4): the pages of the tajweed books
//    listed per language in relay/w1/0072-review-queue/reader-qf/tajweed-islamhouse.md (the inventory), for their
//    title and the contributors as each page writes them. Nothing else of the site is read.
// One request every 2 seconds. Each file is written to data/raw/tajweed/ (outside git, CLAUDE.md §7) with its URL,
// SHA-256, size, HTTP status and time in manifest.jsonl. A page that does not answer 200 stops the script: it is
// written down, and no other source is tried (CLAUDE.md §2).
//
//   node scripts/ingest/tajweed-fetch.mjs
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { USER_AGENT } from './lib/http.mjs'
import { ISLAMHOUSE_BOOKS, SHAMELA_TUHFA } from './tajweed-sources.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
export const RAW = path.join(ROOT, 'data/raw/tajweed')

let last = 0
async function get(url) {
  const wait = last + 2000 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  last = Date.now()
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, redirect: 'follow' })
  const body = Buffer.from(await res.arrayBuffer())
  return { status: res.status, body, finalUrl: res.url }
}

function save(dir, file, url, r, manifest) {
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, file), r.body)
  const row = {
    file,
    url,
    final_url: r.finalUrl,
    sha256: crypto.createHash('sha256').update(r.body).digest('hex'),
    bytes: r.body.length,
    fetched: new Date().toISOString(),
    http: r.status,
  }
  manifest.push(row)
  fs.writeFileSync(path.join(dir, 'manifest.jsonl'), manifest.map((x) => JSON.stringify(x)).join('\n') + '\n')
  if (r.status !== 200) throw new Error(`STOP: ${url} answered HTTP ${r.status} (saved as ${path.relative(ROOT, path.join(dir, file))})`)
}

// [ج] shamela 9632: the card, then each page by the page's own «next» link
{
  const dir = path.join(RAW, `shamela-${SHAMELA_TUHFA.bookId}`)
  const manifest = []
  const base = `https://shamela.ws/book/${SHAMELA_TUHFA.bookId}`
  save(dir, 'index.html', base, await get(base), manifest)
  let id = 1
  while (id) {
    const url = `${base}/${id}`
    const r = await get(url)
    save(dir, `${id}.html`, url, r, manifest)
    const html = r.body.toString('utf8')
    if (!html.includes('class="nass')) throw new Error(`STOP: no text block on ${url}`)
    id = Number(html.match(/id="bu_load_next" data-next-id="(\d+)"/)?.[1]) || 0
  }
  console.log(`shamela ${SHAMELA_TUHFA.bookId}: card and ${manifest.length - 1} pages`)
}

// IslamHouse: the inventory's books, one page each
{
  const dir = path.join(RAW, 'islamhouse')
  const manifest = []
  for (const b of ISLAMHOUSE_BOOKS) {
    const url = `https://islamhouse.com/${b.lang}/books/${b.id}/`
    save(dir, `${b.lang}-${b.id}.html`, url, await get(url), manifest)
  }
  console.log(`islamhouse: ${manifest.length} book pages`)
}
fs.writeFileSync(path.join(RAW, 'FETCHED_AT.txt'), new Date().toISOString() + '\n')
