// What the Quran's reading asks of «حبر» (v2/in-style.tsx), read only in a build with VITE_THEME_INK=on: the light of a page that keeps
// its own elements in both looks (quran/read/ReaderParts.tsx).
import { useSyncExternalStore } from 'react'
import { isInk, isInkNight, subscribe } from './in-style'

const inkLight = () => (isInk() ? (isInkNight() ? 'night' : 'dhuhr') : null)
/** In «حبر» the paper or its night, as the root has it, by the names of the reading's own lights; null in «مزخرف», which has its own. */
export const useInkLight = () => useSyncExternalStore(subscribe, inkLight, () => null)
