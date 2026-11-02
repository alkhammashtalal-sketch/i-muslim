// «النوم على السنة» (add-on 0072-add84, in the first batch of 1.2 by add-on 0072-add96 §4): the night's plan from the
// device's own prayer times. The user sets how many hours to sleep (7 by default) and when to wake: at the Fajr adhan,
// some minutes before Fajr, or at the start of the last third of the night for qiyam. Bedtime is that many hours before
// waking, never before Isha (HadeethEnc 6365, agreed upon: he disliked sleeping before Isha); when the night is too
// short for the hours, bedtime is Isha and the hours missing are offered as a nap after Dhuhr (the Prophet's ﷺ midday
// rest, HadeethEnc 6967 and 65888, agreed upon). No medical claim: the hours are the user's (add84 «ممنوع»).
// A bedtime the user moves into the time between Maghrib and Isha gets a gentle note, never a block.
// Pure, no Capacitor: worker/test/sleep-plan-0072.test.ts. The alarms themselves (AlarmKit on iOS, setAlarmClock on
// Android) take the times from here.
import type { DayTimes } from '../daily/prayer'

export type WakeMode = 'adhan' | 'beforeFajr' | 'lastThird'
export type SleepPrefs = { on: boolean; hours: number; wake: WakeMode; beforeMin: number }
export const SLEEP_DEFAULTS: SleepPrefs = { on: false, hours: 7, wake: 'adhan', beforeMin: 30 }
/** The hours offered: four to ten, by half hours. */
export const SLEEP_HOURS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10] as const
/** The minutes before Fajr offered for «قبل الفجر بمدة يختارها». */
export const BEFORE_FAJR_MINUTES = [15, 30, 45, 60] as const
const WAKES: readonly WakeMode[] = ['adhan', 'beforeFajr', 'lastThird']

export function readSleep(v: Partial<SleepPrefs> | null | undefined): SleepPrefs {
  const o = v ?? {}
  return {
    on: o.on === true,
    hours: (SLEEP_HOURS as readonly number[]).includes(o.hours as number) ? (o.hours as number) : SLEEP_DEFAULTS.hours,
    wake: WAKES.includes(o.wake as WakeMode) ? (o.wake as WakeMode) : SLEEP_DEFAULTS.wake,
    beforeMin: (BEFORE_FAJR_MINUTES as readonly number[]).includes(o.beforeMin as number) ? (o.beforeMin as number) : SLEEP_DEFAULTS.beforeMin,
  }
}

/** The nap's start after the Dhuhr adhan: time for the prayer first. */
export const NAP_AFTER_DHUHR_MS = 30 * 60_000
const H = 3_600_000

export type SleepPlan = {
  /** When to go to bed tonight, and when the alarm wakes. */
  bed: number
  wake: number
  /** The hours asked for that tonight cannot hold (0 when it holds them all), and the nap that makes them up. */
  shortMs: number
  nap: { at: number; ms: number } | null
}

/**
 * Tonight's plan: `tonight` is the day whose Isha begins the night (its `lastThird` is this night's, adhan's
 * SunnahTimes from its Maghrib to the next Fajr), `tomorrow` the day the alarm wakes in (its Fajr and Dhuhr).
 */
export function planNight(p: SleepPrefs, tonight: DayTimes, tomorrow: DayTimes): SleepPlan {
  const fajr = tomorrow.fajr.getTime()
  const wake = p.wake === 'adhan' ? fajr : p.wake === 'beforeFajr' ? fajr - p.beforeMin * 60_000 : tonight.lastThird.getTime()
  const want = p.hours * H
  const isha = tonight.isha.getTime()
  const bed = Math.max(wake - want, isha)
  const shortMs = Math.max(0, want - (wake - bed))
  return { bed, wake, shortMs, nap: shortMs > 0 ? { at: tomorrow.dhuhr.getTime() + NAP_AFTER_DHUHR_MS, ms: shortMs } : null }
}

/** A bedtime the user picks between Maghrib and Isha: the gentle note (6365), nothing more. */
export const beforeIsha = (bed: number, tonight: DayTimes) => bed >= tonight.maghrib.getTime() && bed < tonight.isha.getTime()
