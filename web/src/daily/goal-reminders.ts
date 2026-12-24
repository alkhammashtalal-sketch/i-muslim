// Reminders of «أهدافي» (add-on 0072-add280, Talal 3 Dec 23:48 and 4 Dec 18:11): each goal, from the list or a free
// one with any name, may carry one optional reminder at one or several times of the day the person chooses (morning
// adhkar at 10:00 and again at 11:00), on the days they choose, for as long as they choose, as a notification or an
// alarm (AlarmKit, through the silent switch, with a snooze), with a sound, vibration only or silence, and an alert name
// the person types (the goal's name when left empty). The morning and evening adhkar may be goals too, reminded at the
// time the settings already keep («مرتبط بالوقت الشرعي»: the settings' own value is read, never copied), at times of
// the person's own, or both, with one alert per moment (planGoalAlerts: FOLD_MS). Everything is on the phone and in
// the person's own iCloud with the goals (storage/cloud.ts 'muslim.goals.v1'); nothing reaches our server. Pure:
// worker/test/goals-280.test.ts.
//
// A 1.3.3 goal has no `reminder` and no `adhkar`: it is read as it was, and stays a goal without a reminder. The first
// pass of add280 kept one `time`; readReminder reads it as the one time of `times`.
import { NOTE_MAX, type Goal } from './goals'
import type { Ymd } from './prayer'
import { addDays } from '../native/add-days'
import { occasionOn, type OccasionConfig } from '../occasions/engine'

export type Repeat = 'daily' | 'alternate' | 'weekdays'
export const REPEATS: readonly Repeat[] = ['daily', 'alternate', 'weekdays']
/** How long the reminder runs: with no end, from one day to another (both included), or a number of days from its start.
 *  `weeks` (add-on 0072-add286 §5): the person counted in weeks, n days being that many weeks (n a multiple of 7); kept
 *  as days, so a build before it reads the same end. */
export type Span = { kind: 'none' } | { kind: 'range'; from: string; to: string } | { kind: 'days'; n: number; weeks?: boolean }
/** A notification, or an alarm: AlarmKit on iOS 26 and later, a Time Sensitive notification before it (the sheet says
 *  so), an exact alarm of high importance on Android. */
export type GoalStyle = 'notification' | 'alarm'
/** The calm tone (the app's own), the phone's sound, vibration only (a silent sound: the phone vibrates as its settings
 *  say), or silent (no sound, no vibration: it waits quietly in the list). Never the adhan: Talal's words, «من أصوات
 *  التطبيق غير الأذان». */
export type GoalSound = 'calm' | 'system' | 'vibrate' | 'silent'
export const GOAL_SOUNDS: readonly GoalSound[] = ['calm', 'system', 'vibrate', 'silent']
export type AdhkarPart = 'morning' | 'evening'
/** For an adhkar goal: reminded by the settings' own reminder after sunrise or after Asr, at the person's own times, or
 *  both (one alert per moment). */
export type Link = 'shari' | 'own' | 'both'
export const LINKS: readonly Link[] = ['shari', 'own', 'both']

export type GoalReminder = {
  on: boolean
  /** HH:MM, the phone's own clock wherever it is: one or several (at most MAX_TIMES), in order, never twice. */
  times: string[]
  repeat: Repeat
  /** For 'weekdays': 0 Sunday … 6 Saturday. */
  weekdays: number[]
  /** YYYY-MM-DD: the day it was set, from which «يوم ويوم» and «عدد أيام» count. */
  start: string
  span: Span
  style: GoalStyle
  sound: GoalSound
  /** The alert's name, as the person types it; empty: the goal's name. */
  message: string
  /** The goal's place among the reminders (the alerts' ids, GOAL_SLOTS of them): kept stable from plan to plan. */
  slot: number
  /** Adhkar goals only. */
  link?: Link
}

export const GOAL_SLOTS = 64
/** The times one goal may have in a day (the sheet's limit), within the ids' room for them (TIME_IDS). */
export const MAX_TIMES = 6
export const TIME_IDS = 8
export const MAX_SPAN_DAYS = 400
/** The weeks the sheet offers at most: within MAX_SPAN_DAYS. */
export const MAX_SPAN_WEEKS = Math.floor(MAX_SPAN_DAYS / 7)
/** «الاثنان» for the adhkar (Talal 4 Dec 18:11, «بلا تكرار التنبيه»): a time of the person's own within half an hour of
 *  the settings' reminder of the same dhikr that day is not sent; the settings' one stands for both. */
export const FOLD_MS = 30 * 60_000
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
  return { on: true, times: [time], repeat: 'daily', weekdays: [], start: today, span: { kind: 'none' }, style: 'notification', sound: 'calm', message: '', slot, ...(link ? { link } : {}) }
}

/** Times as the reminder keeps them: well-formed, each once, in the day's order, at most MAX_TIMES. */
export const cleanTimes = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter(isTime))].sort().slice(0, MAX_TIMES) : [])

/** One more time for the sheet's «أضف وقتًا»: an hour after the last, the first free hour after it, else none. */
export function nextTime(times: readonly string[]): string | undefined {
  if (times.length >= MAX_TIMES) return undefined
  const last = times.length ? times[times.length - 1] : '08:00'
  const [h, m] = last.split(':').map(Number)
  for (let k = 1; k < 24; k++) {
    const t = `${String((h + k) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    if (!times.includes(t)) return t
  }
  return undefined
}

/** A stored reminder as the app may use it: anything malformed is mended or dropped, never thrown. */
export function readReminder(v: unknown): GoalReminder | undefined {
  if (!v || typeof v !== 'object') return undefined
  const r = v as Partial<GoalReminder> & { time?: unknown }
  // The first pass kept one `time`; the times are read from either.
  const times = cleanTimes(Array.isArray(r.times) ? r.times : [r.time])
  if (!times.length || !isDay(r.start)) return undefined
  const weekdays = Array.isArray(r.weekdays) ? [...new Set(r.weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : []
  let span: Span = { kind: 'none' }
  const s = r.span as Partial<{ kind: string; from: unknown; to: unknown; n: unknown }> | undefined
  if (s?.kind === 'range' && isDay(s.from) && isDay(s.to) && s.from <= s.to) span = { kind: 'range', from: s.from, to: s.to }
  else if (s?.kind === 'days' && Number.isInteger(s.n) && (s.n as number) >= 1) {
    const n = Math.min(MAX_SPAN_DAYS, s.n as number)
    span = (s as { weeks?: unknown }).weeks === true && n % 7 === 0 ? { kind: 'days', n, weeks: true } : { kind: 'days', n }
  }
  return {
    on: r.on === true,
    times,
    repeat: (REPEATS as readonly unknown[]).includes(r.repeat) ? (r.repeat as Repeat) : 'daily',
    weekdays,
    start: r.start,
    span,
    style: r.style === 'alarm' ? 'alarm' : 'notification',
    sound: (GOAL_SOUNDS as readonly unknown[]).includes(r.sound) ? (r.sound as GoalSound) : 'calm',
    message: typeof r.message === 'string' ? r.message.slice(0, 120) : '',
    slot: Number.isInteger(r.slot) && (r.slot as number) >= 0 && (r.slot as number) < GOAL_SLOTS ? (r.slot as number) : 0,
    ...((LINKS as readonly unknown[]).includes(r.link) ? { link: r.link as Link } : {}),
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

/** The ids of the goals' alerts: a range of their own, far above the prayers' (bells.ts alertId, under a million), one
 *  per goal's slot, day and time of the day (its place `k` among the goal's times), the same from one plan to the next.
 *  Within Android's 32-bit ids, under «جرّب الأذان الآن»'s (notify.ts TEST_ID). The first pass's ids (one a day,
 *  LEGACY_ID_BASE + day × slots + slot) are still the goals' range, so a plan cancels whatever of them is pending. */
export const GOAL_ID_BASE = 1_600_000_000
export const LEGACY_ID_BASE = 1_500_000_000
export const GOAL_ID_END = 1_700_000_000
export const goalAlertId = (day: Ymd, slot: number, k = 0) => GOAL_ID_BASE + (dayNum(day) * GOAL_SLOTS + slot) * TIME_IDS + k
export const isGoalAlertId = (id: number) => id >= LEGACY_ID_BASE && id < GOAL_ID_END

export type GoalAlert = {
  id: number
  at: number
  kind: 'goal'
  goal: string
  /** The civil day the reminder is for: the day «تم» marks, even when a «ذكّرني» moves it past midnight. */
  day: string
  title: string
  /** The goal's note when it has one (add-on 0072-add286 §5), else «أهدافي». */
  body: string
  /** The goal's note alone, for the alarm, whose alert has a title only (goal-device.ts). */
  note?: string
  url: string
  style: GoalStyle
  sound: GoalSound
}

export const GOALS_URL = '/today/goals'

/** The goals that belong to an occasion (ramadan-rest-1221): «ختمة رمضان» (v2/ramadan/khatma.ts khatmaGoalId). The
 *  native sides keep the same prefix (GoalActionsCore.swift ramadanGoalPrefix, SuhoorRules.java RAMADAN_GOAL_PREFIX). */
export const RAMADAN_GOAL_PREFIX = 'ramadan-khatma-'
/** A goal whose occasion is off now: its reminders do not ring. `occasions` the server's part as the device kept it
 *  (v2/daily/store.ts lastServerHijri); none given (a caller that did not read it) counts as off for such a goal, so
 *  the kill switch can never be skipped by leaving it out. Every other goal: never. */
export const occasionGoalOff = (goalId: string, occasions: OccasionConfig | undefined): boolean =>
  goalId.startsWith(RAMADAN_GOAL_PREFIX) && (!occasions || !occasionOn('ramadan', occasions))

export type GoalPlanInput = {
  goals: readonly Goal[]
  /** The server's occasions part (its kill switches, occasions/engine.ts), required: a goal of an occasion that is off
   *  has no alert (occasionGoalOff). */
  occasions: OccasionConfig | undefined
  now: Date
  /** The phone's time zone (the person's clock: a goal at 10:00 is at 10:00 where the phone is). */
  timeZone: string
  /** How many days ahead, today counted. */
  days: number
  /** «أهدافي» in the language: the line under the person's words. */
  label: string
  /** The settings' adhkar reminders (alert-prefs.ts loadAdhkarReminders): read here, never copied into the goal. */
  linked?: { morning: boolean; evening: boolean }
  /** When the settings' adhkar reminders ring on the days ahead (bells.ts planAlerts, the same plan): for «الاثنان». */
  linkedAt?: { morning: readonly number[]; evening: readonly number[] }
}

/** The goals' alerts after `now` for `days` days, in time order: a goal not done that day, its reminder on and ringing
 *  then, at each of its times. An adhkar goal linked to the legal time rings by the settings' own reminder, not here;
 *  one at its own times is left out while the settings' reminder of the same dhikr is on (never two alerts for one
 *  thing: the page asks the person which stays, goalConflicts); one with both rings at its own times except a time
 *  within FOLD_MS of the settings' reminder that day (one alert per moment). A day marked done («تم» on any of its
 *  alerts, or the tick) has no alert left. */
export function planGoalAlerts(input: GoalPlanInput): GoalAlert[] {
  const now = input.now.getTime()
  const today = ymdAt(input.now, input.timeZone)
  const slots = slotsOf(input.goals)
  const out: GoalAlert[] = []
  for (const g of input.goals) {
    const r = reminderOf(g)
    const note = noteOf(g)
    const slot = slots.get(g.id)
    if (!r?.on || slot === undefined) continue
    if (occasionGoalOff(g.id, input.occasions)) continue
    const part = adhkarOf(g)
    const link = part ? (r.link ?? 'own') : undefined
    if (link === 'shari') continue
    if (part && link === 'own' && input.linked?.[part]) continue
    const legal = part && link === 'both' && input.linked?.[part] ? (input.linkedAt?.[part] ?? []) : []
    const done = new Set(g.doneDays)
    // Today and the days after it, each by its own civil date: a time just past midnight belongs to the new day.
    for (let k = 0; k < input.days; k++) {
      const day = addDays(today, k)
      const ds = dayStr(day)
      if (!ringsOn(r, day) || done.has(ds)) continue
      r.times.forEach((time, k) => {
        const at = atTimeIn(day, time, input.timeZone)
        if (!(at > now) || at > now + (input.days + 1) * DAY_MS) return
        if (legal.some((l) => Math.abs(l - at) < FOLD_MS)) return
        out.push({ id: goalAlertId(day, slot, k), at, kind: 'goal', goal: g.id, day: ds, title: (r.message.trim() || g.title).slice(0, 120), body: note || input.label, ...(note ? { note } : {}), url: GOALS_URL, style: r.style, sound: r.sound })
      })
    }
  }
  return out.sort((a, b) => a.at - b.at || a.id - b.id)
}

/** A goal's note as its alerts show it: trimmed, at most NOTE_MAX, '' when it has none. */
export const noteOf = (g: Goal): string => (typeof g.note === 'string' ? g.note.trim().slice(0, NOTE_MAX) : '')

/** The reminder's last day, YYYY-MM-DD, or undefined with no end (the summary's «حتى …»). */
export function lastDay(r: GoalReminder): string | undefined {
  if (r.span.kind === 'range') return r.span.to
  if (r.span.kind === 'days') return dayStr(addDays(ymdOf(r.start), r.span.n - 1))
  return undefined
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

/** The person's answer: the settings' reminder stays (the goal's own times go off, linked again), both stay (one alert
 *  per moment), or the goal's own times stay (the settings' reminder of that dhikr goes off, through the settings' own
 *  save). */
export function keepLinked(g: Goal, link: 'shari' | 'both' = 'shari'): Goal {
  const r = reminderOf(g)
  return r ? { ...g, reminder: { ...r, link } } : g
}

/** A goal with its reminder changed; `undefined` takes the reminder away. */
export const withReminder = (g: Goal, r: GoalReminder | undefined): Goal => {
  const { reminder: _drop, ...rest } = g
  return r ? { ...rest, reminder: r } : rest
}

/** «تم» pressed under a goal's alert, kept by the phone until the page opens. */
export type GoalMark = { goal: string; day: string }
export { GOALS_EVENT } from './goals'
