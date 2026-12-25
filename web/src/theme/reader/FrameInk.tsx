// The frame round the Quran's reading in «حبر» (the board islamic-art-1224/screens/reader-day.png, reader-night.png, approved by Talal
// 24 December 12:03; its rule 2: «صفحة المصحف أهدأ الصفحات: إطار ذهبي ووردة صغيرة. بلا معلّقات ولا مؤثرات في أي مناسبة»): one gold line round
// what is read, a small rosette in the middle of its top. It stands still behind the ayat, which pass in it and are gone before they
// come to its line (read-ink.css: the column's own fade), so no letter touches it at any place of the page.
//   - Under the top bar and over the recitation's, whatever height the phone's text size gives them; with the two bars away, round the
//     whole reading, the rosette gone with them.
//   - Not a letter of the Mushaf moves for it: it lies in the margin the lines have always had.
// Read only in a build with VITE_THEME_INK=on, in that style, while a sura is drawn (quran/read/ReaderParts.tsx ReadingGround).
import { useLayoutEffect, useRef } from 'react'

/** From the bar's foot to the line, from the line to the recitation's pill, and from the screen's safe edges with the bars away. */
const UNDER = 14
const OVER = 10
const AWAY = 4

export default function FrameInk() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const col = document.getElementById('main')
    const page = col?.parentElement
    if (!el || !col || !page) return
    const put = () => {
      const on = col.dataset.bars === 'on'
      const bar = page.querySelector<HTMLElement>('.rdr-top')
      const foot = page.querySelector<HTMLElement>('.rdr-foot')
      const end = page.clientHeight - col.offsetTop - col.offsetHeight
      el.hidden = !col.dataset.bars
      el.classList.toggle('is-away', !on)
      el.style.top = `${col.offsetTop + (on ? (bar?.offsetHeight ?? 0) + UNDER : AWAY)}px`
      // (the pill's place is its slot's, at the column's foot, and its own in it: its slide away is a transform, which moves neither)
      const slot = foot?.offsetParent as HTMLElement | null | undefined
      el.style.bottom = `${on && foot && slot ? page.clientHeight - slot.offsetTop - foot.offsetTop + OVER : end + AWAY}px`
    }
    put()
    // the bars' heights are written on the column (ReaderParts.tsx useRoom), and that they are away (useReader.ts)
    const mo = new MutationObserver(put)
    mo.observe(col, { attributeFilter: ['style', 'data-bars'] })
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(put) : null
    ro?.observe(col)
    return () => {
      mo.disconnect()
      ro?.disconnect()
    }
  }, [])
  return (
    <div className="rdf" ref={ref} aria-hidden="true" data-decor="" data-testid="reading-frame">
      <i />
      <i />
      <b />
    </div>
  )
}
