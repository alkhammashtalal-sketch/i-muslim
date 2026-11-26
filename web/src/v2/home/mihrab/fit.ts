// The text-in-frame rule (add-on 0072-add255 §5, Talal 26 November; a standing rule for every new skin): no text ever
// leaves its frame, in any language. Frames size to their measured text (cartouches, buttons, pills, capsules, cells);
// a long text shrinks to a readable minimum of about 85 % of its size, then wraps; it is never clipped, never
// ellipsised. One hook for every new skin: useFit on the text's element (its frame is its parent, or `frame`).
// The test: web/e2e/home-mihrab-0072-add255.spec.ts «text in frame» (every text box inside its frame box, 32 languages).
import { useLayoutEffect, type RefObject } from 'react'

export const FIT_MIN = 0.85

/** The scale a text of natural width `natural` takes in `room` (1 when it fits; never under FIT_MIN), and whether it
 *  must still wrap at that scale. Pure (worker/test/home-mihrab-0072-add255.test.ts). */
export function fitOf(natural: number, room: number, min = FIT_MIN): { scale: number; wrap: boolean } {
  if (!(natural > 0) || !(room > 0) || natural <= room) return { scale: 1, wrap: false }
  const scale = Math.max(min, Math.floor((room / natural) * 1000) / 1000)
  return { scale, wrap: natural * scale > room + 0.5 }
}

/** Keeps the element's text inside its room: sets --fit (the font scale) and data-wrap on it. The element's CSS writes
 *  `font-size: calc(<size> * var(--fit, 1))` and, with [data-wrap], `white-space: normal`. `room`: the width it may
 *  take (by default its parent's content box). Measured again when either changes size and when the fonts arrive. */
export function useFit(ref: RefObject<HTMLElement | null>, room?: () => number, deps: unknown[] = []) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      el.style.removeProperty('--fit')
      delete el.dataset.wrap
      const parent = el.parentElement
      const cs = parent ? getComputedStyle(parent) : null
      const avail = room ? room() : parent ? parent.clientWidth - parseFloat(cs!.paddingLeft) - parseFloat(cs!.paddingRight) : 0
      // the natural width: the text on one line
      const prev = el.style.whiteSpace
      el.style.whiteSpace = 'nowrap'
      const natural = el.scrollWidth
      el.style.whiteSpace = prev
      const { scale, wrap } = fitOf(natural, avail)
      if (scale < 1) el.style.setProperty('--fit', String(scale))
      if (wrap) el.dataset.wrap = ''
    }
    measure()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => requestAnimationFrame(measure)) : null
    if (el.parentElement) ro?.observe(el.parentElement)
    const fonts = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts
    fonts?.ready?.then(measure, () => undefined)
    return () => ro?.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
