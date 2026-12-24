// The framed words and icons of the premium times, month and Ramadan screens, centred by their ink (CLAUDE.md §8, Talal
// 3 Dec 09:43; ink-nudge.ts watchNudge, the app's own measure): «الآن», the month card's day, the Hijri month's badge,
// Ramadan's day circles and the iftar in its box, the switch, the arrows, the adhan and the bell. The e2e (web/e2e/times-premium-140.spec.ts)
// measures the same frames on the screen.
import type { InkAxes } from '../../ink-centre'

export const TP_FRAMES: Record<string, InkAxes> = {
  '.tp-now': 'both',
  '.tp-month-day': 'both',
  '.tp-hs': 'both',
  '.tp-rn': 'both',
  '.tp-rf > span': 'y',
  // and the other hours of its row as it, or they stand under it by the tail of «م» (2.75 points)
  '.tp-table td[data-k]:not(.tp-rf)': 'y',
  '.tp-seg button': 'both',
  '.tp-arrow': 'both',
  '.tp-ic': 'both',
  '.tp-btn': 'both',
}

/** The frames centred both ways as one selector, for the e2e's measure (which reads both). */
export const TP_FRAME_SELECTOR = Object.keys(TP_FRAMES)
  .filter((k) => TP_FRAMES[k] === 'both')
  .join(', ')
