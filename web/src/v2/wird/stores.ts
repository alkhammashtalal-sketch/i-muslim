// One value each, shared by every screen that shows it (the home card, «أهدافي», «خطتي»): the plan, «حالي اليوم» and
// the fasts to make up, read once from the device's storage (loaded before the first render) and written through it.
import { useSyncExternalStore } from 'react'
import { loadPlan, loadQada, loadTodayState, savePlan, saveQada, saveTodayState, type Plan, type Qada, type TodayState } from './model'

function store<T>(load: () => T, save: (v: T) => void) {
  let current: { v: T } | null = null
  const subs = new Set<() => void>()
  const get = (): T => (current ??= { v: load() }).v
  const set = (next: T | ((v: T) => T)) => {
    const v = typeof next === 'function' ? (next as (v: T) => T)(get()) : next
    current = { v }
    save(v)
    for (const f of subs) f()
  }
  const subscribe = (f: () => void) => {
    subs.add(f)
    return () => void subs.delete(f)
  }
  const use = (): T => useSyncExternalStore(subscribe, get, get)
  /** Read again from storage (tests). */
  const reset = () => void (current = null)
  return { get, set, use, reset }
}

export const planStore = store<Plan | null>(() => loadPlan(), (v) => savePlan(v))
export const todayStore = store<TodayState>(() => loadTodayState(), (v) => saveTodayState(v))
export const qadaStore = store<Qada>(() => loadQada(), (v) => saveQada(v))

/** The reader has a memorisation plan: «وِردي اليوم» shows on the home page (home/yourday/names.ts). */
export const hasWirdPlan = () => planStore.get() !== null
