import fs from 'node:fs'
import path from 'node:path'
import { test, type Page, type Route } from '@playwright/test'
import kaaba from './fixtures/answer-kaaba.json' with { type: 'json' }
import { namesRoute } from './names-stub'

// Add-on 0072-add263 §1, as Talal's 20:37 correction keeps it: one thing riding on another, measured on every screen of
// the app, on six devices, at day and at night, in Arabic and in English. Nothing about style: colours, fonts, ornament
// and card styles are not looked at; the checks are geometry only.
//   status   no text under the status bar at any scroll position, unless something with a background covers it there
//            (an element hit there with an opaque or frosted background, or a [data-cover] veil), or the page's scroll
//            fades it out there (talal-1216 §2: the home's 24 pt mask);
//   nav      at the page's end, with the floating bar shown, no text or control under it (the content's bottom room);
//   rail     on a page with the mushaf's margin rules (the two gold rails), no painted box crosses a rail: a card or
//            an ornament drawn over the rail; whole-width bands between the rails' ends are listed in DECOR;
//   ride     two painted boxes, neither inside the other's subtree, that overlap partly, or where the one behind
//            shows past the one in front on one to three sides only (a card peeking from behind a card, an arch
//            behind a card); a box that frames another on all four sides is a frame, not a ride;
//   glued    two neighbouring blocks of the page (whole-width painted boxes, one under the other) with no gap at all.
// Add-on 0072-add265 §6 (Talal, 30 November, on IMG_1426 and IMG_1427), two more, on the home's screens:
//   marks    at the home's end, the «i» and the palm (BrandMarks) drawn, at least 20 px high, on screen and not under the
//            floating bar;
//   ground   at the home's end, under the floating bar down to the screen's bottom edge (the bar, the gap under it and the
//            home indicator's safe area), the first painted thing behind the bar is the page's own ground (the look's
//            page: its paper or its backdrop), never the column's or the body's colour.
// Intended ornament is marked data-decor in the app and excluded; DECOR below names the ornaments that were already
// whole-width by design (the hero, the bands, the colophon).
//
// The devices (CSS px and the safe-area insets measured in the simulator, relay/w1/0072-review-queue/overlap263/
// insets.md): the insets are set in Chrome through the DevTools protocol (Emulation.setSafeAreaInsetsOverride), so
// env(safe-area-inset-*) holds the phone's values.
// Day and night: the clock at 10:00 and at 22:00 Riyadh (the sky's state, the hero's colours).
// Writes OVERLAP_OUT/<device>-<time>-<lang>.json (default test-results/overlap263) with each finding; with
// OVERLAP_STRICT=1 a finding not in KNOWN fails the test.
//   OVERLAP_DEVICES=16pro,se OVERLAP_TIMES=day OVERLAP_LANGS=ar OVERLAP_SCREENS=home-mihrab,times \
//     BASE_URL=http://localhost:<port> npx playwright test e2e/overlap-0072-add263.spec.ts --project=mobile
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: the devices are set here')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
// each device, time and language is its own test: --workers splits them
test.describe.configure({ mode: 'parallel' })

type Device = { name: string; w: number; h: number; top: number; bottom: number; dpr: number }
// Measured on 30 November 2026 in the simulator (iOS 18.5; the Air on 26.3, the SE on 18.1), one at a time: the app's
// own bundle with a page that prints env(safe-area-inset-*), innerWidth and innerHeight (insets.md beside the shots).
// The SE and the iPad read top 0 there because the app starts with the status bar hidden (Info.plist
// UIStatusBarHidden, shown by native/status-bar.ts after the welcome); with it shown iOS gives them its 20 pt bar.
// The app is iPhone-only (TARGETED_DEVICE_FAMILY 1): on the iPad (A16) it runs in the iPhone frame, 375 × 667.
export const DEVICES: Device[] = [
  { name: '16e', w: 390, h: 844, top: 47, bottom: 34, dpr: 3 },
  { name: '16', w: 393, h: 852, top: 59, bottom: 34, dpr: 3 },
  { name: '16pro', w: 402, h: 874, top: 62, bottom: 34, dpr: 3 },
  { name: '16promax', w: 440, h: 956, top: 62, bottom: 34, dpr: 3 },
  { name: 'air', w: 420, h: 912, top: 68, bottom: 34, dpr: 3 },
  { name: 'se', w: 375, h: 667, top: 20, bottom: 0, dpr: 2 },
  { name: 'ipad', w: 375, h: 667, top: 20, bottom: 0, dpr: 2 },
]
const TIMES = { day: '2026-11-25T10:00:00+03:00', night: '2026-11-25T22:00:00+03:00' } as const
const HOME_LOOKS = ['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3', 'sky', 'original', 'drawn', 'khalil', 'zaman', 'maghribi', 'viewer']
const ALL_CARDS = ['wird', 'shortcuts', 'name', 'qudsi', 'ayah', 'hadith', 'salaf', 'mawaqif', 'ramadan', 'shareAjr', 'nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'weather']

type Screen = { name: string; url: string; look?: string; allCards?: boolean; open?: (p: Page) => Promise<unknown> }
const settingsBtn = (p: Page) => p.locator('[data-testid=mihrab-settings], header .v2-actions button[aria-haspopup="dialog"]').filter({ visible: true }).last().click()
export const SCREENS: Screen[] = [
  // the home as a reader who never arranged sees it (the default look and cards), then every look with every card
  { name: 'home', url: '/' },
  ...HOME_LOOKS.map((look) => ({ name: `home-${look}`, url: '/', look, allCards: true })),
  { name: 'times', url: '/today/times' },
  { name: 'calendar', url: '/today/calendar' },
  { name: 'mosques', url: '/today/mosques' },
  {
    name: 'ask',
    url: '/',
    open: async (p) => {
      await p.locator('#q:visible').first().fill('لماذا يعبد المسلمون الكعبة؟')
      await p.locator('button.send:visible').first().click()
      await p.locator('.turn article.card').first().waitFor({ timeout: 15000 })
    },
  },
  { name: 'library', url: '/books' },
  { name: 'reader-index', url: '/quran' },
  { name: 'reader', url: '/quran/2' },
  { name: 'names', url: '/today/names' },
  { name: 'name', url: '/today/name/1' },
  { name: 'adhkar', url: '/today/adhkar?part=morning' },
  { name: 'qudsi', url: '/today/qudsi/4' },
  { name: 'lessons', url: '/today/lesson/prayer' },
  { name: 'settings', url: '/books', open: settingsBtn },
  { name: 'about', url: '/#about' },
]

/** Findings decided as they are, each with its reason (matched by kind, screen and a piece of the detail). */
const KNOWN: { kind: string; screen?: string; has: string; why: string }[] = (() => {
  const f = path.resolve(import.meta.dirname, 'overlap-0072-add263-known.json')
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []
})()
const isKnown = (f: Finding) => KNOWN.some((k) => k.kind === f.kind && (!k.screen || f.screen.startsWith(k.screen)) && f.detail.includes(k.has))

/** Whole-width ornament by design (its own band across the page, not a card). */
const DECOR = [
  '[data-decor]',
  '.mh-hero',
  '.mh-bandrow',
  '.mh-orn',
  '.mh-orn-band',
  '.mh-colophon',
  '.v2-sky',
  '.v2-nav',
  '.topbar',
  '.dt-head',
  'header',
  '.footer-marks',
  '.sheet-backdrop',
  // the first screen's sky and hero compositions (layers, clouds, canvases): one picture, not cards
  'canvas',
  '[class*="hero"]',
  '.sky-full',
].join(',')

type Finding = { kind: 'status' | 'nav' | 'rail' | 'ride' | 'glued' | 'marks' | 'ground'; screen: string; at: number; detail: string }

/** Runs in the page: the findings at the current scroll position. */
function scan(o: { top: number; screen: string; at: number; decor: string; end: boolean; home?: boolean }) {
  const W = innerWidth
  const out: { kind: string; screen: string; at: number; detail: string }[] = []
  const name = (e: Element) => {
    const c = typeof (e as HTMLElement).className === 'string' ? (e as HTMLElement).className.trim().split(/\s+/).slice(0, 3).join('.') : ''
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
    // the content of a closed <details> is not drawn (its summary is)
    const d = e.closest('details:not([open])')
    if (d && !e.closest('summary')) return false
    for (let x: Element | null = e; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x)
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) < 0.05) return false
      // for screen readers only (clipped to nothing)
      if (/^rect\(0px,? 0px,? 0px,? 0px\)$/.test(s.clip) || s.clipPath === 'inset(50%)') return false
    }
    return true
  }
  /** The rect actually painted: cut by every ancestor that clips. */
  const clipped = (e: Element, r: DOMRect | { left: number; top: number; right: number; bottom: number }) => {
    let { left, top, right, bottom } = r
    for (let x = e.parentElement; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x)
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible' || s.contain.includes('paint')) {
        const c = x.getBoundingClientRect()
        if (s.overflowX !== 'visible') ((left = Math.max(left, c.left)), (right = Math.min(right, c.right)))
        if (s.overflowY !== 'visible') ((top = Math.max(top, c.top)), (bottom = Math.min(bottom, c.bottom)))
      }
      if (s.position === 'fixed') break
    }
    return right - left > 0.5 && bottom - top > 0.5 ? { left, top, right, bottom } : null
  }
  const coverBg = (e: Element) => {
    const s = getComputedStyle(e)
    return alpha(s.backgroundColor) >= 0.6 || s.backgroundImage !== 'none' || (s.backdropFilter && s.backdropFilter !== 'none') || e.tagName === 'IMG' || e.tagName === 'CANVAS' || e.tagName === 'VIDEO'
  }
  const isDecor = (e: Element) => !!e.closest(o.decor)

  // ---- text runs (each text node's visible line boxes)
  const texts: { el: Element; r: { left: number; top: number; right: number; bottom: number }; t: string }[] = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = n.textContent?.trim()
    const el = n.parentElement
    if (!t || !el || el.closest('svg, script, style, .sr-only, [hidden]')) continue
    const rg = document.createRange()
    rg.selectNodeContents(n)
    for (const r of rg.getClientRects()) {
      if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight) continue
      const c = clipped(el, r)
      if (c && shown(el)) texts.push({ el, r: c, t: t.slice(0, 24) })
    }
  }
  const opacityOf = (e: Element) => {
    let o = 1
    for (let x: Element | null = e; x && x !== document.documentElement; x = x.parentElement) o *= parseFloat(getComputedStyle(x).opacity)
    return o
  }
  // what covers the status bar's strip from outside the page's scroll (a veil, a cap, a glass bar: they do not move with
  // the text), opaque or frosted, at 60 % opacity or more; a [data-cover] veil wherever it is
  const covers = [...document.querySelectorAll('[data-cover], body *')]
    .filter((e) => {
      if (!e.hasAttribute('data-cover')) {
        const st = getComputedStyle(e)
        // the page's ground copied under the scroll (talal-1216 §2, status-ground.ts) is behind the text, not over it
        if (!['fixed', 'absolute', 'sticky'].includes(st.position) || e.closest('main, .mh-ground')) return false
        if (!coverBg(e)) return false
      }
      const r = e.getBoundingClientRect()
      return r.height > 0 && r.top <= 1 && shown(e) && opacityOf(e) >= 0.6
    })
    .map((e) => e.getBoundingClientRect())

  // talal-1216 §2 (Talal 16 Dec 11:36, «يتلاشى بقناع ناعم»): the home's scroll fades its top over 24 pt to the safe
  // area's foot (mihrab.css .mh-fade) in place of a veil: the page's text there fades out by design
  const sc = document.querySelector('main.scroll')
  const faded = !!sc && /gradient/.test(getComputedStyle(sc).maskImage || '')
  // ---- status: text in [0, top) not covered there. A text's box is its font's whole line (Amiri's reaches far above
  // its letters): its middle 60 % stands for the letters.
  if (o.top > 0)
    for (const x of texts) {
      const pad = (x.r.bottom - x.r.top) * 0.2
      if (x.r.top + pad >= o.top || x.r.bottom - pad <= 0) continue
      if (faded && x.el.closest('main')) continue
      const cy = (Math.max(x.r.top, 0) + Math.min(x.r.bottom, o.top)) / 2
      const cx = (Math.max(x.r.left, 0) + Math.min(x.r.right, W)) / 2
      if (covers.some((c) => c.left <= cx && cx <= c.right && c.top <= cy && cy <= c.bottom)) continue
      const stack = document.elementsFromPoint(cx, cy)
      const i = stack.findIndex((e) => e === x.el || x.el.contains(e) || e.contains(x.el))
      const above = (i < 0 ? stack : stack.slice(0, i)).filter((e) => !e.contains(x.el))
      if (above.some(coverBg)) continue
      out.push({ kind: 'status', screen: o.screen, at: o.at, detail: `«${x.t}» ${name(x.el)} at y ${Math.round(x.r.top)} under the status bar (${o.top})` })
    }

  // ---- covered: a text of the page with another painted thing drawn over its middle (not the floating bar, a sheet or
  // anything else outside the page's scroll, which pass over the page by design; not a [data-decor] ornament)
  for (const x of texts) {
    if (!x.el.closest('main') || x.r.bottom <= o.top || x.r.top >= innerHeight) continue
    const cx = (Math.max(x.r.left, 0) + Math.min(x.r.right, W)) / 2
    const cy = (x.r.top + x.r.bottom) / 2
    if (cx < 0 || cx > W) continue
    const topEl = document.elementFromPoint(cx, cy)
    if (!topEl || topEl === x.el || x.el.contains(topEl) || topEl.contains(x.el) || !topEl.closest('main') || isDecor(topEl)) continue
    if (topEl.closest('[role=dialog], .sheet, .v2-nav')) continue
    // a control's own label inside it, or two texts of one card side by side: only a painted cover counts
    let painter: Element | null = topEl
    for (; painter && painter.closest('main') && !painter.contains(x.el); painter = painter.parentElement) if (coverBg(painter) || (getComputedStyle(painter).borderTopWidth !== '0px' && painter.tagName !== 'MAIN')) break
    if (!painter || painter.contains(x.el) || !painter.closest('main')) continue
    // only where the painter itself is drawn (a 44 pt hit area round a small control is not), and not a bar that stays
    // in place while the page scrolls under it (sticky or fixed, like the floating bar)
    const pr = painter.getBoundingClientRect()
    if (cx < pr.left || cx > pr.right || cy < pr.top || cy > pr.bottom) continue
    let moving = true
    for (let y: Element | null = painter; y && y.tagName !== 'MAIN'; y = y.parentElement) if (['sticky', 'fixed'].includes(getComputedStyle(y).position)) moving = false
    if (!moving) continue
    out.push({ kind: 'ride', screen: o.screen, at: o.at, detail: `${name(painter)} over the text «${x.t}» ${name(x.el)}` })
  }

  // ---- nav: at the page's end, nothing under the floating bar
  const nav = document.querySelector('.v2-nav')
  if (o.end && nav && shown(nav) && !nav.classList.contains('is-hidden')) {
    const b = nav.getBoundingClientRect()
    for (const x of texts) {
      if (nav.contains(x.el) || x.el.closest('[role=dialog], .sheet')) continue
      if (x.r.bottom > b.top + 1 && x.r.top < b.bottom - 1 && x.r.right > b.left + 1 && x.r.left < b.right - 1)
        out.push({ kind: 'nav', screen: o.screen, at: o.at, detail: `«${x.t}» ${name(x.el)} under the floating bar at the page's end` })
    }
  }

  // ---- marks (add265 §6): at the home's end, the «i» and the palm drawn, on screen, clear of the floating bar
  if (o.end && o.home) {
    const bar = nav && shown(nav) && !nav.classList.contains('is-hidden') ? nav.getBoundingClientRect() : null
    for (const [cls, label] of [['mark-i', '«i»'], ['mark-palm', 'the palm']] as const) {
      const m = [...document.querySelectorAll(`main .footer-marks .${cls}`)].find((e) => shown(e) && e.getBoundingClientRect().height > 0)
      const r = m?.getBoundingClientRect()
      const under = r && bar && r.bottom > bar.top + 1 && r.top < bar.bottom - 1 && r.right > bar.left + 1 && r.left < bar.right - 1
      if (!m || !r) out.push({ kind: 'marks', screen: o.screen, at: o.at, detail: `${label} not drawn at the home's end` })
      else if (r.height < 20) out.push({ kind: 'marks', screen: o.screen, at: o.at, detail: `${label} ${Math.round(r.height)} px high (under 20)` })
      else if (r.bottom <= 0 || r.top >= innerHeight) out.push({ kind: 'marks', screen: o.screen, at: o.at, detail: `${label} off screen at the home's end` })
      else if (under) out.push({ kind: 'marks', screen: o.screen, at: o.at, detail: `${label} under the floating bar` })
    }
  }
  // ---- ground (add265 §6): under the floating bar, to the screen's bottom edge, the page's own ground
  const ground = [...document.querySelectorAll('main .mh-page')].find((e) => shown(e) && e.getBoundingClientRect().width >= W * 0.9) ?? null
  if (o.end && o.home && nav && shown(nav) && ground) {
    const b = nav.getBoundingClientRect()
    const ys = [b.top + 3, (b.top + b.bottom) / 2, b.bottom - 3, (b.bottom + innerHeight) / 2, innerHeight - 1].filter((y) => y < innerHeight)
    const xs = [3, W * 0.25, W / 2, W * 0.75, W - 3]
    const seen = new Set<Element>()
    // the page's own painted layers (a backdrop drawn under everything is pointer-events: none, which elementsFromPoint
    // passes over): a point they cover is the page's ground
    const painted = (e: Element) => alpha(getComputedStyle(e).backgroundColor) > 0.05 || getComputedStyle(e).backgroundImage !== 'none'
    const layers = [ground, ...ground.querySelectorAll('*')].filter((e) => painted(e) && getComputedStyle(e).pointerEvents === 'none' && shown(e) && !e.closest('[data-decor]'))
    const ownLayer = (x: number, y: number) => layers.some((e) => {
      const r = e.getBoundingClientRect()
      return r.width >= W * 0.9 && r.left <= x && x <= r.right && r.top <= y && y <= r.bottom
    })
    for (const y of ys)
      for (const x of xs) {
        const hit = document.elementsFromPoint(x, y).find((e) => !nav.contains(e) && !e.closest('[data-decor]') && (alpha(getComputedStyle(e).backgroundColor) > 0.05 || getComputedStyle(e).backgroundImage !== 'none' || e === document.documentElement))
        if (!hit || ground.contains(hit) || seen.has(hit) || ownLayer(x, y)) continue
        seen.add(hit)
        out.push({ kind: 'ground', screen: o.screen, at: o.at, detail: `${name(hit)} (${getComputedStyle(hit).backgroundColor}) under the floating bar, not the page's ground` })
      }
  }

  // ---- painted boxes: elements with a background, a border, a shadow or an image; and each svg's drawn shapes
  type Box = { el: Element; r: { left: number; top: number; right: number; bottom: number }; full: DOMRect; z: number; seq: number }
  const boxes: Box[] = []
  let seq = 0
  const scope = document.querySelector('main') ?? document.body
  for (const e of scope.querySelectorAll('*')) {
    seq++
    const tag = e.tagName.toLowerCase()
    const inSvg = !!e.closest('svg')
    if (tag === 'svg' || (inSvg && !['rect', 'path', 'circle', 'polygon', 'ellipse', 'image', 'line'].includes(tag))) continue
    if (isDecor(e) || !shown(e)) continue
    let r: DOMRect | null = null
    if (inSvg) {
      // each drawn shape of an svg on its own (an svg's box is mostly empty); not the shapes of a definition, nor a
      // fill cut by a clip path (its box is the unclipped one: the clip's own outline is drawn beside it)
      if (e.closest('defs, clipPath, mask, pattern, symbol, [clip-path]')) continue
      const s = getComputedStyle(e)
      if ((s.fill === 'none' || alpha(s.fill) < 0.05) && (s.stroke === 'none' || alpha(s.stroke) < 0.05)) continue
      r = e.getBoundingClientRect()
    } else {
      const s = getComputedStyle(e)
      const painted =
        alpha(s.backgroundColor) > 0.05 ||
        s.backgroundImage !== 'none' ||
        (parseFloat(s.borderTopWidth) > 0 && alpha(s.borderTopColor) > 0.05) ||
        (parseFloat(s.borderBottomWidth) > 0 && alpha(s.borderBottomColor) > 0.05) ||
        ['IMG', 'CANVAS', 'VIDEO'].includes(e.tagName)
      if (painted) r = e.getBoundingClientRect()
    }
    if (!r || r.width < 6 || r.height < 6 || (r.width < 24 && r.height < 24 && !inSvg)) continue
    const c = clipped(e, r)
    if (!c) continue
    const z = parseFloat(getComputedStyle(e).zIndex) || 0
    boxes.push({ el: e, r: c, full: r, z, seq })
  }
  const page = [...document.querySelectorAll('main .mh-page.is-paper')].find((e) => shown(e) && e.getBoundingClientRect().width >= W * 0.9) ?? null
  // ---- rail: the mushaf's margin rules of the paper looks (its ::before and ::after)
  if (page) {
    const pr = page.getBoundingClientRect()
    const rails: { l: number; r: number; top: number; z: number }[] = []
    for (const side of ['::before', '::after'] as const) {
      const s = getComputedStyle(page, side)
      if (s.content === 'none' || s.display === 'none') continue
      const w = parseFloat(s.width) + parseFloat(s.borderLeftWidth || '0') + parseFloat(s.borderRightWidth || '0')
      const top = pr.top + parseFloat(s.top)
      const z = parseFloat(s.zIndex) || 0
      if (s.left !== 'auto' && side === '::after') rails.push({ l: pr.left + parseFloat(s.left), r: pr.left + parseFloat(s.left) + w, top, z })
      else if (s.right !== 'auto') rails.push({ l: pr.right - parseFloat(s.right) - w, r: pr.right - parseFloat(s.right), top, z })
    }
    for (const rl of rails) {
      // the outermost box over the rail (its own children over it are the same finding)
      // a box is drawn over the rule when the page's part that holds it stacks above the rule (the page's children
      // and its ::before/::after share one stacking context)
      const zOf = (e: Element) => {
        const part = [...page.children].find((c) => c.contains(e))
        return part ? parseFloat(getComputedStyle(part).zIndex) || 0 : 0
      }
      // a card-scale box over a rule's place is a finding wherever it stacks (the rule then runs over the card, or the
      // card over the rule); a small ornament only where it is drawn over the rule
      const over = boxes.filter((b) => b.el !== page && page.contains(b.el) && b.r.bottom > rl.top + 1 && b.r.left < rl.r - 0.5 && b.r.right > rl.l + 0.5 && (b.full.width >= W * 0.35 || zOf(b.el) >= rl.z))
      for (const b of over)
        if (!over.some((c) => c !== b && c.el.contains(b.el)))
          out.push({ kind: 'rail', screen: o.screen, at: o.at, detail: `${name(b.el)} [${Math.round(b.r.left)}–${Math.round(b.r.right)}] over the rail at ${Math.round(rl.l)}–${Math.round(rl.r)}` })
    }
  }
  // ---- ride: two card-scale painted boxes of different cards (a card: the nearest .wc, .yd-kc, .home-tile, .dc-card,
  // answer card or sheet; a box outside any card is its own), partly over each other by more than 3 px, or the one
  // behind showing past the one in front on one to three sides (a card peeking from behind a card, an arch behind a
  // card); a box that frames another on all four sides is a frame, not a ride
  const UNIT = '.wc, .yd-kc, .home-tile, .dc-card, .v2-ans-card, [role=dialog]'
  // the shapes of one svg are one drawing
  const unitOf = (e: Element) => e.closest(UNIT) ?? e.closest('svg') ?? e
  // a page's own background layers (a backdrop, a veil, a glow: drawn under everything, never touched) are not cards
  const layer = (b: Box) => getComputedStyle(b.el).pointerEvents === 'none' && (b.r.right - b.r.left >= W * 0.9 || b.r.bottom - b.r.top >= innerHeight * 0.6 || !!b.el.closest('[aria-hidden=true]'))
  const big = boxes.filter((b) => b.r.right - b.r.left >= W * 0.5 && b.r.bottom - b.r.top >= 30 && b.el !== page && !(page && !page.contains(b.el)) && !layer(b))
  for (let i = 0; i < big.length; i++)
    for (let j = i + 1; j < big.length; j++) {
      const a = big[i]
      const b = big[j]
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue
      const ua = unitOf(a.el)
      const ub = unitOf(b.el)
      if (ua === ub || ua.contains(ub) || ub.contains(ua)) continue
      const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
      const iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
      if (ix <= 3 || iy <= 3) continue
      const [back, front] = a.z > b.z || (a.z === b.z && a.seq > b.seq) ? [b, a] : [a, b]
      // which sides show is read on the whole boxes (the screen's edge cuts a box without making it peek); a pair cut
      // by the screen is read where both are whole, at another scroll position
      const whole = (x: Box) => Math.abs(x.full.top - x.r.top) < 0.5 && Math.abs(x.full.bottom - x.r.bottom) < 0.5
      if (!whole(back) || !whole(front)) continue
      const out4 = [front.r.left - back.r.left, back.r.right - front.r.right, front.r.top - back.r.top, back.r.bottom - front.r.bottom]
      const inside = out4.every((d) => d >= -1)
      const frames = out4.every((d) => d >= 1)
      const peeks = out4.filter((d) => d > 1).length
      if (inside && (frames || peeks === 0)) continue
      out.push({ kind: 'ride', screen: o.screen, at: o.at, detail: `${name(back.el)} behind ${name(front.el)}: ${inside ? `shows past it on ${peeks} side(s)` : 'partly over each other'}` })
    }
  // the glass cards' stack (two pages drawn under each card): a card under a card. Since decision 411/5 (Talal, 1 December
  // 03:03) «السماء الممتدّة ٢ و٣» draw the glass card alone and only the choice `cards-glass-stack-first` draws the pages, so
  // on the looks' screens it is an open finding (e2e/overlap-0072-skyext.spec.ts measures the rest of §8 on them)
  for (const g of document.querySelectorAll('main .g2-page'))
    if (shown(g) && opacityOf(g) > 0.05 && g.getBoundingClientRect().height > 0) {
      out.push({ kind: 'ride', screen: o.screen, at: o.at, detail: `${name(g)} under a card (the stack of the glass cards' first form)` })
      break
    }
  // ---- glued: neighbouring cards, one under the other, with no gap (or touching by up to 3 px)
  const blocks = big.filter((b) => !big.some((c) => c !== b && c.el.contains(b.el))).sort((a, b) => a.r.top - b.r.top)
  for (let i = 0; i + 1 < blocks.length; i++) {
    const a = blocks[i]
    const b = blocks[i + 1]
    const gap = b.r.top - a.r.bottom
    const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
    if (ix > 1 && gap >= -3 && gap < 1 && a.r.bottom < innerHeight && b.r.top > 0 && unitOf(a.el) !== unitOf(b.el))
      out.push({ kind: 'glued', screen: o.screen, at: o.at, detail: `${name(a.el)} and ${name(b.el)} with no gap` })
  }
  return out
}

async function quiet(page: Page, d: Device, time: keyof typeof TIMES, lang: string, s: Screen) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: d.top, bottom: d.bottom, left: 0, right: 0 } })
  await page.addInitScript(
    ([lang, look, cards]) => {
      localStorage.clear()
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      localStorage.setItem('muslim.sources.v1', JSON.stringify({ tipSeen: true }))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, ...(look ? { look } : {}) }))
      if (cards) localStorage.setItem('muslim.home.cards.v1', JSON.stringify({ cards: (cards as string[]).map((id) => ({ id, on: true, size: 'compact' })), tilesOff: [], v: 3 }))
    },
    [lang, s.look ?? null, s.allCards ? ALL_CARDS : null] as const,
  )
}

// The texts the cards read (/api GETs) from OVERLAP_API (the next Worker, read-only; never the live one, CLAUDE.md §13),
// each URL fetched once for the whole run; without it a preview has no /api and those cards draw nothing.
const API = process.env.OVERLAP_API ?? ''
if (/\/\/i-muslim\.alkhammashtalal\.workers\.dev/.test(API)) throw new Error('OVERLAP_API: the live link is refused (CLAUDE.md §13)')
const apiCache = new Map<string, Promise<{ status: number; type: string; body: Buffer }>>()
async function apiGet(r: Route) {
  if (!API) return r.fallback()
  const u = new URL(r.request().url())
  const key = u.pathname + u.search
  let p = apiCache.get(key)
  if (!p) {
    p = fetch(API + key).then(async (x) => ({ status: x.status, type: x.headers.get('content-type') ?? 'application/json', body: Buffer.from(await x.arrayBuffer()) }))
    p.catch(() => apiCache.delete(key))
    apiCache.set(key, p)
  }
  const x = await p.catch(() => null)
  return x ? r.fulfill({ status: x.status, contentType: x.type, body: x.body }) : r.fulfill({ status: 503, json: { error: 'offline' } })
}

const OUT = process.env.OVERLAP_OUT ?? path.resolve('test-results/overlap263')
const pick = <T extends { name: string }>(all: T[], env?: string) => (env ? all.filter((x) => env.split(',').includes(x.name)) : all)
const devices = pick(DEVICES, process.env.OVERLAP_DEVICES)
const times = (process.env.OVERLAP_TIMES ?? 'day,night').split(',') as (keyof typeof TIMES)[]
const langs = (process.env.OVERLAP_LANGS ?? 'ar,en').split(',')
const screens = pick(SCREENS, process.env.OVERLAP_SCREENS)

for (const d of devices)
  for (const time of times)
    for (const lang of langs)
      test(`overlap: ${d.name}, ${time}, ${lang}`, async ({ browser }) => {
        test.setTimeout(60_000 + screens.length * 45_000)
        const found: Finding[] = []
        const errors: string[] = []
        const present: Record<string, string[]> = {}
        for (const s of screens) {
          // a fresh context per screen: its own storage (the look, the cards) and the device
          const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', locale: lang })
          const page = await ctx.newPage()
          try {
            await page.clock.install({ time: new Date(TIMES[time]) })
            await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
            await page.route((u) => u.pathname.startsWith('/api/'), (r) => (r.request().method() === 'GET' ? apiGet(r) : r.fulfill({ json: { ok: true } })))
            await page.route((u) => u.pathname === '/api/ask', (r) => r.fulfill({ json: { ...kaaba, answer_lang: lang } }))
            if (!API) await namesRoute(page)
            await quiet(page, d, time, lang, s)
            const q = `lang=${lang}`
            await page.goto(s.url.includes('#') ? s.url.replace('#', `?${q}#`) : `${s.url}${s.url.includes('?') ? '&' : '?'}${q}`)
            await page.locator('#root > *').first().waitFor({ timeout: 20000 })
            await page.evaluate(() => document.fonts.ready)
            await page.waitForTimeout(1500)
            if (s.open) {
              await s.open(page)
              await page.waitForTimeout(800)
            }
            // every scroll position, half a screen at a time, to the end; the end with the floating bar shown
            const scroller = await page.evaluateHandle(() => {
              const dlg = [...document.querySelectorAll('[role=dialog]')].filter((e) => e.getBoundingClientRect().height > 0).pop()
              const inside = (dlg ?? document).querySelectorAll('*')
              const all = [...inside].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4)
              all.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)
              return (all[0] ?? document.scrollingElement) as Element
            })
            const max = await scroller.evaluate((e) => e.scrollHeight - e.clientHeight)
            const step = Math.max(200, Math.floor(d.h / 2))
            const stops = [...new Set([...Array.from({ length: Math.ceil(max / step) + 1 }, (_, k) => Math.min(max, k * step)), max])]
            for (const at of stops) {
              await scroller.evaluate((e, at) => ((e as HTMLElement).scrollTop = at), at)
              await page.waitForTimeout(250)
              found.push(...((await page.evaluate(scan, { top: d.top, screen: s.name, at, decor: DECOR, end: false })) as Finding[]))
            }
            // the page's real end (a list may have grown while it was read), with the floating bar shown
            const last = await scroller.evaluate(async (e) => {
              for (let k = 0; k < 4; k++) {
                e.scrollTop = e.scrollHeight
                await new Promise((r) => setTimeout(r, 300))
              }
              return e.scrollTop
            })
            await page.evaluate(() => document.querySelector('.v2-nav')?.classList.remove('is-hidden'))
            await page.waitForTimeout(350)
            found.push(...((await page.evaluate(scan, { top: d.top, screen: s.name, at: last, decor: DECOR, end: true, home: s.url === '/' && !s.open })) as Finding[]))
            // what the screen held (the cards drawn), so a missing card is seen in the report, not taken for a pass
            present[s.name] = await page.evaluate(() => [...new Set([...document.querySelectorAll('main [data-testid], main [data-card]')].map((e) => e.getAttribute('data-testid') ?? `card:${e.getAttribute('data-card')}`))].slice(0, 80) as string[])
            if (process.env.OVERLAP_SHOTS) {
              const dir = path.join(process.env.OVERLAP_SHOTS, `${d.name}-${time}-${lang}`)
              fs.mkdirSync(dir, { recursive: true })
              await scroller.evaluate((e) => ((e as HTMLElement).scrollTop = 0))
              await page.waitForTimeout(300)
              await page.screenshot({ path: path.join(dir, `${s.name}.png`), fullPage: false })
              // the Name's niche on its own (add263 §2: the arch and the stack behind the card)
              const niche = page.locator('[data-testid=mihrab-name]')
              if (await niche.count()) {
                await niche.first().evaluate((e) => e.scrollIntoView({ block: 'center' }))
                await page.waitForTimeout(300)
                const b = await niche.first().boundingBox()
                if (b && b.height > 0 && b.y - 30 < d.h) await page.screenshot({ path: path.join(dir, `${s.name}-name.png`), clip: { x: 0, y: Math.max(0, b.y - 30), width: d.w, height: Math.min(d.h - Math.max(0, b.y - 30), b.height + 60) }, timeout: 10000 })
              }
            }
          } catch (e) {
            errors.push(`${s.name}: ${String(e).split('\n')[0].slice(0, 160)}`)
          } finally {
            await ctx.close()
          }
        }
        // one finding per screen, kind and detail (the same box at several scroll positions is one finding)
        const seen = new Map<string, Finding>()
        for (const f of found) {
          const k = `${f.screen}|${f.kind}|${f.detail.replace(/ at y -?\d+/, '').replace(/\[\d+–\d+\]/, '')}`
          if (!seen.has(k)) seen.set(k, f)
        }
        const all = [...seen.values()]
        const open = all.filter((f) => !isKnown(f))
        const per: Record<string, Record<string, number>> = {}
        for (const f of open) ((per[f.screen] ??= {})[f.kind] = (per[f.screen]?.[f.kind] ?? 0) + 1)
        fs.mkdirSync(OUT, { recursive: true })
        fs.writeFileSync(path.join(OUT, `${d.name}-${time}-${lang}.json`), JSON.stringify({ device: d, time, lang, base: process.env.BASE_URL, per, open, known: all.filter(isKnown), errors, present }, null, 1))
        test.info().annotations.push({ type: 'findings', description: `${open.length} open, ${all.length - open.length} known, ${errors.length} screens not opened` })
        if (process.env.OVERLAP_STRICT) {
          if (open.length) throw new Error(`${open.length} overlap finding(s):\n${open.slice(0, 40).map((f) => `${f.screen} ${f.kind}: ${f.detail}`).join('\n')}`)
          if (errors.length) throw new Error(`screens not opened:\n${errors.join('\n')}`)
        }
      })
