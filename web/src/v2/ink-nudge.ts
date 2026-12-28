// The settings' and the goals' framed controls centred by their ink (CLAUDE.md §8 «التوسيط البصري», Talal 3 Dec 09:43;
// QA gate before 1.3.4 (40), relay/w1/0072-review-queue/r134/qa.md §4): the choices of `.segmented`, the marks of
// «فحص الأذان», the text buttons, the sound rows, a goal's tick and «أضف تذكيرًا» (add286), «أضف هدفًا», the reminder's time fields. The
// measure is ink-centre.ts's (the words' own letters as the engine draws them, line by line, an icon's drawn shapes); what moves is
// written on the element itself, so no style sheet is needed and none is added before the first screen:
//   - the frame's own words (and the boxes beside them): its padding, from the padding its style sheet gives (read with
//     the move taken off), the sum kept, so the frame keeps its size wherever its content has room (a button's
//     min-height, a fixed box); a frame that has no padding to give takes the same amount on both sides;
//   - each icon of the frame (a child svg): translated up or down on its own to the frame's middle, so an icon beside its
//     words is in the middle too, not only their union;
//   - a frame whose words are one child box (a sound row's name beside its drawn ring): that box translated, the ring
//     left where its flex row centres it;
//   - an input's value: its padding, the value's line centred in the input's content box as the browser draws it (a time
//     field's with its morning or evening mark);
//   - a text button's underline is part of its ink, as it is drawn in the words' colour.
// Across, only the frames centred both ways (`both`) move, by their whole ink; the others keep their start and end.
// Started by useInk (use-ink.ts) on a page or sheet, read lazily with it.
import { afterFonts, canvas, fontOf, inkBox, lettersOf, readsInk, scaleOf, svgInk, textInk, union, type Box, type InkAxes } from './ink-centre'

/** Each frame and its axes, for every page and sheet that watches (the settings, «أهدافي», a goal's reminder). */
export const NUDGE_FRAMES: Record<string, InkAxes> = {
  '.segmented button': 'both',
  '.adhan-check-mark': 'both',
  '.adhan-settings .btn': 'both',
  '.text-link': 'y',
  '.sound-pick:not(.muezzin-pick)': 'y',
  'input.gr-field': 'y',
  '.gr-remove': 'both',
  '.dt-goal-tick': 'both',
  '.dt-goal-remind': 'both',
  // both ways, as the day's screens centre every button of theirs (ink-frames-rules8.ts DAILY_INK): the goals page is watched by
  // the two, and with one of them up and down alone «أضف هدفًا» stood in one place or 1.5 px beside it, whichever ran last
  '.dt-btn-wide': 'both',
  '.dt-form .dt-btn': 'both', // «أضف» and «احفظ وأضف تذكيرًا» in «أضف هدفًا» (add286 §5: «أضف» was 4 px low in ar and ur)
  '.dt-textbtn': 'y',
}

/** «الآن» beside the prayer: a pill 21 px high, moved by steps half as large as the others'. The rest of a whole step
 *  (0.11 px) was enough for Chrome, which draws a line on a whole pixel, to leave its word a pixel high (320 wide, English). */
const FINE = new Set(['.dt-now-tag'])
/** Moved in a frame alone: a grade or a badge that a page draws as a plain word (no edge, no ground, no shadow) stands on the line of the
 *  words beside it, and is left there («صحيح» beside «رواه البخاري» in «حبر» stood 3.2 px over it). By the shell's own selectors (PAGE_INK). */
const FRAMED = new Set(['.grade-badge', '.tool-badge', '.badge', '.v2-pill', '.lp-badge', ":root:not([data-style='ink']) .tool-badge-tr"])
const clear = (c: string) => c === 'transparent' || /[,/]\s*0\)$/.test(c)
/** Whether the element draws a frame of its own. */
export function drawsFrame(el: Element): boolean {
  const s = getComputedStyle(el)
  return !clear(s.backgroundColor) || s.backgroundImage !== 'none' || (parseFloat(s.borderTopWidth) > 0 && !clear(s.borderTopColor)) || s.boxShadow !== 'none'
}

const PADS = ['padding-top', 'padding-right', 'padding-bottom', 'padding-left'] as const
/** The elements this has written on (their inline padding or translate is this module's own). */
const moved = new WeakSet<HTMLElement | SVGElement>()

const mid = (b: Box) => (b.top + b.bottom) / 2
const midX = (b: Box) => (b.left + b.right) / 2

/** What a time field shows: its value as the browser writes it, in the browser's language with its morning and evening
 *  mark («10:00 ص», «10:00 AM»), in the Latin digits the field keeps. */
function timeText(v: string): string {
  const [h, m] = v.split(':').map(Number)
  if (!(h >= 0) || !(m >= 0)) return v
  try {
    return new Intl.DateTimeFormat(`${navigator.language}-u-nu-latn`, { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, h, m))
  } catch {
    return v
  }
}

/** A line of this face at this line height, as the engine lays it: its height, and how far under its top the letters' own box begins. Half
 *  of what is over the face's height, but in whole pixels of the engine's, rounded down: a whole point where a browser imitates a phone's
 *  screen (the checks: «8:30 AM» stood 1.4 px high, 27 December 2026), a third of one on a phone. Read once for each, and again when a
 *  face comes late (the stand-in's line is another): the pass that `loadingdone` asks for is drawn after this. */
const leads = new Map<string, { height: number; over: number } | null>()
let leadsWatched = false
export function lineOf(font: string, height: string): { height: number; over: number } | null {
  const key = `${font}|${height}|${window.devicePixelRatio}`
  if (!leadsWatched) {
    leadsWatched = true
    document.fonts?.addEventListener?.('loadingdone', () => leads.clear())
  }
  let l = leads.get(key)
  if (l === undefined) {
    const box = document.createElement('div')
    box.style.cssText = `position:fixed;top:0;left:0;visibility:hidden;white-space:pre;font:${font};line-height:${height}`
    box.textContent = '8'
    document.body.appendChild(box)
    const range = document.createRange()
    range.selectNodeContents(box)
    const b = box.getBoundingClientRect()
    l = b.height > 0 ? { height: b.height, over: range.getBoundingClientRect().top - b.top } : null
    box.remove()
    leads.set(key, l)
  }
  return l
}

/** An input's value: its line in the middle of the content box (the browser centres a one-line field's text), its ink
 *  as drawn (ink-centre.ts lettersOf). */
function inputInk(el: HTMLInputElement, g: CanvasRenderingContext2D): Box | null {
  const text = el.type === 'time' && el.value ? timeText(el.value) : el.value || el.placeholder
  if (!text) return null
  const cs = getComputedStyle(el)
  const r = el.getBoundingClientRect()
  const font = fontOf(cs)
  g.font = font
  g.direction = 'ltr'
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  const m = g.measureText(text)
  const fa = m.fontBoundingBoxAscent
  const fd = m.fontBoundingBoxDescent
  if (!(fa > 0)) return null
  const top = r.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop)
  const bottom = r.bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom)
  const line = lineOf(font, cs.lineHeight)
  const base = (top + bottom) / 2 + (line ? line.over - line.height / 2 : -(fa + fd) / 2) + fa
  // the letters as drawn where the canvas's measure leaves marks out (WebKit; ink-centre.ts lettersOf)
  const k = lettersOf(text, font, 'ltr', m, parseFloat(cs.fontSize))
  return { top: base - k.ascent, bottom: base + k.descent, left: r.left, right: r.right }
}

/** The underline of a frame's own words (a text button's), drawn in their colour so part of their ink: under each line,
 *  `text-underline-offset` below the baseline (the font's tenth where it is auto), its thickness at least a pixel. */
function underlineBottom(frame: HTMLElement, g: CanvasRenderingContext2D): number | null {
  const cs = getComputedStyle(frame)
  if (!cs.textDecorationLine.includes('underline')) return null
  const size = parseFloat(cs.fontSize) || 16
  const off = parseFloat(cs.textUnderlineOffset)
  const th = parseFloat(cs.textDecorationThickness)
  g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  let bottom: number | null = null
  for (const n of frame.childNodes) {
    if (n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim()) continue
    const m = g.measureText(n.textContent.trim())
    const fa = m.fontBoundingBoxAscent
    const fd = m.fontBoundingBoxDescent
    if (!(fa > 0)) continue
    const range = document.createRange()
    range.selectNodeContents(n)
    for (const r of range.getClientRects()) {
      if (r.width < 0.5 || r.height < 0.5) continue
      const base = r.top + (r.height * fa) / (fa + fd)
      const b = base + (Number.isFinite(off) ? off : size / 10) + Math.max(1, Number.isFinite(th) ? th : size / 16)
      bottom = bottom === null ? b : Math.max(bottom, b)
    }
  }
  return bottom
}

type Pads = [top: number, right: number, bottom: number, left: number]
type Plan = { frame: HTMLElement; pad?: Pads; shifts: [HTMLElement | SVGElement, number][]; again?: boolean }

/** The padding that moves a frame's content down by `y` and right by `x` (px) from its style sheet's padding `base`: one
 *  side gains what the other gives; where a side has less than that, both take the rest, so the content's middle still
 *  moves by exactly the amount, and the frame grows only where its content had no room. */
export function padMove([bt, br, bb, bl]: Pads, y: number, x: number): Pads {
  const sy = Math.max(0, y - bb, -y - bt)
  const sx = Math.max(0, x - br, -x - bl)
  return [bt + y + sy, br - x + sx, bb - y + sy, bl + x + sx]
}

/** A frame's ink: its words (with the boxes beside them, an input's value, a text button's underline), and its icons
 *  each on its own; `lone`, the one child box a translate moves. */
function partsOf(frame: HTMLElement, g: CanvasRenderingContext2D) {
  let words: Box | null = null
  let lone: HTMLElement | null = null
  const icons: [SVGSVGElement, Box][] = []
  if (frame instanceof HTMLInputElement) words = inputInk(frame, g)
  else {
    const kids = [...frame.children].filter((c) => !(c instanceof SVGSVGElement)) as HTMLElement[]
    const ownText = [...frame.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())
    // (a box a translate moves: not a run of inline text, which no transform moves)
    if (!ownText && kids.length === 1 && getComputedStyle(kids[0]).display !== 'inline') lone = kids[0]
    for (const n of frame.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) {
        const t = textInk(n as Text, g)
        if (t) words = union(words, t)
      } else if (n instanceof SVGSVGElement) {
        const s = svgInk(n)
        if (s) icons.push([n, s])
      } else if (n instanceof HTMLElement) {
        const b = inkBox(n)
        if (b) words = union(words, b)
      }
    }
  }
  if (words) {
    const u = underlineBottom(frame, g)
    if (u !== null && u > words.bottom) words = { ...words, bottom: u }
  }
  return { words, lone, icons }
}

/** What one frame needs, measured with nothing of this module on it. */
function planOf(frame: HTMLElement, axes: InkAxes, g: CanvasRenderingContext2D, round: (v: number) => number): Plan | null {
  const f = frame.getBoundingClientRect()
  if (f.width < 1 || f.height < 1) return null
  const { words, lone, icons } = partsOf(frame, g)
  // what is written on it is in its own size, and what is measured is on the screen (the home's head is drawn at 430 and made smaller)
  const s = scaleOf(frame)
  if (!words && !icons.length) return null
  const fc = (f.top + f.bottom) / 2
  const y = words ? round((fc - mid(words)) / s) : 0
  const padY = lone ? 0 : y
  let x = 0
  if (axes === 'both') {
    let all = words
    for (const [, b] of icons) all = union(all, b)
    x = round(((f.left + f.right) / 2 - midX(all!)) / s)
  }
  const shifts: Plan['shifts'] = []
  if (lone && y) shifts.push([lone, y])
  for (const [svg, b] of icons) {
    // (an icon with a place of its own in the frame, a row's arrow, does not go with the padding)
    const t = round((fc - mid(b)) / s - (padY && getComputedStyle(svg).position === 'absolute' ? 0 : padY))
    if (t) shifts.push([svg, t])
  }
  if (!padY && !x) return { frame, shifts }
  const cs = getComputedStyle(frame)
  const base = PADS.map((p) => parseFloat(cs.getPropertyValue(p)) || 0) as Pads
  // a frame that must grow across to move its content (a side with less padding than the move): where its width is held
  // (a label wrapped to its line's width, a flex item), it cannot grow, its content box narrows instead and the words
  // move by another amount; measured again once written (nudgeAll)
  const again = axes === 'both' && Math.abs(x) > Math.min(base[1], base[3])
  return { frame, pad: padMove(base, padY, x), shifts, again }
}

const write = (p: Plan) => {
  if (p.pad) {
    PADS.forEach((name, i) => p.frame.style.setProperty(name, `${p.pad![i]}px`))
    moved.add(p.frame)
  }
}

/** Centres every frame matched in the root by its ink, all at once: what this wrote is taken off, all are measured, and
 *  each is written again (one layout to read, one to draw). A frame whose move asked it to grow across is measured again
 *  after (at most twice, these frames only), and moved by what is left. Returns the elements it has written on. */
export function nudgeAll(root: HTMLElement, frames: Record<string, InkAxes> = NUDGE_FRAMES): (HTMLElement | SVGElement)[] {
  const g = canvas()
  if (!g || !readsInk(g)) return []
  const list: [HTMLElement, InkAxes, boolean, boolean][] = []
  for (const [sel, axes] of Object.entries(frames)) for (const el of root.querySelectorAll<HTMLElement>(sel)) list.push([el, axes, FINE.has(sel), FRAMED.has(sel)])
  for (const [el] of list) {
    for (const n of [el, ...el.children] as (HTMLElement | SVGElement)[]) {
      if (!moved.has(n)) continue
      if (n === el) for (const p of PADS) n.style.removeProperty(p)
      else n.style.removeProperty('translate')
      moved.delete(n)
    }
  }
  const step = 1 / (2 * (window.devicePixelRatio || 1))
  const by = (s: number) => (v: number) => Math.round(v / s) * s
  const round = by(step)
  const plans = list.map(([el, axes, fine, framed]) => (framed && !drawsFrame(el) ? null : planOf(el, axes, g, fine ? by(step / 2) : round)))
  for (const p of plans) {
    if (!p) continue
    write(p)
    for (const [n, t] of p.shifts) {
      n.style.setProperty('translate', `0 ${t}px`)
      moved.add(n)
    }
  }
  let again = plans.filter((p): p is Plan => !!p?.again)
  for (let k = 0; k < 2 && again.length; k++) {
    const next: Plan[] = []
    for (const p of again) {
      const f = p.frame.getBoundingClientRect()
      const { words, icons } = partsOf(p.frame, g)
      let all = words
      for (const [, b] of icons) all = union(all, b)
      if (!all) continue
      const left = round(((f.left + f.right) / 2 - midX(all)) / scaleOf(p.frame))
      if (!left) continue
      // what is left given to one side and taken from the other, the sum kept (the content box as wide as it is now, so
      // its lines wrap as they do and move by the amount whichever end they start at), no more than the side has
      const [t, r, b, l] = p.pad!
      const d = Math.max(-l, Math.min(r, left))
      if (!d) continue
      p.pad = [t, r - d, b, l + d]
      next.push(p)
    }
    next.forEach(write)
    again = next
  }
  return plans.flatMap((p) => (p ? [...(p.pad ? [p.frame] : []), ...p.shifts.map(([n]) => n)] : []))
}

/** Whether a class written on this element can move a frame's words: it is one, stands in one or holds one. The bar at the foot, hidden and
 *  shown at every turn of the scroll, and the ayah a recitation has come to are none of these: on the longest page each of them cost a pass
 *  over all its words (0.9 s for the 99 names in Urdu on GitHub's Intel Mac). */
export function nearFrame(el: Element, sels: string): boolean {
  try {
    return !!el.closest(sels) || !!el.querySelector(sels)
  } catch {
    // (a selector an old engine cannot read: a pass, as before)
    return true
  }
}

/** Keeps the root's frames centred: once the fonts are in, when its words or choices change, and when its size
 *  changes; at most one pass in 120 ms (a playing «استمع» or a typed time changes the words often). Returns the clean-up. `back`: the
 *  clean-up takes off what was written, for a page that stays while its dress changes (the settings, a style chosen in them): the other
 *  dress has other frames, and one that is not among them kept the padding of the first. */
export function watchNudge(root: HTMLElement, frames: Record<string, InkAxes> = NUDGE_FRAMES, back = false): () => void {
  const sels = Object.keys(frames).join(', ')
  const wrote = new Set<HTMLElement | SVGElement>()
  let raf = 0
  let timer = 0
  let last = -Infinity
  let alive = true
  const run = () => {
    raf = 0
    last = performance.now()
    if (!alive || !root.isConnected) return
    const now = nudgeAll(root, frames)
    if (back) for (const n of now) wrote.add(n)
  }
  let ready = false
  const soon = () => {
    if (!alive || !ready || raf || timer) return
    const wait = last + 120 - performance.now()
    if (wait > 0) timer = window.setTimeout(() => ((timer = 0), soon()), wait)
    else raf = requestAnimationFrame(run)
  }
  // nothing measured before the fonts are in (ink-centre.ts afterFonts)
  afterFonts(() => {
    ready = true
    soon()
  })
  document.fonts?.addEventListener?.('loadingdone', soon)
  // the words, the rows that come late, a choice made (its weight); not the style, which this writes itself
  const mo = new MutationObserver((list) => {
    if (list.some((m) => m.type !== 'attributes' || m.attributeName !== 'class' || nearFrame(m.target as Element, sels))) soon()
  })
  mo.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-checked', 'aria-pressed', 'class', 'hidden'] })
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null
  ro?.observe(root)
  return () => {
    alive = false
    if (raf) cancelAnimationFrame(raf)
    if (timer) clearTimeout(timer)
    document.fonts?.removeEventListener?.('loadingdone', soon)
    mo.disconnect()
    ro?.disconnect()
    for (const n of wrote) {
      if (!moved.has(n)) continue
      for (const p of PADS) n.style.removeProperty(p)
      n.style.removeProperty('translate')
      moved.delete(n)
    }
  }
}
