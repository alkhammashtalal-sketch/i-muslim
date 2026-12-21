// The goals' reminders on the phone (add-on 0072-add280), the page's side; loaded inside the iOS/Android app only
// (device.ts, NativeDevice.tsx), never by the web bundle's first screen.
//   - the plan: the goals' alerts of the next STORE_DAYS days in the phone's own time zone, at each of a goal's times
//     (goal-reminders.ts), with the settings' adhkar reminders' own times for «الاثنان» (linkedTimes);
//   - the iPhone: an «منبّه» is an AlarmKit alarm on iOS 26 and later once the person has allowed alarms, set in the
//     same renewal as the prayers' alarms and after them (notify.ts reschedule calls `alarms` after the prayers' plan;
//     AdhanAlarmScheduler.renew sets the adhan's alarms, then the goals'), else a Time Sensitive notification; the
//     notifications share the 64 with the prayers (goal-budget.ts), and the days after the plan are kept by the Swift
//     (GoalReminders.swift) for the background refresh to add into the room left, never in a prayer's place;
//   - Android: an exact alarm per reminder through the app's own receiver (web/android/…/goals/), which shows the
//     notification with «تم» and «ذكّرني بعد ١٠ دقائق»; Android has no 64 to share, so the prayers' plan is untouched;
//   - «تم» pressed under an alert (or on the Apple Watch, or on an alarm) is kept by the native side until the page
//     opens, then marks the goal done for that day (goals.ts mergeGoalMarks), at launch and at every return.
// Nothing leaves the phone.
import { registerPlugin } from '@capacitor/core'
import { loadGoals, mergeGoalMarks, saveGoals } from '../daily/goals'
import { adhkarOf, GOALS_EVENT, planGoalAlerts, reminderOf, type GoalAlert, type GoalMark } from '../daily/goal-reminders'
import type { Goal } from '../daily/goals'
import { goalActionWords } from './goal-actions-strings'
import { loadAdhkarReminders } from './alert-prefs'
import { planAlerts, type AdhkarReminders } from './bells'
import { savedPlace } from '../daily/location'
import { lastServerHijri, loadPrayerPrefs } from '../v2/daily/store'
import type { AsrSchool, Method } from '../daily/prayer'
import { TODAY } from '../v2/daily/strings-today'
import { ALARM_TEXT } from './alarm-strings'
import { ADHAN_TEXT } from './adhan-strings'
import { platform } from './platform'
import type { GoalSide } from './notify'
import { clearOfSuhoorAlarms, suhoorAlarmTimes } from './android/goal-suhoor'
import type { Lang } from '../../../shared/api'

/** The days the plan reaches: the iPhone adds them into the free room in its background refresh (GOAL_DAYS of them are
 *  in the pending set at once, goal-budget.ts); Android sets them all. */
export const STORE_DAYS = 14
/** Android: the goals' alarms set at once, the nearest first. Android keeps at most 500 alarms an app (AOSP
 *  AlarmManagerService max_alarms_per_uid, «Maximum limit of concurrent alarms 500 reached»), shared with the prayers'
 *  notifications and the adhan service, so the goals keep well under it; the next open sets the days after. */
export const ANDROID_GOAL_ALARMS = 150

type Item = Pick<GoalAlert, 'id' | 'at' | 'title' | 'body' | 'goal' | 'day' | 'style' | 'sound'>
type Plugin = {
  /** The buttons' words (and Android's channels' names), registered again at every launch from what is kept. */
  configure(o: { done: string; snooze: string; snoozeAlarm: string; channel: string; channelAlarm: string; stop: string; sounds: { calm: string; system: string; vibrate: string; silent: string } }): Promise<void>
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
/** AlarmKit's alert has a title and no body: the goal's note goes after its name there (add-on 0072-add286 §5), so the
 *  alarm says what the reminder is for as the notification's body does. */
export const ALARM_TITLE_MAX = 160
export const alarmItem = (a: GoalAlert): Item => ({ ...item(a), title: a.note ? `${a.title} — ${a.note}`.slice(0, ALARM_TITLE_MAX) : a.title })
export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

/** When the settings' adhkar reminders ring on the days ahead, from the settings' own plan (bells.ts planAlerts with
 *  the saved place, method and minutes), only when an adhkar goal keeps «الاثنان»; none without a place. */
export function linkedTimes(goals: readonly Goal[], ad: AdhkarReminders, now: Date): { morning: number[]; evening: number[] } {
  const out = { morning: [] as number[], evening: [] as number[] }
  const both = goals.some((g) => adhkarOf(g) && reminderOf(g)?.on && reminderOf(g)?.link === 'both')
  const place = both && (ad.morning || ad.evening) ? savedPlace() : null
  if (!place) return out
  const p = loadPrayerPrefs(place)
  const texts = { title: '', morning: '', evening: '', morningUrl: '', eveningUrl: '' }
  for (const a of planAlerts({ place, bells: [], ward: false, adhkar: ad, adhkarTexts: texts, method: p.method as Method, asr: p.asr as AsrSchool, adjust: p.adjust, lang: 'ar', now, days: STORE_DAYS + 1 })) {
    if (a.kind === 'adhkarMorning') out.morning.push(a.at)
    else if (a.kind === 'adhkarEvening') out.evening.push(a.at)
  }
  return out
}

/** The goals' alerts of the next STORE_DAYS days on this phone now. */
export function goalAlertsNow(lang: string, now = new Date()): GoalAlert[] {
  const goals = loadGoals()
  if (!goals.some((g) => reminderOf(g)?.on)) return []
  const ad = loadAdhkarReminders()
  const label = (TODAY[lang as Lang] ?? TODAY.ar).goalsTitle
  return planGoalAlerts({ goals, now, timeZone: deviceZone(), days: STORE_DAYS, label, occasions: lastServerHijri().occasions, linked: { morning: ad.morning, evening: ad.evening }, linkedAt: linkedTimes(goals, ad, now) })
}

let configured = ''
async function configure(lang: string) {
  if (configured === lang) return
  const w = goalActionWords(lang)
  const m = (ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar).modes
  await GoalReminders.configure({ ...w, stop: (ALARM_TEXT[lang] ?? ALARM_TEXT.ar).stop, sounds: { calm: m.calm, system: m.system, vibrate: m.vibrate, silent: m.silent } })
  configured = lang
}

/** iOS 26, once the prayers' alarms are set (notify.ts reschedule): the goals' «منبّه» alarms through the same
 *  renewal, answering which ids AlarmKit holds; none when alarms are not allowed (never asks). */
async function setGoalAlarms(wanted: GoalAlert[]): Promise<ReadonlySet<number>> {
  const st = wanted.length ? await GoalReminders.alarmStatus().catch(() => null) : null
  if (!st?.supported || st.auth !== 'authorized') {
    await GoalReminders.setAlarms({ items: [] }).catch(() => undefined)
    return new Set()
  }
  return new Set((await GoalReminders.setAlarms({ items: wanted.map(alarmItem) })).ids)
}

/** The goals' part of a plan (device.ts). iPhone: the days ahead kept for the background refresh, the alerts for the
 *  one budget, and the alarms set by the plan after the prayers'. Android: the nearest ANDROID_GOAL_ALARMS set now
 *  through the receiver; nothing for the budget. Any failure leaves the goals out of this plan, never the prayers. */
export async function goalSide(lang: string, now = new Date()): Promise<GoalSide | undefined> {
  const os = platform()
  if (os === 'web') return undefined
  const all = goalAlertsNow(lang, now)
  try {
    await configure(lang)
    if (os === 'android') {
      // no goal «منبّه» within two minutes of a suhoor alarm, as on the iPhone (android/goal-suhoor.ts; fake-clock F3)
      await GoalReminders.store({ items: clearOfSuhoorAlarms(all.slice(0, ANDROID_GOAL_ALARMS).map(item), suhoorAlarmTimes(now)) })
      return undefined
    }
    await GoalReminders.store({ items: all.map(item) })
    return { alerts: all, alarms: setGoalAlarms }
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
