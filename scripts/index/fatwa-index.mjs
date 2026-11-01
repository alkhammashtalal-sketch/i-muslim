// The fatwas' search (reply 0072 item 13, fix «fatwa-ref»): sends the general fatwas' ids, never their texts, to
// POST /api/admin/fatwa-index, which builds each one's keyword row and the vector of its question from its own row in D1
// (worker/src/fatwa-index.ts). Run after scripts/index/fatwas-sql.mjs is loaded. Two targets (scripts/index/fatwa-target.mjs):
//   env v11 (default): the v11 Worker, into imuslim-v11-fatwas
//     WORKER_URL=https://i-muslim-v11.… ADMIN_TOKEN=… DATA_DIR=/path/to/data node scripts/index/fatwa-index.mjs
//   env next (add-on 0072-add72 §5): a local `scripts/wr.sh dev --remote --env next -c ../scripts/night/fatwa-preview.jsonc`
//     preview, into imuslim-next-fatwas (next's public Worker keeps its admin routes closed); scripts/night/fatwa-next.sh
//     starts it and runs this:
//     WORKER_URL=http://127.0.0.1:<port> ADMIN_TOKEN=<the preview's> node scripts/index/fatwa-index.mjs --env next
//   --estimate: the count and the neurons estimate, then exit; no request.
// Batches of 20 ids, two requests a second at most, stopping at the first error (a rate limit included); the D1 rows
// read and written are summed and printed (CLAUDE.md §12). Never next's public Worker nor the live link.
import fs from 'node:fs'
import path from 'node:path'
import { BATCH, checkPreview, checkTarget, estimateNeurons, stripJsonc } from './fatwa-target.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DATA = process.env.DATA_DIR ?? path.join(ROOT, 'data')
const argv = process.argv.slice(2)
const envAt = argv.indexOf('--env')
const ENV = envAt >= 0 ? argv[envAt + 1] : (argv.find((a) => a.startsWith('--env='))?.slice(6) ?? 'v11')
const ESTIMATE = argv.includes('--estimate')

const general = fs
  .readFileSync(path.join(DATA, 'processed/fatwas.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l))
  .filter((r) => r.general)
const est = estimateNeurons(general.map((r) => r.question))
console.log(JSON.stringify({ env: ENV, estimate: est }))
if (ESTIMATE) process.exit(0)

const { WORKER_URL, ADMIN_TOKEN } = process.env
if (!WORKER_URL || !ADMIN_TOKEN) {
  console.error('Set WORKER_URL and ADMIN_TOKEN in the environment (never in a committed file).')
  process.exit(1)
}
let index
try {
  const config = JSON.parse(stripJsonc(fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8')))
  index = checkTarget({ env: ENV, workerUrl: WORKER_URL, config })
  // The preview of env next is started from scripts/night/fatwa-preview.jsonc: checked against env.next too.
  if (ENV === 'next') checkPreview(JSON.parse(stripJsonc(fs.readFileSync(path.join(ROOT, 'scripts/night/fatwa-preview.jsonc'), 'utf8'))), config)
} catch (e) {
  console.error(`fatwa-index: ${e instanceof Error ? e.message : e}`)
  process.exit(2)
}
console.log(`fatwa-index: env ${ENV}, index ${index}, ${general.length} general fatwas`)

const ids = general.map((r) => r.id)
const total = { indexed: 0, skipped: 0, rows_read: 0, rows_written: 0, requests: 0 }
let last = 0
let failed = false
try {
  for (let i = 0; i < ids.length; i += BATCH) {
    const wait = last + 500 - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    last = Date.now()
    const res = await fetch(`${WORKER_URL.replace(/\/$/, '')}/api/admin/fatwa-index`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${ADMIN_TOKEN}` },
      body: JSON.stringify({ ids: ids.slice(i, i + BATCH) }),
    })
    const body = await res.text()
    if (!res.ok) throw new Error(`fatwa-index ${res.status}${res.status === 429 || /rate.?limit|capacity|neuron/i.test(body) ? ' (rate limit: stopped)' : ''}: ${body.slice(0, 300)}`)
    const r = JSON.parse(body)
    total.requests++
    total.indexed += r.indexed ?? 0
    total.skipped += (r.skipped ?? []).length
    total.rows_read += r.rows_read ?? 0
    total.rows_written += r.rows_written ?? 0
  }
} catch (e) {
  failed = true
  console.error(e instanceof Error ? e.message : e)
} finally {
  console.log(JSON.stringify({ env: ENV, index, general: ids.length, ...total }, null, 1))
}
if (failed) process.exit(1)
if (total.indexed !== ids.length) {
  console.error(`fatwa-index: every batch ran, but ${ids.length - total.indexed} general fatwas were skipped (not general = 1 in D1?): reload fatwas.sql (step c) and rerun`)
  process.exit(3)
}
