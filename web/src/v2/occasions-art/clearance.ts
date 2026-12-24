// The boxes the ornaments keep clear of, read from the page as it is drawn: each text's ink (the letters themselves, not
// their line's box), the header's buttons, and the screen's top under the phone's clock and the island. In the units of
// the scene the ornaments are drawn in (the home's hero is laid out at 430 and scaled).
import { canvas, fontOf, lettersOf, linesOf, shown } from '../ink-centre'
import type { Rect } from './model'

/** One text node's ink in the page: its lines' letters about their baseline, at the scale it is drawn at. */
function inkOf(node: Text, g: CanvasRenderingContext2D): Rect[] {
  const el = node.parentElement
  if (!el || !node.textContent?.trim() || !shown(el)) return []
  // a label drawn in an SVG: its own box, and its halo's half
  const halo = el instanceof SVGElement ? 2 : 0
  const cs = getComputedStyle(el)
  const font = fontOf(cs)
  const dir = cs.direction === 'rtl' ? 'rtl' : 'ltr'
  return linesOf(node).flatMap(({ rect: r, words, tight: t }) => {
    const w = words.trim()
    if (!w) return []
    g.font = font
    g.direction = dir
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
    const m = g.measureText(w)
    const [fa, fd] = [m.fontBoundingBoxAscent, m.fontBoundingBoxDescent]
    if (halo || !(fa > 0) || !(m.actualBoundingBoxAscent > 0)) return [{ x0: t.left - halo, y0: r.top - halo, x1: t.right + halo, y1: r.bottom + halo }]
    const k = r.height / (fa + fd)
    const ink = lettersOf(w, font, dir, m, parseFloat(cs.fontSize))
    const base = r.top + fa * k
    return [{ x0: t.left, y0: base - ink.ascent * k, x1: t.right, y1: base + ink.descent * k }]
  })
}

/** What the ornaments keep clear of in `scene`, drawn at `scale`: every text under `root` but the ornaments' own, every
 *  button, and the safe area's top (the clock and the island), in the scene's units. */
export function keepOf(root: HTMLElement, scene: HTMLElement, scale: number): Rect[] {
  const g = canvas()
  if (!g) return []
  const o = scene.getBoundingClientRect()
  const out: Rect[] = []
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement?.closest('style, defs, .oa')) out.push(...inkOf(n as Text, g))
  for (const b of root.querySelectorAll('button, a')) {
    const r = b.getBoundingClientRect()
    if (r.width > 0) out.push({ x0: r.left, y0: r.top, x1: r.right, y1: r.bottom })
  }
  const sc = (r: Rect): Rect => ({ x0: (r.x0 - o.left) / scale, y0: (r.y0 - o.top) / scale, x1: (r.x1 - o.left) / scale, y1: (r.y1 - o.top) / scale })
  return out.map(sc)
}

/** The height of the phone's own bar over the page (the clock, the island), CSS px: the safe area's top as laid out. */
export function safeTop(): number {
  const p = document.createElement('div')
  p.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden'
  document.body.append(p)
  const h = p.getBoundingClientRect().height
  p.remove()
  return h
}
