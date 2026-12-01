// Add-on 0072-add269: the book files of IslamHouse's dhikr, supplication, Names and rain categories in each served
// language (data/raw/staging-1.3/islamhouse-dhikr/catalog.json, scripts/ingest/islamhouse-dhikr-catalog.mjs), so the
// search can read each one for our adhkar (scripts/ingest/islamhouse-dhikr-scan.py). Books only (not articles); per book
// its Word file when it has one, else its smallest PDF; a file over 30 MB is a scan of the printed book and is not
// fetched (listed as such). One request a second, the User-Agent naming the app, no e-mail (IslamHouse's written reuse
// policy in .claude/skills/sources-terms). Resumable: a file already there with its size is kept.
//   node scripts/ingest/islamhouse-dhikr-books-fetch.mjs [--langs nl,sq]
// Writes data/raw/staging-1.3/islamhouse-dhikr/<lang>/<id>/<file> and MANIFEST.json beside catalog.json (outside git).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DIR = path.join(ROOT, 'data/raw/staging-1.3/islamhouse-dhikr')
const UA = 'Muslim-app/1.3 (i-muslim source fetch; +https://github.com/alkhammashtalal-sketch/i-muslim)'
const MAX_MB = 30
const arg = (k) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : undefined)
const cat = JSON.parse(fs.readFileSync(path.join(DIR, 'catalog.json'), 'utf8'))
const LANGS = arg('langs')?.split(',') ?? Object.keys(cat.langs)
const MF = path.join(DIR, 'MANIFEST.json')
const manifest = fs.existsSync(MF) ? JSON.parse(fs.readFileSync(MF, 'utf8')) : { about: 'add-on 0072-add269: IslamHouse book files of the dhikr categories (outside git)', files: {} }
const save = () => fs.writeFileSync(MF, JSON.stringify(manifest, null, 1) + '\n')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let last = 0
async function get(url) {
  const wait = last + 1000 - Date.now()
  if (wait > 0) await sleep(wait)
  last = Date.now()
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(180_000) })
  if (r.status === 429) throw new Error(`429 at ${url}: stopped`)
  if (!r.ok) return { status: r.status }
  return { buf: Buffer.from(await r.arrayBuffer()) }
}
const MB = (s) => {
  const m = /([\d.]+)\s*(MB|KB)/.exec(s ?? '')
  return m ? Number(m[1]) / (m[2] === 'KB' ? 1024 : 1) : 0
}
let n = 0
for (const lang of LANGS) {
  for (const it of cat.langs[lang]?.items ?? []) {
    if (it.type !== 'books') continue
    const key = `${lang}/${it.id}`
    if (manifest.files[key]?.sha256 || manifest.files[key]?.skipped) continue
    const word = it.files.filter((f) => /^DOCX?$/.test(f.ext) && MB(f.size) <= MAX_MB)
    const pdf = it.files.filter((f) => f.ext === 'PDF').sort((a, b) => MB(a.size) - MB(b.size))
    const pick = word[0] ?? (pdf[0] && MB(pdf[0].size) <= MAX_MB ? pdf[0] : null)
    if (!pick) {
      manifest.files[key] = { skipped: pdf[0] ? `only a PDF of ${pdf[0].size} (a scan)` : 'no DOC, DOCX or PDF', url: it.url }
      continue
    }
    const name = decodeURIComponent(pick.url.split('/').pop())
    const out = path.join(DIR, lang, String(it.id), name)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    let buf = fs.existsSync(out) ? fs.readFileSync(out) : null
    if (!buf) {
      const r = await get(pick.url)
      if (!r.buf) {
        manifest.files[key] = { error: `HTTP ${r.status}`, url: pick.url }
        save()
        continue
      }
      buf = r.buf
      fs.writeFileSync(out, buf)
    }
    manifest.files[key] = { item: it.id, page: it.url, title: it.title, file: path.relative(DIR, out), url: pick.url, ext: pick.ext, size: pick.size, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), fetched: new Date().toISOString().slice(0, 10) }
    if (++n % 20 === 0) {
      save()
      console.log(`${n} files (${lang})`)
    }
  }
  save()
  console.log(`${lang}: done`)
}
save()
console.log(`done, ${n} files fetched now`)
