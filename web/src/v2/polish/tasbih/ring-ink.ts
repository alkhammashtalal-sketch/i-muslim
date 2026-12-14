// The number in the ring's middle by its ink (tasbih-premium.md item 4; CLAUDE.md §8 «التوسيط البصري», ≤ 1.5 px), read
// lazily after the screen is drawn. The app's measure (ink-centre.ts) takes the canvas's own measure of words with no
// marks; for Amiri's large digits that outline box sits about a pixel off the letters as drawn (the e2e's pixels, with
// and without the words, found the number 1.4–1.6 px low), so here every line's letters are the drawn ones
// (ink-centre.ts drawnLetters: written out of the page and read back in quarters of a pixel), for the number and «من ٣٣»
// alike. The frame (.tb-face) gets --ink-x and --ink-y; its content (.tb-count) is translated by them.
import { afterFonts, drawnLetters, fontOf, union, type Box } from '../../ink-centre'

let g: CanvasRenderingContext2D | null | undefined

/** The drawn ink of every text in the frame, in the page. */
export function drawnInk(frame: HTMLElement): Box | null {
  if (g === undefined) g = document.createElement('canvas').getContext('2d')
  if (!g) return null
  let box: Box | null = null
  const walk = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const words = n.textContent?.trim()
    const el = n.parentElement
    if (!words || !el) continue
    const cs = getComputedStyle(el)
    const font = fontOf(cs)
    const dir = cs.direction === 'rtl' ? 'rtl' : 'ltr'
    g.font = font
    g.direction = dir
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
    const m = g.measureText(words)
    const fa = m.fontBoundingBoxAscent
    const fd = m.fontBoundingBoxDescent
    const range = document.createRange()
    range.selectNodeContents(n)
    const r = range.getBoundingClientRect()
    const k = drawnLetters(words, font, dir, m.width, parseFloat(cs.fontSize))
    if (!k || !(fa > 0) || r.height < 0.5) continue
    // the baseline at the font's ascent within the line's content area; across, from the words' own left
    const base = r.top + (r.height * fa) / (fa + fd)
    box = union(box, { top: base - k.ascent, bottom: base + k.descent, left: r.left - k.left, right: r.left + k.right })
  }
  return box
}

const px = (el: HTMLElement, name: string) => parseFloat(el.style.getPropertyValue(name)) || 0

/** Moves the frame's content so its drawn ink is in the frame's middle, both ways (half a device pixel as the step). */
export function centreDrawn(frame: HTMLElement) {
  const ink = drawnInk(frame)
  const f = frame.getBoundingClientRect()
  if (!ink || f.width < 1 || f.height < 1) return
  const step = 1 / (2 * (window.devicePixelRatio || 1))
  const round = (v: number) => Math.round(v / step) * step
  frame.style.setProperty('--ink-y', `${round(px(frame, '--ink-y') + (f.top + f.bottom) / 2 - (ink.top + ink.bottom) / 2)}px`)
  frame.style.setProperty('--ink-x', `${round(px(frame, '--ink-x') + (f.left + f.right) / 2 - (ink.left + ink.right) / 2)}px`)
}

/** Keeps every ring's number in the root centred: once the fonts are in, when the count changes, when the root resizes. */
export function watchRing(root: HTMLElement): () => void {
  let raf = 0
  let ready = false
  let alive = true
  const run = () => {
    raf = 0
    if (alive) for (const el of root.querySelectorAll<HTMLElement>('.tb-face')) centreDrawn(el)
  }
  const soon = () => {
    if (ready && alive && !raf) raf = requestAnimationFrame(run)
  }
  afterFonts(() => {
    ready = true
    soon()
  })
  document.fonts?.addEventListener?.('loadingdone', soon)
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
