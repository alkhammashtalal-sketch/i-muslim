// The reciters the reader lacks (add-on 0072-add160 §ب3, decision rule 0072-add163): a fresh read of mp3quran.net's
// official API (source و), one request per second, a plain client with no account and no key. Everything it reads is
// kept as it came under data/sources/mp3quran/reciters-1.3/ (out of git) with a MANIFEST.jsonl line per file: the URL,
// the time, the SHA-256 and the size. scripts/ingest/recitation-more.mjs builds from these files alone.
//
//   node scripts/ingest/recitation-more-fetch.mjs            (resumes: a file already kept is not asked for again)
//
// What it asks for:
//   /api/v3/ayat_timing/reads, /api/v3/languages, /api/v3/reciters?language=<each language mp3quran lists>;
//   /api/v3/ayat_timing?surah=<n>&read=<id> for every timed read labelled with the Hafs narration that the app does not
//   offer yet (web/src/config/recitation.json), except al-Husary's: «الحصري محجوز حتى جواب QF» (STATUS.md), so his
//   timings are not even read.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = path.join(ROOT, 'data/sources/mp3quran/reciters-1.3')
const API = 'https://www.mp3quran.net/api/v3'
const MANIFEST = path.join(OUT, 'MANIFEST.jsonl')
fs.mkdirSync(path.join(OUT, 'timing'), { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let last = 0
let asked = 0
/** One GET, at most one a second, kept with its manifest line; a file already kept is read from disk. */
async function get(url, file) {
  const p = path.join(OUT, file)
  if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'))
  for (let attempt = 1; ; attempt++) {
    const wait = last + 1000 - Date.now()
    if (wait > 0) await sleep(wait)
    last = Date.now()
    asked++
    const r = await fetch(url).catch((e) => ({ ok: false, status: String(e.cause?.code ?? e.message) }))
    if (r.ok) {
      const body = await r.text()
      JSON.parse(body) // a page that is not JSON stops the run here, before it is kept
      fs.writeFileSync(p, body)
      const sha256 = crypto.createHash('sha256').update(body).digest('hex')
      fs.appendFileSync(MANIFEST, JSON.stringify({ file, url, fetched: new Date().toISOString(), sha256, bytes: Buffer.byteLength(body), http: r.status }) + '\n')
      return JSON.parse(body)
    }
    if (attempt >= 3) throw new Error(`${url}: ${r.status} (stopped; nothing guessed)`)
    await sleep(3000 * attempt)
  }
}

const fold = (s) => s.replace(/[ً-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا').replace(/\s+/g, '')
const HOLD = ['محمود خليل الحصري'].map(fold)

const reads = await get(`${API}/ayat_timing/reads`, 'ayat_timing-reads.json')
const languages = await get(`${API}/languages`, 'languages.json')
const codes = [...new Set((languages.language ?? languages.languages ?? []).map((l) => l.locale ?? l.code ?? l.id).filter(Boolean))]
for (const c of new Set(['ar', 'eng', ...codes])) await get(`${API}/reciters?language=${c}`, `reciters-${c}.json`)

const have = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/config/recitation.json'), 'utf8')).reciters.map((r) => r.read))
const todo = reads.filter((x) => /حفص/.test(x.rewaya) && !have.has(x.id) && !HOLD.includes(fold(x.name)))
console.log(`timed reads: ${reads.length}; Hafs reads not offered yet, not on hold: ${todo.map((x) => `${x.id} ${x.name}`).join(', ')}`)
for (const x of todo) {
  for (let n = 1; n <= 114; n++) await get(`${API}/ayat_timing?surah=${n}&read=${x.id}`, `timing/t-${x.id}-${n}.json`)
  console.log(`read ${x.id}: 114 asked`)
}
console.log(`done: ${asked} requests this run`)
