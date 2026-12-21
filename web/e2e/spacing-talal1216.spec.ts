import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { HOME_LOOKS } from '../src/v2/home/sky/look'
import { SUGGESTIONS } from '../src/config/suggestions'
import { ASK_MORE } from '../src/config/suggestions-more'
import { namesRoute } from './names-stub'

// Talal's review of 16 December 2026, §7 rule 3 (relay/w1/topics/talal-1216-review.md): «لا تلاصق ولا قص», measured on
// the home in every look, at three sizes, at day and at night. Geometry only, at every scroll position:
//   near   two buttons, or two texts of different blocks, less than 8 px apart (8 pt: CSS px are points on the iPhone).
//          A button is measured by what it paints (its box when it has a background, a border or a shadow, else its
//          text and icon), so a 44 px touch area around an icon is not taken for the icon;
//   clip   a text, a button (and what it paints: a card's fold mark) or a picture cut by an ancestor that clips
//          (overflow hidden or clip, contain paint; a scrolling box and an ellipsis are meant), more than 1 px;
//   ink    the letters of a question box higher than the box: its text, its placeholder and every question it may
//          rotate through (SUGGESTIONS and ASK_MORE), with every mark (hamza above and below, madda, shadda, dagger alif,
//          each haraka and tanwin, «الله»), by the font's own metrics (canvas measureText) in the box's line (§6.3:
//          the hamza of «أ» cut into «آ»);
//   edge   a card (a painted box with a radius, a border or a shadow) touching the screen's side, unless it is named
//          full-bleed (data-full-bleed) or is the page's own ornament (DECOR).
// A finding not in spacing-talal1216-known.json (each with its reason) fails the test; SPACING_OUT writes them all.
//   SPACING_LOOKS=mihrab,sky1 SPACING_SIZES=390 SPACING_TIMES=day BASE_URL=http://localhost:<port> \
//     npx playwright test e2e/spacing-talal1216.spec.ts --project=mobile
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: the sizes are set here')
test.describe.configure({ mode: 'parallel' })

// The three sizes of §7 (the 16e, the SE's 320 width, the Pro Max) with their measured insets (overlap-0072-add263).
const SIZES = [
  { name: '390', w: 390, h: 844, top: 47, bottom: 34 },
  { name: '320', w: 320, h: 568, top: 20, bottom: 0 },
  { name: '440', w: 440, h: 956, top: 62, bottom: 34 },
]
const TIMES = { day: '2026-11-25T10:00:00+03:00', night: '2026-11-25T22:00:00+03:00' } as const
const CARDS = ['wird', 'shortcuts', 'name', 'qudsi', 'ayah', 'hadith', 'salaf', 'mawaqif', 'nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'weather']

/** The page's own ornament and its whole-width bands (as overlap-0072-add263's DECOR). */
const DECOR = ['[data-decor]', '[data-full-bleed]', '[class*="glow"]', '[class*="backdrop"]', '.mh-hero', '.mh-bandrow', '.mh-orn', '.mh-orn-band', '.mh-colophon', '.v2-sky', '.v2-nav', '.topbar', 'header', '.footer-marks', '.sheet-backdrop', 'canvas', '[class*="hero"]', '.sky-full'].join(',')

type Finding = { kind: 'near' | 'clip' | 'ink' | 'edge'; at: number; detail: string }
const KNOWN: { kind: string; look?: string; has: string; why: string }[] = (() => {
  const f = path.resolve(import.meta.dirname, 'spacing-talal1216-known.json')
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []
})()

/** Runs in the page: the findings on screen now. */
function scan(o: { at: number; decor: string; top: number; bottom: number; asks: string[] }) {
  const W = innerWidth
  const H = innerHeight
  const out: { kind: string; at: number; detail: string }[] = []
  const name = (e: Element) => {
    const c = typeof (e as HTMLElement).className === 'string' ? (e as HTMLElement).className.trim().split(/\s+/).slice(0, 2).join('.') : ''
    const t = e.getAttribute('data-testid') ?? e.getAttribute('data-card')
    return `${e.tagName.toLowerCase()}${c ? '.' + c : ''}${t ? `[${t}]` : ''}`
  }
  const alpha = (c: string) => {
    const m = c.match(/rgba?\(([^)]+)\)/)
    if (!m) return c === 'transparent' ? 0 : 1
    const p = m[1].split(/[ ,/]+/).filter(Boolean)
    return p.length > 3 ? parseFloat(p[3]) : 1
  }
  const shown = (e: Element) => {
    if (e.closest('details:not([open])') && !e.closest('summary')) return false
    for (let x: Element | null = e; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x)
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) < 0.05) return false
      if (/^rect\(0px,? 0px,? 0px,? 0px\)$/.test(s.clip) || s.clipPath === 'inset(50%)') return false
    }
    return true
  }
  const fixed = (e: Element) => {
    for (let x: Element | null = e; x; x = x.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(x).position)) return true
    return false
  }
  const painted = (e: Element) => {
    const s = getComputedStyle(e)
    return alpha(s.backgroundColor) >= 0.15 || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) + parseFloat(s.borderLeftWidth) > 0 || s.boxShadow !== 'none'
  }
  type R = { left: number; top: number; right: number; bottom: number }
  const onScreen = (r: R) => r.bottom > o.top && r.top < H - o.bottom && r.right > 0 && r.left < W
  /** What a control paints: its box when painted, else its text and icons. */
  const inkOf = (e: Element): R | null => {
    if (painted(e)) return e.getBoundingClientRect()
    let u: R | null = null
    const add = (r: R) => {
      if (r.right - r.left < 0.5 || r.bottom - r.top < 0.5) return
      u = u ? { left: Math.min(u.left, r.left), top: Math.min(u.top, r.top), right: Math.max(u.right, r.right), bottom: Math.max(u.bottom, r.bottom) } : { ...r }
    }
    const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!n.textContent?.trim() || !n.parentElement || !shown(n.parentElement)) continue
      const rg = document.createRange()
      rg.selectNodeContents(n)
      for (const r of rg.getClientRects()) add(r)
    }
    for (const x of e.querySelectorAll('svg, img, [class*="icon"]')) if (shown(x)) add(x.getBoundingClientRect())
    for (const x of e.querySelectorAll('*')) if (x !== e && painted(x) && shown(x)) add(x.getBoundingClientRect())
    return u
  }
  const gap = (a: R, b: R) => {
    const dx = Math.max(a.left - b.right, b.left - a.right)
    const dy = Math.max(a.top - b.bottom, b.top - a.bottom)
    if (dx < 0 && dy >= 0) return dy
    if (dy < 0 && dx >= 0) return dx
    return null // apart on both axes (diagonal), or over each other (overlap-0072-add263's ride)
  }
  const CONTROL = 'button, a[href], [role=button], [role=radio], [role=tab], [role=switch], input:not([type=hidden]), textarea, select, summary'

  // near: buttons
  const controls = [...document.querySelectorAll(CONTROL)]
    .filter((e) => !e.parentElement?.closest(CONTROL) && !e.closest(o.decor) && shown(e))
    .map((e) => ({ e, r: inkOf(e), f: fixed(e) }))
    .filter((x): x is { e: Element; r: R; f: boolean } => !!x.r && onScreen(x.r))
  for (let i = 0; i < controls.length; i++)
    for (let j = i + 1; j < controls.length; j++) {
      const a = controls[i]
      const b = controls[j]
      if (a.f !== b.f || a.e.contains(b.e) || b.e.contains(a.e)) continue
      const g = gap(a.r, b.r)
      if (g !== null && g < 8) out.push({ kind: 'near', at: o.at, detail: `${name(a.e)} and ${name(b.e)} ${g.toFixed(1)} px apart` })
    }
  // near: texts of different blocks (a card, a section, a button: one block's own lines are its typography)
  const UNIT = `[data-card], .yd-frame, .wc, .mh-card, section, form, header, nav, footer, li, label, ${CONTROL}`
  const texts: { el: Element; unit: Element | null; r: R; f: boolean }[] = []
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const el = n.parentElement
    if (!n.textContent?.trim() || !el || el.closest('svg, script, style, .sr-only, [hidden]') || el.closest(o.decor) || !shown(el)) continue
    const rg = document.createRange()
    rg.selectNodeContents(n)
    for (const r of rg.getClientRects()) if (r.width >= 1 && r.height >= 1 && onScreen(r)) texts.push({ el, unit: el.closest(UNIT), r, f: fixed(el) })
  }
  const outside = texts.filter((t) => !t.el.closest(CONTROL))
  for (let i = 0; i < outside.length; i++)
    for (let j = i + 1; j < outside.length; j++) {
      const a = outside[i]
      const b = outside[j]
      if (a.f !== b.f || a.unit === b.unit || (a.unit && b.unit && (a.unit.contains(b.unit) || b.unit.contains(a.unit)))) continue
      const g = gap(a.r, b.r)
      if (g !== null && g < 8) out.push({ kind: 'near', at: o.at, detail: `«${a.el.textContent!.trim().slice(0, 16)}» and «${b.el.textContent!.trim().slice(0, 16)}» (${name(a.el)} / ${name(b.el)}) ${g.toFixed(1)} px apart` })
    }

  // clip: texts, buttons and pictures cut by an ancestor that clips
  const cutBy = (e: Element, r: R) => {
    for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) {
      const s = getComputedStyle(x)
      if (s.position === 'fixed') break
      const paint = s.contain.includes('paint') || s.contain === 'strict' || s.contain === 'content'
      const hx = s.overflowX === 'hidden' || s.overflowX === 'clip' || paint
      const hy = s.overflowY === 'hidden' || s.overflowY === 'clip' || paint
      if (!hx && !hy) continue
      if (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none') return null
      const c = x.getBoundingClientRect()
      const past = Math.max(hx ? c.left - r.left : 0, hx ? r.right - c.right : 0, hy ? c.top - r.top : 0, hy ? r.bottom - c.bottom : 0)
      // a box scrolled out of its own window (a row, a carousel) is not cut: only one partly in it
      const partly = r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom
      if (past > 1 && partly) return { x, past }
    }
    return null
  }
  const seen = new Set<Element>()
  for (const t of texts) {
    if (seen.has(t.el)) continue
    const c = cutBy(t.el, t.r)
    if (!c) continue
    seen.add(t.el)
    out.push({ kind: 'clip', at: o.at, detail: `«${t.el.textContent!.trim().slice(0, 16)}» (${name(t.el)}) cut ${c.past.toFixed(1)} px by ${name(c.x)}` })
  }
  for (const c of controls) {
    const k = cutBy(c.e, c.e.getBoundingClientRect())
    if (k) out.push({ kind: 'clip', at: o.at, detail: `${name(c.e)} cut ${k.past.toFixed(1)} px by ${name(k.x)}` })
  }
  // what a button paints inside it (a card's fold mark, §6.1): its painted parts, each whole
  for (const c of controls)
    for (const e of c.e.querySelectorAll('*')) {
      if (!painted(e) || e.closest(o.decor) || !shown(e)) continue
      const r = e.getBoundingClientRect()
      if (r.width < 12 || r.height < 12 || r.width > 120 || r.height > 120 || !onScreen(r)) continue
      const k = cutBy(e, r)
      if (k) out.push({ kind: 'clip', at: o.at, detail: `${name(e)} in ${name(c.e)} cut ${k.past.toFixed(1)} px by ${name(k.x)}` })
    }
  for (const e of document.querySelectorAll('main img')) {
    if (e.closest(o.decor) || !shown(e)) continue
    const r = e.getBoundingClientRect()
    if (!onScreen(r)) continue
    const k = cutBy(e, r)
    if (k) out.push({ kind: 'clip', at: o.at, detail: `${name(e)} cut ${k.past.toFixed(1)} px by ${name(k.x)}` })
  }

  // ink: a question box's letters inside its box (the font's metrics, the box's line)
  const cv = document.createElement('canvas').getContext('2d')!
  // every mark, each on the tallest letter (lam): the hamza forms and madda, each haraka and tanwin, sukun, shadda,
  // the dagger alif, and «الله» (the fonts draw its shadda and dagger alif themselves)
  const MARKS = ['أ', 'إ', 'آ', 'ؤ', 'ئ', 'لَ', 'لُ', 'لِ', 'لً', 'لٌ', 'لٍ', 'لْ', 'لّ', 'لٰ', 'الله']
  for (const e of document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('textarea, input[type=text], input[type=search], input:not([type])')) {
    const r = e.getBoundingClientRect()
    if (!shown(e) || !onScreen(r)) continue
    const text = e.value || e.placeholder
    const s = getComputedStyle(e)
    cv.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
    // the box rotates its questions (reduced motion holds one), so it must hold the tallest letters and marks of any
    let m = cv.measureText(text || 'ا')
    let worst = text
    for (const q of [...o.asks, ...MARKS]) {
      const x = cv.measureText(q)
      if (x.actualBoundingBoxAscent <= m.actualBoundingBoxAscent) continue
      m = x
      worst = q
    }
    const face = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent
    const lh = s.lineHeight === 'normal' ? face : parseFloat(s.lineHeight)
    const top = r.top + parseFloat(s.borderTopWidth)
    const baseline = top + parseFloat(s.paddingTop) + (lh - face) / 2 + m.fontBoundingBoxAscent - e.scrollTop
    const over = top - (baseline - m.actualBoundingBoxAscent)
    if (over > 0.2) out.push({ kind: 'ink', at: o.at, detail: `${name(e)}: «${worst.slice(0, 20)}» rises ${over.toFixed(1)} px above its box (${s.fontFamily.split(',')[0]} ${s.fontSize})` })
  }

  // edge: a card on the screen's side
  for (const e of document.querySelectorAll('main *, #root > * *')) {
    if (seen.has(e)) continue
    const r = e.getBoundingClientRect()
    if (r.width < 80 || r.height < 36 || !onScreen(r) || r.height > H * 0.9) continue
    if (!(r.left < 1 || r.right > W - 1)) continue
    const s = getComputedStyle(e)
    if (!painted(e) || (parseFloat(s.borderTopLeftRadius) <= 2 && s.boxShadow === 'none' && parseFloat(s.borderLeftWidth) === 0)) continue
    if (e.closest(o.decor) || fixed(e) || !shown(e)) continue
    // a row that scrolls sideways (the chips) carries its items past the side by design
    let rolls = false
    for (let x = e.parentElement; x && !rolls; x = x.parentElement) rolls = /(auto|scroll)/.test(getComputedStyle(x).overflowX) && x.scrollWidth > x.clientWidth + 1
    if (rolls) continue
    seen.add(e)
    out.push({ kind: 'edge', at: o.at, detail: `${name(e)} at ${r.left.toFixed(0)}–${r.right.toFixed(0)} of ${W}` })
  }
  return out
}

async function home(page: Page, look: string, size: (typeof SIZES)[number], time: keyof typeof TIMES) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: size.top, bottom: size.bottom, left: 0, right: 0 } })
  await page.clock.install({ time: new Date(TIMES[time]) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 503, json: { error: 'offline' } }))
  await namesRoute(page)
  await page.addInitScript(
    ([look, cards]) => {
      localStorage.clear()
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      localStorage.setItem('muslim.sources.v1', JSON.stringify({ tipSeen: true }))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look }))
      localStorage.setItem('muslim.home.cards.v1', JSON.stringify({ cards: (cards as string[]).map((id) => ({ id, on: true, size: 'compact' })), tilesOff: [], v: 3 }))
    },
    [look, CARDS] as const,
  )
  await page.goto('/?lang=ar')
  await page.locator('#root > *').first().waitFor({ timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1500)
}

const pick = (all: string[], env?: string) => (env ? all.filter((x) => env.split(',').includes(x)) : all)
const looks = pick([...HOME_LOOKS], process.env.SPACING_LOOKS)
const sizes = SIZES.filter((s) => pick(SIZES.map((x) => x.name), process.env.SPACING_SIZES).includes(s.name))
const times = pick(['day', 'night'], process.env.SPACING_TIMES) as (keyof typeof TIMES)[]
const OUT = process.env.SPACING_OUT
/** Every question an Arabic question box may show (the home is opened in Arabic). */
const ASKS = [...new Set([...SUGGESTIONS.ar, ...ASK_MORE.ar])]

for (const look of looks)
  for (const size of sizes)
    for (const time of times)
      test(`spacing: ${look}, ${size.name}, ${time}`, async ({ browser }) => {
        test.setTimeout(120_000)
        const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', locale: 'ar', reducedMotion: 'reduce' })
        const page = await ctx.newPage()
        const found: Finding[] = []
        try {
          await home(page, look, size, time)
          const scroller = await page.evaluateHandle(() => {
            const all = [...document.querySelectorAll('*')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4)
            all.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)
            return (all[0] ?? document.scrollingElement) as Element
          })
          const max = await scroller.evaluate((e) => e.scrollHeight - e.clientHeight)
          const step = Math.max(200, Math.floor(size.h / 2))
          const stops = [...new Set([...Array.from({ length: Math.ceil(max / step) + 1 }, (_, k) => Math.min(max, k * step)), max])]
          for (const at of stops) {
            await scroller.evaluate((e, at) => ((e as HTMLElement).scrollTop = at), at)
            await page.waitForTimeout(200)
            found.push(...((await page.evaluate(scan, { at, decor: DECOR, top: size.top, bottom: size.bottom, asks: ASKS })) as Finding[]))
          }
          // every card that opens, opened in turn (§6.1: the fold button of an open card), its head and what follows
          const folded = await page.evaluate(() => [...document.querySelectorAll('button.yd-kc[data-state=folded][data-testid]')].map((e) => e.getAttribute('data-testid')!))
          for (const id of folded) {
            const b = page.locator(`button.yd-kc[data-testid="${id}"]`).first()
            if (!(await b.count()) || (await b.getAttribute('data-state')) !== 'folded') continue
            await b.evaluate((e) => e.scrollIntoView({ block: 'center' }))
            await b.click({ timeout: 5000 }).catch(() => undefined)
            await page.waitForTimeout(300)
            const top = await scroller.evaluate((sc, id) => {
              const e = document.querySelector(`[data-testid="${id}"]`)
              if (!e) return null
              const at = sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top
              return sc.scrollTop + e.getBoundingClientRect().top - at - 80
            }, id)
            if (top === null) continue
            for (const at of [Math.max(0, top), Math.max(0, top) + Math.floor(size.h / 2)]) {
              await scroller.evaluate((e, at) => ((e as HTMLElement).scrollTop = at), at)
              await page.waitForTimeout(200)
              found.push(...((await page.evaluate(scan, { at: -1, decor: DECOR, top: size.top, bottom: size.bottom, asks: ASKS })).map((f) => ({ ...f, detail: `${f.detail} (${id} open)` })) as Finding[]))
            }
          }
        } finally {
          await ctx.close()
        }
        // one line per finding, whatever the scroll position it was seen at
        const uniq = [...new Map(found.map((f) => [`${f.kind} ${f.detail}`, f])).values()]
        if (OUT) {
          fs.mkdirSync(OUT, { recursive: true })
          fs.writeFileSync(path.join(OUT, `${look}-${size.name}-${time}.json`), JSON.stringify(uniq, null, 1))
        }
        const fresh = uniq.filter((f) => !KNOWN.some((k) => k.kind === f.kind && (!k.look || k.look === look) && f.detail.includes(k.has)))
        expect(fresh.map((f) => `${f.kind} (at ${f.at}): ${f.detail}`)).toEqual([])
      })
