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

// ---- corrections from the Complex's printed mushaf (add-on 0072-add149 §1) ----------------------------------------------
// The reference: the Complex's own «مصحف نستعليق», printed at the Complex in 1440 AH (its colophon), 15 lines, the same
// 610 pages as the Word file (print page = file page + 1, PDF page = file page + 5). The Complex's listing links it at
// https://qurancomplex.gov.sa/wp-content/uploads/isdarat/hafs/nastaleeq-1.pdf (data/sources/qurancomplex-isdarat/
// isdarat-hafs.html); that server did not answer, so the copy read is the one published on Box (add157 §6), matched to
// the listing in relay/w1/0072-review-queue/indopak-147/indopak-42-verified-ar.md.
export const PRINT = {
  title: 'مصحف نستعليق — مجمع الملك فهد لطباعة المصحف الشريف، 1440هـ',
  url: 'https://app.box.com/s/2db7hpobmu0387tof2f3modjog92vo1l',
  sha256: '97587a1dc756d8390258a95ae9e5a08a22e87e761405d5af02ccc92d75410a27',
}
/**
 * The file's text corrected from the print, each one listed: never a letter or a mark, only the whitespace inside one
 * word (applyTextPatches refuses anything else). `print`: the print's page number (its PDF page is print + 4).
 *  - Four words the Word file breaks after their first letter, the waw, with a paragraph mark: the print's line ends
 *    there, the waw the last letter of its line and the rest of the word the first of the next. On our pages the whole
 *    word is on one line (as the file keeps «وَالشَّهَادَةِ», al-An'am 73, and «وَهُوَ», Hud 7, which the print breaks the
 *    same way), so the break is no word's end: the word is joined.
 *  - Two words the file splits with a space inside a line, where the print sets them as one word: al-Nazi'at 33
 *    «وَلِاَنْعَامِكُمْ» as the same words in 'Abasa 32 (one word in the file, the print alike), and Yunus 32 «فَمَاذَا»
 *    as al-A'raf 110 and al-Shu'ara 35 (one word in the file, the print alike).
 */
export const TEXT_PATCHES = [
  { ayah: '6:111', before: 'وَ\rحَشَرْنَا', after: 'وَحَشَرْنَا', print: 143, why: 'the print\'s line 1 ends with the waw, line 2 begins «حشرنا»' },
  { ayah: '8:41', before: 'وَ\rلِلرَّسُوْلِ', after: 'وَلِلرَّسُوْلِ', print: 183, why: 'the print\'s line 1 ends with the waw, line 2 begins «للرسول»' },
  { ayah: '10:32', before: 'فَمَا ذَا', after: 'فَمَاذَا', print: 213, why: 'the print sets «فماذا» as one word, as in 7:110 (print 165) and 26:35 (print 369)' },
  { ayah: '11:6', before: 'وَ\rيَعْلَمُ', after: 'وَيَعْلَمُ', print: 223, why: 'the print\'s line 1 ends with the waw, line 2 begins «يعلم»' },
  { ayah: '58:1', before: 'وَ\rتَشْتَكِيْ٘', after: 'وَتَشْتَكِيْ٘', print: 543, why: 'the print\'s line 3 ends with the waw, line 4 begins «تشتكي»' },
  { ayah: '79:33', before: 'وَ لِاَنْعَامِكُمْ', after: 'وَلِاَنْعَامِكُمْ', print: 589, why: 'the print sets «ولانعامكم» as one word, as in 80:32 (print 591)' },
]
/** The text with the patches applied: each `before` found exactly once, and only whitespace changed. */
export function applyTextPatches(text, patches = TEXT_PATCHES) {
  let out = text
  for (const p of patches) {
    const n = out.split(p.before).length - 1
    if (n !== 1) throw new Error(`patch ${p.ayah}: «${p.before}» is in the text ${n} times, not once`)
    if (p.before.replace(/\s/g, '') !== p.after.replace(/\s/g, '') || /\s/.test(p.after)) throw new Error(`patch ${p.ayah}: not one word joined (only whitespace may change)`)
    out = out.replace(p.before, p.after)
  }
  return out
}
/**
 * Line breaks from the print where QUL's layout is not the print's (add149 §1, the 34 lines): `word`, the last word of
 * `line` on our page, goes to the start of the next line, as the print has it.
 *  - Page 91 (print 92), lines 10–11: QUL crosses «حَسَنَةً» and «يَّكُنْ» (al-Nisa 85); the print's line 10 ends with
 *    «شَفَاعَةً» and line 11 begins «حَسَنَةً يَّكُنْ».
 */
export const LINE_PATCHES = [{ page: 91, line: 10, word: 'حَسَنَةً', print: 92 }]
export function applyLinePatches(n, lines, patches = LINE_PATCHES) {
  const notes = []
  for (const p of patches.filter((x) => x.page === n)) {
    const L = lines[p.line - 1]
    const N = lines[p.line]
    if (L?.k !== 'a' || N?.k !== 'a' || L.w.at(-1)?.[0] !== p.word) throw new Error(`line patch p${n}:${p.line}: «${p.word}» is not the line's last word`)
    N.w.unshift(L.w.pop())
    notes.push({ page: n, line: p.line, kind: 'print-line' })
  }
  return notes
}

/** The Complex's file read and checked: its font's bytes, its text (`text` as in the file, `patched` with
 *  TEXT_PATCHES), its pages and ayat (from the patched text), and `fileAyat` (from the file's text as it is). */
export function readComplex(srcDir) {
  const zip = fs.readFileSync(path.join(srcDir, 'qurancomplex-nastaleeq/HafsNastaleeq-Ver10.zip'))
  if (sha256(zip) !== ZIP_SHA) throw new Error('the zip is not the one fetched on 3 November (SHA-256)')
  const files = unzip(zip)
  const font = files.get(FONT_NAME)
  const doc = files.get(DOC_NAME)
  if (!font || sha256(font) !== FONT_SHA) throw new Error('the font is not the zip\'s')
  if (!doc || sha256(doc) !== DOC_SHA) throw new Error('the Word file is not the zip\'s')
  const text = docText(doc)
  const patched = applyTextPatches(text)
  const fileAyat = complexPages(text).ayat
  const r = complexPages(patched)
  // The patches change those ayat and no other.
  const changed = r.ayat.filter((a, i) => ayahSha(a.words) !== ayahSha(fileAyat[i].words)).map((a) => `${a.s}:${a.a}`)
  if (changed.join() !== TEXT_PATCHES.map((p) => p.ayah).join()) throw new Error(`the patches changed ${changed.join(' ')}`)
  return { font, text, patched, fileAyat, ...r }
}

/** QUL's 610 pages laid with the Complex's words, and the print's line breaks of LINE_PATCHES. */
export function layAll(srcDir, pages) {
  const dir = path.join(srcDir, 'qul-layouts/nastaleeq15-pages')
  const laid = []
  const notes = []
  for (let n = 1; n <= PAGES; n++) {
    const html = fs.readFileSync(path.join(dir, `p${n}.html`), 'utf8')
    const r = layPage(n, pages[n - 1], parseQulPage(html, n, LAYOUT_MUSHAF))
    laid.push(r.lines)
    notes.push(...r.notes, ...applyLinePatches(n, r.lines))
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
  const { font, text, pages, ayat, fileAyat } = readComplex(src)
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
    about: 'Each ayah of the Complex\'s «رواية حفص نستعليق» 0.10: the SHA-256 of its words exactly as in the Word file (its number and pause mark the last word), joined by one space, after the corrections from the Complex\'s print listed in `patches` (whitespace inside one word only, add-on 0072-add149 §1; each with its fingerprint in the file as it is); and its page in the file. `differ`: the ayat whose words differ from the Complex\'s Hafs 3.0 in a letter\'s rasm, each matched to the print (the 42 of add127 §7 less the three corrected; relay/w1/0072-review-queue/indopak-147/indopak-42-verified-ar.md). scripts/ingest/indopak-build.mjs',
    zip: ZIP_SHA,
    doc: DOC_SHA,
    tiers,
    differ,
    // The corrections from the Complex's print (TEXT_PATCHES): each ayah's fingerprint in the file as it is, and as
    // corrected (the one in `ayat`).
    print: PRINT,
    patches: TEXT_PATCHES.map((p) => {
      const i = ayat.findIndex((a) => `${a.s}:${a.a}` === p.ayah)
      return { ayah: p.ayah, print: p.print, why: p.why, file: ayahSha(fileAyat[i].words), corrected: fp[i] }
    }),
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
