// The QR code of every printed and shared place (add-on 0072-add81 §2.3, Talal's decision: every QR code opens the
// site's page): the site's stable link /get, which never changes (site/src/get.js decides where it goes).
//   node scripts/qr/make-site-qr.mjs          (after `npm ci` in worker/, where qrcode 1.5.4 is installed)
// Writes, all from the same code:
//   design/qr/muslim-qr-site.svg              the master, for posters and print
//   design/qr/muslim-qr-site.png              the same, 24 px a module
//   site/public/assets/qr-get.svg             the site home page's copy, byte for byte the master
// Error correction H (30 %), lapis #1E3A6B on the site's ivory (--bg #f6f4ef, site/public/assets/site.css), the standard
// quiet zone of four modules. worker/test/site-get-0072.test.ts makes the SVG again and compares it byte for byte, and
// reads the PNG back with jsQR: it must give exactly QR_URL.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(path.join(ROOT, 'worker/package.json'))
const QRCode = require('qrcode')

export const QR_URL = 'https://i-muslim-site.alkhammashtalal.workers.dev/get'
export const LAPIS = '#1e3a6b'
export const IVORY = '#f6f4ef'
export const FILES = { svg: 'design/qr/muslim-qr-site.svg', png: 'design/qr/muslim-qr-site.png', site: 'site/public/assets/qr-get.svg' }
const OPTIONS = { errorCorrectionLevel: 'H', margin: 4, color: { dark: LAPIS, light: IVORY } }

/** The code as SVG text (one path, crisp edges). */
export const qrSvg = (url = QR_URL) => QRCode.toString(url, { ...OPTIONS, type: 'svg' })
/** The code as a PNG buffer, `scale` pixels a module. */
export const qrPng = (url = QR_URL, scale = 24) => QRCode.toBuffer(url, { ...OPTIONS, type: 'png', scale })
/** The QR version and module count, for the record. */
export const qrInfo = (url = QR_URL) => {
  const q = QRCode.create(url, { errorCorrectionLevel: 'H' })
  return { version: q.version, modules: q.modules.size }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const svg = await qrSvg()
  const png = await qrPng()
  fs.mkdirSync(path.join(ROOT, 'design/qr'), { recursive: true })
  fs.writeFileSync(path.join(ROOT, FILES.svg), svg)
  fs.writeFileSync(path.join(ROOT, FILES.site), svg)
  fs.writeFileSync(path.join(ROOT, FILES.png), png)
  const { version, modules } = qrInfo()
  for (const f of Object.values(FILES)) console.log(`${f}  ${fs.statSync(path.join(ROOT, f)).size} bytes`)
  console.log(`→ ${QR_URL}  (version ${version}, ${modules} modules + 4 quiet each side, correction H)`)
}
