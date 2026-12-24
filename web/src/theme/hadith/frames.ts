// The hadith screens' own framed words and icons in «حبر», centred by their ink with the kit's (kit/frames.ts): «شارك كبطاقة» as
// the page draws it, and the questions' buttons.
import type { InkAxes } from '../../v2/ink-centre'

export const HADITH_FRAMES: Record<string, InkAxes> = {
  '.cd-make': 'both',
  '.hd-quiz-primary': 'both',
  '.hd-quiz-secondary': 'both',
}
/** «الأربعون»: what an opened hadith gives, and how it went. */
export const FORTY_FRAMES: Record<string, InkAxes> = {
  '.wd-btn-row > .dt-btn': 'both',
  '.wd-grades > .dt-chip': 'both',
}
