// The QCF V2 pages' letter-for-letter match with the King Fahd Complex's Uthmanic text, page by page (add-on
// 0072-add71 §2, add65 §4), with the same check the page view runs (web/src/quran/qcf-match.ts, loaded through Vite's
// module runner). QF's words come through our worker (it holds the keys), never from QF directly:
//   BASE=http://localhost:8787 node scripts/qf/qcf-match-report.mjs [from] [to]      (V=1 for the 1405 print's codes)
// PRINT=v4|v2|v1: with that print's accepted differences (web/src/quran/accepted-diffs.ts, add144 §3), as the reader
// checks the print; without it, none (the plain letter-for-letter match).
// Needs web/public/uthmani/hafs.json (scripts/ingest/qurancomplex-uthmani.mjs). Writes out/qcf-match.json: per page
// { ok, words, matched, mismatches (the first three) } and the totals; keeps nothing of QF's content.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const BASE = process.env.BASE
if (!BASE || !/^https?:\/\//.test(BASE) || /\/\/i-muslim\.alkhammashtalal\.workers\.dev/.test(BASE)) {
  console.error('BASE: a local worker or next with QF_EXTRAS on (never the live link, CLAUDE.md §13)')
  process.exit(2)
}
const [from = 1, to = 604] = process.argv.slice(2).map(Number)
const { module: m } = await runnerImport(path.join(ROOT, 'web/src/quran/qcf-match.ts'), { configFile: false, root: path.join(ROOT, 'web'), logLevel: 'warn' })
const { module: acc } = await runnerImport(path.join(ROOT, 'web/src/quran/accepted-diffs.ts'), { configFile: false, root: path.join(ROOT, 'web'), logLevel: 'warn' })
const PRINT = process.env.PRINT
if (PRINT && !['v4', 'v2', 'v1'].includes(PRINT)) {
  console.error('PRINT: v4, v2 or v1')
  process.exit(2)
}
const hafs = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/uthmani/hafs.json'), 'utf8'))
const complex = (s, a) => hafs.suras[s - 1]?.ayat[a - 1]?.words ?? null
const hizb = (s, a) => !!hafs.suras[s - 1]?.ayat[a - 1]?.hizb
// ?v=1 (V=1): the 1405 print's codes; a server without them answers V2's (its `font`), counted as not this print's.
const V1 = process.env.V === '1'
const pages = {}
let ok = 0
for (let p = from; p <= to; p++) {
  const r = await fetch(`${BASE}/api/qf/page/${p}${V1 ? '?v=1' : ''}`).catch(() => null)
  const j = r?.ok ? await r.json() : null
  if (!j?.words || (V1 && j.font !== 'v1')) {
    pages[p] = { ok: false, error: j?.words ? `font ${j.font}` : (r?.status ?? 'no connection') }
  } else {
    // The reader's own check (pages.ts drawPage): the quarter mark, the tanween, every word and every end number.
    const x = m.checkPrintPage(j.words, complex, hizb, PRINT ? acc.acceptedFor(PRINT, p) : [])
    pages[p] = { ok: x.ok, words: x.words, matched: x.matched, mismatches: x.mismatches.slice(0, 3) }
    if (x.ok) ok++
  }
  await new Promise((res) => setTimeout(res, 500))
}
const n = to - from + 1
const out = { checked: new Date().toISOString(), base: new URL(BASE).host, pages: n, ok, rate: +(ok / n).toFixed(4), byPage: pages }
fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true })
fs.writeFileSync(path.join(ROOT, 'out/qcf-match.json'), JSON.stringify(out, null, 1) + '\n')
console.log(`QCF ${V1 ? 'V1' : 'V2'} pages ${from}–${to}: ${ok}/${n} match the Complex letter for letter (${(100 * ok / n).toFixed(1)}%); out/qcf-match.json`)
