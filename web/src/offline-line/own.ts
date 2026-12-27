// Which line says «no connection» (CLAUDE.md §8 «أعلى الشاشة سماء أو ورق متصل»). The app's own strip (App.tsx
// .banner-offline) stands over the page. A page whose head is painted from the phone's top edge drew over that strip, and
// left a band of the app's colour behind the clock; such a page says it itself, under its own head, and the strip stands
// aside while it is on the screen.
import { useLayoutEffect, useState, useSyncExternalStore } from 'react'

let pages = 0
const told = new Set<() => void>()
const change = (by: number) => {
  pages += by
  for (const f of told) f()
}

/** This page says «no connection» in its own place, as long as it is on the screen (and while `on`). */
export function useOwnOfflineLine(on = true) {
  useLayoutEffect(() => {
    if (!on) return
    change(1)
    return () => change(-1)
  }, [on])
}

/** A page on the screen says it itself. */
export const useOfflineLineOwned = () =>
  useSyncExternalStore(
    (f) => {
      told.add(f)
      return () => {
        told.delete(f)
      }
    },
    () => pages > 0,
    () => false,
  )

/** The height of the phone's own bar over the page (native/safe-top.ts), followed while `on`. The welcome hides that bar and it comes back
 *  after it: on an iPhone with a home button 0 turns into 20 then, with no `resize`, so a standing box is watched. 0 while not `on`. */
export function useSafeTop(on: boolean): number {
  const [top, setTop] = useState(0)
  useLayoutEffect(() => {
    if (!on) return
    const p = document.createElement('div')
    p.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none'
    document.body.append(p)
    const read = () => setTop(p.getBoundingClientRect().height)
    read()
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : null
    seen?.observe(p)
    window.addEventListener('resize', read)
    return () => {
      seen?.disconnect()
      window.removeEventListener('resize', read)
      p.remove()
    }
  }, [on])
  return on ? top : 0
}
