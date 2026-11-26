// The geometry of the approved home «السماء في المحراب» (add-on 0072-add255 §2, board HomeFinal2), ported from the board's
// own generators (relay/w1/0072-review-queue/home-final/src: gen3 Arch, star_pts, geo_pattern, cartouche_d, palmette,
// glyph; gen7 sun_emblem, crescent_emblem, sparkle; gen8 kaaba, medal_svg). The maths as it is, not redrawn: the same
// numbers, the same rounding, so the paths equal the board's (worker/test/home-mihrab-0072-add255.test.ts compares them
// with the board's own output, web/src/v2/home/mihrab/geometry.gen.json). Coordinates are the board's, for 430 wide.
// No React here.

export const G = '#b8913f'
export const G2 = '#e2c27c'
export const GD = '#8f6a26'
export const GL = '#f0d58f'
export const LAP = '#13306b'
export const INK = '#2a1e14'
export const RUB = '#8a5a1c'

/** Python's f'{x:.2f}' (round half to even on the binary value, as Python does; toFixed agrees for these values). */
const f2 = (x: number) => fix(x, 2)
const f1 = (x: number) => fix(x, 1)
function fix(x: number, d: number) {
  const s = x.toFixed(d)
  // Python never writes «-0.00»
  return /^-0\.?0*$/.test(s) ? s.slice(1) : s
}

type Pt = [number, number]

/** gen3.star_pts: the 8-point star's 16 points. */
export function starPts(cx: number, cy: number, R: number, r?: number, rot = 0): string {
  const rr = r ?? (R * Math.cos((45 * Math.PI) / 180)) / Math.cos((22.5 * Math.PI) / 180)
  const out: string[] = []
  for (let i = 0; i < 16; i++) {
    const rad = i % 2 === 0 ? R : rr
    const a = ((rot + 22.5 * i - 90) * Math.PI) / 180
    out.push(`${f2(cx + rad * Math.cos(a))},${f2(cy + rad * Math.sin(a))}`)
  }
  return out.join(' ')
}

/** gen3.geo_pattern: the 8-fold star-and-cross lattice tile, as shapes (the <pattern>'s children). */
export type LatticeShape = { kind: 'star'; points: string } | { kind: 'cross'; points: string } | { kind: 'dot'; cx: number; cy: number; r: string }
export function lattice(s = 26): LatticeShape[] {
  const R = s * 0.47
  const corners: Pt[] = [
    [0, 0],
    [s, 0],
    [0, s],
    [s, s],
  ]
  const c = s / 2
  const d = s * 0.17
  return [
    ...corners.map(([x, y]) => ({ kind: 'star' as const, points: starPts(x, y, R) })),
    { kind: 'cross' as const, points: `${c},${c - d} ${c + d},${c} ${c},${c + d} ${c - d},${c}` },
    ...corners.map(([x, y]) => ({ kind: 'dot' as const, cx: x, cy: y, r: f2(s * 0.06) })),
  ]
}

function cubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, n = 60): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    out.push([u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0], u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]])
  }
  return out
}
const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1])
function resample(poly: Pt[], n: number): Pt[] {
  const d = [0]
  for (let i = 1; i < poly.length; i++) d.push(d[i - 1] + dist(poly[i - 1], poly[i]))
  const L = d[d.length - 1]
  const out: Pt[] = []
  let j = 0
  for (let i = 0; i <= n; i++) {
    const s = (L * i) / n
    while (j < d.length - 2 && d[j + 1] < s) j++
    const seg = d[j + 1] - d[j] || 1
    const t = (s - d[j]) / seg
    out.push([poly[j][0] + (poly[j + 1][0] - poly[j][0]) * t, poly[j][1] + (poly[j + 1][1] - poly[j][1]) * t])
  }
  return out
}

/** gen3.Arch: the pointed arch with its lobed (cusped) intrados and its offset lines. */
export class Arch {
  readonly cx: number
  readonly spring: number
  readonly hw: number
  readonly apex: number
  readonly bottom: number
  readonly lobes: number
  readonly depth: number
  smooth: Pt[]
  readonly inner: Pt
  constructor(cx: number, spring: number, hw: number, apex: number, bottom: number, lobes = 14, depth = 7, interior?: Pt) {
    this.cx = cx
    this.spring = spring
    this.hw = hw
    this.apex = apex
    this.bottom = bottom
    this.lobes = lobes
    this.depth = depth
    const sx = hw / 177
    const sy = (spring - apex) / 192
    const P = (dx: number, dy: number): Pt => [cx + dx * sx, spring - dy * sy]
    const right = [...cubic(P(177, 0), P(177, 80), P(115, 132), P(47, 154)), ...cubic(P(47, 154), P(25, 161), P(9, 172), P(0, 192)).slice(1)]
    const left = right.map(([x, y]): Pt => [2 * cx - x, y])
    this.smooth = [...left, ...right.slice().reverse().slice(1)]
    this.inner = interior ?? [cx, spring + 60]
  }
  private normalIn(pts: Pt[], i: number): Pt {
    const a = pts[Math.max(i - 1, 0)]
    const b = pts[Math.min(i + 1, pts.length - 1)]
    const tx = b[0] - a[0]
    const ty = b[1] - a[1]
    const L = Math.hypot(tx, ty) || 1
    const n1: Pt = [-ty / L, tx / L]
    const p = pts[i]
    const v: Pt = [this.inner[0] - p[0], this.inner[1] - p[1]]
    return n1[0] * v[0] + n1[1] * v[1] > 0 ? n1 : [-n1[0], -n1[1]]
  }
  cuspedD(closeBottom = true): string {
    const pts = resample(this.smooth, this.lobes)
    const dense = resample(this.smooth, this.lobes * 8)
    let d = `M${f2(this.cx - this.hw)} ${f2(this.bottom)} L${f2(pts[0][0])} ${f2(pts[0][1])}`
    for (let i = 0; i < this.lobes; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      const n = this.normalIn(dense, i * 8 + 4)
      const m: Pt = [(a[0] + b[0]) / 2 - n[0] * this.depth * 2, (a[1] + b[1]) / 2 - n[1] * this.depth * 2]
      d += ` Q${f2(m[0])} ${f2(m[1])} ${f2(b[0])} ${f2(b[1])}`
    }
    d += ` L${f2(this.cx + this.hw)} ${f2(this.bottom)}`
    return d + (closeBottom ? ' Z' : '')
  }
  /** gen3.Arch.offset_poly */
  offsetPoly(off: number, closeBottom = false): Pt[] {
    const dense = resample(this.smooth, 160)
    const pts = dense.map((p, i): Pt => {
      const n = this.normalIn(dense, i)
      return [p[0] - n[0] * off, p[1] - n[1] * off]
    })
    const b = this.bottom + (closeBottom ? off : 0)
    return [[this.cx - this.hw - off, b], ...pts, [this.cx + this.hw + off, b]]
  }
  offsetD(off: number, closeBottom = false): string {
    const poly = this.offsetPoly(off, closeBottom)
    return 'M' + poly.map(([x, y]) => `${f2(x)} ${f2(y)}`).join(' L') + (closeBottom ? ' Z' : '')
  }
}

/** gen6.ArchP: the Persian (four-centred) pointed arch, steep sides, soft shoulder, crisp point (the mihrab variants
 *  «إيوان» and «إطار مزخرف», add-on 0072-add255 §3). Its offsets are gen3.Arch's. */
export class ArchP extends Arch {
  constructor(cx: number, spring: number, hw: number, apex: number, bottom: number, interior?: Pt, depth = 0) {
    super(cx, spring, hw, apex, bottom, 0, depth, interior)
    const Hh = spring - apex
    const P = (fx: number, fy: number): Pt => [cx + hw * fx, spring - Hh * fy]
    const right = [...cubic(P(1, 0), P(1, 0.4), P(0.88, 0.62), P(0.66, 0.7), 50), ...cubic(P(0.66, 0.7), P(0.44, 0.8), P(0.12, 0.9), P(0, 1), 50).slice(1)]
    const left = right.map(([x, y]): Pt => [2 * cx - x, y])
    this.smooth = [...left, ...right.slice().reverse().slice(1)]
  }
  /** gen6.ArchP.edge_d */
  edgeD(closeBottom = true): string {
    const d = `M${f2(this.cx - this.hw)} ${f2(this.bottom)} ` + this.smooth.map(([x, y]) => `L${f2(x)} ${f2(y)}`).join(' ') + ` L${f2(this.cx + this.hw)} ${f2(this.bottom)}`
    return d + (closeBottom ? ' Z' : '')
  }
}

/** gen6.band_d: the closed ring between two offsets of an arch (a border band following it). */
export function bandD(A: Arch, oIn: number, oOut: number): string {
  const a = A.offsetPoly(oIn)
  const b = A.offsetPoly(oOut)
  return 'M' + a.map(([x, y]) => `${f2(x)} ${f2(y)}`).join(' L') + ' L' + b.slice().reverse().map(([x, y]) => `${f2(x)} ${f2(y)}`).join(' L') + ' Z'
}

/** gen3.cartouche_d: the elongated cartouche with ogee-pointed ends (the surah-header's title). */
export function cartoucheD(x0: number, y0: number, w: number, h: number): string {
  const x1 = x0 + w
  const m = y0 + h / 2
  const k = h * 0.62
  return (
    `M${f1(x0 + k)} ${f1(y0)} L${f1(x1 - k)} ${f1(y0)} C${f1(x1 - k * 0.45)} ${f1(y0)} ${f1(x1 - k * 0.35)} ${f1(m)} ${f1(x1)} ${f1(m)} ` +
    `C${f1(x1 - k * 0.35)} ${f1(m)} ${f1(x1 - k * 0.45)} ${f1(y0 + h)} ${f1(x1 - k)} ${f1(y0 + h)} L${f1(x0 + k)} ${f1(y0 + h)} ` +
    `C${f1(x0 + k * 0.45)} ${f1(y0 + h)} ${f1(x0 + k * 0.35)} ${f1(m)} ${f1(x0)} ${f1(m)} C${f1(x0 + k * 0.35)} ${f1(m)} ${f1(x0 + k * 0.45)} ${f1(y0)} ${f1(x0 + k)} ${f1(y0)} Z`
  )
}

/** gen3.palmette: the small marginal palmette (a drop with a rosette heart). */
export function palmetteD(cx: number, cy: number, s = 1): string {
  return (
    `M${f1(cx)} ${f1(cy - 15 * s)} C${f1(cx + 9 * s)} ${f1(cy - 8 * s)} ${f1(cx + 12 * s)} ${f1(cy + 2 * s)} ${f1(cx + 9 * s)} ${f1(cy + 8 * s)} ` +
    `C${f1(cx + 6 * s)} ${f1(cy + 13 * s)} ${f1(cx + 2 * s)} ${f1(cy + 14 * s)} ${f1(cx)} ${f1(cy + 15 * s)} ` +
    `C${f1(cx - 2 * s)} ${f1(cy + 14 * s)} ${f1(cx - 6 * s)} ${f1(cy + 13 * s)} ${f1(cx - 9 * s)} ${f1(cy + 8 * s)} ` +
    `C${f1(cx - 12 * s)} ${f1(cy + 2 * s)} ${f1(cx - 9 * s)} ${f1(cy - 8 * s)} ${f1(cx)} ${f1(cy - 15 * s)} Z`
  )
}

/** gen7.sparkle (r·.26) and gen5.sparkle (r·.28): the four-pointed star's points. */
export function sparklePts(x: number, y: number, r: number, k = 0.26): string {
  const q = (v: number) => +v.toFixed(6)
  return [
    [x, y - r],
    [x + r * k, y - r * k],
    [x + r, y],
    [x + r * k, y + r * k],
    [x, y + r],
    [x - r * k, y + r * k],
    [x - r, y],
    [x - r * k, y - r * k],
  ]
    .map(([a, b]) => `${q(a)},${q(b)}`)
    .join(' ')
}

/** gen7.sun_emblem's 40 rays. */
export function sunRays(cx: number, cy: number, R: number): { x1: string; y1: string; x2: string; y2: string; w: number }[] {
  return Array.from({ length: 40 }, (_, i) => {
    const a = (2 * Math.PI * i) / 40
    const r1 = R * 1.12
    const r2 = R * (i % 2 === 0 ? 1.78 : 1.45)
    return { x1: f2(cx + r1 * Math.cos(a)), y1: f2(cy + r1 * Math.sin(a)), x2: f2(cx + r2 * Math.cos(a)), y2: f2(cy + r2 * Math.sin(a)), w: i % 2 === 0 ? 1.1 : 0.8 }
  })
}

/** gen7.crescent_emblem's path: outer circle R, inner r offset by dx = +R·0.42 (flip=false) so the crescent has its bulge on the left and opens to the right, as in the app icon; the header always passes flip=false (Talal 26 Nov 21:20). */
export function crescentD(cx: number, cy: number, R: number, flip: boolean): string {
  const r = R * 0.86
  const dx = flip ? -R * 0.42 : R * 0.42
  const dy = -R * 0.16
  const d = Math.hypot(dx, dy)
  const a = (R * R - r * r + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(R * R - a * a, 0))
  const ux = dx / d
  const uy = dy / d
  const px = cx + a * ux
  const py = cy + a * uy
  const p1: Pt = [px - h * uy, py + h * ux]
  const p2: Pt = [px + h * uy, py - h * ux]
  return `M${f2(p1[0])} ${f2(p1[1])} A${R} ${R} 0 1 1 ${f2(p2[0])} ${f2(p2[1])} A${f2(r)} ${f2(r)} 0 1 0 ${f2(p1[0])} ${f2(p1[1])} Z`
}

/** gen8.kaaba: the app's Kaaba, isometric: dark faces, gold edges, the gold hizam band and the gold door. */
export function kaabaPolys(cx: number, cy: number, s = 1) {
  const P = (x: number, y: number) => `${f2(cx + x * s)},${f2(cy + y * s)}`
  return {
    top: `${P(0, -11)} ${P(11, -6)} ${P(0, -1)} ${P(-11, -6)}`,
    left: `${P(-11, -6)} ${P(0, -1)} ${P(0, 12)} ${P(-11, 7)}`,
    right: `${P(0, -1)} ${P(11, -6)} ${P(11, 7)} ${P(0, 12)}`,
    bl: `${P(-11, -2.6)} ${P(0, 2.4)} ${P(0, 4.8)} ${P(-11, -0.2)}`,
    br: `${P(0, 2.4)} ${P(11, -2.6)} ${P(11, -0.2)} ${P(0, 4.8)}`,
    door: `${P(3, 6.2)} ${P(6.4, 4.6)} ${P(6.4, 9.6)} ${P(3, 11.2)}`,
    sw: f2(0.9 * s),
  }
}

/** gen3.glyph: the sun's place for each prayer (the five-cell table's marks), on a 26 × 26 box. */
export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export function glyphRays(cx: number, cy: number, r1: number, r2: number, keep: (a: number) => boolean = () => true) {
  return Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4)
    .filter(keep)
    .map((a) => ({ x1: f1(cx + r1 * Math.cos(a)), y1: f1(cy + r1 * Math.sin(a)), x2: f1(cx + r2 * Math.cos(a)), y2: f1(cy + r2 * Math.sin(a)) }))
}
