// The top edge of a daily page as it scrolls under the phone's clock (CLAUDE.md §8, Talal 16 Dec 11:30, «حتى لا يتكرر» 4:
// «وما يمر تحت الساعة يتلاشى بقناع ناعم»; relay/w1/topics/talal-1216-review.md §2: about 24 pt, never a strip). The page's
// scroller begins at the status area's foot, so what left it was cut there by a hard line. Moved, the scroller is masked
// at that edge: its content melts into what is behind it (the shell's sky, or the time's light), which the mask does not
// touch, so the status area never changes. The mask comes in with the first points of the move and is gone at rest:
// nothing over the page there, nothing that jumps, no motion of its own. Where no status area is (a browser's tab), none.

/** How far under the status area the content melts; no more than the area's own height (20 on an SE). */
export const SOFT = 24

/** A ref for the page's scroller (Screen.tsx): React calls what it returns when the page is left. */
export function softTop(sc: HTMLElement | null) {
  if (!sc) return
  let room = 0
  let moved = false
  let deep = 0
  const move = () => {
    const y = Math.max(0, Math.round(sc.scrollTop))
    // the status area's height, as the shell's column keeps it (v2-shell.css), read as a move begins: the web view may
    // give it after the page has drawn
    if (y && !moved) room = Math.min(SOFT, parseFloat(getComputedStyle(sc.closest('.column') ?? sc).paddingTop) || 0)
    moved = y > 0
    const d = Math.min(y, room)
    if (d === deep) return
    deep = d
    // on the element itself, never a custom property: one would have the whole page's styles read again as it moves
    const m = d ? `linear-gradient(transparent, #000 ${d}px)` : ''
    sc.style.setProperty('-webkit-mask-image', m)
    sc.style.setProperty('mask-image', m)
  }
  sc.addEventListener('scroll', move, { passive: true })
  move()
  return () => sc.removeEventListener('scroll', move)
}
