// A widget's tap that opens a card of «يومك» in place (add-on 0072-add246 §2: «الحديث القدسي لليوم» and «شاركهم الأجر»
// open their card): imuslim://card/<id> → /card/<id> (native/NativeDevice.tsx). The home page is shown, and the card,
// when the reader shows it, opens under its own line and comes into view. A card the reader hid stays hidden: the home
// page alone. The request waits for the card's frame when the home page is not drawn yet (a cold launch).
import { isCardId, type CardId } from './model'

export const OPEN_CARD_EVENT = 'muslim:open-card'
let pending: CardId | null = null

/** The card a /card/<id> path names, or null. Pure. */
export function cardOfPath(path: string): CardId | null {
  // A widget's link may carry its page (…?wp=2, add-on 0072-add247 §1.1): the card is the same.
  const m = /^\/card\/([A-Za-z]+)\/?(?:[?#].*)?$/.exec(path)
  return m && isCardId(m[1]) ? m[1] : null
}

export function requestOpenCard(id: CardId) {
  pending = id
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(OPEN_CARD_EVENT, { detail: id }))
}

/** Taken once by the card's frame (YourDay.tsx Frame). */
export function takeOpenCard(id: CardId): boolean {
  if (pending !== id) return false
  pending = null
  return true
}
