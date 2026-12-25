// «قوس اليوم» (relay/w1/topics/design-system-ink.md; times/ink/addendum.md 1; the approved boards times.png and
// times-night.png), pure: where the Sun or the crescent stands now between the day's two ends, and the marks on the way.
//   - by day from Fajr to Maghrib, its marks sunrise, Dhuhr and Asr; by night from Maghrib to Fajr, its marks Isha, the
//     middle of the night and its last third;
//   - a place on the arc is its share of the time between the two ends, 0 at the reading's start and 1 at its end;
//   - before Fajr the night is yesterday's Maghrib to today's Fajr, after Maghrib today's to tomorrow's.
// No time is computed here: every instant is the prayer engine's own (daily/prayer.ts dayTimes) for the three days, as the
// screen has them. worker/test/ink-screens-1224.test.ts.
import type { DayTimes } from '../../daily/prayer'

export type ArcDay = Pick<DayTimes, 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'midnight' | 'lastThird'>
export type ArcKey = keyof ArcDay
export type ArcMark = { key: ArcKey; f: number; past: boolean }
export type DayArc = { night: boolean; now: number; from: 'fajr' | 'maghrib'; to: 'fajr' | 'maghrib'; marks: ArcMark[] }

const ms = (d: Date | undefined) => d?.getTime() ?? NaN

/** The arc at `now`, or null where the day has no such bounds (far north, a day without a Fajr or a Maghrib). */
export function dayArc(now: Date, today: ArcDay, yesterday: ArcDay | null, tomorrow: ArcDay | null): DayArc | null {
  const t = now.getTime()
  const night = t < ms(today.fajr) || t >= ms(today.maghrib)
  const eve = night && t < ms(today.fajr) ? yesterday : today
  const a = night ? ms(eve?.maghrib) : ms(today.fajr)
  const b = night ? (eve === today ? ms(tomorrow?.fajr) : ms(today.fajr)) : ms(today.maghrib)
  if (!eve || !(b > a) || !(t >= a) || !(t <= b)) return null
  const at = (d: Date) => (d.getTime() - a) / (b - a)
  const keys: readonly ArcKey[] = night ? ['isha', 'midnight', 'lastThird'] : ['sunrise', 'dhuhr', 'asr']
  const now01 = (t - a) / (b - a)
  const marks = keys
    .map((key) => ({ key, f: at(eve[key]) }))
    .filter((m) => m.f > 0 && m.f < 1)
    .map((m) => ({ ...m, past: m.f <= now01 }))
  return { night, now: now01, from: night ? 'maghrib' : 'fajr', to: night ? 'fajr' : 'maghrib', marks }
}

/** The board's drawing (models_tmi.py arc()): 342 wide, the horizon at 84, half an ellipse of 150 × 70 over it. */
export const ARC = { w: 342, h: 90, cx: 171, cy: 84, rx: 150, ry: 70 } as const

/** A place on the arc: 0 at the reading's start (the right in a right-to-left page), 1 at its end. */
export function arcPoint(f: number, rtl: boolean, g = ARC): { x: number; y: number } {
  const c = Math.cos(f * Math.PI)
  return { x: g.cx + (rtl ? 1 : -1) * g.rx * c, y: g.cy - g.ry * Math.sin(f * Math.PI) }
}
/** The arc's piece from `a` to `b` as an SVG path. */
export function arcPath(a: number, b: number, rtl: boolean, g = ARC): string {
  const p = arcPoint(a, rtl, g)
  const q = arcPoint(b, rtl, g)
  return `M${p.x.toFixed(2)} ${p.y.toFixed(2)}A${g.rx} ${g.ry} 0 0 ${rtl ? 0 : 1} ${q.x.toFixed(2)} ${q.y.toFixed(2)}`
}

/** By night the line stops this far from the crescent's middle and never runs through it (the council of 24 Dec 2026,
 *  item 5): the crescent is open, so a line behind it showed. The Sun is a whole disc and covers its own. */
export const MOON_GAP = 17
/** What is left of the arc round the place `now` when each piece ends `gap` short of it: the way gone and the way to come
 *  (null where nothing is left of one). */
export function arcRound(now: number, gap: number, rtl: boolean, g = ARC): { gone: readonly [number, number] | null; rest: readonly [number, number] | null } {
  const c = arcPoint(now, rtl, g)
  const away = (step: number) => {
    for (let f = now; f >= 0 && f <= 1; f += step) {
      const p = arcPoint(f, rtl, g)
      if (Math.hypot(p.x - c.x, p.y - c.y) >= gap) return f
    }
    return null
  }
  const [a, b] = [away(-0.001), away(0.001)]
  return { gone: a === null ? null : [0, a], rest: b === null ? null : [b, 1] }
}

export type LabelAt = { x: number; y: number; under: boolean }
/** Where the next prayer's name stands by its mark, in parts of the drawing: over it, clear of the Sun's halo when that is
 *  near; or under it, inside the arc, when the mark is so high that a name over it would meet the words above. */
export function labelAt(f: number, now: number, rtl: boolean, g = ARC): LabelAt {
  const p = arcPoint(f, rtl, g)
  const n = arcPoint(now, rtl, g)
  const under = p.y < 34
  const near = Math.hypot(p.x - n.x, p.y - n.y) < 34
  return { x: p.x / g.w, y: (p.y + (under ? 1 : -1) * (near ? 18 : 8)) / g.h, under }
}

/** The crescent of the board (a disc of 9.5 less one of 8 moved by 4.5, −3), about its own middle. */
export const CRESCENT = 'M8.7 3.81A9.5 9.5 0 1 1-.17-9.5A8 8 0 0 0 8.7 3.81Z'
