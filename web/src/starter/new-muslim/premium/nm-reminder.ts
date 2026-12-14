// «ذكّرني كل يوم» of «المسلم الجديد»'s plan (relay/w1/topics/newmuslim-premium.md B17 §1.3), behind
// VITE_POLISH_NEWMUSLIM: one reminder a day at the reader's time (half an hour after Asr by default), whose whole text
// is «اليوم {n}: {اسم الخطوة}» (no urging, no count), opening the plan.
//   - None once the plan's last day is done (opened: store.ts `seen` has it), so «اليوم ٣٠» is not said day after day.
//   - None while the plan is paused: no day of a pause has one, and pausing takes away those already pending (the app
//     plans again at once, device.ts applyNmReminder, and at every open). None when the switch or the plan is off.
//   - The plan has no dates (../store.ts: it moves only when the reader moves it), so each day's reminder names the day
//     the reader is at; a new plan is made at every open and every change, so it follows the reader's own steps.
//   - On the phone it shares iOS's 64 pending notifications with everything else (native/bells.ts planAlerts, the goals'
//     budget native/goal-budget.ts), by the one rule of B16, B17 and B18 (the coordinator, 15 Dec; B18's
//     v2/polish/mosques/leave-plan.ts): every adhan alert of the plan (goal-budget.ts isBell) and «منبّه السحور» stay,
//     unchanged, whatever their day; the goals the budget chose stay; the room left goes to the reminders, nearest
//     first, then to the plan's other alerts by time, so what leaves for a reminder is always the farthest of the
//     others. Never over 64; when the adhan alerts, the suhoor and the goals fill it, no reminder (nmBudget). Its ids
//     are a fixed range of their own (NM_ID_BASE…NM_ID_END).
// Pure (no Capacitor): worker/test/newmuslim-premium-140.test.ts.
import type { Ymd } from '../../../daily/prayer'
import { addDays } from '../../../native/add-days'
import { IOS_PENDING_LIMIT } from '../../../native/bells'
import { isBell } from '../../../native/goal-budget'
import { PLAN_DAYS } from '../data'
import type { Plan } from '../store'
import type { NmRemind } from './nm-remind-prefs'

/** Half an hour after Asr. */
export const AFTER_ASR_MS = 30 * 60_000
/** Planned this many days ahead, today counted (the app plans again at every open). */
export const NM_REMIND_DAYS = 3
/** The reminder's own id range: above the goals' (daily/goal-reminders.ts GOAL_ID_END), under the adhan check's
 *  (notify.ts TEST_ID), and under 2^31 (Android's int ids); apart from the bells' day slots and from every other fixed
 *  range (B18's leave 1.1e9–1.2e9, B16's events 1.2e9–1.5e9, the goals 1.5e9–1.7e9). One id a civil day. */
export const NM_ID_BASE = 1_700_000_000
export const NM_ID_END = 1_800_000_000
const DAY_MS = 86_400_000
const dayNumber = (d: Ymd) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / DAY_MS)
export const nmAlertId = (day: Ymd) => NM_ID_BASE + dayNumber(day)
export const isNmAlertId = (id: number) => id >= NM_ID_BASE && id < NM_ID_END

export type NmAlert = { id: number; at: number; kind: 'newmuslim'; title: string; body: string; url: string }

/** The phone's own clock time on a civil date («17:00»), ms. */
export const clockAt = (day: Ymd, clock: string) => {
  const [h, m] = clock.split(':').map(Number)
  return new Date(day.y, day.m - 1, day.d, h, m).getTime()
}

export type NmPlanInput = {
  plan: Pick<Plan, 'on' | 'paused' | 'day'>
  /** The plan's last day already opened (../store.ts `seen` has it): nothing more to remind of. */
  lastSeen?: boolean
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
  // the last day done: no «اليوم ٣٠» again and again
  if (i.plan.day >= PLAN_DAYS && i.lastSeen) return []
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

/** Never given up for the reminder: every adhan alert (goal-budget.ts isBell), «منبّه السحور». */
export const keptForNm = (kind: string) => isBell(kind) || kind === 'suhoor'

/** The reminders in the one budget of 64 with the plan already made (`base`, the settings' and the suhoor's, and the
 *  goals' `goals`, as goal-budget.ts budgetPlan gives them; the goals are never touched): the adhan alerts and the
 *  suhoor kept, then the reminders nearest first, then the plan's other alerts by time, while there is room. */
export function nmBudget<A extends { at: number; kind: string }>(base: readonly A[], goals: readonly unknown[], nm: readonly NmAlert[], limit = IOS_PENDING_LIMIT): { base: A[]; nm: NmAlert[] } {
  const cap = Math.max(0, Math.min(limit, IOS_PENDING_LIMIT) - goals.length)
  const kept = base.filter((a) => keptForNm(a.kind))
  const taken = new Set<A | NmAlert>(kept)
  const room = Math.max(cap, kept.length)
  const others = base.filter((a) => !keptForNm(a.kind)).sort((x, y) => x.at - y.at)
  for (const tier of [[...nm].sort((x, y) => x.at - y.at), others] as (A | NmAlert)[][])
    for (const a of tier) {
      if (taken.size >= room) break
      taken.add(a)
    }
  return { base: base.filter((a) => taken.has(a)), nm: nm.filter((a) => taken.has(a)).sort((x, y) => x.at - y.at) }
}
