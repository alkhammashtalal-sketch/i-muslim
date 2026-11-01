// The web app's and the site's icons from the approved app icon «المورّقة» (add-on 0072-add88): each file is
// web/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon.png (byte for byte web/android/icon/icon-default.png,
// md5 9d991f2f…) scaled down to the file's own size with Lanczos (a = 3), and nothing else: no crop, no frame, no
// rounded corners (the corners are CSS's and the platforms'), no colour change (CLAUDE.md §8, images rule). The 1024 is
// the source itself, byte for byte. Pure Node (zlib only), so the same pixels come out on any machine:
// worker/test/icons-0072.test.ts decodes each committed file and holds its pixels equal to a fresh downscale here.
//
//   node scripts/icons/web-icons-0072.mjs          writes web/public/icons/* and the site's copies in site/public/assets/
//
// The site's two icons are copies of the web's (site/scripts/copy-assets.mjs copies them the same way).
// web/scripts/make-icons.mjs (the old drawn icon) must not be run again: it would put the old icon back.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const SOURCE = 'web/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon.png'
export const SOURCE_MD5 = '9d991f2ffa939529aae8293154a0cd67'

/** Every icon of the web app and the site, at its size (the sizes and the PNG format they had before). */
export const TARGETS = [
  { file: 'web/public/icons/icon-1024.png', size: 1024 },
  { file: 'web/public/icons/icon-512.png', size: 512 },
  { file: 'web/public/icons/icon-maskable-512.png', size: 512 },
  { file: 'web/public/icons/icon-192.png', size: 192 },
  { file: 'web/public/icons/apple-touch-icon.png', size: 180 },
  { file: 'site/public/assets/icon-192.png', size: 192 },
  { file: 'site/public/assets/apple-touch-icon.png', size: 180 },
]

/** The old drawn icon's files (web/scripts/make-icons.mjs), none of which may come back. */
export const OLD_MD5 = [
  '6888caf66e692ad8b154ba2d7a7cbf9d', // icon-1024.png
  'cf07de6f6b178f0609916f9fd0747d6d', // icon-512.png
  'dc64bc486ffc7fda18867c6383eabe85', // icon-maskable-512.png
  '35e808c340e91838a880b14122460a83', // icon-192.png (web and site)
  '926cd73196bfed7736b05a72ae8b2b25', // apple-touch-icon.png (web and site)
]

export const md5 = (buf) => createHash('md5').update(buf).digest('hex')

/** A non-interlaced 8-bit RGB PNG, decoded to its RGB bytes. */
export function decodePng(buf) {
  if (buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('not a PNG')
  const w = buf.readUInt32BE(16)
  const h = buf.readUInt32BE(20)
  const [depth, type, , , interlace] = [buf[24], buf[25], buf[26], buf[27], buf[28]]
  if (depth !== 8 || type !== 2 || interlace !== 0) throw new Error(`8-bit RGB non-interlaced only (depth ${depth}, type ${type}, interlace ${interlace})`)
  const idat = []
  for (let i = 8; i < buf.length; ) {
    const len = buf.readUInt32BE(i)
    if (buf.subarray(i + 4, i + 8).toString('latin1') === 'IDAT') idat.push(buf.subarray(i + 8, i + 8 + len))
    i += 12 + len
  }
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const bpp = 3
  const stride = w * bpp
  const px = Buffer.alloc(h * stride)
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]
      const a = x >= bpp ? px[y * stride + x - bpp] : 0
      const up = y > 0 ? px[(y - 1) * stride + x] : 0
      const c = x >= bpp && y > 0 ? px[(y - 1) * stride + x - bpp] : 0
      const p = a + up - c
      const pa = Math.abs(p - a)
      const pb = Math.abs(p - up)
      const pc = Math.abs(p - c)
      const pr = pa <= pb && pa <= pc ? a : pb <= pc ? up : c
      px[y * stride + x] = (v + [0, a, up, (a + up) >> 1, pr][ft]) & 255
    }
  }
  return { w, h, px }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'latin1')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}

/** 8-bit RGB PNG, no alpha, no other chunks; each row with the filter of the smallest sum (the usual heuristic). */
export function encodePng({ w, h, px }) {
  const stride = w * 3
  const raw = Buffer.alloc(h * (stride + 1))
  const row = Buffer.alloc(stride)
  for (let y = 0; y < h; y++) {
    let best = null
    let bestSum = Infinity
    for (let ft = 0; ft < 5; ft++) {
      let sum = 0
      for (let x = 0; x < stride; x++) {
        const v = px[y * stride + x]
        const a = x >= 3 ? px[y * stride + x - 3] : 0
        const up = y > 0 ? px[(y - 1) * stride + x] : 0
        const c = x >= 3 && y > 0 ? px[(y - 1) * stride + x - 3] : 0
        const p = a + up - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - up)
        const pc = Math.abs(p - c)
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? up : c
        const f = (v - [0, a, up, (a + up) >> 1, pr][ft]) & 255
        row[x] = f
        sum += f < 128 ? f : 256 - f
      }
      if (sum < bestSum) {
        bestSum = sum
        best = Buffer.from(row)
        best.ft = ft
      }
    }
    raw[y * (stride + 1)] = best.ft
    best.copy(raw, y * (stride + 1) + 1)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const sinc = (x) => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x))
const lanczos3 = (x) => (x > -3 && x < 3 ? sinc(x) * sinc(x / 3) : 0)

/** For each output index: the first input index and the normalised Lanczos-3 weights (scaled by the reduction). */
function weights(inSize, outSize) {
  const scale = inSize / outSize
  const fscale = Math.max(scale, 1)
  const support = 3 * fscale
  return Array.from({ length: outSize }, (_, i) => {
    const centre = (i + 0.5) * scale
    const lo = Math.max(0, Math.floor(centre - support))
    const hi = Math.min(inSize, Math.ceil(centre + support))
    const ws = []
    for (let j = lo; j < hi; j++) ws.push(lanczos3((j + 0.5 - centre) / fscale))
    const total = ws.reduce((s, v) => s + v, 0)
    return { lo, ws: ws.map((v) => v / total) }
  })
}

/** Lanczos-3 resize of 8-bit RGB pixels, horizontal then vertical, in floating point; rounded and clamped once. */
export function lanczos({ w, h, px }, size) {
  if (size === w && size === h) return { w, h, px: Buffer.from(px) }
  const wx = weights(w, size)
  const wy = weights(h, size)
  const mid = new Float64Array(h * size * 3)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < size; x++) {
      const { lo, ws } = wx[x]
      for (let k = 0; k < 3; k++) {
        let s = 0
        for (let t = 0; t < ws.length; t++) s += ws[t] * px[(y * w + lo + t) * 3 + k]
        mid[(y * size + x) * 3 + k] = s
      }
    }
  const out = Buffer.alloc(size * size * 3)
  for (let y = 0; y < size; y++) {
    const { lo, ws } = wy[y]
    for (let x = 0; x < size; x++)
      for (let k = 0; k < 3; k++) {
        let s = 0
        for (let t = 0; t < ws.length; t++) s += ws[t] * mid[((lo + t) * size + x) * 3 + k]
        out[(y * size + x) * 3 + k] = Math.min(255, Math.max(0, Math.round(s)))
      }
  }
  return { w: size, h: size, px: out }
}

/** The source, checked to be the approved icon. */
export function source() {
  const buf = fs.readFileSync(path.join(ROOT, SOURCE))
  if (md5(buf) !== SOURCE_MD5) throw new Error(`${SOURCE} is not the approved icon (md5 ${md5(buf)})`)
  return { buf, img: decodePng(buf) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { buf, img } = source()
  const made = new Map()
  for (const { file, size } of TARGETS) {
    if (!made.has(size)) made.set(size, size === 1024 ? buf : encodePng(lanczos(img, size)))
    const out = made.get(size)
    fs.writeFileSync(path.join(ROOT, file), out)
    console.log(`${file}  ${size}×${size}  ${out.length} bytes  md5 ${md5(out)}  pixels md5 ${md5(decodePng(out).px)}`)
  }
}
