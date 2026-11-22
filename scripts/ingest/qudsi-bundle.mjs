// «الحديث القدسي لليوم» inside the app (add-on 0072-add236 §2, 1.3.1): the card no longer asks the server for the day's
// hadith. The 164 hadiths of data/processed/qudsi-1.3.json and HadeethEnc's rows of the ones the review matched
// (data/processed/hadith.jsonl: the Arabic row, and each language's human translation) are written as static files under
// web/public/qudsi/, read by web/src/v2/home/qudsi/bundle.ts with the server route (worker/src/qudsi.ts) as a fallback
// only. Everything is made by the Worker's own rules and nothing is written by a model:
//   - the takhrij in words and the narrator line: worker/src/qudsi-text.ts (the same functions, bundled here by esbuild);
//   - the day: M, the epoch and each language's numbers: worker/src/config/qudsi-day.json (written by
//     scripts/index/qudsi-sql.mjs), copied into the files, so the app's day is the server's day;
//   - a HadeethEnc row is shaped as the Worker's toHadith shapes it (worker/src/hadith.ts), whole and unedited, with its
//     `version`: HadeethEnc's terms for re-publishing (docs/SOURCES.md [ب]): no modification, the source named, the
//     version and the transcript information kept (`source` below, and each row's attribution, grade and version).
// Files: qudsi/ar.json (the 164 items and the Arabic rows; always read) and qudsi/<lang>.json (that language's numbers
// and its translation rows; read with ar.json, only for the reader's content language).
// The files are generated, never committed (CLAUDE.md §7: no source text whole in the repository; web/public/qudsi is in
// .gitignore): `npm run build` and `build:native` run this first with --if-data, which does nothing (and the card then
// falls back to the server route) where data/processed is not there, as the other build steps do.
//   node scripts/ingest/qudsi-bundle.mjs [--if-data]   (DATA_DIR=… HADITH_JSONL=… to point at other inputs)
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import os from 'node:os'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DATA = process.env.DATA_DIR ?? path.join(ROOT, 'data')
const HADITHS = process.env.HADITH_JSONL ?? path.join(DATA, 'processed/hadith.jsonl')
const OUT = path.join(ROOT, 'web/public/qudsi')
if (process.argv.includes('--if-data') && !(fs.existsSync(path.join(DATA, 'processed/qudsi-1.3.json')) && fs.existsSync(HADITHS))) {
  console.log('qudsi-bundle: data/processed is not here, nothing written (the card reads the server route)')
  process.exit(0)
}

// worker/src/qudsi-text.ts as a module: it imports ./qudsi-takhrij without an extension, which Node's own type
// stripping cannot resolve, so both files are copied to a temporary folder with the import spelled out
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qudsi-text-'))
fs.copyFileSync(path.join(ROOT, 'worker/src/qudsi-takhrij.ts'), path.join(tmp, 'qudsi-takhrij.ts'))
fs.writeFileSync(path.join(tmp, 'qudsi-text.ts'), fs.readFileSync(path.join(ROOT, 'worker/src/qudsi-text.ts'), 'utf8').replace("'./qudsi-takhrij'", "'./qudsi-takhrij.ts'"))
const { takhrijSaid, qudsiTakhrij, narratorLine } = await import(path.join(tmp, 'qudsi-text.ts'))
fs.rmSync(tmp, { recursive: true, force: true })

const book = JSON.parse(fs.readFileSync(path.join(DATA, 'processed/qudsi-1.3.json'), 'utf8'))
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config/qudsi-day.json'), 'utf8'))
if (cfg.m !== book.rows.length) throw new Error(`qudsi-day.json says M = ${cfg.m}, the book has ${book.rows.length}`)

const hid = (r) => (r.hadeethenc && typeof r.hadeethenc === 'object' ? String(r.hadeethenc.id ?? '') : '') || null
const idOf = new Map(book.rows.map((r) => [r.n, hid(r)]))
const wanted = new Set([...idOf.values()].filter(Boolean))
const langs = Object.keys(cfg.langs)

const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v.startsWith('[') ? JSON.parse(v) : [])
/** worker/src/hadith.ts toHadith, from a row of hadith.jsonl as scripts/index/load-hadith.mjs stores it. */
const toHadith = (r) => ({
  id: r.id,
  lang: r.lang,
  title: r.title ?? null,
  text: r.hadeeth,
  intro: r.hadeeth_intro ?? null,
  attribution: r.attribution ?? null,
  grade: r.grade ?? null,
  explanation: r.explanation ?? null,
  hints: list(r.hints).filter((h) => typeof h === 'string' && h.trim()),
  words: list(r.words_meanings).filter((w) => w && typeof w.word === 'string'),
  reference: r.reference ?? null,
  categories: list(r.categories).map(String),
  class: r.class,
  tier: r.tier,
  version: r.version ?? null,
  mawquf: r.mawquf === true || r.mawquf === 1,
  url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})

const rows = new Map() // `${id}:${lang}` → Hadith
const rl = readline.createInterface({ input: fs.createReadStream(HADITHS), crlfDelay: Infinity })
for await (const line of rl) {
  const m = line.match(/^\{"lang":"([a-z]+)".*?"id":"(\d+)"/)
  if (!m || !wanted.has(m[2]) || (m[1] !== 'ar' && !langs.includes(m[1]))) continue
  const r = JSON.parse(line)
  rows.set(`${r.id}:${r.lang}`, toHadith(r))
}

// the items as the Worker sends them (worker/src/qudsi.ts qudsiOfDay)
const parseMore = (s) => (Array.isArray(s) ? s : [])
const he = {}
for (const r of book.rows) {
  const id = idOf.get(r.n)
  const ar = id && rows.get(`${id}:ar`)
  if (ar) he[r.n] = ar
}
// no abbreviation codes (add-on 0072-add240 §2): HadeethEnc's attribution of the matched hadith, else the key's words, else ''
const saidMore = ({ takhrij, ...x }) => {
  const said = takhrij ? takhrijSaid(takhrij) : ''
  return said ? { ...x, takhrij: said } : x
}
const items = book.rows.map((r) => ({
  n: r.n,
  text: r.text,
  grade: r.grade,
  takhrij: qudsiTakhrij(r.takhrij, he[r.n]?.attribution),
  narrator: narratorLine(r.text),
  more: parseMore(r.more).filter((x) => x && typeof x.text === 'string').map(saidMore),
}))

const source = {
  name: 'HadeethEnc',
  url: 'https://hadeethenc.com',
  note: 'rows as HadeethEnc publishes them, unmodified; each row keeps its version, attribution and grade',
}
const meta = { m: cfg.m, epoch: cfg.epoch }
fs.rmSync(OUT, { recursive: true, force: true })
fs.mkdirSync(OUT, { recursive: true })
const write = (name, obj) => {
  const f = path.join(OUT, name)
  fs.writeFileSync(f, JSON.stringify(obj))
  return fs.statSync(f).size
}
const sizes = { ar: write('ar.json', { v: 1, ...meta, source, items, he }) }
let withoutRow = 0
for (const lang of langs) {
  const tr = {}
  for (const n of cfg.langs[lang]) {
    const id = idOf.get(n)
    const row = id && rows.get(`${id}:${lang}`)
    if (row?.text?.trim()) tr[n] = row
    else withoutRow++
  }
  // numbers the language understands only where its row exists (the Worker gives no card otherwise)
  const numbers = cfg.langs[lang].filter((n) => tr[n])
  if (!numbers.length) continue
  sizes[lang] = write(`${lang}.json`, { v: 1, lang, numbers, tr })
}
const total = Object.values(sizes).reduce((a, b) => a + b, 0)
const mb = (b) => (b / 1e6).toFixed(2)
console.log(`${items.length} items, ${Object.keys(he).length} Arabic HadeethEnc rows; ${langs.length} languages in config, ${Object.keys(sizes).length - 1} files; config numbers with no row: ${withoutRow}`)
console.log(`ar.json ${mb(sizes.ar)} MB; per language ${Object.entries(sizes).filter(([k]) => k !== 'ar').map(([k, v]) => `${k} ${mb(v)}`).join(', ')}; total ${mb(total)} MB`)
