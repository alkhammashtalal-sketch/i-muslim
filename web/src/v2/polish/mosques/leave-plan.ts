// «نبّهني وقت الخروج» and the Friday reminder's mosque (relay/w1/topics/mosques-premium.md, addendum 14 Dec 18:40 items 4
// and 5), in the one plan of local notifications (native/bells.ts planAlerts), read only in a build with
// VITE_POLISH_MOSQUES=on (native/notify.ts loads this module lazily behind the switch; off, nothing here is in the build).
//   - A leave alert: for «مسجدي» only, at adhan − walk − margin for each prayer chosen (all five by default), its words
//     «حان وقت الخروج إلى <المسجد> · نحو <ن> دقائق مشيًا» and the virtue's lines (virtue.ts, the REMINDER_VIRTUE pattern).
//     The walk is worked out here, on the phone, from the saved coordinates (mosques-model.ts walkMinutes); nothing is sent.
//     From yesterday's times (a late Isha's leave can fall before midnight, a Fajr's after it), as planAlerts does.
//   - None when «مسجدي» is not saved (cancelling it cancels them), when the switch is off, or when the place has moved
//     farther than LEAVE_FAR_M from the mosque (a change of place far away cancels them; they come back near it).
//   - The 64 (iOS keeps 64 pending at most; «لا يُسقط أي أذان», the review of 15 Dec): the plan without the leave alerts
//     is made first, exactly as before, and every adhan alert in it (goal-budget.ts isBell) stays, unchanged, whatever
//     its day. The slots the adhan alerts leave go to the leave alerts of the next LEAVE_DAYS, nearest first, then to the
//     plan's other alerts by time. When the adhan alerts fill the 64, no leave alert is planned; none beyond LEAVE_DAYS.
//   - The Friday reminder (reminders.ts, «friday»), when it is on and «جامع الجمعة» is saved near: its first line is
//     followed by «جامع الجمعة: <الاسم> · نحو <ن> دقائق مشيًا».
// Ids: a range of their own (LEAVE_ID_BASE, as the occasions' eventAlertId), the day's number × 5 + the prayer, so an
// alert keeps its id from one plan to the next and never meets a bell's (bells.ts alertId, about 7e5 now, whatever the
// number of kinds), an occasion's (1.2e9), a goal's (1.5e9) or the test alert's (2e9).
import { addDays, IOS_PENDING_LIMIT, planAlerts, PLAN_DAYS, type LeaveKind, type PlanInput, type PlannedAlert } from '../../../native/bells'
import { isBell } from '../../../native/goal-budget'
import { dayTimes, ymdIn, type DayTimes, type Ymd } from '../../../daily/prayer'
import { distanceM } from '../../../daily/mosques'
import type { MosquePrefs, PrayerOfFive, SavedMosque } from '../../../daily/saved-mosques'
import { TODAY } from '../../daily/strings-today'
import { fill, plural } from '../../daily/format'
import type { Lang } from '../../../../../shared/api'
import { isLang } from '../../../i18n'
import { LEAVE_FAR_M, walkMinutes } from './mosques-model'
import { MOSQUES_PREMIUM_TEXT } from './strings-mosques-premium'
import { virtueLines } from './virtue'

export type { LeaveKind }
export const LEAVE_KINDS: readonly LeaveKind[] = ['leaveFajr', 'leaveDhuhr', 'leaveAsr', 'leaveMaghrib', 'leaveIsha']
export const LEAVE_PRAYER: Record<LeaveKind, PrayerOfFive> = { leaveFajr: 'fajr', leaveDhuhr: 'dhuhr', leaveAsr: 'asr', leaveMaghrib: 'maghrib', leaveIsha: 'isha' }
export const isLeaveKind = (k: unknown): k is LeaveKind => (LEAVE_KINDS as readonly unknown[]).includes(k)
/** The leave alerts are kept before the other optional alerts for this many days ahead. */
export const LEAVE_DAYS = 3
/** Where a leave alert leads. */
export const MOSQUES_URL = '/today/mosques'
const DAY_MS = 86_400_000

/** The leave alerts' ids: their own range, under the occasions' (my-calendar.ts EVENT_ID_BASE 1.2e9) and far above the
 *  settings' (bells.ts alertId). The day's number × 5 + the prayer: one id a day for each, until about 2547. */
export const LEAVE_ID_BASE = 1_100_000_000
export const LEAVE_ID_END = 1_200_000_000
const dayNumber = (d: Ymd) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / DAY_MS)
export const leaveId = (day: Ymd, k: LeaveKind) => LEAVE_ID_BASE + dayNumber(day) * LEAVE_KINDS.length + LEAVE_KINDS.indexOf(k)
export const isLeaveId = (id: number) => id >= LEAVE_ID_BASE && id < LEAVE_ID_END

const langOf = (lang: string): Lang => (isLang(lang) ? (lang as Lang) : 'ar')
/** A saved mosque's name as the screen writes it: its own, «مسجد · <street>», or «مسجد». */
export const mosqueName = (m: Pick<SavedMosque, 'name' | 'street'>, lang: string) => {
  const s = TODAY[langOf(lang)]
  return m.name ?? (m.street ? `${s.unnamedMosque} · ${m.street}` : s.unnamedMosque)
}
/** «نحو ٤ دقائق مشيًا» for a distance, in the language. */
export const walkText = (metres: number, lang: string) => {
  const L = langOf(lang)
  return fill(MOSQUES_PREMIUM_TEXT[L].walk, { d: plural(TODAY[L].minutes, walkMinutes(metres), L) })
}

/** «مسجدي» when its alerts are to be planned from `place`: saved, the switch on, a prayer chosen, and near. */
export function leaveMosque(m: MosquePrefs | undefined, place: { lat: number; lng: number } | null | undefined): SavedMosque | null {
  if (!m?.leave.on || !m.mine || !m.leave.prayers.length || !place) return null
  return distanceM(place, m.mine) <= LEAVE_FAR_M ? m.mine : null
}

type LeaveInput = Pick<PlanInput, 'place' | 'method' | 'asr' | 'adjust' | 'lang' | 'now' | 'days'> & { mosque?: MosquePrefs; times?: (day: Ymd) => Pick<DayTimes, PrayerOfFive> }

/** The leave alerts after `now`, every one of the window, in time order (the budget below keeps what fits). */
export function leaveAlerts(input: LeaveInput): PlannedAlert[] {
  const mine = leaveMosque(input.mosque, input.place)
  if (!mine) return []
  const m = input.mosque!
  const metres = distanceM(input.place, mine)
  const walk = walkMinutes(metres)
  const L = langOf(input.lang)
  const s = TODAY[L]
  const body = [fill(MOSQUES_PREMIUM_TEXT[L].notifyLeave, { m: mosqueName(mine, L), d: plural(s.minutes, walk, L) }), ...virtueLines(L)].join('\n')
  const now = input.now.getTime()
  const days = Math.max(1, Math.min(input.days ?? PLAN_DAYS, PLAN_DAYS))
  const today = ymdIn(input.now, input.place.timeZone)
  const times = input.times ?? ((d: Ymd) => dayTimes(input.place, d, { method: input.method, asr: input.asr, adjust: input.adjust }))
  const out: PlannedAlert[] = []
  for (let k = -1; k < days; k++) {
    const day = addDays(today, k)
    const t = times(day)
    for (const kind of LEAVE_KINDS) {
      const p = LEAVE_PRAYER[kind]
      if (!m.leave.prayers.includes(p)) continue
      const at = t[p].getTime() - (walk + m.leave.min) * 60_000
      if (!Number.isFinite(at) || at <= now) continue
      out.push({ id: leaveId(day, kind), at, kind, title: s.prayers[p], body, url: MOSQUES_URL })
    }
  }
  return out.sort((a, b) => a.at - b.at)
}

/** The Friday reminder's added line, when «جامع الجمعة» is saved and near: «جامع الجمعة: … · نحو … مشيًا». */
export function jumuaLine(m: MosquePrefs | undefined, place: { lat: number; lng: number } | null | undefined, lang: string): string | null {
  if (!m?.jumua || !place) return null
  const metres = distanceM(place, m.jumua)
  if (metres > LEAVE_FAR_M) return null
  const L = langOf(lang)
  return fill(MOSQUES_PREMIUM_TEXT[L].notifyJumua, { m: mosqueName(m.jumua, L), d: plural(TODAY[L].minutes, walkMinutes(metres), L) })
}

/** The settings' plan (planAlerts) with the leave alerts and the Friday mosque's line, in one budget of at most 64. With
 *  neither, planAlerts' own plan unchanged. */
//  `prior`: the plan to fit into (notify.ts reschedule: the settings' plan with the suhoor and the goals already budgeted,
//  goal-budget.ts budgetPlan; its `limit` the 64 less the goals); planAlerts' own by default. Its adhan and suhoor alerts
//  all stay (the chain review of 15 Dec).
export function planWithLeave(input: PlanInput, mosque: MosquePrefs | undefined, times?: LeaveInput['times'], prior?: readonly PlannedAlert[]): PlannedAlert[] {
  const base0 = prior ? [...prior] : planAlerts(input)
  const line = jumuaLine(mosque, input.place, input.lang)
  const base = line
    ? base0.map((a) => {
        if (a.kind !== 'friday') return a
        const [first, ...rest] = a.body.split('\n')
        return { ...a, body: [first, line, ...rest].join('\n') }
      })
    : base0
  const leave = leaveAlerts({ ...input, mosque, times })
  if (!leave.length) return base
  const limit = Math.max(0, Math.min(input.limit ?? IOS_PENDING_LIMIT, IOS_PENDING_LIMIT))
  const now = input.now.getTime()
  const leaveEnd = now + LEAVE_DAYS * DAY_MS
  const byTime = (a: PlannedAlert, b: PlannedAlert) => a.at - b.at || a.id - b.id
  // every adhan and suhoor alert of the plan, whatever its day; then the leave alerts, nearest first; then the plan's
  // others by time
  const keep = (a: PlannedAlert) => isBell(a.kind) || a.kind === 'suhoor'
  const adhan = base.filter(keep)
  const taken = new Set<PlannedAlert>(adhan)
  for (const tier of [leave.filter((a) => a.at <= leaveEnd), base.filter((a) => !keep(a))])
    for (const a of tier) {
      if (taken.size >= Math.max(limit, adhan.length)) break
      taken.add(a)
    }
  return [...taken].sort(byTime)
}
