// The launch screen's image (reply 0061): the welcome page itself as it is first drawn, the painting with «مسلم» and
// Talal's two marks, without what changes with the language (the tagline, the pill, «ابدأ»). Drawn by WebKit, the
// iPhone's engine, on a preview of next (never the live link), at the painting's own size, 1320 × 2857 (the 3× of
// 440 × 952.33), so the painting's pixels stay its own; then checked in the same page: every pixel outside «مسلم» and
// the marks is the painting's (/art/welcome-B5.webp since add-on 0072-add257), or nothing is written.
// Since add257 the reference under the ring, the pill and «ابدأ» are what is left out (the tagline is gone), and the
// island's rim (drawn only in the app, on the Dynamic Island phones).
// The premium welcome (relay/w1/topics/welcome-premium.md): the painting is the page's own (.wl-paint, welcome-premium
// by default, B5 with VITE_WELCOME_DESIGN=b5), and the gilded cloud with its ayah is drawn from the first frame, so it is
// in the image too: its box is left out of the check with «مسلم» and the marks.
// Drawn with the app's own Content-Security-Policy in force (style-src 'self', the native build's <meta>), never bypassed:
// bypassed, the image hid the iPhone's launch jump (B7, 13 December 2026: the CSP refused AyahCloud's style="" write, so
// the ayah stayed where it was measured, 3.5–7.3 px low). What is left out is hidden by a stylesheet of the page's own
// origin (routed here), which the CSP allows, not by an inline <style>, which it refuses.
// B8, the flower arch (relay/w1/topics/welcome-flower-arch.md item 7; VITE_WELCOME_DESIGN=flower): two tops for one
// launch image set, by the screen's scale (Assets.xcassets picks it): @3x the chain painting (every iPhone with an island
// or a notch but the XR and the 11 is 3×; there the cutout hides the chain's top, and the page under it hangs the same
// chain from it), @2x the rosette painting (the SE, every iPad, and the XR and the 11, whose notch hides the rosette).
// `--top chain|rosette` draws that top (?wltop=, a browser's choice) and `--out` names the file; the chain's sprite is
// left out of the check with the words (its pixels are the chain painting's own, not the base painting's).
//   node web/scripts/launch-image.mjs <https preview> [--top chain|rosette] [--out <png>]
//   (WebKit wants https here: wr.sh dev --env next --local-protocol https)
import fs from 'node:fs'
import path from 'node:path'
import { webkit } from '@playwright/test'

const BASE = process.argv[2]
if (!BASE || /workers\.dev/.test(BASE)) throw new Error('launch-image: a preview of next, never the live link')
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null }
const TOP = arg('--top')
if (TOP && !['chain', 'rosette'].includes(TOP)) throw new Error('launch-image: --top chain or rosette')
const OUT = arg('--out') ? path.resolve(arg('--out')) : path.resolve(import.meta.dirname, '../ios/App/App/Assets.xcassets/LaunchWelcomeFull.imageset/launch-welcome@3x.png')

const browser = await webkit.launch()
const ctx = await browser.newContext({ viewport: { width: 1320, height: 2857 }, deviceScaleFactor: 1, serviceWorkers: 'block', ignoreHTTPSErrors: true })
const page = await ctx.newPage()
const refused = []
page.on('console', (m) => { if (/Refused to apply|Content Security Policy/.test(m.text())) refused.push(m.text()) })
const HIDE = '.wl-ref, .wl-lang, .wl-start, .wl-isle { visibility: hidden !important; }'
await page.route('**/__launch-image-hide.css', (r) => r.fulfill({ contentType: 'text/css', body: HIDE }))
await page.goto(`${BASE}/?lang=ar${TOP ? `&wltop=${TOP}` : ''}`, { waitUntil: 'domcontentloaded' })
const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
if (!/style-src 'self'/.test(csp ?? '')) throw new Error('launch-image: draw it from build:native, its CSP in force')
await page.addStyleTag({ url: `${BASE}/__launch-image-hide.css` })
await page.locator('.wl-drawn').waitFor()
if (TOP && (await page.locator('.wl').getAttribute('data-top')) !== TOP) throw new Error(`launch-image: the page did not draw the ${TOP} top (a flower build?)`)
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(500)
if (refused.length) throw new Error(`launch-image: the CSP refused the page's own styles: ${refused[0]}`)
if (await page.locator('.wl-ref').evaluate((el) => getComputedStyle(el).visibility) !== 'hidden') throw new Error('launch-image: the routed stylesheet did not apply')
// the ayah where React put it (its measured move), never the measuring state the CSP once left behind
if (!/^translate\(calc\(-50% [+-] [\d.]+px\), calc\(-50% [+-] [\d.]+px\)\)$/.test(await page.locator('.wl-ayah').evaluate((el) => el.style.transform))) throw new Error('launch-image: the ayah is not where AyahCloud put it')
const png = await page.screenshot({ animations: 'disabled' })
// The painting's pixels, outside the boxes of «مسلم» and the marks, against the file itself: round the word half its
// size (the meem's tail goes below its line), round each mark a few pixels.
const outside = await page.evaluate(async (data) => {
  const load = (src) => new Promise((ok, no) => Object.assign(new Image(), { onload() { ok(this) }, onerror: no, src }))
  const pixels = (img) => {
    const c = Object.assign(document.createElement('canvas'), { width: 1320, height: 2857 })
    const g = c.getContext('2d')
    g.drawImage(img, 0, 0, 1320, 2857)
    return g.getImageData(0, 0, 1320, 2857).data
  }
  const a = pixels(await load(data))
  const b = pixels(await load(document.querySelector('.wl-paint').getAttribute('src')))
  const boxes = [...document.querySelectorAll('.wl-name, .wl-mark, .wl-cloud-svg, .wl-ayah, .wl-chain')].map((el) => {
    const r = el.getBoundingClientRect()
    const m = el.matches('.wl-name') ? parseFloat(getComputedStyle(el).fontSize) / 2 : 4
    return [r.left - m, r.top - m, r.right + m, r.bottom + m]
  })
  let n = 0
  for (let y = 0; y < 2857; y++)
    for (let x = 0; x < 1320; x++) {
      if (boxes.some(([l, t, r, bt]) => x >= l && x <= r && y >= t && y <= bt)) continue
      const i = (y * 1320 + x) * 4
      if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++
    }
  return n
}, `data:image/png;base64,${png.toString('base64')}`)
await browser.close()
if (outside) throw new Error(`launch-image: ${outside} pixels outside «مسلم», the cloud and the marks are not the painting's`)
fs.writeFileSync(OUT, png)
console.log(`launch-image: ${OUT} (1320 × 2857), the painting's own pixels outside «مسلم» and the marks`)
