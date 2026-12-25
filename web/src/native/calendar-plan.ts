// The premium calendar's alerts in the one plan of local notifications (B16, relay/w1/topics/calendar-premium.md add-on
// 19:10 §7, and the coordinator's rule of 15 Dec for B16, B17 and B18, until Talal decides), read only in a build with
// VITE_POLISH_CALENDAR=on (native/notify.ts loads this module lazily behind the flag; off, nothing here is in the build).
//   The new alerts: the person's occasions (my-calendar.ts), the evening reminder before a day they intend to fast and
//   that day's suhoor (suhoor.ts days), and the seasons' five reminders (reminders.ts SEASON_IDS).
//   The 64 (iOS keeps 64 pending at most):
//     (a) the plan without them (bells.ts planAlerts) is made first, exactly as before, and every adhan alert in it
//         (goal-budget.ts isBell) stays, unchanged, whatever its day;
//     (b) a new alert of the next CALENDAR_DAYS takes, nearest first, the place of the plan's farthest alert that is not
//         an adhan's, never a bell's;
//     (b2) but the suhoor of a day intended, which came to nobody whose bells fill the 64 by themselves (the coordinator, 25 Dec):
//         with no place free it takes the farthest adhan's, when that one is BELL_GIVES_DAYS or more from now; one place for a
//         day intended, BELL_GIVES_MAX in all; never a nearer adhan's, nor another alert's (the sunrise's among them) while such an
//         adhan is there. That adhan is of the plan's last: the app plans again at every open, so it is back once the day has
//         passed, days before it is due. Where the plan has no adhan that far (the adhan of the week and the iqama fill the 64),
//         (b) as for the others. The suhoor of Ramadan, of a Monday, a Thursday or a white day is none of this: it is the plan's
//         own (goal-budget.ts);
//     (c) never more than 64.
//   The same arbiter as B18's (v2/polish/mosques/leave-plan.ts planWithLeave), so the three can share one later.
import { addDays, alertId, DAY_SLOTS, IOS_PENDING_LIMIT, planAlerts, type PlanInput, type PlannedAlert } from './bells'
import { isBell } from './goal-budget'
import { dayTimes, ymdIn } from '../daily/prayer'
import { anyExtraOn, intendedReminder, remindersOfDay, seasonsOnly, stillToSay, withoutSeasons, SEASON_KIND } from './reminders'
import { anyEventAlert, eventAlertsOfDay, type MyEvents } from './my-calendar'
import { SEASON_REMINDER_TEXT } from './season-reminder-strings'
import type { SuhoorAlert } from './suhoor'

/** The new alerts are planned this many days ahead (an occasion's «a week before» reminder included). */
export const CALENDAR_DAYS = 8
/** The adhan that gives its place to the suhoor of a day intended: this many days from now at least, and this many in all. */
export const BELL_GIVES_DAYS = 7
export const BELL_GIVES_MAX = 3
const DAY_MS = 86_400_000
const byTime = (a: { at: number; id: number }, b: { at: number; id: number }) => a.at - b.at || a.id - b.id

export type CalendarInput = {
  events?: MyEvents
  eventWords?: { day: string; dayBefore: string; weekBefore: string }
  intended?: readonly string[]
  /** The suhoor's notifications of the days intended (suhoor.ts suhoorAlerts, `intended`), where it is not an alarm. */
  suhoor?: readonly SuhoorAlert[]
}

/** Every new alert after `now` of the next CALENDAR_DAYS days, in time order (the arbiter below keeps what fits). */
export function calendarAlerts(input: PlanInput, cal: CalendarInput): PlannedAlert[] {
  const now = input.now.getTime()
  const offset = input.hijriOffset ?? 0
  const seasons = input.extra && anyExtraOn(seasonsOnly(input.extra)) ? seasonsOnly(input.extra) : undefined
  const base = input.extra ? withoutSeasons(input.extra) : undefined
  const events = anyEventAlert(cal.events) && cal.eventWords ? cal.events : undefined
  const intended = cal.intended?.length ? cal.intended : undefined
  const out: PlannedAlert[] = (cal.suhoor ?? []).filter((a) => a.at > now).map((a) => ({ id: a.id, at: a.at, kind: a.kind, title: a.title, body: a.body, url: a.url }))
  if (seasons || events || intended) {
    const today = ymdIn(input.now, input.place.timeZone)
    for (let k = -1; k < CALENDAR_DAYS; k++) {
      const day = addDays(today, k)
      const t = dayTimes(input.place, day, { method: input.method, asr: input.asr, adjust: input.adjust })
      const said = seasons ? remindersOfDay(day, t, seasons, input.lang, offset, input.reminderHadiths, SEASON_REMINDER_TEXT, input.eids) : []
      for (const r of stillToSay(said, day, now, input.eidLate)) out.push({ id: alertId(day, r.kind), ...r })
      // the evening before a day intended: when that evening says no other fasting reminder (the plan's or a season's)
      if (intended) {
        const planned = base && anyExtraOn(base) ? remindersOfDay(day, t, base, input.lang, offset, input.reminderHadiths, undefined, input.eids) : []
        if (![...said, ...planned].some((r) => r.kind === 'fastBid' || r.kind === 'fastMonThu' || r.kind === SEASON_KIND)) {
          const r = intendedReminder(day, t, input.extra, input.lang, offset, intended, SEASON_REMINDER_TEXT, input.eids)
          if (r && r.at > now) out.push({ id: alertId(day, r.kind), ...r })
        }
      }
      if (events) for (const a of eventAlertsOfDay(day, input.place.timeZone, events, offset, cal.eventWords!)) if (a.at > now) out.push(a)
    }
  }
  return out.sort(byTime)
}

/** Never given up for a new alert: every adhan alert (goal-budget.ts isBell) and «منبّه السحور» of the plan before. */
const kept = (a: PlannedAlert) => isBell(a.kind) || a.kind === 'suhoor'
/** (b2) The adhans of `base` that give their places to the suhoor of the days intended (`nights`, nearest first), the farthest first, and
 *  the nights that have a place so: a free one, or theirs. */
function givePlaces(base: readonly PlannedAlert[], nights: readonly PlannedAlert[], cap: number, now: number): { gone: Set<PlannedAlert>; placed: PlannedAlert[] } {
  const free = Math.max(0, cap - base.length)
  const need = Math.min(Math.max(0, nights.length - free), BELL_GIVES_MAX)
  const far = base.filter((a) => isBell(a.kind) && a.kind !== 'sunrise' && a.at >= now + BELL_GIVES_DAYS * DAY_MS).sort((a, b) => byTime(b, a))
  const gone = new Set(far.slice(0, need))
  return { gone, placed: nights.slice(0, free + gone.size) }
}
/** The arbiter: every adhan and suhoor alert of `base` stays, but for the farthest adhans of (b2); the new alerts of the window,
 *  nearest first, then `base`'s others by time, until `limit` (never under the kept alerts' own number). With no new alert,
 *  `base` unchanged. */
export function arbitrate(base: readonly PlannedAlert[], extra: readonly PlannedAlert[], now: number, limit = IOS_PENDING_LIMIT, windowDays = CALENDAR_DAYS): PlannedAlert[] {
  const end = now + windowDays * DAY_MS
  const fresh = extra.filter((a) => a.at > now && a.at <= end)
  if (!fresh.length) return [...base]
  const cap = Math.max(0, Math.min(limit, IOS_PENDING_LIMIT))
  const { gone, placed } = givePlaces(base, fresh.filter((a) => a.kind === 'suhoor'), cap, now)
  const adhan = [...base.filter((a) => kept(a) && !gone.has(a)), ...placed]
  const taken = new Set<PlannedAlert>(adhan)
  const ids = new Set(adhan.map((a) => a.id))
  for (const tier of [fresh, base.filter((a) => !kept(a))])
    for (const a of tier) {
      if (taken.size >= Math.max(cap, adhan.length)) break
      if (ids.has(a.id)) continue
      taken.add(a)
      ids.add(a.id)
    }
  return [...taken].sort(byTime)
}

/** The civil day an alert of a day's slot belongs to (bells.ts alertId: the day's number × DAY_SLOTS + the kind's). */
const nightOf = (id: number) => Math.floor((id - 1) / DAY_SLOTS)
const VOLUNTARY = new Set(['fastBid', 'fastMonThu'])

/** The settings' plan with the calendar's new alerts, in one budget of at most 64. One fasting reminder an evening
 *  (review of 15 Dec): on a night a season's reminder is planned, the base's Monday-Thursday or white days' reminder of
 *  that night gives way to it (not an adhan, so the rule allows it), and its place goes to the next alert. */
//  `base` is the plan the arbiter before it made (notify.ts reschedule: B18's planWithLeave), planAlerts' own by default.
export function planWithCalendar(input: PlanInput, cal: CalendarInput, base: readonly PlannedAlert[] = planAlerts(input)): PlannedAlert[] {
  const extra = calendarAlerts(input, cal)
  const now = input.now.getTime()
  const limit = input.limit ?? IOS_PENDING_LIMIT
  const first = arbitrate(base, extra, now, limit)
  const seasonNights = new Set(first.filter((a) => a.kind === SEASON_KIND).map((a) => nightOf(a.id)))
  if (!seasonNights.size) return first
  const rest = base.filter((a) => !(VOLUNTARY.has(a.kind) && seasonNights.has(nightOf(a.id))))
  return rest.length === base.length ? first : arbitrate(rest, extra, now, limit)
}
