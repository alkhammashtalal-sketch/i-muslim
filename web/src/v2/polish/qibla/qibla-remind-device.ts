// «ذكّرني قبلها» (B20) on the phone: the next moments' alerts from the reader's switch and saved place, read by
// native/device.ts only in a build with VITE_POLISH_QIBLA=on (its chunk is not in the build without it). The words in the
// interface language, the time on the phone's clock as the card shows it.
import type { Lang } from '../../../../../shared/api'
import type { Place } from '../../../daily/location'
import { isLang } from '../../../i18n'
import { fill, timeOf } from '../../daily/format'
import { loadQiblaRemind } from './qibla-remind-prefs'
import { qiblaAlerts, type QiblaAlert } from './qibla-reminder'
import { toMinute } from './qibla-sun'
import { QIBLA_PREMIUM_TEXT } from './strings-qibla-premium'

/** The phone's own time zone. */
export const phoneZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export function qiblaAlertsNow(place: Place | null, lang: string, now = new Date()): QiblaAlert[] {
  const L = (isLang(lang) ? lang : 'ar') as Lang
  const P = QIBLA_PREMIUM_TEXT[L]
  const tz = phoneZone()
  return qiblaAlerts({
    on: loadQiblaRemind().on,
    now,
    place,
    text: { title: P.sunTitle, eve: (at) => fill(P.notifyEve, { time: timeOf(new Date(toMinute(at)), L, tz) }), ten: P.notifyTen },
  })
}
