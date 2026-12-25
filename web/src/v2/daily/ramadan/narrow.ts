// The month's table where it is wider than the phone (a large text on a small one): the date goes under the day's number, and
// the hours lose their «ص/م», which their column's head says (the council, 24 December, item 20), so the iftar's column is
// seen whole with nothing dragged. Read by both designs of the Ramadan page.
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** The table's scrolling box and whether its table is to be the narrow one. `on`: the view that must fit; `key`: what
 *  changes its width (the language). */
export function useNarrow(on: boolean, key: string): [RefObject<HTMLDivElement | null>, boolean] {
  const box = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!on || !el) return setNarrow(false)
    // the width the whole table asked for, once it did not fit: back to it when there is room
    let asked = 0
    const run = () =>
      setNarrow((was) => {
        if (was) return !(asked && el.clientWidth >= asked)
        if (el.scrollWidth <= el.clientWidth + 1) return false
        asked = el.scrollWidth
        return true
      })
    run()
    void document.fonts?.ready?.then(run)
    if (typeof ResizeObserver !== 'function') return
    const ro = new ResizeObserver(run)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => ro.disconnect()
  }, [on, key])
  return [box, on && narrow]
}
