// A framed text centred by its ink (CLAUDE.md §8 «التوسيط البصري», Talal 3 Dec 09:43; decision of 4 Dec 13:20 for the
// «هو الله» page's buttons). The line box centres the font's content area (its ascent and descent, the same for every
// word), not the letters: Plex's Arabic sits low in it (a descending ر or ي, dots under پ), its Latin high (no
// descender in «Share»), and an accent (É) raises the top. So no constant in the style sheet can centre every word of
// every language; the letters' own box is read instead, as the welcome page reads «مسلم» (Welcome.tsx inkOf):
//   - each text: its line's rect in the page, its baseline at the font's ascent within it (canvas fontBoundingBox*,
//     the metrics the line box is built from), its ink as the engine paints the same words in the same font (paintedInk:
//     drawn on a canvas and its pixels read, so an Arabic mark counts where the font's anchors put it), and the canvas's
//     actualBoundingBox* only where the canvas cannot be read;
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

/** Oversampling of the painted measure: a quarter of a CSS pixel. */
const PAINT_K = 4

/** A line's ink about its alignment point (the left of its advance, on its baseline), px, each side positive away from
 *  it: as the canvas's actualBoundingBoxAscent, Descent, Left and Right. */
export type WordsInk = { ascent: number; descent: number; left: number; right: number }

/** The painted measures already read, by direction, font, words and their advance as the canvas measures them now: a
 *  frame's words are read once, not at each pass of a watch. The advance is in the key because a paint taken while a
 *  face was still coming is in another face (WebKit drew the adhkar's chosen chip, weight 600, 71.41 px wide in its
 *  fallback, where the page draws 66.35 once the face is there, and document.fonts.check said it was ready): the new
 *  face's advance makes a new key. Forgotten too when a font comes. */
const painted = new Map<string, WordsInk>()
const PAINTED_MAX = 600
let fontsWatched = false

/** The words' ink as the engine paints them: drawn on a canvas of their own (the same shaping as the page's, so an Arabic
 *  mark sits where the font's anchors put it) and its pixels read, at a quarter pixel. WebKit's measureText gives the
 *  glyphs' boxes before the marks are positioned, so a mark the font lifts over a tall letter is left out: the tanween
 *  over the alef of «لاحقًا» reaches 18.00 px over the baseline where measureText says 11.83, and the nudge set the word
 *  2.25 px above its frame's middle (build 44, U5; QUEUE A3). Every text the ink tools measure is read so (textInk, an
 *  input's value in ink-nudge.ts), the canvas's own measure only where the pixels cannot be read, or where this canvas
 *  measures the words' advance otherwise than the caller's (`advance`: one of them still in a fallback face). Null then.
 *  A canvas of its own each time, its pixels given back after: a context kept from one measure to the next held the
 *  fallback face WebKit resolved while a weight was still loading (the adhkar's chosen chip, 600, painted 71 px wide
 *  where the page draws 66), and kept it after the font came. */
export function paintedInk(words: string, font: string, fa: number, fd: number, dir: 'ltr' | 'rtl' = 'ltr', advance = NaN): WordsInk | null {
  const key = `${dir}\u0001${font}\u0001${Math.round(advance * 64)}\u0001${words}`
  const hit = painted.get(key)
  if (hit) return hit
  const p = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!p) return null
  if (!fontsWatched) {
    fontsWatched = true
    document.fonts?.addEventListener?.('loadingdone', () => painted.clear())
  }
  const set = () => {
    p.font = font
    p.direction = dir
    p.textAlign = 'left'
    p.textBaseline = 'alphabetic'
  }
  p.setTransform(1, 0, 0, 1, 0, 0)
  set()
  const m = p.measureText(words)
  // this canvas in another face than the caller's measure (one of them still in a fallback): not read, nor kept
  if (Math.abs((m.width || 0) - advance) > 0.25) return null
  // room for marks well beyond the font's own box, above, below and on both sides
  const pad = Math.ceil(fa + fd)
  const x0 = pad + Math.max(0, m.actualBoundingBoxLeft || 0)
  const w = Math.ceil((x0 + Math.max(m.width || 0, m.actualBoundingBoxRight || 0) + pad) * PAINT_K)
  const base = 2 * pad
  const h = Math.ceil((base + fd + pad) * PAINT_K)
  if (!(w > 0) || !(h > 0) || w * h > 16_000_000) return null
  // the pixels given back at once (WebKit counts every canvas's memory until it is collected)
  const free = () => {
    p.canvas.width = 0
    p.canvas.height = 0
  }
  p.canvas.width = w
  p.canvas.height = h
  p.setTransform(PAINT_K, 0, 0, PAINT_K, 0, 0)
  set()
  p.fillStyle = '#000'
  p.fillText(words, x0, base)
  let data: Uint8ClampedArray
  try {
    data = p.getImageData(0, 0, w, h).data
  } catch {
    free()
    return null
  }
  free()
  // a pixel is ink where it is a quarter covered or more; each row from its two ends, inward
  let top = -1
  let bottom = -1
  let left = w
  let right = -1
  for (let y = 0; y < h; y++) {
    const row = y * w * 4 + 3
    let l = -1
    for (let x = 0; x < w; x++)
      if (data[row + x * 4] >= 64) {
        l = x
        break
      }
    if (l < 0) continue
    if (top < 0) top = y
    bottom = y
    if (l < left) left = l
    for (let x = w - 1; x > right; x--)
      if (data[row + x * 4] >= 64) {
        right = x
        break
      }
  }
  if (top < 0) return null
  const ink = { ascent: base - top / PAINT_K, descent: (bottom + 1) / PAINT_K - base, left: x0 - left / PAINT_K, right: (right + 1) / PAINT_K - x0 }
  if (painted.size >= PAINTED_MAX) painted.clear()
  painted.set(key, ink)
  return ink
}

/** A line's ink, its words measured by `m` in `g`'s font: as painted (paintedInk), else as the canvas measures it. */
export function wordsInk(g: CanvasRenderingContext2D, m: TextMetrics, words: string, dir: 'ltr' | 'rtl' = 'ltr'): WordsInk {
  return (
    paintedInk(words, g.font, m.fontBoundingBoxAscent, m.fontBoundingBoxDescent, dir, m.width) ?? {
      ascent: m.actualBoundingBoxAscent,
      descent: m.actualBoundingBoxDescent,
      left: m.actualBoundingBoxLeft,
      right: m.actualBoundingBoxRight,
    }
  )
}

/** The ink of one text node: per line, the line's rect with its words' own ink as painted (wordsInk). */
export function textInk(node: Text, g: CanvasRenderingContext2D): Box | null {
  const el = node.parentElement
  if (!el || !node.textContent?.trim() || !shown(el)) return null
  const cs = getComputedStyle(el)
  g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  g.direction = 'ltr'
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  const dir = cs.direction === 'rtl' ? 'rtl' : 'ltr'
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
    const ink = wordsInk(g, m, w, dir)
    box = union(box, {
      top: base - ink.ascent,
      bottom: base + ink.descent,
      // on one line the letters' own sides; on more, the lines' rects (the side bearings are under half a pixel)
      left: one ? r.left - ink.left : r.left,
      right: one ? r.left + ink.right : r.right,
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
