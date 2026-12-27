// «ختمة رمضان» (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §4): the model alone, no React (the sheet comes
// after Talal's answers). How many khatmas in what is left of the month (1, 2 or 3, and more only while each keeps three
// days at the least, KHATMA_MIN_DAYS, add-on 0072-add163 §٢.2); one khatma every ⌊days ÷ count⌋ days in «وردي» itself
// (setWard({days})), «نحو {p} صفحة كل يوم», today's portion; «من أول المصحف» or «أكمل من حيث وقفت» (the place kept);
// and its reminder as a goal in «أهدافي» named «ختمة رمضان» (the existing reminder sheet: a time or after a prayer, an
// alarm or a notification), which the 64's order puts after the suhoor (goal-budget.ts). No streak, no blame.
// Pure: worker/test/khatma-148.test.ts.
import { hijriParts } from '../../daily/hijri'
import { occasionOnDay, type OccasionConfig } from '../../occasions/engine'
import type { Goal } from '../../daily/goals'
import { dayStr, freeSlot, newReminder, RAMADAN_GOAL_PREFIX, ymdOf, type GoalReminder } from '../../daily/goal-reminders'
import type { Ymd } from '../../daily/prayer'
import { KHATMA_MIN_DAYS } from '../wird/model'
import { pageOf, portions, type Pos } from '../reading/meta'
import type { Ward } from '../reading/store'

export const KHATMA_COUNTS = [1, 2, 3] as const
const RAMADAN = 9
const DAY_MS = 86_400_000

const next = (d: Ymd, n = 1): Ymd => {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d + n))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
const hijriOf = (d: Ymd, offset: number) => hijriParts(new Date(Date.UTC(d.y, d.m - 1, d.d, 12)), offset, 'UTC')

export type RamadanSpan = { year: number; first: string; last: string; days: number; left: number }

/** This Ramadan (or the next, up to 60 days ahead) after both offsets, from the person's local day `today`: its first
 *  and last day, its length (29 or 30), and the days left counting today (the whole month before it begins). Null when
 *  no Ramadan is within reach.
 *  The month's days are the occasions engine's (occasions/engine.ts occasionOnDay; ramadan-rest-1221): the server's
 *  announcement through the offset, and its kill switch `occasions.ramadan.on: false` (the server file the device kept,
 *  v2/daily/store.ts lastServerHijri) takes the plan away; never a fixed date. `occasions` is required: a caller
 *  that passes none (undefined) gets no plan, so the switch cannot be left out by mistake; `{}` is a server file that
 *  says nothing, the engine's default (on). */
export function ramadanSpan(today: string, offset: number, occasions: OccasionConfig | undefined): RamadanSpan | null {
  if (!occasions) return null
  const isRamadan = (x: Ymd) => occasionOnDay('ramadan', x, offset, occasions)
  let d = ymdOf(today)
  for (let i = 0; i < 60 && hijriOf(d, offset) && !isRamadan(d); i++) d = next(d)
  const h = hijriOf(d, offset)
  if (!h || h.month !== RAMADAN || !isRamadan(d)) return null
  let first = d
  while (isRamadan(next(first, -1))) first = next(first, -1)
  let last = d
  while (isRamadan(next(last))) last = next(last)
  const num = (x: Ymd) => Math.round(Date.UTC(x.y, x.m - 1, x.d) / DAY_MS)
  const from = today > dayStr(first) ? ymdOf(today) : first
  return { year: h.year, first: dayStr(first), last: dayStr(last), days: num(last) - num(first) + 1, left: num(last) - num(from) + 1 }
}

/** The counts offered for `left` days: 1, 2, 3 and on, while each khatma keeps KHATMA_MIN_DAYS; always 1. */
export function khatmaCounts(left: number): number[] {
  return Array.from({ length: Math.max(1, Math.floor(left / KHATMA_MIN_DAYS)) }, (_, i) => i + 1)
}

export type KhatmaPlan = { count: number; every: number; pagesPerDay: number }

/** `count` khatmas in `left` days: one every ⌊left ÷ count⌋ days (never under three), about ⌈604 ÷ every⌉ pages a
 *  day. A count beyond what the days allow is brought down to the most they allow. */
export function khatmaPlan(left: number, count: number): KhatmaPlan {
  const most = Math.max(1, Math.floor(Math.max(KHATMA_MIN_DAYS, left) / KHATMA_MIN_DAYS))
  const n = Math.max(1, Math.min(most, Math.round(count) || 1))
  const every = Math.max(KHATMA_MIN_DAYS, Math.floor(Math.max(KHATMA_MIN_DAYS, left) / n))
  return { count: n, every, pagesPerDay: Math.ceil(604 / every) }
}

const cmp = (a: Pos, b: Pos) => a[0] - b[0] || a[1] - b[1]

/** Where the reader is in a khatma of `days` portions with `done` of them read: the first ayah of the next portion. */
export const placeOf = (w: Pick<Ward, 'days' | 'done'>): Pos => {
  const p = portions(w.days)
  return p[Math.min(p.length - 1, Math.max(0, w.done))].from
}

/** «أكمل من حيث وقفت» with one khatma: what is left of it over the days left, not the whole Mushaf over them. It had cut
 *  the Mushaf by the days left and opened at the portion holding the place: 61 pages a day from page 243 for a reader at
 *  302 with ten days to go, done in six (review, 27 December). Now about 32 a day, from less than a day's portion behind the place, done on the last day. */
export function goOnPlan(ward: Ward, left: number): KhatmaPlan {
  const days = Math.max(1, left)
  const place = placeOf(ward)
  const ideal = (days * 604) / Math.max(1, 605 - pageOf(...place))
  // of the lengths that end on the last day, the one with a portion beginning nearest behind the place
  // never longer than sixty days, the longest of «وردي»'s own lengths: a few pages left are read in a day or two, and
  // «ابدأ من جديد» after them does not begin a khatma of 262 days
  let every = Math.max(KHATMA_MIN_DAYS, Math.min(60, Math.floor(ideal)))
  let back = Infinity
  for (let n = every; n <= Math.min(60, Math.ceil(ideal * (1 + 1 / days)) + 1); n++) {
    const ps = portions(n)
    let i = 0
    while (i + 1 < ps.length && cmp(ps[i + 1].from, place) <= 0) i++
    const behind = pageOf(...place) - pageOf(...ps[i].from)
    if (ps.length - i <= Math.max(days, KHATMA_MIN_DAYS) && behind < back) [every, back] = [n, behind]
  }
  return { count: 1, every, pagesPerDay: Math.ceil(604 / every) }
}

/** The new «وردي» for the plan: «من أول المصحف» starts at its first portion; «أكمل من حيث وقفت» keeps the place, the
 *  first new portion the one holding the next ayah to read. A khatma already finished starts fresh either way. */
export function startKhatma(ward: Ward, plan: KhatmaPlan, fresh: boolean): Pick<Ward, 'days' | 'done'> {
  const ps = portions(plan.every)
  if (fresh || ward.done <= 0 || ward.done >= portions(ward.days).length) return { days: plan.every, done: 0 }
  const at = placeOf(ward)
  let i = 0
  while (i + 1 < ps.length && cmp(ps[i + 1].from, at) <= 0) i++
  return { days: plan.every, done: i }
}

/** Today's portion (from..to), the one after the last read; null once the khatma is read to its end. */
export function todayPortion(w: Pick<Ward, 'days' | 'done'>): { from: Pos; to: Pos; page: number } | null {
  const p = portions(w.days)
  if (w.done >= p.length) return null
  const from = p[Math.max(0, w.done)].from
  return { ...p[Math.max(0, w.done)], page: pageOf(...from) }
}

/** The goal's id, one per Ramadan, so a second «ابدأ الخطة» updates it and never adds another. */
export const khatmaGoalId = (year: number) => `${RAMADAN_GOAL_PREFIX}${year}`

/** The «ختمة رمضان» goal (title in the person's language), its reminder kept from today to the month's last day, and
 *  ringing only while «ramadan» is on (its id's prefix: goal-reminders.ts occasionGoalOff, and the native sides); an
 *  existing one keeps its marks, its reminder's time and style; `time` for a new reminder (after Isha by default, the
 *  sheet's choice); `begun`: the plan is not begun again, so the goal keeps the day it began. Returns the goals with it
 *  in its place. */
export function withKhatmaGoal(goals: readonly Goal[], span: RamadanSpan, title: string, today: string, time?: string, now = new Date(), begun?: string): Goal[] {
  const id = khatmaGoalId(span.year)
  const had = goals.find((g) => g.id === id)
  const range = { kind: 'range' as const, from: begun ?? (today > span.first ? today : span.first), to: span.last }
  const base: GoalReminder = had?.reminder ?? newReminder(today, freeSlot(goals), time)
  const reminder: GoalReminder = { ...base, on: true, start: range.from, span: range, repeat: 'daily' }
  const goal: Goal = had ? { ...had, title, reminder, target: span.days } : { id, title, createdAt: now.toISOString(), doneDays: [], target: span.days, reminder }
  return had ? goals.map((g) => (g.id === id ? goal : g)) : [...goals, goal]
}
