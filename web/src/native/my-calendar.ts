// «مناسباتي» and «صيامي» (B16, relay/w1/topics/calendar-premium.md add-on 19:10 §4–5): the person's own days, on the
// device only (and in the iCloud copy with the rest of their muslim.* keys when that copy is on, storage/device.ts):
//   - an occasion: a name, a day (Hijri or Gregorian), once, every month or every year on that calendar, and a reminder
//     on the day, the day before or a week before at a time; a yearly or monthly Hijri occasion on the 30th falls on
//     the last day of a month of 29, a Gregorian one on the 31st (or 29 February) on the month's last day;
//   - the fasting log: the days the person marked «صمتُ هذا اليوم», and «قضاء رمضان», the number they owe as they set it
//     and the days they mark made up. No ruling is computed from either, and nothing is sent anywhere.
// The occasions' alerts share the 64 (bells.ts planAlerts), each with an id of its own range (eventAlertId); deleting an
// occasion takes it out of the next plan, which replaces the whole pending set (notify.ts reschedule). Pure but for the
// storage: worker/test/calendar-premium-140.test.ts.
import { deviceStorage } from '../storage/device'
import { hijriParts } from '../daily/hijri'
import type { Ymd } from '../daily/prayer'
import { addDays } from './add-days'
import { atHourIn } from './occasions'

export type EventBasis = 'hijri' | 'gregorian'
export type EventRepeat = 'once' | 'monthly' | 'yearly'
export type EventRemind = 'none' | 'day' | 'dayBefore' | 'weekBefore'
export type MyEvent = {
  id: string
  /** Its number, for its alerts' ids; never reused. */
  n: number
  name: string
  basis: EventBasis
  /** The day on its own calendar (the Hijri date as the calendar showed it, the offset applied). */
  y: number
  m: number
  d: number
  repeat: EventRepeat
  remind: EventRemind
  /** «HH:MM», the place's time. */
  time: string
}
export type MyEvents = { next: number; list: MyEvent[] }
export const MY_EVENTS_KEY = 'muslim.myEvents.v1'
export const MY_FASTS_KEY = 'muslim.myFasts.v1'
export const EVENTS_MAX = 200
export const NAME_MAX = 60
export const REMIND_LEAD: Record<EventRemind, number | null> = { none: null, day: 0, dayBefore: 1, weekBefore: 7 }

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null)
export function readEvents(v: unknown): MyEvents {
  const o = (v ?? {}) as Partial<MyEvents>
  const list: MyEvent[] = []
  for (const e of Array.isArray(o.list) ? o.list : []) {
    const x = e as Partial<MyEvent>
    const n = int(x.n, 1, 7000)
    const basis = x.basis === 'hijri' || x.basis === 'gregorian' ? x.basis : null
    const y = int(x.y, 1300, 2200)
    const m = int(x.m, 1, 12)
    const d = int(x.d, 1, basis === 'hijri' ? 30 : 31)
    const name = typeof x.name === 'string' ? x.name.trim().slice(0, NAME_MAX) : ''
    if (!n || !basis || !y || !m || !d || !name || typeof x.id !== 'string') continue
    list.push({
      id: x.id,
      n,
      name,
      basis,
      y,
      m,
      d,
      repeat: x.repeat === 'monthly' || x.repeat === 'yearly' ? x.repeat : 'once',
      remind: x.remind === 'day' || x.remind === 'dayBefore' || x.remind === 'weekBefore' ? x.remind : 'none',
      time: typeof x.time === 'string' && TIME.test(x.time) ? x.time : '09:00',
    })
  }
  const next = Math.max(int(o.next, 1, 7001) ?? 1, ...list.map((e) => e.n + 1))
  return { next, list: list.slice(0, EVENTS_MAX) }
}
export function loadMyEvents(): MyEvents {
  try {
    return readEvents(JSON.parse(deviceStorage.getItem(MY_EVENTS_KEY) ?? '{}'))
  } catch {
    return readEvents(null)
  }
}
export function saveMyEvents(e: MyEvents) {
  try {
    deviceStorage.setItem(MY_EVENTS_KEY, JSON.stringify(readEvents(e)))
  } catch {}
}
/** A new occasion's place in the list (its number the next one). */
export function addEvent(all: MyEvents, e: Omit<MyEvent, 'id' | 'n'>): MyEvents {
  const n = all.next
  return readEvents({ next: n + 1, list: [...all.list, { ...e, id: `e${n}`, n }] })
}
export const updateEvent = (all: MyEvents, e: MyEvent): MyEvents => readEvents({ ...all, list: all.list.map((x) => (x.id === e.id ? { ...e, n: x.n } : x)) })
export const deleteEvent = (all: MyEvents, id: string): MyEvents => readEvents({ ...all, list: all.list.filter((x) => x.id !== id) })
export const anyEventAlert = (e: MyEvents | undefined) => !!e?.list.some((x) => x.remind !== 'none')

const civil = (d: Ymd) => new Date(Date.UTC(d.y, d.m - 1, d.d, 12))
const hOf = (d: Ymd, offset: number) => hijriParts(civil(d), offset, 'UTC')
const daysInGregorian = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()

/** Whether the occasion falls on a civil day. A day past its month's end (the 30th of a Hijri month of 29, the 31st of
 *  a short Gregorian month, 29 February) falls on that month's last day. Never before its first day. */
export function occursOn(e: MyEvent, day: Ymd, offset: number): boolean {
  if (e.basis === 'gregorian') {
    const first = Date.UTC(e.y, e.m - 1, Math.min(e.d, daysInGregorian(e.y, e.m)))
    const t = Date.UTC(day.y, day.m - 1, day.d)
    if (t < first) return false
    const last = daysInGregorian(day.y, day.m)
    const dayOk = day.d === Math.min(e.d, last)
    if (e.repeat === 'once') return t === first
    if (e.repeat === 'monthly') return dayOk
    return day.m === e.m && dayOk
  }
  const h = hOf(day, offset)
  if (!h) return false
  if (h.year < e.y || (h.year === e.y && (h.month < e.m || (h.month === e.m && h.day < Math.min(e.d, 29))))) return false
  const next = hOf(addDays(day, 1), offset)
  const lastOfMonth = !!next && next.month !== h.month
  const dayOk = h.day === e.d || (lastOfMonth && e.d > h.day)
  if (e.repeat === 'once') return h.year === e.y && h.month === e.m && dayOk
  if (e.repeat === 'monthly') return dayOk
  return h.month === e.m && dayOk
}

/** The occasions of a civil day. */
export const eventsOnDay = (all: MyEvents, day: Ymd, offset: number) => all.list.filter((e) => occursOn(e, day, offset))

/** The occasion's next day from `from` (today counted), within `within` days, and how many days away. */
export function nextOccurrence(e: MyEvent, from: Ymd, offset: number, within = 400): { day: Ymd; days: number } | null {
  for (let k = 0; k < within; k++) {
    const day = addDays(from, k)
    if (occursOn(e, day, offset)) return { day, days: k }
  }
  return null
}

/** An occasion's alert ids: their own range, below the goals' (goal-reminders.ts LEGACY_ID_BASE 1.5e9), above the
 *  settings' (bells.ts alertId, about 7e5 now): the occasion's number × 40000 + the day's number (40000 days ≈ 109
 *  years), so each occasion has one id a day and no other alert shares it. */
export const EVENT_ID_BASE = 1_200_000_000
export const EVENT_ID_END = 1_500_000_000
const dayNumber = (d: Ymd) => Math.floor(Date.UTC(d.y, d.m - 1, d.d) / 86_400_000)
export const eventAlertId = (n: number, day: Ymd) => EVENT_ID_BASE + n * 40_000 + (dayNumber(day) % 40_000)
export const isEventAlertId = (id: number) => id >= EVENT_ID_BASE && id < EVENT_ID_END

export type EventAlert = { id: number; at: number; kind: 'myEvent'; title: string; body: string; url: string }
/** The reminders that ring on a civil day of the place: each occasion whose day is the reminder's lead away, at its time. */
export function eventAlertsOfDay(day: Ymd, timeZone: string, all: MyEvents | undefined, offset: number, words: { day: string; dayBefore: string; weekBefore: string }): EventAlert[] {
  const out: EventAlert[] = []
  for (const e of all?.list ?? []) {
    const lead = REMIND_LEAD[e.remind]
    if (lead === null) continue
    if (!occursOn(e, addDays(day, lead), offset)) continue
    const [hh, mm] = e.time.split(':').map(Number)
    const at = atHourIn(day, hh, timeZone) + mm * 60_000
    if (!Number.isFinite(at)) continue
    out.push({ id: eventAlertId(e.n, day), at, kind: 'myEvent', title: e.name, body: words[e.remind as 'day' | 'dayBefore' | 'weekBefore'], url: '/today/calendar' })
  }
  return out
}

// «صيامي»: the days fasted, and «قضاء رمضان» (the number owed as the person sets it, and the days marked made up).
export type MyFasts = { fasted: string[]; owed: number; made: string[] }
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/
const days = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((d): d is string => typeof d === 'string' && DAY_KEY.test(d)))].sort().slice(-1000) : [])
export function readFasts(v: unknown): MyFasts {
  const o = (v ?? {}) as Partial<MyFasts>
  return { fasted: days(o.fasted), owed: int(o.owed, 0, 60) ?? 0, made: days(o.made) }
}
export function loadMyFasts(): MyFasts {
  try {
    return readFasts(JSON.parse(deviceStorage.getItem(MY_FASTS_KEY) ?? '{}'))
  } catch {
    return readFasts(null)
  }
}
export function saveMyFasts(f: MyFasts) {
  try {
    deviceStorage.setItem(MY_FASTS_KEY, JSON.stringify(readFasts(f)))
  } catch {}
}
/** A fast made up, marked or taken back in «أهدافي»: its day in the calendar with it, so it is not marked there a second
 *  time the next day. */
export function markMade(day: string, on: boolean) {
  const f = loadMyFasts()
  if (f.made.includes(day) !== on) saveMyFasts({ ...f, made: on ? [...f.made, day].sort() : f.made.filter((x) => x !== day) })
}
export const dayKey = (d: Ymd) => `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
export const ymdOfDate = (d: Date): Ymd => ({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() })
export const toggleDay = (list: readonly string[], key: string) => (list.includes(key) ? list.filter((x) => x !== key) : [...list, key].sort())
/** The days fasted in a month of the grid (its days' keys): completed days, not a streak. */
export const fastedIn = (f: MyFasts, keys: readonly string[]) => keys.filter((k) => f.fasted.includes(k) || f.made.includes(k)).length
