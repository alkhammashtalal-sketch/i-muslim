// The date card's sky without asking where the visitor is (add-on 0072-add89 §1): for each IANA time zone, the city the
// zone is named after (Asia/Riyadh → Riyadh, Asia/Karachi → Karachi), else the zone's most populous city, in the app's
// own GeoNames list (data/processed/cities.json, CC BY 4.0, docs/COMPONENTS.csv), its latitude and
// longitude to one decimal (about 10 km). The visitor's zone (Intl) picks the row; a zone not listed gets no sky, as
// in the app when there is no place. Nothing about the visitor leaves the browser.
//   node site/scripts/make-zones.mjs [path/to/cities.json]   → site/live/zones.json
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const src = process.argv[2] ?? path.join(ROOT, 'data/processed/cities.json')
/** Rows: [name, arabicName, lat, lng, countryCode, timeZone, population]. */
const rows = JSON.parse(fs.readFileSync(src, 'utf8'))
const best = new Map()
const named = new Map()
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
for (const r of rows) {
  const [name, , lat, lng, , tz, pop] = r
  if (typeof tz !== 'string' || !Number.isFinite(lat) || !Number.isFinite(lng)) continue
  const cur = best.get(tz)
  if (!cur || (pop ?? 0) > cur.pop) best.set(tz, { lat, lng, pop: pop ?? 0 })
  // The zone's own city: its last part, «_» for a space (America/New_York → New York).
  const own = norm(tz.split('/').pop().replace(/_/g, ' '))
  const n = named.get(tz)
  if (typeof name === 'string' && norm(name) === own && (!n || (pop ?? 0) > n.pop)) named.set(tz, { lat, lng, pop: pop ?? 0 })
}
for (const [tz, c] of named) best.set(tz, c)
const r1 = (n) => Math.round(n * 10) / 10
const out = Object.fromEntries([...best.keys()].sort().map((tz) => [tz, [r1(best.get(tz).lat), r1(best.get(tz).lng)]]))
const file = path.join(ROOT, 'site/live/zones.json')
fs.writeFileSync(file, JSON.stringify(out) + '\n')
console.log(`${Object.keys(out).length} zones → ${path.relative(ROOT, file)} (${fs.statSync(file).size} bytes)`)
