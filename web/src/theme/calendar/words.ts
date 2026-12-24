// The words of the calendar's «القادم», as the ornate page writes them in its own rows (polish/calendar/CalendarPremium.tsx
// MineRow and UpcomingRow, which stay as they are: the build without «حبر» is the same to the byte).
import type { Lang } from '../../../../shared/api'
import { fill, gregorianText, hijriWritten, num, plural } from '../../v2/daily/format'
import { HOME } from '../../v2/home/strings'
import { RAMADAN } from '../../v2/daily/ramadan/strings-ramadan'
import type { Upcoming } from '../../v2/polish/calendar/cal-premium-model'
import { CALENDAR_PREMIUM } from '../../v2/polish/calendar/strings-calendar-premium'

const DAY = 86_400_000
const capital = (x: string) => x.charAt(0).toLocaleUpperCase() + x.slice(1)

/** «اليوم», «غدًا» or «بعد ٩ أيام». */
export function whenOf(days: number, lang: Lang): string {
  const occ = HOME[lang].occ
  return days <= 0 ? capital(occ.today) : days === 1 ? capital(occ.tomorrow) : plural(occ.days, days, lang)
}
/** «الثلاثاء ٢٩ ديسمبر ٢٠٢٦». */
export const longDate = (d: Date, lang: Lang) => gregorianText(d, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
/** A row of «القادم»: its name, the line under it, and the day whose moon stands beside it. */
export function upcomingWords(u: Upcoming, offset: number, lang: Lang): { name: string; sub: string; at: Date } {
  const occ = HOME[lang].occ
  const at = u.kind === 'white' ? u.from : u.first
  const name = u.kind === 'white' ? occ.names.white_days : u.kind === 'ramadan' ? fill(RAMADAN[lang].yearTitle, { y: num(u.year, lang) }) : occ.names[u.key]
  const sub =
    u.kind === 'white'
      ? fill(CALENDAR_PREMIUM[lang].dayRange, { from: num(13, lang), to: num(15, lang), month: hijriWritten(new Date(u.from.getTime() + offset * DAY), lang, { month: 'long' }) ?? '' })
      : longDate(u.first, lang)
  return { name, sub, at }
}
