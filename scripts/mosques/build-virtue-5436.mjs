// «فضل الذهاب إلى المسجد» on the mosques screen (relay/w1/topics/mosques-premium.md, addendum 14 Dec 18:40 item 7): HadeethEnc
// 5436 (Abu Hurairah, agreed upon), source ب of CLAUDE.md §2, through HadeethEnc's own API on its terms. Nothing is typed:
//   - the Arabic: the API's `hadeeth` field (language ar) as it comes, and the Prophet's words cut from it BY BYTES between
//     its one «…» pair: their UTF-8 offsets, their code-point offsets and the 16-hex sha the lessons' slices carry
//     (scripts/lessons/prayer-texts.mjs), and the whole SHA-256; the grade and the attribution copied from the fields
//     `grade` and `attribution` letter for letter;
//   - each interface language HadeethEnc lists for 5436 (the API's `translations`): that language's own `hadeeth` as the API
//     gives it, whole (never cut, never a machine translation, CLAUDE.md §4), with its sha. A language HadeethEnc lacks has
//     none here, and the screen keeps the Arabic alone, as a hadith without that translation does (worker/src/hadith.ts).
// Every text fetched live is compared with our data (data/processed/hadith.jsonl) when it is there, and the version is that
// row's. Any difference, or an answer that is not 200, stops the script with what it saw: nothing is written.
//   node scripts/mosques/build-virtue-5436.mjs [data/processed/hadith.jsonl] [data/mosque-virtue.json]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const ROOT = path.resolve(import.meta.dirname, '../..')
const [srcArg, outArg] = process.argv.slice(2)
const src = path.resolve(srcArg ?? path.join(ROOT, 'data/processed/hadith.jsonl'))
const out = path.resolve(outArg ?? path.join(ROOT, 'data/mosque-virtue.json'))
const ID = '5436'
const API = 'https://hadeethenc.com/api/v1/hadeeths/one/'
const apiUrl = (lang) => `${API}?language=${lang}&id=${ID}`
/** The app's interface languages (shared/langs.ts), Arabic first. */
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'ru', 'zh', 'sw', 'ha', 'de', 'ps', 'uz', 'bs', 'so', 'am', 'yo', 'tl', 'ta', 'ml', 'ku', 'th', 'vi', 'ja', 'pt', 'it', 'az']

const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex')
const sha16 = (t) => sha256(Buffer.from(t, 'utf8')).slice(0, 16)
const stop = (msg) => {
  console.error(`build-virtue-5436: STOP: ${msg}`)
  process.exit(1)
}

const rows = {}
if (fs.existsSync(src))
  for await (const line of readline.createInterface({ input: fs.createReadStream(src) })) {
    if (!line.includes(`"${ID}"`)) continue
    const r = JSON.parse(line)
    if (r.id === ID) rows[r.lang] = r
  }

async function one(lang) {
  const res = await fetch(apiUrl(lang), { headers: { accept: 'application/json' } })
  if (res.status !== 200) stop(`${apiUrl(lang)} answered ${res.status}`)
  const j = await res.json()
  if (j.id !== ID || typeof j.hadeeth !== 'string') stop(`${apiUrl(lang)}: no hadeeth for ${ID}`)
  return j
}

const ar = await one('ar')
const bytes = Buffer.from(ar.hadeeth, 'utf8')
const open = Buffer.from('«', 'utf8')
const close = Buffer.from('»', 'utf8')
const o = bytes.indexOf(open)
const c = bytes.indexOf(close)
if (o < 0 || c < 0 || bytes.indexOf(open, o + 1) >= 0 || bytes.indexOf(close, c + 1) >= 0 || c < o) stop(`${ID}: not exactly one «…» pair in the API's hadeeth`)
const start = o + open.length
const quoteBytes = bytes.subarray(start, c)
const quote = quoteBytes.toString('utf8')
if (rows.ar && rows.ar.hadeeth !== ar.hadeeth) stop(`${ID}: the API's Arabic hadeeth differs from data/processed`)
if (rows.ar && (rows.ar.grade !== ar.grade || rows.ar.attribution !== ar.attribution)) stop(`${ID}: grade or attribution differ from data/processed`)
const cps = [...ar.hadeeth]
const cpStart = [...bytes.subarray(0, start).toString('utf8')].length
const cpEnd = cpStart + [...quote].length
if (cps.slice(cpStart, cpEnd).join('') !== quote) stop('code-point offsets do not give the byte cut')

const translations = {}
const listed = new Set(Array.isArray(ar.translations) ? ar.translations : [])
for (const lang of LANGS.slice(1)) {
  if (!listed.has(lang)) continue
  const j = await one(lang)
  if (rows[lang] && rows[lang].hadeeth !== j.hadeeth) stop(`${ID} ${lang}: the API's hadeeth differs from data/processed`)
  translations[lang] = { version: rows[lang]?.version ?? null, hadeeth: j.hadeeth, sha: sha16(j.hadeeth) }
}

const keep = {
  _about:
    'The mosques screen\'s «فضل الذهاب إلى المسجد» (relay/w1/topics/mosques-premium.md, addendum 18:40 item 7): HadeethEnc 5436 from its API (source ب). `quote` is the Arabic hadeeth\'s own bytes between its «…» (bytes [start, end) of the field\'s UTF-8, cp the same in code points, sha16 as the lessons\' slices, sha256 of the bytes); grade and attribution as the API\'s fields; each translation the language\'s own hadeeth, whole. Written by scripts/mosques/build-virtue-5436.mjs, not by hand.',
  id: ID,
  version: rows.ar?.version ?? null,
  url: apiUrl('ar'),
  page: `https://hadeethenc.com/ar/browse/hadith/${ID}`,
  hadeeth: ar.hadeeth,
  hadeethSha256: sha256(bytes),
  quote: { field: 'hadeeth', start, end: c, cpStart, cpEnd, text: quote, sha: sha16(quote), sha256: sha256(quoteBytes) },
  grade: ar.grade,
  attribution: ar.attribution,
  translations,
}
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, JSON.stringify(keep, null, 1) + '\n')
console.log(`${out}: ${ID} bytes [${start}, ${c}) of ${bytes.length}, sha256 ${keep.quote.sha256}; ${ar.grade} · ${ar.attribution}; ${Object.keys(translations).length} translations: ${Object.keys(translations).join(' ')}`)
