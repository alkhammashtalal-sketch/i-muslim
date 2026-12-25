// The drawn ink of a one-line word, read from a canvas as drawn (CLAUDE.md §8): «ابدأ» on the marks' row (Welcome.tsx)
// and «سورة الرعد» between the foot's gold and the ring (AyahCloud.tsx).
/** Where the drawn ink of a one-line word falls in the page, top to bottom (CLAUDE.md §8: by the letters, not the line
 *  box). Its baseline from its line's rect (the font's content area, ascent over descent, as ink-centre.ts textInk); its
 *  letters' rows read from a canvas as drawn, four times finer, so a hamza, a dot or a vowel mark counts as it is seen
 *  (the canvas's actualBoundingBox* leaves some marks out). `baseline`: the line's baseline where it is known from the
 *  layout itself (a zero-size inline-block on it, as the ayah's .wl-bs), finer than the rect's ascent share. */
export function drawnInkY(node: Text, baseline?: number): { top: number; bottom: number } | null {
  const el = node.parentElement
  const words = node.textContent?.trim()
  if (!el || !words) return null
  const range = document.createRange()
  range.selectNodeContents(node)
  const r = range.getBoundingClientRect()
  const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!g || r.height < 1) return null
  const cs = getComputedStyle(el)
  const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  g.font = font
  const m = g.measureText(words)
  const fa = m.fontBoundingBoxAscent
  const fd = m.fontBoundingBoxDescent
  const size = parseFloat(cs.fontSize)
  if (!(fa > 0) || !(size > 0)) return null
  const S = 4
  const c = g.canvas
  c.width = Math.ceil((m.width + 2 * size) * S)
  c.height = Math.ceil(4 * size * S)
  const y0 = 2.5 * size
  g.setTransform(S, 0, 0, S, 0, 0)
  g.font = font
  g.direction = 'ltr'
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  g.fillStyle = '#000'
  g.fillText(words, size, y0)
  const d = g.getImageData(0, 0, c.width, c.height).data
  const row = (y: number) => {
    for (let x = 0, o = y * c.width * 4 + 3; x < c.width; x++, o += 4) if (d[o] > 40) return true
    return false
  }
  let top = 0
  while (top < c.height && !row(top)) top++
  let bottom = c.height
  while (bottom > top && !row(bottom - 1)) bottom--
  if (bottom <= top) return null
  const base = baseline ?? r.top + (r.height * fa) / (fa + fd)
  return { top: base + top / S - y0, bottom: base + bottom / S - y0 }
}
