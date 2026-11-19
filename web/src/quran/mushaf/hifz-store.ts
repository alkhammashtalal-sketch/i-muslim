import { useSyncExternalStore } from 'react'
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs'
import { deviceStorage } from '../../storage/device'
import { JUZ_KEYS, pageJuz } from './hifz-keys'

// Memorisation (add-on 0072-add130 §1.1): the person hides the words of a page (word, line or ayah at a time), recites
// from memory, reveals a word with a tap, then says how it went; the next review of that page is scheduled by FSRS
// (ts-fsrs 5.4.2, MIT, Open Spaced Repetition: a ready open-source library, not an algorithm of ours). Default
// parameters, no fuzz, so the same answers give the same dates. The cards go to the person's own iCloud, one key a juz
// (1.3, add-on 0072-add163 §٢.8); the quiet line's day stays on this device. No notification (CLAUDE.md §11): a quiet
// line at the top of the mushaf on the day a review is due, and «خطتي».

export type HideLevel = 'word' | 'line' | 'ayah'
type StoredCard = Omit<Card, 'due' | 'last_review'> & { due: string; last_review?: string }
type Stored = { v: 1; cards: Record<string, StoredCard>; dismissed?: string }
/** On this device: the quiet line's day (and, from before 1.3, every card). */
const KEY = 'imuslim.hifz.v1'
const scheduler = fsrs({ enable_fuzz: false })

const parse = (raw: string | null): Stored | null => {
  try {
    const j = JSON.parse(raw ?? 'null') as Stored | null
    if (j && j.v === 1 && j.cards && typeof j.cards === 'object') return j
  } catch {
    // unreadable
  }
  return null
}
/** The cards of every juz key; while none is written yet, the cards kept before 1.3 in one key (moved on the next
 *  write). */
function read(): Stored {
  const own = parse(deviceStorage.getItem(KEY)) ?? { v: 1, cards: {} }
  const cards: Record<string, StoredCard> = {}
  let any = false
  for (const k of JUZ_KEYS) {
    const j = parse(deviceStorage.getItem(k))
    if (j) {
      any = true
      Object.assign(cards, j.cards)
    }
  }
  return { v: 1, cards: any ? cards : own.cards, ...(own.dismissed ? { dismissed: own.dismissed } : {}) }
}
let data = read()
const listeners = new Set<() => void>()
function write(d: Stored) {
  const before = data
  data = d
  try {
    const byJuz = new Map<number, Record<string, StoredCard>>()
    for (const [p, c] of Object.entries(d.cards)) {
      const j = pageJuz(Number(p))
      if (!byJuz.has(j)) byJuz.set(j, {})
      byJuz.get(j)![p] = c
    }
    const moving = Object.keys(parse(deviceStorage.getItem(KEY))?.cards ?? {}).length > 0
    JUZ_KEYS.forEach((k, i) => {
      const cards = byJuz.get(i + 1)
      const was = Object.entries(before.cards).filter(([p]) => pageJuz(Number(p)) === i + 1)
      const same = !moving && JSON.stringify(Object.fromEntries(was)) === JSON.stringify(cards ?? {})
      if (same) return
      // a juz whose last card goes keeps an empty key: iCloud merges it card by card (a card added meanwhile on another
      // phone stays); a removed key would erase the juz there whole (storage/cloud.ts)
      if (cards || was.length) deviceStorage.setItem(k, JSON.stringify({ v: 1, cards: cards ?? {} }))
      else deviceStorage.removeItem(k)
    })
    deviceStorage.setItem(KEY, JSON.stringify({ v: 1, cards: {}, ...(d.dismissed ? { dismissed: d.dismissed } : {}) }))
  } catch {
    // storage unavailable: the plan lasts this visit
  }
  for (const f of listeners) f()
}
/** Read again from storage (after iCloud's merge, or in tests). */
export function reloadHifz() {
  data = read()
  for (const f of listeners) f()
}

const toCard = (c: Stored['cards'][string]): Card => ({ ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined }) as Card
const fromCard = (c: Card): Stored['cards'][string] => ({ ...c, due: c.due.toISOString(), last_review: c.last_review ? new Date(c.last_review).toISOString() : undefined })

/** The page's card, or a new one (never reviewed). */
export const cardOf = (page: number): Card => (data.cards[String(page)] ? toCard(data.cards[String(page)]) : createEmptyCard(new Date(0)))
export const isInPlan = (page: number) => !!data.cards[String(page)]

/** The four answers, FSRS's four grades, in the order shown. */
export const GRADES: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]
/** When each answer would bring the page back. */
export function preview(page: number, now = new Date()): Record<number, Date> {
  const card = data.cards[String(page)] ? cardOf(page) : createEmptyCard(now)
  const r = scheduler.repeat(card, now)
  return Object.fromEntries(GRADES.map((g) => [g, r[g].card.due]))
}
/** The person's answer for a page: its next review. */
export function rate(page: number, grade: Grade, now = new Date()): Date {
  const card = data.cards[String(page)] ? cardOf(page) : createEmptyCard(now)
  const next = scheduler.next(card, now, grade).card
  write({ ...data, cards: { ...data.cards, [String(page)]: fromCard(next) } })
  return next.due
}
/** One answer for the pages recited together: both pages of a spread (add-on 0072-add174 #11), each on its own card. */
export function ratePages(pages: number[], grade: Grade, now = new Date()): Date[] {
  return [...new Set(pages)].map((p) => rate(p, grade, now))
}
/** Pages memorised in «خطتي» (add-on 0072-add163 §٢): each page not yet in the plan enters it as recited well today,
 *  so its first review comes by FSRS; a page already there keeps its own schedule. */
export function addPages(pages: number[], now = new Date()) {
  const cards = { ...data.cards }
  let changed = false
  for (const page of pages) {
    if (cards[String(page)]) continue
    cards[String(page)] = fromCard(scheduler.next(createEmptyCard(now), now, Rating.Good).card)
    changed = true
  }
  if (changed) write({ ...data, cards })
}
/** «أوقف الخطة أيامًا»: the reviews move with the plan by the days it was paused. */
export function shiftDue(days: number) {
  if (!days) return
  const cards = Object.fromEntries(Object.entries(data.cards).map(([p, c]) => [p, { ...c, due: new Date(new Date(c.due).getTime() + days * 86_400_000).toISOString() }]))
  write({ ...data, cards })
}
/** A page brought back to review today (the self-test's «تحتاج مراجعة»): FSRS's «again» for it. */
export const reviewAgain = (page: number, now = new Date()) => rate(page, Rating.Again, now)

export function removeFromPlan(page: number) {
  const cards = { ...data.cards }
  delete cards[String(page)]
  write({ ...data, cards })
}

export type PlanItem = { page: number; due: Date; reps: number }
/** The plan: due now first (oldest first), then the coming ones by date. */
export function plan(now = new Date()): { due: PlanItem[]; later: PlanItem[] } {
  const all = Object.entries(data.cards).map(([p, c]) => ({ page: Number(p), due: new Date(c.due), reps: c.reps }))
  all.sort((a, b) => a.due.getTime() - b.due.getTime())
  return { due: all.filter((x) => x.due <= now), later: all.filter((x) => x.due > now) }
}
/** The quiet line at the top of the mushaf: shown on the day a review is due, until hidden for that day. */
export function dueLine(now = new Date()): PlanItem | null {
  const today = now.toISOString().slice(0, 10)
  if (data.dismissed === today) return null
  return plan(now).due[0] ?? null
}
export const dismissDueLine = (now = new Date()) => write({ ...data, dismissed: now.toISOString().slice(0, 10) })

export function useHifz(): Stored {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    () => data,
    () => data,
  )
}
