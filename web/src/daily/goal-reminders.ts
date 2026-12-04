// Reminders of «أهدافي» (add-on 0072-add280, Talal 3 Dec 23:48): each goal may carry one optional reminder at a time
// the person chooses, on the days they choose, for as long as they choose, as a notification or an alarm, with the
// sound and the words they choose. The morning and evening adhkar may be goals too, reminded either at the time the
// settings already keep («مرتبط بالوقت الشرعي»: the settings' own value is read, never copied) or at a time of the
// person's own; never both for the same dhikr. Everything is on the phone and in the person's own iCloud with the goals
// (storage/cloud.ts 'muslim.goals.v1'); nothing reaches our server. Pure: worker/test/goals-280.test.ts.
//
// A 1.3.3 goal has no `reminder` and no `adhkar`: it is read as it was, and stays a goal without a reminder.
import type { Goal } from './goals'
import type { Ymd } from './prayer'
import { addDays } from '../native/add-days'

export type Repeat = 'daily' | 'alternate' | 'weekdays'
export const REPEATS: readonly Repeat[] = ['daily', 'alternate', 'weekdays']
/** How long the reminder runs: with no end, from one day to another (both included), or a number of days from its start. */
export type Span = { kind: 'none' } | { kind: 'range'; from: string; to: string } | { kind: 'days'; n: number }
/** A notification, or an alarm: AlarmKit on iOS 26 and later, a Time Sensitive notification before it (the sheet says
 *  so), an exact alarm of high importance on Android. */
export type GoalStyle = 'notification' | 'alarm'
/** The calm tone (the app's own), the phone's sound, or no sound (the phone vibrates as its settings say). Never the
 *  adhan: Talal's words, «من أصوات التطبيق غير الأذان». */
export type GoalSound = 'calm' | 'system' | 'vibrate'
export const GOAL_SOUNDS: readonly GoalSound[] = ['calm', 'system', 'vibrate']
export type AdhkarPart = 'morning' | 'evening'
/** For an adhkar goal: reminded by the settings' own reminder after sunrise or after Asr, or at the person's time. */
export type Link = 'shari' | 'own'

export type GoalReminder = {
  on: boolean
  /** HH:MM, the phone's own clock wherever it is. */
  time: string
  repeat: Repeat
  /** For 'weekdays': 0 Sunday … 6 Saturday. */
  weekdays: number[]
  /** YYYY-MM-DD: the day it was set, from which «يوم ويوم» and «عدد أيام» count. */
  start: string
  span: Span
  style: GoalStyle
  sound: GoalSound
  /** The words of the alert; empty: the goal's name. */
  message: string
  /** The goal's place among the reminders (the alerts' ids, GOAL_SLOTS of them): kept stable from plan to plan. */
  slot: number
  /** Adhkar goals only. */
  link?: Link
}

export const GOAL_SLOTS = 64
export const MAX_SPAN_DAYS = 400
const DAY_MS = 86_400_000
const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))
const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)

export const ymdOf = (s: string): Ymd => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })
export const dayStr = (d: Ymd) => `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
/** Days since 1970-01-01 of a civil date (no time zone involved). */
export const dayNum = (d: Ymd) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / DAY_MS)
/** 0 Sunday … 6 Saturday of a civil date. */
export const weekdayOf = (d: Ymd) => new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()

/** A new reminder for a goal: today, at the time given, every day, with no end, a calm notification. */
export function newReminder(today: string, slot: number, time = '09:00', link?: Link): GoalReminder {
  return { on: true, time, repeat: 'daily', weekdays: [], start: today, span: { kind: 'none' }, style: 'notification', sound: 'calm', message: '', slot, ...(link ? { link } : {}) }
}

/** A stored reminder as the app may use it: anything malformed is mended or dropped, never thrown. */
export function readReminder(v: unknown): GoalReminder | undefined {
  if (!v || typeof v !== 'object') return undefined
  const r = v as Partial<GoalReminder>
  if (!isTime(r.time) || !isDay(r.start)) return undefined
  const weekdays = Array.isArray(r.weekdays) ? [...new Set(r.weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : []
  let span: Span = { kind: 'none' }
  const s = r.span as Partial<{ kind: string; from: unknown; to: unknown; n: unknown }> | undefined
  if (s?.kind === 'range' && isDay(s.from) && isDay(s.to) && s.from <= s.to) span = { kind: 'range', from: s.from, to: s.to }
  else if (s?.kind === 'days' && Number.isInteger(s.n) && (s.n as number) >= 1) span = { kind: 'days', n: Math.min(MAX_SPAN_DAYS, s.n as number) }
  return {
    on: r.on === true,
    time: r.time,
    repeat: (REPEATS as readonly unknown[]).includes(r.repeat) ? (r.repeat as Repeat) : 'daily',
    weekdays,
    start: r.start,
    span,
    style: r.style === 'alarm' ? 'alarm' : 'notification',
    sound: (GOAL_SOUNDS as readonly unknown[]).includes(r.sound) ? (r.sound as GoalSound) : 'calm',
    message: typeof r.message === 'string' ? r.message.slice(0, 120) : '',
    slot: Number.isInteger(r.slot) && (r.slot as number) >= 0 && (r.slot as number) < GOAL_SLOTS ? (r.slot as number) : 0,
    ...(r.link === 'shari' || r.link === 'own' ? { link: r.link } : {}),
  }
}

export const adhkarOf = (g: Goal): AdhkarPart | undefined => (g.adhkar === 'morning' || g.adhkar === 'evening' ? g.adhkar : undefined)
/** The reminder of a goal, mended; undefined when it has none (every 1.3.3 goal). */
export const reminderOf = (g: Goal): GoalReminder | undefined => readReminder(g.reminder)

/** A free slot for a new reminder: the smallest no other goal's reminder holds. */
export function freeSlot(goals: readonly Goal[], except?: string): number {
  const used = new Set(goals.filter((g) => g.id !== except).map((g) => reminderOf(g)?.slot).filter((s): s is number => s !== undefined))
  for (let i = 0; i < GOAL_SLOTS; i++) if (!used.has(i)) return i
  return 0
}

/** Each goal's slot for this plan: its own, unless an earlier goal (by id, the same order on every phone) holds it, as
 *  two phones may give the same slot to two goals before iCloud brings them together; then the next free one. */
export function slotsOf(goals: readonly Goal[]): Map<string, number> {
  const out = new Map<string, number>()
  const used = new Set<number>()
  const withR = goals.filter((g) => reminderOf(g)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const later: Goal[] = []
  for (const g of withR) {
    const s = reminderOf(g)!.slot
    if (used.has(s)) later.push(g)
    else {
      used.add(s)
      out.set(g.id, s)
    }
  }
  for (const g of later) {
    let s = 0
    while (used.has(s) && s < GOAL_SLOTS) s++
    if (s >= GOAL_SLOTS) continue
    used.add(s)
    out.set(g.id, s)
  }
  return out
}

/** Whether the reminder rings on a civil day: inside its span, and on its days. */
export function ringsOn(r: GoalReminder, day: Ymd): boolean {
  const n = dayNum(day)
  const start = dayNum(ymdOf(r.start))
  let anchor = start
  if (r.span.kind === 'range') {
    const from = dayNum(ymdOf(r.span.from))
    if (n < from || n > dayNum(ymdOf(r.span.to))) return false
    anchor = from
  } else if (r.span.kind === 'days') {
    if (n < start || n >= start + r.span.n) return false
  } else if (n < start) return false
  if (r.repeat === 'alternate') return (n - anchor) % 2 === 0
  if (r.repeat === 'weekdays') return r.weekdays.includes(weekdayOf(day))
  return true
}

/** The reminder has ended: its span lies wholly before `today` (nothing will ring again). */
export function ended(r: GoalReminder, today: Ymd): boolean {
  const n = dayNum(today)
  if (r.span.kind === 'range') return n > dayNum(ymdOf(r.span.to))
  if (r.span.kind === 'days') return n >= dayNum(ymdOf(r.start)) + r.span.n
  return false
}

/** The instant of HH:MM on a civil day in a time zone (two passes, so a daylight-saving change that day is met; a time
 *  the clock skips that night rings at the hour after it). */
export function atTimeIn(d: Ymd, time: string, timeZone: string): number {
  const [h, mi] = time.split(':').map(Number)
  const wall = Date.UTC(d.y, d.m - 1, d.d, h, mi)
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
  const offset = (t: number) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map((x) => [x.type, x.value]))
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second)) - t
  }
  const first = wall - offset(wall)
  return wall - offset(first)
}

/** The civil date of an instant in a time zone. */
export function ymdAt(at: Date, timeZone: string): Ymd {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at)
  const n = (t: string) => Number(p.find((x) => x.type === t)!.value)
  return { y: n('year'), m: n('month'), d: n('day') }
}

/** The ids of the goals' alerts: a range of their own, far above the prayers' (bells.ts alertId, under a million), one a
 *  day per slot, the same for the same goal and day from one plan to the next. Within Android's 32-bit ids. */
export const GOAL_ID_BASE = 1_500_000_000
export const goalAlertId = (day: Ymd, slot: number) => GOAL_ID_BASE + dayNum(day) * GOAL_SLOTS + slot
export const isGoalAlertId = (id: number) => id >= GOAL_ID_BASE && id < 2_147_483_647

export type GoalAlert = {
  id: number
  at: number
  kind: 'goal'
  goal: string
  /** The civil day the reminder is for: the day «تم» marks, even when a «ذكّرني» moves it past midnight. */
  day: string
  title: string
  body: string
  url: string
  style: GoalStyle
  sound: GoalSound
}

export const GOALS_URL = '/today/goals'

export type GoalPlanInput = {
  goals: readonly Goal[]
  now: Date
  /** The phone's time zone (the person's clock: a goal at 10:00 is at 10:00 where the phone is). */
  timeZone: string
  /** How many days ahead, today counted. */
  days: number
  /** «أهدافي» in the language: the line under the person's words. */
  label: string
  /** The settings' adhkar reminders (alert-prefs.ts loadAdhkarReminders): read here, never copied into the goal. */
  linked?: { morning: boolean; evening: boolean }
}

/** The goals' alerts after `now` for `days` days, in time order: a goal not done that day, its reminder on and ringing
 *  then. An adhkar goal linked to the legal time rings by the settings' own reminder, not here; one at its own time is
 *  left out while the settings' reminder of the same dhikr is on (never two alerts for one thing: the page asks the
 *  person which stays, goalConflicts). */
export function planGoalAlerts(input: GoalPlanInput): GoalAlert[] {
  const now = input.now.getTime()
  const today = ymdAt(input.now, input.timeZone)
  const slots = slotsOf(input.goals)
  const out: GoalAlert[] = []
  for (const g of input.goals) {
    const r = reminderOf(g)
    const slot = slots.get(g.id)
    if (!r?.on || slot === undefined) continue
    const part = adhkarOf(g)
    if (part && (r.link ?? 'own') === 'shari') continue
    if (part && input.linked?.[part]) continue
    const done = new Set(g.doneDays)
    // Today and the days after it, each by its own civil date: a time just past midnight belongs to the new day.
    for (let k = 0; k < input.days; k++) {
      const day = addDays(today, k)
      const ds = dayStr(day)
      if (!ringsOn(r, day) || done.has(ds)) continue
      const at = atTimeIn(day, r.time, input.timeZone)
      if (!(at > now) || at > now + (input.days + 1) * DAY_MS) continue
      out.push({ id: goalAlertId(day, slot), at, kind: 'goal', goal: g.id, day: ds, title: (r.message.trim() || g.title).slice(0, 120), body: input.label, url: GOALS_URL, style: r.style, sound: r.sound })
    }
  }
  return out.sort((a, b) => a.at - b.at || a.id - b.id)
}

/** The adhkar goals whose own-time reminder and the settings' reminder of the same dhikr are both on: the page asks the
 *  person which stays (add280 §2: «لا تنبيهان لنفس الشيء»). */
export function goalConflicts(goals: readonly Goal[], linked: { morning: boolean; evening: boolean }): Goal[] {
  return goals.filter((g) => {
    const part = adhkarOf(g)
    const r = reminderOf(g)
    return !!part && !!r?.on && (r.link ?? 'own') === 'own' && linked[part]
  })
}

/** The person's answer: the settings' reminder stays (the goal's own time goes off, linked again), or the goal's own
 *  time stays (the settings' reminder of that dhikr goes off, through the settings' own save). */
export function keepLinked(g: Goal): Goal {
  const r = reminderOf(g)
  return r ? { ...g, reminder: { ...r, link: 'shari' } } : g
}

/** A goal with its reminder changed; `undefined` takes the reminder away. */
export const withReminder = (g: Goal, r: GoalReminder | undefined): Goal => {
  const { reminder: _drop, ...rest } = g
  return r ? { ...rest, reminder: r } : rest
}

/** «تم» pressed under a goal's alert, kept by the phone until the page opens. */
export type GoalMark = { goal: string; day: string }
/** The page announces with this event that the goals changed under it (the alerts' «تم» merged). */
export const GOALS_EVENT = 'muslim:goals'
