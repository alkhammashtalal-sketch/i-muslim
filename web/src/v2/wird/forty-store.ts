// The review cards of «أحاديث للحفظ» (add-on 0072-add163 §٢): one FSRS card a hadith the reader added, by HadeethEnc's
// id; the same scheduler as the pages (ts-fsrs, quran/mushaf/hifz-store.ts). In the reader's own iCloud
// (muslim.wird.cards.v1, storage/cloud.ts). Only hadiths of the plan's list can be added: none weak, none out of plan.
import { useSyncExternalStore } from 'react'
import { createEmptyCard, fsrs, type Card, type Grade } from 'ts-fsrs'
import { deviceStorage } from '../../storage/device'
import { FORTY_IDS } from './hadiths'

export const CARDS_KEY = 'muslim.wird.cards.v1'
type StoredCard = Omit<Card, 'due' | 'last_review'> & { due: string; last_review?: string }
type Stored = { v: 1; cards: Record<string, StoredCard> }
const scheduler = fsrs({ enable_fuzz: false })

function read(): Stored {
  try {
    const j = JSON.parse(deviceStorage.getItem(CARDS_KEY) ?? 'null') as Stored | null
    if (j && j.v === 1 && j.cards && typeof j.cards === 'object') return { v: 1, cards: Object.fromEntries(Object.entries(j.cards).filter(([id]) => FORTY_IDS.includes(id))) }
  } catch {
    // unreadable: start again
  }
  return { v: 1, cards: {} }
}
let data = read()
const subs = new Set<() => void>()
function write(d: Stored) {
  data = d
  try {
    // kept when its last card goes: iCloud merges it card by card, and a removed key would erase it there whole
    deviceStorage.setItem(CARDS_KEY, JSON.stringify(d))
  } catch {
    // kept for this visit only
  }
  for (const f of subs) f()
}
const toCard = (c: StoredCard): Card => ({ ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined }) as Card
const fromCard = (c: Card): StoredCard => ({ ...c, due: c.due.toISOString(), last_review: c.last_review ? new Date(c.last_review).toISOString() : undefined })

export const inReview = (id: string) => !!data.cards[id]
export const isDue = (id: string, now = new Date()) => !!data.cards[id] && new Date(data.cards[id].due) <= now
/** Added: a new card, due now. Only the plan's hadiths. */
export function addHadith(id: string, now = new Date()) {
  if (!FORTY_IDS.includes(id) || data.cards[id]) return
  write({ ...data, cards: { ...data.cards, [id]: fromCard(createEmptyCard(now)) } })
}
export function removeHadith(id: string) {
  const cards = { ...data.cards }
  delete cards[id]
  write({ ...data, cards })
}
/** The reader's own rating: the next review. */
export function rateHadith(id: string, grade: Grade, now = new Date()): Date {
  const card = data.cards[id] ? toCard(data.cards[id]) : createEmptyCard(now)
  const next = scheduler.next(card, now, grade).card
  write({ ...data, cards: { ...data.cards, [id]: fromCard(next) } })
  return next.due
}
export const useFortyCards = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    () => data,
    () => data,
  )
