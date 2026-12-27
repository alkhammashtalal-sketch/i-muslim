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
import { isFive, planAlerts, type PlanInput, type PlannedAlert } from '../bells'

/** The prayers are planned this many days ahead. */
export const FAR_DAYS = 30
const DAY_MS = 86_400_000

/** The prayers after the last one of `plan` (planAlerts of `input`), to FAR_DAYS from its now, in time order; none where
 *  the plan holds no prayer (their bells off, or no times there) or goes that far itself. */
export function farPrayers(plan: readonly PlannedAlert[], input: PlanInput): PlannedAlert[] {
  const end = input.now.getTime() + FAR_DAYS * DAY_MS
  const { place, method, asr, adjust, lang } = input
  const bells = input.bells.filter(isFive)
  const out: PlannedAlert[] = []
  for (let last = plan.reduce((m, a) => (isFive(a.kind) ? Math.max(m, a.at) : m), 0); last && last < end; ) {
    const next: PlannedAlert[] = planAlerts({ place, method, asr, adjust, lang, bells, ward: false, now: new Date(last), days: FAR_DAYS + 1 })
    out.push(...next.filter((a) => a.at <= end))
    last = next.at(-1)?.at ?? 0
  }
  return out
}
