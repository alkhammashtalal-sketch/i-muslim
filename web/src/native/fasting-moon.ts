// A call to fast follows the moon's announcement with the app closed (Talal's coordinator, 24 Dec;
// relay/w1/0072-review-queue/review-hijri-year-1224.md §3–4): «غدًا من شوال» came on the eve of the Eid itself when the
// server's Hijri offset changed after the last open. As the suhoor's days (suhoor.ts suhoorSlotsByGlobal), each fasting
// alert is told to the native side with the server offsets under which it is right (`globals`), and the alerts of the
// other offsets with it, so the background read of the offset takes away what is no longer right and sets what is.
//   - An alert right under every offset is not in the list at all: it stays the plain notification it was.
//   - The offset not read since the month was announced (no network): a call to fast on an evening that could be the eve of
//     an Eid or of a day of Tashreeq under some offset is not set; it waits (`needs`) for a read from the first midnight
//     of that month on, the page's or the native side's.
// The words are the planners' own, made again under each offset (bells.ts, calendar-plan.ts); none is written here.
// Pure: worker/test/fasting-moon-1224.test.ts; the native rules: SuhoorPlanCore.swift moonPlan, SuhoorRules.java moon*.
import { totalOffset } from '../daily/hijri'
import type { Ymd } from '../daily/prayer'
import { fastDayYmd } from '../v2/daily/fasting-model'
import { DAY_SLOTS, type PlannedAlert } from './bells'
import { atHourIn } from './occasions'
import { hijriOf } from './reminders'
import { GLOBAL_OFFSETS, type SuhoorAlert } from './suhoor'

const DAY_MS = 86_400_000
/** From the first of the server's offsets to the last. */
export const MOVE_DAYS = GLOBAL_OFFSETS[GLOBAL_OFFSETS.length - 1] - GLOBAL_OFFSETS[0]
/** The kinds that name a day of the Hijri calendar or call to a fast. */
export const MOON_KINDS: ReadonlySet<string> = new Set(['fastBid', 'fastMonThu', 'fastSeason', 'occasion'])

/** The offsets a plan was made with, and where the native side reads the server's again. */
export type MoonServer = { user: number; global: number; globalAt?: number | null; hijriUrl?: string }
export type MoonItem = { alert: PlannedAlert; globals: number[]; needs?: number; ramadan?: true }
/** What the native sides keep (iOS: AlertPlan.apply `moon`; Android: SuhoorAlarm.moon). */
export type MoonNative = {
  hijriUrl?: string
  global: number
  globalAt?: number
  items: { id: number; at: number; kind: string; globals: number[]; needs?: number; ramadan?: true; notification: Record<string, unknown> }[]
}

/** The day after the evening an alert belongs to (its id: the day's number × DAY_SLOTS + the kind's slot + 1). */
function tomorrowOf(id: number): Ymd {
  const t = new Date((Math.floor((id - 1) / DAY_SLOTS) + 1) * DAY_MS)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
/** An Eid or a day of Tashreeq. */
const forbidden = (h: { day: number; month: number } | null) => !!h && ((h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13))

/** The time from which a read of the server's offset settles a call to fast, or undefined when no offset can make its
 *  day an Eid or a day of Tashreeq (or when it is not a call: «لا يُصام», Ramadan). The month is announced by the evening
 *  before its first day, so: that day's first midnight at the place, under the latest offset the alert is right for. */
export function settledFrom(a: Pick<PlannedAlert, 'id' | 'kind'>, globals: readonly number[], user: number, timeZone: string): number | undefined {
  if (!MOON_KINDS.has(a.kind) || !globals.length) return undefined
  const day = tomorrowOf(a.id)
  const off = totalOffset(user, Math.min(...globals))
  const h = hijriOf(day, off)
  if (!h || h.month === 9 || fastDayYmd(day, off)?.kind === 'not') return undefined
  if (!GLOBAL_OFFSETS.some((g) => forbidden(hijriOf(day, totalOffset(user, g))))) return undefined
  const first = new Date(Date.UTC(day.y, day.m - 1, day.d - (h.day - 1)))
  const midnight = (zone: string) => atHourIn({ y: first.getUTCFullYear(), m: first.getUTCMonth() + 1, d: first.getUTCDate() }, 0, zone)
  // east of Riyadh the place's midnight comes before the announcement, which is made in Riyadh's evening
  return Math.max(midnight(timeZone), midnight('Asia/Riyadh'))
}

const keyOf = (a: PlannedAlert) => `${a.id}|${a.at}|${a.title}|${a.body}`
type Said = Map<string, { alert: PlannedAlert; globals: number[] }>
function under(plan: (offset: number) => PlannedAlert[], user: number): Said {
  const out: Said = new Map()
  for (const g of GLOBAL_OFFSETS)
    for (const a of plan(totalOffset(user, g))) {
      if (!MOON_KINDS.has(a.kind)) continue
      const had = out.get(keyOf(a))
      if (had) had.globals.push(g)
      else out.set(keyOf(a), { alert: a, globals: [g] })
    }
  return out
}

/**
 * The plan with the calls that wait taken out (`base`), and the list for the native side (`items`: the alerts of the plan
 * that depend on the offset, those of the other offsets, and those that wait). `full`: the fasting alerts alone as the
 * whole planner makes them under a total offset; `plain`: without the seasons (a Monday kept in the plan because the
 * season of its evening had no room).
 */
export function moonPlan(
  base: readonly PlannedAlert[],
  i: { moon: MoonServer; timeZone: string; now: number; full: (offset: number) => PlannedAlert[]; plain: (offset: number) => PlannedAlert[]; suhoor?: readonly SuhoorAlert[]; suhoorLater?: readonly SuhoorAlert[] },
): { base: PlannedAlert[]; items: MoonItem[] } {
  const { moon, timeZone } = i
  const said = under(i.full, moon.user)
  const plain = under(i.plain, moon.user)
  const suhoorGlobals = new Map((i.suhoor ?? []).map((a) => [a.id, a]))
  const read = typeof moon.globalAt === 'number' ? moon.globalAt : -Infinity
  const kept: PlannedAlert[] = []
  const items: MoonItem[] = []
  for (const a of base) {
    if (a.kind === 'suhoor') {
      const s = suhoorGlobals.get(a.id)
      if (s?.globals) items.push({ alert: a, globals: s.globals, ...(s.ramadan ? { ramadan: true as const } : {}) })
      kept.push(a)
      continue
    }
    if (!MOON_KINDS.has(a.kind)) {
      kept.push(a)
      continue
    }
    const globals = [said, plain].map((m) => m.get(keyOf(a))?.globals).find((g) => g?.includes(moon.global)) ?? [moon.global]
    if (globals.length === GLOBAL_OFFSETS.length) {
      kept.push(a)
      continue
    }
    const needs = settledFrom(a, globals, moon.user, timeZone)
    items.push({ alert: a, globals, ...(needs !== undefined ? { needs } : {}) })
    if (needs === undefined || read >= needs) kept.push(a)
  }
  // the other offsets' alerts, no farther than the plan itself goes and the days an offset can move it (the plan's last
  // alert may be the very one that moves)
  const end = base.reduce((m, a) => Math.max(m, a.at), i.now) + MOVE_DAYS * DAY_MS
  for (const { alert, globals } of said.values()) {
    if (globals.includes(moon.global) || alert.at <= i.now || alert.at > end) continue
    const needs = settledFrom(alert, globals, moon.user, timeZone)
    items.push({ alert, globals, ...(needs !== undefined ? { needs } : {}) })
  }
  for (const a of i.suhoorLater ?? []) if (a.at > i.now && a.at <= end && a.globals) items.push({ alert: a, globals: a.globals, ...(a.ramadan ? { ramadan: true as const } : {}) })
  return { base: kept, items: items.sort((x, y) => x.alert.at - y.alert.at) }
}

/** The list as the native sides take it; null when nothing depends on the offset (they then keep nothing). */
export function moonNative(items: readonly MoonItem[], moon: MoonServer, notification: (a: PlannedAlert) => Record<string, unknown>): MoonNative | null {
  if (!items.length) return null
  return {
    ...(moon.hijriUrl && /^https?:\/\//.test(moon.hijriUrl) ? { hijriUrl: moon.hijriUrl } : {}),
    global: moon.global,
    ...(typeof moon.globalAt === 'number' && Number.isFinite(moon.globalAt) ? { globalAt: moon.globalAt } : {}),
    items: items.map((x) => ({ id: x.alert.id, at: x.alert.at, kind: x.alert.kind, globals: x.globals, ...(x.needs !== undefined ? { needs: x.needs } : {}), ...(x.ramadan ? { ramadan: true as const } : {}), notification: notification(x.alert) })),
  }
}
