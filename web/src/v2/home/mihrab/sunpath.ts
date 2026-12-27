// The sun path in the hero (add-on 0072-add255 §2.5; board HomeFinal2, gen4 U/alt/sp_xy/sp_path, gen5 sunpath2) and the
// sky's five states (§2.4, gen5 THEMES), as pure functions (worker/test/home-mihrab-0072-add255.test.ts).
// - Order B, fixed in every language: Fajr on the left, Isha the last point on the right. The board's `ltr=True` always.
// - Real times map to u piecewise-linearly through Fajr .06, sunrise .14, Dhuhr .5, Maghrib .86, Isha .95; Asr lands
//   where its time falls. Altitude alt(u) = sin(π(u − .14)/.72): Fajr and Isha sit below the horizon.
import type { PrayerKey } from './geo'

export const KINDS: readonly PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
/** The anchors of §2.5 (gen4 U, with sunrise). */
export const U_ANCHOR = { fajr: 0.06, sunrise: 0.14, dhuhr: 0.5, maghrib: 0.86, isha: 0.95 } as const
/** The path's ends (gen5 U0, U1): it runs from Fajr to Isha. */
export const U0 = U_ANCHOR.fajr
export const U1 = U_ANCHOR.isha
/** Before Fajr the sun is a dim dot below the horizon, from the path's own first point (gen4 sp_path's 0.035). */
export const U_START = 0.035

export const alt = (u: number) => Math.sin((Math.PI * (u - 0.14)) / 0.72)

export type Times = { fajr: Date; sunrise: Date; dhuhr: Date; asr: Date; maghrib: Date; isha: Date }

/** A moment → u, piecewise-linear through the anchors. Before Fajr it runs back to U_START over the hour before Fajr
 *  (the board's «قبل الفجر» shows the dim sun at .045); after Isha it holds at Isha (no sun is drawn then). */
export function uOf(t: Times, now: Date): number {
  const x = now.getTime()
  const pts: [number, number][] = [
    [t.fajr.getTime() - 3_600_000, U_START],
    [t.fajr.getTime(), U_ANCHOR.fajr],
    [t.sunrise.getTime(), U_ANCHOR.sunrise],
    [t.dhuhr.getTime(), U_ANCHOR.dhuhr],
    [t.maghrib.getTime(), U_ANCHOR.maghrib],
    [t.isha.getTime(), U_ANCHOR.isha],
  ]
  if (x <= pts[0][0]) return U_START
  for (let i = 1; i < pts.length; i++) {
    const [t0, u0] = pts[i - 1]
    const [t1, u1] = pts[i]
    if (x <= t1) return t1 === t0 ? u1 : u0 + ((u1 - u0) * (x - t0)) / (t1 - t0)
  }
  return U_ANCHOR.isha
}
/** Where a prayer sits on the path: its own time's u (Asr wherever its time falls). */
export function prayerU(t: Times, k: PrayerKey): number {
  return k === 'asr' ? uOf(t, t.asr) : U_ANCHOR[k]
}

/** The hero's path box (gen5 merged_sky2 at HB 600: x0 66, x1 364, horizon 496, height 104). */
export const BOX = { x0: 66, x1: 364, hy: 496, ah: 104 } as const
/** `dip`: how much of its depth the path keeps under the horizon (1: all of it, the board's), where the hero's foot is short
 *  (Hero.tsx heroFoot). */
export type Box = { x0: number; x1: number; hy: number; ah: number; dip?: number }

/** gen4 sp_xy with ltr = True (order B). */
export const xy = (u: number, b: Box = BOX): [number, number] => {
  const a = alt(u)
  return [b.x0 + u * (b.x1 - b.x0), b.hy - a * b.ah * (a < 0 ? (b.dip ?? 1) : 1)]
}

/** gen4 sp_path: the path from u0 to u1 in 120 steps, and its length. */
export function pathOf(u0: number, u1: number, b: Box = BOX, n = 120): { d: string; length: number } {
  // where the hero's foot is short the ends would run flat along the horizon, a corner in the line: it is drawn from sunrise to
  // Maghrib, Fajr's and Isha's marks where they stand (the art critic, 24 December)
  if ((b.dip ?? 1) < 0.5) {
    u0 = Math.max(u0, U_ANCHOR.sunrise)
    u1 = Math.min(u1, U_ANCHOR.maghrib)
    if (u1 <= u0) return { d: '', length: 0 }
  }
  const pts = Array.from({ length: n + 1 }, (_, i) => xy(u0 + ((u1 - u0) * i) / n, b))
  let length = 0
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  return { d: 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L'), length }
}

/** A prayer's label (gen5 sunpath2's `labels`, ltr): where it is written, its anchor, and whether it is the next. */
export type Label = { k: PrayerKey; x: number; y: number; anchor: 'start' | 'middle' | 'end'; next: boolean }
export function labelsOf(t: Times, nowU: number, next: PrayerKey | null, night: boolean, b: Box = BOX): Label[] {
  const [sx, sy] = xy(nowU, b)
  // where the path runs flat along the horizon (Box dip), its two lowest names stand under the line and Maghrib's a little
  // higher over it, so no line crosses a name and no two names touch
  const flat = 1 - (b.dip ?? 1)
  return KINDS.map((k) => {
    const [x, y] = xy(prayerU(t, k), b)
    const bold = k === next
    if (k === 'fajr') return { k, x: x + 12, y: y + 4 + 7 * flat, anchor: 'start', next: bold }
    if (k === 'dhuhr') return { k, x, y: y + 21, anchor: 'middle', next: bold }
    if (k === 'asr') return { k, x: x + 11, y: y - 5, anchor: 'start', next: bold }
    if (k === 'maghrib') {
      if (Math.abs(sx - x) < 30 && alt(nowU) > -0.05 && !night) return { k, x: sx - 16, y: sy - 14, anchor: 'end', next: bold }
      // its first letter clear of the path going down beside it (27 December 2026: at 10 the line crossed the alif)
      return { k, x: x - 18, y: y - 10 - 3 * flat, anchor: 'end', next: bold }
    }
    return { k, x: x - 13, y: y + 4 + 7 * flat, anchor: 'end', next: bold }
  })
}

/** The sun on the path (§2.5): by day the sun with its glow at now's u; below the horizon a dim dot with no glare; after
 *  Isha none. */
export type SunMark = { kind: 'sun' | 'dim'; x: number; y: number } | null
export function sunOf(t: Times, now: Date, b: Box = BOX): SunMark {
  if (now.getTime() >= t.isha.getTime()) return null
  const u = uOf(t, now)
  const [x, y] = xy(u, b)
  return { kind: alt(u) < 0 ? 'dim' : 'sun', x, y }
}

/** The least air between the sun's disc and a label, in the path's own units (CLAUDE.md §8: nothing over a word). */
export const SUN_CLEAR = 4
/** The labels clear of the sun (24 Dec 2026). Through the middle of each day its disc passes where the boards write
 *  «الظهر» and stood on its first letters («D» of «Dhuhr 12:04»), and at Asr on «العصر»'s. A label it would touch steps
 *  aside by the least that clears it, straight away from the disc, so it gives way little by little as the sun comes and
 *  goes back as it leaves; never onto another label nor further out than `room`; every other label stays where the boards
 *  put it. `r`: the disc's radius; `width`: a label as written. */
export function clearOfSun(labels: Label[], sun: SunMark, r: number, width: (l: Label) => number, size = 13, room: readonly [number, number] = [BOX.x0 - 14, BOX.x1 + 14]): Label[] {
  if (!sun) return labels
  type Rect = { x0: number; x1: number; y0: number; y1: number }
  // the line's ink about its baseline: the digits and the tall letters over it, the tails under it (IBM Plex Sans Arabic)
  const rect = (l: Label, dx = 0, dy = 0): Rect => {
    const w = width(l)
    const x0 = l.x + dx - (l.anchor === 'start' ? 0 : l.anchor === 'end' ? w : w / 2)
    return { x0, x1: x0 + w, y0: l.y + dy - size * 0.78, y1: l.y + dy + size * 0.26 }
  }
  const R = r + SUN_CLEAR
  const meets = (a: Rect, b: Rect, air: number) => a.x0 < b.x1 + air && b.x0 < a.x1 + air && a.y0 < b.y1 + air / 4 && b.y0 < a.y1 + air / 4
  const out = [...labels]
  labels.forEach((l, i) => {
    const b = rect(l)
    // from the sun's centre to the nearest of the label's ink
    const vx = Math.min(Math.max(sun.x, b.x0), b.x1) - sun.x
    const vy = Math.min(Math.max(sun.y, b.y0), b.y1) - sun.y
    const gap = Math.hypot(vx, vy)
    if (gap >= R - 0.01) return
    const sides = [
      [sun.x + R - b.x0, 0],
      [sun.x - R - b.x1, 0],
      [0, sun.y + R - b.y0],
      [0, sun.y - R - b.y1],
    ].sort((p, q) => Math.abs(p[0] + p[1]) - Math.abs(q[0] + q[1]))
    // the nearest first; never further than half the line's height past the disc, so a name stays by its own mark
    const ways = (gap > 0 ? [[(vx / gap) * (R - gap), (vy / gap) * (R - gap)], ...sides] : sides).filter(([dx, dy]) => Math.hypot(dx, dy) <= (size * 1.04) / 2 + R)
    // clear of the other names with the same air; where a far north's winter leaves none that wide, clear of them at least
    const to = [SUN_CLEAR, 0].flatMap((air) =>
      ways.filter(([dx, dy]) => {
        const m = rect(l, dx, dy)
        return m.x0 >= Math.min(room[0], b.x0) && m.x1 <= Math.max(room[1], b.x1) && !out.some((o, j) => j !== i && meets(m, rect(o), air))
      }),
    )[0]
    if (to) out[i] = { ...l, x: l.x + to[0], y: l.y + to[1] }
  })
  return out
}

/** A label's width as the path writes it (IBM Plex Sans Arabic, its weight and size), on a canvas; where there is none, by
 *  its letters. Kept by its own words, for the clock asks every minute. */
const widths = new Map<string, number>()
let pen: CanvasRenderingContext2D | null | undefined
export function labelWidth(text: string, weight: number, size: number): number {
  if (pen === undefined) pen = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  const font = `${weight} ${size}px 'IBM Plex Sans Arabic', system-ui, sans-serif`
  // measured again once the face is in: until then the device's own letters stand in, and are measured as such
  const key = `${typeof document !== 'undefined' && document.fonts?.check(font, text) ? 1 : 0}|${font}|${text}`
  let w = widths.get(key)
  if (w === undefined) {
    if (pen) pen.font = font
    w = pen ? pen.measureText(text).width : [...text].length * size * 0.5
    widths.set(key, w)
  }
  return w
}

/** The next prayer by the clock (after Isha: tomorrow's Fajr, marked on the Fajr point). */
export function nextOf(t: Times, now: Date): PrayerKey {
  const x = now.getTime()
  for (const k of KINDS) if (x < t[k].getTime()) return k
  return 'fajr'
}

// ---- the sky inside the arch: the five states of board HomeDay (gen5 THEMES), by the clock
export type SkyKey = 'fajr' | 'noon' | 'maghrib' | 'dusk' | 'night'
/** Before Fajr (the hour before it, to sunrise); day (sunrise to the hour before Maghrib); before Maghrib; after
 *  Maghrib (to Isha); night (after Isha, and before the hour before Fajr). */
export function skyOf(t: Times, now: Date): SkyKey {
  const x = now.getTime()
  if (x >= t.isha.getTime()) return 'night'
  if (x >= t.maghrib.getTime()) return 'dusk'
  if (x >= t.maghrib.getTime() - 3_600_000) return 'maghrib'
  if (x >= t.sunrise.getTime()) return 'noon'
  if (x >= t.fajr.getTime() - 3_600_000) return 'fajr'
  return 'night'
}
/** §2.3: day from sunrise to Maghrib, night from Maghrib to sunrise (the sun or the moon lit, the gilded lattice round it). */
export const phaseOf = (t: Times, now: Date): 'day' | 'night' => (now.getTime() >= t.sunrise.getTime() && now.getTime() < t.maghrib.getTime() ? 'day' : 'night')

export type Theme = {
  sky: string
  glow: string
  ridges: readonly string[]
  haze: string
  lab: string
  halo: string
  hi: string
  past: string
  fut: string
  dot: string
  hz: string
  clouds: number
  cfilter: string
  stars: 0 | 'fajr' | 'dusk' | 'night'
}
/** gen5.THEMES, as they are (the sky's stops for HB 556; the hero is 600, its last stop the paper's). */
export const THEMES: Record<SkyKey, Theme> = {
  maghrib: { sky: '#1b3a78 0,#2a5397 100px,#4d77b6 200px,#7f9ccb 290px,#aab3d0 360px,#d4bcc2 412px,#efc7a4 458px,#f6d6b0 500px,#f3e2cb 556px', glow: 'rgba(255,196,120,.5)', ridges: ['#a6abc6', '#b7a9be', '#d6b2a8', '#8189aa', '#8f8aa8', '#b08f98', '#626d90', '#6e6c8e', '#8d6f82'], haze: '#f3e2cb', lab: '#2a3350', halo: 'rgba(255,244,228,.9)', hi: '#8a4600', past: '#ffe7b4', fut: 'rgba(255,255,255,.6)', dot: '#fff', hz: 'rgba(255,255,255,.55)', clouds: 1, cfilter: '', stars: 0 },
  fajr: { sky: '#081228 0,#122452 150px,#22386e 270px,#46507f 360px,#7d6a92 420px,#bf8f9c 470px,#e8b4a0 515px,#f0cdb0 556px', glow: 'rgba(255,170,150,.28)', ridges: ['#3d4670', '#4a4c78', '#6a5a80', '#2f375e', '#3a3d68', '#584a70', '#232a4c', '#2d3058', '#45395c'], haze: '#d9b2a6', lab: '#fff', halo: 'rgba(10,20,50,.6)', hi: '#ffd98f', past: 'rgba(255,231,180,.75)', fut: 'rgba(255,255,255,.5)', dot: '#fff', hz: 'rgba(255,255,255,.4)', clouds: 0.35, cfilter: 'brightness(.55) saturate(.8)', stars: 'fajr' },
  noon: { sky: '#2463b8 0,#3a7ccd 150px,#5f9cdc 280px,#93c0ea 390px,#c3dcf0 470px,#e6ecec 520px,#f3e2cb 556px', glow: 'rgba(255,250,220,.45)', ridges: ['#9fb4cf', '#a9bbd3', '#b4c2d6', '#8aa1c0', '#94aac6', '#9fb2cc', '#7790b2', '#8199b8', '#8ba2be'], haze: '#eef0ea', lab: '#10306a', halo: 'rgba(255,255,255,.9)', hi: '#8a4600', past: '#fff3cf', fut: 'rgba(255,255,255,.85)', dot: '#fff', hz: 'rgba(255,255,255,.75)', clouds: 1, cfilter: 'brightness(1.08)', stars: 0 },
  dusk: { sky: '#0c1a40 0,#1a3068 160px,#3a4886 280px,#76628f 370px,#c27a77 440px,#e9996a 485px,#f2b884 525px,#f3cfa4 556px', glow: 'rgba(255,140,90,.35)', ridges: ['#4a4a78', '#5a4f7c', '#7d5c7c', '#363a64', '#43406c', '#62496e', '#262a50', '#30305a', '#4a3a5e'], haze: '#e7b894', lab: '#fff', halo: 'rgba(20,15,45,.6)', hi: '#ffd98f', past: '#ffe7b4', fut: 'rgba(255,255,255,.55)', dot: '#fff', hz: 'rgba(255,255,255,.45)', clouds: 0.6, cfilter: 'sepia(.4) saturate(1.6) hue-rotate(-20deg) brightness(.8)', stars: 'dusk' },
  night: { sky: '#040a1c 0,#0a1534 200px,#12224a 360px,#1d2d58 460px,#2a3766 556px', glow: 'rgba(0,0,0,0)', ridges: ['#1c2448', '#1f284d', '#232c52', '#141b3a', '#171f40', '#1a2244', '#0e142e', '#111834', '#141b38'], haze: '#2a3766', lab: '#fff', halo: 'rgba(5,10,30,.7)', hi: '#ffd98f', past: 'rgba(255,231,180,.55)', fut: 'rgba(255,255,255,.4)', dot: '#fff', hz: 'rgba(255,255,255,.3)', clouds: 0.25, cfilter: 'brightness(.35)', stars: 'night' },
}
