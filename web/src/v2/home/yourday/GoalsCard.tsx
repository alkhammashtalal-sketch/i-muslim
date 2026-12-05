// «أهدافي» as a card of «يومك», in the iPhone and Android app (add-on 0072-add286 §5: the way to a goal's reminder plain
// from home; on build 40 its one way was the «أهدافي» tile, folded behind «كل الاختصارات», then a bare bell). It says
// that reminders are there, for any goal or anything, and opens «أهدافي». Loaded lazily by YourDay.tsx, with its words
// (goal-reminder-strings.ts, the reminder's own chunk): nothing of it before the first screen, nothing on the web.
// After «شاركهم الأجر» by default (model.ts), under the locked first screen.
import { useI18n } from '../../../i18n'
import { IcTarget } from '../../daily/icons'
import { TODAY } from '../../daily/strings-today'
import { GOAL_REMINDER_TEXT } from '../../daily/goal-reminder-strings'
import { CompactCard, useCardView } from './Card'

export default function GoalsCard() {
  const { lang } = useI18n()
  const v = useCardView()
  return (
    <CompactCard seal={<IcTarget />} title={TODAY[lang].tools.goals} line={GOAL_REMINDER_TEXT[lang].homeLine} href="/today/goals" large={!!v && !v.compact} testId="yd-goals" />
  )
}
