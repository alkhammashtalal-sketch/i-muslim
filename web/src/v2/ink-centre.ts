// A framed text centred by its ink (CLAUDE.md §8 «التوسيط البصري», Talal 3 Dec 09:43; decision of 4 Dec 13:20 for the
// «هو الله» page's buttons). The line box centres the font's content area (its ascent and descent, the same for every
// word), not the letters: Plex's Arabic sits low in it (a descending ر or ي, dots under پ), its Latin high (no
// descender in «Share»), and an accent (É) raises the top. So no constant in the style sheet can centre every word of
// every language; the letters' own box is read instead, as the welcome page reads «مسلم» (Welcome.tsx inkOf):
//   - each text: its line's rect in the page, its baseline at the font's ascent within it (canvas fontBoundingBox*,
//     the metrics the line box is built from), its ink from the canvas's actualBoundingBox* of the same words and font;
//   - each icon: its drawn shapes (getBBox in the viewBox, mapped to the page, the stroke's half added);
// and the frame's content moved by the difference between the frame's centre and the ink's, through two custom
// properties the frame's own padding reads (`--ink-x`, `--ink-y`, px; the padding's sum kept, so the frame does not
// change size). Only the frame's content moves, never the frame.

export type InkAxes = 'both' | 'y'

export type Box = { top: number; bottom: number; left: number; right: number }

let ctx: CanvasRenderingContext2D | null | undefined
export function canvas(): CanvasRenderingContext2D | null {
  if (ctx === undefined) ctx = document.createElement('canvas').getContext('2d')
  return ctx
}

export const union = (a: Box | null, b: Box): Box => (a ? { top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom), left: Math.min(a.left, b.left), right: Math.max(a.right, b.right) } : b)

/** Whether the node is drawn (not in a hidden or undisplayed box, nor a screen reader's only text). */
export function shown(el: Element): boolean {
  if (el.closest('.sr-only, [hidden]')) return false
  const cs = getComputedStyle(el)
  return cs.display !== 'none' && cs.visibility !== 'hidden'
}

/** A text node's lines: each line's rect and its own words (a wrapped label: its first line's letters make the top, its
 *  last line's the bottom). */
export function linesOf(node: Text): { rect: DOMRect; words: string }[] {
  const range = document.createRange()
  range.selectNodeContents(node)
  const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5)
  if (rects.length <= 1) return rects.map((rect) => ({ rect, words: node.textContent ?? '' }))
  // more than one line: each character to the line whose rect holds its middle
  const text = node.textContent ?? ''
  const words = rects.map(() => '')
  for (let i = 0; i < text.length; i++) {
    range.setStart(node, i)
    range.setEnd(node, i + 1)
    const c = range.getBoundingClientRect()
    const mid = (c.top + c.bottom) / 2
    const k = rects.findIndex((r) => mid >= r.top && mid <= r.bottom)
    if (k >= 0) words[k] += text[i]
  }
  return rects.map((rect, k) => ({ rect, words: words[k] }))
}

/** The ink of one text node: per line, the line's rect with its words' own ascent and descent. */
export function textInk(node: Text, g: CanvasRenderingContext2D): Box | null {
  const el = node.parentElement
  if (!el || !node.textContent?.trim() || !shown(el)) return null
  const cs = getComputedStyle(el)
  g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  g.direction = 'ltr'
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  let box: Box | null = null
  const lines = linesOf(node)
  for (const { rect: r, words } of lines) {
    const w = words.trim()
    if (!w) continue
    const m = g.measureText(w)
    const fa = m.fontBoundingBoxAscent
    const fd = m.fontBoundingBoxDescent
    if (!(fa > 0) || !(m.actualBoundingBoxAscent > 0 || m.actualBoundingBoxDescent > 0)) continue
    // the baseline: the rect is the content area (ascent over descent, as the font's own ratio)
    const base = r.top + (r.height * fa) / (fa + fd)
    const one = lines.length === 1
    box = union(box, {
      top: base - m.actualBoundingBoxAscent,
      bottom: base + m.actualBoundingBoxDescent,
      // on one line the letters' own sides; on more, the lines' rects (the side bearings are under half a pixel)
      left: one ? r.left - m.actualBoundingBoxLeft : r.left,
      right: one ? r.left + m.actualBoundingBoxRight : r.right,
    })
  }
  return box
}

/** The ink of an icon: its shapes' box in its viewBox, mapped to the page, with half its stroke. */
export function svgInk(svg: SVGSVGElement): Box | null {
  if (!shown(svg)) return null
  const r = svg.getBoundingClientRect()
  if (r.width < 1 || r.height < 1) return null
  let b: DOMRect
  try {
    b = svg.getBBox()
  } catch {
    return null
  }
  if (!(b.width > 0 || b.height > 0)) return null
  const vb = svg.viewBox?.baseVal
  const vw = vb && vb.width ? vb.width : r.width
  const vh = vb && vb.height ? vb.height : r.height
  const vx = vb && vb.width ? vb.x : 0
  const vy = vb && vb.height ? vb.y : 0
  const k = Math.min(r.width / vw, r.height / vh)
  // preserveAspectRatio's default (xMidYMid meet): the viewBox centred in the element
  const ox = r.left + (r.width - vw * k) / 2
  const oy = r.top + (r.height - vh * k) / 2
  const stroke = getComputedStyle(svg).stroke !== 'none' ? (parseFloat(svg.getAttribute('stroke-width') ?? '') || parseFloat(getComputedStyle(svg).strokeWidth) || 0) / 2 : 0
  return {
    top: oy + (b.y - vy - stroke) * k,
    bottom: oy + (b.y + b.height - vy + stroke) * k,
    left: ox + (b.x - vx - stroke) * k,
    right: ox + (b.x + b.width - vx + stroke) * k,
  }
}

/** The ink of everything shown in the frame: its texts and its icons. */
export function inkBox(frame: HTMLElement): Box | null {
  const g = canvas()
  if (!g) return null
  let box: Box | null = null
  const walk = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = textInk(n as Text, g)
    if (t) box = union(box, t)
  }
  for (const svg of frame.querySelectorAll('svg')) {
    const s = svgInk(svg)
    if (s) box = union(box, s)
  }
  return box
}

const px = (el: HTMLElement, name: string) => parseFloat(el.style.getPropertyValue(name)) || 0

/** Moves the frame's content so its ink is in the frame's middle (both axes, or the vertical only where the design
 *  aligns the content to the start). The custom properties are read by the frame's padding (name-card.css). */
export function centreByInk(frame: HTMLElement, axes: InkAxes = 'both') {
  const ink = inkBox(frame)
  if (!ink) return
  const f = frame.getBoundingClientRect()
  if (f.width < 1 || f.height < 1) return
  // a half device pixel is as fine as the screen draws
  const step = 1 / (2 * (window.devicePixelRatio || 1))
  const round = (v: number) => Math.round(v / step) * step
  const y = round(px(frame, '--ink-y') + (f.top + f.bottom) / 2 - (ink.top + ink.bottom) / 2)
  frame.style.setProperty('--ink-y', `${y}px`)
  if (axes === 'both') {
    const x = round(px(frame, '--ink-x') + (f.left + f.right) / 2 - (ink.left + ink.right) / 2)
    frame.style.setProperty('--ink-x', `${x}px`)
  }
}

/** Centres every frame matched in the root by its ink, now, when the fonts come, when the root's words change and when
 *  its size changes. `frames`: selector → axes. Returns the clean-up. */
export function watchInk(root: HTMLElement, frames: Record<string, InkAxes>): () => void {
  let raf = 0
  const run = () => {
    raf = 0
    for (const [sel, axes] of Object.entries(frames)) for (const el of root.querySelectorAll<HTMLElement>(sel)) centreByInk(el, axes)
  }
  const soon = () => {
    if (!raf) raf = requestAnimationFrame(run)
  }
  soon()
  let alive = true
  void document.fonts?.ready.then(() => alive && soon())
  document.fonts?.addEventListener?.('loadingdone', soon)
  // the words (a language, a name, a button that comes late); not the attributes, which this sets itself
  const mo = new MutationObserver(soon)
  mo.observe(root, { childList: true, subtree: true, characterData: true })
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null
  ro?.observe(root)
  return () => {
    alive = false
    if (raf) cancelAnimationFrame(raf)
    document.fonts?.removeEventListener?.('loadingdone', soon)
    mo.disconnect()
    ro?.disconnect()
  }
}
