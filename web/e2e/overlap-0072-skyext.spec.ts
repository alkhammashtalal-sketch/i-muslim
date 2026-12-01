import fs from 'node:fs'
import path from 'node:path'
import { test, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'

// «السماء الممتدّة ٢ و٣» (looks `sky2`, `sky3`) in the overlap measurement for good (Talal, 1 December 03:03, decision
// 411/5: «عالج التداخل فيها وحسّنها بالقواعد نفسها … وأضفها إلى القياس»). The geometry of add263/add265 (status, nav, ride,
// glued, marks, ground) runs on them in e2e/overlap-0072-add263.spec.ts; this spec adds, on the same two screens, the
// rest of CLAUDE.md §8's rule, read from the drawn page:
//   lines     no two lines touch: each word's ink (its letters, tails and marks, measured by the browser's own text
//             metrics in the word's font) keeps at least 1 px from the ink of any word on another line over it or under it;
//   contrast  AA for every text: 4.5 to 1 (3 to 1 at 24 px, or 18.7 px bold), the text's colour against the ground drawn
//             round its line (read from a screenshot of the page as it stands: the ring's pixels, the letters' own ink left
//             out, a third of the way from the worst; a drawn label's halo, its stroke under its fill, is its ground);
//   cut       nothing off screen: no text runs past the screen's sides, nor is cut by a box that clips it, nor ends in an
//             ellipsis (a horizontal scroller's own row is its own: it is read when scrolled to);
//   covered   nothing covers a text, the verse and the Name first: each line's letters are the topmost thing where they
//             are drawn, at five points along it (any painted box over them, ornament included; the floating bar and what
//             stays fixed while the page scrolls pass over it by design).
// Same setup as add263 (the phones' safe areas through DevTools, the clock at 10:00 and 22:00 Riyadh, every card on).
// Writes SKYEXT_OUT/<device>-<time>-<lang>.json (default test-results/skyext) and, with SKYEXT_SHOTS, a screenshot of each
// screen's top and of each finding (the first eight per screen). With OVERLAP_STRICT=1 any finding fails the test.
//   OVERLAP_DEVICES=16pro,16e,se OVERLAP_LANGS=ar,en BASE_URL=http://localhost:<port> \
//     npx playwright test e2e/overlap-0072-skyext.spec.ts --project=mobile
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: the devices are set here')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.describe.configure({ mode: 'parallel' })

type Device = { name: string; w: number; h: number; top: number; bottom: number }
// The three phones of the order, as e2e/overlap-0072-add263.spec.ts measured them in the simulator (insets.md).
const DEVICES: Device[] = [
  { name: '16pro', w: 402, h: 874, top: 62, bottom: 34 },
  { name: '16e', w: 390, h: 844, top: 47, bottom: 34 },
  { name: 'se', w: 375, h: 667, top: 20, bottom: 0 },
]
const TIMES = { day: '2026-11-25T10:00:00+03:00', night: '2026-11-25T22:00:00+03:00' } as const
// the order's eight: Arabic and Urdu right to left, Hindi and Bengali with their own scripts, Turkish, Russian, Indonesian
const LANGS = ['ar', 'en', 'ur', 'hi', 'bn', 'tr', 'ru', 'id']
const LOOKS = ['sky2', 'sky3']
const ALL_CARDS = ['wird', 'shortcuts', 'name', 'qudsi', 'ayah', 'hadith', 'salaf', 'mawaqif', 'ramadan', 'shareAjr', 'nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'weather']

type Finding = { kind: 'lines' | 'contrast' | 'cut' | 'covered'; screen: string; at: number; detail: string; box: { x: number; y: number; w: number; h: number } }
type Run = { el: string; t: string; color: string; halo?: string; large: boolean; r: { left: number; top: number; right: number; bottom: number } }

/** Runs in the page: the findings at the current scroll position, and each text line's box and colour for the contrast. */
function scan(o: { top: number; screen: string; at: number }) {
  const W = innerWidth
  const H = innerHeight
  const out: { kind: string; screen: string; at: number; detail: string; box: { x: number; y: number; w: number; h: number } }[] = []
  const runs: { el: string; t: string; color: string; halo?: string; large: boolean; r: { left: number; top: number; right: number; bottom: number } }[] = []
  const name = (e: Element) => {
    const c = typeof (e as HTMLElement).className === 'string' ? (e as HTMLElement).className.trim().split(/\s+/).slice(0, 3).join('.') : ''
    const t = e.getAttribute('data-testid') ?? e.closest('[data-testid]')?.getAttribute('data-testid')
    return `${e.tagName.toLowerCase()}${c ? '.' + c : ''}${t ? `[${t}]` : ''}`
  }
  const opacityOf = (e: Element) => {
    let a = 1
    for (let x: Element | null = e; x && x !== document.documentElement; x = x.parentElement) a *= parseFloat(getComputedStyle(x).opacity)
    return a
  }
  const shown = (e: Element) => {
    const d = e.closest('details:not([open])')
    if (d && !e.closest('summary')) return false
    for (let x: Element | null = e; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x)
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) < 0.05) return false
      if (/^rect\(0px,? 0px,? 0px,? 0px\)$/.test(s.clip) || s.clipPath === 'inset(50%)') return false
    }
    return true
  }
  /** The part of a rect left by every ancestor that clips; and whether a horizontal scroller holds it. */
  const clipOf = (e: Element, r: { left: number; top: number; right: number; bottom: number }) => {
    let { left, top, right, bottom } = r
    let scroller = false
    for (let x = e.parentElement; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x)
      if (/(auto|scroll)/.test(s.overflowX) && x.scrollWidth > x.clientWidth + 1) scroller = true
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible' || s.contain.includes('paint')) {
        const c = x.getBoundingClientRect()
        if (s.overflowX !== 'visible') ((left = Math.max(left, c.left)), (right = Math.min(right, c.right)))
        if (s.overflowY !== 'visible') ((top = Math.max(top, c.top)), (bottom = Math.min(bottom, c.bottom)))
      }
      if (s.position === 'fixed') break
    }
    return { left, top, right, bottom, scroller }
  }
  const box = (r: { left: number; top: number; right: number; bottom: number }) => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.right - r.left), h: Math.round(r.bottom - r.top) })
  const ctx = document.createElement('canvas').getContext('2d')!
  const fontOf = (s: CSSStyleDeclaration) => `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`

  // ---- each word on screen: its line box, and its ink from the font's metrics
  type Word = { el: Element; w: string; left: number; right: number; inkTop: number; inkBottom: number; base: number; size: number }
  const words: Word[] = []
  const main = document.querySelector('main') ?? document.body
  const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.textContent ?? ''
    const el = n.parentElement
    if (!text.trim() || !el || el.closest('script, style, .sr-only, [hidden]') || !shown(el) || opacityOf(el) < 0.2) continue
    const s = getComputedStyle(el)
    // the colour the letters are painted in (-webkit-text-fill-color wins over color); a text painted by its background
    // (background-clip: text) is read by its colour's absence and left out
    // (an svg text is painted in its fill)
    const ink = el.closest('svg') ? s.fill : s.webkitTextFillColor && s.webkitTextFillColor !== s.color ? s.webkitTextFillColor : s.color
    if (ink === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(ink)) continue
    const size = parseFloat(s.fontSize)
    ctx.font = fontOf(s)
    ctx.direction = s.direction === 'rtl' ? 'rtl' : 'ltr'
    const rg = document.createRange()
    // the node's line boxes (for the contrast and the cut): one per line
    rg.selectNodeContents(n)
    const lines = [...rg.getClientRects()].filter((r) => r.width >= 1 && r.height >= 1 && r.bottom > 0 && r.top < H)
    for (const r of lines) {
      const c = clipOf(el, r)
      const t = text.trim().slice(0, 24)
      const visible = c.right - c.left > 0.5 && c.bottom - c.top > 0.5
      // cut: past the screen's sides, or cut by a box that clips it (a horizontal scroller's row is read scrolled to it)
      if (!c.scroller) {
        if (r.left < -0.5 || r.right > W + 0.5) out.push({ kind: 'cut', screen: o.screen, at: o.at, detail: `«${t}» ${name(el)} runs past the screen's side [${Math.round(r.left)}–${Math.round(r.right)}] of ${W}`, box: box(r) })
        else if (visible && (c.left > r.left + 1 || c.right < r.right - 1)) out.push({ kind: 'cut', screen: o.screen, at: o.at, detail: `«${t}» ${name(el)} cut at its side by a box that clips it`, box: box(r) })
        else if (visible && r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5) void 0
        else if (visible && r.bottom > 0 && r.top < H && (c.top > r.top + r.height * 0.35 || c.bottom < r.bottom - r.height * 0.35) && c.top > 1 && c.bottom < H - 1) out.push({ kind: 'cut', screen: o.screen, at: o.at, detail: `«${t}» ${name(el)} cut above or under by a box that clips it`, box: box(r) })
      }
      // the contrast where the letters are seen: under the status bar's cover and the floating bar the screenshot holds
      // the cover, not the ground
      const bar = document.querySelector('.v2-nav:not(.is-hidden)')?.getBoundingClientRect()
      const underBar = !!bar && bar.height > 0 && c.bottom > bar.top && c.top < bar.bottom && c.right > bar.left && c.left < bar.right
      // (the status bar's cover ends in a soft edge some 10 px under it; a line cut by the screen's edge is read when whole)
      if (visible && c.top >= o.top + 12 && c.bottom <= H && c.bottom - c.top >= r.height * 0.6 && !underBar) {
        const bold = parseInt(s.fontWeight) >= 700
        // a drawn label's halo (an svg text's stroke painted under its fill, 2 px or more): the ground its letters stand on
        const halo = el.closest('svg') && s.stroke !== 'none' && parseFloat(s.strokeWidth) >= 2 && /^stroke/.test(s.paintOrder) ? s.stroke : undefined
        runs.push({ el: name(el), t, color: ink, halo, large: size >= 24 || (bold && size >= 18.66), r: { left: Math.max(0, c.left), top: c.top, right: Math.min(W, c.right), bottom: c.bottom } })
      }
    }
    // the ellipsis: the element ends its line with «…» in place of its text
    if (s.textOverflow === 'ellipsis' && (el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1)
      out.push({ kind: 'cut', screen: o.screen, at: o.at, detail: `«${text.trim().slice(0, 24)}» ${name(el)} ends in an ellipsis`, box: box(el.getBoundingClientRect()) })
    // words: each run of letters between spaces
    const re = /\S+/g
    for (let m = re.exec(text); m; m = re.exec(text)) {
      rg.setStart(n, m.index)
      rg.setEnd(n, m.index + m[0].length)
      const mt = ctx.measureText(m[0])
      const fa = mt.fontBoundingBoxAscent
      const fd = mt.fontBoundingBoxDescent
      for (const r of rg.getClientRects()) {
        if (r.width < 1 || r.height < 1 || r.bottom < -40 || r.top > H + 40) continue
        // the line box is the font's ascent and descent around the baseline; scaled when the text is (a fitted label)
        const k = fa + fd > 0 ? r.height / (fa + fd) : 1
        const base = r.top + fa * k
        words.push({ el, w: m[0].slice(0, 16), left: r.left, right: r.right, inkTop: base - mt.actualBoundingBoxAscent * k, inkBottom: base + mt.actualBoundingBoxDescent * k, base, size: size * k })
      }
    }
  }
  // ---- lines: two words on different lines whose inks meet (over each other by more than 0.5 px, or under 1 px apart)
  words.sort((a, b) => a.inkTop - b.inkTop)
  const seenPair = new Set<string>()
  for (let i = 0; i < words.length; i++)
    for (let j = i + 1; j < words.length; j++) {
      const a = words[i]
      const b = words[j]
      if (b.inkTop > a.inkBottom + 1) break
      // the same line (baselines within a third of the font): words side by side, not lines
      if (Math.abs(a.base - b.base) < Math.min(a.size, b.size) * 0.34) continue
      const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      if (ix <= 0.5) continue
      const [up, down] = a.base < b.base ? [a, b] : [b, a]
      const gap = down.inkTop - up.inkBottom
      if (gap >= 1) continue
      // a word drawn inside another's box on purpose (a number on a seal, a label on a badge) is the same unit's: not a line
      if (up.el.contains(down.el) || down.el.contains(up.el)) continue
      const key = `${name(up.el)}|${up.w}|${name(down.el)}|${down.w}`
      if (seenPair.has(key)) continue
      seenPair.add(key)
      const r = { left: Math.max(up.left, down.left) - 4, right: Math.min(up.right, down.right) + 4, top: up.inkTop - 4, bottom: down.inkBottom + 4 }
      out.push({ kind: 'lines', screen: o.screen, at: o.at, detail: `«${up.w}» ${name(up.el)} and «${down.w}» ${name(down.el)} under it: ink ${gap < 0 ? `over each other by ${(-gap).toFixed(1)} px` : `${gap.toFixed(1)} px apart`}`, box: box(r) })
    }

  // ---- covered: every text of the page (the verse and the Name first among them) the topmost thing where its letters
  // are, at five points along each line; the floating bar, a sheet and what stays fixed while the page scrolls pass
  // over the page by design
  const holy = (e: Element) => !!e.closest('[data-testid=wc-ayah-text], [data-testid=wc-name], [data-testid=mihrab-name], .wc-namesky')
  const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
  const coveredSeen = new Set<Element>()
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const h = n.parentElement
    if (!n.textContent?.trim() || !h || coveredSeen.has(h) || h.closest('script, style, .sr-only, [hidden]') || !shown(h) || opacityOf(h) < 0.2) continue
    const rg = document.createRange()
    rg.selectNodeContents(n)
    lines: for (const r of rg.getClientRects()) {
      if (r.width < 2 || r.height < 2 || r.top < o.top || r.bottom > H) continue
      const y = (r.top + r.bottom) / 2
      for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const x = r.left + r.width * f
        if (x < 0 || x > W) continue
        const top = document.elementFromPoint(x, y)
        if (!top || top === h || h.contains(top) || top.contains(h)) continue
        if (top.closest('.v2-nav, [role=dialog], .sheet') || !top.closest('main')) continue
        let fixed = false
        for (let z: Element | null = top; z && z.tagName !== 'MAIN'; z = z.parentElement) if (['sticky', 'fixed'].includes(getComputedStyle(z).position)) fixed = true
        if (fixed) continue
        // something drawn there: an image, a shape, a background, a border; a control's own label inside it is not
        const s = getComputedStyle(top)
        const painted = top.tagName === 'IMG' || top.tagName === 'CANVAS' || !!top.closest('svg') || s.backgroundImage !== 'none' || !/rgba\([^)]*,\s*0\)$|transparent/.test(s.backgroundColor)
        if (!painted) continue
        coveredSeen.add(h)
        out.push({ kind: 'covered', screen: o.screen, at: o.at, detail: `${name(top)} over the text «${(n.textContent ?? '').trim().slice(0, 24)}» ${name(h)}${holy(h) ? ' (the verse or the Name)' : ''}`, box: box(r) })
        break lines
      }
    }
  }
  return { out, runs }
}

/** Runs in a blank page: each text line's worst contrast against the pixels round it in the screenshot. */
async function contrastOf(o: { png: string; runs: Run[] }) {
  const img = new Image()
  img.src = `data:image/png;base64,${o.png}`
  await img.decode()
  const cv = document.createElement('canvas')
  cv.width = img.width
  cv.height = img.height
  const c = cv.getContext('2d', { willReadFrequently: true })!
  c.drawImage(img, 0, 0)
  const lin = (v: number) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  }
  const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  const parse = (s: string) => {
    const m = s.match(/rgba?\(([^)]+)\)/)
    const p = m ? m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat) : [0, 0, 0, 1]
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }
  }
  const res: { i: number; ratio: number; need: number; ground: string }[] = []
  o.runs.forEach((run, i) => {
    const fg = parse(run.color)
    const hl = run.halo ? parse(run.halo) : null
    // the ring just inside the line's box and 2 px outside it: the ground the letters stand on
    const L = Math.max(0, Math.floor(run.r.left) - 2)
    const R = Math.min(cv.width - 1, Math.ceil(run.r.right) + 1)
    const T = Math.max(0, Math.floor(run.r.top) - 2)
    const B = Math.min(cv.height - 1, Math.ceil(run.r.bottom) + 1)
    if (R - L < 2 || B - T < 2) return
    const d = c.getImageData(L, T, R - L + 1, B - T + 1).data
    const w = R - L + 1
    const h = B - T + 1
    const all: [number, string][] = []
    const ground: [number, string][] = []
    const at = (x: number, y: number) => {
      const k = (y * w + x) * 4
      // the text over this ground, with its own alpha
      // under a halo, the halo over the pixel
      const br = hl ? hl.r * hl.a + d[k] * (1 - hl.a) : d[k]
      const bg = hl ? hl.g * hl.a + d[k + 1] * (1 - hl.a) : d[k + 1]
      const bb = hl ? hl.b * hl.a + d[k + 2] * (1 - hl.a) : d[k + 2]
      const tr = fg.r * fg.a + br * (1 - fg.a)
      const tg = fg.g * fg.a + bg * (1 - fg.a)
      const tb = fg.b * fg.a + bb * (1 - fg.a)
      const q: [number, string] = [ratio(lum(tr, tg, tb), lum(br, bg, bb)), `rgb(${Math.round(br)},${Math.round(bg)},${Math.round(bb)})`]
      all.push(q)
      // a pixel of the text's own colour is a neighbouring letter's ink (the word beside it on the line), not ground
      if (Math.abs(d[k] - fg.r) + Math.abs(d[k + 1] - fg.g) + Math.abs(d[k + 2] - fg.b) > 24) ground.push(q)
    }
    for (let x = 0; x < w; x += 2) (at(x, 0), at(x, 1), at(x, h - 1), at(x, h - 2))
    for (let y = 0; y < h; y += 2) (at(0, y), at(1, y), at(w - 1, y), at(w - 2, y))
    // the ground: the ring's middle value once the letters' ink is left out (a ring that is mostly the text's own colour
    // is a ground of that colour); a third of the way down, so a darker or lighter side of a gradient counts
    const g = ground.length >= all.length * 0.3 ? ground : all
    g.sort((a, b) => a[0] - b[0])
    const pick = g[Math.floor(g.length / 3)] ?? [21, '']
    res.push({ i, ratio: pick[0], need: run.large ? 3 : 4.5, ground: pick[1] })
  })
  return res
}

const OUT = process.env.SKYEXT_OUT ?? path.resolve('test-results/skyext')
const SHOTS = process.env.SKYEXT_SHOTS ?? ''
const pick = <T extends { name: string }>(all: T[], env?: string) => (env ? all.filter((x) => env.split(',').includes(x.name)) : all)
const devices = pick(DEVICES, process.env.OVERLAP_DEVICES)
const times = (process.env.OVERLAP_TIMES ?? 'day,night').split(',') as (keyof typeof TIMES)[]
const langs = process.env.OVERLAP_LANGS ? process.env.OVERLAP_LANGS.split(',') : LANGS
const looks = process.env.SKYEXT_LOOKS ? process.env.SKYEXT_LOOKS.split(',') : LOOKS

async function setup(page: Page, d: Device, lang: string, look: string) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: d.top, bottom: d.bottom, left: 0, right: 0 } })
  await page.addInitScript(
    ([lang, look, cards]) => {
      localStorage.clear()
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      localStorage.setItem('muslim.sources.v1', JSON.stringify({ tipSeen: true }))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, look }))
      localStorage.setItem('muslim.home.cards.v1', JSON.stringify({ cards: (cards as string[]).map((id) => ({ id, on: true, size: 'compact' })), tilesOff: [], v: 3 }))
    },
    [lang, look, ALL_CARDS] as const,
  )
}

for (const d of devices)
  for (const time of times)
    for (const lang of langs)
      test(`skyext: ${d.name}, ${time}, ${lang}`, async ({ browser }) => {
        test.setTimeout(60_000 + looks.length * 90_000)
        const found: Finding[] = []
        const errors: string[] = []
        const blank = await (await browser.newContext()).newPage()
        for (const look of looks) {
          const screen = `home-${look}`
          const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', locale: lang })
          const page = await ctx.newPage()
          let shots = 0
          try {
            await page.clock.install({ time: new Date(TIMES[time]) })
            await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
            await namesRoute(page)
            await setup(page, d, lang, look)
            await page.goto(`/?lang=${lang}`)
            await page.locator('#root > *').first().waitFor({ timeout: 20000 })
            await page.locator(`[data-look='${look}']`).first().waitFor({ timeout: 20000 })
            await page.evaluate(() => document.fonts.ready)
            await page.waitForTimeout(1500)
            const scroller = await page.evaluateHandle(() => {
              const all = [...document.querySelectorAll('*')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4)
              all.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)
              return (all[0] ?? document.scrollingElement) as Element
            })
            if (SHOTS) {
              const dir = path.join(SHOTS, `${d.name}-${time}-${lang}`)
              fs.mkdirSync(dir, { recursive: true })
              await page.screenshot({ path: path.join(dir, `${screen}.png`) })
            }
            const max = await scroller.evaluate((e) => e.scrollHeight - e.clientHeight)
            const step = Math.max(200, Math.floor(d.h / 2))
            const stops = [...new Set([...Array.from({ length: Math.ceil(max / step) + 1 }, (_, k) => Math.min(max, k * step)), max])]
            for (const at of stops) {
              await scroller.evaluate((e, at) => ((e as HTMLElement).scrollTop = at), at)
              // the cards fade in as they come on screen: read them settled
              await page.waitForTimeout(900)
              const { out, runs } = (await page.evaluate(scan, { top: d.top, screen, at })) as { out: Finding[]; runs: Run[] }
              const shot = await page.screenshot()
              if (SHOTS) fs.writeFileSync(path.join(SHOTS, `${d.name}-${time}-${lang}`, `${screen}-at${String(at).padStart(5, '0')}.png`), shot)
              const png = shot.toString('base64')
              const cr = await blank.evaluate(contrastOf, { png, runs })
              for (const c of cr)
                if (c.ratio < c.need) {
                  const run = runs[c.i]
                  out.push({ kind: 'contrast', screen, at, detail: `«${run.t}» ${run.el} ${c.ratio.toFixed(2)} to 1 (needs ${c.need}; ${run.color} on ${c.ground})`, box: { x: Math.round(run.r.left), y: Math.round(run.r.top), w: Math.round(run.r.right - run.r.left), h: Math.round(run.r.bottom - run.r.top) } })
                }
              for (const f of out) {
                const fresh = !found.some((g) => g.kind === f.kind && g.screen === f.screen && g.detail === f.detail)
                found.push(f)
                if (SHOTS && fresh && shots < 8) {
                  shots++
                  const y = Math.max(0, f.box.y - 40)
                  const h = Math.min(d.h - y, f.box.h + 80)
                  if (h > 4) await page.screenshot({ path: path.join(SHOTS, `${d.name}-${time}-${lang}`, `${screen}-${f.kind}-${shots}.png`), clip: { x: 0, y, width: d.w, height: h } })
                }
              }
            }
          } catch (e) {
            errors.push(`${screen}: ${String(e).split('\n')[0].slice(0, 160)}`)
          } finally {
            await ctx.close()
          }
        }
        await blank.context().close()
        // one finding per screen, kind and detail
        const seen = new Map<string, Finding>()
        for (const f of found) {
          const k = `${f.screen}|${f.kind}|${f.detail.replace(/\[-?\d+–-?\d+\]/, '').replace(/ [\d.]+ to 1.*$/, '').replace(/ by [\d.]+ px| [\d.]+ px apart/, '')}`
          if (!seen.has(k)) seen.set(k, f)
        }
        const open = [...seen.values()]
        const per: Record<string, Record<string, number>> = {}
        for (const f of open) ((per[f.screen] ??= {})[f.kind] = (per[f.screen]?.[f.kind] ?? 0) + 1)
        fs.mkdirSync(OUT, { recursive: true })
        fs.writeFileSync(path.join(OUT, `${d.name}-${time}-${lang}.json`), JSON.stringify({ device: d, time, lang, base: process.env.BASE_URL, per, open, errors }, null, 1))
        test.info().annotations.push({ type: 'findings', description: `${open.length} open, ${errors.length} screens not opened` })
        if (process.env.OVERLAP_STRICT) {
          if (open.length) throw new Error(`${open.length} finding(s):\n${open.slice(0, 40).map((f) => `${f.screen} ${f.kind}: ${f.detail}`).join('\n')}`)
          if (errors.length) throw new Error(`screens not opened:\n${errors.join('\n')}`)
        }
      })
