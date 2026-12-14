// The frames of the premium «خطتي» and «أهدافي» centred by their ink (CLAUDE.md §8, ink-nudge.ts), beside the premium
// pages' own (PremiumPage.tsx PE_FRAMES), and the boxes the night's stars keep clear of entire.
import type { InkAxes } from '../../ink-centre'

export const GP_FRAMES: Record<string, InkAxes> = {
  '.mq-seg button': 'both',
  '.gp-when': 'both',
  '.gp-amount-l': 'both',
  '.gp-medal-n': 'both',
  '.gp-ring-n': 'both',
  '.gp-tick': 'both',
  '.gp-day': 'both',
  '.gp-st-label': 'both',
  '.gp-chip': 'both',
  '.gp-statechip': 'both',
  '.gp-opt-tick': 'both',
}

export const GP_WHOLE = '.gp-card, .gp-tile, .gp-sky, .gp-goal, .gp-chosen, .gp-amount, .mq-seg, .gp-glass, .gp-hifz, .gp-count'
