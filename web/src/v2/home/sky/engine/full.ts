// «السماء» (add-on 0072-add220 §4, add223): the full sky at the top of the home, with no instrument. Not a new engine:
// the same projection code (draw.ts, its horizon view), the same stars, Milky Way, Moon and clouds (veil), ported
// from the boards' own tools in relay/w1/home-design/tools/:
//   render.py  the night: Braun's flat horizon, the moonlit gradient by altitude, the band reprojected and fading into
//              the air, the far hills' line and the haze over it;
//   rain.py    the falling streaks (two layers, a seamless vertical tile each) and the rain sky's tone;
//   weather.py the eight skies: thunder's darker sky and its branching bolt, fog's banks from the foot, dust's haze;
//   build.py   the veil behind the date (.scrim and .scrim-rain), drawn in CSS (sky-full.css).
import { bodies, horizontal, lstDeg, norm360, precessor, type Bodies, type LatLng } from './astro'
import { veil, type Look, type View } from './draw'
import type { SkyWeather } from '../weather'

export type FullTime = 'night' | 'fajr' | 'day' | 'asr' | 'maghrib'

/** The night's look for the stars, the band and the Moon (render.py's values: the band's floor 18 and gain 0.55, a cool
 *  tint; the stars by flux with their B−V colours to magnitude 5.5; the air's extinction is drawStars' own). */
export const NIGHT_LOOK: Look = {
  sky: ['#08102a', '#08102a'],
  mw: { gain: 0.55, floor: 18, tint: [0.95, 0.97, 1.08], sat: 1, alpha: 1 },
  star: { size: 1.15, glow: 0.6, sat: 1, alpha: 1, maglim: 5.5, warm: 0 },
  lines: null,
  below: 0,
  horizon: null,
  moon: { halo: 0.7, haloRgb: [215, 220, 232], tint: [1, 1, 1], earthshine: 0.06, ring: 0, alpha: 1 },
}
/** The Moon by day: no earthshine (its dark side is the sky's own blue), a faint halo, a little paler. */
export const DAY_MOON_LOOK: Look = { ...NIGHT_LOOK, star: { ...NIGHT_LOOK.star, alpha: 0 }, moon: { halo: 0.12, haloRgb: [235, 240, 250], tint: [1, 1, 1.02], earthshine: 0, ring: 0, alpha: 0.88 } }

// ---- The Milky Way's side of the night (decision 265 (أ) §2): the Night and NightHome boards face the band (render.py
// rendered them toward the west, az 286, where it stood that evening). The galactic plane (b = 0) in J2000, sampled
// every 5° of longitude, brighter toward the galactic centre; the azimuth where most of it stands well above the air.
const NGP = { ra: 192.85948, de: 27.12825, l: 122.93192 }
const GAL: { ra: number; de: number; w: number }[] = (() => {
  const r = Math.PI / 180, out: { ra: number; de: number; w: number }[] = []
  for (let l = 0; l < 360; l += 5) {
    const d = (NGP.l - l) * r
    const de = Math.asin(Math.cos(NGP.de * r) * Math.cos(d))
    const ra = NGP.ra + Math.atan2(Math.sin(d), -Math.sin(NGP.de * r) * Math.cos(d)) / r
    const dl = Math.min(l, 360 - l)
    out.push({ ra: norm360(ra), de: de / r, w: 1 + 2 * Math.exp(-((dl / 45) ** 2)) })
  }
  return out
})()
/** The azimuth that shows most of the Milky Way at this sidereal time and latitude (its points between 18° and 80° of
 *  altitude, inside 75 % of the view's half width), or NaN when too little of it is up to face. Pure; tested. */
export function bandFacing(lst: number, lat: number, half: number): number {
  const pts = GAL.map((p) => ({ ...horizontal(lst - p.ra, p.de, lat), w: p.w }))
  const total = GAL.reduce((a, p) => a + p.w, 0)
  let best = NaN, bs = 0
  for (let a = 0; a < 360; a += 5) {
    let sc = 0
    for (const p of pts) {
      if (p.alt < 18 || p.alt > 80) continue
      const off = Math.abs(((((p.az - a) % 360) + 540) % 360) - 180)
      if (off < half * 0.75) sc += p.w * Math.min(1, (p.alt - 18) / 12)
    }
    if (sc > bs) (bs = sc), (best = a)
  }
  return bs >= total * 0.08 ? best : NaN
}

/** Where the view faces (degrees of azimuth): toward the equator (south in the north), or toward the Sun at Fajr and
 *  Maghrib so it stands in the view, or toward the Moon when it is up but off to the side, so it can be tapped; at
 *  night toward the Milky Way when it is up (`band`, bandFacing: the Night board), the Moon then only if it fits. */
export function facing(b: Bodies, lat: number, time: FullTime, half: number, qibla = NaN, band = NaN): number {
  const base = time === 'night' && Number.isFinite(band) ? band : lat >= 0 ? 180 : 0
  const off = (a: number, from = base) => ((((a - from) % 360) + 540) % 360) - 180
  const toward = (from: number, a: number, keep: number) => {
    const d = off(a, from)
    return Math.abs(d) > half * keep ? (from + d - Math.sign(d) * half * keep + 360) % 360 : from
  }
  if (time === 'maghrib' || time === 'fajr') return toward(base, b.sun.az, 0.6)
  // at night facing the band, the Moon is not chased (it is drawn when it falls in the view)
  const chase = b.moon.alt > 2 && !(time === 'night' && Number.isFinite(band))
  let c = chase ? toward(base, b.moon.az, 0.7) : base
  // the Moon kept off the date block's middle third, where the text stands (and its tap would sit under the words)
  if (chase && b.moon.alt < 70) {
    const d = off(b.moon.az, c)
    if (Math.abs(d) < half * 0.4) c = (c + d - (d < 0 ? -1 : 1) * half * 0.45 + 360) % 360
  }
  // at night, the qibla on the horizon too when the view can hold it with the Moon (add223 NightHome)
  if (time === 'night' && Number.isFinite(qibla)) {
    const q = toward(c, qibla, 0.8)
    // …but never with the Moon moved behind the date block (its middle third) or out of the view
    const m = Math.abs(off(b.moon.az, q))
    if (b.moon.alt <= 2 || (m <= half * 0.85 && m >= half * 0.4) || (!chase && (m > half || b.moon.alt >= 70))) c = q
  }
  return c
}

/** The view for this moment: W wide, the horizon at `hz` (y), the zenith just over the top; `east` +1 puts the east on
 *  the right (Arabic and the other right-to-left languages), −1 on the left (add223 «English», as SkyLight). */
export function fullView(o: { W: number; H: number; hz: number; at: Date; place: LatLng; time: FullTime; east: 1 | -1; k?: number; ox?: number; oy?: number; qibla?: number }): { view: View; b: Bodies } {
  const b = bodies(o.at, o.place)
  // pixels per radian: the zenith (2·s·tan 45° above the horizon) just above the top, never narrower than 150° of sky
  const scale = Math.max(o.W / 2.6, o.hz / 2 + 8)
  const half = (o.W / 2 / scale) * (180 / Math.PI)
  const band = o.time === 'night' ? bandFacing(lstDeg(o.at, o.place.lng), o.place.lat, half) : NaN
  const az0 = facing(b, o.place.lat, o.time, half, o.qibla, band)
  const view: View = {
    kind: 'horizon',
    cx: o.W / 2,
    cy: o.hz,
    scale,
    lst: lstDeg(o.at, o.place.lng),
    lat: o.place.lat,
    k: o.k ?? 1,
    ox: o.ox ?? 0,
    oy: o.oy ?? 0,
    clip: { x: 0, y: 0, w: o.W, h: o.H },
    prec: precessor(o.at),
    az0,
    hz: o.hz,
    east: o.east,
  }
  return { view, b }
}

// ---- The night's air (render.py): the colour by altitude alone, so one vertical gradient
type RGB = [number, number, number]
const TOP: RGB = [8, 16, 42], MID: RGB = [18, 34, 74], LOW: RGB = [46, 58, 98], GLOW: RGB = [92, 76, 92]
const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
/** The night sky's colour at an altitude (degrees), as render.py: low → mid → top, a faint warm glow at the foot. */
export function nightAir(alt: number, dim = 1): RGB {
  if (alt < 0) {
    const d = clamp01(-alt / 8)
    return mixc([30, 30, 48], [9, 12, 24], d)
  }
  const a = clamp01(alt / 90)
  let c = mixc(LOW, MID, clamp01(a / 0.5))
  c = mixc(c, TOP, clamp01((a - 0.5) / 0.5))
  const gw = Math.exp(-Math.min(90, alt) / 6)
  c = mixc(c, GLOW, 0.55 * gw)
  return [c[0] * dim, c[1] * dim, c[2] * dim]
}
const css = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`
/** The altitude (degrees) of a row in the horizon view, before any zoom. */
export const altOfRow = (v: View, y: number) => 2 * Math.atan(((v.hz ?? v.cy) - y) / (2 * v.scale)) * (180 / Math.PI)

export function drawNightAir(g: CanvasRenderingContext2D, v: View, W: number, H: number, dim = 1) {
  const gr = g.createLinearGradient(0, 0, 0, H)
  for (let i = 0; i <= 32; i++) {
    const y = (i / 32) * H
    gr.addColorStop(i / 32, css(nightAir(altOfRow(v, y), dim)))
  }
  g.fillStyle = gr
  g.fillRect(0, 0, W, H)
}

// ---- The far hills (render.py: three sines of seeded phases) and the haze over them
function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** The ridge's height (px above the horizon line) at each x: hills at night, low dunes at Maghrib. */
export function ridge(W: number, kind: 'hills' | 'dunes', seed = 4): Float32Array {
  const r = seeded(seed), out = new Float32Array(Math.ceil(W) + 1)
  const waves: [number, number, number][] = (kind === 'hills' ? [[1 / 300, 9, 0], [1 / 120, 4, 0], [1 / 45, 1.6, 0]] : [[1 / 420, 7, 0], [1 / 170, 2.5, 0]]).map(([f, a]) => [f, a, r() * 6.3])
  const lift = kind === 'hills' ? 10 : 3
  for (let x = 0; x < out.length; x++) {
    let h = 0
    for (const [f, a, ph] of waves) h += a * Math.sin(x * f * 2 * Math.PI + ph)
    out[x] = lift + h * (kind === 'hills' ? 1.3 : 1)
  }
  return out
}
/** The land under the ridge (to the foot of the box), and the haze in the air just over it. */
export function drawGround(g: CanvasRenderingContext2D, W: number, H: number, hz: number, kind: 'hills' | 'dunes', land: string, haze: RGB | null) {
  const rr = ridge(W, kind)
  if (haze) {
    // the haze: a soft band of warm grey over the ridge (render.py: exp(−d/26) × 0.35)
    const hg = g.createLinearGradient(0, hz - 90, 0, hz)
    hg.addColorStop(0, css(haze, 0))
    hg.addColorStop(0.7, css(haze, 0.12))
    hg.addColorStop(1, css(haze, 0.35))
    g.fillStyle = hg
    g.fillRect(0, hz - 90, W, 90)
  }
  g.beginPath()
  g.moveTo(0, H)
  for (let x = 0; x <= W; x += 2) g.lineTo(x, hz - rr[Math.min(rr.length - 1, Math.round(x))])
  g.lineTo(W, H)
  g.closePath()
  g.fillStyle = land
  g.fill()
}
/** The ridge's top at x (for the qibla mark standing on it). */
export const ridgeTop = (W: number, hz: number, kind: 'hills' | 'dunes', x: number) => hz - ridge(W, kind)[Math.max(0, Math.min(Math.ceil(W), Math.round(x)))]

// ---- The hour's photograph, cover-fit to the box from its top, and the weather's tone on it
export function drawPhoto(g: CanvasRenderingContext2D, im: CanvasImageSource & { width: number; height: number }, W: number, H: number) {
  const sc = Math.max(W / im.width, H / im.height), w = im.width * sc, h = im.height * sc
  g.drawImage(im, (W - w) / 2, 0, w, h)
}
/** rain.py and weather.py's tones on the cloudy photograph, by multiplying (the canvas's own blend, no filter: older
 *  WebKit has none): rain darker and cooler with a deeper top; thunder darker still; fog washed toward white with
 *  banks rising from the foot; dust a warm haze; at night a dimmer sky. */
export function drawTone(g: CanvasRenderingContext2D, W: number, H: number, wx: SkyWeather | null, night: boolean) {
  g.save()
  if (wx === 'rain' || wx === 'thunder') {
    g.globalCompositeOperation = 'multiply'
    g.fillStyle = wx === 'thunder' ? 'rgb(107,112,143)' : 'rgb(158,171,194)'
    g.fillRect(0, 0, W, H)
    const d = g.createLinearGradient(0, 0, 0, H)
    d.addColorStop(0, 'rgb(184,184,184)')
    d.addColorStop(1, 'rgb(255,255,255)')
    g.fillStyle = d
    g.fillRect(0, 0, W, H)
  } else if (wx === 'fog') {
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = night ? 'rgba(120,128,146,0.28)' : 'rgba(196,202,210,0.28)'
    g.fillRect(0, 0, W, H)
    const bank = g.createLinearGradient(0, 0, 0, H)
    const c = night ? '96,104,122' : '228,231,234'
    bank.addColorStop(0, `rgba(${c},0)`)
    bank.addColorStop(0.35, `rgba(${c},0.25)`)
    bank.addColorStop(0.75, `rgba(${c},0.7)`)
    bank.addColorStop(1, `rgba(${c},0.85)`)
    g.fillStyle = bank
    g.fillRect(0, 0, W, H)
  } else if (wx === 'dust') {
    g.globalCompositeOperation = 'multiply'
    const d = g.createLinearGradient(0, 0, 0, H)
    d.addColorStop(0, 'rgb(150,118,86)')
    d.addColorStop(0.45, 'rgb(196,160,112)')
    d.addColorStop(1, 'rgb(230,204,160)')
    g.fillStyle = d
    g.fillRect(0, 0, W, H)
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = 'rgba(214,184,138,0.35)'
    g.fillRect(0, 0, W, H)
  } else if (wx === 'cloudy' && !night) {
    g.globalCompositeOperation = 'multiply'
    g.fillStyle = 'rgb(219,229,250)'
    g.fillRect(0, 0, W, H)
  }
  g.restore()
}

/** The Sun as a soft disc with its glow (the Ideas board's Maghrib), clipped above the land by the caller's order. */
export function drawSun(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.save()
  const gl = g.createRadialGradient(x, y, r * 0.6, x, y, r * 5)
  gl.addColorStop(0, 'rgba(255,214,140,0.75)')
  gl.addColorStop(0.35, 'rgba(255,190,120,0.25)')
  gl.addColorStop(1, 'rgba(255,190,120,0)')
  g.fillStyle = gl
  g.beginPath()
  g.arc(x, y, r * 5, 0, Math.PI * 2)
  g.fill()
  const disc = g.createRadialGradient(x, y - r * 0.2, 0, x, y, r)
  disc.addColorStop(0, '#fff4d6')
  disc.addColorStop(0.55, '#f6d58c')
  disc.addColorStop(1, '#e7b45f')
  g.fillStyle = disc
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
  g.restore()
}

type Bitmap = CanvasImageSource & { width: number; height: number }

// ---- The open day (decision 265 (أ)): the Main board's sky (build.py's .sky, .sun and its three clouds), and the
// Weather board's partly cloudy (weather.py's w-partly), both drawn from the boards' own numbers
/** build.py's .sky: its stops over the sky's height, from the deep blue at the top to the paper at its foot. */
export const OPEN_DAY_STOPS: [number, string][] = [[0, '#2c5aa0'], [0.22, '#3f6db3'], [0.42, '#5c88c6'], [0.58, '#86a9d6'], [0.7, '#b9c9dc'], [0.82, '#e0d6c6'], [0.94, '#f1e6cc']]
export function drawOpenDay(g: CanvasRenderingContext2D, W: number, H: number, east: 1 | -1) {
  const gr = g.createLinearGradient(0, 0, 0, H)
  for (const [t, c] of OPEN_DAY_STOPS) gr.addColorStop(t, c)
  g.fillStyle = gr
  g.fillRect(0, 0, W, H)
  // .sun: a soft warm light low on the west's side (left in the right-to-left board), screen-blended
  const s = W / 430
  const cx = east === 1 ? (-150 + 210) * s : W - (-150 + 210) * s, cy = (300 + 150) * s
  g.save()
  g.globalCompositeOperation = 'screen'
  g.translate(cx, cy)
  g.scale(1, 300 / 420)
  const r = 210 * s
  const sg = g.createRadialGradient(0, 0, 0, 0, 0, r)
  sg.addColorStop(0, 'rgba(255,226,170,0.75)')
  sg.addColorStop(0.45, 'rgba(255,206,140,0.32)')
  sg.addColorStop(1, 'rgba(255,206,140,0)')
  g.fillStyle = sg
  g.beginPath()
  g.arc(0, 0, r, 0, Math.PI * 2)
  g.fill()
  g.restore()
}
/** One cloud picture as the boards place it: its left, top and width in the board's own frame (`frame` px wide),
 *  scaled to the width; mirrored for a left-to-right page (and `flip`, the board's scaleX(-1)). */
function placeCloud(g: CanvasRenderingContext2D, im: Bitmap, W: number, frame: number, x: number, y: number, w: number, alpha: number, flip: boolean, east: 1 | -1) {
  const s = W / frame, dw = w * s, dh = (im.height / im.width) * dw
  let dx = x * s
  if (east === -1) dx = W - dx - dw
  g.save()
  g.globalAlpha = alpha
  if (flip !== (east === -1)) {
    g.translate(dx + dw, y * s)
    g.scale(-1, 1)
    g.drawImage(im, 0, 0, dw, dh)
  } else g.drawImage(im, dx, y * s, dw, dh)
  g.restore()
}
/** The open day's clouds: behind, the high veil and the small wisp; in front, the long wisp low across the sky. */
export function drawWisps(g: CanvasRenderingContext2D, alto: Bitmap, wisp: Bitmap, W: number, partly: boolean, which: 'behind' | 'front', east: 1 | -1) {
  if (partly) {
    // weather.py w-partly (its frame 410 wide)
    if (which === 'behind') {
      placeCloud(g, alto, W, 410, -160, -120, 600, 0.75, false, east)
      placeCloud(g, wisp, W, 410, 60, 80, 480, 0.6, true, east)
    } else placeCloud(g, wisp, W, 410, -220, 300, 720, 0.9, false, east)
    return
  }
  // build.py's Main (430 wide)
  if (which === 'behind') {
    placeCloud(g, alto, W, 430, -120, -150, 620, 0.3, false, east)
    placeCloud(g, wisp, W, 430, 120, -40, 520, 0.5, true, east)
  } else placeCloud(g, wisp, W, 430, -260, 330, 760, 0.9, false, east)
}
/** The real cloud layers (cloud-kl and cloud-rg, by day or by night) over the whole width, through the engine's veil:
 *  behind, a broad deck at the top and the far depth at the sides; in front, a long band low across the sky. More and
 *  denser for cloudy and rain, thin veils for clear, none in fog or dust (their own air). */
export function drawFullClouds(g: CanvasRenderingContext2D, kl: Bitmap, rg: Bitmap, W: number, H: number, dpr: number, wx: SkyWeather | null, night: boolean, which: 'behind' | 'front', foot: number) {
  if (wx === 'fog' || wx === 'dust') return
  const heavy = wx === 'cloudy' || wx === 'rain' || wx === 'thunder'
  const t: [number, number, number, number] | undefined = night ? [70, 84, 120, heavy ? 0.45 : 0.35] : heavy ? [226, 230, 238, 0.14] : undefined
  const a = night ? (heavy ? 0.7 : 0.4) : 1
  const cut = foot
  const cx = W / 2
  if (wx === 'clear') {
    if (which === 'behind') veil(g, kl, W, H, dpr, -260, H * 0.35, 620, 0.35 * a, { blur: 1.4, cx: W * 0.15, cy: H * 0.55, rx: 160, ry: 90, cutTop: cut, tint: t })
    else veil(g, rg, W, H, dpr, W * 0.3, H * 0.55, 640, 0.3 * a, { cx: W * 0.85, cy: H * 0.68, rx: 150, ry: 50, cutTop: cut, tint: t })
    return
  }
  if (which === 'behind') {
    veil(g, kl, W, H, dpr, -220, -120, 900, (heavy ? 0.9 : 0.4) * a, { blur: 1.2, cx, cy: H * 0.08, rx: W * 0.9, ry: 170, cutTop: cut, tint: t })
    veil(g, kl, W, H, dpr, -260, H * 0.25, 560, (heavy ? 0.55 : 0.4) * a, { blur: 1.6, cx: 0, cy: H * 0.45, rx: 180, ry: 140, cutTop: cut, tint: t })
    veil(g, kl, W, H, dpr, W - 300, H * 0.2, 560, (heavy ? 0.55 : 0.4) * a, { flip: true, blur: 1.6, cx: W, cy: H * 0.4, rx: 180, ry: 140, cutTop: cut, tint: t })
    if (heavy) veil(g, rg, W, H, dpr, -360, H * 0.3, 1000, 0.8 * a, { blur: 0.8, cx, cy: H * 0.5, rx: W * 0.9, ry: 170, cutTop: cut, tint: t })
  } else {
    veil(g, rg, W, H, dpr, -380, H * 0.58, 820, 0.8 * a, { blur: 0.6, cx: W * 0.3, cy: H * 0.72, rx: 300, ry: 80, cutTop: cut, tint: t })
    veil(g, rg, W, H, dpr, W * 0.2, H * 0.08, 600, 0.5 * a, { flip: true, blur: 0.4, cx: W * 0.8, cy: H * 0.2, rx: 200, ry: 60, cutTop: cut, tint: t })
    if (heavy) veil(g, kl, W, H, dpr, -200, H * 0.55, 800, 0.6 * a, { blur: 0.8, cx, cy: H * 0.78, rx: W * 0.8, ry: 90, cutTop: cut, tint: t })
  }
}

// ---- Rain (rain.py): a seamless vertical tile of thin slanted streaks, the head bright and the tail fading
export function streakTile(W: number, H: number, dpr: number, o: { n: number; seed: number; len: [number, number]; alpha: [number, number]; width: number; rgb: RGB }): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(W * dpr))
  c.height = Math.max(1, Math.round(H * dpr))
  const g = c.getContext('2d')!
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  const r = seeded(o.seed)
  g.lineCap = 'round'
  g.lineWidth = o.width
  for (let i = 0; i < o.n; i++) {
    const x = r() * W, y = r() * H, L = o.len[0] + r() * (o.len[1] - o.len[0]), al = o.alpha[0] + r() * (o.alpha[1] - o.alpha[0])
    const ang = ((6 + r() * 4) * Math.PI) / 180
    const dx = -Math.sin(ang) * L, dy = Math.cos(ang) * L
    // drawn at y and, where it runs past the foot, again a tile higher: the tile repeats with no seam
    for (const oy of y + dy > H ? [0, -H] : [0]) {
      const gr = g.createLinearGradient(x, y + oy, x + dx, y + oy + dy)
      gr.addColorStop(0, css(o.rgb, 0))
      gr.addColorStop(1, css(o.rgb, al))
      g.strokeStyle = gr
      g.beginPath()
      g.moveTo(x, y + oy)
      g.lineTo(x + dx, y + oy + dy)
      g.stroke()
    }
  }
  return c
}

/** A branching bolt (weather.py's midpoint displacement), as segments, for the thunder's flash. */
export function bolt(seed: number, x0: number, y0: number, x1: number, y1: number): [number, number, number, number][] {
  const r = seeded(seed)
  const segs: [number, number, number, number][] = []
  const go = (ax: number, ay: number, bx: number, by: number, dis: number) => {
    if (dis < 3) return void segs.push([ax, ay, bx, by])
    const mx = (ax + bx) / 2 + (r() * 2 - 1) * dis * 0.5, my = (ay + by) / 2 + (r() * 2 - 1) * dis * 0.15
    go(ax, ay, mx, my, dis / 2)
    go(mx, my, bx, by, dis / 2)
  }
  go(x0, y0, x1, y1, 140)
  const n = segs.length
  for (let k = 0; k < 3; k++) {
    const s = segs[Math.floor(n / 5 + r() * (n * 2) / 5)]
    if (s) go(s[2], s[3], s[2] + (r() * 110 - 70), s[3] + 50 + r() * 60, 60)
  }
  return segs
}
