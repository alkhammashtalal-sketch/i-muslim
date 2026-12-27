// The lessons' own framed words, numbers and marks in «حبر», centred by their ink with the kit's (kit/frames.ts): the stage's
// chips and its replay, the choice's switch, a step's buttons, the prayer's map.
import type { InkAxes } from '../../v2/ink-centre'

export const LI_FRAMES: Record<string, InkAxes> = {
  '.li .stage .cap': 'both',
  '.li .stage .noface': 'both',
  '.li .hear-in': 'both',
  '.li .cd-make': 'both',
  '.li .pm-mode-btn': 'both',
  '.li .pm-bar .btn': 'both',
  '.li .pm-controls .btn': 'both',
  '.li .pm-line button': 'both',
  '.li .map .n': 'both',
  // a prayer's row: its name over its rakahs, and today's time, each column by its letters (its box alone stood in the middle)
  '.li .pm-card .li-words': 'y',
  '.li .pm-card .pm-time': 'y',
}
