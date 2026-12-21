// «مظهر يومك»'s previews (web/public/sky/thumb-*.webp) from the app itself (add-on 0072-add141 §3): the first screen of
// each look as the app draws it now, at night in Riyadh on a fixed clock (3 November 2026, 04:00), 390 px wide at 2x,
// its top 390×563 averaged down to 144×208 (each preview pixel the mean of the screen pixels it covers) and kept as
// lossless WebP. No drawing by hand: change the scene and run this again.
//   cd web && npx vite --port 5231 --strictPort   (another shell)
//   BASE_URL=http://localhost:5231 node ../scripts/sky/make-thumbs.mjs
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../web')
const { chromium } = createRequire(path.join(web, 'package.json'))('@playwright/test')
const BASE = process.env.BASE_URL ?? 'http://localhost:5231'
const OUT = process.env.OUT ?? path.join(web, 'public/sky')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const TW = 144, TH = 208, VW = 390

const browser = await chromium.launch({ channel: 'chrome' })
// «الأصلي» removed on 16 December (web/src/v2/home/sky/look.ts): its picture with it
for (const look of ['khalil', 'zaman', 'maghribi']) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar', colorScheme: 'light', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block', reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.clock.setFixedTime(new Date('2026-11-03T04:00:00+03:00'))
  await page.addInitScript(([look, place]) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('muslim.place.v1', JSON.stringify(place))
    const s = { lang: 'ar', content: 'ar', fontSize: 'md', simple: false }
    s.look = look
    localStorage.setItem('imuslim.settings.v1', JSON.stringify(s))
  }, [look, RIYADH])
  // nothing leaves the page (no weather: the approved sky with no temperature)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.goto(`${BASE}/?lang=ar`)
  await page.locator('.dt-nextline').first().waitFor({ timeout: 30_000 })
  await page.waitForFunction(() => { const c = document.querySelector('.sky-win'); return !!c && c.width > 300 }, null, { timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: VW, height: (VW * TH) / TW }, animations: 'disabled', scale: 'device' })
  const b64 = await page.evaluate(async ([src, TW, TH]) => {
    const img = new Image()
    img.src = `data:image/png;base64,${src}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.naturalWidth; c.height = img.naturalHeight
    const g = c.getContext('2d')
    g.drawImage(img, 0, 0)
    const { data: d, width: W, height: H } = g.getImageData(0, 0, c.width, c.height)
    // the area average: each preview pixel covers sx × sy screen pixels, partly at its edges
    const o = new ImageData(TW, TH), sx = W / TW, sy = H / TH
    for (let ty = 0; ty < TH; ty++)
      for (let tx = 0; tx < TW; tx++) {
        const x0 = tx * sx, x1 = x0 + sx, y0 = ty * sy, y1 = y0 + sy
        let r = 0, gg = 0, b = 0, a = 0, n = 0
        for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
          const wy = Math.min(y + 1, y1) - Math.max(y, y0)
          for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
            const w = wy * (Math.min(x + 1, x1) - Math.max(x, x0)), i = (y * W + x) * 4
            r += d[i] * w; gg += d[i + 1] * w; b += d[i + 2] * w; a += d[i + 3] * w; n += w
          }
        }
        const j = (ty * TW + tx) * 4
        o.data[j] = Math.round(r / n); o.data[j + 1] = Math.round(gg / n); o.data[j + 2] = Math.round(b / n); o.data[j + 3] = Math.round(a / n)
      }
    const t = document.createElement('canvas')
    t.width = TW; t.height = TH
    t.getContext('2d').putImageData(o, 0, 0)
    return t.toDataURL('image/webp', 1).split(',')[1]
  }, [png.toString('base64'), TW, TH])
  const buf = Buffer.from(b64, 'base64')
  const kind = buf.subarray(12, 16).toString('latin1')
  fs.writeFileSync(path.join(OUT, `thumb-${look}.webp`), buf)
  console.log(`thumb-${look}.webp ${TW}×${TH} ${kind} ${buf.length} bytes`)
  await ctx.close()
}
await browser.close()
