// The «الصلاة القادمة» card's sky (relay/w1/topics/times-premium.md, addendum 22:30: the card is the new widget A's own
// sky without its slots), pure: the geometry of widget-manuscript.md (ز) as gen_rtl.py `hero()` draws it on its
// 728 × 330 board (relay/w1/0072-review-queue/widget140/rtl2/), and as ManuscriptSun.swift reads the day:
//   - the path, one smooth curve: y = horizon − amp·s·(0.75 + 0.25·tanh(6s)), s = sin(π(t − sunrise)/(Maghrib − sunrise)),
//     x linear in time from Fajr to Isha, mirrored by hand in a right-to-left language (§و 2: Fajr at the right);
//   - day or night by the app's own sky (the widget's MSModel.isNight): day in «morning», «dhuhr» and «asr», night in the
//     other three; by night the path is the next day's after Maghrib, all of it dotted (it is tomorrow's);
//   - by day the past solid from Fajr to now, the rest dotted, and the sun at now held between sunrise and Maghrib;
//   - the next prayer's ring at its time on the path; Fajr a spark, Isha a crescent, the three between eight-pointed stars.
// No time is computed here: every instant comes from the times screen's own state (prayer-state.ts, daily/prayer.ts).
// The stars are drawn from a seeded draw, clear of the heading, the crescent and the horizon (§ز 3).
import type { DayTimes } from '../../../daily/prayer'

/** The board's frame: gen_rtl.py hero(), W2 728, Hs 330, the path from x 124 to 684, its horizon 30 above the foot and
 *  its height 58. */
export const BOARD = { w: 728, h: 330, x0: 124, x1: 684, hz: 300, amp: 58 } as const

/** The five, in the path's order. */
export const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type FiveName = (typeof FIVE)[number]
export type PathDay = Pick<DayTimes, 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'>

/** The sky's day states (sky-state.ts), the widget's rule: these three are day, the rest night. */
export const DAY_STATES = ['morning', 'dhuhr', 'asr'] as const
export const nightOf = (state: string | null | undefined) => !(DAY_STATES as readonly string[]).includes(state ?? '')

const ms = (d: Date) => d.getTime()

/** A point of the path at the instant `t` (ms) of the day `T`; `rtl`: Fajr at the right end. */
export function pathPoint(t: number, T: PathDay, rtl: boolean, g = BOARD): { x: number; y: number } {
  const span = ms(T.isha) - ms(T.fajr)
  const f = span > 0 ? (t - ms(T.fajr)) / span : 0
  const x = rtl ? g.x1 - f * (g.x1 - g.x0) : g.x0 + f * (g.x1 - g.x0)
  const s = Math.sin((Math.PI * (t - ms(T.sunrise))) / (ms(T.maghrib) - ms(T.sunrise)))
  const y = g.hz - g.amp * s * (0.75 + 0.25 * Math.tanh(6 * s))
  return { x, y }
}

/** The path from `t0` to `t1` as an SVG path, 61 points as the board draws it. */
export function pathD(t0: number, t1: number, T: PathDay, rtl: boolean, g = BOARD): string {
  let d = ''
  for (let i = 0; i <= 60; i++) {
    const p = pathPoint(t0 + ((t1 - t0) * i) / 60, T, rtl, g)
    d += `${i ? ' L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`
  }
  return d
}

export type HeroSky = {
  night: boolean
  /** The day the path is drawn for: today's, or by night after Maghrib tomorrow's. */
  path: PathDay
  /** The next prayer's index among the five. */
  next: number
  /** By day: the past from Fajr to `pastTo` (ms), and the sun's instant (now, held between sunrise and Maghrib). */
  pastTo: number | null
  sunAt: number | null
}

/** The card's sky at `now`: `state` the app's sky state now (day-clock.ts useDaySky), `today` and `tomorrow` the
 *  screen's own days, `next` the next prayer's name (prayer-state.ts). */
export function heroSky(now: Date, state: string | null | undefined, today: PathDay, tomorrow: PathDay | null, next: FiveName): HeroSky {
  const night = nightOf(state)
  const t = ms(now)
  const path = night && t >= ms(today.maghrib) && tomorrow ? tomorrow : today
  const i = Math.max(0, FIVE.indexOf(next))
  if (night) return { night, path, next: i, pastTo: null, sunAt: null }
  const pastTo = Math.min(Math.max(t, ms(path.fajr)), ms(path.isha))
  const sunAt = Math.min(Math.max(t, ms(path.sunrise)), ms(path.maghrib))
  return { night, path, next: i, pastTo, sunAt }
}

/** A seeded draw (mulberry32): the same stars every time for the same card. */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let r = Math.imul(a ^ (a >>> 15), 1 | a)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export type Box4 = [x0: number, y0: number, x1: number, y1: number]
const inside = (x: number, y: number, [a, b, c, d]: Box4) => x >= a && x <= c && y >= b && y <= d

/** The heading's column and the crescent, mirrored with the reading (gen_rtl.py hero(): the heading at the start side,
 *  the crescent at the end side, away from the words). */
export function keepClear(rtl: boolean, g = BOARD): { heading: Box4; moon: Box4; moonAt: { x: number; y: number }; horizon: Box4 } {
  const m = (b: Box4): Box4 => (rtl ? b : [g.w - b[2], b[1], g.w - b[0], b[3]])
  return {
    heading: m([250, 0, 704, 215]),
    moon: m([100, 30, 210, 130]),
    moonAt: { x: rtl ? 152 : g.w - 152, y: 80 },
    horizon: [30, g.hz - 30, 700, g.h],
  }
}

export type Spark = { x: number; y: number; r: number; op: number }
export type Dot = { x: number; y: number; r: number; op: number }

/** The night's two layers (§ز 3): 26 four-pointed stars, the largest with their glow, and 70 fine dots, none under the
 *  heading, round the crescent or along the horizon. */
export function nightStars(rtl: boolean, g = BOARD): { sparks: Spark[]; dots: Dot[] } {
  const k = keepClear(rtl, g)
  const avoid = [k.heading, k.moon, k.horizon]
  const rnd = seeded(11)
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]
  const sparks: Spark[] = []
  for (let n = 0; sparks.length < 26 && n < 5000; n++) {
    const x = 24 + rnd() * (704 - 24)
    const y = 18 + rnd() * (g.hz - 10 - 18)
    if (avoid.some((b) => inside(x, y, b))) continue
    sparks.push({ x, y, r: pick([3, 3.5, 4, 5, 6.5]), op: pick([0.55, 0.7, 0.9]) })
  }
  const rnd2 = seeded(5)
  const pick2 = <T,>(a: readonly T[]) => a[Math.floor(rnd2() * a.length)]
  const dots: Dot[] = []
  for (let n = 0; dots.length < 70 && n < 5000; n++) {
    const x = 24 + rnd2() * (704 - 24)
    const y = 18 + rnd2() * (g.hz - 14 - 18)
    if (avoid.some((b) => inside(x, y, b))) continue
    dots.push({ x, y, r: pick2([0.7, 0.9, 1.1, 1.3]), op: pick2([0.35, 0.5, 0.7]) })
  }
  return { sparks, dots }
}

/** The four-pointed star (base.py spark). */
export function sparkPoints(cx: number, cy: number, r: number): string {
  const k = r * 0.2
  const p = [
    [cx, cy - r],
    [cx + k, cy - k],
    [cx + r, cy],
    [cx + k, cy + k],
    [cx, cy + r],
    [cx - k, cy + k],
    [cx - r, cy],
    [cx - k, cy - k],
  ]
  return p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
}

/** The eight-pointed star (base.py star8). */
export function star8Points(cx: number, cy: number, r: number): string {
  const p: string[] = []
  for (let i = 0; i < 16; i++) {
    const rr = i % 2 === 0 ? r : r * 0.5
    const a = (Math.PI * i) / 8 - Math.PI / 2
    p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`)
  }
  return p.join(' ')
}

/** The crescent (base.py crescent). */
export const crescentD = (cx: number, cy: number, r: number) =>
  `M${cx.toFixed(1)},${(cy - r).toFixed(1)} A${r},${r} 0 1 0 ${cx.toFixed(1)},${(cy + r).toFixed(1)} A${(r * 0.6).toFixed(1)},${r} 0 0 1 ${cx.toFixed(1)},${(cy - r).toFixed(1)} Z`

/** The opening's one motion (motion-premium.md, times-premium.md «اللحظة الرئيسية»): the sun moving along the path to
 *  its place and the gold past growing with it, `u` 0 → 1 over the token's duration. From Fajr for the past, from
 *  sunrise for the sun (it never leaves the day's arc). */
export function openingAt(sky: HeroSky, u: number): { pastTo: number | null; sunAt: number | null } {
  if (sky.night || sky.pastTo == null || sky.sunAt == null) return { pastTo: sky.pastTo, sunAt: sky.sunAt }
  const e = 1 - (1 - u) ** 3
  const f = ms(sky.path.fajr)
  const r = ms(sky.path.sunrise)
  return { pastTo: f + (sky.pastTo - f) * e, sunAt: r + (sky.sunAt - r) * e }
}
