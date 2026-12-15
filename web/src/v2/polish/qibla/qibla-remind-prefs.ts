// «ذكّرني قبلها» of «الشمس فوق الكعبة» (B20, behind VITE_POLISH_QIBLA): the reader's switch, on this device only, off
// by default. An alert choice, kept by «احذف نشاطي» as the others (storage/erase.ts ALERT_KEYS). What it plans is
// ./qibla-reminder.ts; the phone plans it with the prayers in one budget (native/notify.ts), in the iOS/Android app only.
import { useSyncExternalStore } from 'react'
import { deviceStorage } from '../../../storage/device'

export const QIBLA_REMIND_KEY = 'imuslim.qibla.remind.v1'
export type QiblaRemind = { on: boolean }

/** A stored value read back safely: anything else is off. */
export function readQiblaRemind(s: string | null): QiblaRemind {
  try {
    return { on: (JSON.parse(s ?? '{}') as Partial<QiblaRemind>).on === true }
  } catch {
    return { on: false }
  }
}

let cache: QiblaRemind | null = null
const subs = new Set<() => void>()
export const loadQiblaRemind = () => (cache ??= readQiblaRemind(deviceStorage.getItem(QIBLA_REMIND_KEY)))
export function saveQiblaRemind(r: QiblaRemind) {
  cache = { on: r.on === true }
  try {
    deviceStorage.setItem(QIBLA_REMIND_KEY, JSON.stringify(cache))
  } catch {
    // storage unavailable: kept for this visit only
  }
  subs.forEach((f) => f())
}
export const useQiblaRemind = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    loadQiblaRemind,
    loadQiblaRemind,
  )
/** For the tests: forget what was read. */
export const resetQiblaRemindCache = () => void (cache = null)
