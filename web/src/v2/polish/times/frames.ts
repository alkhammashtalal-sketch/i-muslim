// The framed words and icons of the premium times, month and Ramadan screens, centred by their ink (CLAUDE.md §8, Talal
// 3 Dec 09:43; ink-nudge.ts watchNudge, the app's own measure): «الآن», the month card's day, the Hijri month's badge,
// Ramadan's day circles, the switch, the arrows, the adhan and the bell, the button of the Lock Screen's countdown. The
// e2e (web/e2e/times-premium-140.spec.ts) measures the same frames on the screen.
import type { InkAxes } from '../../ink-centre'

export const TP_FRAMES: Record<string, InkAxes> = {
  '.tp-now': 'both',
  '.tp-month-day': 'both',
  '.tp-hs': 'both',
  '.tp-rn': 'both',
  '.tp-seg button': 'both',
  '.tp-arrow': 'both',
  '.tp-ic': 'both',
  '.tp-btn': 'both',
  '.dt-lock-countdown .dt-btn': 'both',
}

/** The same frames as one selector, for the e2e's measure. */
export const TP_FRAME_SELECTOR = Object.keys(TP_FRAMES).join(', ')
