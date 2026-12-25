// What «المسلم الجديد» keeps, on this device only (nothing on the server, nothing pushed): the steps opened, where the
// reader is in the thirty days (no dates, so a day missed is never «behind»: the plan moves only when the reader moves
// it), whether the plan is paused, and the reader's own «عرفتها / أراجعها» on a question. No count, score or streak is
// kept or shown (CLAUDE.md §11). The reader can skip a day, pause, resume, jump to any day, or start again.
import { useSyncExternalStore } from 'react'
import { deviceStorage } from '../../storage/device'
import { PLAN_DAYS } from './data'

export const KEY = 'imuslim.newmuslim.v1'
export type Rating = 'knew' | 'again'
export type Plan = { on: boolean; paused: boolean; day: number; seen: number[] }
export type NmState = { steps: string[]; plan: Plan; q: Record<string, Rating> }

const EMPTY: NmState = { steps: [], plan: { on: false, paused: false, day: 1, seen: [] }, q: {} }
const strs = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [])
const days = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= PLAN_DAYS))].sort((a, b) => a - b) : [])
const dayOf = (v: unknown) => (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= PLAN_DAYS ? (v as number) : 1)

/** A stored value read back safely: anything unknown or out of range falls back to the empty state's. */
export function parse(s: string | null): NmState {
  try {
    const v = JSON.parse(s ?? '{}') as Partial<NmState> & { plan?: Partial<Plan> }
    const p: Partial<Plan> = v.plan ?? {}
    const q: Record<string, Rating> = {}
    for (const [k, r] of Object.entries(v.q && typeof v.q === 'object' ? v.q : {})) if (r === 'knew' || r === 'again') q[k] = r
    return { steps: strs(v.steps), plan: { on: p.on === true, paused: p.paused === true, day: dayOf(p.day), seen: days(p.seen) }, q }
  } catch {
    return EMPTY
  }
}

let cache: NmState | null = null
const subs = new Set<() => void>()
export const getState = () => (cache ??= parse(deviceStorage.getItem(KEY)))
function save(s: NmState) {
  cache = s
  try {
    deviceStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // storage unavailable: kept for this visit only
  }
  subs.forEach((f) => f())
}
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}
export const useNm = () => useSyncExternalStore(subscribe, getState, getState)
/** For the tests: forget what was read, so the next read is from storage. */
export const resetCache = () => void (cache = null)

const plan = (f: (p: Plan) => Plan) => {
  const s = getState()
  save({ ...s, plan: f(s.plan) })
}

export function markStep(id: string) {
  const s = getState()
  if (!s.steps.includes(id)) save({ ...s, steps: [...s.steps, id] })
}
export const startPlan = () => plan(() => ({ on: true, paused: false, day: 1, seen: [] }))
/** «أتممت اليوم»: today is kept as opened, and the plan moves one day (the last day stays). */
export const nextDay = () => plan((p) => ({ ...p, seen: days([...p.seen, p.day]), day: Math.min(PLAN_DAYS, p.day + 1) }))
/** «تخطَّ اليوم»: the plan moves one day, nothing kept. */
export const skipDay = () => plan((p) => ({ ...p, day: Math.min(PLAN_DAYS, p.day + 1) }))
/** A day picked from the list. */
export const goToDay = (n: number) => plan((p) => ({ ...p, on: true, paused: false, day: dayOf(n) }))
export const pausePlan = () => plan((p) => ({ ...p, paused: true }))
export const resumePlan = () => plan((p) => ({ ...p, paused: false }))
export const restartPlan = startPlan
/** «تراجع» after a pause or a new start: the plan as it was, its day and the days opened. */
export const putPlan = (was: Plan) => plan(() => was)
export function rate(id: string, r: Rating) {
  const s = getState()
  save({ ...s, q: { ...s.q, [id]: r } })
}
