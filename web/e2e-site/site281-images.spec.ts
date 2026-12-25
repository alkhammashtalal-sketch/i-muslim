import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

// Add-on 0072-add281, Talal's note on preview 8e045858 (5 Dec 06:23, his iPhone): in the tour's «مظهر يومك» the ready
// designs were blank paper, three of six. The picture loaded; the cards inside it were blank, because the screen was
// taken from the app before its live-drawn previews were in (site/scripts/tour-shots.mjs now waits for each one). These
// run on WebKit at an iPhone's size (the «iphone» project) on a slow network (every response held back by its size):
//   1. every tour step in four languages: no picture shown on screen with naturalWidth 0 once loaded;
//   2. every look picture of the 32 languages: each card on it carries a drawing (its boxes from the capture), none
//      blank paper;
//   3. every page of the site, scrolled top to bottom: no picture shown with naturalWidth 0, no CSS picture that fails.
//   cd web && BASE_URL=http://localhost:8852 npx playwright test -c playwright.site.config.ts e2e-site/site281-images.spec.ts
// AFTER=dir saves the phone at each step with pictures (relay/w1/0072-review-queue/site281/after2/).
const PUBLIC = path.resolve(import.meta.dirname, '../../site/public')
const AFTER = process.env.AFTER
const APP = fs.readFileSync(path.join(PUBLIC, 'app.js'), 'utf8')
const META: Record<string, { h: number; cards?: number[][] }> = JSON.parse(APP.match(/^var META = (.*);$/m)![1])
const STEP_IDS = [...APP.match(/^var STEPS = \[([\s\S]*?)\n\];/m)![1].matchAll(/\{id:'([a-z]+)'/g)].map((m) => m[1])
const FACTS: { langs: string[]; ramadan: string[] } = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'facts.js'), 'utf8').replace(/^[\s\S]*?window\.MUSLIM_FACTS = /, '').replace(/;\s*$/, ''))
const LANGS = FACTS.langs
/** The tour's steps in a language: «رمضان» only where its picture is (app.js stepsHere). */
const stepsIn = (l: string) => STEP_IDS.filter((id) => id !== 'ramadan' || FACTS.ramadan.includes(l))

/** A slow phone network: each response of this site held back 300 ms and then by its size at 150 KB/s; nothing else. */
async function slow(ctx: BrowserContext) {
  await ctx.route('**/*', async (r) => {
    if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(r.request().url())) return r.abort()
    const resp = await r.fetch()
    const body = await resp.body()
    await new Promise((s) => setTimeout(s, 300 + body.length / 150))
    await r.fulfill({ response: resp, body })
  })
}
async function phone(browser: Browser, baseURL: string | undefined, reduce = false) {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: reduce ? 'reduce' : 'no-preference' })
  await slow(ctx)
  return { ctx, page: await ctx.newPage() }
}

/** The pictures a visitor sees now: on screen, inside every box that clips them, not hidden or faded out. */
function shownNow(page: Page) {
  return page.evaluate(() => {
    const out: { what: string; src: string; complete: boolean; w: number }[] = []
    for (const im of [...document.images]) {
      const r = im.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) continue
      let [L, T, R, B] = [Math.max(r.left, 0), Math.max(r.top, 0), Math.min(r.right, innerWidth), Math.min(r.bottom, innerHeight)]
      let op = 1
      let hidden = false
      for (let e: Element | null = im; e; e = e.parentElement) {
        const s = getComputedStyle(e)
        op *= Number(s.opacity)
        if (s.visibility === 'hidden' || s.display === 'none') hidden = true
        if (e !== im && /hidden|auto|scroll|clip/.test(s.overflowX + s.overflowY)) {
          const q = e.getBoundingClientRect()
          ;[L, T, R, B] = [Math.max(L, q.left), Math.max(T, q.top), Math.min(R, q.right), Math.min(B, q.bottom)]
        }
      }
      if (hidden || op < 0.05 || R - L < 2 || B - T < 2) continue
      const where = im.closest('[id]')
      out.push({ what: `${where ? '#' + where.id : ''} ${im.className}`.trim(), src: im.currentSrc || im.src, complete: im.complete, w: im.naturalWidth })
    }
    return out
  })
}
/** Waits (up to 45 s on the slow network) for the pictures on screen to finish, then returns those that failed. */
async function blankShown(page: Page) {
  let rows = await shownNow(page)
  for (let t = 0; t < 225 && rows.some((r) => !r.complete); t++) {
    await page.waitForTimeout(200)
    rows = await shownNow(page)
  }
  return rows.filter((r) => !r.complete || r.w === 0).map((r) => `${r.what} ${r.src} (${r.complete ? 'naturalWidth 0' : 'never loaded'})`)
}
/** Every CSS picture (background-image url()) of every element drawn on the page: each one loads with a width. */
function blankBackgrounds(page: Page) {
  return page.evaluate(async () => {
    const urls = new Set<string>()
    for (const e of document.querySelectorAll('*')) {
      if (!(e as HTMLElement).getClientRects().length) continue
      for (const pseudo of [null, '::before', '::after']) for (const m of getComputedStyle(e, pseudo).backgroundImage.matchAll(/url\("?([^")]+)"?\)/g)) urls.add(m[1])
    }
    const res = await Promise.all([...urls].map((u) => new Promise<[string, number]>((ok) => { const i = new Image(); i.onload = () => ok([u, i.naturalWidth || 1]); i.onerror = () => ok([u, 0]); i.src = u })))
    return res.filter(([, w]) => w === 0).map(([u]) => u)
  })
}
/** The share of a box's pixels that differ from their right neighbour (a blank paper card: none). */
function cardInk(page: Page, src: string, cards: number[][]) {
  return page.evaluate(
    async ({ src, cards }) => {
      const im = new Image()
      im.src = src
      await im.decode()
      const k = im.naturalWidth / 430
      const c = document.createElement('canvas')
      c.width = im.naturalWidth
      c.height = im.naturalHeight
      const x = c.getContext('2d')!
      x.drawImage(im, 0, 0)
      return cards.map(([cx, cy, cw, ch]) => {
        // inside the card's frame (8 px in from its rounded edge), in the picture's pixels
        const [X, Y, W, H] = [cx + 8, cy + 8, cw - 16, ch - 16].map((v) => Math.round(v * k))
        const d = x.getImageData(X, Y, W, H).data
        let e = 0
        for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W - 1; xx++) {
          const i = (yy * W + xx) * 4
          if (Math.abs(d[i] - d[i + 4]) + Math.abs(d[i + 1] - d[i + 5]) + Math.abs(d[i + 2] - d[i + 6]) > 30) e++
        }
        return e / (W * H)
      })
    },
    { src, cards },
  )
}
/** The phone whole on screen, just under the site's sticky header (as a visitor sees it after «ابدأ الجولة»). */
const toPhone = (page: Page) =>
  page.evaluate(() => {
    const p = document.getElementById('phone')!.getBoundingClientRect()
    const h = document.getElementById('hdr')?.getBoundingClientRect().bottom ?? 0
    window.scrollBy(0, p.top - Math.max(0, h) - 8)
  })
const layerStep = (page: Page) => page.evaluate(() => [...document.querySelectorAll('#page .layer')].pop()?.getAttribute('data-step') ?? '')

test.describe('add281 (5 Dec 06:23): no blank picture, no look card without its drawing, on WebKit at an iPhone’s size, slow network', () => {
  test.describe.configure({ timeout: 900_000 })

  test('every look picture of the 32 languages: each card on it is drawn, none blank paper (talal-0623-blank-looks)', async ({ browser, baseURL }) => {
    const { ctx, page } = await phone(browser, baseURL, true)
    await page.goto('/404')
    const bad: string[] = []
    for (const l of LANGS) {
      const m = META[`${l}-look`]
      if (!m) continue // a language whose «مظهر يومك» falls back to another's picture (img() in app.js)
      if (!m.cards || m.cards.length < 6) {
        bad.push(`${l}-look: ${m.cards?.length ?? 0} card boxes recorded (capture it again with tour-shots.mjs --only look)`)
        continue
      }
      const ink = await cardInk(page, `/img/s/${l}-look.webp`, m.cards)
      ink.forEach((v, i) => v < 0.01 && bad.push(`${l}-look card ${i + 1} at ${m.cards![i].join(',')}: blank (${v.toFixed(4)})`))
    }
    expect(bad).toEqual([])
    expect(Object.keys(META).filter((k) => k.endsWith('-look')).length).toBeGreaterThanOrEqual(LANGS.length)
    await ctx.close()
  })

  for (const [l, reduce] of [['ar', false], ['ar', true], ['en', true], ['ur', true], ['fr', true]] as const) {
    const ids = stepsIn(l)
    test(`the tour’s ${ids.length} steps in ${l}${reduce ? ' (reduced motion)' : ''}: every picture on screen loaded, the look step’s cards drawn`, async ({ browser, baseURL }) => {
      expect(STEP_IDS).toHaveLength(18)
      const { ctx, page } = await phone(browser, baseURL, reduce)
      await page.goto(l === 'ar' ? '/?lang=ar' : `/${l}/`)
      await expect(page.locator('#pTitle')).not.toBeEmpty({ timeout: 60_000 })
      await page.evaluate(() => document.fonts.ready)
      await toPhone(page)
      const bad: string[] = []
      for (let i = 0; i < ids.length; i++) {
        if (i) {
          await page.locator('#next').click()
          await expect.poll(() => layerStep(page), { timeout: 30_000 }).toBe(ids[i])
          await page.waitForTimeout(reduce ? 300 : 900) // the turn of the screen (0.5 s), and the step's own scroll start
        }
        await toPhone(page)
        await page.waitForTimeout(150)
        for (const b of await blankShown(page)) bad.push(`${ids[i]}: ${b}`)
        const scr = await page.locator('#page .layer').last().getAttribute('data-scr')
        if (ids[i] === 'look') {
          expect(scr, 'the look step shows a look picture').toMatch(/^[a-z]+-look$/)
          const cards = META[scr!].cards ?? []
          expect(cards.length, `${scr}: card boxes`).toBeGreaterThanOrEqual(6)
          const ink = await cardInk(page, `/img/s/${scr}.webp`, cards)
          ink.forEach((v, k) => v < 0.01 && bad.push(`look: ${scr} card ${k + 1} blank`))
        }
        if (AFTER && (!reduce || l !== 'ar')) {
          if (l === 'ar' || ids[i] === 'look') {
            fs.mkdirSync(AFTER, { recursive: true })
            await page.locator('#phone').screenshot({ path: path.join(AFTER, `${l}-${String(i + 1).padStart(2, '0')}-${ids[i]}.png`) })
          }
        }
      }
      expect(bad).toEqual([])
      await ctx.close()
    })
  }

  // every page of the site: the 32 home pages, privacy and support, the old download and languages pages, the
  // machine-translated policies, the not-found pages and /app (its jump to the App Store held: nothing leaves)
  const walk = (d: string): string[] => fs.readdirSync(path.join(PUBLIC, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.html') ? [path.join(d, e.name)] : []))
  const pages = walk('').map((f) => (f === 'index.html' ? '/?lang=ar' : f.endsWith('/index.html') ? `/${f.slice(0, -10)}` : `/${f.replace(/\.html$/, '')}`))
  test('the pages are all here', () => expect(pages.length).toBeGreaterThan(40))
  for (const url of pages) {
    test(`page ${url}: scrolled top to bottom, every picture on screen loaded, every CSS picture loads`, async ({ browser, baseURL }) => {
      const { ctx, page } = await phone(browser, baseURL)
      await page.goto(url, { waitUntil: 'load', timeout: 120_000 })
      await page.evaluate(() => document.fonts.ready)
      const bad: string[] = []
      const H = await page.evaluate(() => document.documentElement.scrollHeight)
      for (let y = 0; ; y += 700) {
        await page.evaluate((y) => window.scrollTo(0, y), Math.min(y, H))
        await page.waitForTimeout(250)
        for (const b of await blankShown(page)) bad.push(`at ${y}: ${b}`)
        if (y >= H - 844) break
      }
      bad.push(...(await blankBackgrounds(page)).map((u) => `CSS picture ${u}`))
      expect([...new Set(bad)]).toEqual([])
      await ctx.close()
    })
  }
})
