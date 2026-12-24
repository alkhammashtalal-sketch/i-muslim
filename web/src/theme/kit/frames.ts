// The kit's framed words, numbers and icons, centred by their ink with the app's own measure (ink-nudge.ts watchNudge;
// CLAUDE.md §8, Talal 3 Dec 09:43 and 4 Dec 13:20): the page (Page.tsx) watches them all, and a screen adds its own.
// worker/test/ink-screens-1224.test.ts holds every control of the kit to this list.
import type { InkAxes } from '../../v2/ink-centre'

export const KIT_FRAMES: Record<string, InkAxes> = {
  '.ik-btn': 'both',
  '.ik-chip': 'both',
  '.ik-seg button': 'both',
  '.ik-ib': 'both',
  '.ik-star': 'y',
  '.ik-disc': 'both',
  '.ik-now': 'y',
  '.ik-seg > a': 'both',
}
