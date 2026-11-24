// The real horizon for «السماء» (add-on 0072-add247 §2.2): three depth layers of the skyline seen from one point on the
// plain north-east of Makkah, computed from SRTM 1-arc-second elevation (NASA/USGS, public domain; USGS asks for the
// credit «SRTM data courtesy of the U.S. Geological Survey»), and written to web/src/v2/home/sky/engine/horizon-srtm.json.
//
//   curl -O https://s3.amazonaws.com/elevation-tiles-prod/skadi/N21/N21E039.hgt.gz   (and N21E040; gunzip both)
//   node scripts/sky/horizon-srtm.mjs <dir with the .hgt tiles>
//
// For each azimuth (0.25° steps over AZ0..AZ1) and each depth band, the highest elevation angle of the terrain in that
// band (Earth's curvature and standard refraction, k = 0.13), from an eye 2 m over the ground. Painted far to near, the
// bands occlude each other as the land does. Angles in hundredths of a degree.
import fs from 'node:fs'
import path from 'node:path'

const dir = process.argv[2]
if (!dir) throw new Error('usage: node scripts/sky/horizon-srtm.mjs <dir with N21E039.hgt and N21E040.hgt>')
export const VIEW = { lat: 21.5, lng: 39.95, eye: 2 }
const AZ0 = 30, AZ1 = 150, STEP = 0.25
const BANDS = [
  ['far', 18_000, 95_000],
  ['mid', 5_000, 18_000],
  ['near', 200, 5_000],
]
const N = 3601
const tiles = {}
const tile = (la, lo) => {
  const k = `N${la}E${String(lo).padStart(3, '0')}`
  if (!(k in tiles)) tiles[k] = fs.existsSync(path.join(dir, k + '.hgt')) ? fs.readFileSync(path.join(dir, k + '.hgt')) : null
  return tiles[k]
}
function elev(lat, lng) {
  const la = Math.floor(lat), lo = Math.floor(lng), b = tile(la, lo)
  if (!b) return NaN
  const fy = (la + 1 - lat) * (N - 1), fx = (lng - lo) * (N - 1)
  const y = Math.floor(fy), x = Math.floor(fx), ty = fy - y, tx = fx - x
  const v = (yy, xx) => b.readInt16BE(2 * (Math.min(N - 1, yy) * N + Math.min(N - 1, xx)))
  return (v(y, x) * (1 - tx) + v(y, x + 1) * tx) * (1 - ty) + (v(y + 1, x) * (1 - tx) + v(y + 1, x + 1) * tx) * ty
}
const R = 6_371_000, K = 0.13
const h0 = elev(VIEW.lat, VIEW.lng) + VIEW.eye
const layers = Object.fromEntries(BANDS.map(([n]) => [n, []]))
for (let az = AZ0; az <= AZ1 + 1e-9; az += STEP) {
  const a = (az * Math.PI) / 180
  for (const [name, d0, d1] of BANDS) {
    let best = -90
    for (let d = d0; d < d1; d += Math.max(20, d * 0.003)) {
      const lat = VIEW.lat + ((d * Math.cos(a)) / R) * (180 / Math.PI)
      const lng = VIEW.lng + ((d * Math.sin(a)) / (R * Math.cos((VIEW.lat * Math.PI) / 180))) * (180 / Math.PI)
      const h = elev(lat, lng)
      if (!Number.isFinite(h) || h < -500) continue
      const ang = (Math.atan2(h - ((d * d) / (2 * R)) * (1 - K) - h0, d) * 180) / Math.PI
      if (ang > best) best = ang
    }
    layers[name].push(Math.round(best * 100))
  }
}
const out = {
  source: 'SRTM 1 arc-second (NASA/USGS, public domain), via the AWS Open Data terrain tiles (skadi N21E039, N21E040)',
  credit: 'SRTM data courtesy of the U.S. Geological Survey',
  view: VIEW,
  az0: AZ0,
  step: STEP,
  unit: '0.01 degree of elevation angle',
  ...layers,
}
const file = new URL('../../web/src/v2/home/sky/engine/horizon-srtm.json', import.meta.url)
fs.writeFileSync(file, JSON.stringify(out) + '\n')
console.log('h0', h0.toFixed(1), 'm; points', layers.far.length, '→', file.pathname)
for (const n of ['far', 'mid', 'near']) console.log(n, 'min', Math.min(...layers[n]) / 100, 'max', Math.max(...layers[n]) / 100)
