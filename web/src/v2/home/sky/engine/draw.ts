// «سماء» options: the sky's drawing on a 2D canvas (improvements 1, 9 and 10). Canvas 2D everywhere, so the same
// code runs on Android 10's WebView 74 and the oldest supported iPhone, and the approved mockups' look
// (relay/w1/0072-review-queue/sky-0072/directions-night/tools/page.js) carries over.
// - The stars: a sharp point and a soft glow by magnitude, coloured by their B−V (colors.ts), added light.
// - The Milky Way: NASA SVS «Deep Star Maps 2020», reprojected pixel by pixel into the view.
// - The Moon: a sphere textured with NASA SVS «CGI Moon Kit», lit from the Sun's computed direction (phase), the
//   night side by the earthshine.
// - Every position from astro.ts (astronomy-engine for the Sun, the Moon and the sidereal time).
import { almucantar, astrolabeInverse, astrolabeXY, D2R, equatorial, horizontal, R2D, zenithInverse, zenithXY, type Bodies, type ReteCal } from './astro'
import { starRgb } from './colors'

export type Catalog = { n: number; hip: Int32Array; ra: Float32Array; de: Float32Array; mag: Float32Array; bv: (number | null)[]; con: Uint8Array; dist: Float32Array; cons: string[] }
export type Pixels = { w: number; h: number; data: Uint8ClampedArray }
export type Cons = { source?: string; names: Record<string, { la: string; en: string; ar: string; fr?: string; es?: string; tr?: string; hi?: string; rank: number; at: [number, number] }>; lines: { id: string; rank: number; lines: [number, number][][] }[] }

/** The view: a projection about the screen point (cx, cy), zoomed by k and shifted by (ox, oy); `clip` is the
 *  instrument's window (a circle of radius r, or an ellipse). `prec` puts J2000 coordinates on the date's equator. */
export type View = {
  kind: 'astrolabe' | 'zenith' | 'horizon'
  cx: number
  cy: number
  /** astrolabe: the equator's radius; zenith: the horizon's radius, before the zoom. */
  scale: number
  lst: number
  lat: number
  k: number
  ox: number
  oy: number
  clip: { r: number } | { a: number; b: number; th: number } | Rect
  prec: (ra: number, de: number) => [number, number]
  /** horizon (the full sky of «السماء», add-on 0072-add220 §4, as the night board's tools/render.py): the azimuth at the
   *  middle of the view, the horizon's y before the zoom, and +1 when east is on the right (the reading's start in
   *  Arabic, as SkyLight), −1 when it is on the left. `scale` is then the pixels per radian along the horizon. */
  az0?: number
  hz?: number
  east?: 1 | -1
}
export type Rect = { x: number; y: number; w: number; h: number }
const isRect = (c: View['clip']): c is Rect => 'w' in c
/** Braun's cylindrical stereographic projection (a flat horizon; east and west along it), unzoomed offsets from the
 *  view's centre: x by the azimuth, y by 2·tan(alt/2). */
export function horizonXY(v: View, alt: number, az: number): [number, number] {
  const dAz = ((((az - (v.az0 ?? 180)) % 360) + 540) % 360) - 180
  return [-(v.east ?? 1) * v.scale * dAz * D2R, (v.hz ?? v.cy) - v.cy - 2 * v.scale * Math.tan((alt * D2R) / 2)]
}
export function horizonInverse(v: View, dx: number, dy: number): { alt: number; az: number } {
  const az = (v.az0 ?? 180) - ((v.east ?? 1) * dx) / v.scale * R2D
  const alt = 2 * Math.atan(((v.hz ?? v.cy) - v.cy - dy) / (2 * v.scale)) * R2D
  return { alt, az: ((az % 360) + 360) % 360 }
}
/** Screen position and altitude of a J2000 point; null when it falls outside the projection's useful range. */
export function project(v: View, ra0: number, de0: number): [number, number, number] | null {
  const [ra, de] = v.prec(ra0, de0)
  return projectDate(v, ra, de)
}
/** The same for a point already on the date's equator (the Sun, the Moon). */
export function projectDate(v: View, ra: number, de: number): [number, number, number] | null {
  const { alt, az } = horizontal(v.lst - ra, de, v.lat)
  let dx: number, dy: number
  if (v.kind === 'astrolabe') {
    if (de < -70) return null
    ;[dx, dy] = astrolabeXY(ra, de, v.lst, v.scale)
  } else if (v.kind === 'horizon') {
    if (alt < -20) return null
    ;[dx, dy] = horizonXY(v, alt, az)
  } else {
    if (alt < -30) return null
    ;[dx, dy] = zenithXY(alt, az, v.scale)
  }
  return [v.cx + v.ox + v.k * dx, v.cy + v.oy + v.k * dy, alt]
}
/** The screen point → the date's (ra, dec). */
export function unproject(v: View, x: number, y: number): [number, number] {
  const dx = (x - v.cx - v.ox) / v.k, dy = (y - v.cy - v.oy) / v.k
  if (v.kind === 'astrolabe') return astrolabeInverse(dx, dy, v.lst, v.scale)
  const { alt, az } = v.kind === 'horizon' ? horizonInverse(v, dx, dy) : zenithInverse(dx, dy, v.scale)
  const { ha, dec } = equatorial(alt, az, v.lat)
  return [((v.lst - ha) % 360 + 360) % 360, dec]
}
export function clipPath(g: CanvasRenderingContext2D, v: View) {
  g.beginPath()
  if (isRect(v.clip)) g.rect(v.clip.x, v.clip.y, v.clip.w, v.clip.h)
  else if ('r' in v.clip) g.arc(v.cx, v.cy, v.clip.r, 0, Math.PI * 2)
  else g.ellipse(v.cx, v.cy, v.clip.a, v.clip.b, v.clip.th, 0, Math.PI * 2)
}
const inClip = (v: View, x: number, y: number, m = 0) => {
  if (isRect(v.clip)) return x >= v.clip.x - m && x <= v.clip.x + v.clip.w + m && y >= v.clip.y - m && y <= v.clip.y + v.clip.h + m
  if ('r' in v.clip) return Math.hypot(x - v.cx, y - v.cy) <= v.clip.r + m
  const c = Math.cos(-v.clip.th), s = Math.sin(-v.clip.th), dx = x - v.cx, dy = y - v.cy
  const u = dx * c - dy * s, w = dx * s + dy * c
  return (u / (v.clip.a + m)) ** 2 + (w / (v.clip.b + m)) ** 2 <= 1
}
const clipR = (v: View) => (isRect(v.clip) ? Math.hypot(v.clip.w, v.clip.h) / 2 : 'r' in v.clip ? v.clip.r : Math.max(v.clip.a, v.clip.b))
/** The box the view draws in (CSS px). */
const clipBox = (v: View): Rect => {
  if (isRect(v.clip)) return v.clip
  const R = clipR(v)
  return { x: v.cx - R, y: v.cy - R, w: 2 * R, h: 2 * R }
}

// ---- The look of a direction and a time
export type Look = {
  /** the window's sky: radial gradient centre → edge */
  sky: [string, string]
  mw: { gain: number; floor: number; tint: [number, number, number]; sat: number; alpha: number }
  star: { size: number; glow: number; sat: number; alpha: number; maglim: number; warm: number }
  lines: string | null
  /** stars below the horizon on the plate (astrolabe): their light multiplied by this */
  below: number
  horizon: string | null
  moon: { halo: number; haloRgb: [number, number, number]; tint: [number, number, number]; earthshine: number; ring: number; alpha: number }
  /** a colour laid softly over the brass (soft-light), the direction's light on it */
  reteTint?: [number, number, number, number]
}

// ---- The Milky Way, reprojected
/** Draws the band into the window: each screen pixel (at `res` pixels per CSS pixel) sampled from the equirectangular
 *  map (centred on 0h, right ascension increasing to the left), its faint floor taken out, tinted, and added. */
export function drawMilkyWay(g: CanvasRenderingContext2D, v: View, mw: Pixels, look: Look, res = 1) {
  if (look.mw.alpha <= 0) return
  const box = clipBox(v)
  const x0 = Math.floor(box.x), y0 = Math.floor(box.y), n = Math.ceil(box.w), nh = Math.ceil(box.h)
  const W = Math.max(1, Math.round(n * res)), WH = Math.max(1, Math.round(nh * res))
  const img = new ImageData(W, WH)
  const d = img.data, src = mw.data, MW = mw.w, MH = mw.h
  const { gain, floor, tint, sat, alpha } = look.mw
  // horizon: the band fades into the air toward the horizon (render.py: × clip(alt / 25))
  const low = v.kind === 'horizon'
  for (let j = 0; j < WH; j++) {
    const y = y0 + (j + 0.5) / res
    for (let i = 0; i < W; i++) {
      const x = x0 + (i + 0.5) / res
      if (!inClip(v, x, y, 2)) continue
      const [ra, de] = unproject(v, x, y)
      if (!Number.isFinite(de)) continue
      // bilinear sample
      const u = (((0.5 - ra / 360) % 1) + 1) % 1 * MW - 0.5, w = (0.5 - de / 180) * MH - 0.5
      const iu = Math.floor(u), iw = Math.max(0, Math.min(MH - 2, Math.floor(w))), fu = u - iu, fw = w - iw
      const a = (iu + MW) % MW, b = (iu + 1 + MW) % MW
      const p00 = (iw * MW + a) * 4, p10 = (iw * MW + b) * 4, p01 = ((iw + 1) * MW + a) * 4, p11 = ((iw + 1) * MW + b) * 4
      let r = 0, gg = 0, bb = 0
      for (let c = 0; c < 3; c++) {
        const s = (src[p00 + c] * (1 - fu) + src[p10 + c] * fu) * (1 - fw) + (src[p01 + c] * (1 - fu) + src[p11 + c] * fu) * fw
        if (c === 0) r = s
        else if (c === 1) gg = s
        else bb = s
      }
      const L = (r + gg + bb) / 3
      let k = Math.max(0, L - floor) * gain / Math.max(1, L)
      if (low) {
        const alt = horizontal(v.lst - ra, de, v.lat).alt
        k *= Math.max(0, Math.min(1, alt / 25))
      }
      const o = (j * W + i) * 4
      d[o] = Math.min(255, (L + (r - L) * sat) * k * tint[0])
      d[o + 1] = Math.min(255, (L + (gg - L) * sat) * k * tint[1])
      d[o + 2] = Math.min(255, (L + (bb - L) * sat) * k * tint[2])
      d[o + 3] = 255
    }
  }
  const c = document.createElement('canvas')
  c.width = W; c.height = WH
  c.getContext('2d')!.putImageData(img, 0, 0)
  g.save(); clipPath(g, v); g.clip()
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha; g.imageSmoothingEnabled = true
  g.drawImage(c, x0, y0, n, nh)
  g.restore()
}

// ---- Constellation figures
export function drawLines(g: CanvasRenderingContext2D, v: View, cons: Cons, look: Look, rank = 2) {
  if (!look.lines) return
  g.save(); clipPath(g, v); g.clip()
  g.strokeStyle = look.lines; g.lineWidth = 0.55
  for (const c of cons.lines) {
    if (c.rank > rank) continue
    for (const ln of c.lines) {
      g.beginPath()
      let on = false
      let px = 0
      for (const [a, d] of ln) {
        const p = project(v, (a + 360) % 360, d)
        if (!p || (v.kind !== 'astrolabe' && p[2] < 0)) { on = false; continue }
        // the flat horizon wraps at its back: a segment that jumps across more than half the circle is not drawn
        if (on && v.kind === 'horizon' && Math.abs(p[0] - px) > Math.PI * v.scale * v.k) on = false
        on ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); on = true
        px = p[0]
      }
      g.stroke()
    }
  }
  g.restore()
}

// ---- Stars
const sprites = new Map<string, HTMLCanvasElement>()
/** A soft glow, drawn once per colour: the light of a star spread as exp(−r²) plus a faint wide wing. */
function glowSprite(rgb: [number, number, number]): HTMLCanvasElement {
  const key = rgb.join(',')
  let c = sprites.get(key)
  if (c) return c
  c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  const [r, gg, b] = rgb
  gr.addColorStop(0, `rgba(${r},${gg},${b},0.55)`); gr.addColorStop(0.18, `rgba(${r},${gg},${b},0.22)`); gr.addColorStop(0.45, `rgba(${r},${gg},${b},0.06)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`)
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  sprites.set(key, c)
  return c
}
const mix = (c: [number, number, number], s: number, warm: number): [number, number, number] => {
  const L = (c[0] + c[1] + c[2]) / 3
  const q = (x: number) => Math.round((L + (x - L) * s) / 8) * 8 // a few colours, so the glows are drawn once each
  return [Math.min(255, q(c[0]) + warm), Math.min(255, q(c[1]) + warm * 0.6), Math.max(0, q(c[2]) - warm * 0.4)]
}
export type Hit = { x: number; y: number; i: number; cat: Catalog; mag: number }
/** Draws the catalogue's stars brighter than `maglim` inside the window; returns where each one was drawn (for taps).
 *  `only` limits to stars brighter than a magnitude (the bright ones above the rete). */
export function drawStars(g: CanvasRenderingContext2D, v: View, cat: Catalog, look: Look, opts: { maglim?: number; brighter?: number; sizeK?: number } = {}): Hit[] {
  const hits: Hit[] = []
  const maglim = opts.maglim ?? look.star.maglim
  const sk = (opts.sizeK ?? 1) * look.star.size * Math.min(1.6, 0.85 + 0.15 * v.k)
  g.save(); clipPath(g, v); g.clip()
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < cat.n; i++) {
    const m = cat.mag[i]
    if (m > maglim) break // the catalogue is sorted by magnitude
    if (opts.brighter != null && m > opts.brighter) break
    const p = project(v, cat.ra[i], cat.de[i])
    if (!p) continue
    const [x, y, alt] = p
    if (!inClip(v, x, y, 3)) continue
    let a = look.star.alpha
    if (v.kind !== 'astrolabe') {
      if (alt < 0) continue
      a *= 1 - 0.35 * Math.max(0, (15 - alt) / 15) // the air's extinction near the horizon
    } else if (alt < 0) a *= look.below
    if (a <= 0.01) continue
    const rgb = mix(starRgb(cat.bv[i]), look.star.sat, look.star.warm)
    // flux ∝ 10^(−0.4 m): the core's radius and the glow's size follow its root (a photograph's response)
    const f = Math.pow(10, -0.4 * (m - 1))
    const core = Math.max(0.3, Math.min(2.2, 0.62 * Math.pow(f, 0.28))) * sk
    const ca = Math.max(0.18, Math.min(1, 0.32 + 0.7 * Math.pow(f, 0.35))) * a
    if (m < 3.6) {
      const gs = core * (5 + 9 * look.star.glow * Math.min(1.4, Math.pow(f, 0.3)))
      g.globalAlpha = Math.min(1, 0.55 + 0.45 * look.star.glow) * a
      g.drawImage(glowSprite(rgb), x - gs, y - gs, gs * 2, gs * 2)
    }
    g.globalAlpha = ca
    g.fillStyle = `rgb(${Math.min(255, rgb[0] + 30)},${Math.min(255, rgb[1] + 30)},${Math.min(255, rgb[2] + 30)})`
    g.beginPath(); g.arc(x, y, core, 0, Math.PI * 2); g.fill()
    hits.push({ x, y, i, cat, mag: m })
  }
  g.restore()
  return hits
}

// ---- The plate: the city's horizon and the dim sky below it (astrolabe)
export function drawPlate(g: CanvasRenderingContext2D, v: View, look: Look) {
  if (v.kind !== 'astrolabe' || !look.horizon) return
  const pts = almucantar(v.lat, v.lst, v.scale).map(([dx, dy]) => [v.cx + v.ox + v.k * dx, v.cy + v.oy + v.k * dy])
  g.save(); clipPath(g, v); g.clip()
  // below the horizon: everything outside the almucantar 0 circle, darkened
  g.beginPath(); g.rect(v.cx - 2000, v.cy - 2000, 4000, 4000)
  pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fillStyle = `rgba(4,8,22,${Math.min(0.62, 0.9 - look.below)})`
  g.fill('evenodd')
  g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.strokeStyle = look.horizon; g.lineWidth = 0.8; g.setLineDash([2, 3]); g.stroke()
  g.restore()
}

// ---- The Moon, a lit sphere
/** The Moon as a sphere of `d` CSS pixels (drawn at `dpr`), lit from the Sun: the phase angle i and the bright limb's
 *  screen angle (from the screen's up, clockwise) place the Sun's direction; the night side gets the earthshine, the
 *  sunlight reflected by the Earth (strongest near new Moon, when the Earth seen from the Moon is nearly full).
 *  `north`: the screen angle of celestial north at the Moon (the face's orientation). */
const EXPOSE = 2.9
export function moonSprite(tex: Pixels, d: number, dpr: number, b: Bodies, limbScreen: number, north: number, look: Look): HTMLCanvasElement {
  const N = Math.max(8, Math.round(d * dpr))
  const c = document.createElement('canvas'); c.width = c.height = N
  const g = c.getContext('2d')!
  const img = g.createImageData(N, N), out = img.data
  const i = b.phaseAngle * D2R
  // the Sun's direction in the view frame (x right, y up, z toward the viewer)
  const lx = Math.sin(limbScreen * D2R), ly = Math.cos(limbScreen * D2R)
  const S = [Math.sin(i) * lx, Math.sin(i) * ly, Math.cos(i)]
  const earth = ((1 - Math.cos(i)) / 2) * look.moon.earthshine // the Earth's lit fraction seen from the Moon
  const cn = Math.cos(north * D2R), sn = Math.sin(north * D2R)
  const TW = tex.w, TH = tex.h, T = tex.data, [tr, tg, tb] = look.moon.tint
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const u = ((px + 0.5) / N) * 2 - 1, w = 1 - ((py + 0.5) / N) * 2
      const rr = u * u + w * w
      if (rr > 1) continue
      const z = Math.sqrt(1 - rr)
      // the face: screen → lunar frame (north up), by the north's angle
      const fu = u * cn - w * sn, fw = u * sn + w * cn
      const lat = Math.asin(fw), lon = Math.atan2(fu, z)
      const tu = Math.floor((0.5 + lon / (2 * Math.PI)) * TW) % TW, tv = Math.min(TH - 1, Math.floor((0.5 - lat / Math.PI) * TH))
      const t = (tv * TW + tu) * 4
      const sun = Math.max(0, u * S[0] + w * S[1] + z * S[2])
      // a soft terminator (the Sun is half a degree wide) and Lommel–Seeliger-like limb brightening for the lit side
      const lit = sun > 0 ? (sun / (sun + z * 0.6 + 1e-3)) * 1.55 : 0
      const shine = earth * (0.25 + 0.75 * z)
      const L = Math.min(1.25, lit + shine)
      const edge = Math.min(1, (1 - Math.sqrt(rr)) * N * 0.5) // antialiased rim
      const o = (py * N + px) * 4
      // exposure: the Moon's albedo is low (the map's highlands about 0.5), the eye sees it near white; a soft
      // shoulder keeps the highlands' detail instead of clipping them
      out[o] = 255 * (1 - Math.exp(-(T[t] / 255) * L * tr * EXPOSE))
      out[o + 1] = 255 * (1 - Math.exp(-(T[t + 1] / 255) * L * tg * EXPOSE))
      out[o + 2] = 255 * (1 - Math.exp(-(T[t + 2] / 255) * L * tb * EXPOSE))
      // the lit part opaque; the night side only as bright as its earthshine (the sky behind is darker still)
      out[o + 3] = Math.round(255 * edge * Math.min(1, lit * 8 + shine * 5))
    }
  }
  g.putImageData(img, 0, 0)
  return c
}
/** Where the Moon's bright limb and celestial north point on the screen at the Moon (degrees from up, clockwise),
 *  measured from the projection itself; `trueFace` keeps the face as seen in the sky (east left of north) on a map
 *  view whose east is on the right. */
export function moonScreenAngles(v: View, b: Bodies): { limb: number; north: number } {
  const p0 = projectDate(v, b.moon.ra, b.moon.dec)!, pn = projectDate(v, b.moon.ra, b.moon.dec + 0.5)!
  const north = Math.atan2(pn[0] - p0[0], -(pn[1] - p0[1])) * R2D
  // east is 90° counter-clockwise of north on the real sky (looking up); the limb's PA is from north through east
  return { north, limb: north - b.limbPA }
}
export function drawMoon(g: CanvasRenderingContext2D, v: View, tex: Pixels, b: Bodies, d: number, dpr: number, look: Look): { x: number; y: number; r: number } | null {
  const p = projectDate(v, b.moon.ra, b.moon.dec)
  if (!p || !inClip(v, p[0], p[1], -d / 2)) return null
  const [x, y, alt] = p
  if (v.kind !== 'astrolabe' && alt < -1) return null
  const dim = v.kind === 'astrolabe' && alt < 0 ? look.below : 1
  const { limb, north } = moonScreenAngles(v, b)
  const D = d * Math.min(2.5, 0.85 + 0.15 * v.k)
  g.save(); clipPath(g, v); g.clip()
  // the glow in the air around it, as bright as the lit fraction
  const [hr, hg, hb] = look.moon.haloRgb
  const H = look.moon.halo * (0.35 + 0.65 * b.fraction) * dim
  const gr = g.createRadialGradient(x, y, D * 0.45, x, y, D * 4.5)
  gr.addColorStop(0, `rgba(${hr},${hg},${hb},${0.26 * H})`); gr.addColorStop(0.3, `rgba(${hr},${hg},${hb},${0.08 * H})`); gr.addColorStop(1, `rgba(${hr},${hg},${hb},0)`)
  g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(x, y, D * 4.5, 0, Math.PI * 2); g.fill()
  if (look.moon.ring > 0) {
    // the 22° halo of thin ice cloud, faint (a natural ring, not a drawn frame)
    const rr = D * 3.1
    const ring = g.createRadialGradient(x, y, rr * 0.88, x, y, rr * 1.08)
    ring.addColorStop(0, `rgba(${hr},${hg},${hb},0)`); ring.addColorStop(0.5, `rgba(${hr},${hg},${hb},${0.07 * look.moon.ring * dim})`); ring.addColorStop(1, `rgba(${hr},${hg},${hb},0)`)
    g.fillStyle = ring; g.beginPath(); g.arc(x, y, rr * 1.1, 0, Math.PI * 2); g.fill()
  }
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = look.moon.alpha * dim
  g.drawImage(moonSprite(tex, D, dpr, b, limb, north, look), x - D / 2, y - D / 2, D, D)
  g.restore()
  return { x, y, r: D / 2 }
}

// ---- The rete: the photograph as it is, turned to the sidereal time, with a brass sheen and its shadow on the plate
export function drawRete(g: CanvasRenderingContext2D, img: CanvasImageSource, cal: ReteCal, cx: number, cy: number, scale: number, rot: number, opts: { alpha: number; shadow: number; sheen: number; contrast: number; tint?: [number, number, number, number] }) {
  const w = cal.w * scale, h = cal.h * scale
  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.translate(cx, cy); ctx.rotate(rot * D2R); ctx.drawImage(img, -cal.cx * scale, -cal.cy * scale, w, h)
  }
  // shadow first: the rete lifted a little off the plate
  if (opts.shadow > 0) {
    // only the shadow: the image drawn far off the canvas, its shadow brought back (no canvas filter needed, which
    // older WebKit lacks). The shadow's offset is in device pixels, so the transform's scale is read back.
    const t = g.getTransform(), sx = Math.hypot(t.a, t.b)
    g.save(); g.globalAlpha = opts.shadow
    g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 6 * sx; g.shadowOffsetX = (2.2 + 20000) * sx; g.shadowOffsetY = 3.2 * sx
    g.translate(-20000, 0)
    draw(g); g.restore()
  }
  // the brass, with a sheen of light across it (soft-light over the brass alone)
  const S = Math.ceil(Math.max(w, h) * 1.5) + 4
  const T = g.getTransform(), px = Math.max(1, Math.hypot(T.a, T.b)) // the canvas's device pixels per CSS pixel
  const off = document.createElement('canvas'); off.width = off.height = Math.ceil(S * px)
  const o = off.getContext('2d')!
  o.scale(px, px); o.translate(S / 2 - cx, S / 2 - cy)
  o.save(); if (opts.contrast !== 1) o.filter = `contrast(${opts.contrast}) saturate(${0.96 + 0.06 * opts.contrast})`; draw(o); o.restore()
  if (opts.sheen > 0) {
    o.save(); o.globalCompositeOperation = 'source-atop'
    const R = Math.max(w, h) / 2
    const sh = o.createLinearGradient(cx - R, cy - R, cx + R * 0.6, cy + R)
    sh.addColorStop(0, `rgba(255,240,205,${0.42 * opts.sheen})`); sh.addColorStop(0.35, `rgba(255,236,190,${0.10 * opts.sheen})`); sh.addColorStop(0.55, 'rgba(0,0,0,0)'); sh.addColorStop(1, `rgba(20,10,0,${0.28 * opts.sheen})`)
    o.fillStyle = sh; o.fillRect(cx - S, cy - S, S * 2, S * 2)
    o.restore()
  }
  if (opts.tint) {
    o.save(); o.globalCompositeOperation = 'source-atop'
    o.fillStyle = `rgba(${opts.tint[0]},${opts.tint[1]},${opts.tint[2]},${opts.tint[3]})`; o.fillRect(cx - S, cy - S, S * 2, S * 2)
    o.restore()
  }
  g.save(); g.globalAlpha = opts.alpha; g.drawImage(off, cx - S / 2, cy - S / 2, S, S); g.restore()
}

// ---- Clouds: a photograph's cloud faded by its own soft shape (page.js `veil`), the cards' area kept clear
/** One reusable scratch canvas for the veils (no new canvas per cloud). */
let scratch: HTMLCanvasElement | null = null
export function veil(g: CanvasRenderingContext2D, im: CanvasImageSource & { width: number; height: number }, W: number, H: number, dpr: number, x: number, y: number, w: number, alpha: number, o: { flip?: boolean; blur?: number; cx: number; cy: number; rx: number; ry: number; cutTop?: number; tint?: [number, number, number, number] }) {
  const h = (w * im.height) / im.width
  const top = o.cutTop ?? 430
  // only the box the cloud can show in: its image ∩ its soft shape ∩ above the cards (add-on 0072-add140 E3: the
  // clouds were drawn on full-size canvases five times over)
  const bx0 = Math.max(0, x, o.cx - o.rx), by0 = Math.max(0, y, o.cy - o.ry)
  const bx1 = Math.min(W, x + w, o.cx + o.rx), by1 = Math.min(H, y + h, o.cy + o.ry, top + 50)
  if (bx1 <= bx0 || by1 <= by0) return
  const bw = bx1 - bx0, bh = by1 - by0
  // soft photographs: two device pixels per CSS pixel are enough, whatever the screen
  const d = Math.min(dpr, 2)
  scratch ??= document.createElement('canvas')
  const off = scratch
  off.width = Math.ceil(bw * d); off.height = Math.ceil(bh * d)
  const c = off.getContext('2d')!
  c.setTransform(d, 0, 0, d, -bx0 * d, -by0 * d)
  c.globalCompositeOperation = 'source-over'
  c.clearRect(bx0, by0, bw, bh)
  if (o.blur) c.filter = `blur(${o.blur}px)`
  if (o.flip) { c.save(); c.translate(x + w, y); c.scale(-1, 1); c.drawImage(im, 0, 0, w, h); c.restore() } else c.drawImage(im, x, y, w, h)
  c.filter = 'none'
  if (o.tint) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(${o.tint[0]},${o.tint[1]},${o.tint[2]},${o.tint[3]})`; c.fillRect(bx0, by0, bw, bh) }
  c.globalCompositeOperation = 'destination-in'
  c.save(); c.translate(o.cx, o.cy); c.scale(1, o.ry / o.rx)
  const f = c.createRadialGradient(0, 0, o.rx * 0.15, 0, 0, o.rx)
  f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(0.55, 'rgba(0,0,0,0.8)'); f.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = f; c.fillRect(-o.rx, -o.rx, o.rx * 2, o.rx * 2); c.restore()
  if (by1 > top) {
    c.globalCompositeOperation = 'destination-out'
    const cut = c.createLinearGradient(0, top, 0, top + 50); cut.addColorStop(0, 'rgba(0,0,0,0)'); cut.addColorStop(1, 'rgba(0,0,0,1)')
    c.fillStyle = cut; c.fillRect(bx0, top, bw, by1 - top)
  }
  c.globalCompositeOperation = 'source-over'
  g.save(); g.globalAlpha = alpha; g.drawImage(off, 0, 0, off.width, off.height, bx0, by0, bw, bh); g.restore()
}
