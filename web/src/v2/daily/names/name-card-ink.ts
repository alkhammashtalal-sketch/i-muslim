// The «هو الله» card's framed texts centred by their ink (CLAUDE.md §8; Talal 4 Dec 13:20): which frames, and how
// (ink-centre.ts), with their style sheet. Started by the card's paper light (TimeLayers.tsx PaperLight), read lazily with it.
import { watchInk, type InkAxes } from '../../ink-centre'
import './name-card-ink.css'

/** Each frame and its axes: centred both ways, or up and down where the design keeps the start and the end. */
export const INK_FRAMES: Record<string, InkAxes> = { '.nc-head .nc-listen .hear-in': 'both', '.nc-btn': 'both', '.nc-more': 'both', '.nd-nav a': 'y', 'a.nd-all': 'y' }

export const watchCardInk = (root: HTMLElement) => watchInk(root, INK_FRAMES)
