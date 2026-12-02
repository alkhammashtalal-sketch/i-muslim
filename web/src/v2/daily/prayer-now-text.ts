// The short line of the prayer state (add-on 0072-add271 §4), the same words on the home's line and card and in the
// iOS widgets' file: «وقت الفجر حتى ٦:٤٠ ص», «لا صلاة مفروضة الآن» (sunrise → Dhuhr), «مضى منتصف الليل» (midnight →
// Fajr). From the one source's state (web/src/daily/prayer-window.ts), with the times as the app writes them.
import type { Lang } from '../../../../shared/api'
import type { PrayerWindow } from '../../daily/prayer-window'
import { fill, timeOf } from './format'
import { TODAY } from './strings-today'

// Asr and Isha are never said to «end» (go.md §1): their chosen time, and Asr's time of necessity until Maghrib, so
// whoever has not prayed yet never reads that the time is gone (docs/prayer-windows.md).
export function nowShortText(w: Pick<PrayerWindow, 'current' | 'currentEndsAt' | 'endReason' | 'period'>, lang: Lang, timeZone: string, prayerName?: (n: NonNullable<PrayerWindow['current']>) => string): string {
  const s = TODAY[lang]
  if (w.current) {
    const p = prayerName ? prayerName(w.current) : s.prayers[w.current]
    const t = timeOf(w.currentEndsAt!, lang, timeZone)
    if (w.current === 'asr') return fill(s.asrShort, { p, t })
    if (w.current === 'isha' && w.endReason === 'midnight') return fill(s.ishaShort, { p, t })
    return fill(s.nowShort, { p, t })
  }
  return w.period === 'after_midnight' ? s.afterMidnightShort : s.afterSunriseShort
}
