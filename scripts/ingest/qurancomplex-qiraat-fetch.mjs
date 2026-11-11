// The qira'at inventory's downloads (add-on 0072-add160 §ب2): the King Fahd Complex's pages and files for its riwayat,
// and mp3quran's lists of recitations by riwaya. Official endpoints only, one request a second, a plain client with no
// account and no cookie. Everything goes to data/sources/qurancomplex-qiraat/ (outside git), with MANIFEST.jsonl: the
// URL, the time, the HTTP status, the bytes and the SHA-256 of each file.
//
//   node scripts/ingest/qurancomplex-qiraat-fetch.mjs [--only=<substring>]
//
// The data folder lives in the main checkout; a git worktree writes there (as qurancomplex-uthmani.mjs reads data/raw).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
function dataRoot() {
  try {
    const common = execFileSync('git', ['-C', ROOT, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()
    return path.dirname(common)
  } catch {
    return ROOT
  }
}
export const DIR = path.join(dataRoot(), 'data/sources/qurancomplex-qiraat')
const FONTS = 'https://fonts.qurancomplex.gov.sa'
const UP = `${FONTS}/wp-content/uploads`
const MP3 = 'https://www.mp3quran.net/api/v3'

/** [file under DIR, URL]. */
export const FILES = [
  // The Complex's fonts site: the ten-readings page and each riwaya's page (version, size, contents of the zip).
  ['pages/ten-readings.html', `${FONTS}/ten-readings`],
  ...['hafs', 'warsh', 'qaloun', 'bazzi', 'bazzi-reading-2', 'qunbul', 'douri', 'sousi', 'shouba'].map((k) => [`pages/${k.replace('-reading-2', '-2')}-reading.html`, `${FONTS}/${k.includes('-reading') ? k : `${k}-reading`}`]),
  ['pages/policy.html', 'https://policy.qurancomplex.gov.sa/'],
  ['pages/quran-qiraat.html', 'https://qurancomplex.gov.sa/quran-qiraat/'],
  ['pages/quran-audios.html', 'https://qurancomplex.gov.sa/quran-audios/'],
  ['pages/quran-dev.html', 'https://qurancomplex.gov.sa/quran-dev/'],
  // The riwayat's files, both generations the page offers: 3.0 (fonts/) and 2.x (wp-content/uploads/).
  ...['Hafs', 'Warsh', 'Qalun', 'Bazzi', 'Susi', 'Shubah'].map((k) => [`zips/KFGQPC-${k}-V30.zip`, `${FONTS}/fonts/KFGQPC-${k}-V30.zip`]),
  ['zips/UthmanicHafs_v2-1.zip', `${UP}/2023/11/UthmanicHafs_v2-1.zip`],
  ...['UthmanicWarsh_V21', 'UthmanicQaloun_V21', 'UthmanicBazzi_V20', 'UthmanicQunbul_V20', 'UthmanicDouri_V20', 'UthmanicSousi_V20', 'UthmanicShuba_V20'].map((k) => [`zips/${k}.zip`, `${UP}/2022/11/${k}.zip`]),
  // mp3quran.net's lists (source و): riwayat, moshaf types, and every reciter with his moshafs (each with its riwaya).
  ...['ar', 'eng'].flatMap((l) => [
    [`mp3quran/riwayat-${l}.json`, `${MP3}/riwayat?language=${l}`],
    [`mp3quran/moshaf-${l}.json`, `${MP3}/moshaf?language=${l}`],
    [`mp3quran/reciters-${l}.json`, `${MP3}/reciters?language=${l}`],
  ]),
]

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)
  fs.mkdirSync(DIR, { recursive: true })
  const manifest = path.join(DIR, 'MANIFEST.jsonl')
  let first = true
  for (const [file, url] of FILES) {
    if (only && !file.includes(only)) continue
    if (!first) await wait(1100) // one request a second, at most
    first = false
    const out = path.join(DIR, file)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    const fetched = new Date().toISOString()
    let row
    try {
      const r = await fetch(url, { redirect: 'follow' })
      const body = Buffer.from(await r.arrayBuffer())
      if (r.ok) fs.writeFileSync(out, body)
      row = { file, url, final_url: r.url !== url ? r.url : undefined, fetched, http: r.status, content_type: r.headers.get('content-type'), bytes: body.length, sha256: r.ok ? createHash('sha256').update(body).digest('hex') : undefined }
    } catch (e) {
      row = { file, url, fetched, error: String(e?.message ?? e) }
    }
    fs.appendFileSync(manifest, JSON.stringify(row) + '\n')
    console.log(`${row.http ?? 'ERR'} ${file} ${row.bytes ?? ''}`)
  }
}
