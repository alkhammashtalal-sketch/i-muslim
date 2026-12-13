// The ink of the reading mode's framed texts in a simulator's screenshots (web/scripts/adhkar-focus-sim.sh): the screen
// with its letters and the same screen with them transparent (web/src/focus-probe.ts), the frames' boxes in CSS px; the
// ink is where the two differ by more than a third of the frame's strongest difference, as e2e/helpers/ink.ts measures
// it in the browser. CLAUDE.md §8: the gap above and under (and before and after, for a frame centred both ways) within
// 1.5 px or 4% of the frame's height.
//   node web/scripts/adhkar-focus-ink.mjs <with.png> <without.png> <frames.json> <css width>
import fs from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { PNG } = require('playwright-core/lib/utilsBundle')
const [a, b, framesFile, cssW] = process.argv.slice(2)
const A = PNG.sync.read(fs.readFileSync(a))
const B = PNG.sync.read(fs.readFileSync(b))
const { frames, cut = [] } = JSON.parse(fs.readFileSync(framesFile, 'utf8'))
const s = A.width / Number(cssW)
const out = []
for (const f of frames) {
  const cx = Math.floor(f.x) - 2
  const cy = Math.floor(f.y) - 2
  const cw = Math.ceil(f.x + f.w) - Math.floor(f.x) + 4
  const ch = Math.ceil(f.y + f.h) - Math.floor(f.y) + 4
  const x0 = Math.max(0, Math.round(cx * s))
  const y0 = Math.max(0, Math.round(cy * s))
  const x1 = Math.min(A.width, Math.round((cx + cw) * s))
  const y1 = Math.min(A.height, Math.round((cy + ch) * s))
  let max = 0
  const diff = (x, y) => {
    const i = (y * A.width + x) * 4
    return Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2])
  }
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) max = Math.max(max, diff(x, y))
  const th = Math.max(60, max / 3)
  let first = -1
  let last = -1
  let left = Infinity
  let right = -1
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++)
      if (diff(x, y) > th) {
        if (first < 0) first = y
        last = y
        left = Math.min(left, x)
        right = Math.max(right, x)
      }
  if (first < 0) {
    out.push({ label: f.label, axes: f.axes, ink: false })
    continue
  }
  const above = first / s - f.y
  const under = f.y + f.h - (last + 1) / s
  const start = left / s - f.x
  const end = f.x + f.w - (right + 1) / s
  const tol = Math.max(1.5, 0.04 * f.h)
  const offY = Math.abs(above - under) > tol + 1e-6
  const offX = f.axes === 'both' && Math.abs(start - end) > tol + 1e-6
  out.push({ label: f.label, axes: f.axes, h: Math.round(f.h), above: +above.toFixed(2), under: +under.toFixed(2), start: +start.toFixed(2), end: +end.toFixed(2), tol: +tol.toFixed(2), off: offY || offX })
}
const bad = out.filter((x) => x.off)
// `cut`: the frames their scroller or the screen cut (the probe names them; the e2e measures them whole)
console.log(JSON.stringify({ frames: out.length, measured: out.filter((x) => x.ink !== false).length, off: bad.length, bad, cut, all: out }))
