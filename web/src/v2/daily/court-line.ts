// The calendar's own line that the announcement decides, not the calculation. In the Kingdom it is the Supreme Court's; to
// one who lives elsewhere, their own country's (the council's fifth decision, 24 December; Ibn Baz: the Muslim fasts with the
// people of the country they are in, binbaz.org.sa/fatwas/18470). By the saved place's time zone, else the phone's.
import type { Lang } from '../../../../shared/api'
import { deviceZone, savedPlace } from '../../daily/location'
import { TODAY } from './strings-today'

export const courtLine = (lang: Lang, zone: string | null = savedPlace()?.timeZone ?? deviceZone()): string => {
  const s = TODAY[lang] ?? TODAY.en
  return zone === 'Asia/Riyadh' ? s.courtLine : s.countryLine
}
