// The pictures of «التصاميم الجاهزة» (web/public/looks/<lang>/<look>.webp, Talal 16 Dec §1.2 option (c)) are drawn from
// the home's own code. This is the fingerprint of that code (every file of web/src/v2/home but the previews' own, which
// show the pictures and draw nothing of the page: pictures.json, Thumbs.tsx, thumbs.css, look-pictures.ts), kept in pictures.json when they are drawn; scripts/ios-memory-gate.sh refuses a build whose pictures were drawn
// from other code, so a changed look is never shown by an old picture.
//   node web/scripts/looks-pictures-hash.mjs           # prints the fingerprint
//   node web/scripts/looks-pictures-hash.mjs --check   # exit 1 if pictures.json was drawn from other code
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HOME = path.join(WEB, 'src/v2/home')
export const MANIFEST = path.join(HOME, 'builder/pictures.json')
const NOT_DRAWN = new Set([MANIFEST, ...['Thumbs.tsx', 'thumbs.css', 'look-pictures.ts'].map((f) => path.join(HOME, 'builder', f))])

export function sourcesHash() {
  const files = []
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (!NOT_DRAWN.has(p)) files.push(p)
    }
  }
  walk(HOME)
  const h = crypto.createHash('sha256')
  for (const f of files.sort()) h.update(path.relative(WEB, f)).update('\0').update(fs.readFileSync(f)).update('\0')
  return h.digest('hex').slice(0, 16)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const now = sourcesHash()
  if (process.argv.includes('--check')) {
    const kept = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).sources
    if (kept !== now) {
      console.error(`looks-pictures: the pictures were drawn from other code (${kept}, now ${now}); draw them again: BASE_URL=… npx tsx web/scripts/looks-pictures.ts`)
      process.exit(1)
    }
    console.log(`looks-pictures: drawn from this code (${now})`)
  } else console.log(now)
}
