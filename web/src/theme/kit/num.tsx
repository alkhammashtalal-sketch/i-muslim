// A number alone in its circle, in the middle by its digits as they are drawn (CLAUDE.md §8 «التوسيط البصري»). The kit's
// watch (v2/ink-nudge.ts) reads a word at its own size, where the canvas gives whole pixels: at 14 px the foot of a 3, a 5
// or a 6, a fifth of a pixel under its line, counted as one, and the number stood 0.9 too high. Here the digits are read
// at ten times the size, and moved by the part of a pixel they need. The box that holds one is not in the watch's frames.
import { useLayoutEffect, useRef } from 'react'
import { afterFonts, canvas, fontOf } from '../../v2/ink-centre'

const TEN = 10
export function InkNum({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const put = () => {
      const e = ref.current
      const text = e?.firstChild
      const box = e?.parentElement?.getBoundingClientRect()
      const g = canvas()
      if (!e || !text || !box || box.height < 1 || !g) return
      e.style.removeProperty('translate')
      const line = document.createRange()
      line.selectNodeContents(text)
      const r = line.getBoundingClientRect()
      const cs = getComputedStyle(e)
      const size = parseFloat(cs.fontSize)
      g.direction = 'ltr'
      g.textAlign = 'left'
      g.textBaseline = 'alphabetic'
      g.font = fontOf(cs)
      // where the engine draws the line's foot: the font's ascent in whole pixels under the top of its box
      const foot = r.top + Math.round(g.measureText(children).fontBoundingBoxAscent)
      g.font = fontOf(cs).replace(cs.fontSize, `${size * TEN}px`)
      const m = g.measureText(children)
      if (!(m.actualBoundingBoxAscent > 0)) return
      const x = (box.left + box.right) / 2 - (r.left + r.right) / 2 + (m.width - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft)) / 2 / TEN
      const y = (box.top + box.bottom) / 2 - foot + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 / TEN
      if (Number.isFinite(x) && Number.isFinite(y)) e.style.setProperty('translate', `${x.toFixed(2)}px ${y.toFixed(2)}px`)
    }
    put()
    if (document.fonts?.status !== 'loaded') afterFonts(put)
  }, [children])
  return (
    <span ref={ref} className="ik-num">
      {children}
    </span>
  )
}
