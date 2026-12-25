// What the parts that both styles share ask of «حبر» (v2/in-style.tsx), read only in a build with VITE_THEME_INK=on: the light of a page
// drawn by its own elements in both (the Quran's reading, quran/read/ReaderParts.tsx), the phone's clock over a paper of its own, and
// the body of a sheet (components/Sheet.tsx).
import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { isAndroid } from '../native/platform'
import { clockOver } from '../native/status-bar'
import type { InkAxes } from './ink-centre'
import { isInk, isInkNight, isInkPage, subscribe } from './in-style'
import { useInk as useNudge } from './use-ink'

const inkLight = () => (isInk() ? (isInkNight() ? 'night' : 'dhuhr') : null)
/** In «حبر» the paper or its night, as the root has it, by the names of the reading's own lights; null in «مزخرف», which has its own. */
export const useInkLight = () => useSyncExternalStore(subscribe, inkLight, () => null)

/** The iPhone's clock over a paper of its own in «حبر» (a page coloured by the tajweed by night, a print on the paper the reader
 *  chose), where it is not the root's: set for it, and given back to the root's as the page is left. Android's bars are its own in
 *  «حبر» (theme/ink-runtime.ts). */
export function useInkClock(ground: 'night' | 'paper') {
  const ink = useInkLight()
  const other = !!ink && (ink === 'night') !== (ground === 'night')
  useEffect(() => {
    if (!other || isAndroid()) return
    clockOver(ground)
    return () => clockOver(isInkNight() ? 'night' : 'paper')
  }, [ground, other])
}

/** The framed words of the sheets over the reading (theme/reader/sheets-ink.css), each in its frame's middle by its ink (CLAUDE.md §8),
 *  as the kit's are on a page (theme/kit/frames.ts). */
const SHEET_FRAMES: Record<string, InkAxes> = {
  '.rd-chip': 'both',
  '.rd-primary': 'both',
  '.rd-secondary': 'both',
  '.rd-stepper button': 'both',
  '.rd-asbab-btn': 'both',
  '.cd-make': 'both',
  ':is(.actions, .ayah-nav, .word-nav, .ms-offline) > .btn:not(.btn-quiet)': 'both',
  '.word-listen': 'both',
  '.rdd-mushaf': 'y',
  '.np-tile': 'y',
  '.ms-paper': 'y',
}
const SheetFrames = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../theme/reader/SheetFrames')) : null

/** A sheet's body: in «حبر» its framed words are watched while it is open, and an ayah in it has the manuscript's frame; in «مزخرف», and
 *  on the home, the element alone. */
export function SheetBody({ children }: { children: ReactNode }) {
  const ink = useSyncExternalStore(subscribe, isInkPage, isInkPage)
  const watch = useNudge(false, SHEET_FRAMES)
  const [body, setBody] = useState<HTMLElement | null>(null)
  const ref = useCallback(
    (el: HTMLElement | null) => {
      watch(el)
      setBody(el)
    },
    [watch],
  )
  return (
    <div className="sheet-body" ref={ink ? ref : undefined}>
      {children}
      {SheetFrames && ink && body && (
        <Suspense fallback={null}>
          <SheetFrames body={body} />
        </Suspense>
      )}
    </div>
  )
}
