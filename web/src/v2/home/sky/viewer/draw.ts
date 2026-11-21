// The full sky viewer's drawing (release 1.3.1, add-on 0072-add236 §4): one pass over the existing engine, for a view
// state and a moment. The night's air, Milky Way, stars, constellation lines and Moon are the home sky's own
// (engine/full.ts, draw.ts); the day state (frame 07) fades the stars and the band by the Sun's altitude and blends
// the air to the day's blue; the planets and the Sun are drawn here; the labels go through pickLabels.
import type { Lang } from '../../../../../../shared/api'
import type { Bodies, PlanetPlace } from '../engine/astro'
import { drawLines, drawMilkyWay, drawMoon, drawStars, projectDate, type Catalog, type Hit, type Pixels, type View } from '../engine/draw'
import { DAY_MOON_LOOK, NIGHT_LOOK, altOfRow, drawGround, drawSun, nightAir } from '../engine/full'
import type { Cons } from '../engine/draw'
import type { Names } from '../engine/load'
import { planetLabel, starLabel } from '../info'
import { dayness, pickLabels, type Box, type LabelCand } from '../engine/viewer'
import type { SkyText } from '../strings'

export type Hits = {
  stars: Hit[]
  moon: { x: number; y: number; r: number } | null
  sun: { x: number; y: number; r: number } | null
  planets: { p: PlanetPlace; x: number; y: number }[]
  labels: LabelCand[]
}
export type DrawIn = {
  g: CanvasRenderingContext2D
  v: View
  W: number
  H: number
  dpr: number
  at: Date
  place: { lat: number; lng: number }
  lang: Lang
  t: SkyText
  stars: Catalog
  deep: Catalog | null
  cons: Cons
  names: Names
  moonTex: Pixels
  mw: Pixels | null
  fov: number
  /** while the view moves: the band at a low resolution, and no labels */
  moving: boolean
  avoid: Box[]
  /** the viewer's computed bodies (cached by the caller per moment) */
  b: Bodies
  pl: PlanetPlace[]
}

type RGB = [number, number, number]
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const css = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`
/** The day's blue by altitude (frame 07): pale near the horizon, deeper overhead. */
const dayAir = (alt: number): RGB => mix([168, 198, 232], [62, 112, 186], Math.max(0, Math.min(1, alt / 70)))
/** The sky's colour at an altitude, the night's blended to the day's by the Sun's altitude (a warm band low in the twilight). */
export function airColor(alt: number, day: number): RGB {
  let c = mix(nightAir(alt), dayAir(Math.max(0, alt)), day)
  if (alt < 0) c = mix(c, [90, 100, 118], day * 0.6)
  return c
}
/** The label's text colour and halo for a night and a day sky. */
export const LABEL_INK = { night: '#f3e3b8', day: '#fff' }

function drawAir(g: CanvasRenderingContext2D, v: View, W: number, H: number, day: number) {
  const gr = g.createLinearGradient(0, 0, 0, H)
  for (let i = 0; i <= 32; i++) gr.addColorStop(i / 32, css(airColor(altOfRow(v, (i / 32) * H), day)))
  g.fillStyle = gr
  g.fillRect(0, 0, W, H)
}

/** A planet's disc: a ring of light and a bright core, the size by its magnitude. */
function drawPlanet(g: CanvasRenderingContext2D, x: number, y: number, mag: number, a: number) {
  const r = Math.max(2.4, Math.min(6, 3.4 - mag * 0.5))
  g.save()
  g.globalAlpha = a
  const gl = g.createRadialGradient(x, y, 0, x, y, r * 4)
  gl.addColorStop(0, 'rgba(255,226,160,0.55)')
  gl.addColorStop(1, 'rgba(255,226,160,0)')
  g.fillStyle = gl
  g.beginPath()
  g.arc(x, y, r * 4, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#fff1cf'
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(240,200,120,0.9)'
  g.lineWidth = 1.2
  g.beginPath()
  g.arc(x, y, r + 3, 0, Math.PI * 2)
  g.stroke()
  g.restore()
}

/** The Moon's apparent size on the map (exaggerated, as the home's): it grows a little as the view closes in. */
export const moonSize = (fov: number) => Math.round(26 + (100 - fov) * 0.25)

export function drawViewer(o: DrawIn): Hits {
  const { g, v, W, H, dpr, b } = o
  const day = dayness(b.sun.alt)
  const night = 1 - day
  g.clearRect(0, 0, W, H)
  drawAir(g, v, W, H, day)
  let starHits: Hit[] = []
  if (night > 0.02) {
    if (o.mw) drawMilkyWay(g, v, o.mw, { ...NIGHT_LOOK, mw: { ...NIGHT_LOOK.mw, gain: 0.85, alpha: night } }, o.moving ? 0.25 : 0.6)
    drawLines(g, v, o.cons, { ...NIGHT_LOOK, lines: `rgba(190,205,235,${0.2 * night})` }, 3)
    const look = { ...NIGHT_LOOK, star: { ...NIGHT_LOOK.star, alpha: night } }
    starHits = drawStars(g, v, o.stars, look)
    if (o.deep && o.fov < 55) starHits = starHits.concat(drawStars(g, v, o.deep, look, { maglim: Math.min(7, 5.5 + Math.log2(100 / o.fov) * 0.9) }))
  }
  // the Moon (by day the paler look), the Sun and the planets
  const mp = projectDate(v, b.moon.ra, b.moon.dec)
  const moon = b.moon.alt > -4 || (mp && mp[2] > -4) ? drawMoon(g, v, o.moonTex, b, moonSize(o.fov), dpr, day > 0.5 ? DAY_MOON_LOOK : NIGHT_LOOK) : null
  let sun: Hits['sun'] = null
  const sp = projectDate(v, b.sun.ra, b.sun.dec)
  if (sp && sp[2] > -3) {
    const r = 15 + (100 - o.fov) * 0.1
    drawSun(g, sp[0], sp[1], r)
    sun = { x: sp[0], y: sp[1], r }
  }
  const pls: Hits['planets'] = []
  for (const p of o.pl) {
    const q = projectDate(v, p.ra, p.dec)
    if (!q || q[2] < -1.5) continue
    // by day only Venus (and Jupiter) can be seen; the others fade with the Sun like the stars
    const a = Math.max(night, p.mag < -1.5 ? 1 - 0.4 * day : 0)
    if (a < 0.05) continue
    drawPlanet(g, q[0], q[1], p.mag, a)
    pls.push({ p, x: q[0], y: q[1] })
  }
  // the land under the horizon: hills, the night's near black to the day's brown
  const hz = v.hz ?? v.cy
  if (hz < H + 30) drawGround(g, W, H, hz, 'hills', css(mix([10, 13, 24], [86, 70, 58], day)), day > 0.5 ? null : [96, 84, 104])
  // the cardinal and intercardinal points along the horizon
  const t = o.t
  g.save()
  g.font = `500 13px 'IBM Plex Sans Arabic', 'IBM Plex Sans', sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  const lab = day > 0.5 ? LABEL_INK.day : LABEL_INK.night
  const compass: [number, string, boolean][] = [[0, t.points.n, true], [45, `${t.points.n} ${t.points.e}`, false], [90, t.points.e, true], [135, `${t.points.s} ${t.points.e}`, false], [180, t.points.s, true], [225, `${t.points.s} ${t.points.w}`, false], [270, t.points.w, true], [315, `${t.points.n} ${t.points.w}`, false]]
  const azs = compass.filter(([az]) => {
    const dAz = ((((az - (v.az0 ?? 180)) % 360) + 540) % 360) - 180
    return Math.abs(dAz) < o.fov / 2 + 4
  })
  for (const [az, name, main] of azs) {
    const x = v.cx - (v.east ?? 1) * v.scale * ((((az - (v.az0 ?? 180)) % 360) + 540) % 360 - 180) * (Math.PI / 180)
    const y = hz + 22
    if (y > H - 4 || x < 24 || x > W - 24) continue
    g.strokeStyle = 'rgba(255,255,255,0.5)'
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(x, hz + 4)
    g.lineTo(x, hz + 11)
    g.stroke()
    g.globalAlpha = main ? 1 : 0.62
    g.strokeStyle = 'rgba(4,8,24,0.85)'
    g.lineWidth = 3.4
    g.strokeText(name, x, y)
    g.fillStyle = lab
    g.fillText(name, x, y)
    g.globalAlpha = 1
  }
  g.restore()
  // the names: planets, the Sun and the Moon first, then the stars by brightness, none over another or the controls
  const labels: LabelCand[] = []
  if (!o.moving) {
    g.save()
    g.font = `500 13px 'IBM Plex Sans Arabic', 'IBM Plex Sans', sans-serif`
    const rtl = o.lang === 'ar' || o.lang === 'ur' || o.lang === 'fa' || o.lang === 'ps' || o.lang === 'ku'
    const cand = (id: string, text: string, x: number, y: number, rank: number, off: number) => {
      const w = Math.ceil(g.measureText(text).width) + 2
      const right = { x: x + off, y: y - 10 }, left = { x: x - off - w, y: y - 10 }
      const first = rtl ? left : right, second = rtl ? right : left
      labels.push({ id: id + '\u0000' + text, x: first.x, y: first.y, w, h: 20, rank, alts: [second, { x: first.x, y: first.y - 22 }, { x: second.x, y: second.y + 22 }] })
    }
    for (const p of pls) cand(`pl-${p.p.id}`, planetLabel(p.p.id, o.lang), p.x, p.y, 0, 12)
    if (moon) cand('moon', t.moon, moon.x, moon.y, 0, moon.r + 6)
    if (sun) cand('sun', t.v.sun, sun.x, sun.y, 0, sun.r + 6)
    if (night > 0.3) {
      const lim = 1.7 + 1.6 * Math.log2(100 / o.fov)
      for (const h of starHits) {
        if (h.mag > lim) continue
        const name = starLabel(h.cat, h.i, o.names, o.lang)
        if (name) cand(`st-${h.cat === o.stars ? 'a' : 'd'}${h.i}`, name, h.x, h.y, 1 + h.mag * 0.3, 8)
      }
    }
    g.restore()
  }
  const placed = pickLabels(labels, { x: 4, y: 4, w: W - 8, h: H - 8 }, o.avoid)
  g.save()
  g.font = `500 13px 'IBM Plex Sans Arabic', 'IBM Plex Sans', sans-serif`
  g.textBaseline = 'middle'
  g.textAlign = 'left'
  g.lineJoin = 'round'
  for (const l of placed) {
    const text = l.id.split('\u0000')[1]
    g.strokeStyle = day > 0.5 ? 'rgba(20,40,80,0.8)' : 'rgba(4,8,24,0.92)'
    g.lineWidth = 3.6
    g.strokeText(text, l.x + 1, l.y + 10)
    g.fillStyle = day > 0.5 ? LABEL_INK.day : LABEL_INK.night
    g.fillText(text, l.x + 1, l.y + 10)
  }
  g.restore()
  return { stars: starHits, moon, sun, planets: pls, labels: placed }
}

