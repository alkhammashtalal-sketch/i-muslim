// «سماء» options: the scene at the top of «يومك», for one of the three instruments, a time of the sky and a look.
// The layout is the approved r3 mockups' (relay/w1/0072-review-queue/sky-0072/directions-night/r3/): the compass of
// radius 156 with its window of 132 (options 1 and 3), Muhammad Zaman's ring with its sky window (option 2), the clouds
// behind and in front, nothing over the cards.
import { bodies, D2R, lstDeg, precessor, reqOf, retePlacement, type Bodies, type LatLng, type ReteCal, type SkyTime } from './astro'
import { clipPath, drawLines, drawMilkyWay, drawMoon, drawPlate, drawRete, drawStars, projectDate, veil, type Catalog, type Cons, type Hit, type Pixels, type View } from './draw'
import { LOOKS, weatherTone, type Direction, type SceneLook } from './looks'

export type Instrument = 'khalil' | 'zaman' | 'maghribi'
export type SkyData = {
  stars: Catalog
  deep?: Catalog
  cons: Cons
  mw: Pixels
  moonTex: Pixels
  img: Record<string, CanvasImageSource & { width: number; height: number }>
  cal: Record<'khalil' | 'maghribi', ReteCal & { rimOuter: number }>
  ring: { w: number; h: number; cx: number; cy: number; a1: number; a2: number; th: number; outer1: number; outer2: number }
}
export type SceneInput = {
  instrument: Instrument
  time: SkyTime
  direction: Direction
  at: Date
  place: LatLng
  qibla: number
  /** CSS size of the scene and its device pixel ratio */
  W: number
  H: number
  dpr: number
  /** the instrument's centre (CSS px in the scene) */
  CX: number
  CY: number
  /** zoom and pan inside the window (the interactive map) */
  k?: number
  ox?: number
  oy?: number
  /** below this y (CSS) nothing of the clouds: the cards' top */
  cardsTop: number
  /** the clouds' drift in CSS px (the app moves the cloud canvases by CSS instead and passes 0) */
  drift?: number
  clouds?: 'all' | 'none' | 'behind' | 'front'
  /** the city's weather now (add-on 0072-add140 §5); absent: the approved look («غائم جزئيًا») */
  weather?: 'clear' | 'partly' | 'cloudy' | 'rain'
}
export type SceneOut = { view: View; hits: Hit[]; moon: { x: number; y: number; r: number } | null; b: Bodies; R: number; Rin: number; labels: { n: [number, number]; s: [number, number]; e: [number, number]; w: [number, number]; q: [number, number] | [number, number, number] } | null }

export const COMPASS = { R: 156, RIN: 132 }
export const ZAMAN_RO = 109

function windowSky(g: CanvasRenderingContext2D, v: View, L: SceneLook, w?: SceneInput['weather']) {
  const r = 'r' in v.clip ? v.clip.r : Math.max(v.clip.a, v.clip.b)
  g.save(); clipPath(g, v); g.clip()
  const sk = g.createRadialGradient(v.cx, v.cy, 0, v.cx, v.cy, r)
  sk.addColorStop(0, weatherTone(L.look.sky[0], w)); sk.addColorStop(1, weatherTone(L.look.sky[1], w))
  g.fillStyle = sk; g.fillRect(v.cx - r - 4, v.cy - r - 4, 2 * r + 8, 2 * r + 8)
  g.restore()
}
/** The Sun's light inside the window, at its computed place (above the horizon: its disc and glow; below it in the
 *  twilights: the glow of the sky toward it). */
function sunLight(g: CanvasRenderingContext2D, v: View, b: Bodies, L: SceneLook) {
  const p = projectDate(v, b.sun.ra, b.sun.dec)
  if (!p) return
  const [x, y, alt] = p
  g.save(); clipPath(g, v); g.clip()
  if (alt > -0.8 && L.sun.disc > 0) {
    // the Sun by day (add-on 0072-add140 §4): a soft disc darker at its limb, a wide soft glow, and faint long rays
    const d = 15, k = L.sun.disc
    const gl = g.createRadialGradient(x, y, 0, x, y, d * 7)
    gl.addColorStop(0, `rgba(255,252,236,${0.9 * k})`); gl.addColorStop(0.1, `rgba(255,246,214,${0.6 * k})`); gl.addColorStop(0.3, `rgba(255,240,200,${0.18 * k})`); gl.addColorStop(1, 'rgba(255,240,200,0)')
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, d * 7, 0, Math.PI * 2); g.fill()
    g.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26, len = d * (i % 2 ? 4.2 : 6.5)
      const ray = g.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len)
      ray.addColorStop(0, `rgba(255,246,220,${0.16 * k})`); ray.addColorStop(1, 'rgba(255,246,220,0)')
      g.strokeStyle = ray; g.lineWidth = i % 2 ? 1.2 : 1.8; g.lineCap = 'round'
      g.beginPath(); g.moveTo(x + Math.cos(a) * d * 0.7, y + Math.sin(a) * d * 0.7); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke()
    }
    g.globalCompositeOperation = 'source-over'
    const disc = g.createRadialGradient(x, y, 0, x, y, d / 2)
    disc.addColorStop(0, `rgba(255,255,248,${k})`); disc.addColorStop(0.7, `rgba(255,250,232,${k})`); disc.addColorStop(1, `rgba(255,236,196,${0.92 * k})`)
    g.fillStyle = disc; g.beginPath(); g.arc(x, y, d / 2, 0, Math.PI * 2); g.fill()
  } else if (L.sun.glow > 0) {
    // the twilight's glow toward the Sun under the horizon
    const [r, gg, bb] = L.sun.glowRgb
    const R = 160
    const gl = g.createRadialGradient(x, y, 0, x, y, R)
    gl.addColorStop(0, `rgba(${r},${gg},${bb},${0.55 * L.sun.glow})`); gl.addColorStop(0.5, `rgba(${r},${gg},${bb},${0.18 * L.sun.glow})`); gl.addColorStop(1, `rgba(${r},${gg},${bb},0)`)
    g.fillStyle = gl; g.fillRect(v.cx - 200, v.cy - 200, 400, 400)
  }
  g.restore()
}

/** Fine astronomical marks by day (add-on 0072-add140 §4): on the plate the equator, the two tropics and the ecliptic
 *  (turning with the sidereal time); in the overhead views the altitude circles of 30° and 60°. */
function marks(g: CanvasRenderingContext2D, v: View, L: SceneLook) {
  if (!L.marks) return
  g.save(); clipPath(g, v); g.clip()
  g.strokeStyle = L.marks; g.lineWidth = 0.7; g.setLineDash([1.5, 3.5])
  const C = [v.cx + v.ox, v.cy + v.oy]
  if (v.kind === 'astrolabe') {
    const req = v.scale * v.k, t = Math.tan(((90 + 23.44) / 2) * D2R), tc = Math.tan(((90 - 23.44) / 2) * D2R)
    for (const r of [req, req * t, req * tc]) { g.beginPath(); g.arc(C[0], C[1], r, 0, Math.PI * 2); g.stroke() }
    // the ecliptic: tangent to Capricorn at RA 18h and to Cancer at RA 6h; its centre toward RA 18h
    const er = (req * (t + tc)) / 2, off = (req * (t - tc)) / 2, phi = (v.lst - 270 + 90) * D2R
    g.setLineDash([]); g.beginPath(); g.arc(C[0] + off * Math.cos(phi), C[1] + off * Math.sin(phi), er, 0, Math.PI * 2); g.stroke()
  } else {
    for (const alt of [30, 60]) { const r = v.scale * v.k * Math.tan(((90 - alt) / 2) * D2R); g.beginPath(); g.arc(C[0], C[1], r, 0, Math.PI * 2); g.stroke() }
  }
  g.restore()
}

/** The hour's photographed sky behind the clouds (fajr, day, maghrib; and a cloudy sky for cloud and rain), cover-fit
 *  to the block above the cards, faded at its top and foot so the page's sky has no edge. */
function photo(g: CanvasRenderingContext2D, d: SkyData, s: SceneInput, L: SceneLook) {
  const name = s.weather === 'cloudy' || s.weather === 'rain' ? (s.time === 'night' ? null : 'cloudy') : L.photo?.name
  const im = name ? d.img[`sky-${name}`] : null
  if (!im || (!L.photo && !(s.weather === 'cloudy' || s.weather === 'rain'))) return
  const H = s.cardsTop, W = s.W
  const sc = Math.max(W / im.width, H / im.height), w = im.width * sc, h = im.height * sc
  const cloudy = s.weather === 'cloudy' || s.weather === 'rain'
  const a = cloudy ? 0.6 : (L.photo?.alpha ?? 0) * (s.weather === 'clear' ? 0.3 : 1)
  scratchPhoto ??= document.createElement('canvas')
  const c = scratchPhoto, k = Math.min(2, s.dpr)
  c.width = Math.ceil(W * k); c.height = Math.ceil(H * k)
  const o = c.getContext('2d')!
  o.setTransform(k, 0, 0, k, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, H)
  o.drawImage(im, (W - w) / 2, H - h, w, h)
  if (L.photo?.tint && !cloudy) { o.globalCompositeOperation = 'source-atop'; const t = L.photo!.tint!; o.fillStyle = `rgba(${t[0]},${t[1]},${t[2]},${t[3]})`; o.fillRect(0, 0, W, H) }
  o.globalCompositeOperation = 'destination-in'
  const f = o.createLinearGradient(0, 0, 0, H)
  f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.25, 'rgba(0,0,0,1)'); f.addColorStop(0.75, 'rgba(0,0,0,1)'); f.addColorStop(1, 'rgba(0,0,0,0)')
  o.fillStyle = f; o.fillRect(0, 0, W, H)
  g.save(); g.globalAlpha = a; g.drawImage(c, 0, 0, c.width, c.height, 0, 0, W, H); g.restore()
}
let scratchPhoto: HTMLCanvasElement | null = null

/** Soft golden light between the clouds around the instrument: faint rays from behind it, not a round halo
 *  (add-on 0072-add140 §2). Drawn under the clouds, so they show in the gaps; nothing below the cards' top. */
function rays(g: CanvasRenderingContext2D, s: SceneInput, L: SceneLook, R: number) {
  if (!L.rays) return
  const [r, gg, b] = L.rays.rgb, A = L.rays.alpha * (s.weather === 'clear' ? 1.3 : s.weather === 'cloudy' ? 0.55 : s.weather === 'rain' ? 0.3 : 1)
  g.save()
  g.beginPath(); g.rect(-60, 0, s.W + 120, s.cardsTop - 30); g.clip()
  g.globalCompositeOperation = 'lighter'
  const N = 9
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 - Math.PI / 2 + (i % 2 ? 0.11 : -0.07)
    const half = 0.05 + 0.03 * ((i * 7) % 3)
    const len = R * (2.0 + 0.35 * ((i * 5) % 3))
    const gr = g.createRadialGradient(s.CX, s.CY, R * 0.85, s.CX, s.CY, len)
    gr.addColorStop(0, `rgba(${r},${gg},${b},${A})`); gr.addColorStop(0.45, `rgba(${r},${gg},${b},${A * 0.45})`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`)
    g.fillStyle = gr
    g.beginPath(); g.moveTo(s.CX, s.CY); g.arc(s.CX, s.CY, len, a - half, a + half); g.closePath(); g.fill()
  }
  g.restore()
}

function compassRing(g: CanvasRenderingContext2D, CX: number, CY: number, R: number, Rin: number, qibla: number, mirror: boolean, L: SceneLook, style: 'A' | 'B' = 'B') {
  g.save(); g.strokeStyle = L.ring.stroke; g.lineWidth = 1.4; g.beginPath(); g.arc(CX, CY, R, 0, 7); g.stroke()
  g.lineWidth = 0.8; g.strokeStyle = L.ring.thin; g.beginPath(); g.arc(CX, CY, Rin + 1, 0, 7); g.stroke(); g.beginPath(); g.arc(CX, CY, R - 3, 0, 7); g.stroke()
  for (let a = 5; a < 360; a += 10) {
    if (a % 90 > 80 || a % 90 < 10) continue
    const t = a * D2R, r0 = R - 7
    g.beginPath(); g.moveTo(CX - Math.sin(t) * r0, CY - Math.cos(t) * r0); g.lineTo(CX - Math.sin(t) * R, CY - Math.cos(t) * R); g.stroke()
  }
  for (let a = 45; a < 360; a += 90) { const t = a * D2R; g.fillStyle = L.ring.stroke; g.beginPath(); g.arc(CX - Math.sin(t) * (R + 9), CY - Math.cos(t) * (R + 9), 1.6, 0, 7); g.fill() }
  // the qibla from the user's city: map view (east right) or the looking-up view (east left); none without a city
  if (!Number.isFinite(qibla)) { g.restore(); return [NaN, NaN, 0] as [number, number, number] }
  const q = qibla * D2R, ux = (mirror ? -1 : 1) * Math.sin(q), uy = -Math.cos(q)
  // the qibla (Talal, 4 November): a crafted mark of the page (web/src/v2/home/sky/Marks.tsx) with its accessible name
  // «القبلة». Style A sits at the end of a fine engraved index line drawn here along the exact bearing; style B is a
  // seal fitted on the rim, with no line.
  if (style === 'A') {
    const engrave = (w: number, c: string, off: number) => {
      g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'
      g.beginPath(); g.moveTo(CX + ux * (R - 22) + uy * off, CY + uy * (R - 22) - ux * off); g.lineTo(CX + ux * (R + 17) + uy * off, CY + uy * (R + 17) - ux * off); g.stroke()
    }
    engrave(2.4, 'rgba(30,18,4,0.55)', 0.6) // the cut's shadow
    engrave(1.1, L.ring.qibla, 0) // the brass edge of the cut
  }
  g.restore()
  const at = style === 'A' ? R + 27 : R - 1
  return [CX + ux * at, CY + uy * at, (Math.atan2(ux, -uy) * 180) / Math.PI] as [number, number, number]
}

function clouds(g: CanvasRenderingContext2D, d: SkyData, s: SceneInput, L: SceneLook, which: 'behind' | 'front', R: number) {
  if (L.clouds.alpha <= 0) return
  const day = s.time === 'day' || s.time === 'fajr'
  const kl = d.img[day ? 'cloud-kl-day' : 'cloud-kl-night'], rg = d.img[day ? 'cloud-rg-day' : 'cloud-rg-night']
  if (!kl || !rg) return
  const { W, H, dpr, CX, CY } = s
  // the weather (Talal, 4 November): clear, a few thin veils at the sides; partly cloudy, the approved layers; cloudy,
  // more and denser real clouds (and a less saturated sky, weatherTone), no grey wash; rain, the same a little darker
  const w = s.weather
  const heavy = w === 'cloudy' || w === 'rain'
  const soft: [number, number, number, number] | undefined = heavy ? (s.time === 'night' ? [96, 108, 140, 0.2] : [226, 230, 238, 0.14]) : undefined
  const dx = s.drift ?? 0, a = L.clouds.alpha * (heavy ? 1.15 : 1), t = soft ?? L.clouds.tint, cut = s.cardsTop - 52
  if (w === 'clear') {
    // clear: only the far depth's two side veils, thin
    if (which === 'behind') {
      veil(g, kl, W, H, dpr, -260, CY - 120, 520, 0.38 * a * L.clouds.far, { blur: 1.6, cx: CX - R - 40, cy: CY + 20, rx: 130, ry: 120, cutTop: cut, tint: t })
      veil(g, kl, W, H, dpr, CX + 20, CY - 140, 520, 0.38 * a * L.clouds.far, { flip: true, blur: 1.6, cx: CX + R + 40, cy: CY, rx: 130, ry: 120, cutTop: cut, tint: t })
    } else veil(g, rg, W, H, dpr, -330, CY - 30, 640, 0.35 * a * L.clouds.near, { cx: CX - R - 10, cy: CY + R * 0.3, rx: 110, ry: 55, cutTop: cut, tint: t })
    return
  }
  if (heavy) {
    // the extra decks of cloud: broad and soft above and around the instrument, two more in front at its foot
    if (which === 'behind') {
      veil(g, kl, W, H, dpr, -260, -70, 900, 0.85 * a, { blur: 1.2, cx: CX, cy: CY - R * 0.9, rx: 360, ry: 170, cutTop: cut, tint: t })
      veil(g, rg, W, H, dpr, -360, CY - 40, 980, 0.8 * a, { blur: 0.8, cx: CX, cy: CY + R * 0.35, rx: 380, ry: 150, cutTop: cut, tint: t })
    } else {
      veil(g, kl, W, H, dpr, -200, CY - 10, 760, 0.55 * a, { blur: 0.8, cx: CX - R * 0.5, cy: CY + R * 0.75, rx: 220, ry: 80, cutTop: cut, tint: t })
      veil(g, kl, W, H, dpr, CX - 120, CY - 40, 720, 0.55 * a, { flip: true, blur: 0.8, cx: CX + R * 0.6, cy: CY + R * 0.65, rx: 210, ry: 80, cutTop: cut, tint: t })
    }
  }
  if (which === 'behind') {
    veil(g, kl, W, H, dpr, -150 + dx * 0.5, CY - 250, 700, 0.75 * a * L.clouds.far, { cx: CX, cy: CY - 10, rx: 330, ry: 230, cutTop: cut, tint: t })
    veil(g, rg, W, H, dpr, -220 + dx * 0.7, CY - 190, 700, 0.6 * a * L.clouds.far, { cx: CX - 60, cy: CY + 40, rx: 300, ry: 170, cutTop: cut, tint: t })
    // the far depth on both sides of the instrument, a little clearer (add-on 0072-add140 §2)
    veil(g, kl, W, H, dpr, -260, CY - 120, 520, 0.7 * a * L.clouds.far, { blur: 1.6, cx: CX - R - 30, cy: CY + 10, rx: 150, ry: 150, cutTop: cut, tint: t })
    veil(g, kl, W, H, dpr, CX + 20, CY - 140, 520, 0.7 * a * L.clouds.far, { flip: true, blur: 1.6, cx: CX + R + 30, cy: CY - 10, rx: 150, ry: 150, cutTop: cut, tint: t })
  } else {
    veil(g, rg, W, H, dpr, CX - 420 + dx, CY - 70, 760, 0.78 * a * L.clouds.near, { blur: 0.6, cx: CX - 30, cy: CY + R * 0.55, rx: 260, ry: 95, cutTop: cut, tint: t })
    veil(g, rg, W, H, dpr, CX - 200 + dx * 0.8, CY - R - 95, 560, 0.55 * a * L.clouds.near, { flip: true, blur: 0.4, cx: CX + 90, cy: CY - R * 0.55, rx: 200, ry: 70, cutTop: cut, tint: t })
    veil(g, kl, W, H, dpr, CX - 120 + dx * 0.6, CY - 40, 480, 0.3 * a * L.clouds.near, { blur: 1.2, cx: CX + 120, cy: CY + R * 0.35, rx: 170, ry: 110, cutTop: cut, tint: t })
    // the near depth at the sides, sharper and clearer
    veil(g, rg, W, H, dpr, -330, CY - 30, 640, 0.8 * a * L.clouds.near, { cx: CX - R - 10, cy: CY + R * 0.25, rx: 120, ry: 70, cutTop: cut, tint: t })
    veil(g, rg, W, H, dpr, CX - 40, CY - 60, 640, 0.8 * a * L.clouds.near, { flip: true, cx: CX + R + 10, cy: CY - R * 0.15, rx: 120, ry: 70, cutTop: cut, tint: t })
  }
}

/** The page's sky behind everything at the top (the CSS gradient continues it below). */
export function pageSky(g: CanvasRenderingContext2D, W: number, H: number, L: SceneLook) {
  const gr = g.createLinearGradient(0, 0, 0, H)
  L.page.forEach(([at, c]) => gr.addColorStop(at, c))
  g.fillStyle = gr; g.fillRect(0, 0, W, H)
}

/** The instrument's geometry and the view inside its window, for this moment. */
export function geometry(d: SkyData, s: SceneInput): { view: View; R: number; Rin: number; working: boolean; b: Bodies } {
  const at = s.at, b = bodies(at, s.place), lst = lstDeg(at, s.place.lng), prec = precessor(at)
  const k = s.k ?? 1, ox = s.ox ?? 0, oy = s.oy ?? 0
  if (s.instrument === 'zaman') {
    const m = d.ring, sc = ZAMAN_RO / ((m.outer1 + m.outer2) / 2)
    const a1 = m.a1 * sc, a2 = m.a2 * sc
    return { view: { kind: 'zenith', cx: s.CX, cy: s.CY, scale: (a1 + a2) / 2, lst, lat: s.place.lat, k, ox, oy, clip: { a: a1, b: a2, th: m.th }, prec }, R: ZAMAN_RO, Rin: (a1 + a2) / 2, working: false, b }
  }
  const cal = d.cal[s.instrument]
  const working = s.instrument === 'maghribi' && cal.working
  const Rin = COMPASS.RIN
  const scale = working ? reqOf(cal.rcap * ((0.97 * Rin) / cal.rimOuter)) : Rin
  return { view: { kind: working ? 'astrolabe' : 'zenith', cx: s.CX, cy: s.CY, scale, lst, lat: s.place.lat, k, ox, oy, clip: { r: Rin }, prec }, R: COMPASS.R, Rin, working, b }
}

/** The light behind the instrument (drawn on the clouds' far layer in the app). */
export function drawGlow(g: CanvasRenderingContext2D, s: SceneInput) {
  const L = LOOKS[s.direction][s.time]
  const R = s.instrument === 'zaman' ? ZAMAN_RO : COMPASS.R
  const gl = g.createRadialGradient(s.CX, s.CY, R * (s.instrument === 'zaman' ? 0.5 : 0.7), s.CX, s.CY, R * (s.instrument === 'zaman' ? 2.1 : 1.9))
  gl.addColorStop(0, L.glow); gl.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gl; g.fillRect(-60, 0, s.W + 120, s.H)
}
export function drawClouds(g: CanvasRenderingContext2D, d: SkyData, s: SceneInput, which: 'behind' | 'front') {
  const L = LOOKS[s.direction][s.time], R = s.instrument === 'zaman' ? ZAMAN_RO : COMPASS.R
  if (which === 'behind') {
    photo(g, d, s, L)
    rays(g, s, L, R)
  }
  clouds(g, d, s, L, which, R)
}

/** Everything inside the instrument's window: the sky, the Milky Way, the Sun's light, the figures, the stars, the
 *  plate's horizon, the rete (turned with the sidereal time when calibrated), the brightest stars and the Moon. */
export function drawWindow(g: CanvasRenderingContext2D, d: SkyData, s: SceneInput, deep?: Catalog): { view: View; hits: Hit[]; moon: SceneOut['moon']; b: Bodies } {
  const L = LOOKS[s.direction][s.time]
  const { view, Rin, working, b } = geometry(d, s)
  const k = view.k
  windowSky(g, view, L, s.weather)
  drawMilkyWay(g, view, d.mw, L.look, L.mwRes)
  sunLight(g, view, b, L)
  marks(g, view, L)
  drawLines(g, view, d.cons, L.look, k > 1.6 ? 3 : s.instrument === 'zaman' ? 1 : 2)
  const sizeK = s.instrument === 'zaman' ? 0.85 : 1
  let hits = drawStars(g, view, d.stars, L.look, { sizeK })
  if (deep && k > 1.6 && L.look.star.alpha > 0) hits = hits.concat(drawStars(g, view, deep, L.look, { maglim: Math.min(7, L.look.star.maglim + Math.log2(k) * 1.2), sizeK }))
  let moon: SceneOut['moon'] = null
  if (s.instrument === 'zaman') moon = drawMoon(g, view, d.moonTex, b, 20, s.dpr, L.look)
  else {
    drawPlate(g, view, L.look)
    const cal = d.cal[s.instrument]
    const reteScale = (0.97 * Rin) / cal.rimOuter
    g.save(); clipPath(g, { ...view, clip: { r: Rin + 2 } }); g.clip()
    const pl = working ? retePlacement(cal, view.lst, cal.rcap * reteScale * k) : { scale: reteScale * k, rot: 0 }
    const rete = d.img[`rete-${s.instrument}`]
    if (rete) drawRete(g, rete, cal, s.CX + view.ox, s.CY + view.oy, pl.scale, pl.rot, { ...L.rete, tint: L.look.reteTint })
    g.restore()
    // the brightest stars and the Moon over the rete, so the brass never hides them (as v3)
    if (L.look.star.alpha > 0) drawStars(g, view, d.stars, L.look, { brighter: 1.6 })
    moon = drawMoon(g, view, d.moonTex, b, 26, s.dpr, L.look)
  }
  return { view, hits, moon, b }
}

/** The frame over the window: the compass ring with its ticks and the qibla (options 1 and 3), or Muhammad Zaman's
 *  ring as photographed (option 2). Returns where the cardinal points' names go. */
export function drawFrame(g: CanvasRenderingContext2D, d: SkyData, s: SceneInput, opts: { qibla: boolean; style?: 'A' | 'B' } = { qibla: true }): SceneOut['labels'] {
  const L = LOOKS[s.direction][s.time]
  const { CX, CY } = s
  if (s.instrument === 'zaman') {
    const m = d.ring, sc = ZAMAN_RO / ((m.outer1 + m.outer2) / 2)
    const zr = d.img['zaman-ring']
    if (zr) g.drawImage(zr, CX - m.cx * sc, CY - m.cy * sc, m.w * sc, m.h * sc)
    // the four directions inside the window's rim, overhead (north up, east left)
    const r = Math.min(m.a1, m.a2) * sc - 11
    return { n: [CX, CY - r], s: [CX, CY + r], e: [CX - r, CY], w: [CX + r, CY], q: [NaN, NaN, 0] }
  }
  const { R, Rin, working } = geometry(d, s)
  const q = compassRing(g, CX, CY, R, Rin, opts.qibla ? s.qibla : NaN, !working, L, opts.style ?? 'B')
  const b13 = R - 13
  // the map view (option 3) has east on the right; the looking-up view (option 1) on the left
  return { n: [CX, CY - b13], s: [CX, CY + b13], e: [working ? CX + b13 : CX - b13, CY], w: [working ? CX - b13 : CX + b13, CY], q }
}

/** The whole scene on one canvas (the review images); the app draws the same layers on separate canvases. */
export function drawScene(g: CanvasRenderingContext2D, d: SkyData, s: SceneInput): SceneOut {
  const cl = s.clouds ?? 'all'
  drawGlow(g, s)
  if (cl === 'all' || cl === 'behind') drawClouds(g, d, s, 'behind')
  const w = drawWindow(g, d, s, d.deep)
  const labels = drawFrame(g, d, s)
  if (cl === 'all' || cl === 'front') drawClouds(g, d, s, 'front')
  const { R, Rin } = geometry(d, s)
  return { ...w, R, Rin, labels }
}
