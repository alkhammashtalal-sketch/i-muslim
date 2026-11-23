// «السماء»'s land (add-on 0072-add247 §2.2, Talal: «الجبل … كرتوني مموج»): a real skyline in place of the three sines.
// The profile is measured, not drawn: horizon-srtm.json holds the skyline seen east from one point on the plain north-east
// of Makkah (21.50° N, 39.95° E), 120° of azimuth in three depth layers (beyond 18 km: the Sarawat escarpment; 5–18 km;
// under 5 km), computed by scripts/sky/horizon-srtm.mjs from SRTM 1-arc-second elevation (NASA/USGS, public domain;
// docs/COMPONENTS.csv). Painted far to near, the layers hide each other as the land does, and each takes the air's colour
// with its distance (aerial perspective), by the hour and the weather, like the sky above it.
// The old wave (full.ts ridge/drawGround) is not removed (Talal's rule, add222): the full sky viewer keeps it.
import HORIZON from './horizon-srtm.json'
import type { FullTime } from './full'
import type { SkyWeather } from '../weather'

type RGB = [number, number, number]
type Layer = 'far' | 'mid' | 'near'
const LAYERS: Layer[] = ['far', 'mid', 'near']

/** The skyline's vertical gain over its true angles: the 120° window spans the phone's width, so true angles would be a
 *  few pixels high; ×3 keeps the real shape and gives it the height the old ridge had (about 40 px at 390). */
export const HORIZON_GAIN = 3
/** The angle (degrees) that sits on the horizon line `hz`: the plain's own dip in front of the eye. */
const FLOOR = -0.35
/** Whether the land shows by day too (it follows the hour; the earlier ridge showed only at night and dusk). Off for
 *  1.3.1 by the coordinator's decision (merge32): the approved first screen of «يومك» (10:00, first-screen lock) stays
 *  pixel-identical; the skyline shows at night, Fajr and Maghrib. */
export const HORIZON_BY_DAY = false

const N = HORIZON.far.length
const SPAN = (N - 1) * HORIZON.step

/** The layer's height in px above `hz` at x (0..W), linearly between the measured points. */
function heightAt(layer: Layer, W: number, x: number): number {
  const a = HORIZON[layer] as number[]
  const f = Math.max(0, Math.min(N - 1, (x / W) * (N - 1)))
  const i = Math.floor(f), t = f - i
  const v = (a[i] * (1 - t) + a[Math.min(N - 1, i + 1)] * t) / 100
  return Math.max(0, (v - FLOOR) * pxPerDeg(W) * HORIZON_GAIN)
}
/** Pixels per degree of the window on this width; capped so a wide column does not raise tall mountains. */
const pxPerDeg = (W: number) => Math.min(W / SPAN, 3.6)

/** The skyline's top at x (the highest layer there): the qibla mark stands on it. */
export const horizonTop = (W: number, hz: number, x: number) => hz - Math.max(...LAYERS.map((l) => heightAt(l, W, Math.max(0, Math.min(W, x)))))

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const css = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`

/** The three layers' colours (far, mid, near) and the air over them, by the hour. The far layer is nearly the air's own
 *  colour at the horizon, the near one the land's: Hijaz granite, warm by day, violet at dusk, ink at night. */
const BY_TIME: Record<FullTime, { far: RGB; mid: RGB; near: RGB; air: RGB }> = {
  night: { far: [34, 40, 64], mid: [20, 25, 42], near: [10, 13, 24], air: [96, 84, 104] },
  fajr: { far: [104, 92, 126], mid: [66, 54, 86], near: [32, 25, 44], air: [176, 136, 150] },
  day: { far: [150, 170, 196], mid: [128, 132, 142], near: [112, 98, 84], air: [214, 222, 230] },
  asr: { far: [182, 166, 156], mid: [150, 122, 100], near: [112, 84, 64], air: [240, 196, 146] },
  maghrib: { far: [120, 80, 104], mid: [72, 48, 72], near: [32, 24, 40], air: [186, 120, 116] },
}
/** The weather's air: what each layer is washed toward, and how much (the far layer most, the near least). */
const BY_WEATHER: Partial<Record<SkyWeather, { to: RGB; k: number }>> = {
  fog: { to: [226, 226, 222], k: 0.85 },
  dust: { to: [206, 176, 132], k: 0.7 },
  cloudy: { to: [146, 150, 160], k: 0.35 },
  rain: { to: [92, 98, 112], k: 0.55 },
  thunder: { to: [70, 74, 92], k: 0.6 },
  after: { to: [176, 190, 206], k: 0.12 },
}
const DEPTH: Record<Layer, number> = { far: 1, mid: 0.7, near: 0.45 }

/** The colours for this hour and weather (pure; tested). At night the weather's air is darker and weaker. */
export function horizonInk(time: FullTime, wx: SkyWeather | null): Record<Layer | 'air', RGB> {
  const base = BY_TIME[time]
  const w = wx ? BY_WEATHER[wx] : undefined
  const night = time === 'night'
  const out = { far: base.far, mid: base.mid, near: base.near, air: base.air }
  if (w) {
    const to: RGB = night ? [w.to[0] * 0.3, w.to[1] * 0.3, w.to[2] * 0.34] : w.to
    const k = night ? w.k * 0.5 : w.k
    for (const l of LAYERS) out[l] = mix(base[l], to, k * DEPTH[l])
    out.air = mix(base.air, to, k)
  }
  return out
}

/** Whether this hour draws the land at all. */
export const drawsHorizon = (time: FullTime) => HORIZON_BY_DAY || time === 'night' || time === 'fajr' || time === 'maghrib'

/** The land: the air's haze over the skyline, then the three layers far to near, each down to the foot of the box; a
 *  layer is lighter at its foot than at its crest (the air thickens toward the plain). */
export function drawHorizon(g: CanvasRenderingContext2D, W: number, H: number, hz: number, time: FullTime, wx: SkyWeather | null) {
  const ink = horizonInk(time, wx)
  const top = Math.min(...Array.from({ length: 33 }, (_, i) => horizonTop(W, hz, (i / 32) * W)))
  // the haze in the air just over the land (render.py: exp(−d/26) × 0.35, as the earlier ridge)
  const hg = g.createLinearGradient(0, top - 70, 0, hz)
  hg.addColorStop(0, css(ink.air, 0))
  hg.addColorStop(0.7, css(ink.air, 0.12))
  hg.addColorStop(1, css(ink.air, 0.3))
  g.fillStyle = hg
  g.fillRect(0, top - 70, W, hz - top + 70)
  for (const l of LAYERS) {
    g.beginPath()
    g.moveTo(0, H)
    for (let x = 0; x <= W; x += 1) g.lineTo(x, hz - heightAt(l, W, x))
    g.lineTo(W, H)
    g.closePath()
    const c = ink[l]
    const gr = g.createLinearGradient(0, top, 0, hz + 12)
    gr.addColorStop(0, css(c))
    gr.addColorStop(1, css(mix(c, ink.air, l === 'far' ? 0.22 : l === 'mid' ? 0.16 : 0.08)))
    g.fillStyle = gr
    g.fill()
  }
}
