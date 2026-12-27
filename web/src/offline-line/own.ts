// Which line says «no connection» (CLAUDE.md §8 «أعلى الشاشة سماء أو ورق متصل»). The app's own strip (App.tsx
// .banner-offline) stands over the page. A page whose head is painted from the phone's top edge drew over that strip, and
// left a band of the app's colour behind the clock; such a page says it itself, under its own head, and the strip stands
// aside while it is on the screen.
import { useLayoutEffect, useSyncExternalStore } from 'react'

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
