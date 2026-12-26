// The four times in which voluntary prayer is not prayed, by name and in the order of the fatwa the screens show with them
// (Ibn Baz 10693, data/fatwas.json: «أولها: بعد طلوع الفجر إلى طلوع الشمس»), for the three drawings of the times screen
// (PrayerTimes.tsx, polish/times/TimesPremium.tsx, theme/times/TimesInk.tsx). The first was missing: whoever read the list
// took it that voluntary prayer is prayed after Fajr (the council's sharia critic, 25 December 2026). Its name
// is the memorising plan's own «بعد {prayer}» (wird/strings.ts), written in every language of the app; but the time is from the dawn, and
// not from the prayer: the six languages whose words said «after the prayer of Fajr» have a name of their own here
// (relay/w1/0072-review-queue/review-ink-1226.md, 7; docs/SHARIA_REVIEW_QUEUE.md, 8).
import type { Lang } from '../../../../shared/api'
import { WIRD } from '../wird/strings'
import { fill } from './format'
import { TODAY } from './strings-today'

const FROM_DAWN: Partial<Record<Lang, string>> = {
  ru: 'После наступления Фаджра',
  bs: 'Od nastupanja sabahskog vremena',
  az: 'Sübh vaxtı girdikdən sonra',
  ml: 'ഫജ്ർ സമയമായ ശേഷം',
  ta: 'ஃபஜ்ர் நேரம் தொடங்கிய பின்',
  zh: '晨礼时间开始后',
}

export function forbiddenNames(lang: Lang): [afterFajr: string, afterSunrise: string, beforeZawal: string, afterAsr: string] {
  const s = TODAY[lang]
  return [FROM_DAWN[lang] ?? fill(WIRD[lang].afterPrayer, { prayer: s.prayers.fajr }), s.afterSunrise, s.beforeZawal, s.afterAsr]
}
