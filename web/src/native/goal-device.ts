// The goals' reminders on the phone (add-on 0072-add280), the page's side; loaded inside the iOS/Android app only
// (device.ts, NativeDevice.tsx), never by the web bundle's first screen.
//   - the plan: the goals' alerts of the next STORE_DAYS days in the phone's own time zone (goal-reminders.ts);
//   - the iPhone: an «منبّه» is an AlarmKit alarm on iOS 26 and later once the person has allowed alarms (the Fajr
//     alarm's and the adhan's are set first: MuslimBackground.refresh), else a Time Sensitive notification; the
//     notifications share the 64 with the prayers (goal-budget.ts), and the days after the plan are kept by the Swift
//     (GoalReminders.swift) for the background refresh to add into the room left, never in a prayer's place;
//   - Android: an exact alarm per reminder through the app's own receiver (web/android/…/goals/), which shows the
//     notification with «تم» and «ذكّرني بعد ١٠ دقائق»; Android has no 64 to share, so the prayers' plan is untouched;
//   - «تم» pressed under an alert (or on the Apple Watch, or on an alarm) is kept by the native side until the page
//     opens, then marks the goal done for that day (goals.ts mergeGoalMarks), at launch and at every return.
// Nothing leaves the phone.
import { registerPlugin } from '@capacitor/core'
import { loadGoals, mergeGoalMarks, saveGoals } from '../daily/goals'
import { GOALS_EVENT, planGoalAlerts, reminderOf, type GoalAlert, type GoalMark } from '../daily/goal-reminders'
import { goalActionWords } from './goal-actions-strings'
import { loadAdhkarReminders } from './alert-prefs'
import { TODAY } from '../v2/daily/strings-today'
import { ALARM_TEXT } from './alarm-strings'
import { ADHAN_TEXT } from './adhan-strings'
import { platform } from './platform'
import type { GoalSide } from './notify'
import type { Lang } from '../../../shared/api'

/** The days the plan reaches: the iPhone adds them into the free room in its background refresh (GOAL_DAYS of them are
 *  in the pending set at once, goal-budget.ts); Android sets them all. */
export const STORE_DAYS = 14

type Item = Pick<GoalAlert, 'id' | 'at' | 'title' | 'body' | 'goal' | 'day' | 'style' | 'sound'>
type Plugin = {
  /** The buttons' words (and Android's channels' names), registered again at every launch from what is kept. */
  configure(o: { done: string; snooze: string; channel: string; channelAlarm: string; stop: string; sounds: { calm: string; system: string; vibrate: string } }): Promise<void>
  /** iPhone: the goals' notifications of the days ahead, kept for the background refresh. Android: every reminder set
   *  as an exact alarm (the ones before replaced). */
  store(o: { items: Item[] }): Promise<{ scheduled?: number }>
  /** iOS 26: the alarms of the goals that chose «منبّه»; answers which ids AlarmKit holds. Never asks. */
  setAlarms(o: { items: Item[] }): Promise<{ ids: number[]; limit?: boolean }>
  /** iOS 26: whether alarms can be set, and the person's answer so far. */
  alarmStatus(): Promise<{ supported: boolean; auth: 'notDetermined' | 'denied' | 'authorized' }>
  /** iOS 26, from the person's tap on «منبّه» only: the system's question, once. */
  alarmAsk(): Promise<{ auth: 'notDetermined' | 'denied' | 'authorized' }>
  /** Android: whether exact alarms are allowed («المنبّهات والتذكيرات»). */
  exactStatus(): Promise<{ exact: boolean }>
  /** «تم» pressed since the last call; the box is emptied. */
  takeInbox(): Promise<{ marks: GoalMark[] }>
  /** The goal ticked in the page: its waiting «ذكّرني» of that day goes. */
  cancelSnooze(o: GoalMark): Promise<void>
}
export const GoalReminders = registerPlugin<Plugin>('GoalReminders')

const item = (a: GoalAlert): Item => ({ id: a.id, at: a.at, title: a.title, body: a.body, goal: a.goal, day: a.day, style: a.style, sound: a.sound })
export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

/** The goals' alerts of the next STORE_DAYS days on this phone now. */
export function goalAlertsNow(lang: string, now = new Date()): GoalAlert[] {
  const goals = loadGoals()
  if (!goals.some((g) => reminderOf(g)?.on)) return []
  const ad = loadAdhkarReminders()
  const label = (TODAY[lang as Lang] ?? TODAY.ar).goalsTitle
  return planGoalAlerts({ goals, now, timeZone: deviceZone(), days: STORE_DAYS, label, linked: { morning: ad.morning, evening: ad.evening } })
}

let configured = ''
async function configure(lang: string) {
  if (configured === lang) return
  const w = goalActionWords(lang)
  const m = (ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar).modes
  await GoalReminders.configure({ ...w, stop: (ALARM_TEXT[lang] ?? ALARM_TEXT.ar).stop, sounds: { calm: m.calm, system: m.system, vibrate: m.vibrate } })
  configured = lang
}

/** The goals' part of a plan (device.ts rescheduleAlerts). iPhone: the alarms set first, then the notifications'
 *  side for the one budget, and the days ahead kept for the background refresh. Android: everything set now through
 *  the receiver; nothing for the budget. Any failure leaves the goals out of this plan, never the prayers. */
export async function goalSide(lang: string, now = new Date()): Promise<GoalSide | undefined> {
  const os = platform()
  if (os === 'web') return undefined
  const all = goalAlertsNow(lang, now)
  try {
    await configure(lang)
    if (os === 'android') {
      await GoalReminders.store({ items: all.map(item) })
      return undefined
    }
    let alarms = new Set<number>()
    const wantAlarm = all.filter((a) => a.style === 'alarm')
    const st = wantAlarm.length ? await GoalReminders.alarmStatus().catch(() => null) : null
    if (st?.supported && st.auth === 'authorized') alarms = new Set((await GoalReminders.setAlarms({ items: wantAlarm.map(item) })).ids)
    else await GoalReminders.setAlarms({ items: [] }).catch(() => undefined)
    const notes = all.filter((a) => !alarms.has(a.id))
    await GoalReminders.store({ items: notes.map(item) })
    return { alerts: notes }
  } catch {
    return { alerts: os === 'ios' ? all : [] }
  }
}

/** «منبّه» chosen by the person's tap (iOS 26): the system's question once, when not answered yet. Says whether alarms
 *  ring now: false before iOS 26 (a Time Sensitive notification then) or when not allowed. */
export async function askAlarm(): Promise<{ supported: boolean; allowed: boolean }> {
  if (platform() !== 'ios') return { supported: false, allowed: false }
  const st = await GoalReminders.alarmStatus().catch(() => null)
  if (!st?.supported) return { supported: false, allowed: false }
  if (st.auth === 'authorized') return { supported: true, allowed: true }
  if (st.auth === 'denied') return { supported: true, allowed: false }
  const r = await GoalReminders.alarmAsk().catch(() => ({ auth: 'denied' as const }))
  return { supported: true, allowed: r.auth === 'authorized' }
}

/** Takes «تم» pressed meanwhile into the goals; true when the goals changed (the page reads them again). */
export async function mergeGoalInbox(): Promise<boolean> {
  if (platform() === 'web') return false
  const { marks } = await GoalReminders.takeInbox()
  if (!Array.isArray(marks) || !marks.length) return false
  const before = loadGoals()
  const after = mergeGoalMarks(before, marks)
  if (after === before) return false
  saveGoals(after)
  window.dispatchEvent(new Event(GOALS_EVENT))
  return true
}

/** The goal ticked in the page: the reminder of that day waiting after «ذكّرني» goes too. */
export function cancelGoalSnooze(goal: string, day: string): Promise<void> {
  if (platform() === 'web') return Promise.resolve()
  return GoalReminders.cancelSnooze({ goal, day }).catch(() => undefined)
}
