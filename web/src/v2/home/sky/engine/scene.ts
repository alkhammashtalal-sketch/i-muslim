// «سماء» options: the scene at the top of «يومك», for one of the three instruments, a time of the sky and a look.
// The layout is the approved r3 mockups' (relay/w1/0072-review-queue/sky-0072/directions-night/r3/): the compass of
// radius 156 with its window of 132 (options 1 and 3), Muhammad Zaman's ring with its sky window (option 2), the clouds
// behind and in front, nothing over the cards.
import { bodies, D2R, lstDeg, precessor, reqOf, retePlacement, type Bodies, type LatLng, type ReteCal, type SkyTime } from './astro'
import { clipPath, drawLines, drawMilkyWay, drawMoon, drawPlate, drawRete, drawStars, projectDate, veil, type Catalog, type Cons, type Hit, type Pixels, type View } from './draw'
import { LOOKS, type Direction, type SceneLook } from './looks'

export type Instrument = 'khalil' | 'zaman' | 'maghribi'
export type SkyData = {
  stars: Catalog
  deep?: Catalog
  cons: Cons
  mw: Pixels
  moonTex: Pixels
  img: Record<string, HTMLImageElement>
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
}
export type SceneOut = { view: View; hits: Hit[]; moon: { x: number; y: number; r: number } | null; b: Bodies; R: number; Rin: number; labels: { n: [number, number]; s: [number, number]; e: [number, number]; w: [number, number]; q: [number, number] } | null }

export const COMPASS = { R: 156, RIN: 132 }
export const ZAMAN_RO = 109

function windowSky(g: CanvasRenderingContext2D, v: View, L: SceneLook) {
  const r = 'r' in v.clip ? v.clip.r : Math.max(v.clip.a, v.clip.b)
  g.save(); clipPath(g, v); g.clip()
  const sk = g.createRadialGradient(v.cx, v.cy, 0, v.cx, v.cy, r)
  sk.addColorStop(0, L.look.sky[0]); sk.addColorStop(1, L.look.sky[1])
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
    const d = 15
    const gl = g.createRadialGradient(x, y, 0, x, y, d * 6)
    gl.addColorStop(0, `rgba(255,252,236,${0.95 * L.sun.disc})`); gl.addColorStop(0.12, `rgba(255,246,214,${0.7 * L.sun.disc})`); gl.addColorStop(0.35, `rgba(255,240,200,${0.2 * L.sun.disc})`); gl.addColorStop(1, 'rgba(255,240,200,0)')
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, d * 6, 0, Math.PI * 2); g.fill()
    g.fillStyle = `rgba(255,253,243,${L.sun.disc})`; g.beginPath(); g.arc(x, y, d / 2, 0, Math.PI * 2); g.fill()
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

function compassRing(g: CanvasRenderingContext2D, CX: number, CY: number, R: number, Rin: number, qibla: number, mirror: boolean, L: SceneLook) {
  g.save(); g.strokeStyle = L.ring.stroke; g.lineWidth = 1.4; g.beginPath(); g.arc(CX, CY, R, 0, 7); g.stroke()
  g.lineWidth = 0.8; g.strokeStyle = L.ring.thin; g.beginPath(); g.arc(CX, CY, Rin + 1, 0, 7); g.stroke(); g.beginPath(); g.arc(CX, CY, R - 3, 0, 7); g.stroke()
  for (let a = 5; a < 360; a += 10) {
    if (a % 90 > 80 || a % 90 < 10) continue
    const t = a * D2R, r0 = R - 7
    g.beginPath(); g.moveTo(CX - Math.sin(t) * r0, CY - Math.cos(t) * r0); g.lineTo(CX - Math.sin(t) * R, CY - Math.cos(t) * R); g.stroke()
  }
  for (let a = 45; a < 360; a += 90) { const t = a * D2R; g.fillStyle = L.ring.stroke; g.beginPath(); g.arc(CX - Math.sin(t) * (R + 9), CY - Math.cos(t) * (R + 9), 1.6, 0, 7); g.fill() }
  // the qibla from the user's city: map view (east right) or the looking-up view (east left)
  const q = qibla * D2R, ux = (mirror ? -1 : 1) * Math.sin(q), uy = -Math.cos(q)
  g.strokeStyle = L.ring.qibla; g.fillStyle = L.ring.qibla; g.lineWidth = 1.3
  g.beginPath(); g.moveTo(CX + ux * (R + 4), CY + uy * (R + 4)); g.lineTo(CX + ux * (R + 20), CY + uy * (R + 20)); g.stroke()
  const tx = CX + ux * (R + 24), ty = CY + uy * (R + 24), px = -uy, py = ux
  g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx - ux * 8 + px * 4, ty - uy * 8 + py * 4); g.lineTo(tx - ux * 8 - px * 4, ty - uy * 8 - py * 4); g.closePath(); g.fill()
  g.restore()
  return [CX + ux * (R + 30), CY + uy * (R + 30)] as [number, number]
}

function clouds(g: CanvasRenderingContext2D, d: SkyData, s: SceneInput, L: SceneLook, which: 'behind' | 'front', R: number) {
  if (L.clouds.alpha <= 0) return
  const day = s.time === 'day'
  const kl = d.img[day ? 'cloud-kl-day' : 'cloud-kl-night'], rg = d.img[day ? 'cloud-rg-day' : 'cloud-rg-night']
  if (!kl || !rg) return
  const { W, H, dpr, CX, CY } = s
  const dx = s.drift ?? 0, a = L.clouds.alpha, t = L.clouds.tint, cut = s.cardsTop - 52
  if (which === 'behind') {
    veil(g, kl, W, H, dpr, -150 + dx * 0.5, CY - 250, 700, 0.75 * a * L.clouds.far, { cx: CX, cy: CY - 10, rx: 330, ry: 230, cutTop: cut, tint: t })
    veil(g, rg, W, H, dpr, -220 + dx * 0.7, CY - 190, 700, 0.6 * a * L.clouds.far, { cx: CX - 60, cy: CY + 40, rx: 300, ry: 170, cutTop: cut, tint: t })
  } else {
    veil(g, rg, W, H, dpr, CX - 420 + dx, CY - 70, 760, 0.78 * a * L.clouds.near, { blur: 0.6, cx: CX - 30, cy: CY + R * 0.55, rx: 260, ry: 95, cutTop: cut, tint: t })
    veil(g, rg, W, H, dpr, CX - 200 + dx * 0.8, CY - R - 95, 560, 0.55 * a * L.clouds.near, { flip: true, blur: 0.4, cx: CX + 90, cy: CY - R * 0.55, rx: 200, ry: 70, cutTop: cut, tint: t })
    veil(g, kl, W, H, dpr, CX - 120 + dx * 0.6, CY - 40, 480, 0.3 * a * L.clouds.near, { blur: 1.2, cx: CX + 120, cy: CY + R * 0.35, rx: 170, ry: 110, cutTop: cut, tint: t })
  }
}

/** The page's sky behind everything at the top (the CSS gradient continues it below). */
export function pageSky(g: CanvasRenderingContext2D, W: number, H: number, L: SceneLook) {
  const gr = g.createLinearGradient(0, 0, 0, H)
  L.page.forEach(([at, c]) => gr.addColorStop(at, c))
  g.fillStyle = gr; g.fillRect(0, 0, W, H)
}

export function drawScene(g: CanvasRenderingContext2D, d: SkyData, s: SceneInput): SceneOut {
  const L = LOOKS[s.direction][s.time]
  const { CX, CY } = s
  const at = s.at, b = bodies(at, s.place), lst = lstDeg(at, s.place.lng), prec = precessor(at)
  const k = s.k ?? 1, ox = s.ox ?? 0, oy = s.oy ?? 0
  const cl = s.clouds ?? 'all'
  let view: View, R: number, Rin: number, hits: Hit[] = [], moon: SceneOut['moon'] = null, labels: SceneOut['labels'] = null
  if (s.instrument === 'zaman') {
    const m = d.ring, sc = ZAMAN_RO / ((m.outer1 + m.outer2) / 2)
    const a1 = m.a1 * sc, a2 = m.a2 * sc
    R = ZAMAN_RO; Rin = (a1 + a2) / 2
    const gl = g.createRadialGradient(CX, CY, R * 0.5, CX, CY, R * 2.1)
    gl.addColorStop(0, L.glow); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, s.W, s.H)
    if (cl === 'all' || cl === 'behind') clouds(g, d, s, L, 'behind', R)
    view = { kind: 'zenith', cx: CX, cy: CY, scale: Rin, lst, lat: s.place.lat, k, ox, oy, clip: { a: a1, b: a2, th: m.th }, prec }
    windowSky(g, view, L)
    drawMilkyWay(g, view, d.mw, L.look, L.mwRes)
    sunLight(g, view, b, L)
    drawLines(g, view, d.cons, L.look, k > 1.6 ? 3 : 1)
    hits = drawStars(g, view, d.stars, L.look, { sizeK: 0.85 })
    if (d.deep && k > 1.6) hits = hits.concat(drawStars(g, view, d.deep, L.look, { maglim: Math.min(7, L.look.star.maglim + Math.log2(k) * 1.2), sizeK: 0.85 }))
    moon = drawMoon(g, view, d.moonTex, b, 20, s.dpr, L.look)
    g.save(); g.globalAlpha = 1; g.drawImage(d.img['zaman-ring'], CX - m.cx * sc, CY - m.cy * sc, m.w * sc, m.h * sc); g.restore()
    if (cl === 'all' || cl === 'front') clouds(g, d, s, L, 'front', R)
  } else {
    R = COMPASS.R; Rin = COMPASS.RIN
    const gl = g.createRadialGradient(CX, CY, R * 0.7, CX, CY, R * 1.9); gl.addColorStop(0, L.glow); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, s.W, s.H)
    if (cl === 'all' || cl === 'behind') clouds(g, d, s, L, 'behind', R)
    const cal = d.cal[s.instrument]
    const working = s.instrument === 'maghribi' && cal.working
    const reteScale = (0.97 * Rin) / cal.rimOuter
    if (working) {
      view = { kind: 'astrolabe', cx: CX, cy: CY, scale: reqOf(cal.rcap * reteScale), lst, lat: s.place.lat, k, ox, oy, clip: { r: Rin }, prec }
    } else {
      view = { kind: 'zenith', cx: CX, cy: CY, scale: Rin, lst, lat: s.place.lat, k, ox, oy, clip: { r: Rin }, prec }
    }
    windowSky(g, view, L)
    drawMilkyWay(g, view, d.mw, L.look, L.mwRes)
    sunLight(g, view, b, L)
    drawLines(g, view, d.cons, L.look, k > 1.6 ? 3 : 2)
    hits = drawStars(g, view, d.stars, L.look)
    if (d.deep && k > 1.6) hits = hits.concat(drawStars(g, view, d.deep, L.look, { maglim: Math.min(7, L.look.star.maglim + Math.log2(k) * 1.2) }))
    drawPlate(g, view, L.look)
    // the rete: turned with the sidereal time when calibrated (option 3); Khalil's stays as photographed
    g.save(); clipPath(g, { ...view, clip: { r: Rin + 2 } }); g.clip()
    const pl = working ? retePlacement(cal, lst, cal.rcap * reteScale * k) : { scale: reteScale * k, rot: 0 }
    drawRete(g, d.img[`rete-${s.instrument}`], cal, CX + ox, CY + oy, pl.scale, pl.rot, { ...L.rete, tint: L.look.reteTint })
    g.restore()
    // the brightest stars and the Moon over the rete, so the brass never hides them (as v3)
    drawStars(g, view, d.stars, L.look, { brighter: 1.6 })
    moon = drawMoon(g, view, d.moonTex, b, 26, s.dpr, L.look)
    const q = compassRing(g, CX, CY, R, Rin, s.qibla, !working, L)
    if (cl === 'all' || cl === 'front') clouds(g, d, s, L, 'front', R)
    const b13 = R - 13
    // cardinal points of the ring: the map view has east on the right, the looking-up view on the left
    labels = { n: [CX, CY - b13], s: [CX, CY + b13], e: [working ? CX + b13 : CX - b13, CY], w: [working ? CX - b13 : CX + b13, CY], q }
  }
  return { view, hits, moon, b, R, Rin, labels }
}
