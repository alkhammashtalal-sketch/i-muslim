// QUL's word roots (add-on 0072-add144 §2, Talal 5 November): the comparison source for search by root. QUL's «Download
// sqlite» for «Word root» (https://qul.tarteel.ai/resources/morphology/quran-word-roots) asks for an account; its public
// «Preview» tab shows, for one ayah, each word as QUL writes it (text_qpc_hafs) with its root under it. This reads that
// preview, one ayah at a time, politely: one request at a time, at least 1 s apart (plus the request itself), and it stops at the first error,
// the first 429 and the first page that is not the ayah asked for. Nothing is changed: each word's text and root are
// kept as the page shows them, in the page's order (word 1, 2, 3…; the ayah-end number is the last card, kept apart).
//
//   node scripts/ingest/qul-roots-fetch.mjs            # all 114 suras; skips suras already here (resumable)
//   node scripts/ingest/qul-roots-fetch.mjs --manifest # rewrite manifest.jsonl only
//
// Output (outside git, CLAUDE.md §7): data/sources/qul-roots/<sura>.json { sura, ayat: [{ aya, url, fetched, sha256,
// bytes, words: [[text, root|null], …], end }] } and manifest.jsonl, one line per sura file (sha256, bytes, first URL,
// date). Each ayah keeps the sha256 of the page it came from. QUL's licence tab for this resource reads «We don’t have
// copyright information for this resource.» (read 5 November 2026).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** data/sources/qul-roots of the main checkout (a git worktree shares it). */
function rawDir(name) {
  try {
    const common = execFileSync('git', ['-C', ROOT, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()
    return path.join(path.dirname(common), 'data/sources', name)
  } catch {
    return path.join(ROOT, 'data/sources', name)
  }
}
const RAW = rawDir('qul-roots')
const QUL_VERSES = rawDir('qul') // the ayah counts, from QUL's own verses (scripts/ingest/qul-fetch.mjs)
const PREVIEW = 'https://qul.tarteel.ai/resources/morphology/76'
const GAP_MS = 1000

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** One page, by curl (the site's firewall refuses node's own client). Throws on any status but 200. */
function get(url) {
  const out = execFileSync('curl', ['-sS', '-m', '60', '-A', 'i-muslim-ingest/1.0', '-w', '\n%{http_code}', url], { maxBuffer: 16 << 20 })
  const s = out.toString('utf8')
  const i = s.lastIndexOf('\n')
  const code = Number(s.slice(i + 1))
  if (code !== 200) throw new Error(`HTTP ${code} for ${url}`)
  return Buffer.from(s.slice(0, i), 'utf8')
}

const decode = (s) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim()

/** The preview's word cards in order: [text, root|null]. The last card is the ayah's number. Exported for the tests. */
export function parsePreview(html) {
  const cards = html.split(/<div class="[^"]*qpc-hafs[^"]*">/).slice(1)
  return cards.map((c) => {
    const body = c.split(/<\/div>\s*<\/div>/)[0]
    const text = decode(body.match(/<div class="text-lg[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '')
    const root = body.match(/<a [^>]*href="\/morphology\/roots\/[^"]*"[^>]*>([\s\S]*?)<\/a>/)?.[1]
    return [text, root ? decode(root) : null]
  })
}
/** The ayah the page says it shows («… — Ayah N» with the ayah's key in the selector), or null. */
export function pageAyah(html) {
  const m = html.match(/<option[^>]*selected[^>]*value="(\d+):(\d+)"|value="(\d+):(\d+)"[^>]*selected/)
  if (m) return `${m[1] ?? m[3]}:${m[2] ?? m[4]}`
  return null
}

function ayahCount(sura) {
  const d = JSON.parse(fs.readFileSync(path.join(QUL_VERSES, 'verses', `${sura}.json`), 'utf8'))
  return d.verses.length
}

async function main() {
  fs.mkdirSync(RAW, { recursive: true })
  for (let s = 1; s <= 114; s++) {
    const file = path.join(RAW, `${s}.json`)
    if (fs.existsSync(file)) continue
    const n = ayahCount(s)
    const ayat = []
    for (let a = 1; a <= n; a++) {
      const url = `${PREVIEW}?ayah=${s}%3A${a}`
      const buf = get(url)
      const html = buf.toString('utf8')
      const cards = parsePreview(html)
      const end = cards.at(-1)?.[0] ?? ''
      // The ayah-end card carries the ayah's number in Arabic-Indic digits: the page must be the ayah asked for.
      const shown = Number(end.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))))
      if (shown !== a || cards.length < 2) throw new Error(`${s}:${a}: the page shows ayah ${end || '(none)'}; stopping`)
      ayat.push({ aya: a, url, fetched: new Date().toISOString(), sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length, words: cards.slice(0, -1), end })
      process.stdout.write(`\r${s}:${a}/${n}   `)
      await sleep(GAP_MS)
    }
    fs.writeFileSync(file, JSON.stringify({ sura: s, source: PREVIEW, ayat }))
  }
  process.stdout.write('\n')
  writeManifest()
}

export function writeManifest() {
  const lines = []
  for (let s = 1; s <= 114; s++) {
    const p = path.join(RAW, `${s}.json`)
    if (!fs.existsSync(p)) continue
    const buf = fs.readFileSync(p)
    const j = JSON.parse(buf.toString('utf8'))
    lines.push(JSON.stringify({ file: `${s}.json`, sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length, url: `${PREVIEW}?ayah=${s}:1…${j.ayat.length}`, fetched: j.ayat[0]?.fetched, fetchedLast: j.ayat.at(-1)?.fetched, ayat: j.ayat.length, licence: 'QUL licence tab: «We don’t have copyright information for this resource.» (5 Nov 2026)' }))
  }
  fs.writeFileSync(path.join(RAW, 'manifest.jsonl'), lines.join('\n') + '\n')
  console.log(`manifest: ${lines.length} suras`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--manifest')) writeManifest()
  else
    await main().catch((e) => {
      console.error(`\n${e.message}`)
      writeManifest()
      process.exit(1)
    })
}
