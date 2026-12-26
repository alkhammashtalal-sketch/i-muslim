// The widest word of a text as it is drawn now, in px: what a box must be as wide as for no word to be broken into two
// lines (CLAUDE.md §8 «لا تلاصق ولا قص»; the council's point 6, the phone's largest text). Read where the text's own
// lines do not break words (overflow-wrap: normal): a word wider than its box then runs past it and is measured whole. A
// script written without spaces (Japanese, Chinese) wraps between its letters as always, and is never wider than its box.
import { inRem } from '../text-size'

export function longestWord(el: Element): number {
  const range = document.createRange()
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let w = 0
  for (let n = texts.nextNode(); n; n = texts.nextNode())
    for (const m of (n.nodeValue ?? '').matchAll(/\S+/g)) {
      range.setStart(n, m.index ?? 0)
      range.setEnd(n, (m.index ?? 0) + m[0].length)
      w = Math.max(w, range.getBoundingClientRect().width)
    }
  return w
}

/** A heading's words whole: where its longest word is wider than its box (the phone's largest text on a small screen),
 *  the heading is drawn at the largest size at which it fits; else at its own size. Again when its box changes or the
 *  fonts arrive. Its style sheet keeps `overflow-wrap: normal` on it. */
export function wholeWords(el: HTMLElement | null): (() => void) | undefined {
  if (!el) return
  let alive = true
  const fit = () => {
    if (!alive) return
    el.style.removeProperty('font-size')
    const wide = longestWord(el)
    const cs = getComputedStyle(el)
    const own = parseFloat(cs.fontSize)
    const room = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
    if (room > 0 && wide > room + 0.5) el.style.fontSize = inRem(Math.floor((own * room * 4) / wide) / 4)
  }
  fit()
  void document.fonts?.ready.then(fit)
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
  ro?.observe(el)
  return () => {
    alive = false
    ro?.disconnect()
  }
}
