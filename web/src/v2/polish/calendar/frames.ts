// The framed words, numbers and icons of the premium calendar, centred by their ink (CLAUDE.md §8, Talal 3 Dec 09:43;
// ink-nudge.ts watchNudge, the app's own measure, through PremiumPage's `frames`): each day's numbers in its cell, the
// two arrows, the wide buttons, the «بعد …» pills, the moons in their medals, the grade badge, the sheet's close button
// and its call to action. The e2e (web/e2e/calendar-premium-140.spec.ts) measures the same frames on the screen.
import type { InkAxes } from '../../ink-centre'

export const CP_FRAMES: Record<string, InkAxes> = {
  '.cp-day': 'both',
  '.cp-nav': 'both',
  '.cp-btn': 'both',
  '.cp-pill': 'both',
  '.cp-medal': 'both',
  '.cp-grade': 'both',
  '.cp-x': 'both',
  '.cp-cta': 'both',
}

/** The same frames as one selector, for the e2e's measure. */
export const CP_FRAME_SELECTOR = Object.keys(CP_FRAMES).join(', ')

/** What the night's stars keep clear of entire, beside the premium pages' own (PremiumPage.tsx WHOLE). */
export const CP_WHOLE = '.cp-today, .cp-tmr, .cp-tile, .cp-row-mine, .cp-btn, .cp-sec, .cp-court, .cp-note'
