// The slot for «ترجمة فورية» (add-on 0072-add242 §2 and add243 §1): the first place of the row under «الترجمة قيد التنفيذ»,
// empty until another part of the app registers a component for it. Nothing is drawn while nothing is registered, and
// whatever is registered decides by itself whether to draw anything (null: the device cannot translate the pair, iOS
// below 18, the web, Android); the row then holds «ما فهمت؟» and «راسلنا» only.
// The component receives the Arabic text that stands in and where it stands: the result is to be shown under the Arabic,
// never in its place, labelled; never on an ayah or a hadith's own words (only the four types below reach it).
import type { ComponentType } from 'react'
import type { PendingType } from './pending-model'

export type InstantSlotProps = {
  /** What stands in Arabic: 'tafsir' | 'hadith-sharh' | 'hadith-benefits' | 'names-sharh'. */
  type: PendingType
  /** The text's id as the mail's subject carries it: '2:255', the hadith's number, '<name number>.<part>'. */
  id: string
  /** The Arabic text standing in (the explanation, the benefits one per line, al-Muyassar, the part's sentences). */
  text: string
  /** The interface language (the target of the translation), and the content language (the missing translation's). */
  lang: string
  content: string
}

let slot: ComponentType<InstantSlotProps> | null = null
const listeners = new Set<() => void>()

/** Registers the «ترجمة فورية» button (null removes it). Every row on screen draws it at once. */
export function registerInstantSlot(c: ComponentType<InstantSlotProps> | null) {
  slot = c
  for (const f of listeners) f()
}
/** The registered component, if any. */
export const instantSlot = () => slot
/** For the row: told when a component is registered or removed. */
export function onInstantSlot(f: () => void): () => void {
  listeners.add(f)
  return () => void listeners.delete(f)
}
