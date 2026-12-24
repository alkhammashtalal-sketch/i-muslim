// The line icons «حبر»'s pages share (design-system-ink.md §4 «الأيقونات»: lines alone, in the ink or muted, nothing behind
// them), drawn as the approved boards draw them (ink.py IC). Decoration: the words beside each say what it is.
import type { ReactNode } from 'react'

const Ic = ({ size = 20, w = 1.5, children }: { size?: number; w?: number; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)
type P = { size?: number; w?: number }

export const InkTick = (p: P) => (
  <Ic size={15} w={2} {...p}>
    <path d="M5.5 12.5l4 4 9-9" />
  </Ic>
)
export const InkBell = (p: P) => (
  <Ic {...p}>
    <path d="M6.2 16.2V11a5.8 5.8 0 0 1 11.6 0v5.2l1.6 2.1H4.6z" />
    <path d="M10 20.6a2.1 2.1 0 0 0 4 0" />
  </Ic>
)
export const InkLock = (p: P) => (
  <Ic size={14} {...p}>
    <rect x="6" y="10.5" width="12" height="9" rx="2" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
  </Ic>
)
export const InkBook = (p: P) => (
  <Ic {...p}>
    <path d="M12 6.5C10 5 7 4.6 4.5 5v13c2.5-.4 5.5 0 7.5 1.5 2-1.5 5-1.9 7.5-1.5V5c-2.5-.4-5.5 0-7.5 1.5zM12 6.5v13" />
  </Ic>
)
export const InkOut = (p: P) => (
  <Ic size={17} {...p}>
    <path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4" />
  </Ic>
)
export const InkPlus = (p: P) => (
  <Ic size={14} w={1.7} {...p}>
    <path d="M12 5.5v13M5.5 12h13" />
  </Ic>
)
export const InkCross = (p: P) => (
  <Ic size={16} w={1.7} {...p}>
    <path d="M7 7l10 10M17 7L7 17" />
  </Ic>
)
/** What plays, and what holds it (the boards' own outline). */
export const InkPlay = (p: P) => (
  <Ic size={16} {...p}>
    <path d="M8 5.6l9.6 6.4L8 18.4z" />
  </Ic>
)
export const InkPause = (p: P) => (
  <Ic size={16} w={1.8} {...p}>
    <path d="M9 6.5v11M15 6.5v11" />
  </Ic>
)
