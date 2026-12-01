// «حديث اليوم» inside the app (add-on 0072-add236 §2, 1.3.1; the coordinator's option 1): the day's hadith is read from
// files, the server's /api/today and /api/today/days only as a fallback. Written from data/processed by the Worker's own
// rules (worker/src/hadith.ts: the day list of worker/src/config/hadith-day.json, the languages' lists of
// hadith-day-langs.json), each HadeethEnc row whole as toHadith shapes it, with its version (HadeethEnc's terms: no
// modification, the source named, the version and transcript information kept).
//   web/public/hadith-day/ar.json     the day hadiths' Arabic rows by seq (with their explanations): in the app, always read
//   web/public/hadith-day/<lang>.json that language's list of seqs and its HadeethEnc rows by seq: in the web build (the
//                                     server's static files); in the native app NOT in its copy: it comes with the language's
//                                     content-pack download (web/src/native/offline.ts) and is kept on the device.
// Generated at build, never committed (CLAUDE.md §7; web/public/hadith-day is in .gitignore).
//   node scripts/ingest/hadith-day-bundle.mjs [--if-data]   (DATA_DIR=… HADITH_JSONL=… for other inputs)
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DATA = process.env.DATA_DIR ?? path.join(ROOT, 'data')
const HADITHS = process.env.HADITH_JSONL ?? path.join(DATA, 'processed/hadith.jsonl')
const HADITHS2 = process.env.HADITH_JSONL_2 ?? path.join(DATA, 'processed/hadith-add216.jsonl') // the six later languages (add-on 0072-add216 §1)
const HADITHS3 = process.env.HADITH_JSONL_3 ?? path.join(DATA, 'processed/hadith-add269.jsonl') // the eleven served languages of add-on 0072-add269
const DAYSQL = path.join(DATA, 'processed/hadith-day.sql')
const OUT = path.join(ROOT, 'web/public/hadith-day')
if (process.argv.includes('--if-data') && !(fs.existsSync(HADITHS) && fs.existsSync(DAYSQL))) {
  console.log('hadith-day-bundle: data/processed is not here, nothing written (the card reads the server route)')
  process.exit(0)
}
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config/hadith-day.json'), 'utf8'))
const exclude = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config/hadith-day-exclude.json'), 'utf8'))
const dl = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config/hadith-day-langs.json'), 'utf8'))
const N = cfg.tier1_ar
if (dl.n !== N) throw new Error(`hadith-day-langs.json is for ${dl.n} hadiths, hadith-day.json for ${N}`)

// seq → id, as data/processed/hadith-day.sql numbers them (what D1 holds)
const seqOf = new Map()
for (const m of fs.readFileSync(DAYSQL, 'utf8').matchAll(/WHEN '(\d+)' THEN (\d+)/g)) seqOf.set(m[1], Number(m[2]))
if (seqOf.size !== N) throw new Error(`hadith-day.sql numbers ${seqOf.size} hadiths, hadith-day.json says ${N}`)
const idOf = new Map([...seqOf].map(([id, s]) => [s, id]))
const bits = (b64) => {
  const out = []
  if (!b64) return out
  const bin = Buffer.from(b64.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
  for (let k = 0; k < bin.length; k++) for (let j = 0; j < 8; j++) if (bin[k] & (1 << j)) out.push(k * 8 + j)
  return out
}
const skip = new Set([...(cfg.long_seq ?? []), ...(cfg.exclude_seq ?? [])])
const langs = Object.keys(dl.langs)

const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v.startsWith('[') ? JSON.parse(v) : [])
// The card's fields of the Worker's toHadith row, unedited. `hints`, `words`, `reference` and `categories` (a hadith page's
// own, read from /api/hadith/:id when it is opened) are left out of the day files to keep them small (they are 60 % of a row).
const toHadith = (r) => ({
  id: r.id, lang: r.lang, title: r.title ?? null, text: r.hadeeth, intro: r.hadeeth_intro ?? null, attribution: r.attribution ?? null,
  grade: r.grade ?? null, explanation: r.explanation ?? null, class: r.class, tier: r.tier, version: r.version ?? null,
  mawquf: r.mawquf === true || r.mawquf === 1, url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})
const rows = new Map()
for (const file of [HADITHS, HADITHS2, HADITHS3]) {
  if (!fs.existsSync(file)) continue
  const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })
  for await (const line of rl) {
    const m = line.match(/^\{"lang":"([a-z]+)".*?"id":"(\d+)"/)
    if (!m || !seqOf.has(m[2]) || (m[1] !== 'ar' && !langs.includes(m[1]))) continue
    const r = JSON.parse(line)
    if (!rows.has(`${r.id}:${r.lang}`)) rows.set(`${r.id}:${r.lang}`, toHadith(r))
  }
}

fs.rmSync(OUT, { recursive: true, force: true })
fs.mkdirSync(OUT, { recursive: true })
const write = (name, o) => {
  const f = path.join(OUT, name)
  fs.writeFileSync(f, JSON.stringify(o))
  return fs.statSync(f).size
}
const items = {}
const dropped = []
for (const [seq, id] of idOf) {
  const r = rows.get(`${id}:ar`)
  // the card's own eligibility (worker/src/hadith.ts dayEligible): tier 1, grade exactly «صحيح», not mawquf, not excluded
  if (r && r.tier === '1' && (r.grade ?? '').trim() === 'صحيح' && !r.mawquf && !exclude.ids.some((x) => String(x.id) === id)) items[seq] = r
  else dropped.push(seq)
}
const source = { name: 'HadeethEnc', url: 'https://hadeethenc.com', note: 'rows as HadeethEnc publishes them, unmodified; each row keeps its version, attribution and grade' }
// the languages that have a day file: any other has no day list (the Worker gives it no hadith), so the app answers without a file or a request
const hasFile = langs.filter((l) => bits(dl.langs[l]).some((s) => s < N && !skip.has(s)))
const sizes = { ar: write('ar.json', { v: 1, n: N, long: cfg.long_seq ?? [], exclude: cfg.exclude_seq ?? [], langs: hasFile, source, items }) }
let mism = 0
for (const lang of langs) {
  const seqs = bits(dl.langs[lang]).filter((s) => s < N && !skip.has(s))
  const human = new Set(bits(dl.human[lang]))
  const tr = {}
  for (const s of seqs) {
    const r = rows.get(`${idOf.get(s)}:${lang}`)
    if (r?.text?.trim()) tr[s] = r
    if (!!tr[s] !== human.has(s)) mism++
  }
  if (!seqs.length) continue
  sizes[lang] = write(`${lang}.json`, { v: 1, lang, seqs, tr })
}
const mb = (b) => (b / 1e6).toFixed(2)
const lang = Object.entries(sizes).filter(([k]) => k !== 'ar')
console.log(`${Object.keys(items).length}/${N} Arabic rows (dropped ${dropped.length}: ${dropped.slice(0, 8)}), ${lang.length} language files; rows vs config's human lists mismatching: ${mism}`)
console.log(`ar.json ${mb(sizes.ar)} MB; languages ${mb(lang.reduce((a, [, v]) => a + v, 0))} MB (${lang.map(([k, v]) => `${k} ${mb(v)}`).join(', ')})`)
