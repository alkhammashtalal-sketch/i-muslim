// «ذكّرني قبلها» of «بلا بوصلة: الشمس فوق الكعبة» (relay/w1/topics/qibla-premium.md B20 ب), behind VITE_POLISH_QIBLA:
// for each of the next two moments the Sun stands over the Kaaba (qibla-sun.ts), one alert on the evening before (20:00
// on the phone's clock, the day before the moment's day there) and one ten minutes before it. None for a moment the
// reader will not see (the Sun under 10° at the saved place then; without a place they are planned, the card's line
// says Makkah's time). None when the switch is off.
//   - On the phone it shares iOS's 64 pending notifications with everything else by the one rule of B16, B17 and B18
//     (B17's nm-reminder.ts nmBudget; B18's leave-plan.ts): every adhan alert of the plan (goal-budget.ts isBell) and
//     «منبّه السحور» stay, unchanged, whatever their day; the goals and «المسلم الجديد»'s reminders already chosen stay;
//     the room left goes to these alerts, nearest first, then to the plan's other alerts by time, so what leaves for one
//     of these is always the farthest of the others. Never over 64; when the adhan alerts, the suhoor, the goals and the
//     plan's reminders fill it, none of these (qiblaBudget).
//   - Ids: a fixed range of their own (QIBLA_ID_BASE…QIBLA_ID_END), the moment's day (Makkah's) × 2 + 0 for the evening
//     and 1 for the ten minutes, so an alert keeps its id from one plan to the next.
// Pure (no Capacitor): worker/test/qibla-premium-140.test.ts.
import type { LatLng, Ymd } from '../../../daily/prayer'
import { IOS_PENDING_LIMIT } from '../../../native/bells'
import { isBell } from '../../../native/goal-budget'
import { sunOverKaaba, sunSeen, type SunOverKaaba } from './qibla-sun'

/** The range of these alerts: above «المسلم الجديد»'s (1.7e9–1.8e9) and under the adhan check's (notify.ts TEST_ID
 *  2e9), apart from B18's leave (1.1e9–1.2e9), B16's events (1.2e9–1.5e9) and the goals (1.5e9–1.7e9); under 2^31. */
export const QIBLA_ID_BASE = 1_800_000_000
export const QIBLA_ID_END = 1_900_000_000
/** The evening alert's hour on the phone's clock, the day before. */
export const EVE_HOUR = 20
/** The second alert, this long before the moment. */
export const BEFORE_MS = 10 * 60_000
export const QIBLA_URL = '/today/qibla'
const DAY_MS = 86_400_000
const dayNumber = (d: Ymd) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / DAY_MS)
export const qiblaAlertId = (day: Ymd, part: 'eve' | 'ten') => QIBLA_ID_BASE + dayNumber(day) * 2 + (part === 'eve' ? 0 : 1)
export const isQiblaAlertId = (id: number) => id >= QIBLA_ID_BASE && id < QIBLA_ID_END

export type QiblaAlert = { id: number; at: number; kind: 'qiblaSun'; title: string; body: string; url: string }

export type QiblaInput = {
  on: boolean
  now: Date
  /** The saved place, or null (then every moment is planned). */
  place: LatLng | null
  /** The alert's words in the reader's language: the title, the evening's line for a time, the ten minutes' line. */
  text: { title: string; eve: (at: number) => string; ten: string }
  /** The moments (the test gives its own); by default the next two from qibla-sun.ts. */
  moments?: SunOverKaaba[]
}

/** The evening before a moment on the phone's clock: EVE_HOUR on the day before the moment's day there. */
export function eveOf(at: number): number {
  const t = new Date(at)
  return new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1, EVE_HOUR, 0).getTime()
}

/** The alerts of the next moments, in time order: none when off, none for a moment the reader will not see. */
export function qiblaAlerts(i: QiblaInput): QiblaAlert[] {
  if (!i.on) return []
  const now = i.now.getTime()
  const out: QiblaAlert[] = []
  for (const m of i.moments ?? sunOverKaaba(now, 2)) {
    if (i.place && !sunSeen(i.place, m.at)) continue
    const eve = eveOf(m.at)
    if (eve > now) out.push({ id: qiblaAlertId(m.day, 'eve'), at: eve, kind: 'qiblaSun', title: i.text.title, body: i.text.eve(m.at), url: QIBLA_URL })
    const ten = m.at - BEFORE_MS
    if (ten > now) out.push({ id: qiblaAlertId(m.day, 'ten'), at: ten, kind: 'qiblaSun', title: i.text.title, body: i.text.ten, url: QIBLA_URL })
  }
  return out.sort((a, b) => a.at - b.at)
}

/** Never given up for these alerts: every adhan alert (goal-budget.ts isBell), «منبّه السحور». */
export const keptForQibla = (kind: string) => isBell(kind) || kind === 'suhoor'

/** These alerts in the one budget of 64 with the plan already made: `base` the settings' and the suhoor's as the earlier
 *  budgets left it (goal-budget.ts budgetPlan, then nm-reminder.ts nmBudget), `fixed` what those chose and is never
 *  touched here (the goals, «المسلم الجديد»'s reminders). The adhan alerts and the suhoor kept, then these nearest first,
 *  then the plan's other alerts by time, while there is room. */
export function qiblaBudget<A extends { at: number; kind: string }>(base: readonly A[], fixed: readonly unknown[], q: readonly QiblaAlert[], limit = IOS_PENDING_LIMIT): { base: A[]; qibla: QiblaAlert[] } {
  const cap = Math.max(0, Math.min(limit, IOS_PENDING_LIMIT) - fixed.length)
  const kept = base.filter((a) => keptForQibla(a.kind))
  const taken = new Set<A | QiblaAlert>(kept)
  const room = Math.max(cap, kept.length)
  const others = base.filter((a) => !keptForQibla(a.kind)).sort((x, y) => x.at - y.at)
  for (const tier of [[...q].sort((x, y) => x.at - y.at), others] as (A | QiblaAlert)[][])
    for (const a of tier) {
      if (taken.size >= room) break
      taken.add(a)
    }
  return { base: base.filter((a) => taken.has(a)), qibla: q.filter((a) => taken.has(a)).sort((x, y) => x.at - y.at) }
}
