// How close a ready look's preview (its ground picture and its live words, builder/thumb-text.tsx) is to the live
// thumbnail it replaces (the look's own page at the board's 430, scaled to the preview): both drawn at the preview's
// size in the grid of «مظهر يومك» on a 390 phone (×3), compared pixel by pixel. Prints, per look and language, the
// mean difference (0–255) and the share of pixels that differ by more than 40; with OUT=<dir>, saves each pair side by
// side (the page's thumbnail on the left, the preview on the right).
// LIVE_URL=<a preview of the same code built with VITE_THUMBS_LIVE=1>: the reference is the old live thumbnail itself
// (the page's still markup in the same grid cell), drawn the same way as the preview; else the page's screenshot.
//   (in web/) BASE_URL=http://localhost:<p> [LIVE_URL=http://localhost:<q>] LANGS=ar,en,ur,fr OUT=<dir> npx tsx scripts/looks-pictures-diff.ts
import fs from 'node:fs'
import path from 'node:path'
import { chromium, type Browser } from 'playwright'
import { DAY, openLook } from './looks-pictures'

const BASE = process.env.BASE_URL ?? ''
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+/.test(BASE)) throw new Error('BASE_URL: a local preview of this build (vite preview)')
const LANGS = (process.env.LANGS ?? 'ar,en,ur,fr').split(',')
const LOOKS = (process.env.LOOKS ?? 'mihrab,codex1,sky1,sky2,sky3').split(',')
const OUT = process.env.OUT ?? ''
const PLACE = { lat: 21.427, lng: 39.826, timeZone: 'Asia/Riyadh', source: 'city', name: 'مكة المكرمة', nameLang: 'ar' }
const DPR = 3
const LIVE = process.env.LIVE_URL ?? ''

/** A look's preview in the grid of «مظهر يومك» (390 phone, ×3), once drawn: its picture, its size and its nodes. */
async function cellShot(browser: Browser, base: string, look: string, lang: string) {
  const b = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true, locale: lang })
  const q = await b.newPage()
  // another look is the reader's, so this preview has no ring and no ✓ over it
  await openLook(q, base, look === 'mihrab' ? 'codex1' : 'mihrab', lang, PLACE)
  await q.locator('[data-testid=mihrab-settings]').first().click()
  const cell = q.locator(`[data-testid=home-look-${look}] .bd-thumb`)
  await cell.scrollIntoViewIfNeeded()
  for (let i = 0; i < 60 && (await cell.getAttribute('data-thumb')) !== 'ready'; i++) await q.clock.runFor(500)
  await cell.locator('img').first().evaluate((i: HTMLImageElement) => i.decode()).catch(() => undefined)
  await q.clock.runFor(500)
  const nodes = await cell.evaluate((el) => el.querySelectorAll('*').length)
  const box = (await cell.boundingBox())!
  const png = await cell.screenshot({ animations: 'disabled', caret: 'hide' })
  await b.close()
  return { png, nodes, box }
}

async function shots(browser: Browser, look: string, lang: string) {
  // the page, as the live thumbnail copied it: the board's 430, from its top
  const a = await browser.newContext({ viewport: { width: 430, height: 645 }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true, locale: lang })
  const p = await a.newPage()
  await openLook(p, BASE, look, lang, PLACE)
  const ref = await p.screenshot({ clip: { x: 0, y: 0, width: 430, height: 645 }, animations: 'disabled', caret: 'hide' })
  // where the page writes its words (the boxes of its texts), to measure the words apart from the ground
  const boxes = (await p.evaluate(`(() => {
    const out = []
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('.v2-nav, .sr-only, .wordmark')) continue
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.top >= 645 || getComputedStyle(el).visibility === 'hidden') continue
      out.push([r.left, r.top, r.right, r.bottom])
    }
    return out
  })()`)) as [number, number, number, number][]
  await a.close()
  // the preview in the grid, and the old live thumbnail in the same cell
  const { png: pic, nodes, box } = await cellShot(browser, BASE, look, lang)
  const live = LIVE ? await cellShot(browser, LIVE, look, lang) : null
  const b = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
  const q = await b.newPage()
  // tsx names the functions it builds (__name); the page has no such helper
  await q.addInitScript('window.__name = (f) => f')
  await q.goto('about:blank')
  // both at the preview's size, compared in the page's canvas
  const r = (await q.evaluate(
    async ([refB64, picB64, w, h, boxes, refIsCell]) => {
      const load = async (b64: string) => {
        const i = new Image()
        i.src = `data:image/png;base64,${b64}`
        await i.decode()
        return i
      }
      const [ri, pi] = await Promise.all([load(refB64), load(picB64)])
      const draw = (img: HTMLImageElement, sh: number) => {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const x = c.getContext('2d')!
        x.imageSmoothingQuality = 'high'
        x.drawImage(img, 0, 0, img.naturalWidth, sh, 0, 0, w, h)
        return x.getImageData(0, 0, w, h).data
      }
      // the preview shows the page's 430 across and as much down as its shape allows
      const shown = refIsCell ? ri.naturalHeight : Math.round((ri.naturalWidth * h) / w)
      const A = draw(ri, shown)
      const B = draw(pi, pi.naturalHeight)
      let sum = 0
      let far = 0
      // the words' boxes at the preview's size
      const k = w / 430
      const inWords = new Uint8Array(w * h)
      for (const [l, t, r, b] of boxes as number[][])
        for (let y = Math.max(0, Math.floor(t * k)); y < Math.min(h, Math.ceil(b * k)); y++) for (let x = Math.max(0, Math.floor(l * k)); x < Math.min(w, Math.ceil(r * k)); x++) inWords[y * w + x] = 1
      let wSum = 0
      let wFar = 0
      let wN = 0
      // the preview's rounded corners and its faint edge are the grid's, not the look's: left out
      const R = 14 * 3
      const E = 2 * 3
      let n2 = 0
      for (let i = 0; i < A.length; i += 4) {
        const x = (i / 4) % w
        const y = Math.floor(i / 4 / w)
        if (x < E || y < E || x >= w - E || y >= h - E) continue
        const cx = x < R ? R - x : x >= w - R ? x - (w - R) : 0
        const cy = y < R ? R - y : y >= h - R ? y - (h - R) : 0
        if (cx * cx + cy * cy > (R - E) * (R - E)) continue
        n2++
        const d = (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3
        sum += d
        if (d > 40) far++
        if (inWords[i / 4]) {
          wN++
          wSum += d
          if (d > 40) wFar++
        }
      }
      const pair = document.createElement('canvas')
      pair.width = w * 2 + 12
      pair.height = h
      const px = pair.getContext('2d')!
      px.fillStyle = '#fff'
      px.fillRect(0, 0, pair.width, pair.height)
      px.drawImage(ri, 0, 0, ri.naturalWidth, shown, 0, 0, w, h)
      px.drawImage(pi, w + 12, 0, w, h)
      return { mean: sum / n2, far: far / n2, wMean: wSum / Math.max(1, wN), wFar: wFar / Math.max(1, wN), pair: pair.toDataURL('image/png').split(',')[1] }
    },
    [(live?.png ?? ref).toString('base64'), pic.toString('base64'), Math.round(box.width * DPR), Math.round(box.height * DPR), boxes, !!live] as const,
  )) as { mean: number; far: number; wMean: number; wFar: number; pair: string }
  await b.close()
  return { ...r, nodes, liveNodes: live?.nodes ?? 0 }
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  if (OUT) fs.mkdirSync(OUT, { recursive: true })
  console.log(`day ${DAY}; look\tlang\tmean diff (0-255)\tpixels off >40\tin the words' boxes: mean\toff >40\tnodes (live)`)
  for (const look of LOOKS)
    for (const lang of LANGS) {
      const r = await shots(browser, look, lang)
      if (OUT) fs.writeFileSync(path.join(OUT, `${look}-${lang}.png`), Buffer.from(r.pair, 'base64'))
      console.log(`${look}\t${lang}\t${r.mean.toFixed(2)}\t${(r.far * 100).toFixed(2)}%\t${r.wMean.toFixed(2)}\t${(r.wFar * 100).toFixed(2)}%\t${r.nodes} (${r.liveNodes})`)
    }
  await browser.close()
}
void main()
