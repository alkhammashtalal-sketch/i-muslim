// «ذكّرني كل يوم» of «المسلم الجديد»'s plan (relay/w1/topics/newmuslim-premium.md B17 §1.3), behind
// VITE_POLISH_NEWMUSLIM: the reader's choice, on this device only: on or off (off by default), and its time, half an
// hour after Asr by default or a time of the reader's own. An alert choice, kept by «احذف نشاطي» as the others
// (storage/erase.ts ALERT_KEYS). What it plans is ./nm-reminder.ts; the phone plans it with the prayers in one budget
// (native/notify.ts), only in the iOS/Android app.
import { useSyncExternalStore } from 'react'
import { deviceStorage } from '../../../storage/device'

export const NM_REMIND_KEY = 'imuslim.newmuslim.remind.v1'
export type NmRemind = { on: boolean; mode: 'asr' | 'clock'; clock: string }
/** Off; when on, half an hour after Asr; the other time offered first is 17:00. */
export const NM_REMIND_DEFAULT: NmRemind = { on: false, mode: 'asr', clock: '17:00' }
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/

/** A stored value read back safely: anything unknown falls back to the default's. */
export function readRemind(s: string | null): NmRemind {
  try {
    const v = JSON.parse(s ?? '{}') as Partial<NmRemind>
    return { on: v.on === true, mode: v.mode === 'clock' ? 'clock' : 'asr', clock: typeof v.clock === 'string' && CLOCK.test(v.clock) ? v.clock : NM_REMIND_DEFAULT.clock }
  } catch {
    return { ...NM_REMIND_DEFAULT }
  }
}

let cache: NmRemind | null = null
const subs = new Set<() => void>()
export const loadRemind = () => (cache ??= readRemind(deviceStorage.getItem(NM_REMIND_KEY)))
export function saveRemind(r: NmRemind) {
  cache = readRemind(JSON.stringify(r))
  try {
    deviceStorage.setItem(NM_REMIND_KEY, JSON.stringify(cache))
  } catch {
    // storage unavailable: kept for this visit only
  }
  subs.forEach((f) => f())
}
export const useRemind = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    loadRemind,
    loadRemind,
  )
/** For the tests: forget what was read. */
export const resetRemindCache = () => void (cache = null)
