// Two phones' walks of the app set side by side (cloud.sh walk): the same pages, in the same language, on the same day, on
// the oldest web view the app serves and on a later one. For each page: a piece only one of them has, and a piece whose
// place from the side, width or height differs by more than 4 px; the outermost ones first, since what is inside a piece
// that moved has moved with it.   node walk-cmp.mjs <old>/walk-ar.json <new>/walk-ar.json [px] [lines a page]
import fs from 'node:fs'
const [, , a, b, px = '4', most = '6'] = process.argv
const [A, B] = [a, b].map((f) => JSON.parse(fs.readFileSync(f, 'utf8')))
const LIMIT = Number(px)
const short = (k) => k.split('>').slice(-3).join(' > ')
console.log(`${A.agent.match(/Chrome\/[\d.]+/)?.[0]} against ${B.agent.match(/Chrome\/[\d.]+/)?.[0]}, «${A.lang}»`)
let differ = 0
for (const page of new Set([...Object.keys(A.pages), ...Object.keys(B.pages)])) {
  const [x, y] = [A.pages[page], B.pages[page]]
  if (!x || !y) { console.log(`${page}: only on ${x ? 'the first' : 'the second'}`); differ++; continue }
  const out = []
  const moved = new Set()
  const under = (k) => { for (let i = k.lastIndexOf('>'); i > 0; i = k.lastIndexOf('>', i - 1)) if (moved.has(k.slice(0, i))) return true; return false }
  for (const k of Object.keys(y.boxes).sort((p, q) => p.split('>').length - q.split('>').length)) {
    const [m, n] = [x.boxes[k], y.boxes[k]]
    if (!m) { if (!under(k)) (moved.add(k), out.push([n[2] * n[3], `  only on the second: ${short(k)} ${n.join(' ')}`])); continue }
    const d = [m[0] - n[0], m[2] - n[2], m[3] - n[3]]
    if (d.every((v) => Math.abs(v) <= LIMIT) || under(k)) continue
    moved.add(k)
    out.push([Math.max(...d.map(Math.abs)) * 1000, `  ${short(k)}: from the side ${m[0]} against ${n[0]}, wide ${m[2]} against ${n[2]}, high ${m[3]} against ${n[3]}`])
  }
  for (const k of Object.keys(x.boxes)) if (!(k in y.boxes) && !under(k)) (moved.add(k), out.push([x.boxes[k][2] * x.boxes[k][3], `  only on the first: ${short(k)} ${x.boxes[k].join(' ')}`]))
  if (x.letters !== y.letters || out.length) differ++
  console.log(`${page}: ${out.length ? `${out.length} pieces differ` : 'the same'}, letters ${x.letters} and ${y.letters}`)
  for (const [, l] of out.sort((p, q) => q[0] - p[0]).slice(0, Number(most))) console.log(l)
}
console.log(`${differ} pages with a difference`)
