// The bottom bar's labels on one line each (add-on 0072-add226 §2, Talal 20 November 20:35: «عن التطبيق» wrapped beside
// «اسأل» and «المكتبة»): every label `white-space: nowrap` with 14 px at its sides (v2-shell.css), and when the three no
// longer fit the bar's room (a long language at the largest text size), all three shrink together to the one size that
// fits; a label is never cut and never wraps. Pure in its arithmetic (fitSize, tested in
// worker/test/home-wcard-0072-add220.test.ts); fitBar measures the bar as it stands.
import { inRem } from '../../text-size'

/** The shared label size, in px, that brings the labels' total width `need` (at `size`) within `room`: `size` itself
 *  when they fit, else `size × room / need` rounded down to a quarter pixel, never under `min`. */
export function fitSize(size: number, need: number, room: number, min = 10): number {
  if (!(need > 0) || need <= room) return size
  return Math.max(min, Math.floor(((size * room) / need) * 4) / 4)
}

const FIT = 'fitSize'

/** Measures the bar and sets one font size on its labels when they overflow (none when they fit). */
export function fitBar(nav: HTMLElement) {
  const items = [...nav.querySelectorAll<HTMLElement>('a')]
  for (const a of items) a.style.removeProperty('font-size')
  delete nav.dataset[FIT]
  delete nav.dataset.wrap
  // the room: the bar's own most (its max-width), less its padding; the need: what its children take now
  const cs = getComputedStyle(nav)
  const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
  const max = parseFloat(cs.maxWidth)
  const room = (Number.isFinite(max) ? max : nav.clientWidth) - pad - 2
  const gap = parseFloat(cs.columnGap) || 0
  const need = items.reduce((t, a) => t + a.scrollWidth, 0) + gap * Math.max(0, items.length - 1)
  if (need <= room || !items.length) return
  const size = parseFloat(getComputedStyle(items[0]).fontSize)
  // the icons and the 14 px sides do not shrink: only the words' share of the width scales with the size
  const fixed = items.reduce((t, a) => {
    const s = getComputedStyle(a)
    const icon = a.querySelector('svg')?.getBoundingClientRect().width ?? 0
    return t + parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + icon + (icon ? parseFloat(s.columnGap) || 0 : 0)
  }, gap * Math.max(0, items.length - 1))
  const next = fitSize(size, need - fixed, room - fixed)
  nav.dataset[FIT] = String(next)
  for (const a of items) a.style.setProperty('font-size', inRem(next))
  // Still too wide at the least size (Tamil or Amharic on a 320 px screen): the labels wrap inside the bar rather than
  // run off the screen, as the text-in-frame rule has it (add-on 0072-add255 §5: shrink, then wrap; never cut)
  if (((need - fixed) * next) / size > room - fixed + 0.5) nav.dataset.wrap = ''
}
