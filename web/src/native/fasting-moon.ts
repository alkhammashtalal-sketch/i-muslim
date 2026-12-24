// A call to fast follows the moon's announcement with the app closed (Talal's coordinator, 24 Dec;
// relay/w1/0072-review-queue/review-hijri-year-1224.md §3–4): «غدًا من شوال» came on the eve of the Eid itself when the
// server's Hijri offset changed after the last open. As the suhoor's days (suhoor.ts suhoorSlotsByGlobal), each fasting
// alert is told to the native side with the server offsets under which it is right (`globals`), and the alerts of the
// other offsets with it, so the background read of the offset takes away what is no longer right and sets what is.
//   - An alert right under every offset is not in the list at all: it stays the plain notification it was.
//   - The offset not read since the month was announced (no network): a call to fast on an evening that could be the eve of
//     an Eid or of a day of Tashreeq is not set; it waits (`needs`) for a read since that month began, the page's or the
//     native side's.
// Whether a day is an Eid or of Tashreeq, or may be, and what settles it, is the one rule's to say (occasions/eid-rule.ts):
// nothing of it is reckoned here. This file does what nothing else does: it tells the native side what would be right under
// each number, for a read made with the app closed.
// The words are the planners' own, made again under each offset (bells.ts, calendar-plan.ts); none is written here.
// Pure: worker/test/fasting-moon-1224.test.ts; the native rules: SuhoorPlanCore.swift moonPlan, SuhoorRules.java moon*.
import { byComputation, totalOffset } from '../daily/hijri'
import type { Ymd } from '../daily/prayer'
import { dayWord, NO_EIDS, onceTold, settledBy, type Eids } from '../occasions/eid-rule'
import { DAY_SLOTS, type PlannedAlert } from './bells'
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

/** The civil day an alert belongs to the evening of (its id: the day's number × DAY_SLOTS + the kind's slot + 1), or `k` after. */
function dayOf(id: number, k = 0): Ymd {
  const t = new Date((Math.floor((id - 1) / DAY_SLOTS) + k) * DAY_MS)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

/** What is known of the Eids under a number of the server's, for a plan made under it: the month's word come, and the Kingdom's
 *  calendar by that number where its announcements are the person's. */
export const eidsUnder = (eids: Eids, global: number): Eids => ({ ...onceTold(eids), ...(eids.kingdom === undefined ? {} : { kingdom: global }) })

/** The time from which a read of the server's offset settles a call to fast (occasions/eid-rule.ts settledBy, the one judge), or
 *  undefined when it waits for none, or is not a call: «لا يُصام», Ramadan. By the latest offset the alert is right for. */
export function settledFrom(a: Pick<PlannedAlert, 'id' | 'kind'>, globals: readonly number[], user: number, eids: Eids = NO_EIDS): number | undefined {
  if (!MOON_KINDS.has(a.kind) || !globals.length) return undefined
  const [eve, day] = [dayOf(a.id), dayOf(a.id, 1)]
  const g = Math.min(...globals)
  const [off, known] = [totalOffset(user, g), eidsUnder(eids, g)]
  const w = dayWord(day, off, known, eve)
  return !w || w.noFast || w.h.month === 9 ? undefined : settledBy(day, off, known, eve)
}

const keyOf = (a: PlannedAlert) => `${a.id}|${a.at}|${a.title}|${a.body}`
type Said = Map<string, { alert: PlannedAlert; globals: number[] }>
type Plan = (offset: number, global: number) => PlannedAlert[]
function under(plan: Plan, user: number): Said {
  const out: Said = new Map()
  for (const g of GLOBAL_OFFSETS)
    for (const a of plan(totalOffset(user, g), g)) {
      if (!MOON_KINDS.has(a.kind)) continue
      const had = out.get(keyOf(a))
      if (had) had.globals.push(g)
      else out.set(keyOf(a), { alert: a, globals: [g] })
    }
  return out
}

/**
 * The plan with the calls that wait taken out (`base`), and the list for the native side (`items`: the alerts of the plan
 * that depend on the offset, those of the other offsets, and those that wait). `base` is planned as once the month's word
 * has come (onceTold), so what waits for it has its place in the plan, and is taken out here. `full`: the fasting alerts
 * alone as the whole planner makes them under a total offset (and the server's number in it); `plain`: without the seasons
 * (a Monday kept in the plan because the season of its evening had no room). `eids`: what the page knows of the two Eids.
 * The numbers are the native side's, each for the month under way, so all of it goes by Umm al-Qura and them alone.
 */
export function moonPlan(base: readonly PlannedAlert[], i: MoonInput): { base: PlannedAlert[]; items: MoonItem[] } {
  return byComputation(() => planUnder(base, i))
}
type MoonInput = { moon: MoonServer; now: number; eids?: Eids; full: Plan; plain: Plan; suhoor?: readonly SuhoorAlert[]; suhoorLater?: readonly SuhoorAlert[] }
function planUnder(base: readonly PlannedAlert[], i: MoonInput): { base: PlannedAlert[]; items: MoonItem[] } {
  const { moon, eids } = i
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
    const found = [said, plain].map((m) => m.get(keyOf(a))?.globals)
    // (in a month to come the page's calendar may not be the number's, which is of the month under way: right under both)
    const globals = found.find((g) => g?.includes(moon.global)) ?? [...new Set([...(found.find((g) => g) ?? []), moon.global])].sort((x, y) => x - y)
    if (globals.length === GLOBAL_OFFSETS.length) {
      kept.push(a)
      continue
    }
    const needs = settledFrom(a, globals, moon.user, eids)
    items.push({ alert: a, globals, ...(needs !== undefined ? { needs } : {}) })
    if (needs === undefined || read >= needs) kept.push(a)
  }
  // the other offsets' alerts, no farther than the plan itself goes and the days an offset can move it (the plan's last
  // alert may be the very one that moves)
  const end = base.reduce((m, a) => Math.max(m, a.at), i.now) + MOVE_DAYS * DAY_MS
  for (const { alert, globals } of said.values()) {
    if (globals.includes(moon.global) || alert.at <= i.now || alert.at > end) continue
    const needs = settledFrom(alert, globals, moon.user, eids)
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
