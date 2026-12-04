// add283 review sheets: pictures side by side in rows, each with its caption, rendered by Playwright's Chromium (no
// image tool on the Mac). A row is a list of «caption=path»; rows are separated by «--».
//   node web/scripts/names283-sheet.mjs <out.png> <title> <width of one picture> <caption=path …> [-- <caption=path …>]…
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'

const [out, title, width, ...rest] = process.argv.slice(2)
if (!out || !width) throw new Error('names283-sheet <out.png> <title> <width> <caption=path …> [-- …]')
const rows = [[]]
for (const a of rest) {
  if (a === '--') rows.push([])
  else {
    const i = a.indexOf('=')
    rows.at(-1).push({ cap: a.slice(0, i), src: `data:image/png;base64,${fs.readFileSync(path.resolve(a.slice(i + 1))).toString('base64')}` })
  }
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0a0f1f;color:#e2c27c;font:600 22px -apple-system,'Geeza Pro',sans-serif;padding:28px">
<div dir="rtl" style="font-size:30px;margin:0 0 20px">${esc(title)}</div>
${rows
  .filter((r) => r.length)
  .map((r) => `<div style="display:flex;gap:18px;margin-bottom:26px;align-items:flex-start">${r.map((x) => `<figure style="margin:0;width:${width}px"><img src="${x.src}" style="width:${width}px;display:block;border-radius:10px"><figcaption dir="auto" style="margin-top:8px;text-align:center;color:#c9cfe0;font-size:18px">${esc(x.cap)}</figcaption></figure>`).join('')}</div>`)
  .join('')}</body>`
const browser = await chromium.launch({ channel: 'chrome' })
const cols = Math.max(...rows.map((r) => r.length))
const page = await browser.newPage({ viewport: { width: cols * (Number(width) + 18) + 56, height: 300 } })
await page.setContent(html)
await page.evaluate(() => Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = r))))))
await page.screenshot({ path: out, fullPage: true })
await browser.close()
console.log(out)
