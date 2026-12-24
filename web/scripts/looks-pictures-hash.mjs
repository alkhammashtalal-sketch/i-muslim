// The pictures of «التصاميم الجاهزة» (web/public/looks/<look>-<dir>-day.webp, Talal 16 Dec §1) and the frames of their
// words (pictures.json) are drawn from the home's own code. This is the fingerprint of every file that draws a look's
// ground or places its words: the home's code (web/src/v2/home, but the previews' own files, which show the pictures
// and draw nothing of the page), the shared parts it draws with (the shell's styles and fonts, the ornaments, the brand
// marks, the ink centring), and the pictures it lays (web/public/art, the sky's clouds and grounds). It is kept in
// pictures.json when they are drawn; the unit suite (worker/test/crash-talal1216.test.ts) and the memory gate
// (scripts/ios-memory-gate.sh) refuse pictures drawn from other code, so a changed look is never shown by an old one.
//   node web/scripts/looks-pictures-hash.mjs           # prints the fingerprint
//   node web/scripts/looks-pictures-hash.mjs --check   # exit 1 if pictures.json was drawn from other code
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HOME = path.join(WEB, 'src/v2/home')
export const MANIFEST = path.join(HOME, 'builder/pictures.json')
/** What a look's ground is drawn from: folders (all their files) and single files, from web/. */
export const GROUND = [
  'src/v2/home',
  'src/styles',
  'src/v2/ink-centre.ts',
  'src/v2/ink-nudge.ts',
  'src/v2/ink-room.ts',
  'src/v2/use-ink.ts',
  'src/components/BrandMarks.tsx',
  'src/components/bleed.ts',
  'src/components/Ornaments.tsx',
  'src/components/Composer.tsx',
  // what the home's sections draw from the day's screens and the cards (Screen.tsx brings today.css)
  'src/v2/daily/today.css',
  'src/v2/daily/icons.tsx',
  'src/v2/daily/names',
  'src/v2/cards/cards.css',
  'src/main.tsx',
  'index.html',
  'public/art',
  'public/sky',
]
/** The previews' own files and what only the settings show: they draw nothing of a page. */
const NOT_DRAWN = new Set(
  [MANIFEST, ...['Thumbs.tsx', 'thumbs.css', 'thumb-text.tsx'].map((f) => path.join(HOME, 'builder', f)), ...['LookSettings.tsx', 'look-settings.css'].map((f) => path.join(HOME, 'sky', f))],
)
// The welcome's flower arch (its paintings, chain, cream, edge and sky: B8 and welcome-island-140) is drawn by the
// welcome page alone, never by a look's ground.
const isNotDrawn = (p) => NOT_DRAWN.has(p) || /[\\/]sky[\\/]thumb-[^\\/]+\.webp$/.test(p) || /[\\/]art[\\/]welcome-flower(-[a-z]+)?\.webp$/.test(p)

export function groundFiles() {
  const files = []
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (!isNotDrawn(p)) files.push(p)
    }
  }
  for (const g of GROUND) {
    const p = path.join(WEB, g)
    if (!fs.existsSync(p)) continue
    if (fs.statSync(p).isDirectory()) walk(p)
    else files.push(p)
  }
  return files.sort()
}

/** `alter(rel, bytes)`: for the tests, the bytes a file would have (a change to it must change the fingerprint). */
export function sourcesHash(alter = (rel, b) => b) {
  const h = crypto.createHash('sha256')
  for (const f of groundFiles()) {
    const rel = path.relative(WEB, f).split(path.sep).join('/')
    h.update(rel).update('\0').update(alter(rel, fs.readFileSync(f))).update('\0')
  }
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
