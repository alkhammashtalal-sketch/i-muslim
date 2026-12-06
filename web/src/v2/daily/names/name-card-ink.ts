// The «هو الله» card's framed texts centred by their ink (CLAUDE.md §8; Talal 4 Dec 13:20): which frames, and how
// (ink-centre.ts), and its verses' room for their ink (ink-room.ts), with their style sheet. Started by the card's paper
// light (TimeLayers.tsx PaperLight), read lazily with it.
import { watchInk, type InkAxes } from '../../ink-centre'
import { watchInkRoom } from '../../ink-room'
import './name-card-ink.css'

/** Each frame and its axes: centred both ways, or up and down where the design keeps the start and the end. */
export const INK_FRAMES: Record<string, InkAxes> = { '.nc-head .nc-listen .hear-in': 'both', '.nc-btn': 'both', '.nc-more': 'both', '.nd-nav a': 'y', 'a.nd-all': 'y' }

/** The verses and hadiths in Amiri, given room for the ink past their line boxes (ink-room.ts; item shahid140): on the
 *  name's page and on the open card's pages in «يومك». */
export const ROOM_TEXTS = '.nd-ayah, .wc-ar'
/** The name's two lines in the shamsa's disc («المقدم المؤخر»): kept apart by their ink (ink-room.ts LINE_GAP). */
export const NAME_LINES = '.nc-name-line'

/** On the card (`.nc`): its frames centred and its texts' room; on an open page of «يومك» (`.wc-page`): the room. */
export function watchCardInk(root: HTMLElement): () => void {
  const off = [watchInkRoom(root, ROOM_TEXTS, NAME_LINES)]
  if (root.matches('.nc')) off.push(watchInk(root, INK_FRAMES))
  return () => off.forEach((f) => f())
}
