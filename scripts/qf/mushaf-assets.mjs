// The new reader's ready-made materials (add-on 0072-add129 §1–§4), gathered at build time into web/public/qcf/ and
// web/public/mushaf/, both outside git (web/.gitignore): the repository is public, and these files may travel only as
// an integrated part of the app (Quran Foundation's Developer Terms §3.1; the Complex's program warning).
//
//   node scripts/qf/mushaf-assets.mjs [--force] [--only=fonts|nashr|about|manifests]
//   (--only=manifests: no network, no copying: hashes what is already in web/public/qcf and web/public/mushaf and writes
//   the app's manifests, below, again)
//
// 1. fonts: Quran Foundation's documented page fonts, byte for byte, one request at a time (their Font Rendering guide,
//    «Font Files & CDN»): QCF V1 (1405 AH print) and QCF V4 colour (1439/1441 AH print, COLRv1, with the tajweed
//    palettes), beside the V2 fonts of scripts/qf/qcf-fonts.mjs; and QF's surah-name font (surah-names/v1). Each edition
//    gets web/public/qcf/<v>/index.json { font, pages, bytes, sha256: { page: full hex }, sizes: { page: bytes } } and
//    web/public/qcf/editions.json sums them, so «بلا إنترنت» shows each edition's size before it downloads (add130 §1.7).
//    And the app's own copy of the hashes, which the server cannot change: web/src/quran/mushaf/font-sha256/<v>.json,
//    the 604 SHA-256 digests as raw bytes in base64 (page p at bytes 32·(p−1)…32·p), in git and in the app's code; a
//    page font is used only when its bytes hash to it (web/src/quran/mushaf/font-verify.ts). A changed font at QF shows
//    here as a diff of that file, for review before a build carries it.
// 2. nashr: from the King Fahd Complex's program «مصحف المدينة النبوية للنشر الحاسوبي» 3.16
//    (https://nashr.qurancomplex.gov.sa/, downloaded and opened read-only into data/sources/qurancomplex-nashr/ by the
//    design agent, never run): the Hafs header frame image and the QCF4_QBSML surah-name font, found by their SHA-256
//    and copied as shipped. They draw the 1439 print's own surah header (add129 §2: nothing drawn by us).
// 3. about: «هذا المصحف الكريم», the Complex's own pages after the last page of each printed mushaf (add127 §2: shown as
//    the Complex's image, never rewritten), rendered from its PDF in data/sources/qurancomplex-tarif/ by macOS PDFKit
//    (osascript), then JPEG by sips. Pages per print as listed in docs/sources-quran-reader.md («ب»).
// The data folders live in the main checkout; a git worktree finds them there, as scripts/ingest/qurancomplex-uthmani.mjs
// finds data/raw.
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const force = process.argv.includes('--force')
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex')

/** A data folder here, or in the main checkout when this runs in a git worktree. */
function dataDir(rel) {
  const here = path.join(ROOT, rel)
  if (fs.existsSync(here)) return here
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim()
    const main = path.join(path.dirname(common), rel)
    if (fs.existsSync(main)) return main
  } catch {
    // not a git checkout
  }
  return null
}

// ---- 1. Quran Foundation's page fonts ------------------------------------------------------------------------------
const CDN = 'https://verses.quran.foundation/fonts/quran'
export const EDITION_FONTS = {
  v1: { url: (p) => `${CDN}/hafs/v1/woff2/p${p}.woff2`, about: 'QCF V1 page fonts (1405 AH print)' },
  v2: { url: (p) => `${CDN}/hafs/v2/woff2/p${p}.woff2`, about: 'QCF V2 page fonts (1421/1422 AH print)' },
  v4: { url: (p) => `${CDN}/hafs/v4/colrv1/woff2/p${p}.woff2`, about: 'QCF V4 colour page fonts, COLRv1 (1439/1441 AH print, tajweed palettes)' },
}
async function get(url) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, { headers: { 'user-agent': 'muslim-app-build/1.0 (mushaf page fonts, one at a time)' } }).catch(() => null)
    if (r?.ok) return Buffer.from(await r.arrayBuffer())
    if (attempt >= 3) throw new Error(`${url}: HTTP ${r?.status ?? 'no connection'}`)
    await sleep(2000 * attempt)
  }
}
/** The app's own manifest of an edition's 604 page fonts (web/src/quran/mushaf/font-verify.ts reads it). */
export const MANIFEST_DIR = 'web/src/quran/mushaf/font-sha256'
export function manifestJson(v, digests, bytes) {
  if (digests.length !== 604 * 32) throw new Error(`${v}: ${digests.length} bytes of digests, not 604 × 32`)
  if (!(bytes > 0)) throw new Error(`${v}: no byte total`)
  // `bytes`: the 604 files' total, the size the «المصاحف» sheet shows before a download (Talal, 5 Nov 2026).
  return JSON.stringify({ about: `SHA-256 of QF's ${v} page fonts p1–p604, raw digests in base64, page p at bytes 32·(p−1)…32·p (scripts/qf/mushaf-assets.mjs).`, font: v, pages: 604, bytes, sha256: digests.toString('base64') }) + '\n'
}
function writeManifest(v, digests, bytes) {
  const dir = path.join(ROOT, MANIFEST_DIR)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, `${v}.json`), manifestJson(v, digests, bytes))
}
/** The other files of the three packages (Talal, 5 Nov 2026: the 1439 header and «عن المصحف» inside the 1439 package),
 *  by name, bytes and full SHA-256, in the app (web/src/quran/mushaf/font-sha256/extras.json): QF's surah-name font
 *  (1422 and 1405), and for 1439 the Complex's header frame and QCF4_QBSML (from its program) and the «هذا المصحف
 *  الكريم» pages of standard39-2.pdf. Read from web/public as the other steps left them. */
function writeExtras() {
  const file = (rel) => {
    const b = fs.readFileSync(path.join(ROOT, 'web/public', rel))
    return { path: rel, bytes: b.length, sha256: sha256(b) }
  }
  const aboutIdx = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/mushaf/about/index.json'), 'utf8'))
  const hafs = aboutIdx.hafs
  if (!hafs?.pages?.length) throw new Error('extras: no hafs pages in web/public/mushaf/about/index.json')
  const out = {
    about: 'The packages\' other files, by path under the app\'s server (or QF\'s CDN for the names font), bytes and full SHA-256 (scripts/qf/mushaf-assets.mjs --only=manifests).',
    names: file('qcf/surah-names-v1.woff2'),
    nashr: Object.keys(NASHR).map((n) => file(`mushaf/nashr/${n}`)),
    aboutHafs: { pdf: hafs.pdf, pages: hafs.pages.map((p) => ({ ...file(`mushaf/about/${p.file}`), pdfPage: p.pdfPage })) },
  }
  fs.writeFileSync(path.join(ROOT, MANIFEST_DIR, 'extras.json'), JSON.stringify(out, null, 1) + '\n')
  console.log(`extras: names, ${out.nashr.length} nashr, ${out.aboutHafs.pages.length} about pages`)
}
/** The app's manifests from the files already here (no network). */
function manifests() {
  for (const v of Object.keys(EDITION_FONTS)) {
    const digests = []
    let bytes = 0
    for (let p = 1; p <= 604; p++) {
      const b = fs.readFileSync(path.join(ROOT, 'web/public/qcf', v, `p${p}.woff2`))
      bytes += b.length
      digests.push(crypto.createHash('sha256').update(b).digest())
    }
    writeManifest(v, Buffer.concat(digests), bytes)
    console.log(`manifest ${v}: 604 pages, ${bytes} bytes`)
  }
  writeExtras()
}
async function fonts() {
  const sums = {}
  for (const [v, f] of Object.entries(EDITION_FONTS)) {
    const out = path.join(ROOT, 'web/public/qcf', v)
    fs.mkdirSync(out, { recursive: true })
    const sha = {}
    const sizes = {}
    const digests = []
    let bytes = 0
    for (let p = 1; p <= 604; p++) {
      const file = path.join(out, `p${p}.woff2`)
      if (force || !fs.existsSync(file)) {
        const b = await get(f.url(p))
        if (b.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error(`${v} p${p}: not a woff2 file`)
        fs.writeFileSync(file, b)
        await sleep(120)
      }
      const b = fs.readFileSync(file)
      bytes += b.length
      sha[p] = sha256(b)
      sizes[p] = b.length
      digests.push(crypto.createHash('sha256').update(b).digest())
    }
    const idx = { about: `${f.about} from Quran Foundation (verses.quran.foundation), byte for byte; scripts/qf/mushaf-assets.mjs.`, font: v, fetched: new Date().toISOString().slice(0, 10), pages: 604, bytes, sha256: sha, sizes }
    fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(idx) + '\n')
    writeManifest(v, Buffer.concat(digests), bytes)
    // The V2 index stays where web/src/quran/qcf.ts has always read it.
    if (v === 'v2') fs.writeFileSync(path.join(ROOT, 'web/public/qcf/index.json'), JSON.stringify(idx) + '\n')
    sums[v] = bytes
    console.log(`qcf ${v}: 604 pages, ${(bytes / 1e6).toFixed(1)} MB`)
  }
  const names = path.join(ROOT, 'web/public/qcf/surah-names-v1.woff2')
  if (force || !fs.existsSync(names)) fs.writeFileSync(names, await get(`${CDN}/surah-names/v1/sura_names.woff2`))
  const nb = fs.statSync(names).size
  fs.writeFileSync(path.join(ROOT, 'web/public/qcf/editions.json'), JSON.stringify({ about: 'Bytes per edition: its 604 page fonts (scripts/qf/mushaf-assets.mjs).', bytes: sums, names: nb }) + '\n')
}

// ---- 2. The Complex's program: the 1439 header frame and the surah-name font ---------------------------------------
export const NASHR = {
  'hafs-souraframe.png': '31c4a848ae0a9838',
  'QCF4_QBSML.ttf': '5ecd75d72ad54df7',
}
function nashr() {
  const dir = dataDir('data/sources/qurancomplex-nashr/files')
  if (!dir) return console.log('mushaf-assets: data/sources/qurancomplex-nashr not here; the 1439 headers fall back to the surah name')
  const out = path.join(ROOT, 'web/public/mushaf/nashr')
  fs.mkdirSync(out, { recursive: true })
  const files = fs.readdirSync(dir)
  for (const [name, want] of Object.entries(NASHR)) {
    const hit = files.find((f) => sha256(fs.readFileSync(path.join(dir, f))).startsWith(want))
    if (!hit) throw new Error(`nashr: no file with SHA-256 ${want}… for ${name}`)
    fs.copyFileSync(path.join(dir, hit), path.join(out, name))
  }
  console.log(`nashr: ${Object.keys(NASHR).join(', ')}`)
}

// ---- 3. «هذا المصحف الكريم» pages ------------------------------------------------------------------------------------
/** Print → its PDF in data/sources/qurancomplex-tarif and the PDF pages of «هذا المصحف الكريم» (sources «ب»). */
export const ABOUT = {
  hafs: { pdf: 'standard39-2.pdf', from: 608, to: 612 },
  warsh: { pdf: 'warsh39-1.pdf', from: 608, to: 613 },
  qalun: { pdf: 'qaloun-1.pdf', from: 608, to: 613 },
  douri: { pdf: 'douri-1.pdf', from: 608, to: 613 },
  shubah: { pdf: 'shuba-1.pdf', from: 608, to: 612 },
  // al-Susi (add-on 0072-add160 §ب2): its print has its last Quran page at PDF page 607, «هذا المصحف الكريم» on 608–611
  // (أ–د, to the page where «اصطلاحات الضبط» begins, as al-Duri's 608–613 end).
  susi: { pdf: 'sousi-1.pdf', from: 608, to: 611 },
}
const JXA = `ObjC.import('PDFKit'); ObjC.import('AppKit'); ObjC.import('Foundation')
function run(argv) {
  const [p, from, to, outDir, scale] = argv
  const doc = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(p))
  for (let i = +from; i <= +to; i++) {
    const pg = doc.pageAtIndex(i - 1)
    const box = pg.boundsForBox($.kPDFDisplayBoxMediaBox)
    const img = pg.thumbnailOfSizeForBox($.NSMakeSize(Math.round(box.size.width * scale), Math.round(box.size.height * scale)), $.kPDFDisplayBoxMediaBox)
    const rep = $.NSBitmapImageRep.imageRepWithData(img.TIFFRepresentation)
    rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $()).writeToFileAtomically(outDir + '/p' + i + '.png', true)
  }
  return 'ok'
}`
function about() {
  const dir = dataDir('data/sources/qurancomplex-tarif')
  if (!dir) return console.log('mushaf-assets: data/sources/qurancomplex-tarif not here; «عن المصحف» shows no pages')
  if (process.platform !== 'darwin') return console.log('mushaf-assets: «عن المصحف» pages need macOS PDFKit; skipped')
  const out = path.join(ROOT, 'web/public/mushaf/about')
  fs.mkdirSync(out, { recursive: true })
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mushaf-about-'))
  const js = path.join(tmp, 'pdfpage.js')
  fs.writeFileSync(js, JXA)
  const index = {}
  for (const [key, a] of Object.entries(ABOUT)) {
    const pdf = path.join(dir, a.pdf)
    if (!fs.existsSync(pdf)) continue
    const pages = []
    for (let i = a.from; i <= a.to; i++) {
      const jpg = path.join(out, `${key}-${i}.jpg`)
      if (force || !fs.existsSync(jpg)) {
        execFileSync('osascript', ['-l', 'JavaScript', js, pdf, String(i), String(i), tmp, '2'], { stdio: 'pipe' })
        execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', path.join(tmp, `p${i}.png`), '--out', jpg], { stdio: 'pipe' })
      }
      pages.push({ file: `${key}-${i}.jpg`, pdfPage: i, bytes: fs.statSync(jpg).size })
    }
    index[key] = { pdf: a.pdf, pages }
  }
  fs.rmSync(tmp, { recursive: true, force: true })
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n')
  console.log(`about: ${Object.entries(index).map(([k, v]) => `${k} ${v.pages.length}`).join(', ')}`)
}

// Run as a script only: the unit tests import its tables (worker/test/reader-build-0072.test.ts), and an import must not
// copy, render, fetch or write anything.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!only || only === 'nashr') nashr()
  if (!only || only === 'about') about()
  if (!only || only === 'fonts') await fonts()
  if (only === 'manifests') manifests()
  else if (!only) writeExtras()
}
