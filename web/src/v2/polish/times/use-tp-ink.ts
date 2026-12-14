// The premium times screens' framed words and icons centred by their ink (frames.ts), with the app's own measure
// (ink-nudge.ts watchNudge), read lazily after the page is drawn, as the premium pages do (PremiumPage.tsx).
import { useEffect, useRef } from 'react'
import { TP_FRAMES } from './frames'

export function useTpInk() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let alive = true
    let stop: (() => void) | undefined
    void import('../../ink-nudge').then((m) => {
      if (alive) stop = m.watchNudge(el, TP_FRAMES)
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [])
  return ref
}
