// Room for the ink that reaches past a text's own line boxes (CLAUDE.md §8 «لا يتلاصق سطران أبدًا»; item shahid140, Talal
// 6 Dec 13:37: on «العظيم»'s first page «الشاهد» rode on Ayat al-Kursi's first line). The line box holds the font's
// ascent and descent with the half-leading, not the letters: source (أ)'s text puts a waqf mark («ۚ», «ۖ») on a space,
// and Amiri floats a mark on a space above every letter, past the line box and into the title above it; how far depends
// on the words, the engine and the phone's Text Size, so no constant in the style sheet holds every verse. The letters'
// own reach is read instead: each line's rect in the page, its baseline at the font's ascent within it, its ink from the
// canvas's actualBoundingBox* of the same words and font, and the line box round the rect by the half-leading (the
// frames ink-centre.ts centres, and the pair lines' gap below, read their ink as painted, ink-centre.ts paintedInk;
// this room keeps the canvas measure, QUEUE A3). What the ink rises above the first line box, or falls below the last, is given to the text
// as two custom properties its padding reads (`--ink-room-top`, `--ink-room-bottom`, px; 0 for a text whose ink stays
// inside), so the design's spacing is kept between the title and the verse's letters. The words are never touched.
import { canvas, inkBox, linesOf, shown } from './ink-centre'

export type Room = { top: number; bottom: number }

/** How far the ink of `el`'s text rises above its first line box and falls below its last, px (0 when inside). */
export function inkRoom(el: HTMLElement): Room | null {
  const g = canvas()
  if (!g) return null
  const lh = parseFloat(getComputedStyle(el).lineHeight)
  // `line-height: normal`: the line box is the content area itself, nothing to measure against
  if (!(lh > 0)) return null
  let lineTop = Infinity
  let lineBottom = -Infinity
  let inkTop = Infinity
  let inkBottom = -Infinity
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const node = n as Text
    const p = node.parentElement
    if (!p || !node.textContent?.trim() || !shown(p)) continue
    const cs = getComputedStyle(p)
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
    g.direction = cs.direction === 'rtl' ? 'rtl' : 'ltr'
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
    for (const { rect: r, words } of linesOf(node)) {
      // the words as they stand: a mark on a space is measured on its space (trimmed, it would stand alone)
      if (!words.trim()) continue
      const m = g.measureText(words)
      const fa = m.fontBoundingBoxAscent
      const fd = m.fontBoundingBoxDescent
      if (!(fa > 0) || !(m.actualBoundingBoxAscent > 0 || m.actualBoundingBoxDescent > 0)) continue
      const base = r.top + (r.height * fa) / (fa + fd)
      const half = (lh - r.height) / 2
      lineTop = Math.min(lineTop, r.top - half)
      lineBottom = Math.max(lineBottom, r.bottom + half)
      inkTop = Math.min(inkTop, base - m.actualBoundingBoxAscent)
      inkBottom = Math.max(inkBottom, base + m.actualBoundingBoxDescent)
    }
  }
  if (!Number.isFinite(lineTop) || !Number.isFinite(inkTop)) return null
  return { top: Math.max(0, lineTop - inkTop), bottom: Math.max(0, inkBottom - lineBottom) }
}

/** The room in device pixels' halves, up: never less than the ink needs. */
export const roomPx = (v: number, dpr = 1) => {
  const step = 1 / (2 * (dpr || 1))
  return v > 0.01 ? Math.ceil(v / step - 1e-6) * step : 0
}

/** The paper kept between two stacked lines' ink, px, by the letters' outlines: the 2 px of clear paper that
 *  e2e/names-ink-gap-140.spec.ts reads from the screen, and a pixel for the anti-aliased edges of the two inks (the
 *  screen draws each outline's edge a part of a pixel past it, where the line falls between pixels). */
export const LINE_GAP = 3

/** The margin a line needs over the one above it for `min` px between their ink: `now` (its margin as it stands) and
 *  `gap` (the paper between the two inks with it), never under 0. */
export const gapMargin = (now: number, gap: number, min = LINE_GAP) => Math.max(0, now + min - gap)

/** Gives each text matched by `selector` in `root` the room its ink needs (its padding reads the two properties), and
 *  each line matched by `lines` (a name of two words in its disc, a line each) LINE_GAP px of paper under the
 *  ink of the line before it (`--ink-gap`, read by its margin-top; 0 when they are apart), now, when the fonts come,
 *  when the words change and when the size changes. Returns the clean-up. */
export function watchInkRoom(root: HTMLElement, selector: string, lines?: string): () => void {
  let raf = 0
  // each measured text watched for its own size too: a name refitted to its disc, a verse at another Text Size
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => soon()) : null
  // set only when it changes, so the watch settles
  const put = (el: HTMLElement, name: string, v: string) => {
    if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v)
  }
  const run = () => {
    raf = 0
    const dpr = window.devicePixelRatio || 1
    for (const el of root.querySelectorAll<HTMLElement>(selector)) {
      ro?.observe(el)
      // measured against the line boxes, so the room already given changes nothing of it
      const r = inkRoom(el)
      if (!r) continue
      put(el, '--ink-room-top', `${roomPx(r.top, dpr)}px`)
      put(el, '--ink-room-bottom', `${roomPx(r.bottom, dpr)}px`)
    }
    if (lines)
      for (const el of root.querySelectorAll<HTMLElement>(lines)) {
        ro?.observe(el)
        const prev = el.previousElementSibling
        if (!(prev instanceof HTMLElement) || !prev.matches(lines)) continue
        const a = inkBox(prev)
        const b = inkBox(el)
        if (!a || !b) continue
        const now = parseFloat(el.style.getPropertyValue('--ink-gap')) || 0
        put(el, '--ink-gap', `${roomPx(gapMargin(now, b.top - a.bottom), dpr)}px`)
      }
  }
  function soon() {
    if (!raf) raf = requestAnimationFrame(run)
  }
  soon()
  let alive = true
  void document.fonts?.ready.then(() => alive && soon())
  document.fonts?.addEventListener?.('loadingdone', soon)
  // the words (a page turned, a language, a text that comes late); not the attributes, which this sets itself
  const mo = new MutationObserver(soon)
  mo.observe(root, { childList: true, subtree: true, characterData: true })
  ro?.observe(root)
  return () => {
    alive = false
    if (raf) cancelAnimationFrame(raf)
    document.fonts?.removeEventListener?.('loadingdone', soon)
    mo.disconnect()
    ro?.disconnect()
  }
}
