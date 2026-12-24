// No star beside a letter: the home's mihrab (Hero.tsx) and the Ramadan page's (occasions-art/RamadanMihrab.tsx). The texts are
// measured as drawn, so it holds in the 32 languages and at every text size; the stars themselves are the boards'.

/** The least air between a star and a letter in the mihrab, in points: nearer it is read as a dot of the letter («الأحد» as
 *  «الأحذ») or as a nought among digits (the council, 24 December). */
export const STAR_AIR = 10
/** Puts out the stars (`which`) that stand within STAR_AIR of any text of `el`, in whatever language and size it is written. */
export function hideStars(el: HTMLElement, which: string) {
  const stars = el.querySelectorAll<SVGCircleElement>(which)
  if (!stars.length) return
  const texts: DOMRect[] = []
  const range = document.createRange()
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent?.trim() || n.parentElement?.closest('.sr-only, .oa, defs, style')) continue
    range.selectNodeContents(n)
    texts.push(...range.getClientRects())
  }
  for (const c of stars) {
    const r = c.getBoundingClientRect()
    const near = texts.some((t) => Math.hypot(Math.max(t.left - r.right, r.left - t.right, 0), Math.max(t.top - r.bottom, r.top - t.bottom, 0)) < STAR_AIR)
    if ((c.style.visibility === 'hidden') !== near) c.style.visibility = near ? 'hidden' : ''
  }
}
