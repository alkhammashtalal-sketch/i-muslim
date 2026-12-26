import type { Page } from '@playwright/test'

// CLAUDE.md §8 read on a page as it is drawn, for every spec that looks at it: the geometry of «لا تلاصق ولا قص» (scan, written for
// spacing-talal1216.spec.ts, where its four findings are told), and «لا كرت داخل كرت», the gap of two controls, no letter-spacing on
// Arabic and no Latin in an Arabic line (measure, written for ink-rules-140.spec.ts).
//   e2e/spacing-talal1216.spec.ts, e2e/ink-rules-140.spec.ts, e2e/rules-screens-1225.spec.ts
export type Finding = { kind: 'near' | 'clip' | 'ink' | 'edge'; at: number; detail: string }

/** The page's own ornament and its whole-width bands (as overlap-0072-add263's DECOR). */
export const DECOR = ['[data-decor]', '[data-full-bleed]', '[class*="glow"]', '[class*="backdrop"]', '.mh-hero', '.mh-bandrow', '.mh-orn', '.mh-orn-band', '.mh-colophon', '.v2-sky', '.v2-nav', '.topbar', 'header', '.footer-marks', '.sheet-backdrop', 'canvas', '[class*="hero"]', '.sky-full'].join(',')

/** Runs in the page: the findings on screen now. `within`: only what stands in that box (an open sheet, not the page behind it). */
export function scan(o: { at: number; decor: string; top: number; bottom: number; asks: string[]; within?: string }) {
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
  const box = o.within ? document.querySelector(o.within) : null
  const shown = (e: Element) => {
    if (box && !box.contains(e)) return false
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
  /** What a control paints: its box when painted, else its text and icons (`words`: those alone). */
  const inkOf = (e: Element, words = false): R | null => {
    if (!words && painted(e)) return e.getBoundingClientRect()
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
  // What rolls beside a part that stands (a page's head, its foot bar) passes it at every distance, and behind it too: the two are
  // compared where the rolling part stands still, its start by a head and its end by a bar at the foot.
  type At = { e: Element; r: R; w: Element | null }
  /** The window a thing rolls with: the nearest box round it that rolls down; for what sticks to a side of that box (a sheet's head),
   *  the next one out; none for what is fixed to the screen. */
  const windowOf = (e: Element): Element | null => {
    let sticks = false
    for (let x: Element | null = e; x; x = x.parentElement) {
      const s = getComputedStyle(x)
      if (x !== e && /(auto|scroll)/.test(s.overflowY) && x.scrollHeight > x.clientHeight + 1) {
        if (!sticks) return x
        sticks = false
      }
      if (s.position === 'fixed') return null
      if (s.position === 'sticky') sticks = true
    }
    return null
  }
  const passing = (a: At, b: At) => {
    const past = (p: At, q: At) => {
      const w = p.w
      if (!w || w === q.w || (q.w && w.contains(q.w))) return false // (they roll together)
      const c = w.getBoundingClientRect()
      const foot = (q.r.top + q.r.bottom) / 2 > (c.top + c.bottom) / 2
      return foot ? w.scrollHeight - w.clientHeight - w.scrollTop > 1 : w.scrollTop > 0
    }
    return past(a, b) || past(b, a)
  }
  /** Rolls down by design; not a shelf that rolls sideways and is a few points short of what stands in it (its overflow-y is then
   *  «auto» too, by the engine's own reckoning): what it cuts is cut. */
  const down = (x: Element, s: CSSStyleDeclaration) =>
    /(auto|scroll)/.test(s.overflowY) && x.scrollHeight > x.clientHeight + 1 && !(/(auto|scroll)/.test(s.overflowX) && x.scrollWidth > x.clientWidth + 1 && x.scrollHeight - x.clientHeight < 24)
  /** What a thing's windows show of it: what they have rolled past their sides is out of the reader's sight (null: all of it). */
  const inWindows = (e: Element, r: R): R | null => {
    const v = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    let at = getComputedStyle(e).position
    for (let x = e.parentElement; x; x = x.parentElement) {
      const s = getComputedStyle(x)
      if (at === 'fixed') break
      // (what is placed goes by the box it is placed in)
      if (at === 'absolute' && s.position === 'static' && s.transform === 'none') continue
      at = s.position
      const c = x.getBoundingClientRect()
      if (/(auto|scroll)/.test(s.overflowX) && x.scrollWidth > x.clientWidth + 1) [v.left, v.right] = [Math.max(v.left, c.left), Math.min(v.right, c.right)]
      if (down(x, s)) [v.top, v.bottom] = [Math.max(v.top, c.top), Math.min(v.bottom, c.bottom)]
      if (v.right - v.left < 1 || v.bottom - v.top < 1) return null
    }
    return v
  }
  // The rows of one list, each as wide as the list, with a line between them or none: they touch by design, and what stands apart
  // is what they show (a row's words from the next row's).
  const rows = (a: Element, b: Element) => {
    let [p, q] = [a, b]
    while (p.parentElement && !p.parentElement.contains(b)) p = p.parentElement
    while (q.parentElement && !q.parentElement.contains(a)) q = q.parentElement
    const own = (e: Element) => alpha(getComputedStyle(e).backgroundColor) >= 0.15 || getComputedStyle(e).boxShadow !== 'none' || parseFloat(getComputedStyle(e).borderTopLeftRadius) >= 4
    const [r, t] = [p.getBoundingClientRect(), q.getBoundingClientRect()]
    return a.classList[0] === b.classList[0] && (p.tagName === q.tagName || (p === a && q === b)) && Math.abs(r.width - t.width) < 1 && r.width > p.parentElement!.clientWidth * 0.8 && ![a, b, p, q].some(own)
  }

  // near: buttons
  const controls = [...document.querySelectorAll(CONTROL)]
    .filter((e) => !e.parentElement?.closest(CONTROL) && !e.closest(o.decor) && shown(e))
    .map((e) => {
      const r = inkOf(e)
      return { e, r: r && inWindows(e, r), f: fixed(e), w: windowOf(e) }
    })
    .filter((x): x is { e: Element; r: R; f: boolean; w: Element | null } => !!x.r && onScreen(x.r))
  for (let i = 0; i < controls.length; i++)
    for (let j = i + 1; j < controls.length; j++) {
      const a = controls[i]
      const b = controls[j]
      if (a.f !== b.f || a.e.contains(b.e) || b.e.contains(a.e) || passing(a, b)) continue
      const words = rows(a.e, b.e) ? [inkOf(a.e, true), inkOf(b.e, true)] : null
      const g = words ? (words[0] && words[1] ? gap(words[0], words[1]) : null) : gap(a.r, b.r)
      if (g !== null && g < 8) out.push({ kind: 'near', at: o.at, detail: `${name(a.e)} and ${name(b.e)} ${g.toFixed(1)} px apart` })
    }
  // near: texts of different blocks (a card, a section, a button: one block's own lines are its typography)
  const UNIT = `[data-card], .yd-frame, .wc, .mh-card, section, form, header, nav, footer, li, label, ${CONTROL}`
  const texts: { el: Element; unit: Element | null; r: R; f: boolean; w: Element | null }[] = []
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const el = n.parentElement
    if (!n.textContent?.trim() || !el || el.closest('svg, script, style, .sr-only, [hidden]') || el.closest(o.decor) || !shown(el)) continue
    const rg = document.createRange()
    rg.selectNodeContents(n)
    for (const all of rg.getClientRects()) {
      const r = all.width >= 1 && all.height >= 1 ? inWindows(el, all) : null
      if (r && onScreen(r)) texts.push({ el, unit: el.closest(UNIT), r, f: fixed(el), w: windowOf(el) })
    }
  }
  const outside = texts.filter((t) => !t.el.closest(CONTROL))
  for (let i = 0; i < outside.length; i++)
    for (let j = i + 1; j < outside.length; j++) {
      const a = outside[i]
      const b = outside[j]
      if (a.f !== b.f || a.unit === b.unit || (a.unit && b.unit && (a.unit.contains(b.unit) || b.unit.contains(a.unit)))) continue
      if (passing({ e: a.el, r: a.r, w: a.w }, { e: b.el, r: b.r, w: b.w })) continue
      // the points of one list are one block, as a paragraph's lines are
      if (a.unit?.tagName === 'LI' && b.unit?.tagName === 'LI' && a.unit.parentElement === b.unit.parentElement && !painted(a.unit) && !painted(b.unit)) continue
      const g = gap(a.r, b.r)
      if (g !== null && g < 8) out.push({ kind: 'near', at: o.at, detail: `«${a.el.textContent!.trim().slice(0, 16)}» and «${b.el.textContent!.trim().slice(0, 16)}» (${name(a.el)} / ${name(b.el)}) ${g.toFixed(1)} px apart` })
    }

  // clip: texts, buttons and pictures cut by an ancestor that clips
  const cutBy = (e: Element, all: R) => {
    let r: R = { left: all.left, top: all.top, right: all.right, bottom: all.bottom }
    for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) {
      const s = getComputedStyle(x)
      if (s.position === 'fixed') break
      // a table wider than the phone, a shelf, a page: what their own window has rolled past its side is not cut by the card round it
      const w = x.getBoundingClientRect()
      if (/(auto|scroll)/.test(s.overflowX) && x.scrollWidth > x.clientWidth + 1) r = { ...r, left: Math.max(r.left, w.left), right: Math.min(r.right, w.right) }
      if (down(x, s)) r = { ...r, top: Math.max(r.top, w.top), bottom: Math.min(r.bottom, w.bottom) }
      if (r.right <= r.left || r.bottom <= r.top) return null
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

/** The geometric rules (card, glue, spacing, latin) over the whole page, or the open sheet. */
export const measure = (page: Page, lang: string) =>
  page.evaluate((lang) => {
    const out: string[] = []
    const dlg = document.querySelector('dialog[open]')
    const scope: Element = dlg ?? document.body
    const AR = /[؀-ۿ]/
    const seen = (e: Element) => {
      // (what a closed fold holds has its boxes all the same, under what follows the fold: no reader sees it)
      if (!e.checkVisibility()) return false
      const r = e.getBoundingClientRect()
      const s = getComputedStyle(e)
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[inert], [aria-hidden="true"], .sr-only')
    }
    const name = (e: Element) => {
      const c = typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''
      return `${e.tagName.toLowerCase()}${c} «${(e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24)}»`
    }
    const clear = (c: string) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
    // a painted box: a ground of its own, a border on three sides or more, or a shadow (inset hairlines count)
    const painted = (e: Element) => {
      const s = getComputedStyle(e)
      const sides = ['Top', 'Right', 'Bottom', 'Left'].filter((k) => parseFloat(s.getPropertyValue(`border-${k.toLowerCase()}-width`)) > 0 && !clear(s.getPropertyValue(`border-${k.toLowerCase()}-color`))).length
      return !clear(s.backgroundColor) || s.backgroundImage !== 'none' || sides >= 3 || (s.boxShadow !== 'none' && !/^rgba\([^)]*,\s*0\)/.test(s.boxShadow))
    }
    const rounded = (e: Element) => parseFloat(getComputedStyle(e).borderTopLeftRadius) > 0 || parseFloat(getComputedStyle(e).borderTopRightRadius) > 0
    const control = 'a, button, input, select, textarea, summary, label, [role="button"], [role="switch"], [role="radio"], [role="tab"]'
    const DECOR = '.v2-nav, .ink-light, .sheet-backdrop, [data-decor], [data-full-bleed], canvas, svg'
    // card in card
    const card = (e: Element) => !e.matches(control) && !e.closest(DECOR) && seen(e) && rounded(e) && painted(e) && e.getBoundingClientRect().height >= 48
    const cards = [...scope.querySelectorAll('*')].filter(card)
    for (const c of cards) {
      for (let p = c.parentElement; p && p !== scope.parentElement; p = p.parentElement) {
        if (p === dlg) break
        if (cards.includes(p) && c.getBoundingClientRect().width >= p.getBoundingClientRect().width / 2) {
          out.push(`card: ${name(c)} inside ${name(p)}`)
          break
        }
      }
    }
    // glue: what each control paints
    // (as scan has them: what rolls beside a part that stands, and the rows of one list)
    const windowOf = (e: Element): Element | null => {
      let sticks = false
      for (let x: Element | null = e; x; x = x.parentElement) {
        const s = getComputedStyle(x)
        if (x !== e && /(auto|scroll)/.test(s.overflowY) && x.scrollHeight > x.clientHeight + 1) {
          if (!sticks) return x
          sticks = false
        }
        if (s.position === 'fixed') return null
        if (s.position === 'sticky') sticks = true
      }
      return null
    }
    const rolls = (p: Element, q: Element) => {
      const [w, o] = [windowOf(p), windowOf(q)]
      if (!w || w === o || (o && w.contains(o))) return false
      const [c, r] = [w.getBoundingClientRect(), q.getBoundingClientRect()]
      return (r.top + r.bottom) / 2 > (c.top + c.bottom) / 2 ? w.scrollHeight - w.clientHeight - w.scrollTop > 1 : w.scrollTop > 0
    }
    const rows = (a: Element, b: Element) => {
      let [p, q] = [a, b]
      while (p.parentElement && !p.parentElement.contains(b)) p = p.parentElement
      while (q.parentElement && !q.parentElement.contains(a)) q = q.parentElement
      const own = (e: Element) => !clear(getComputedStyle(e).backgroundColor) || getComputedStyle(e).boxShadow !== 'none' || parseFloat(getComputedStyle(e).borderTopLeftRadius) >= 4
      const [r, t] = [p.getBoundingClientRect(), q.getBoundingClientRect()]
      return a.classList[0] === b.classList[0] && (p.tagName === q.tagName || (p === a && q === b)) && Math.abs(r.width - t.width) < 1 && r.width > p.parentElement!.clientWidth * 0.8 && ![a, b, p, q].some(own)
    }
    const box = (e: Element, words = false) => {
      if (!words && painted(e)) return e.getBoundingClientRect()
      // an ayah's marker by its own box, 28 points, that its ring stands inside: in «حبر» the ring is a letter of the Complex's font, whose
      // face is 49 points high for a ring of 25, and two of them on two lines were read 3.8 apart (run 51995730940), not 24.8
      const ring = e.querySelector(':scope > .mkp')
      if (ring) return ring.getBoundingClientRect()
      const rs: DOMRect[] = []
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
      for (let t = w.nextNode(); t; t = w.nextNode()) if (t.textContent?.trim() && !t.parentElement?.closest('.sr-only')) {
        const r = document.createRange()
        r.selectNodeContents(t)
        rs.push(...r.getClientRects())
      }
      for (const g of e.querySelectorAll('svg, img')) rs.push(g.getBoundingClientRect())
      const v = rs.filter((r) => r.width > 0 && r.height > 0)
      if (!v.length) return null
      const x = Math.min(...v.map((r) => r.left))
      const y = Math.min(...v.map((r) => r.top))
      return new DOMRect(x, y, Math.max(...v.map((r) => r.right)) - x, Math.max(...v.map((r) => r.bottom)) - y)
    }
    const ctl = [...scope.querySelectorAll('a[href], button, [role="button"], [role="switch"], [role="radio"], [role="tab"], summary')]
      .filter((e) => seen(e) && !e.closest('.v2-nav'))
      .filter((e, _, all) => !all.some((o) => o !== e && o.contains(e)))
      // (only the part of it in its own window: what is under a page's foot bar is painted nowhere)
      .map((e) => {
        const [r, c] = [box(e), windowOf(e)?.getBoundingClientRect()]
        if (!r || !c) return { e, r }
        const [top, bottom] = [Math.max(r.top, c.top), Math.min(r.bottom, c.bottom)]
        return { e, r: bottom - top > 0.5 ? new DOMRect(r.left, top, r.width, bottom - top) : null }
      })
      .filter((x): x is { e: Element; r: DOMRect } => !!x.r)
    for (let i = 0; i < ctl.length; i++)
      for (let j = i + 1; j < ctl.length; j++) {
        if (rolls(ctl[i].e, ctl[j].e) || rolls(ctl[j].e, ctl[i].e)) continue
        const words = rows(ctl[i].e, ctl[j].e)
        const a = (words && box(ctl[i].e, true)) || ctl[i].r
        const b = (words && box(ctl[j].e, true)) || ctl[j].r
        const vy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        const vx = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        let gap: number | null = null
        if (vy > 0 && vx <= 0) gap = Math.max(a.left, b.left) - Math.min(a.right, b.right)
        else if (vx > 0 && vy <= 0) gap = Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)
        if (gap !== null && gap < 8 - 0.5) out.push(`glue: ${name(ctl[i].e)} and ${name(ctl[j].e)} ${gap.toFixed(1)} px apart`)
      }
    // letter-spacing on Arabic, and Latin inside an Arabic line
    const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
    const spaced = new Set<Element>()
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const p = t.parentElement
      const s = t.textContent ?? ''
      if (!p || !seen(p) || !s.trim()) continue
      if (AR.test(s)) {
        const ls = getComputedStyle(p).letterSpacing
        if (ls !== 'normal' && parseFloat(ls) !== 0 && !spaced.has(p)) {
          spaced.add(p)
          out.push(`spacing: ${name(p)} letter-spacing ${ls}`)
        }
      }
      if (lang === 'ar' && AR.test(s) && /[A-Za-z]{2,}/.test(s) && !p.closest('[dir="ltr"], [lang]:not([lang="ar"])') && !/^(https?:|www\.|[a-z0-9.-]+\.[a-z]{2,})/i.test(s.trim()))
        out.push(`latin: ${name(p)} «${s.trim().slice(0, 40)}»`)
    }
    return out
  }, lang)
