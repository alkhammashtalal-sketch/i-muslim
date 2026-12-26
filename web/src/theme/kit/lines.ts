/** How many lines the words under an element take as they stand now: the middles of their letters' boxes, one over the other (a line's own
 *  boxes, of two faces or of a number among words, are within a third of a letter's height of each other). */
export function linesIn(el: Element): number {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  const at: [middle: number, height: number][] = []
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent?.trim()) continue
    range.selectNodeContents(n)
    // (a word said to a screen reader alone is in a box of a point)
    for (const b of range.getClientRects()) if (b.width > 1 && b.height > 1) at.push([(b.top + b.bottom) / 2, b.height])
  }
  at.sort((a, b) => a[0] - b[0])
  let lines = 0
  let last = -Infinity
  for (const [middle, height] of at) {
    if (middle - last > height / 3) lines++
    last = middle
  }
  return lines
}
/** Two lines at the most: the small frame's words (the council's third round over «حبر», 25 December 2026, item 31: a line stood lost in the
 *  middle of the large one). `as`: puts the element in the small frame's room while it is measured, whichever it has now, so that what is
 *  found never depends on it. */
export function isShort(el: Element, as: (small: boolean) => void): boolean {
  as(true)
  const n = linesIn(el)
  as(false)
  return n > 0 && n < 3
}
