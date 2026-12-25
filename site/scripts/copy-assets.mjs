// The site's binary files, copied unchanged from the app (reply 0033 §ج): the interface font, which also sets the name
// beside the icon (reply 0037 §4.3: no Amiri on the site), from the @fontsource package the app already self-hosts
// (SIL OFL 1.1, its licence text beside it), and the app icon from web/public/icons. Nothing is drawn, re-encoded or resized (add-on 15). Run after `npm ci` in web/:
//   node site/scripts/copy-assets.mjs
// worker/test/site.test.ts checks that every copy is byte-identical to its source.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const FS = path.join(ROOT, 'web/node_modules/@fontsource')
const OUT = path.join(ROOT, 'site/public')

/** [source relative to the repository, destination relative to site/public] */
export const COPIES = [
  ...['400', '600', '700'].flatMap((w) =>
    ['arabic', 'latin'].map((sub) => [
      `web/node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-${sub}-${w}-normal.woff2`,
      `fonts/ibm-plex-sans-arabic-${sub}-${w}-normal.woff2`,
    ]),
  ),
  ['web/node_modules/@fontsource/ibm-plex-sans-arabic/LICENSE', 'fonts/LICENSE-ibm-plex-sans-arabic.txt'],
  // The site's icons are no longer copies of the app's (add-on 0072-add285, Talal 4 Dec 23:25): assets/icon-192.png,
  // icon-512.png, apple-touch-icon.png and favicon-32/48.png are the simplified mark of og285, pinned by site.test.ts.
  // The live date card (add-on 0072-add89 §1, site/live/): the painting and the sky's two masks at the app's own /art/
  // paths, so the app's sky.css and home.css rules work unchanged, and the shamsa's day in Amiri Bold (OFL, its
  // licence beside it), the Arabic subset the app self-hosts.
  ['web/public/art/card-date-B4.webp', 'art/card-date-B4.webp'],
  ['web/public/art/sky-lapis-mask.png', 'art/sky-lapis-mask.png'],
  ['web/public/art/sky-gold-mask.png', 'art/sky-gold-mask.png'],
  ['web/node_modules/@fontsource/amiri/files/amiri-arabic-700-normal.woff2', 'fonts/amiri-arabic-700-normal.woff2'],
  ['web/node_modules/@fontsource/amiri/LICENSE', 'fonts/LICENSE-amiri.txt'],
  // The live «اسم الله لليوم» (add-on 0072-add89 §2): the name card's paper, sky and shamsa at the app's /art/ paths,
  // and Amiri Regular for its ayah and quotes; loaded only when the card is built near the screen.
  // (paper3x.webp and lapis3x.webp since all-pages-1224 §2: name-card.css names them, so the next build of live.css asks for
  // them; the two before them stay while the built live.css still names them)
  ['web/public/art/paper.png', 'art/paper.png'],
  ['web/public/art/sky-lapis.png', 'art/sky-lapis.png'],
  ['web/public/art/paper3x.webp', 'art/paper3x.webp'],
  ['web/public/art/lapis3x.webp', 'art/lapis3x.webp'],
  ['web/public/art/medallion.png', 'art/medallion.png'],
  ['web/node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff2', 'fonts/amiri-arabic-400-normal.woff2'],
]

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!fs.existsSync(FS)) {
    console.error('web/node_modules/@fontsource is missing: run `npm ci` in web/ first.')
    process.exit(1)
  }
  for (const [from, to] of COPIES) {
    const dest = path.join(OUT, to)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.copyFileSync(path.join(ROOT, from), dest)
    console.log(`${to}  ${fs.statSync(dest).size} bytes`)
  }
}
