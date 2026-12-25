// «غدًا عيد الفطر» on a phone that hears of the Eid after the evening's reminder has had its minute: the Supreme Court
// announces the Fitr after the Maghrib and the server says it from 19:00 in Riyadh (worker/src/hijri-file.ts), while the
// fasting reminders come some minutes after the Maghrib. The first plan made that evening with the Eid announced gives it a
// moment of its own, a minute on, and keeps it here, so the plans after it (each open makes one) say it then or, once it
// has passed, no more. Said only where a fasting reminder is on (reminders.ts fastNotice). The day alone is kept.
import { ymdIn } from '../daily/prayer'
import type { Eids } from '../occasions/eid-rule'
import { deviceStorage } from '../storage/device'
import { addDays } from './add-days'
import type { EidLate } from './reminders'
import { ymdKey } from './suhoor'

export const EID_LATE_KEY = 'muslim.eid.late.v1'
export const EID_LATE_MS = 60_000

/** This evening's word, when tomorrow is an Eid announced to the person; null on any other day, and where its minute would pass
 *  midnight: said on the Eid itself, «غدًا» would leave its reader fasting on it. */
export function eidLateNow(eids: Eids, timeZone: string, now: Date): EidLate | null {
  const today = ymdIn(now, timeZone)
  const tomorrow = ymdKey(addDays(today, 1))
  if (![eids.fitr, eids.adha].some((e) => e && ymdKey(e) === tomorrow)) return null
  const day = ymdKey(today)
  try {
    const kept = JSON.parse(deviceStorage.getItem(EID_LATE_KEY) ?? 'null') as EidLate | null
    if (kept?.day === day && typeof kept.at === 'number') return kept
    const late = { day, at: now.getTime() + EID_LATE_MS }
    if (ymdKey(ymdIn(new Date(late.at), timeZone)) !== day) return null
    deviceStorage.setItem(EID_LATE_KEY, JSON.stringify(late))
    return late
  } catch {
    return null
  }
}
