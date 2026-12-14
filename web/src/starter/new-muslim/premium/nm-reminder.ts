// «ذكّرني كل يوم» of «المسلم الجديد»'s plan (relay/w1/topics/newmuslim-premium.md B17 §1.3), behind
// VITE_POLISH_NEWMUSLIM: one reminder a day at the reader's time (half an hour after Asr by default), whose whole text
// is «اليوم {n}: {اسم الخطوة}» (no urging, no count), opening the plan.
//   - None while the plan is paused: no day of a pause has one, and pausing takes away those already pending (the app
//     plans again at once, device.ts applyNmReminder, and at every open). None when the switch or the plan is off.
//   - The plan has no dates (../store.ts: it moves only when the reader moves it), so each day's reminder names the day
//     the reader is at; a new plan is made at every open and every change, so it follows the reader's own steps.
//   - On the phone it shares iOS's 64 pending notifications with everything else (native/bells.ts planAlerts, the goals'
//     budget native/goal-budget.ts), and never takes a prayer's place: it fits in the room left, or in the place of the
//     latest reminder that is not a prayer (nor «منبّه السحور», nor a goal) and comes after it; where there is no such
//     room it waits (nmBudget). Its id is the last of a day's slots (bells.ts DAY_SLOTS), which no kind uses.
// Pure (no Capacitor): worker/test/newmuslim-premium-140.test.ts.
import type { Ymd } from '../../../daily/prayer'
import { addDays } from '../../../native/add-days'
import { DAY_SLOTS, IOS_PENDING_LIMIT } from '../../../native/bells'
import type { Plan } from '../store'
import type { NmRemind } from './nm-remind-prefs'

/** Half an hour after Asr. */
export const AFTER_ASR_MS = 30 * 60_000
/** Planned this many days ahead, today counted (the app plans again at every open). */
export const NM_REMIND_DAYS = 3
/** The day's id slot: the last of DAY_SLOTS, after every kind of bells.ts ALL_KINDS (27 of 32). */
export const NM_SLOT = DAY_SLOTS
const DAY_MS = 86_400_000
const dayNumber = (d: Ymd) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / DAY_MS)
export const nmAlertId = (day: Ymd) => dayNumber(day) * DAY_SLOTS + NM_SLOT

export type NmAlert = { id: number; at: number; kind: 'newmuslim'; title: string; body: string; url: string }

/** The phone's own clock time on a civil date («17:00»), ms. */
export const clockAt = (day: Ymd, clock: string) => {
  const [h, m] = clock.split(':').map(Number)
  return new Date(day.y, day.m - 1, day.d, h, m).getTime()
}

export type NmPlanInput = {
  plan: Pick<Plan, 'on' | 'paused' | 'day'>
  remind: NmRemind
  /** «اليوم {n}: {اسم الخطوة}», made by the caller in the reader's language (nm-premium-model.ts reminderText). */
  text: string
  url: string
  now: Date
  /** Today's civil date (the place's, as the prayers are planned). */
  today: Ymd
  /** Asr's time of a civil date at the saved place, or null with no place. */
  asrAt?: (day: Ymd) => number | null
  days?: number
}

/** The reminders of the next days: none when off, when the plan is off, or on any day the plan is paused. */
export function nmReminderAlerts(i: NmPlanInput): NmAlert[] {
  if (!i.remind.on || !i.plan.on || i.plan.paused || !i.text) return []
  const now = i.now.getTime()
  const out: NmAlert[] = []
  for (let k = 0; k < (i.days ?? NM_REMIND_DAYS); k++) {
    const day = addDays(i.today, k)
    const asr = i.remind.mode === 'asr' ? (i.asrAt?.(day) ?? null) : null
    const at = i.remind.mode === 'asr' ? (asr === null ? NaN : asr + AFTER_ASR_MS) : clockAt(day, i.remind.clock)
    if (!Number.isFinite(at) || at <= now) continue
    out.push({ id: nmAlertId(day), at, kind: 'newmuslim', title: i.text, body: '', url: i.url })
  }
  return out
}

/** Never given up for the reminder: every prayer bell (the adhan), «منبّه السحور»'s notification. The goals are kept
 *  apart by the caller and never touched. */
const KEPT = new Set(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha', 'suhoor'])
export const keptForNm = (kind: string) => KEPT.has(kind)

/** The reminders in the one budget of 64 with the plan already made (`base`, the settings' and the suhoor's, and the
 *  goals' `goals`, as goal-budget.ts budgetPlan gives them): each, nearest first, in the room left, else in the place
 *  of the latest alert of `base` that comes after it and is neither a prayer nor the suhoor. No prayer is ever left
 *  out for it. */
export function nmBudget<A extends { at: number; kind: string }>(base: readonly A[], goals: readonly unknown[], nm: readonly NmAlert[], limit = IOS_PENDING_LIMIT): { base: A[]; nm: NmAlert[] } {
  const cap = Math.max(0, Math.min(limit, IOS_PENDING_LIMIT))
  let room = cap - base.length - goals.length
  const kept = [...base]
  const taken: NmAlert[] = []
  for (const a of [...nm].sort((x, y) => x.at - y.at)) {
    if (room > 0) {
      taken.push(a)
      room--
      continue
    }
    let last = -1
    for (let j = 0; j < kept.length; j++) if (!keptForNm(kept[j].kind) && kept[j].at > a.at && (last < 0 || kept[j].at >= kept[last].at)) last = j
    if (last < 0) break
    kept.splice(last, 1)
    taken.push(a)
  }
  return { base: kept, nm: taken }
}
