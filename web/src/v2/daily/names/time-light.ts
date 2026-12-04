// «ضوء الوقت» (add-on 0072-add283, Talal 4 Dec 11:06; CLAUDE.md §8): the light of the time of day on «هو الله», as CSS
// layers. Pure, tested in worker/test/names283-time-light.test.ts.
// - The sky: NameViews.swift SkyLight, layer for layer (the same colours, places, radii and blends), over the painting's
//   lapis. The east is the reading's start: right in Arabic, left otherwise (SkyLight's `direction`). `s` is the box's
//   scale on the widget board (its width over Board.large's 380), as the widget's `s`. Maghrib's dusk runs between the
//   two unit points SkyLight names, computed for the box's real size so the CSS line is SwiftUI's line.
// - The paper by day: the approved board «هو الله بضوء الوقت» (relay/w1/0072-review-queue/watch282/premium.py `plight`),
//   its places given on the board with the east on the left (build2.py) and mirrored here by the same east rule; `k` the
//   page's width over the board's 328. Dhuhr has no layer on the board: the paper plain under the noon light.
// - The paper by night: the sky (the board's `npage(night=True)`): the lapis, SkyLight's night over it, the widget's
//   stars, and the text in the paper's colour.
// The state is the widget's own: useDaySky (day-clock.ts) reads adhan's currentPrayer from the same day object and the
// same SKY_OF table that skyOfDay (native/widget-data.ts) writes into the widget's timeline.

import type { Light } from '../../home/wcard/wcard-model'
// The six states and the night where there is none (no place, a polar day: NameNow.sky's own fallback).
export { LIGHTS, lightOf, type Light } from '../../home/wcard/wcard-model'

export type Blend = 'screen' | 'multiply' | 'normal'
export type Layer = { background: string; blend: Blend }
export type Box = { w: number; h: number }

const pc = (x: number) => `${Math.round(x * 10000) / 100}%`
const px = (x: number) => `${Math.round(x * 100) / 100}px`

/** A radial gradient as SwiftUI's RadialGradient(colors:, center:, startRadius: 0, endRadius: r): a circle of radius r
 *  (px) at the unit point (x, y) of the box, the colours spread evenly from the centre to r, clear beyond. */
export const radial = (r: number, x: number, y: number, colors: string[]) => `radial-gradient(circle ${px(r)} at ${pc(x)} ${pc(y)}, ${colors.join(', ')})`

/** A linear gradient as SwiftUI's LinearGradient(colors:, startPoint: a, endPoint: b) on a box of w × h: the CSS angle
 *  of the line from a to b in the box's own pixels, and the stops placed where a and b fall on CSS's gradient line (which
 *  runs through the centre, its length |w·sin θ| + |h·cos θ|). Before a the first colour, after b the last. */
export function linearBetween(box: Box, a: readonly [number, number], b: readonly [number, number], colors: string[]): string {
  const w = box.w > 0 ? box.w : 1
  const h = box.h > 0 ? box.h : 1
  const ax = a[0] * w
  const ay = a[1] * h
  const dx = b[0] * w - ax
  const dy = b[1] * h - ay
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  // CSS: 0deg points up, 90deg right; the direction (sin θ, −cos θ) in the page's y-down pixels.
  const th = Math.atan2(ux, -uy)
  const L = Math.abs(w * Math.sin(th)) + Math.abs(h * Math.cos(th))
  const sx = w / 2 - (ux * L) / 2
  const sy = h / 2 - (uy * L) / 2
  const t0 = ((ax - sx) * ux + (ay - sy) * uy) / L
  const t1 = t0 + len / L
  const n = colors.length
  const stops = colors.map((c, i) => `${c} ${pc(t0 + ((t1 - t0) * i) / Math.max(1, n - 1))}`)
  const deg = Math.round((((th * 180) / Math.PI + 360) % 360) * 100) / 100
  return `linear-gradient(${deg}deg, ${stops.join(', ')})`
}

/** SkyLight (NameViews.swift) for a box of scale `s` (its width over 380) and its size: each layer with its blend. */
export function skyLightLayers(light: Light, s: number, rtl: boolean, box: Box = { w: 380 * s, h: 380 * s }): Layer[] {
  const east = rtl ? 1 : 0
  const west = 1 - east
  switch (light) {
    case 'fajr':
      // A pearl band across the horizon, the night above it.
      return [{ background: 'linear-gradient(0deg, rgba(222, 228, 244, 0.42) 0%, rgba(205, 214, 240, 0.16) 35%, rgba(205, 214, 240, 0) 60%)', blend: 'screen' }]
    case 'morning':
      return [
        { background: radial(220 * s, east * 0.8 + 0.1, 0.3, ['rgba(246, 212, 150, 0.38)', 'rgba(246, 212, 150, 0)']), blend: 'screen' },
        { background: 'rgba(66, 96, 204, 0.14)', blend: 'screen' },
      ]
    case 'dhuhr':
      return [
        { background: 'rgba(66, 96, 204, 0.26)', blend: 'screen' },
        { background: radial(180 * s, 0.5, 0, ['rgba(248, 226, 170, 0.2)', 'rgba(248, 226, 170, 0)']), blend: 'screen' },
      ]
    case 'asr':
      return [
        { background: radial(200 * s, west * 0.85 + 0.075, 0.78, ['rgba(240, 176, 100, 0.42)', 'rgba(240, 176, 100, 0)']), blend: 'screen' },
        { background: 'rgba(66, 96, 204, 0.08)', blend: 'screen' },
      ]
    case 'maghrib':
      return [
        { background: radial(230 * s, west, 0.95, ['rgba(232, 104, 64, 0.55)', 'rgba(150, 70, 140, 0.18)', 'rgba(150, 70, 140, 0)']), blend: 'screen' },
        { background: linearBetween(box, [east, 0], [west, 0.6], ['rgba(10, 22, 64, 0.35)', 'rgba(10, 22, 64, 0)']), blend: 'normal' },
      ]
    default:
      // The night: the field deepened from the zenith.
      return [{ background: 'linear-gradient(180deg, rgba(10, 22, 64, 0.42) 0%, rgba(10, 22, 64, 0.1) 100%)', blend: 'normal' }]
  }
}

/** The board's study page (premium.py npage) is 328 px wide. */
export const PAGE_BOARD = 328

/** The warm light over the paper by day (premium.py plight), for a page `k` times the board's width. The board's places
 *  are written with the east on the left; `at(x)` puts them on the reading's east. The night has none: it is the sky. */
export function paperLightLayers(light: Light, k: number, rtl: boolean): Layer[] {
  // the board's x (east on the left) on this page: mirrored in a right-to-left reading
  const at = (x: number) => (rtl ? 1 - x : x)
  switch (light) {
    case 'fajr':
      return [{ background: 'linear-gradient(0deg, rgba(150, 170, 222, 0.36) 0%, rgba(150, 170, 222, 0) 62%)', blend: 'multiply' }]
    case 'morning':
      return [
        { background: radial(260 * k, at(0.12), 0.16, ['rgba(255, 240, 205, 0.8)', 'rgba(255, 240, 205, 0)']), blend: 'screen' },
        { background: radial(300 * k, at(1), 1, ['rgba(196, 176, 140, 0.25)', 'rgba(196, 176, 140, 0)']), blend: 'multiply' },
      ]
    case 'asr':
      return [{ background: radial(300 * k, at(0.94), 0.88, ['rgba(236, 160, 80, 0.42)', 'rgba(236, 160, 80, 0)']), blend: 'multiply' }]
    case 'maghrib':
      return [{ background: `radial-gradient(circle ${px(340 * k)} at ${pc(at(1))} 100%, rgba(214, 98, 74, 0.42) 0%, rgba(150, 80, 140, 0.18) 55%, rgba(150, 80, 140, 0) 100%)`, blend: 'multiply' }]
    default:
      return []
  }
}

/** The page by night (premium.py npage, night=True): the text in the paper's colour on the sky, the heads and the
 *  references in the line's gold, the frame gold. */
export const NIGHT_PAPER = { text: '#f3ead6', gold: '#e2c27c', frame: 'rgba(226, 194, 124, 0.6)' } as const

/** The seeds of the night pages' stars (premium.py: «الشاهد» 6, «ادعُ الله به» 12). */
export const PAGE_STAR_SEED = 6
