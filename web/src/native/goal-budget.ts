// One budget for everything the phone keeps pending (add-on 0072-add280 §4). iOS keeps at most 64 pending local
// notifications for an app and silently drops the rest (bells.ts IOS_PENDING_LIMIT), so the goals' reminders take their
// place in the same 64, in this order:
//   1. the prayers, always: the five of the next PRAYER_FLOOR_DAYS days, and the sunrise's bells the settings' plan holds;
//   2. «منبّه الفجر»: AlarmKit's own alarms, outside the 64 (FajrAlarm.swift), set before any goal's alarm
//      (MuslimBackground.refresh renews the Fajr and the adhan alarms first, then the goals' alarms);
//   2b. «منبّه السحور» (Ramadan 1.4.0, suhoor.ts): on iOS 26 an AlarmKit alarm outside the 64, set after the adhan's
//      and before the goals' (AdhanAlarmScheduler.renew); before iOS 26 a notification here, for the same floor days,
//      before the linked adhkar: never in a prayer's place, and never given up for a goal;
//   3. the adhkar reminders linked to the legal time (the settings' own): those of LINKED_FLOOR_DAYS days ahead are in the
//      settings' plan before any other reminder (bells.ts planAlerts), and none that plan holds is given up for a goal;
//   4. what has a day of its own (a Friday, the eve of a fast, an occasion: isDated), for GOAL_DAYS days ahead;
//   5. the goals' reminders and what else the person turned on in the settings (the portion, the iqama …), for the same
//      days, the nearest first whichever it is. The goals came after the others until
//      prayers-first-1225: with every reminder on they had no place at all;
//   6. then whatever of the settings' plan is left, nearest first, until the 64 are full.
// With no goal reminder the plan is exactly the settings' plan (bells.ts planAlerts). The window keeps moving: the app plans
// again at every open and every return, and the iPhone's background refresh adds the goals' days ahead into the room
// left (GoalReminders.swift topUp), never taking a prayer's place. Android has no such limit but follows the same plan.
// Its prayers alone go on past it, as nothing there plans again in the background (android/far-prayers.ts).
// Pure: worker/test/goals-280.test.ts (it fails if more than 64 are planned or a prayer leaves for a goal).
import type { GoalAlert } from '../daily/goal-reminders'
import { IOS_PENDING_LIMIT, isBell, isDated, isLinked, PRAYER_FLOOR_DAYS, type PlannedAlert } from './bells'

/** The goals are planned this many days ahead, today counted. */
export const GOAL_DAYS = 3
/** The prayers of this many days ahead are never given up for a goal, nor for another reminder (bells.ts planAlerts). */
export { isBell, PRAYER_FLOOR_DAYS }
const DAY_MS = 86_400_000
const SUHOOR = 'suhoor'

export type Budgeted = { alerts: (PlannedAlert | GoalAlert)[]; base: PlannedAlert[]; goals: GoalAlert[] }

/** The settings' plan (`base`, bells.ts planAlerts, at most 64: the prayers of these days first, then the linked adhkar;
 *  with the suhoor's notifications when they are planned: suhoor.ts suhoorAlerts) and the goals' alerts, as one plan of at
 *  most `limit`. */
export function budgetPlan(base: readonly PlannedAlert[], goals: readonly GoalAlert[], now: number, limit = IOS_PENDING_LIMIT): Budgeted {
  const cap = Math.max(0, Math.min(limit, IOS_PENDING_LIMIT))
  const goalEnd = now + GOAL_DAYS * DAY_MS
  const nearGoals = goals.filter((g) => g.at > now && g.at <= goalEnd)
  // With neither a goal nor a suhoor, exactly the settings' plan.
  if (!nearGoals.length && !base.some((a) => a.kind === SUHOOR)) {
    const b = base.slice(0, cap)
    return { alerts: b, base: b, goals: [] }
  }
  const floorEnd = now + PRAYER_FLOOR_DAYS * DAY_MS
  const byTime = <T extends { at: number; id: number }>(a: T, b: T) => a.at - b.at || a.id - b.id
  const sorted = [...base].sort(byTime)
  const tiers: (PlannedAlert | GoalAlert)[][] = [
    sorted.filter((a) => isBell(a.kind) && a.at <= floorEnd),
    sorted.filter((a) => a.kind === SUHOOR && a.at <= floorEnd),
    sorted.filter((a) => isLinked(a.kind) && a.at <= floorEnd),
    sorted.filter((a) => isDated(a.kind) && a.at <= goalEnd),
    [...sorted.filter((a) => !isBell(a.kind) && !isLinked(a.kind) && !isDated(a.kind) && a.kind !== SUHOOR && a.at <= goalEnd), ...nearGoals].sort(byTime),
    sorted,
  ]
  const taken = new Set<PlannedAlert | GoalAlert>()
  for (const tier of tiers)
    for (const a of tier) {
      if (taken.size >= cap) break
      taken.add(a)
    }
  const alerts = [...taken].sort(byTime)
  return { alerts, base: alerts.filter((a): a is PlannedAlert => a.kind !== 'goal'), goals: alerts.filter((a): a is GoalAlert => a.kind === 'goal') }
}
