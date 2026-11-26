// The skins of the sections «يومك» draws (tiles, the Name, the day's cards; add-on 0072-add255 §1): YourDay keeps the
// order, the sizes, the gestures and the data (behaviour lives once), and a look's skin only frames each card. No
// provider (today's looks): YourDay draws exactly as before.
import { createContext, type ReactNode } from 'react'
import type { ShortcutStyle } from '../../daily/shortcuts/model'

export type YourDaySkin = {
  /** frames one card of «يومك» (its id, the card as YourDay draws it) */
  frame: (id: string, card: ReactNode) => ReactNode
  /** the tiles' drawings under this skin (the address's ?shortcuts= still wins for the review) */
  tiles?: Exclude<ShortcutStyle, 'off'>
}
export const YourDaySkinCtx = createContext<YourDaySkin | null>(null)
