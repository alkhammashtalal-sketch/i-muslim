// «ذكّرني كل يوم» (B17) on the phone: the next days' reminders from the reader's own state, read by native/device.ts
// only in a build with VITE_POLISH_NEWMUSLIM=on (its chunk is not in the build without it). The text in the interface
// language: «اليوم {n}: {اسم الخطوة}» from the page's own words (../strings.ts `day`, the day's first item's title).
import type { Lang } from '../../../../../shared/api'
import type { Place } from '../../../daily/location'
import { dayTimes, ymdIn, type Ymd } from '../../../daily/prayer'
import { isLang } from '../../../i18n'
import type { PrayerPrefs } from '../../../v2/daily/store'
import { fill, num } from '../../../v2/daily/format'
import { PLAN_DAYS } from '../data'
import { NM_PATH } from '../route'
import { getState } from '../store'
import { NM } from '../strings'
import { dayName, reminderText } from './nm-premium-model'
import { loadRemind } from './nm-remind-prefs'
import { nmReminderAlerts, type NmAlert } from './nm-reminder'

/** The local date (no place: the phone's own day). */
const localYmd = (d: Date): Ymd => ({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() })

export function nmAlertsNow(place: Place | null, prefs: Pick<PrayerPrefs, 'method' | 'asr' | 'adjust'>, lang: string, now = new Date()): NmAlert[] {
  const L = (isLang(lang) ? lang : 'ar') as Lang
  const { plan } = getState()
  const text = reminderText(fill(NM[L].day, { n: num(plan.day, L) }), dayName(plan.day, L))
  return nmReminderAlerts({
    plan,
    lastSeen: plan.seen.includes(PLAN_DAYS),
    remind: loadRemind(),
    text,
    url: NM_PATH,
    now,
    today: place ? ymdIn(now, place.timeZone) : localYmd(now),
    asrAt: place ? (day) => dayTimes(place, day, { method: prefs.method as never, asr: prefs.asr as never, adjust: prefs.adjust }).asr.getTime() : undefined,
  })
}
