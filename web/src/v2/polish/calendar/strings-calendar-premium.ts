// «التقويم» in the premium design (relay/w1/topics/calendar-premium.md B16), behind VITE_POLISH_CALENDAR: its three new
// interface words, no more. Every other word on it is the classic screen's own (strings-today.ts, strings-fasting.ts,
// strings-devcal.ts), the home's (home/strings.ts: «الأيام البيض» and the occasions' names and their «بعد …») and the
// Ramadan page's («رمضان {y}»). Arabic and English written for it, short and calm (CLAUDE.md §11); the other eight here
// and the later languages in their packs (web/src/i18n/packs/<code>.json), machine-translated like the rest of the
// interface in the same work (CLAUDE.md §4).
import type { Lang } from '../../../../../shared/api'
import { withPacks } from '../../../i18n/pack-core'

const ar = {
  /** The lapis card's small word over today's date. */
  today: 'اليوم',
  /** The section of the next occasions, under the today card. */
  upcoming: 'القادم',
  /** The white days' row: «١٣–١٥ رجب» ({from} and {to} the days' numbers, {month} the Hijri month's name). */
  dayRange: '{from}–{to} {month}',
}
export type CalendarPremiumStrings = typeof ar

const en: CalendarPremiumStrings = { today: 'Today', upcoming: 'Coming up', dayRange: '{from}–{to} {month}' }
const ur: CalendarPremiumStrings = { today: 'آج', upcoming: 'آنے والے', dayRange: '{from}–{to} {month}' }
const id: CalendarPremiumStrings = { today: 'Hari ini', upcoming: 'Yang akan datang', dayRange: '{from}–{to} {month}' }
const ms: CalendarPremiumStrings = { today: 'Hari ini', upcoming: 'Akan datang', dayRange: '{from}–{to} {month}' }
const tr: CalendarPremiumStrings = { today: 'Bugün', upcoming: 'Yaklaşanlar', dayRange: '{from}–{to} {month}' }
const fr: CalendarPremiumStrings = { today: 'Aujourd’hui', upcoming: 'À venir', dayRange: 'du {from} au {to} {month}' }
const es: CalendarPremiumStrings = { today: 'Hoy', upcoming: 'Próximamente', dayRange: 'del {from} al {to} de {month}' }
const bn: CalendarPremiumStrings = { today: 'আজ', upcoming: 'আসন্ন', dayRange: '{from}–{to} {month}' }
const hi: CalendarPremiumStrings = { today: 'आज', upcoming: 'आने वाले', dayRange: '{from}–{to} {month}' }

export const CALENDAR_PREMIUM: Record<Lang, CalendarPremiumStrings> = withPacks<CalendarPremiumStrings>('web/src/v2/polish/calendar/strings-calendar-premium.ts#CALENDAR_PREMIUM', {
  ar,
  en,
  ur,
  id,
  ms,
  tr,
  fr,
  es,
  bn,
  hi,
})
