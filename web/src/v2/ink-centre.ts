// A framed text centred by its ink (CLAUDE.md §8 «التوسيط البصري», Talal 3 Dec 09:43; decision of 4 Dec 13:20 for the
// «هو الله» page's buttons). The line box centres the font's content area (its ascent and descent, the same for every
// word), not the letters: Plex's Arabic sits low in it (a descending ر or ي, dots under پ), its Latin high (no
// descender in «Share»), and an accent (É) raises the top. So no constant in the style sheet can centre every word of
// every language; the letters' own box is read instead, as the welcome page reads «مسلم» (Welcome.tsx inkOf):
//   - each text: each of its lines' box in the page, its baseline at the font's ascent within it (canvas
//     fontBoundingBox*, the metrics the line box is built from), its ink from the same words in the same font as the
//     engine draws them (lettersOf: the canvas's actualBoundingBox*, or the drawn letters where WebKit's leaves out the
//     marks; item ink-webkit-140), from the left of those words on that line;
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

/** A line's box in the page (the rects of one line joined). */
export type LineBox = { top: number; bottom: number; left: number; right: number; width: number; height: number }

// (the fields read one by one: a DOMRect's are getters, which a spread does not copy)
const boxOf = (r: { top: number; bottom: number; left: number; right: number }): LineBox => ({ top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.right - r.left, height: r.bottom - r.top })
const shownRects = (range: Range) => [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5)

/** The box of the node's letters from `a` to `b` (one line's), the spaces at either end left out: the line's words begin
 *  at its left, not at a space the line keeps before or after them (a space at a wrap, a space beside an icon). */
function tightOf(node: Text, a: number, b: number, line: LineBox): LineBox {
  const text = node.textContent ?? ''
  while (a < b && /\s/.test(text[a])) a++
  while (b > a && /\s/.test(text[b - 1])) b--
  if (b <= a) return line
  if (a === 0 && b === text.length && line.width > 0) {
    // the whole node on one line: its line box as it stands
    const full = document.createRange()
    full.selectNodeContents(node)
    if (shownRects(full).every((r) => r.top < line.bottom && r.bottom > line.top)) return line
  }
  const range = document.createRange()
  range.setStart(node, a)
  range.setEnd(node, b)
  let box: Box | null = null
  for (const r of shownRects(range)) if ((r.top + r.bottom) / 2 >= line.top && (r.top + r.bottom) / 2 <= line.bottom) box = union(box, r)
  return box ? boxOf(box) : line
}

/** A text node's lines: each line's box (its rects joined: a line can be drawn as more than one, for a run of the other
 *  direction or as WebKit splits it), its own words, and `tight`, the box of those words without the spaces at its ends
 *  (a wrapped label: its first line's letters make the top, its last line's the bottom, each line's its own sides). */
export function linesOf(node: Text, ends = false): { rect: LineBox; words: string; tight: LineBox; middle?: boolean }[] {
  const range = document.createRange()
  range.selectNodeContents(node)
  const lines: LineBox[] = []
  for (const r of shownRects(range)) {
    const m = (r.top + r.bottom) / 2
    const k = lines.findIndex((l) => m >= l.top && m <= l.bottom)
    if (k < 0) lines.push(boxOf(r))
    else lines[k] = boxOf(union(lines[k], r))
  }
  const text = node.textContent ?? ''
  if (lines.length <= 1) return lines.map((rect) => ({ rect, words: text, tight: tightOf(node, 0, text.length, rect) }))
  // more than one line: each character to the line whose box holds its middle. The lines follow the text's order, so
  // each line's first character is found by halving (a long dhikr: a few dozen boxes read, not one for each letter); a
  // character in no line's box (a space the line drops) goes with the next one that is
  lines.sort((a, b) => a.top - b.top)
  const n = text.length
  const seen = new Map<number, number>()
  const lineAt = (i: number) => {
    let k = seen.get(i)
    if (k === undefined) {
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      const c = range.getBoundingClientRect()
      const mid = (c.top + c.bottom) / 2
      k = lines.findIndex((r) => mid >= r.top && mid <= r.bottom)
      seen.set(i, k)
    }
    return k
  }
  const known = (i: number) => {
    for (let j = i; j < n; j++) {
      const k = lineAt(j)
      if (k >= 0) return k
    }
    return lines.length
  }
  // the first character of line k, from `lo` on
  const startOf = (k: number, lo: number) => {
    let hi = n
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (known(m) >= k) hi = m
      else lo = m + 1
    }
    return lo
  }
  const last = lines.length - 1
  // `ends`: only the first line's words and the last's (a text's top and bottom); the lines between keep their box
  if (ends && last > 1) {
    const a = startOf(1, 0)
    const b = startOf(last, a)
    return lines.map((rect, k) =>
      k === 0 ? { rect, words: text.slice(0, a), tight: a > 0 ? tightOf(node, 0, a, rect) : rect } : k === last ? { rect, words: text.slice(b), tight: n > b ? tightOf(node, b, n, rect) : rect } : { rect, words: '', tight: rect, middle: true },
    )
  }
  const starts = [0]
  for (let k = 1; k <= last; k++) starts.push(startOf(k, starts[k - 1]))
  starts.push(n)
  return lines.map((rect, k) => {
    const a = starts[k]
    const b = starts[k + 1]
    return { rect, words: text.slice(a, b), tight: b > a ? tightOf(node, a, b, rect) : rect }
  })
}

/** The letters' reach from their origin (the left of their advance, on the baseline), px: up, down, left and right. */
export type Letters = { ascent: number; descent: number; left: number; right: number }

/** The canvas the letters are drawn on to be read (its pixels read back often: kept in the processor's memory). */
let paper: CanvasRenderingContext2D | null | undefined
const drawn = new Map<string, Letters | null>()
const DRAWN_MAX = 400
/** Drawn at four times the size: a quarter of a pixel. A pixel is ink at more than 40 of 255 (Welcome.tsx drawnInkY). */
const SCALE = 4
const ALPHA = 40

/** The letters as the engine draws them: written on a canvas out of the page, the rows and columns that hold ink read
 *  back. Kept for each font, direction and words once the fonts are in (a face that comes later draws other letters:
 *  all are dropped when one comes). */
export function drawnLetters(words: string, font: string, dir: 'ltr' | 'rtl', advance: number, size: number): Letters | null {
  const key = `${font}\u0001${dir}\u0001${words}`
  const hit = drawn.get(key)
  if (hit !== undefined) return hit
  if (paper === undefined) {
    paper = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    document.fonts?.addEventListener?.('loadingdone', () => {
      drawn.clear()
      holds.clear()
    })
  }
  const g = paper
  if (!g || !(size > 0) || !(advance >= 0)) return null
  // room on every side for marks, swashes and a negative bearing; a long line read at a smaller scale
  const pad = 1.5 * size
  const wCss = advance + 2 * pad
  const hCss = 4 * size
  const s = Math.max(1, Math.min(SCALE, Math.floor(Math.sqrt(4e6 / (wCss * hCss)))))
  const c = g.canvas
  const W = Math.ceil(wCss * s)
  const H = Math.ceil(hCss * s)
  // the canvas only grows (a new size is a new bitmap, the costly part of a draw in WebKit); the corner used is cleared
  if (c.width < W || c.height < H) {
    c.width = Math.max(c.width, W)
    c.height = Math.max(c.height, H)
  } else g.clearRect(0, 0, W, H)
  const y0 = 2.5 * size
  g.setTransform(s, 0, 0, s, 0, 0)
  g.font = font
  g.direction = dir
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  g.fillStyle = '#000'
  g.fillText(words, pad, y0)
  g.setTransform(1, 0, 0, 1, 0, 0)
  const d = g.getImageData(0, 0, W, H).data
  let top = -1
  let bottom = -1
  let left = W
  let right = -1
  for (let y = 0; y < H; y++) {
    let o = y * W * 4 + 3
    let first = -1
    let last = -1
    for (let x = 0; x < W; x++, o += 4)
      if (d[o] > ALPHA) {
        if (first < 0) first = x
        last = x
      }
    if (first < 0) continue
    if (top < 0) top = y
    bottom = y + 1
    if (first < left) left = first
    if (last + 1 > right) right = last + 1
  }
  const out: Letters | null = top < 0 ? null : { ascent: y0 - top / s, descent: bottom / s - y0, left: pad - left / s, right: right / s - pad }
  if (document.fonts?.status === 'loaded') {
    if (drawn.size >= DRAWN_MAX) drawn.clear()
    drawn.set(key, out)
  }
  return out
}

/** How far the canvas's own measure may differ from the drawn letters and still be kept, px: the drawn rows are read in
 *  quarters of a pixel at a threshold, the measure is the outline's own, so the two differ by a fraction of a pixel where
 *  the measure is right (Chrome); where it leaves letters out, by more (WebKit's actualBoundingBox* leaves out the marks
 *  placed by the font's GPOS table: «الحديث كاملًا» in Plex 600 at 14 px, its tanween and its lam's top, 11.25 px up
 *  against 16.75 drawn; relay/w1/0072-review-queue/welcome/ink-fix/report.md). */
const KEEP = 0.5

/** The letters' reach: the canvas's measure, or the letters as drawn where the measure is short of them or past them
 *  by more than KEEP (so a browser whose measure is right draws and centres as it did). */
export function lettersOf(words: string, font: string, dir: 'ltr' | 'rtl', m: TextMetrics, size: number): Letters {
  const metric: Letters = { ascent: m.actualBoundingBoxAscent, descent: m.actualBoundingBoxDescent, left: m.actualBoundingBoxLeft, right: m.actualBoundingBoxRight }
  // words with no mark have nothing the measure could leave out; a font whose measure holds the marks needs no drawing
  if (!MARKS.test(words) || measureHolds(font, size)) return metric
  return pickLetters(metric, drawnLetters(words, font, dir, m.width, size))
}

/** A combining mark (a haraka, a tanween, a shadda, a Quranic sign, a Latin accent written apart). */
const MARKS = /\p{M}/u

/** Marks placed by GPOS above and under the letters (a tanween over a lam-alif, a kasra under a ba). */
const PROBE = 'كاملًا بِ'
const holds = new Map<string, boolean>()

/** Whether the canvas's measure of this font holds the marks (Chrome: it does, and nothing is drawn after this one
 *  probe; WebKit: it does not, and each text is drawn). Read once for each font, once the fonts are in. */
function measureHolds(font: string, size: number): boolean {
  const hit = holds.get(font)
  if (hit !== undefined) return hit
  const g = canvas()
  if (!g) return false
  g.font = font
  g.direction = 'rtl'
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  const m = g.measureText(PROBE)
  const seen = drawnLetters(PROBE, font, 'rtl', m.width, size)
  const ok = !!seen && Math.abs(seen.ascent - m.actualBoundingBoxAscent) <= KEEP && Math.abs(seen.descent - m.actualBoundingBoxDescent) <= KEEP
  if (document.fonts?.status === 'loaded') holds.set(font, ok)
  return ok
}

/** Each side: the measure where the drawn letters are within KEEP of it, else the drawn letters. */
export function pickLetters(metric: Letters, seen: Letters | null): Letters {
  if (!seen) return metric
  const pick = (a: number, b: number) => (Math.abs(b - a) > KEEP ? b : a)
  return { ascent: pick(metric.ascent, seen.ascent), descent: pick(metric.descent, seen.descent), left: pick(metric.left, seen.left), right: pick(metric.right, seen.right) }
}

/** The canvas font of an element's text, as its computed style draws it. */
export const fontOf = (cs: CSSStyleDeclaration) => `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`

/** The ink of one text node: per line, its baseline at the font's ascent within the line's box (canvas
 *  fontBoundingBox*, the metrics the line box is built from), and its words' letters as drawn (lettersOf) from the left
 *  of those words. */
export function textInk(node: Text, g: CanvasRenderingContext2D): Box | null {
  const el = node.parentElement
  if (!el || !node.textContent?.trim() || !shown(el)) return null
  const cs = getComputedStyle(el)
  const font = fontOf(cs)
  const dir = cs.direction === 'rtl' ? 'rtl' : 'ltr'
  const size = parseFloat(cs.fontSize)
  g.font = font
  g.direction = dir
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  let box: Box | null = null
  for (const { rect: r, words, tight: t, middle } of linesOf(node, true)) {
    // a line between the first and the last: its box (its letters reach neither the top nor the bottom)
    if (middle) {
      box = union(box, r)
      continue
    }
    const w = words.trim()
    if (!w) continue
    const m = g.measureText(w)
    const fa = m.fontBoundingBoxAscent
    const fd = m.fontBoundingBoxDescent
    if (!(fa > 0) || !(m.actualBoundingBoxAscent > 0 || m.actualBoundingBoxDescent > 0)) continue
    const k = lettersOf(w, font, dir, m, size)
    // the baseline: the rect is the content area (ascent over descent, as the font's own ratio)
    const base = r.top + (r.height * fa) / (fa + fd)
    // across: the letters' own sides from the left of the words, where the canvas lays the words out as wide as the page
    // does; where it does not (WebKit's Urdu, its runs shaped otherwise in the page), the words' own box in the page
    const same = Math.abs(t.width - m.width) <= 1
    box = union(box, { top: base - k.ascent, bottom: base + k.descent, left: same ? t.left - k.left : t.left, right: same ? t.left + k.right : t.right })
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

/** Runs once the page's fonts are in (at once when none is loading): nothing is measured in a face that is about to be
 *  replaced, nor before the first screen's own fonts have come. */
export function afterFonts(run: () => void) {
  const f = document.fonts
  if (!f || f.status === 'loaded') run()
  else void f.ready.then(run, run)
}

/** Centres every frame matched in the root by its ink, once the fonts are in, when the root's words change and when
 *  its size changes. `frames`: selector → axes. Returns the clean-up. */
export function watchInk(root: HTMLElement, frames: Record<string, InkAxes>): () => void {
  let raf = 0
  const run = () => {
    raf = 0
    for (const [sel, axes] of Object.entries(frames)) for (const el of root.querySelectorAll<HTMLElement>(sel)) centreByInk(el, axes)
  }
  let alive = true
  let ready = false
  const soon = () => {
    if (ready && alive && !raf) raf = requestAnimationFrame(run)
  }
  afterFonts(() => {
    ready = true
    soon()
  })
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
