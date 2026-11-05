import { useSyncExternalStore } from 'react'
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs'
import { deviceStorage } from '../../storage/device'

// Memorisation (add-on 0072-add130 §1.1): the person hides the words of a page (word, line or ayah at a time), recites
// from memory, reveals a word with a tap, then says how it went; the next review of that page is scheduled by FSRS
// (ts-fsrs 5.4.2, MIT, Open Spaced Repetition: a ready open-source library, not an algorithm of ours). Default
// parameters, no fuzz, so the same answers give the same dates. Kept on this device only; no notification (CLAUDE.md
// §11): a quiet line at the top of the mushaf on the day a review is due, and «خطتي».

export type HideLevel = 'word' | 'line' | 'ayah'
type Stored = { v: 1; cards: Record<string, Omit<Card, 'due' | 'last_review'> & { due: string; last_review?: string }>; dismissed?: string }
const KEY = 'imuslim.hifz.v1'
const scheduler = fsrs({ enable_fuzz: false })

function read(): Stored {
  try {
    const j = JSON.parse(deviceStorage.getItem(KEY) ?? 'null') as Stored | null
    if (j && j.v === 1 && j.cards && typeof j.cards === 'object') return j
  } catch {
    // unreadable: start again
  }
  return { v: 1, cards: {} }
}
let data = read()
const listeners = new Set<() => void>()
function write(d: Stored) {
  data = d
  try {
    deviceStorage.setItem(KEY, JSON.stringify(d))
  } catch {
    // storage unavailable: the plan lasts this visit
  }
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
/** For tests. */
export const reloadHifz = () => write(read())
