// The text-in-frame rule (add-on 0072-add255 §5, Talal 26 November; a standing rule for every new skin): no text ever
// leaves its frame, in any language. Frames size to their measured text (cartouches, buttons, pills, capsules, cells);
// a long text shrinks to a readable minimum of about 85 % of its size, then wraps; it is never clipped, never
// ellipsised. Where the phone's text is at its largest, one word can be wider than the frame even so («20 minutes» at 200 % on a
// phone of 320): then the text is as large as the frame holds its longest word. One hook for every new skin: useFit on the text's element (its frame is its parent, or `frame`).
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
/** The scale of a wrapped text whose longest word is still `wide` at `scale`, in `room`. Pure. */
export const wordFit = (scale: number, wide: number, room: number): number =>
  room > 0 && wide > room + 0.5 ? Math.floor(((scale * room) / wide) * 1000) / 1000 : scale

/** The room from a text's start edge to the far inner edge of the box `frame` (a selector of one of its ancestors): for a
 *  text that may run past its own narrow column to its card's edge, as the next prayer's name beside the Kaaba does
 *  in «السماء الممتدّة ١–٣» (ak «Maghrib (anwummerɛ)», stage E). Either reading direction. */
export function roomTo(el: HTMLElement, frame: string): number {
  const f = el.parentElement?.closest(frame)
  if (!f) return el.parentElement?.clientWidth ?? 0
  const a = f.getBoundingClientRect()
  const e = el.getBoundingClientRect()
  const cs = getComputedStyle(f)
  return getComputedStyle(el).direction === 'rtl' ? e.right - a.left - parseFloat(cs.paddingLeft) : a.right - parseFloat(cs.paddingRight) - e.left
}

/** Keeps the element's text inside its room: sets --fit (the font scale) and data-wrap on it. The element's CSS writes
 *  `font-size: calc(<size> * var(--fit, 1))` and, with [data-wrap], `white-space: normal`. `room`: the width it may
 *  take (by default its parent's content box). Measured again when either changes size and when the fonts arrive.
 *  `words`: a text that already wraps between its words on the board (Sky 2's next prayer and its time): only its
 *  longest word must fit, so it shrinks by that word, keeps its lines, and takes its whole room. */
export function useFit(ref: RefObject<HTMLElement | null>, room?: () => number, deps: unknown[] = [], words = false) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      el.style.removeProperty('--fit')
      el.style.removeProperty('width')
      delete el.dataset.wrap
      const parent = el.parentElement
      const cs = parent ? getComputedStyle(parent) : null
      const avail = room ? room() : parent ? parent.clientWidth - parseFloat(cs!.paddingLeft) - parseFloat(cs!.paddingRight) : 0
      if (words) {
        // its longest word: the text at its narrowest
        el.style.whiteSpace = 'normal'
        el.style.width = 'min-content'
        const longest = el.scrollWidth
        const { scale: least, wrap } = fitOf(longest, avail)
        const scale = wordFit(least, longest * least, avail)
        if (scale < 1) el.style.setProperty('--fit', String(scale))
        if (wrap) el.dataset.wrap = ''
        el.style.width = `${Math.floor(avail)}px`
        return
      }
      // the natural width: the text on one line
      const prev = el.style.whiteSpace
      el.style.whiteSpace = 'nowrap'
      const natural = el.scrollWidth
      el.style.whiteSpace = prev
      const { scale, wrap } = fitOf(natural, avail)
      if (scale < 1) el.style.setProperty('--fit', String(scale))
      if (wrap) el.dataset.wrap = ''
      // a text given its own room (wider than its parent's box) wraps at that room, not at the parent's
      if (wrap && room) el.style.width = `${Math.floor(avail)}px`
      if (!wrap) return
      const less = wordFit(scale, Math.max(el.scrollWidth, el.offsetWidth), avail)
      if (less < scale) el.style.setProperty('--fit', String(less))
    }
    return watchFit(el, measure)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/** Whether a text is laid out at all: inside a frame that is hidden (a «يومك» card's `Framed` section stays hidden
 *  until its card has content), its width reads 0 and nothing can be measured. */
export const laidOut = (el: Element) => el.getClientRects().length > 0

const fits = new WeakMap<Element, () => void>()
/** A text fitted again now, by one who has just given its frame's letters another size (occ-air.ts), and not on the next frame. */
export const refit = (el: Element) => fits.get(el)?.()

/** Runs `measure` for a text now, when the fonts arrive, and whenever its frame (the text's parent) changes size; returns
 *  the clean-up. A change of size is measured on the next frame, except when the text could not be laid out at the last
 *  measure (its frame was hidden): then it is measured at once, as the frame appears, so the text never shows in a
 *  frame sized for nothing (pt «Hadith qudsi do dia» at 430: its cartouche at the 150 px minimum while the qudsi card
 *  waited for its text, and the next frame's measure never came under a paused clock). */
export function watchFit(el: HTMLElement, measure: () => void): () => void {
  let hidden = false
  const run = () => {
    hidden = !laidOut(el)
    measure()
  }
  run()
  fits.set(el, run)
  const ro =
    typeof ResizeObserver === 'function' && el.parentElement
      ? new ResizeObserver(() => {
          if (hidden) run()
          else requestAnimationFrame(run)
        })
      : null
  if (el.parentElement) ro?.observe(el.parentElement)
  const fonts = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts
  fonts?.ready?.then(run, () => undefined)
  return () => {
    ro?.disconnect()
    if (fits.get(el) === run) fits.delete(el)
  }
}
