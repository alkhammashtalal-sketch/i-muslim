// «تذكير هادئ بورد اليوم» (add-on 0072-add174 §4, idea #15 of research-1.3): one quiet notification a day, a few minutes
// after the prayer the person picks («بعد العصر بعشر دقائق»), opening «وِردي» (/today/wird). Off by default, a choice in
// «التنبيهات» (AlertSettings.tsx). No count of days, no achievement, no word about a day missed: the text is the same
// every day (wird-reminder-strings.ts). Planned with the bells, the same local notifications on the device (bells.ts
// planAlerts, notify.ts reschedule); nothing leaves the device. Pure, no Capacitor:
// worker/test/wird-reminder-0072-add174.test.ts.
import type { Five } from '../daily/prayed'

export type WirdReminder = { on: boolean; prayer: Five; min: number }
export const WIRD_PRAYERS: readonly Five[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
export const WIRD_MINUTES = [5, 10, 15, 20, 30] as const
export const WIRD_DEFAULTS: WirdReminder = { on: false, prayer: 'asr', min: 10 }
export const WIRD_URL = '/today/wird'

const isFive = (x: unknown): x is Five => (WIRD_PRAYERS as readonly unknown[]).includes(x)
export const wirdMinutes = (n: unknown) => ((WIRD_MINUTES as readonly number[]).includes(n as number) ? (n as number) : WIRD_DEFAULTS.min)

/** A stored choice made whole: on only when stored on; an unknown prayer or minutes read as the defaults. */
export const readWird = (v: Partial<WirdReminder> | null | undefined): WirdReminder => ({
  on: v?.on === true,
  prayer: isFive(v?.prayer) ? v.prayer : WIRD_DEFAULTS.prayer,
  min: wirdMinutes(v?.min),
})
