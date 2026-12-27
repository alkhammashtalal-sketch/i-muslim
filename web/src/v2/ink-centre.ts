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
/** Over the longest page: the 99 names in Urdu are some 490 texts, and a store emptied whole at every pass would draw them all again. */
const DRAWN_MAX = 2000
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
  // WebKit's measure tells only what leaves the words' advance: a side that begins inside it is given as the advance's own edge, 0 to
  // the left or the whole width to the right. So a right-to-left word that begins well inside («صبح», a point at 135 %) was centred as
  // if it began at the edge, and its Urdu chip stood 1.9 px to one side (the Mac, 25 December). Such a one is read as drawn.
  const edge = dir === 'rtl' && (metric.left === 0 || Math.abs(metric.right - m.width) < 0.01)
  // words with no mark have nothing else the measure could leave out; a font whose measure holds the marks needs no drawing
  if ((!edge && !MARKS.test(words)) || measureHolds(font, size)) return metric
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

/** In «حبر», where the canvas gives whole pixels (an engine that sets its text on them: Chrome on a computer), the words read at ten times the
 *  size: the foot of a 3, a fifth of a pixel under its line, counted there as one, and «33» stood a point over its frame's middle, «Around you» one
 *  under it (the council's third round, 25 December 2026). Where it gives a pixel's parts, as on the phones, nothing is read twice; and
 *  «مزخرف» is centred as it was; and so are the home and the welcome, which keep their look in both styles (theme/ink-runtime.ts atHome): read
 *  finer in «حبر» alone, the home's hero stood a point higher or lower there on a computer (run 52022653996). Written on `k`, what lettersOf
 *  read of these words. */
const TEN = 10
export function finer(k: Letters, g: CanvasRenderingContext2D, words: string, font: string, size: string, m: TextMetrics): void {
  const root = document.documentElement
  if (root?.dataset?.style !== 'ink' || root.hasAttribute('data-ink-home') || !Number.isInteger(m.actualBoundingBoxAscent) || !Number.isInteger(m.actualBoundingBoxDescent)) return
  g.font = font.replace(size, `${parseFloat(size) * TEN}px`)
  const b = g.measureText(words)
  g.font = font
  if (!(b.actualBoundingBoxAscent > 0)) return
  k.ascent = b.actualBoundingBoxAscent / TEN
  k.descent = b.actualBoundingBoxDescent / TEN
  k.left = b.actualBoundingBoxLeft / TEN
  k.right = b.actualBoundingBoxRight / TEN
}

/** The canvas font of an element's text, as its computed style draws it. */
export const fontOf = (cs: CSSStyleDeclaration) => `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`

// widget-144's painted measure (build 44, U5), kept beside lettersOf when the two branches met (widget-rtl-140):
// textInk and ink-nudge's input values read lettersOf (ramadan-148, item ink-webkit-140); paintedInk and wordsInk stay
// for any caller that wants a line's paint read whole.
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


/** How much smaller than its own size the home's head stands on this screen (drawn at 430 and made to fit, mihrab.css .mh-hero-in); 1
 *  elsewhere. */
export function scaleOf(el: Element): number {
  const head = el.closest<HTMLElement>('.mh-hero-in')
  const own = head?.offsetWidth
  return own ? head.getBoundingClientRect().width / own || 1 : 1
}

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
    // (what the canvas measures is the page's own size: the home's head is drawn at 430 and made smaller, and its letters with it)
    const s = scaleOf(el)
    const k = lettersOf(w, font, dir, m, size)
    // (the home by its own page too: its foot is measured as it is drawn, and the root's mark may come after)
    if (!el.closest('.mh-page')) finer(k, g, w, font, cs.fontSize, m)
    // the baseline: the rect is the content area (ascent over descent, as the font's own ratio)
    const base = r.top + (r.height * fa) / (fa + fd)
    // across: the letters' own sides from the left of the words, where the canvas lays the words out as wide as the page
    // does; where it does not (WebKit's Urdu, its runs shaped otherwise in the page), the words' own box in the page
    const same = Math.abs(t.width - m.width * s) <= 1
    box = union(box, { top: base - k.ascent * s, bottom: base + k.descent * s, left: same ? t.left - k.left * s : t.left, right: same ? t.left + k.right * s : t.right })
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

let reads: boolean | undefined
/** Whether this engine's canvas tells where a font's line stands (fontBoundingBox*: Chrome 87 and Safari 11.1 on). Android 10's own web
 *  view (Chrome 74) does not, so no words can be measured there, and nothing is moved: moved by its icon alone, a button's words
 *  stood against its edge («العربية» beside its globe, in the bar of every page). */
export const readsInk = (g: CanvasRenderingContext2D): boolean => (reads ??= g.measureText('x').fontBoundingBoxAscent > 0)

/** The ink of everything shown in the frame: its texts and its icons. */
export function inkBox(frame: HTMLElement): Box | null {
  const g = canvas()
  if (!g || !readsInk(g)) return null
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
