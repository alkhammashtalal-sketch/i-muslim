// «يومك وحفظك» (add-ons 0072-add153, 0072-add154, 0072-add163 §٢; boards relay/w1/0072-review-queue/yomak-hifz/):
// the memorisation plan, «حالي اليوم», and the fasts to make up. Pure functions and the storage of each, no React;
// tested in worker/test/wird-0072.test.ts.
//
// - The plan (muslim.wird.v1, in iCloud as «newest»): what is memorised, how much a day, after which prayer each part
//   comes, the days (each day's last ayah, cut at the ends of ayat, made once by ./days.ts), how far it is, and a pause.
//   No streak and no count of missed days: the next portion waits where the reader stopped.
// - «حالي اليوم» (muslim.today.state.v1, on this device only): at home, travelling (each prayer marked shortened or
//   combined), ill (as I was able), or menstruation or postnatal bleeding (nothing counts against the user). No general
//   «day of excuse», and no fatwa text: each state links to its hadith in the app (add-on 0072-add154 §١).
// - The fasts to make up (muslim.qada.v1, in iCloud): the count only. In Ramadan, a day not fasted for travel, illness,
//   menstruation or postnatal bleeding adds one; the reason is kept on this device only, for that day.
// - The khatma's length (the reading portion, v2/reading/store.ts): three days at the least in every plan the app
//   makes (add-on 0072-add163 §٢.2), a month by default, seven days shown as suggested.
import { deviceStorage, type KeyValue } from '../../storage/device'
import { FIVE, type Five } from '../../daily/prayed'
import { SURA_AYAT } from '../reading/meta'

type Store = Pick<KeyValue, 'getItem' | 'setItem' | 'removeItem'>
export type Pos = [number, number]

export const PLAN_KEY = 'muslim.wird.v1'
export const TODAY_STATE_KEY = 'muslim.today.state.v1'
export const QADA_KEY = 'muslim.qada.v1'

/** The khatma: never fewer than three days (the hadith's bound, add-on 0072-add163 §٢.2); a month by default; seven
 *  days shown beside it as suggested. Any length from three up. */
export const KHATMA_MIN_DAYS = 3
export const KHATMA_DEFAULT_DAYS = 30
export const KHATMA_SUGGESTED_DAYS = 7
export const clampKhatmaDays = (days: number) => Math.max(KHATMA_MIN_DAYS, Math.min(604, Math.round(Number.isFinite(days) ? days : KHATMA_DEFAULT_DAYS)))

// ———————————————————————————————————— the plan ————————————————————————————————————

/** How much a day, in the Mushaf's lines (a page is fifteen). */
export const LINE_CHOICES = [3, 5, 7, 15] as const
export type Lines = (typeof LINE_CHOICES)[number]
export type What = { kind: 'sura'; n: number } | { kind: 'juz'; n: number }
export type Part = 'new' | 'review' | 'khatma'
export type Pause = { from: string; until: string | 'resume'; keepKhatma: boolean }
export type Plan = {
  v: 1
  what: What
  lines: Lines
  /** After which prayer each part comes («جدولي مع صلواتي»). */
  after: Record<Part, Five>
  /** The reading portion (my khatma) shown in «وِردي اليوم». */
  withKhatma: boolean
  /** The first ayah, and each day's last ayah (./days.ts). */
  from: Pos
  ends: Pos[]
  /** How many days' portions are memorised; and the local day the last one was marked. */
  done: number
  doneOn?: string
  pause?: Pause
  /** The day the plan was made (YYYY-MM-DD). */
  start: string
}

export const DEFAULT_AFTER: Record<Part, Five> = { new: 'fajr', review: 'asr', khatma: 'isha' }

const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
const isPos = (p: unknown): p is Pos => Array.isArray(p) && p.length === 2 && p.every((x) => Number.isInteger(x) && x >= 1) && p[0] <= 114 && p[1] <= 286
const isFive = (x: unknown): x is Five => (FIVE as readonly unknown[]).includes(x)

/** A stored plan made whole, or null when it cannot be read. */
export function normalizePlan(raw: unknown): Plan | null {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null
  if (!o || o.v !== 1) return null
  const w = o.what as Record<string, unknown> | undefined
  const what: What | null =
    w && (w.kind === 'sura' || w.kind === 'juz') && Number.isInteger(w.n) && (w.n as number) >= 1 && (w.n as number) <= (w.kind === 'sura' ? 114 : 30) ? ({ kind: w.kind, n: w.n } as What) : null
  if (!what || !isPos(o.from) || !Array.isArray(o.ends) || !o.ends.length || !o.ends.every(isPos)) return null
  const lines = (LINE_CHOICES as readonly unknown[]).includes(o.lines) ? (o.lines as Lines) : 5
  const a = (o.after ?? {}) as Record<string, unknown>
  const after = { new: isFive(a.new) ? a.new : DEFAULT_AFTER.new, review: isFive(a.review) ? a.review : DEFAULT_AFTER.review, khatma: isFive(a.khatma) ? a.khatma : DEFAULT_AFTER.khatma }
  const ends = o.ends as Pos[]
  const done = Number.isInteger(o.done) ? Math.max(0, Math.min(ends.length, o.done as number)) : 0
  const p = o.pause as Record<string, unknown> | undefined
  const pause: Pause | undefined = p && isDay(p.from) && (p.until === 'resume' || isDay(p.until)) ? { from: p.from, until: p.until as string, keepKhatma: p.keepKhatma !== false } : undefined
  return {
    v: 1,
    what,
    lines,
    after,
    withKhatma: o.withKhatma === true,
    from: o.from as Pos,
    ends,
    done,
    ...(isDay(o.doneOn) ? { doneOn: o.doneOn } : {}),
    ...(pause ? { pause } : {}),
    start: isDay(o.start) ? o.start : '1970-01-01',
  }
}

export function loadPlan(storage: Store = deviceStorage): Plan | null {
  try {
    return normalizePlan(JSON.parse(storage.getItem(PLAN_KEY) ?? 'null'))
  } catch {
    return null
  }
}
export function savePlan(plan: Plan | null, storage: Store = deviceStorage) {
  try {
    if (plan) storage.setItem(PLAN_KEY, JSON.stringify(plan))
    else storage.removeItem(PLAN_KEY)
  } catch {
    // storage refused: the plan holds for this visit only
  }
}

/** The local day (YYYY-MM-DD) of a date on this device. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dayNum = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86_400_000
/** Days from `a` to `b` (both YYYY-MM-DD). */
export const daysBetween = (a: string, b: string) => Math.round(dayNum(b) - dayNum(a))
export const addDays = (s: string, n: number) => new Date((dayNum(s) + n) * 86_400_000).toISOString().slice(0, 10)

/** The plan is paused on `today`. */
export const isPaused = (plan: Plan, today: string) => !!plan.pause && (plan.pause.until === 'resume' || today < plan.pause.until)

/** Today's new portion: its range and whether it is already marked today. Null when the plan is done or paused. */
export function todayPortion(plan: Plan, today: string): { from: Pos; to: Pos; index: number; marked: boolean } | null {
  if (isPaused(plan, today)) return null
  const marked = plan.doneOn === today && plan.done > 0
  const index = marked ? plan.done - 1 : plan.done
  if (index >= plan.ends.length) return null
  return { from: index === 0 ? plan.from : next(plan.ends[index - 1]), to: plan.ends[index], index, marked }
}

/** The ayah after a position. */
export const next = ([s, a]: Pos): Pos => (a >= SURA_AYAT[s] ? [s + 1, 1] : [s, a + 1])

/** Today's portion marked memorised (or unmarked, the same day). Nothing else ever goes back. */
export function markToday(plan: Plan, today: string, memorised: boolean): Plan {
  if (memorised) {
    if (plan.doneOn === today || plan.done >= plan.ends.length) return plan
    return { ...plan, done: plan.done + 1, doneOn: today }
  }
  if (plan.doneOn !== today || plan.done === 0) return plan
  const { doneOn: _, ...rest } = plan
  return { ...rest, done: plan.done - 1 }
}

/** «أوقف الخطة أيامًا»: a day, three, a week, or until resumed; no reason asked. */
export const PAUSE_CHOICES = [1, 3, 7, 'resume'] as const
export type PauseChoice = (typeof PAUSE_CHOICES)[number]
export function pausePlan(plan: Plan, today: string, choice: PauseChoice, keepKhatma: boolean): Plan {
  return { ...plan, pause: { from: today, until: choice === 'resume' ? 'resume' : addDays(today, choice), keepKhatma } }
}
/** The plan resumed today; returns the plan and how many days the reviews move by (the days it was paused). */
export function resumePlan(plan: Plan, today: string): { plan: Plan; shift: number } {
  if (!plan.pause) return { plan, shift: 0 }
  const { pause, ...rest } = plan
  const end = pause.until === 'resume' || today < pause.until ? today : pause.until
  return { plan: rest, shift: Math.max(0, daysBetween(pause.from, end)) }
}
/** The day the plan's last portion is due, counted from `today` (paused days not counted). */
export function finishDay(plan: Plan, today: string): string {
  const left = plan.ends.length - plan.done
  const from = plan.pause && plan.pause.until !== 'resume' && today < plan.pause.until ? plan.pause.until : today
  return addDays(from, Math.max(0, left - 1))
}

// ———————————————————————————————————— «حالي اليوم» ————————————————————————————————————

export const STATES = ['home', 'travel', 'ill', 'hayd'] as const
export type DayState = (typeof STATES)[number]
/** How a prayer was prayed on a day of travel. */
export type How = 'qasr' | 'jam'
/** On this device only: the state and the day it was set; whether it stays until changed; on that day, the travel
 *  marks, and the fasting reason added to the make-up (so a second tap takes it back). */
export type TodayState = { state: DayState; day: string; keep: boolean; how?: How[]; fast?: { day: string; reason: FastReason }; made?: string }

export function loadTodayState(storage: Store = deviceStorage): TodayState {
  try {
    const o = JSON.parse(storage.getItem(TODAY_STATE_KEY) ?? 'null') as Partial<TodayState> | null
    if (o && (STATES as readonly unknown[]).includes(o.state) && isDay(o.day))
      return {
        state: o.state as DayState,
        day: o.day as string,
        keep: o.keep !== false,
        ...(Array.isArray(o.how) ? { how: (['qasr', 'jam'] as How[]).filter((h) => o.how!.includes(h)) } : {}),
        ...(o.fast && isDay(o.fast.day) && (FAST_REASONS as readonly unknown[]).includes(o.fast.reason) ? { fast: o.fast } : {}),
        ...(isDay(o.made) ? { made: o.made } : {}),
      }
  } catch {
    // unreadable: at home
  }
  return { state: 'home', day: '', keep: true }
}
export function saveTodayState(s: TodayState, storage: Store = deviceStorage) {
  try {
    if (s.state === 'home' && !s.fast && !s.made) storage.removeItem(TODAY_STATE_KEY)
    else storage.setItem(TODAY_STATE_KEY, JSON.stringify(s))
  } catch {
    // kept for this visit only
  }
}
/** The state on `today`: the stored one when it keeps, or when it was set today; else at home. The travel marks are
 *  the day's own. */
export function stateOn(s: TodayState, today: string): { state: DayState; how: How[] } {
  const live = s.day === today || (s.keep && s.day !== '' && s.day <= today)
  return { state: live ? s.state : 'home', how: s.day === today ? (s.how ?? []) : [] }
}
export const setState = (s: TodayState, today: string, state: DayState, keep = s.keep): TodayState => ({ ...s, state, day: today, keep, how: state === 'travel' && s.day === today ? s.how : undefined })
export function toggleHow(s: TodayState, today: string, h: How): TodayState {
  const cur = s.day === today ? (s.how ?? []) : []
  const how = cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h]
  return { ...s, state: stateOn(s, today).state, day: today, how }
}
/** In «صليت»: nothing counts against the user (the five are not asked) on a day of menstruation or postnatal bleeding. */
export const prayersAsked = (state: DayState) => state !== 'hayd'

/** The hadith each state's «المصدر» opens in the app (verify.md §٢): no fatwa text on the screen. */
export const STATE_SOURCE: Record<Exclude<DayState, 'home'>, 'travel' | 'ill' | 'hayd'> = { travel: 'travel', ill: 'ill', hayd: 'hayd' }

// ———————————————————————————————————— the fasts to make up ————————————————————————————————————

export const FAST_REASONS = ['travel', 'ill', 'hayd', 'nifas'] as const
export type FastReason = (typeof FAST_REASONS)[number]
/** The count only (in iCloud): days owed, days made up, the Ramadan they are from; shown when there is something, in
 *  Ramadan, or when the user added it. */
export type Qada = { owed: number; made: number; year?: number; shown?: boolean }
const EMPTY_QADA: Qada = { owed: 0, made: 0 }

export function loadQada(storage: Store = deviceStorage): Qada {
  try {
    const o = JSON.parse(storage.getItem(QADA_KEY) ?? 'null') as Partial<Qada> | null
    if (!o || typeof o !== 'object') return EMPTY_QADA
    const owed = Number.isInteger(o.owed) && o.owed! > 0 ? Math.min(9999, o.owed!) : 0
    const made = Number.isInteger(o.made) && o.made! > 0 ? Math.min(owed, o.made!) : 0
    return { owed, made, ...(Number.isInteger(o.year) ? { year: o.year } : {}), ...(o.shown ? { shown: true } : {}) }
  } catch {
    return EMPTY_QADA
  }
}
export function saveQada(q: Qada, storage: Store = deviceStorage) {
  try {
    if (!q.owed && !q.made && !q.shown) storage.removeItem(QADA_KEY)
    else storage.setItem(QADA_KEY, JSON.stringify(q))
  } catch {
    // kept for this visit only
  }
}
export const qadaLeft = (q: Qada) => Math.max(0, q.owed - q.made)
/** One more or one less owed (never fewer than those made up). */
export const adjustOwed = (q: Qada, by: 1 | -1): Qada => ({ ...q, owed: Math.max(q.made, q.owed + by) })
/** A day made up (or taken back, the same day). */
export function madeUp(q: Qada, undo = false): Qada {
  if (undo) return { ...q, made: Math.max(0, q.made - 1) }
  return qadaLeft(q) ? { ...q, made: q.made + 1 } : q
}

/** In Ramadan: «أفطرت اليوم؟» with one of the four reasons adds today to the make-up; the same reason again takes it
 *  back; another reason only changes the reason (the day is counted once). The reason stays on this device. */
export function fastNotToday(q: Qada, s: TodayState, today: string, reason: FastReason, year: number): { qada: Qada; state: TodayState } {
  const had = s.fast?.day === today ? s.fast.reason : null
  if (had === reason) {
    const { fast: _, ...rest } = s
    return { qada: { ...q, owed: Math.max(q.made, q.owed - 1) }, state: rest }
  }
  // a Ramadan's first day added after everything was made up starts the count again, for this Ramadan
  const qada = had ? q : qadaLeft(q) ? { ...q, owed: q.owed + 1, year, shown: true } : { owed: 1, made: 0, year, shown: true }
  return { qada, state: { ...s, fast: { day: today, reason } } }
}
