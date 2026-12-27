// iPhone only (CLAUDE.md §14; the review of 27 Dec, finding 2): the prayers of the days after the plan's own.
//
// The system keeps 64 alerts waiting (bells.ts), a week of a person's reminders, and only the page planned the next: a phone
// whose app was not opened for a week called no adhan before iOS 26, or with the alarms refused, and in Ramadan no suhoor. So
// each plan hands the native side what follows it, whole, to LATER_DAYS: the five prayers and the suhoor's notifications,
// nothing else. The background refresh, and «صليت» under a prayer, put the nearest of them into the room that the alerts
// gone by have left (AlertPlan.swift moonNow; SuhoorPlanCore.swift moonPlan and laterCap). Each keeps the id of its day and
// kind, so none comes twice, and the next plan of the page replaces the list and everything pending, as ever.
// `globals`, `ramadan`: as the fasting alerts' (fasting-moon.ts); a prayer is right under every offset.
// Pure: worker/test/closed-phone-1227.test.ts. Android's own: android/far-prayers.ts.
import { isFive, planAlerts, type PlanInput } from './bells'
import type { MoonItem } from './fasting-moon'
import { GLOBAL_OFFSETS, type SuhoorAlert } from './suhoor'

/** As far as the times the widgets' file keeps, which the alarms of iOS 26 are set from. */
export const LATER_DAYS = 60
const DAY_MS = 86_400_000

/** What follows the plan of `input`, in time order: the prayers whose bell is on, planned by the same engine, and the days of
 *  `suhoor`, but those pending from it (`shown`: the ids handed over with it). From now on, not from the plan's last: a goal may
 *  have taken the place of a prayer a week away, and it is the first to come back into the room. */
export function laterAlerts(input: PlanInput, suhoor: readonly SuhoorAlert[], shown: ReadonlySet<number>): MoonItem[] {
  const now = input.now.getTime()
  const end = now + LATER_DAYS * DAY_MS
  const { place, method, asr, adjust, lang } = input
  const bells = input.bells.filter(isFive)
  const every = [...GLOBAL_OFFSETS]
  const out: MoonItem[] = []
  for (let last = now; last && last < end; ) {
    const next = planAlerts({ place, method, asr, adjust, lang, bells, ward: false, now: new Date(last) })
    for (const alert of next) if (alert.at <= end && !shown.has(alert.id)) out.push({ alert, globals: every })
    last = next.at(-1)?.at ?? 0
  }
  for (const a of suhoor) if (a.at > now && a.at <= end && !shown.has(a.id)) out.push({ alert: a, globals: a.globals ?? every, ...(a.ramadan ? { ramadan: true as const } : {}) })
  return out.sort((x, y) => x.alert.at - y.alert.at)
}
