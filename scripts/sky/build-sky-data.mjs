// «سماء» options (relay/w1/0072-talal-sky-options.md): the star data the sky draws, built once from published,
// licensed sources into web/public/sky/ (fetched by the app only when an option is chosen).
//   node scripts/sky/build-sky-data.mjs <hygdata_v41.csv> <d3c-dir> [outDir]
// <d3c-dir> holds d3-celestial 0.7.35's data files (BSD-3-Clause, Olaf Frohn): starnames.json, constellations.json,
// constellations.lines.json (cdn.jsdelivr.net/npm/d3-celestial@0.7.35/data/).
//
// - stars.json (V ≤ 5.5) and stars-deep.json (5.5 < V ≤ 7.0): from the HYG database v4.1 (astronexus, CC BY-SA 4.0;
//   positions J2000 and magnitudes from Hipparcos, colour B−V, constellation, distance in parsecs). Columnar arrays.
// - names.json: per HIP, the IAU name (HYG's `proper`, the IAU WGSN list) and the Arabic name of d3-celestial's
//   starnames.json `ar`, copied as they are (only the invisible direction marks U+200E/U+200F removed). No name is made.
// - constellations.json: d3-celestial's figure lines and each constellation's names (IAU Latin, English, Arabic) and
//   label point, as they are.
import fs from 'node:fs'
import path from 'node:path'

const [hygPath, d3cDir, outArg] = process.argv.slice(2)
if (!hygPath || !d3cDir) throw new Error('usage: build-sky-data.mjs <hygdata_v41.csv> <d3c-dir> [outDir]')
const out = path.resolve(outArg ?? path.join(import.meta.dirname, '../../web/public/sky'))
fs.mkdirSync(out, { recursive: true })

function parseCsv(text) {
  const rows = []
  let row = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++
      else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',') row.push(cell), (cell = '')
    else if (c === '\n') row.push(cell), rows.push(row), (row = []), (cell = '')
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) row.push(cell), rows.push(row)
  return rows
}
const rows = parseCsv(fs.readFileSync(hygPath, 'utf8'))
const head = rows.shift()
const col = Object.fromEntries(head.map((h, i) => [h, i]))
const r3 = (x) => Math.round(x * 1000) / 1000
const r2 = (x) => Math.round(x * 100) / 100

const CONS = []
const conIdx = (c) => {
  let k = CONS.indexOf(c)
  if (k < 0) (k = CONS.length), CONS.push(c)
  return k
}
function columnar(list) {
  const o = { hip: [], ra: [], de: [], mag: [], bv: [], con: [], dist: [] }
  for (const s of list) {
    o.hip.push(s.hip); o.ra.push(s.ra); o.de.push(s.de); o.mag.push(s.mag); o.bv.push(s.bv); o.con.push(conIdx(s.con)); o.dist.push(s.dist)
  }
  return o
}
const base = [], deep = [], proper = new Map()
for (const r of rows) {
  if (r.length < head.length) continue
  const hip = Number(r[col.hip])
  const mag = Number(r[col.mag])
  if (!hip || !Number.isFinite(mag) || r[col.proper] === 'Sol') continue
  if (mag > 7.0) continue
  const dist = Number(r[col.dist])
  const s = {
    hip,
    ra: r3(Number(r[col.ra]) * 15), // hours → degrees, J2000
    de: r3(Number(r[col.dec])),
    mag: r2(mag),
    bv: r[col.ci] === '' ? null : r2(Number(r[col.ci])),
    con: r[col.con] || '',
    // HYG writes 100000 pc for «no reliable parallax»: kept as unknown (-1)
    dist: Number.isFinite(dist) && dist > 0 && dist < 100000 ? Math.round(dist * 10) / 10 : -1,
  }
  if (r[col.proper]) proper.set(hip, r[col.proper])
  ;(mag <= 5.5 ? base : deep).push(s)
}
base.sort((a, b) => a.mag - b.mag)
deep.sort((a, b) => a.mag - b.mag)

const source = {
  stars: 'HYG database v4.1, astronexus (github.com/astronexus/HYG-Database), CC BY-SA 4.0; positions J2000, magnitudes and B−V from Hipparcos',
}
fs.writeFileSync(path.join(out, 'stars.json'), JSON.stringify({ source: source.stars, limit: 5.5, cons: CONS, ...columnar(base) }))
fs.writeFileSync(path.join(out, 'stars-deep.json'), JSON.stringify({ source: source.stars, limit: 7.0, cons: CONS, ...columnar(deep) }))

const strip = (s) => (s ?? '').replace(/[‎‏]/g, '').trim()
const sn = JSON.parse(fs.readFileSync(path.join(d3cDir, 'starnames.json'), 'utf8'))
const names = {}
for (const s of [...base, ...deep]) {
  const iau = proper.get(s.hip) ?? ''
  const ar = strip(sn[String(s.hip)]?.ar)
  const bayer = strip(sn[String(s.hip)]?.bayer)
  if (iau || ar || bayer) names[s.hip] = { iau, ar, bayer }
}
fs.writeFileSync(
  path.join(out, 'names.json'),
  JSON.stringify({
    source: {
      iau: 'IAU names (WGSN) as in the HYG database v4.1, CC BY-SA 4.0',
      ar: 'd3-celestial 0.7.35, data/starnames.json, field «ar», © 2015 Olaf Frohn, BSD-3-Clause',
    },
    names,
  }),
)

const cons = JSON.parse(fs.readFileSync(path.join(d3cDir, 'constellations.json'), 'utf8'))
const lines = JSON.parse(fs.readFileSync(path.join(d3cDir, 'constellations.lines.json'), 'utf8'))
const C = {}
for (const f of cons.features) {
  const p = f.properties
  C[f.id] = { la: p.name, en: p.en, ar: strip(p.ar), fr: p.fr, es: p.es, tr: p.tr, hi: p.hi, rank: Number(p.rank), at: f.geometry.coordinates.map(r3) }
}
const L = lines.features.map((f) => ({ id: f.id, rank: Number(f.properties.rank), lines: f.geometry.coordinates.map((ln) => ln.map(([a, d]) => [r3(a), r3(d)])) }))
fs.writeFileSync(
  path.join(out, 'constellations.json'),
  JSON.stringify({ source: 'd3-celestial 0.7.35, data/constellations.json and constellations.lines.json, © 2015 Olaf Frohn, BSD-3-Clause', names: C, lines: L }),
)
const size = (f) => (fs.statSync(path.join(out, f)).size / 1024).toFixed(0) + ' KB'
console.log(`stars ${base.length} (${size('stars.json')}), deep ${deep.length} (${size('stars-deep.json')}), names ${Object.keys(names).length} (${size('names.json')}), constellations ${L.length} (${size('constellations.json')})`)
