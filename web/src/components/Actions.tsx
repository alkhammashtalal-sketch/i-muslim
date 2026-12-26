import { useLayoutEffect, useRef, type ReactNode } from 'react'
import './settings-fit.css'

/** The buttons at the settings' foot, two on a line: each column as wide as its longest word needs (Russian «конфиденциальности» at
 *  390, Tamil at 320), so none is broken in its middle (CLAUDE.md §8 «لا تلاصق ولا قص»); one on a line where the two do not stand side
 *  by side (a large text on a small phone). Where every word fits its half, the two halves, as they were. */
export function Actions({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let was = ''
    const fit = () => {
      const now = `${el.clientWidth} ${getComputedStyle(document.documentElement).fontSize}`
      if (now === was) return
      was = now
      el.classList.remove('is-one')
      if (el.scrollWidth > el.clientWidth + 1) el.classList.add('is-one')
    }
    fit()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  })
  return (
    <div className="actions is-whole" ref={ref}>
      {children}
    </div>
  )
}
