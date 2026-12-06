// Room for the ink that reaches past a text's own line boxes (CLAUDE.md §8 «لا يتلاصق سطران أبدًا»; item shahid140, Talal
// 6 Dec 13:37: on «العظيم»'s first page «الشاهد» rode on Ayat al-Kursi's first line). The line box holds the font's
// ascent and descent with the half-leading, not the letters: source (أ)'s text puts a waqf mark («ۚ», «ۖ») on a space,
// and Amiri floats a mark on a space above every letter, past the line box and into the title above it; how far depends
// on the words, the engine and the phone's Text Size, so no constant in the style sheet holds every verse. The letters'
// own reach is read instead, as ink-centre.ts reads a frame's: each line's rect in the page, its baseline at the font's
// ascent within it, its ink from the canvas's actualBoundingBox* of the same words and font, and the line box round the
// rect by the half-leading. What the ink rises above the first line box, or falls below the last, is given to the text
// as two custom properties its padding reads (`--ink-room-top`, `--ink-room-bottom`, px; 0 for a text whose ink stays
// inside), so the design's spacing is kept between the title and the verse's letters. The words are never touched.
import { canvas, linesOf, shown } from './ink-centre'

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

/** Gives each text matched in `root` the room its ink needs (its padding reads the two properties), now, when the
 *  fonts come, when the words change and when the size changes. Returns the clean-up. */
export function watchInkRoom(root: HTMLElement, selector: string): () => void {
  let raf = 0
  const run = () => {
    raf = 0
    const dpr = window.devicePixelRatio || 1
    for (const el of root.querySelectorAll<HTMLElement>(selector)) {
      // measured against the line boxes, so the room already given changes nothing of it
      const r = inkRoom(el)
      if (!r) continue
      el.style.setProperty('--ink-room-top', `${roomPx(r.top, dpr)}px`)
      el.style.setProperty('--ink-room-bottom', `${roomPx(r.bottom, dpr)}px`)
    }
  }
  const soon = () => {
    if (!raf) raf = requestAnimationFrame(run)
  }
  soon()
  let alive = true
  void document.fonts?.ready.then(() => alive && soon())
  document.fonts?.addEventListener?.('loadingdone', soon)
  // the words (a page turned, a language, a text that comes late); not the attributes, which this sets itself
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
