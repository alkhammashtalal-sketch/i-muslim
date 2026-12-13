// B10's frames centred by their ink (CLAUDE.md §8, Talal 3 Dec 09:43; ink-nudge.ts watchNudge, with B9's PE_FRAMES) and
// the boxes the night's stars keep clear of entire (TimeLayers.tsx PageStars `whole`). The situations' cards are not
// nudged: their circle and name are laid out in the card's middle by the style sheet, and the e2e measures them.
import type { InkAxes } from '../../ink-centre'

export const MQ_FRAMES: Record<string, InkAxes> = {
  '.mq-seg button': 'both',
  '.mq-nowb': 'both',
  '.mq-rd': 'both',
  '.mq-hd-ic': 'both',
  '.mq-enc-row': 'y',
}

export const MQ_WHOLE = '.mq-tc, .mq-seg, .mq-ptile, .mq-enc, .mq-card, .mq-more .tool-card, .mq-stages, .mq-next'
