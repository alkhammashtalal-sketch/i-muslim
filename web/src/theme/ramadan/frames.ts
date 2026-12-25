// The Ramadan page's own framed words in «حبر», centred by their ink with the kit's (kit/frames.ts): the Lock Screen's countdown,
// the fatwa's link, and the khatma's two choices in its sheet.
import type { InkAxes } from '../../v2/ink-centre'

export const RAMADAN_FRAMES: Record<string, InkAxes> = {
  '.rm-lock .dt-btn': 'both',
  '.dt-fatwa .dt-btn': 'both',
  '.rp-pick .sound-pick': 'both',
}
