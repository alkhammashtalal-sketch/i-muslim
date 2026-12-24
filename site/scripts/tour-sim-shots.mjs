// The tour's screens that come from the iPhone simulator, not from the browser (add-on 0072-add277 §1.1 and Talal's
// answer (6) of 3 Dec 09:43: the widgets by real pictures, not boards): each picture whole, scaled and cut, nothing
// drawn on it. Two sources:
//   --raw <dir>      the store pictures' raw shots of 1.3.1 (build 34, iPhone 16 Pro Max, 1320 × 2868; the store
//                    agent's run131.sh, relay/w1/0072-store/screenshots/1.3.1/README.md), one folder per language:
//                    10-ask.png («اسأل») and 02-mushaf.png (the Madinah Mushaf's page). The iPhone's status bar is cut
//                    (the site's phone draws its own), the rest scaled to 860 px wide → img/s/<lang>-{ask,mushaf}.webp
//   --widgets <dir>  the home screen with the app's widgets on the iPhone simulator (add-on 0072-add279 §1, the fix
//                    build that 1.3.3 ships; relay/w1/0072-review-queue/adhkar279/shots/after/): whole, with its own
//                    status bar, 860 px wide → img/s/ar-widgets-{1,2,3}.webp
//   node site/scripts/tour-sim-shots.mjs --raw <dir> --widgets <dir>
// Encoded by Playwright's Chrome (a web slot, CLAUDE.md §12).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = path.join(ROOT, 'site/public')
const require = createRequire(path.join(ROOT, 'web/package.json'))
const { chromium } = require('playwright')
const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null)
const RAW = arg('--raw')
const WIDGETS = arg('--widgets')
/** The widget pictures, in the tour's order: the sun's path and the times (dark), the adhkar by section (light), the
 *  day, the next prayer, the ayah and the hadith of the day (dark). */
export const WIDGET_SHOTS = ['all-dark/p16.png', 'light/p12.png', 'all-dark/p11.png']
const W = 860
/** The iPhone 16 Pro Max's screen is 440 pt wide; the site's phone 430. Its status bar's 54 site px are 54 × 440/430 pt. */
const CUT_PT = (54 * 440) / 430

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
async function encode(file, cutPt) {
  const png = fs.readFileSync(file).toString('base64')
  return page.evaluate(
    async ({ png, cutPt, W }) => {
      const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const pt = bmp.width / 440 > 2.5 ? 3 : bmp.width / 402 > 2.5 ? 3 : 2
      const cut = Math.round(cutPt * pt)
      const sh = bmp.height - cut
      const H = Math.round((sh * W) / bmp.width)
      const small = await createImageBitmap(bmp, 0, cut, bmp.width, sh, { resizeWidth: W, resizeHeight: H, resizeQuality: 'high' })
      const c = new OffscreenCanvas(W, H)
      const x = c.getContext('2d')
      x.drawImage(small, 0, 0)
      const d = x.getImageData(W / 2, 2, 1, 1).data
      const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.86 })
      const buf = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
      return { b64: btoa(s), h: H / 2, top: '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('') }
    },
    { png, cutPt, W },
  )
}
const META = {}
try {
  if (RAW)
    for (const lang of fs.readdirSync(RAW).filter((d) => /^[a-z]{2,3}$/.test(d)).sort())
      for (const [name, file] of [['ask', '10-ask.png'], ['mushaf', '02-mushaf.png']]) {
        const f = path.join(RAW, lang, file)
        if (!fs.existsSync(f)) continue
        const r = await encode(f, CUT_PT)
        fs.writeFileSync(path.join(PUBLIC, 'img/s', `${lang}-${name}.webp`), Buffer.from(r.b64, 'base64'))
        META[`${lang}-${name}`] = { h: Math.round(r.h), top: r.top }
        console.log(lang, name, Math.round(r.h))
      }
  if (WIDGETS)
    for (const [i, rel] of WIDGET_SHOTS.entries()) {
      const r = await encode(path.join(WIDGETS, rel), 0)
      fs.writeFileSync(path.join(PUBLIC, 'img/s', `ar-widgets-${i + 1}.webp`), Buffer.from(r.b64, 'base64'))
      META[`ar-widgets-${i + 1}`] = { h: Math.round(r.h), top: r.top }
      console.log('widgets', i + 1, rel)
    }
} finally {
  await browser.close()
}
const p = path.join(PUBLIC, 'app.js')
const lines = fs.readFileSync(p, 'utf8').split('\n')
const mi = lines.findIndex((l) => l.startsWith('var META = '))
lines[mi] = 'var META = ' + JSON.stringify({ ...JSON.parse(lines[mi].slice(11).replace(/;\s*$/, '')), ...META }) + ';'
fs.writeFileSync(p, lines.join('\n'))
