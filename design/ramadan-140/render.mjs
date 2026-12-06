// Renders the Ramadan 1.4.0 boards (boards.html) to PNG at 390 px × 3, day and night, Arabic and English, with the
// ink check of CLAUDE.md §8: each framed label is measured by its letters' pixels (a black-on-white pass of the same
// layout), moved by the difference between its frame's centre and its ink's, then measured again and reported.
// Usage (holding a web lock, see .claude/skills/heavy-locks):
//   WEB_DIR=/path/to/web/with/node_modules OUT=/path/to/boards node design/ramadan-140/render.mjs
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const WEB = process.env.WEB_DIR
const OUT = process.env.OUT
if (!WEB || !OUT) throw new Error('WEB_DIR and OUT are required')
const { webkit } = createRequire(join(WEB, 'package.json'))('playwright')
const FS = pathToFileURL(join(WEB, 'node_modules/@fontsource')).href
const ART = pathToFileURL(join(here, '../../web/public/art')).href
const PAGE = pathToFileURL(join(here, 'boards.html')).href
const SCALE = 3
const BOARDS = (process.env.BOARDS || 'suhoor-settings,suhoor-ring,ramadan-page,khatma-sheet,iftar-countdown,hijri-adjust,goals-first-row,rating').split(',')
const WIDE = new Set(['goals-first-row'])
mkdirSync(OUT, { recursive: true })

const browser = await webkit.launch()
const report = []
try {
  const ctx = await browser.newContext({ deviceScaleFactor: SCALE, viewport: { width: 390, height: 844 } })
  const decoder = await ctx.newPage()
  await decoder.setContent('<canvas id="c"></canvas>')
  /** The ink box of each frame in a black-on-white screenshot, in page pixels; null where the frame has no ink. */
  const inkOf = (png, frames) =>
    decoder.evaluate(
      async ({ b64, frames, scale }) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + b64
        await img.decode()
        const c = document.getElementById('c')
        c.width = img.width
        c.height = img.height
        const g = c.getContext('2d', { willReadFrequently: true })
        g.drawImage(img, 0, 0)
        return frames.map((f) => {
          const inset = 1
          const x0 = Math.max(0, Math.round((f.x + inset) * scale)), y0 = Math.max(0, Math.round((f.y + inset) * scale))
          const x1 = Math.min(img.width, Math.round((f.x + f.w - inset) * scale)), y1 = Math.min(img.height, Math.round((f.y + f.h - inset) * scale))
          if (x1 <= x0 || y1 <= y0) return null
          const d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data
          const w = x1 - x0
          let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1
          for (let i = 0; i < d.length; i += 4) {
            const v = (d[i] + d[i + 1] + d[i + 2]) / 3
            if (v < 160) {
              const p = i / 4, px = p % w, py = (p - px) / w
              if (px < minX) minX = px
              if (px > maxX) maxX = px
              if (py < minY) minY = py
              if (py > maxY) maxY = py
            }
          }
          if (maxX < 0) return null
          return { left: (x0 + minX) / scale, right: (x0 + maxX + 1) / scale, top: (y0 + minY) / scale, bottom: (y0 + maxY + 1) / scale }
        })
      },
      { b64: png.toString('base64'), frames, scale: SCALE },
    )

  for (const b of BOARDS)
    for (const lang of ['ar', 'en'])
      for (const t of ['day', 'night']) {
        const page = await ctx.newPage()
        await page.setViewportSize({ width: WIDE.has(b) ? 780 : 390, height: 300 })
        const url = `${PAGE}?b=${b}&lang=${lang}&t=${t}&fs=${encodeURIComponent(FS)}&art=${encodeURIComponent(ART)}`
        await page.goto(url)
        await page.evaluate(() => window.__ready)
        const frames = await page.evaluate(() => window.__frames())
        const measure = async () => {
          await page.evaluate(() => document.documentElement.classList.add('measure'))
          const shot = await page.screenshot({ fullPage: true })
          await page.evaluate(() => document.documentElement.classList.remove('measure'))
          return inkOf(shot, frames)
        }
        // pass 1: move each label by its ink
        const first = await measure()
        const moves = frames.map((f, i) => {
          const k = first[i]
          if (!k) return { id: f.id, dx: 0, dy: 0 }
          return { id: f.id, dx: f.x + f.w / 2 - (k.left + k.right) / 2, dy: f.y + f.h / 2 - (k.top + k.bottom) / 2 }
        })
        await page.evaluate((m) => window.__shift(m), moves)
        // pass 2: the check (CLAUDE.md §8: top and bottom differ by ≤ 1.5 px at 390, or ≤ 4% of the frame's height)
        const after = await measure()
        const rows = frames.map((f, i) => {
          const k = after[i]
          if (!k) return { label: f.label, ink: false, pass: true }
          const top = k.top - f.y, bottom = f.y + f.h - k.bottom, left = k.left - f.x, right = f.x + f.w - k.right
          const dv = Math.abs(top - bottom), dh = Math.abs(left - right)
          const pass = (dv <= 1.5 || dv <= 0.04 * f.h) && (dh <= 1.5 || dh <= 0.04 * f.w)
          return { label: f.label, w: +f.w.toFixed(1), h: +f.h.toFixed(1), top: +top.toFixed(2), bottom: +bottom.toFixed(2), left: +left.toFixed(2), right: +right.toFixed(2), moved: { dx: +moves[i].dx.toFixed(2), dy: +moves[i].dy.toFixed(2) }, pass }
        })
        const overlaps = await page.evaluate(() => window.__overlaps())
        const name = `${b}-${lang}-${t}.png`
        await page.screenshot({ path: join(OUT, name), fullPage: true })
        const failed = rows.filter((r) => !r.pass)
        report.push({ board: name, frames: rows.length, failed: failed.length, overlaps, rows })
        console.log(`${name}: ${rows.length} frames, ${failed.length} off-centre, ${overlaps.length} overlapping texts${overlaps.length ? ' ' + JSON.stringify(overlaps.slice(0, 3)) : ''}`)
        await page.close()
      }

  // the contact sheet: every board, four columns (ar day, ar night, en day, en night)
  const cols = ['ar-day', 'ar-night', 'en-day', 'en-night']
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#ede7da;font:13px system-ui}
  h1{font:600 18px system-ui;margin:0 0 12px}.r{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px}
  figure{margin:0;background:#fff;border-radius:10px;padding:6px}img{width:100%;display:block;border-radius:6px}figcaption{padding:4px 2px 0;color:#4a4136}</style>
  <h1>Ramadan 1448 (1.4.0) boards: relay/w1/0072-review-queue/r140/boards</h1>
  ${BOARDS.map((b) => `<div class="r">${cols.map((c) => `<figure><img src="${pathToFileURL(join(OUT, `${b}-${c.replace('-', '-')}.png`)).href}"><figcaption>${b} · ${c}</figcaption></figure>`).join('')}</div>`).join('')}`
  const sheetFile = join(process.env.SCRATCH || OUT, 'contact.html')
  writeFileSync(sheetFile, html)
  const sheet = await ctx.newPage()
  await sheet.setViewportSize({ width: 1400, height: 900 })
  await sheet.goto(pathToFileURL(sheetFile).href)
  await sheet.waitForLoadState('load')
  await sheet.screenshot({ path: join(OUT, 'contact.png'), fullPage: true, scale: 'css' })
  writeFileSync(join(OUT, 'ink-report.json'), JSON.stringify(report, null, 1))
} finally {
  await browser.close()
}
const bad = report.reduce((n, r) => n + r.failed, 0)
const touching = report.reduce((n, r) => n + r.overlaps.length, 0)
console.log(`boards: ${report.length}, frames off-centre after the ink move: ${bad}, overlapping texts: ${touching}`)
if (bad || touching) process.exitCode = 1
