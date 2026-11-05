// The Indo-Pak mushaf's page layout (add-on 0072-add147 §4; add122 §1, add123 §3): QUL's «KFGQPC Nastaleeq 15 lines
// layout» (resource 8, https://qul.tarteel.ai/resources/mushaf-layout/8, mushaf 14 «QPC Hafs Nastaleeq 15 lines», 610
// pages), its public page-by-page preview, as the 1439 print's lines were taken (scripts/qf/lines-1439.mjs). Its 610
// pages are the 610 pages of the Complex's own file (docs/sources-quran-reader.md, «أ. المصحف الهندي/الباكستاني»).
// QUL's download buttons ask for a sign-in, so the preview pages are read, one request at a time.
//
//   node scripts/ingest/indopak-qul-pages.mjs [--from=1] [--to=610]
//
// Writes data/sources/qul-layouts/nastaleeq15-pages/p<n>.html (outside git) and one line per page, with its URL,
// SHA-256, size and time, to data/sources/qul-layouts/manifest.jsonl. A page already there is not fetched again.
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const LAYOUT_RESOURCE = 8
export const LAYOUT_MUSHAF = 14
export const PAGES = 610
export const PAGE_URL = (n) => `https://qul.tarteel.ai/resources/mushaf-layout/${LAYOUT_RESOURCE}?page=${n}`

/** A data folder here, or in the main checkout when this runs in a git worktree. */
export function dataDir(rel) {
  const here = path.join(ROOT, rel)
  if (fs.existsSync(here)) return here
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim()
  const main = path.join(path.dirname(common), rel)
  return fs.existsSync(main) ? main : null
}

async function main() {
  const QUL = dataDir('data/sources/qul-layouts')
  if (!QUL) throw new Error('data/sources/qul-layouts/ not found')
  const dir = path.join(QUL, 'nastaleeq15-pages')
  fs.mkdirSync(dir, { recursive: true })
  const arg = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d)
  const from = arg('from', 1)
  const to = arg('to', PAGES)
  for (let n = from; n <= to; n++) {
    const file = path.join(dir, `p${n}.html`)
    if (fs.existsSync(file)) continue
    let body = null
    for (let attempt = 1; attempt <= 3 && !body; attempt++) {
      const r = await fetch(PAGE_URL(n), { headers: { 'user-agent': 'muslim-app-build/1.0 (QUL Nastaleeq layout, one page at a time)' } }).catch(() => null)
      if (r?.ok) {
        const t = await r.text()
        if (t.includes(`<turbo-frame id="page_${n}_mushaf_${LAYOUT_MUSHAF}"`)) body = t
      }
      if (!body) await new Promise((res) => setTimeout(res, 5000 * attempt))
    }
    // Stop at the first page that does not come: nothing is guessed or taken from elsewhere.
    if (!body) throw new Error(`p${n}: no page from ${PAGE_URL(n)}`)
    fs.writeFileSync(file, body)
    const b = Buffer.from(body)
    fs.appendFileSync(
      path.join(QUL, 'manifest.jsonl'),
      `${JSON.stringify({ file: `nastaleeq15-pages/p${n}.html`, url: PAGE_URL(n), sha256: crypto.createHash('sha256').update(b).digest('hex'), bytes: b.length, fetched: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), http: 200 })}\n`,
    )
    if (n % 50 === 0) console.log(`p${n}`)
    await new Promise((res) => setTimeout(res, 1000))
  }
  console.log('done')
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await main()
