// A page or sheet whose framed controls are centred by their ink (CLAUDE.md §8; ink-nudge.ts): the hook gives a ref
// callback for the element to watch (`up`: its parent, where the page's own children sit), and the measure is read
// lazily once that element is there, so nothing of it is read before the first screen. Stable: React calls it only when
// the element comes or goes.
import { useCallback, useEffect, useState } from 'react'
import type { InkAxes } from './ink-centre'

/** `frames`: the frames to centre, when not the settings' and the goals' (NUDGE_FRAMES); a constant, so the watch stays.
 *  `painted`: the words' ink read from their paint (ink-centre.ts paintedInk: an Arabic mark where it is drawn), for a
 *  screen whose words carry marks the canvas measure misses («لاحقًا»'s tanween on the update screen). */
export function useInk(up = false, frames?: Record<string, InkAxes>, painted = false): (el: HTMLElement | null) => void {
  const [root, setRoot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    if (!root) return
    let off: (() => void) | undefined
    let alive = true
    import('./ink-nudge').then(
      (m) => {
        if (alive) off = m.watchNudge(root, frames, painted)
      },
      () => undefined,
    )
    return () => {
      alive = false
      off?.()
    }
  }, [root, frames, painted])
  return useCallback((el: HTMLElement | null) => setRoot(up ? (el?.parentElement ?? null) : el), [up])
}
