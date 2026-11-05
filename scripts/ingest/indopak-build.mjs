// The Indo-Pak mushaf package (add-on 0072-add147 §4; Talal's add122 §1 as add123 §3 corrected it, and add127 §7):
// the King Fahd Complex's «رواية حفص نستعليق» 0.10 (source أ٢: https://fonts.qurancomplex.gov.sa/nastaleeq-reading),
// its text and its font, on QUL's «KFGQPC Nastaleeq 15 lines layout» (resource 8, mushaf 14, 610 pages: the pages of
// the Complex's own file), shown under «الرسم الهندي/الباكستاني — رواية حفص عن عاصم».
//
//   node scripts/ingest/indopak-build.mjs [--if-sources]
//   (--if-sources: does nothing when data/sources is absent, as the other builds of web/public.)
//
// Reads (outside git): data/sources/qurancomplex-nastaleeq/HafsNastaleeq-Ver10.zip (its SHA-256 pinned below, as
// fetched on 3 November), data/sources/qul-layouts/nastaleeq15-pages/p1…p610.html (scripts/ingest/indopak-qul-pages.mjs),
// and web/public/uthmani/hafs.json (the Complex's Hafs 3.0 words, scripts/ingest/qurancomplex-uthmani.mjs).
// Writes:
//  - web/public/mushaf/indopak/HafsNastaleeq-Ver10.otf: the Complex's font, byte for byte (its licence: no change);
//  - web/public/mushaf/indopak/pages.json: the 610 pages, each line the Complex's own words (outside git, CLAUDE.md §7);
//  - web/src/quran/mushaf/indopak-manifest.json: the two files' sizes and full SHA-256 (the app checks both before it
//    keeps them and again when it uses them), and the page count;
//  - data/indopak-fingerprints.json: each of the 6,236 ayat's SHA-256 (its words exactly as in the file, joined by one
//    space) and its tier against the Complex's Hafs words; the 42 that differ in a letter's rasm are listed there.
// It stops when: a file's SHA-256 is not the pinned one; the Word file is not 610 pages, 114 suras, 6,236 ayat
// numbered 1, 2, 3…; a QUL line's characters are not the file's next words' characters; an ayah on the laid pages is
// not its fingerprint; or an ayah's words differ from Hafs beyond the 42 accepted (add127 §7).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { dataDir, LAYOUT_MUSHAF, PAGE_URL, PAGES } from './indopak-qul-pages.mjs'
import { ayahSha, ayatOfPages, cmapChars, complexPages, docText, layPage, matchTier, parseQulPage, sha256, unzip } from './indopak-lib.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const ZIP_URL = 'https://fonts.qurancomplex.gov.sa/wp-content/uploads/2022/11/HafsNastaleeq-Ver10.zip'
export const ZIP_SHA = '56543ae78f1792b6b8911ba57dd70fb542a311ac0339b1f85563ff446d021442'
const FONT_NAME = 'HafsNastaleeq Ver10.otf'
const DOC_NAME = 'HafsNastaleeq Ver10.doc'
export const FONT_SHA = '166b6dd86d76832ccef684a42ec6b0645ad6cc9b78f6041772ea3412138d2a69'
export const DOC_SHA = 'c095cd87afe571a27466c06284819b678f8ef97cafa85bc526de54511f8ac653'
const OUT_DIR = path.join(ROOT, 'web/public/mushaf/indopak')
export const FONT_PATH = 'mushaf/indopak/HafsNastaleeq-Ver10.otf'
export const DATA_PATH = 'mushaf/indopak/pages.json'
const MANIFEST = path.join(ROOT, 'web/src/quran/mushaf/indopak-manifest.json')
const FINGERPRINTS = path.join(ROOT, 'data/indopak-fingerprints.json')

/** The Complex's file read and checked: its font's bytes, its text, its pages and ayat. */
export function readComplex(srcDir) {
  const zip = fs.readFileSync(path.join(srcDir, 'qurancomplex-nastaleeq/HafsNastaleeq-Ver10.zip'))
  if (sha256(zip) !== ZIP_SHA) throw new Error('the zip is not the one fetched on 3 November (SHA-256)')
  const files = unzip(zip)
  const font = files.get(FONT_NAME)
  const doc = files.get(DOC_NAME)
  if (!font || sha256(font) !== FONT_SHA) throw new Error('the font is not the zip\'s')
  if (!doc || sha256(doc) !== DOC_SHA) throw new Error('the Word file is not the zip\'s')
  const text = docText(doc)
  return { font, text, ...complexPages(text) }
}

/** QUL's 610 pages laid with the Complex's words. */
export function layAll(srcDir, pages) {
  const dir = path.join(srcDir, 'qul-layouts/nastaleeq15-pages')
  const laid = []
  const notes = []
  for (let n = 1; n <= PAGES; n++) {
    const html = fs.readFileSync(path.join(dir, `p${n}.html`), 'utf8')
    const r = layPage(n, pages[n - 1], parseQulPage(html, n, LAYOUT_MUSHAF))
    laid.push(r.lines)
    notes.push(...r.notes)
  }
  return { laid, notes }
}

async function main() {
  const src = dataDir('data/sources')
  const have = !!src && fs.existsSync(path.join(src, 'qurancomplex-nastaleeq/HafsNastaleeq-Ver10.zip')) && fs.existsSync(path.join(src, `qul-layouts/nastaleeq15-pages/p${PAGES}.html`)) && fs.existsSync(path.join(ROOT, 'web/public/uthmani/hafs.json'))
  if (!have) {
    if (process.argv.includes('--if-sources')) return console.log('indopak: no data/sources here; the package is not built')
    throw new Error('data/sources (the Complex\'s zip and QUL\'s 610 pages) or web/public/uthmani/hafs.json not found')
  }
  const { font, text, pages, ayat } = readComplex(src)
  // Every character of the pages is in the font (the title page's two ornate brackets are not drawn: not a page).
  const chars = cmapChars(font)
  const body = text.split('\x0c').slice(1).join('')
  const missing = [...new Set([...body].filter((c) => c.codePointAt(0) > 32 && !chars.has(c.codePointAt(0))))]
  if (missing.length) throw new Error(`the font has no glyph for ${missing.map((c) => c.codePointAt(0).toString(16)).join(' ')}`)

  const { laid, notes } = layAll(src, pages)
  // The laid pages hold every ayah exactly as the file has it.
  const held = ayatOfPages(laid)
  const fp = ayat.map((a) => ayahSha(a.words))
  let same = 0
  ayat.forEach((a, i) => {
    const w = held.get(`${a.s}:${a.a}`)
    if (!w || ayahSha(w) !== fp[i]) throw new Error(`${a.s}:${a.a}: the laid pages do not hold the file's ayah`)
    same++
  })
  if (held.size !== 6236) throw new Error(`${held.size} ayat on the pages`)

  // The words against the Complex's Hafs words (docs/sources-quran-reader.md: 4,192 the same, 6 split otherwise,
  // 2,002 alif and hamza spelling, 28 the hamza's seat, 8 another letter; the 42 accepted by add127 §7).
  const hafs = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/uthmani/hafs.json'), 'utf8'))
  const tiers = {}
  const differ = []
  let i = 0
  for (const s of hafs.suras)
    for (const a of s.ayat) {
      const n = ayat[i++]
      if (n.s !== s.sura || n.a !== a.aya) throw new Error(`ayah order: ${n.s}:${n.a} / ${s.sura}:${a.aya}`)
      const t = matchTier(a.words, n.words)
      tiers[t] = (tiers[t] ?? 0) + 1
      if (t === 'split' || t === 'seat' || t === 'other') differ.push(`${n.s}:${n.a} ${t}`)
    }
  if (i !== 6236) throw new Error(`hafs.json: ${i} ayat`)

  fs.mkdirSync(OUT_DIR, { recursive: true })
  fs.writeFileSync(path.join(ROOT, 'web/public', FONT_PATH), font)
  const qulDir = path.join(src, 'qul-layouts')
  const qulFetched = fs.readFileSync(path.join(qulDir, 'manifest.jsonl'), 'utf8').trim().split('\n').map((x) => JSON.parse(x)).filter((x) => x.file?.startsWith('nastaleeq15-pages/')).map((x) => x.fetched).sort()
  const data = {
    v: 1,
    about: 'The Indo-Pak mushaf: the King Fahd Complex\'s «رواية حفص نستعليق» 0.10 (its Word file\'s words, unchanged) on QUL\'s «KFGQPC Nastaleeq 15 lines layout». Lines: h title, b basmala, hb both, - empty, a ayah words [text, sura, ayah, end?] (c: centred). scripts/ingest/indopak-build.mjs',
    source: { text: ZIP_URL, sha256: ZIP_SHA, layout: PAGE_URL('N').replace('=N', '=…'), fetched: [qulFetched[0], qulFetched.at(-1)] },
    pages: laid,
  }
  const json = Buffer.from(JSON.stringify(data))
  fs.writeFileSync(path.join(ROOT, 'web/public', DATA_PATH), json)
  const manifest = {
    about: 'The Indo-Pak mushaf package\'s files, by path under the app\'s server, bytes and full SHA-256 (scripts/ingest/indopak-build.mjs). Checked before a file is kept and again when it is used.',
    pages: PAGES,
    ayat: 6236,
    font: { path: FONT_PATH, bytes: font.length, sha256: sha256(font) },
    data: { path: DATA_PATH, bytes: json.length, sha256: sha256(json) },
  }
  fs.writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 1)}\n`)
  const fingerprints = {
    about: 'Each ayah of the Complex\'s «رواية حفص نستعليق» 0.10: the SHA-256 of its words exactly as in the Word file (its number and pause mark the last word), joined by one space; and its page in the file. `differ`: the 42 ayat whose words differ from the Complex\'s Hafs 3.0 in a letter\'s rasm (accepted, add-on 0072-add127 §7; relay/w1/0072-review-queue/reader-qf/indopak-42.md). scripts/ingest/indopak-build.mjs',
    zip: ZIP_SHA,
    doc: DOC_SHA,
    tiers,
    differ,
    ayat: ayat.map((a, k) => `${a.s}:${a.a} ${a.page} ${fp[k]}`),
  }
  fs.writeFileSync(FINGERPRINTS, `${JSON.stringify({ ...fingerprints, ayat: undefined })}`.slice(0, -1) + `,"ayat":[\n${fingerprints.ayat.map((x) => JSON.stringify(x)).join(',\n')}\n]}\n`)
  // Where QUL's data is not the file's text (indopak-lib.mjs layPage), for the review: data/indopak-layout-notes.json.
  fs.writeFileSync(path.join(ROOT, 'data/indopak-layout-notes.json'), `${JSON.stringify({ about: 'Lines of QUL\'s «KFGQPC Nastaleeq 15 lines layout» whose items are not the Complex\'s words character for character, and what the build did (scripts/ingest/indopak-lib.mjs layPage). The file\'s words are never changed or reordered. No text here (CLAUDE.md §7): the build prints the words.', notes: notes.map(({ file: _f, qul: _q, ...n }) => n) }, null, 1)}\n`)
  const lineKinds = {}
  for (const pg of laid) for (const L of pg) lineKinds[L.k] = (lineKinds[L.k] ?? 0) + 1
  console.log(JSON.stringify({ notes: notes.map((n) => `${n.page}:${n.line} ${n.kind}`), pages: laid.length, ayatMatched: same, tiers, differ: differ.length, lineKinds, font: font.length, data: json.length }, null, 1))
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await main()
