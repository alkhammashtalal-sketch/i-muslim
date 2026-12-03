// Each language's share preview (add-on 0072-add277 ج11, Talal's answer (4) of 3 Dec 09:43): the site's own preview
// (relay/w1/site-tour og-src.html of add-on 0072-add209: lapis, the gold rule, the name in Amiri, the welcome in its gilt
// frame) in that language: the app's name, the page's headline, «no ads · no account · free», and the app's welcome
// screen in that language (img/s/<lang>-welcome.webp, from the app). 1200 × 630 JPEG, the size the networks ask for.
//   node site/scripts/og-images.mjs [lang,lang…]          → site/public/img/og/<lang>.jpg
// The page is served by site/scripts/serve.mjs and drawn by Playwright's Chrome: a web slot (CLAUDE.md §12).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { createServer } from './serve.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = path.join(ROOT, 'site/public')
const require = createRequire(path.join(ROOT, 'web/package.json'))
const { chromium } = require('playwright')
const PORT = Number(process.env.PORT ?? 8864)
const facts = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'facts.js'), 'utf8').replace(/^[\s\S]*?window\.MUSLIM_FACTS = /, '').replace(/;\s*$/, ''))
const LANGS = process.argv[2] ? process.argv[2].split(',') : facts.langs
const RTL = new Set(['ar', 'ur', 'fa', 'ps', 'ku'])
const DIGITS = { ar: '٠١٢٣٤٥٦٧٨٩', fa: '۰۱۲۳۴۵۶۷۸۹', ur: '۰۱۲۳۴۵۶۷۸۹', ps: '۰۱۲۳۴۵۶۷۸۹', ku: '٠١٢٣٤٥٦٧٨٩', bn: '০১২৩৪৫৬৭৮৯' }
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function html(lang) {
  const t = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'i18n', `${lang}.json`), 'utf8'))
  const name = t.title.split(' · ')[0]
  const head = t.h1
  const small = [t.p3, t.p1, t.p2].join(' · ')
  void DIGITS
  return `<!DOCTYPE html><html lang="${lang}" dir="${RTL.has(lang) ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><link rel="stylesheet" href="/tour.css">
<style>
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#192E55}
.og{position:relative;width:1200px;height:630px;background:#192E55 url(/img/art/lapis.webp) center/cover;display:flex;align-items:center;gap:64px;padding:0 84px;box-sizing:border-box}
.og:before{content:"";position:absolute;inset:16px;border:1.5px solid rgba(201,166,96,.75);pointer-events:none}
.og .t{flex:1;min-width:0}
.og h1{margin:0;font:700 150px/1.05 var(--serif);color:#E3C987;letter-spacing:0}
.og p{margin:40px 0 0;font:400 44px/1.4 var(--serif);color:#F7F1E3;white-space:pre-line;text-wrap:balance}
.og small{display:block;margin-top:26px;font:600 25px/1.4 var(--sans);color:#C9A660}
.og .pt{flex:none;padding:9px;background:linear-gradient(135deg,#D9BC77,#9C7A3C 45%,#E3C987 70%,#8E6E33);box-shadow:0 30px 60px -24px rgba(0,0,0,.85)}
.og .pt img{display:block;height:520px;width:auto}
</style></head><body><div class="og"><div class="t"><h1 id="n">${esc(name)}</h1><p id="h">${esc(head)}</p><small>${esc(small)}</small></div><div class="pt"><img src="/img/s/${lang}-welcome.webp" alt=""></div></div></body></html>`
}

const server = createServer().listen(PORT, '127.0.0.1')
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, bypassCSP: true })
  const page = await ctx.newPage()
  fs.mkdirSync(path.join(PUBLIC, 'img/og'), { recursive: true })
  for (const lang of LANGS) {
    await page.route(`http://127.0.0.1:${PORT}/__og.html`, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html(lang) }))
    await page.goto(`http://127.0.0.1:${PORT}/__og.html`)
    // the page's own fonts for its script, as the site sets them (app.js applyFonts), and nothing cut: the headline
    // shrinks until the three lines fit the 630 px
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(() => {
      const p = document.getElementById('h')
      let px = 44
      while (p.parentElement.scrollHeight > 520 && px > 26) p.style.fontSize = `${(px -= 2)}px`
      const n = document.getElementById('n')
      let nx = 150
      while (n.scrollWidth > n.clientWidth + 1 && nx > 70) n.style.fontSize = `${(nx -= 6)}px`
    })
    await page.locator('.pt img').evaluate((i) => i.decode())
    await page.screenshot({ path: path.join(PUBLIC, 'img/og', `${lang}.jpg`), type: 'jpeg', quality: 86 })
    await page.unroute(`http://127.0.0.1:${PORT}/__og.html`)
    console.log('og', lang)
  }
} finally {
  await browser.close()
  server.close()
}
