// A number alone in its circle, in the middle by its digits as they are drawn (CLAUDE.md §8 «التوسيط البصري»). The kit's
// watch (v2/ink-nudge.ts) reads a word at its own size, where the canvas gives whole pixels: at 14 px the foot of a 3, a 5
// or a 6, a fifth of a pixel under its line, counted as one, and the number stood 0.9 too high. Here the digits are read
// at ten times the size, and moved by the part of a pixel they need. Where the line's foot is drawn is read on the page, from
// an empty box that stands on it: the engine sets it by the font's ascent in whole pixels, one less in some faces and sizes (the
// Latin digits' stood 0.9 too high by the font's own number). The box that holds a number is not in the watch's frames.
import { useLayoutEffect, useRef } from 'react'
import { afterFonts, canvas, fontOf } from '../../v2/ink-centre'

const TEN = 10
export function InkNum({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const put = () => {
      const e = ref.current
      const text = e?.firstChild
      const base = e?.lastElementChild
      const box = e?.parentElement?.getBoundingClientRect()
      const g = canvas()
      if (!e || !text || !base || !box || box.height < 1 || !g) return
      e.style.removeProperty('translate')
      const line = document.createRange()
      line.selectNodeContents(text)
      const r = line.getBoundingClientRect()
      const cs = getComputedStyle(e)
      const size = parseFloat(cs.fontSize)
      g.direction = 'ltr'
      g.textAlign = 'left'
      g.textBaseline = 'alphabetic'
      const foot = base.getBoundingClientRect().bottom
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
      <i aria-hidden="true" />
    </span>
  )
}
