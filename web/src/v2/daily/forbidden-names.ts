// The four times in which voluntary prayer is not prayed, by name and in the order of the fatwa the screens show with them
// (Ibn Baz 10693, data/fatwas.json: «أولها: بعد طلوع الفجر إلى طلوع الشمس»), for the three drawings of the times screen
// (PrayerTimes.tsx, polish/times/TimesPremium.tsx, theme/times/TimesInk.tsx). The first was missing: whoever read the list
// took it that voluntary prayer is prayed after Fajr (the council's sharia critic, 25 December 2026). No word is new: its
// name is the memorising plan's own «بعد {prayer}» (wird/strings.ts), written in every language of the app.
import type { Lang } from '../../../../shared/api'
import { WIRD } from '../wird/strings'
import { fill } from './format'
import { TODAY } from './strings-today'

export function forbiddenNames(lang: Lang): [afterFajr: string, afterSunrise: string, beforeZawal: string, afterAsr: string] {
  const s = TODAY[lang]
  return [fill(WIRD[lang].afterPrayer, { prayer: s.prayers.fajr }), s.afterSunrise, s.beforeZawal, s.afterAsr]
}
