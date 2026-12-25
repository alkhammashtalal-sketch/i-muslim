// The Eids' stars, whole at their feet: taking the drop off (the council, 24 December) had cut the lowest point of each star by
// four or five rows, so it ended flat, 8 to 13 px wide, where the star's three other points end in one. The rows that lack are the
// border's own, carried on along its two edges until they meet; no pixel of the picture above them is another.
//   node design/occasions-art/finish-tips.mjs <the art folder> <out dir>      (sharp is in worker/node_modules)
// The two heights it prints are ART's in web/src/v2/occasions-art/model.ts.
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const sharp = createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../worker/package.json'))('sharp')
const [dir, out] = process.argv.slice(2)
const READ = 12 // the rows the edges are read from
for (const name of ['fitr1', 'fitr2', 'adha1', 'adha2', 'wl-fitr', 'wl-adha']) {
  const { data, info } = await sharp(path.join(dir, `${name}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H } = info
  const alpha = (x, y) => (x < 0 || x >= W ? 0 : data[(y * W + x) * 4 + 3])
  // where the ink of a row begins and ends, to a part of a pixel
  const edges = (y) => {
    let l = 0
    while (alpha(l, y) < 128) l++
    let r = W - 1
    while (alpha(r, y) < 128) r--
    return [l - (alpha(l - 1, y) / 255), r + 1 + alpha(r + 1, y) / 255]
  }
  // the last run of rows whose two edges go straight to the point
  const rows = Array.from({ length: READ }, (_, k) => H - READ + k).filter((y) => edges(y)[1] - edges(y)[0] < W * 0.25)
  const line = (side) => {
    const n = rows.length
    const my = rows.reduce((s, y) => s + y, 0) / n
    const mx = rows.reduce((s, y) => s + edges(y)[side], 0) / n
    const k = rows.reduce((s, y) => s + (y - my) * (edges(y)[side] - mx), 0) / rows.reduce((s, y) => s + (y - my) ** 2, 0)
    return { k, at: (y) => mx + k * (y - my) }
  }
  const [L, R] = [line(0), line(1)]
  const last = edges(H - 1)
  const lack = (last[1] - last[0]) / (L.k - R.k)
  const more = Math.max(0, Math.round(lack))
  const a = Buffer.alloc(W * (H + more) * 4)
  data.copy(a)
  const mid = (last[0] + last[1]) / 2
  const from = Math.max(more, 4)
  for (let y = H; y < H + more; y++)
    for (let x = Math.floor(mid) - 14; x <= Math.floor(mid) + 14; x++) {
      const side = x + 0.5 < mid ? L : R
      // the same place of the border, `from` rows up along its own edge
      const sx = x - side.k * from
      const i = Math.floor(sx)
      const f = sx - i
      const px = [0, 0, 0, 0]
      for (const [q, w] of [[i, 1 - f], [i + 1, f]]) {
        const o = ((y - from) * W + q) * 4
        const al = (a[o + 3] / 255) * w
        for (let c = 0; c < 3; c++) px[c] += a[o + c] * al
        px[3] += al
      }
      // past the other edge there is nothing of the star
      const [lo, hi] = [mid + (L.at(y) - L.at(H - 1)) - (mid - last[0]), mid + (R.at(y) - R.at(H - 1)) + (last[1] - mid)]
      const cover = Math.max(0, Math.min(1, Math.min(x + 1, hi) - Math.max(x, lo)))
      const o = (y * W + x) * 4
      if (px[3] > 0) for (let c = 0; c < 3; c++) a[o + c] = Math.round(px[c] / px[3])
      a[o + 3] = Math.round(255 * Math.min(px[3], cover))
    }
  await sharp(a, { raw: { width: W, height: H + more, channels: 4 } }).webp({ quality: 95, alphaQuality: 100, effort: 6 }).toFile(path.join(out, `${name}.webp`))
  console.log(name, `${W} x ${H} -> ${H + more}`, `its foot was ${(last[1] - last[0]).toFixed(1)} px wide`)
}
