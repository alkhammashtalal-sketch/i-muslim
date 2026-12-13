// Contact sheets of the polish's shots (relay/w1/topics/design-audit-1.md G1; e2e/polish-g1.spec.ts SHOTS=<dir>): one
// sheet per defect folder (and per width where asked), each scene a card with its states side by side (before | after,
// or now | 8a | 8b), its name over it. Drawn by the browser the specs use (Chrome), no library: an HTML page of the shots,
// shot whole.
//   node web/scripts/polish-g1-sheets.mjs <shots dir> <out dir> [zoom folder…]
// A zoom folder's shots (the sheet's corners) are drawn three times their size, pixel for pixel.
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const [src, out, ...zoomed] = process.argv.slice(2)
const ORDER = ['before', 'after', 'now', '8a', '8b', '9a', '9b']
const LABEL = { before: 'قبل', after: 'بعد', now: 'الآن', '8a': 'البديل أ: ظل ناعم جدًا', '8b': 'البديل ب: لوحة نصف شفافة', '9a': 'البديل أ: طبقات بضباب وتدرّج', '9b': 'البديل ب: بلا جبال' }
fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ deviceScaleFactor: 1 })
try {
  for (const d of fs.readdirSync(src, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
    const files = fs.readdirSync(path.join(src, d)).filter((f) => f.endsWith('.png'))
    const zoom = zoomed.includes(d) ? 3 : 1
    // the widths in the names (…-390-… / …-320-…): one sheet each when the folder has both
    const widths = [...new Set(files.map((f) => f.match(/-(390|320)(?:-|\.png)/)?.[1]).filter(Boolean))]
    for (const w of widths.length > 1 ? widths : [null]) {
      const mine = files.filter((f) => !w || f.includes(`-${w}`))
      const scenes = new Map()
      for (const f of mine) {
        const tag = ORDER.find((t) => f.startsWith(`${t}-`))
        if (!tag) continue
        const key = f.slice(tag.length + 1, -4)
        if (!scenes.has(key)) scenes.set(key, {})
        scenes.get(key)[tag] = f
      }
      const cards = [...scenes.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, states]) => {
          const cells = ORDER.filter((t) => states[t])
            .map((t) => {
              const file = path.join(src, d, states[t])
              const b64 = fs.readFileSync(file).toString('base64')
              return `<figure><figcaption>${LABEL[t]}</figcaption><img data-z="${zoom}" src="data:image/png;base64,${b64}"></figure>`
            })
            .join('')
          return `<section><h2 dir="ltr">${key}</h2><div class="row">${cells}</div></section>`
        })
        .join('')
      const name = `${d}${w ? `-${w}` : ''}`
      await page.setViewportSize({ width: 1600, height: 900 })
      await page.setContent(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>
        body{margin:0;padding:24px;background:#efe9dc;font:14px/1.4 -apple-system,'IBM Plex Sans Arabic',sans-serif;color:#1d1914}
        h1{font-size:22px;margin:0 0 16px} .grid{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start}
        section{background:#fff;border:1px solid #d8ccb0;border-radius:10px;padding:10px} h2{font-size:12px;margin:0 0 6px;color:#555;font-weight:600}
        .row{display:flex;gap:8px;align-items:flex-start} figure{margin:0} figcaption{font-size:12px;margin-bottom:4px;color:#1e3a6b;font-weight:600}
        img{display:block;border:1px solid #ccc;image-rendering:pixelated}
      </style><h1 dir="ltr">${name}</h1><div class="grid">${cards}</div>
      <script>for (const i of document.images) i.onload = () => { const z = +i.dataset.z; const s = z > 1 ? z / 2 : 0.5; i.style.width = (i.naturalWidth * s) + 'px' }</script></html>`)
      await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.style.width))
      await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true })
      console.log(`${name}.png: ${scenes.size} scenes`)
    }
  }
} finally {
  await browser.close()
}
