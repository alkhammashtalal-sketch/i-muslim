// What the Quran's reading asks of «حبر» (v2/in-style.tsx), read only in a build with VITE_THEME_INK=on: the light of a page that keeps
// its own elements in both looks (quran/read/ReaderParts.tsx), and the phone's clock over a paper of its own.
import { useEffect, useSyncExternalStore } from 'react'
import { isAndroid } from '../native/platform'
import { clockOver } from '../native/status-bar'
import { isInk, isInkNight, subscribe } from './in-style'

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
