// «شارك العلم»'s pictures (add-on 0072-add277 §1.3, ج4، ج5): the set the site shows in every design, drawn by the
// app's own card code (web/src/v2/cards: salafDeck, layoutFor, drawCards), never by hand: the saying of the Salaf the
// site has always shown («إذا سمعت شيئا من الخير فاعمل به تكن من أهله ولو مرة»، عمرو بن قيس الملائي، «الزهد»
// للإمام أحمد، card 39 of data/salaf-daily.json), its cover, its text card and its closing card, at the post's size
// (1080 × 1440), in each design of web/src/v2/cards/model.ts STYLES. Written as WebP 0.86:
//   img/cards/<design>-<n>@2x.webp   1080 × 1440, the fan's and the full-screen card's sharp copy (srcset)
//   img/cards/<design>-<n>.webp      540 × 720, the fan's copy as before
//   img/cards/t/<design>-<n>.webp    120 × 160, the strip's small fans
//   node site/scripts/card-images.mjs [design,design…]
// It runs the app's Vite dev server in web/ and Playwright's Chrome: a web slot (CLAUDE.md §12, skill heavy-locks).
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = path.join(ROOT, 'site/public/img/cards')
const require = createRequire(path.join(ROOT, 'web/package.json'))
const { chromium } = require('playwright')
const PORT = Number(process.env.PORT ?? 8863)
export const SAYING = 39

const vite = spawn(path.join(ROOT, 'web/node_modules/.bin/vite'), ['--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: path.join(ROOT, 'web'), stdio: ['ignore', 'pipe', 'pipe'] })
await new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error('vite did not start')), 60_000)
  vite.stdout.on('data', (d) => /Local:|ready in/.test(String(d)) && (clearTimeout(t), ok()))
  vite.on('exit', (c) => no(new Error(`vite exited ${c}`)))
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 600, height: 800 } })
  await page.goto(`http://127.0.0.1:${PORT}/?lang=ar`)
  await page.waitForTimeout(3000)
  const only = process.argv[2] ? process.argv[2].split(',') : null
  const sets = await page.evaluate(
    async ({ n, only }) => {
      const load = new Function('u', 'return import(u)')
      const [decks, draw, model, sm, closing, strings, mark] = await Promise.all(
        ['/src/v2/cards/decks.ts', '/src/v2/cards/draw.ts', '/src/v2/cards/model.ts', '/src/v2/daily/salaf/salaf-model.ts', '/src/v2/cards/closing.ts', '/src/v2/cards/strings.ts', '/src/v2/reading/store-mark.ts'].map((u) => load(u)),
      )
      const card = sm.SALAF_CARDS.find((c) => c.n === n)
      const deck = decks.salafDeck(card, 'ar', 'من أقوال السلف')
      const opt = model.DEFAULT_OPTS
      const s = strings.cardsStrings('ar')
      await draw.loadFonts(deck, '', 'manuscript')
      const enc = async (c, w, h) => {
        let src = c
        if (w !== c.width) {
          const bmp = await createImageBitmap(c, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' })
          src = new OffscreenCanvas(w, h)
          src.getContext('2d').drawImage(bmp, 0, 0)
        }
        const blob = src.convertToBlob ? await src.convertToBlob({ type: 'image/webp', quality: 0.86 }) : await new Promise((r) => src.toBlob(r, 'image/webp', 0.86))
        const buf = new Uint8Array(await blob.arrayBuffer())
        let out = ''
        for (let i = 0; i < buf.length; i += 0x8000) out += String.fromCharCode(...buf.subarray(i, i + 0x8000))
        return btoa(out)
      }
      const res = {}
      for (const style of model.STYLES) {
        if (only && !only.includes(style)) continue
        await draw.loadKit(style, deck, opt)
        await draw.loadFonts(deck, '', style, opt, true)
        const pages = draw.layoutFor(deck, 'post', deck.sections, style, opt)
        const cs = await draw.drawCards({ deck, shape: 'post', style, pages, corner: s.of, appName: mark.APP_NAME_ON_IMAGE.ar, ...closing.closingLines('ar'), partOf: s.partOf, opt }, 1)
        res[style] = []
        for (const c of cs.slice(0, 3)) res[style].push({ w: c.width, h: c.height, big: await enc(c, 1080, 1440), mid: await enc(c, 540, 720), small: await enc(c, 120, 160) })
      }
      return res
    },
    { n: SAYING, only },
  )
  fs.mkdirSync(path.join(OUT, 't'), { recursive: true })
  for (const [style, cards] of Object.entries(sets)) {
    if (cards.length !== 3) throw new Error(`${style}: ${cards.length} cards, not 3`)
    cards.forEach((c, i) => {
      if (c.w !== 1080 || c.h !== 1440) throw new Error(`${style} ${i + 1}: ${c.w}×${c.h}`)
      fs.writeFileSync(path.join(OUT, `${style}-${i + 1}@2x.webp`), Buffer.from(c.big, 'base64'))
      fs.writeFileSync(path.join(OUT, `${style}-${i + 1}.webp`), Buffer.from(c.mid, 'base64'))
      fs.writeFileSync(path.join(OUT, 't', `${style}-${i + 1}.webp`), Buffer.from(c.small, 'base64'))
    })
    console.log(style, 'ok')
  }
} finally {
  await browser.close()
  vite.kill()
}
