// The QCF V2 page fonts of Quran Foundation (add-on 0072-add71 §2), fetched at build time into web/public/qcf/v2/ so
// they are bundled with the app (web and native), from the documented CDN URLs, with no key: their Font Rendering guide,
// «Font Files & CDN», read 1 November 2026: «QCF V2 (604 page files) https://verses.quran.foundation/fonts/quran/hafs/
// v2/woff2/p{PAGE}.woff2», and «Local font caching and bundling font files with your application are also allowed if
// both of these conditions are met: You maintain an active account in the Developer Console. You credit Quran
// Foundation somewhere reasonably accessible in your application». Each file is kept byte for byte.
//
// Outside git (.gitignore: web/public/qcf/): the files «may be distributed only as an integrated part of your
// application; they may not be offered separately through your own API, asset package, standalone download», and a
// public repository would be one. Run by window 1 before a build that should carry the pages:
//   node scripts/qf/qcf-fonts.mjs [--force]
// Writes web/public/qcf/v2/p1.woff2 … p604.woff2 and web/public/qcf/index.json ({ font, pages, bytes, sha256 }), which
// the app reads to know the pages are here (web/src/quran/qcf.ts). One request at a time.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = path.join(ROOT, 'web/public/qcf/v2')
const BASE = 'https://verses.quran.foundation/fonts/quran/hafs/v2/woff2'
const force = process.argv.includes('--force')
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const sha = {}
let bytes = 0
for (let p = 1; p <= 604; p++) {
  const file = path.join(OUT, `p${p}.woff2`)
  if (force || !fs.existsSync(file)) {
    for (let attempt = 1; ; attempt++) {
      const r = await fetch(`${BASE}/p${p}.woff2`, { headers: { 'user-agent': 'muslim-app-build/1.0 (QCF V2 fonts, one at a time)' } }).catch(() => null)
      if (r?.ok) {
        const b = Buffer.from(await r.arrayBuffer())
        if (b.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error(`p${p}: not a woff2 file`)
        fs.writeFileSync(file, b)
        break
      }
      if (attempt >= 3) throw new Error(`p${p}: HTTP ${r?.status ?? 'no connection'}`)
      await sleep(2000 * attempt)
    }
    await sleep(150)
  }
  const b = fs.readFileSync(file)
  bytes += b.length
  sha[p] = crypto.createHash('sha256').update(b).digest('hex').slice(0, 16)
}
const index = { about: 'QCF V2 page fonts from Quran Foundation (verses.quran.foundation), byte for byte; scripts/qf/qcf-fonts.mjs. Bundled with the app with credit (add-on 0072-add71 §2).', font: 'v2', fetched: new Date().toISOString().slice(0, 10), pages: 604, bytes, sha256: sha }
fs.writeFileSync(path.join(ROOT, 'web/public/qcf/index.json'), JSON.stringify(index) + '\n')
console.log(`qcf v2: 604 pages, ${(bytes / 1e6).toFixed(2)} MB in web/public/qcf/v2`)
