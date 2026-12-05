// Goals and the daily portion (reply 0031-add10, §7): on the device only. The count is of the days done, never of
// consecutive days, and it never goes back to zero (Talal: no pressing day counter).
import { deviceStorage } from '../storage/device'
import type { AdhkarPart, GoalMark, GoalReminder } from './goal-reminders'
/** `target`: over how many days the user set it (the board's «من ٤٠»); a measure, never a deadline or a streak.
 *  `reminder`: its optional reminder (add-on 0072-add280, goal-reminders.ts); `adhkar`: the morning or evening adhkar
 *  as a goal (add280 §2). A 1.3.3 goal has neither and is read as it was. `note`: the goal's details as the person writes
 *  them, shown under its name and in its alerts' body (add-on 0072-add286 §5); a build before it keeps it untouched. */
export type Goal = { id: string; title: string; createdAt: string; doneDays: string[]; target?: number; reminder?: GoalReminder; adhkar?: AdhkarPart; note?: string }
/** The longest note kept (the alert's body shows it whole on the iPhone, in its big text on Android). */
export const NOTE_MAX = 300

const KEY = 'muslim.goals.v1'
/** The page announces with this event that the goals changed under it (the alerts' «تم» merged, add-on 0072-add280). */
export const GOALS_EVENT = 'muslim:goals'
type Store = Pick<Storage, 'getItem' | 'setItem'>

export function loadGoals(storage: Store | undefined = deviceStorage): Goal[] {
  try {
    const g = JSON.parse(storage?.getItem(KEY) ?? '[]') as Goal[]
    return Array.isArray(g) ? g.filter((x) => x && typeof x.id === 'string' && Array.isArray(x.doneDays)) : []
  } catch {
    return []
  }
}

export function saveGoals(goals: Goal[], storage: Store | undefined = deviceStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(goals))
  } catch {}
}

/** Mark a day (YYYY-MM-DD, the user's local date) done or not; the list stays sorted and without repeats. */
export function setDone(goal: Goal, day: string, done: boolean): Goal {
  const days = new Set(goal.doneDays)
  if (done) days.add(day)
  else days.delete(day)
  return { ...goal, doneDays: [...days].sort() }
}

/** How many days have been done: no streaks, no reset. */
export const daysDone = (goal: Goal) => new Set(goal.doneDays).size

/** The «تم» pressed under the goals' alerts (add-on 0072-add280 §3) in the goals: each marks its goal done on the day
 *  the alert was for; a goal no longer there, or a malformed day, is left. Returns the same array when nothing changed. */
export function mergeGoalMarks(goals: Goal[], marks: readonly GoalMark[]): Goal[] {
  let changed = false
  const out = goals.map((g) => {
    let x = g
    for (const m of marks) if (m && m.goal === g.id && /^\d{4}-\d{2}-\d{2}$/.test(m.day) && !x.doneDays.includes(m.day)) x = setDone(x, m.day, true)
    if (x !== g) changed = true
    return x
  })
  return changed ? out : goals
}
