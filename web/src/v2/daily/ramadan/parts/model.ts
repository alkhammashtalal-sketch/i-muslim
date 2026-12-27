// The Ramadan page's new sections (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §2–§4, the boards approved
// 24 December 11:36, final-review-1224/ramadan-ink): what each shows, with no React and no words. Both styles of the
// interface (data-style="ornate" and "ink") draw these same states; nothing is computed in a drawing.
//   - «عند الإفطار»: open from Asr to Isha on a day of Ramadan, folded at any other time;
//   - the arc from Fajr to Maghrib: how much of the fast has passed, from the day's real times;
//   - «منبّه السحور»: off, or its next ring and that day's Fajr adhan;
//   - «ختمة رمضان»: no plan, a plan with today's pages, or a khatma read to its end; and the reminder's hour.
// Pure: worker/test/ramadan-screens-1224.test.ts.
import type { Goal } from '../../../../daily/goals'
import { reminderOf, ymdOf } from '../../../../daily/goal-reminders'
import { dayTimes, ymdIn, type LatLng, type PrayerOptions, type Ymd } from '../../../../daily/prayer'
import { occasionOnDay, type OccasionConfig } from '../../../../occasions/engine'
import type { SuhoorSlot } from '../../../../native/suhoor'
import { KHATMA_COUNTS, goOnPlan, khatmaCounts, khatmaGoalId, khatmaPlan, startKhatma, todayPortion, withKhatmaGoal, type KhatmaPlan, type RamadanSpan } from '../../../ramadan/khatma'
import { pageOf, portions } from '../../../reading/meta'
import type { Ward } from '../../../reading/store'
import { KHATMA_MIN_DAYS } from '../../../wird/model'
import { daysBetween } from '../ramadan-model'

export type Place = LatLng & { timeZone: string }
type Times = { fajr: Date; asr: Date; maghrib: Date; isha: Date }

/** Today's times at the place when today (its civil day) is a day of Ramadan by the date and the server's switch; else
 *  null. By the civil day, not by the day that begins at Maghrib: the last day's iftar is still Ramadan's. */
export function fastToday(place: Place | null, now: Date, offset: number, opts: PrayerOptions, occasions?: OccasionConfig): Times | null {
  if (!place) return null
  const today = ymdIn(now, place.timeZone)
  if (!occasionOnDay('ramadan', today, offset, occasions)) return null
  return dayTimes(place, today, { ...opts, ramadan: true })
}

/** «عند الإفطار» is open from Asr to Isha on a day of Ramadan (spec §4), folded otherwise. */
export const iftarOpen = (t: Times | null, now: Date) => !!t && now >= t.asr && now < t.isha

/** How much of today's fast has passed, 0 at the Fajr adhan and 1 at the Maghrib adhan; null outside the fast. */
export function fastPassed(t: Times | null, now: Date): number | null {
  if (!t || now < t.fajr || now >= t.maghrib) return null
  return (now.getTime() - t.fajr.getTime()) / (t.maghrib.getTime() - t.fajr.getTime())
}

export type SuhoorNext = { at: Date; fajr: Date; day: Ymd; inDays: number }
/** The next suhoor alarm of the days ahead, with how many days away its day is (0 today, 1 tomorrow). */
export function suhoorNext(slots: readonly SuhoorSlot[], now: Date, timeZone: string): SuhoorNext | null {
  const s = slots.find((x) => x.at > now.getTime())
  if (!s) return null
  // the day it rings in, which is the fasting day but for a Fajr within the minutes after midnight
  const day = ymdIn(new Date(s.at), timeZone)
  return { at: new Date(s.at), fajr: new Date(s.fajr), day, inDays: daysBetween(ymdIn(now, timeZone), day) }
}

/** The counts the sheet offers (one, two, three), while each khatma keeps its three days. */
export const countsOffered = (left: number): number[] => {
  const can = khatmaCounts(left)
  return KHATMA_COUNTS.filter((n) => can.includes(n))
}

export type KhatmaCard =
  | { kind: 'none' }
  | {
      kind: 'running' | 'finished'
      /** The khatmas in the plan's days (one every `every` days), its pages a day, and today's pages. */
      count: number
      every: number
      pages: number
      portion: { from: readonly [number, number]; first: number; last: number } | null
      done: number
      total: number
      /** The reminder's hours on the phone («HH:MM»), or null when it does not ring. */
      remind: string[] | null
    }

/** The day the plan began: its goal's own range, or the month's first day. */
const begunOn = (goal: Goal, span: RamadanSpan) => {
  const r = reminderOf(goal)
  return r?.span.kind === 'range' ? r.span.from : span.first
}

/** «ختمة رمضان» as the page shows it: the plan is the goal of this Ramadan (khatma.ts khatmaGoalId) and «وردي» itself
 *  is its reading, so a length changed in «وردي» shows here too. */
export function khatmaCard(span: RamadanSpan | null, goals: readonly Goal[], ward: Ward): KhatmaCard {
  const goal = span && goals.find((g) => g.id === khatmaGoalId(span.year))
  if (!span || !goal) return { kind: 'none' }
  const r = reminderOf(goal)
  const from = begunOn(goal, span)
  // the days the plan had when it was begun: ⌊days ÷ length⌋ gives back the count chosen (one to three)
  const days = daysBetween(ymdOf(from), ymdOf(span.last)) + 1
  const p = todayPortion(ward)
  return {
    kind: p ? 'running' : 'finished',
    count: Math.max(1, Math.floor(days / ward.days)),
    // a khatma gone on with from its place (goOnPlan) is cut for the whole Mushaf and ends in the month's days left
    every: Math.min(ward.days, days),
    pages: Math.ceil(604 / ward.days),
    portion: p && { from: p.from, first: p.page, last: pageOf(...p.to) },
    done: Math.min(ward.done, portions(ward.days).length),
    total: portions(ward.days).length,
    remind: r?.on && r.times.length ? r.times : null,
  }
}

/** A plan is offered while the days left hold a khatma of its shortest length: on the last two it would run past the
 *  month. One begun already stays to its end. */
export const khatmaOffered = (span: RamadanSpan, state: KhatmaCard) => state.kind !== 'none' || span.left >= KHATMA_MIN_DAYS

/** The plan the sheet offers for a count now. */
export const planFor = (span: RamadanSpan, count: number): KhatmaPlan => khatmaPlan(span.left, count)

/** What the sheet has chosen: how many khatmas, and «من أول المصحف». */
export type KhatmaChoice = { count: number; fresh: boolean }
/** The count the sheet opens on: one, or the plan's own (none of the three where «وردي»'s length makes it more). */
export const countOf = (state: KhatmaCard) => (state.kind === 'none' ? 1 : state.count)
/** The counts in the sheet: those the days left allow, and the running plan's own, which stands though it could not be
 *  begun now. */
export const sheetCounts = (state: KhatmaCard, left: number): number[] => {
  const can = countsOffered(left)
  return KHATMA_COUNTS.filter((n) => can.includes(n) || (state.kind !== 'none' && state.count === n))
}
/** An edit that changes neither the count nor the place: the plan stands as it is. */
export const planStands = (state: KhatmaCard, c: KhatmaChoice) => state.kind !== 'none' && !c.fresh && c.count === state.count
/** «أكمل من حيث وقفت» with one khatma: the rest of the Mushaf over the days left (khatma.ts goOnPlan). */
const goesOn = (ward: Ward, span: RamadanSpan, c: KhatmaChoice) => !c.fresh && wardRunning(ward) && planFor(span, c.count).count === 1
/** The days of one khatma and its pages a day, as the sheet's choice would have them. */
export function planShown(state: KhatmaCard, span: RamadanSpan, c: KhatmaChoice, ward?: Ward): { every: number; pages: number } {
  if (state.kind !== 'none' && planStands(state, c)) return { every: state.every, pages: state.pages }
  if (ward && goesOn(ward, span, c)) return { every: Math.max(KHATMA_MIN_DAYS, span.left), pages: goOnPlan(ward, span.left).pagesPerDay }
  const p = planFor(span, c.count)
  return { every: p.every, pages: p.pagesPerDay }
}
/** What «ابدأ الخطة» and «احفظ الخطة» write: «وردي» (null: not touched) and the goals. An edit that leaves the plan as it
 *  stands changes its reminder alone: «وردي» keeps its days and its place, and the goal the day it began. Before this,
 *  turning the reminder off on the 21st made 21 pages a day 68 and went 14 pages back (review-ramadan-screens-1224 §2). */
export function khatmaSaved(i: { ward: Ward; goals: readonly Goal[]; span: RamadanSpan; state: KhatmaCard; choice: KhatmaChoice; title: string; today: string; at: string; rings: boolean; now?: Date }): { ward: Pick<Ward, 'days' | 'done'> | null; goals: Goal[] } {
  const stands = planStands(i.state, i.choice)
  const had = i.goals.find((g) => g.id === khatmaGoalId(i.span.year))
  const next = withKhatmaGoal(i.goals, i.span, i.title, i.today, i.at, i.now, stands && had ? begunOn(had, i.span) : undefined)
  return {
    ward: stands ? null : startKhatma(i.ward, goesOn(i.ward, i.span, i.choice) ? goOnPlan(i.ward, i.span.left) : planFor(i.span, i.choice.count), wardRunning(i.ward) ? i.choice.fresh : true),
    goals: i.rings ? next : quietKhatmaGoal(next, i.span.year),
  }
}

/** A khatma is under way in «وردي»: some of it read, not all. */
export const wardRunning = (w: Ward) => w.done > 0 && w.done < portions(w.days).length

const REMIND_AFTER_MIN = 30
const LATEST = 23 * 60 + 30
/** The hour a new reminder takes, on the phone's clock (`phoneZone`: the reminders ring by it, whatever the place's):
 *  half an hour after the latest Isha of the days left (Ramadan's Isha), up to the next five minutes, so it is after
 *  Isha on every one of them; never past 23:30, and 21:30 where there is no place yet. */
export function remindAt(place: Place | null, span: RamadanSpan, today: string, opts: PrayerOptions, phoneZone = Intl.DateTimeFormat().resolvedOptions().timeZone): string {
  let min = 21 * 60 + 30
  if (place) {
    let latest = -1
    const first = ymdOf(today > span.first ? today : span.first)
    for (let i = 0; i < span.left; i++) {
      const at = new Date(Date.UTC(first.y, first.m - 1, first.d + i, 12))
      const day = { y: at.getUTCFullYear(), m: at.getUTCMonth() + 1, d: at.getUTCDate() }
      const isha = dayTimes(place, day, { ...opts, ramadan: true }).isha
      if (!Number.isFinite(isha.getTime())) continue
      const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: phoneZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(isha).split(':').map(Number)
      // an Isha after midnight (the far north) counts as the latest there is
      latest = Math.max(latest, h < 12 ? 24 * 60 : h * 60 + m)
    }
    if (latest >= 0) min = Math.min(LATEST, Math.ceil((latest + REMIND_AFTER_MIN) / 5) * 5)
  }
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

/** The goals after «ابدأ الخطة» with the reminder off: the same goal, silent. */
export const quietKhatmaGoal = (goals: readonly Goal[], year: number): Goal[] =>
  goals.map((g) => (g.id === khatmaGoalId(year) && g.reminder ? { ...g, reminder: { ...g.reminder, on: false } } : g))
