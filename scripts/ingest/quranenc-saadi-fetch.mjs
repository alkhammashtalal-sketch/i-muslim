// al-Saʿdi's tafsir translated, from QuranEnc's own pages (decision 10, relay/w1/0072-review-queue/decisions-1.3.md;
// source ط under its seven conditions): Urdu, Russian, Swahili, Turkish, Indonesian and (12 Nov 2026) Chinese. QuranEnc's official API
// (/api/v1/translation/sura/<key>/<n>) answered 404 for these five keys on 11 and 12 November 2026, so each sura's
// page on quranenc.com is read and kept as it came; when the API answers for a key, its JSON is kept instead.
//
//   node scripts/ingest/quranenc-saadi-fetch.mjs [key …]
//
// • the five keys are confirmed first from QuranEnc's home page (https://quranenc.com/en/home: each card's «Browse
//   Tafsir» link, its title, version and date), which is kept as home.html; a key absent from it stops the run;
// • one request a second at most, one at a time, with a plain User-Agent naming the app;
// • resumable: a sura already cached (non-empty, with its closing </html>) is not asked again;
// • cache: data/raw/staging-1.3/quranenc-saadi/<key>/<n>.html (or <n>.json from the API), with MANIFEST.json (the
//   card's title, version and date as shown, the source of each file, its SHA-256, and when it was read).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
export const CACHE = path.join(ROOT, 'data/raw/staging-1.3/quranenc-saadi')
export const KEYS = { ur: 'urdu_saadi', ru: 'russian_saadi', sw: 'swahili_saadi', tr: 'turkish_saadi', id: 'indonesian_saadi', zh: 'chinese_saadi' }
const UA = 'Muslim-app/1.0 (al-Saadi tafsir pages, one request a second)'
const HOME = 'https://quranenc.com/en/home'
export const PAGE = (key, n) => `https://quranenc.com/en/browse/${key}/${n}`
const API = (key, n) => `https://quranenc.com/api/v1/translation/sura/${key}/${n}`

let last = 0
async function get(url) {
  const wait = last + 1100 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  last = Date.now()
  const res = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60_000) })
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()) }
}

const decode = (s) =>
  s
    .replace(/&#0*39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .trim()

/** The home page's card for a key: { title, desc, version, date } as shown, or null. */
export function cardOf(home, key) {
  const i = home.indexOf(`href="https://quranenc.com/en/browse/${key}"`)
  if (i < 0) return null
  const seg = home.slice(Math.max(0, home.lastIndexOf('tab_card_header', i)), i)
  const d = /(\d\d\/\d\d\/\d{4}) - V([\d.]+)/.exec(seg)
  const t = /<h2[^>]*>\s*([\s\S]*?)\s*<\/h2>/.exec(seg)
  const s = /<small>([\s\S]*?)<\/small>/.exec(seg)
  if (!d || !t) return null
  return { title: decode(t[1]), desc: s ? decode(s[1]) : null, version: d[2], date: d[1] }
}

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')

async function main() {
  const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.values(KEYS)
  fs.mkdirSync(CACHE, { recursive: true })
  const h = await get(HOME)
  if (h.status !== 200) throw new Error(`home: HTTP ${h.status}`)
  fs.writeFileSync(path.join(CACHE, 'home.html'), h.body)
  const home = h.body.toString('utf8')
  for (const key of want) {
    const card = cardOf(home, key)
    if (!card) throw new Error(`${key}: no card on ${HOME}; stopping`)
    const dir = path.join(CACHE, key)
    fs.mkdirSync(dir, { recursive: true })
    const mpath = path.join(dir, 'MANIFEST.json')
    const manifest = fs.existsSync(mpath) ? JSON.parse(fs.readFileSync(mpath, 'utf8')) : { key, files: {} }
    if (manifest.card && manifest.card.version !== card.version)
      throw new Error(`${key}: cached v${manifest.card.version}, the site now shows v${card.version}; move the old folder aside first`)
    Object.assign(manifest, { key, card, home: HOME, page: PAGE(key, '{n}'), user_agent: UA })
    // the API first: if it now answers for this key, keep its JSON instead of the pages
    const probe = await get(API(key, 1))
    manifest.api_checked = { url: API(key, 1), status: probe.status, at: new Date().toISOString() }
    const viaApi = probe.status === 200
    console.log(`${key}: v${card.version} (${card.date}) «${card.title}»; API ${probe.status} → ${viaApi ? 'API' : 'pages'}`)
    for (let n = 1; n <= 114; n++) {
      const f = `${n}.${viaApi ? 'json' : 'html'}`
      const p = path.join(dir, f)
      const url = viaApi ? API(key, n) : PAGE(key, n)
      if (fs.existsSync(p) && fs.statSync(p).size > 0 && (viaApi || fs.readFileSync(p, 'utf8').includes('</html>'))) {
        if (!manifest.files[f]) {
          const b = fs.readFileSync(p)
          manifest.files[f] = { url, sha256: sha(b), bytes: b.length, at: fs.statSync(p).mtime.toISOString() }
        }
        continue
      }
      const r = n === 1 && viaApi ? probe : await get(url)
      if (r.status !== 200) {
        fs.writeFileSync(mpath, JSON.stringify(manifest, null, 1))
        throw new Error(`${key} ${n}: HTTP ${r.status} from ${url}; stopping (rerun resumes here)`)
      }
      fs.writeFileSync(p, r.body)
      manifest.files[f] = { url, sha256: sha(r.body), bytes: r.body.length, at: new Date().toISOString() }
      if (n % 10 === 0) {
        fs.writeFileSync(mpath, JSON.stringify(manifest, null, 1))
        console.log(`  ${key} ${n}/114`)
      }
    }
    fs.writeFileSync(mpath, JSON.stringify(manifest, null, 1))
    console.log(`${key}: 114 suras cached`)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
