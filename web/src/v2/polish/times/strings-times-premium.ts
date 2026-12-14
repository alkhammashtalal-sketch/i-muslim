// The premium times, month and Ramadan screens (relay/w1/topics/times-premium.md B12), behind VITE_POLISH_TIMES: their
// four new interface words, no more. Every other word on them is the screens' own (strings-today.ts, strings-prayer-now.ts,
// strings-month.ts, strings-ramadan.ts), every time and countdown the existing functions'. Arabic and English written
// for them, short and calm (CLAUDE.md §11); the other eight here and the later languages in their packs
// (web/src/i18n/packs/<code>.json), machine-translated like the rest of the interface in the same work (CLAUDE.md §4).
import type { Lang } from '../../../../../shared/api'
import { withPacks } from '../../../i18n/pack-core'

const ar = {
  /** Ramadan's switch: the default view (the day, the date, the end of suhoor, iftar, Isha). */
  suhoorIftar: 'السحور والإفطار',
  /** Ramadan's switch: the whole table. */
  allTimes: 'كل المواقيت',
  /** The lapis card to the month's table: «مواقيت ديسمبر». */
  monthCard: 'مواقيت {m}',
  /** The section over it. */
  wholeMonth: 'الشهر كاملًا',
}
export type TimesPremiumStrings = typeof ar

const en: TimesPremiumStrings = { suhoorIftar: 'Suhoor and iftar', allTimes: 'All times', monthCard: '{m} prayer times', wholeMonth: 'The whole month' }
const ur: TimesPremiumStrings = { suhoorIftar: 'سحری اور افطار', allTimes: 'تمام اوقات', monthCard: '{m} کے اوقاتِ نماز', wholeMonth: 'پورا مہینہ' }
const id: TimesPremiumStrings = { suhoorIftar: 'Sahur dan berbuka', allTimes: 'Semua waktu', monthCard: 'Jadwal salat {m}', wholeMonth: 'Sebulan penuh' }
const ms: TimesPremiumStrings = { suhoorIftar: 'Sahur dan berbuka', allTimes: 'Semua waktu', monthCard: 'Waktu solat {m}', wholeMonth: 'Sebulan penuh' }
const tr: TimesPremiumStrings = { suhoorIftar: 'Sahur ve iftar', allTimes: 'Tüm vakitler', monthCard: '{m} namaz vakitleri', wholeMonth: 'Bütün ay' }
const fr: TimesPremiumStrings = { suhoorIftar: 'Suhoor et iftar', allTimes: 'Tous les horaires', monthCard: 'Horaires de prière — {m}', wholeMonth: 'Le mois entier' }
const es: TimesPremiumStrings = { suhoorIftar: 'Suhur e iftar', allTimes: 'Todos los horarios', monthCard: 'Horarios de oración — {m}', wholeMonth: 'El mes completo' }
const bn: TimesPremiumStrings = { suhoorIftar: 'সাহরি ও ইফতার', allTimes: 'সব সময়সূচি', monthCard: '{m} মাসের নামাজের সময়', wholeMonth: 'পুরো মাস' }
const hi: TimesPremiumStrings = { suhoorIftar: 'सहरी और इफ़्तार', allTimes: 'सभी समय', monthCard: '{m} के नमाज़ के समय', wholeMonth: 'पूरा महीना' }

export const TIMES_PREMIUM: Record<Lang, TimesPremiumStrings> = withPacks<TimesPremiumStrings>('web/src/v2/polish/times/strings-times-premium.ts#TIMES_PREMIUM', {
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
