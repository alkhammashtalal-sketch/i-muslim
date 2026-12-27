// Android only (CLAUDE.md §14; the review of 27 Dec, finding 2): the prayers of the days after the plan's own.
//
// The plan is the next 64 alerts on both phones (bells.ts), which is the iPhone's limit. The iPhone plans again in the
// background; Android has nothing that does, so what the last open planned is all that rings: with every reminder on by
// default the adhan of a phone left closed stopped after a week, while the suhoor, sixty days kept, rang on. So on
// Android the five prayers, and nothing else, go on to FAR_DAYS, planned by the same engine from the plan's last prayer.
//
// The room: Android keeps at most 500 alarms an app (AOSP AlarmManagerService, max_alarms_per_uid) and refuses the next
// with an exception. At their most: the plan's other alerts (29 beside 35 prayers), the five prayers of 30 days (150,
// each the plugin's notification or the adhan service's alarm), the nearest prayers' guards (AdhanGuardRules.AHEAD, 40),
// the goals' (goal-device.ts, 150), the suhoor's (14 days, its reads, a snooze) and the widgets' one: under 400.
//
// And the adhan never ends in silence: one quiet notification before the last of these prayers says to open the app
// (renewNotice). An open plans everything again and moves it on, so who opens the app within the month never sees it.
import { dayTimes, ymdIn } from '../../daily/prayer'
import { pushMessage } from '../../daily/notify-text'
import type { Lang } from '../../../../shared/api'
import { addDays, isFive, planAlerts, type PlanInput, type PlannedAlert } from '../bells'
import { WIDGET_STRINGS } from '../widget-strings'

/** The prayers are planned this many days ahead. */
export const FAR_DAYS = 30
const DAY_MS = 86_400_000

/** The last of the five prayers in a plan (ms), or 0. */
const lastPrayer = (plan: readonly PlannedAlert[]) => plan.reduce((m, a) => (isFive(a.kind) ? Math.max(m, a.at) : m), 0)

/** The prayers after the last one of `plan` (planAlerts of `input`), to FAR_DAYS from its now, in time order; none where
 *  the plan holds no prayer (their bells off, or no times there) or goes that far itself. */
export function farPrayers(plan: readonly PlannedAlert[], input: PlanInput): PlannedAlert[] {
  const end = input.now.getTime() + FAR_DAYS * DAY_MS
  const { place, method, asr, adjust, lang } = input
  const bells = input.bells.filter(isFive)
  const out: PlannedAlert[] = []
  for (let last = lastPrayer(plan); last && last < end; ) {
    const next: PlannedAlert[] = planAlerts({ place, method, asr, adjust, lang, bells, ward: false, now: new Date(last), days: FAR_DAYS + 1 })
    out.push(...next.filter((a) => a.at <= end))
    last = next.at(-1)?.at ?? 0
  }
  return out
}

/** The notice's own id, one for good (each plan moves it): past every alert's range, beside the test's (notify.ts TEST_ID). */
export const RENEW_ID = 2_000_000_285
export type RenewNotice = { id: number; at: number; kind: 'renew'; title: string; body: string; url: string }

/** «افتح التطبيق لتحديث المواقيت» (the widgets' own words), once, on the last late morning before the last prayer of
 *  `prayers` (the plan with farPrayers after it); null where none of the five is planned. An hour and a quarter before Dhuhr:
 *  daylight, and more than an hour from every adhan, for a month closed puts the app where Android 10 and 11 allow it one
 *  alarm an hour. Half way from Dhuhr to Asr, as it was first, held Asr back up to an hour in the northern winter. */
export function renewNotice(prayers: readonly PlannedAlert[], input: PlanInput): RenewNotice | null {
  const last = lastPrayer(prayers)
  if (!last) return null
  const { place, method, asr, adjust, lang } = input
  const today = ymdIn(new Date(last), place.timeZone)
  const at = [0, -1]
    .map((k) => dayTimes(place, addDays(today, k), { method, asr, adjust }))
    .map((t) => t.dhuhr.getTime() - 75 * 60_000)
    .find((t) => t < last)
  if (at === undefined || at <= input.now.getTime()) return null
  return { id: RENEW_ID, at: Math.round(at), kind: 'renew', title: pushMessage(lang, 'fajr').title, body: (WIDGET_STRINGS[lang as Lang] ?? WIDGET_STRINGS.ar).openApp, url: '/today/times' }
}
