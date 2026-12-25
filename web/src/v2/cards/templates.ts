// The text cards of the designs drawn from the art (add-on 0072-add171): each design a family of four cards, its cover
// (the art as it is, add-on 0072-add170), a short text, a long text and its closing card, the text cards built from the
// cover's own shape grown, never a panel laid over the painting (decision 58 cancels decision 18):
//   - the window is the cover's frame (the gold cartouche, the shamsa, the star, the horseshoe arch, the lobed oval),
//     its edge a vector path traced from the cover's drawing or drawn by the cover's own code, its lobes as large as the
//     cover's (as many on the cartouches, the shamsa and the star; more of them along the arch's and the oval's longer
//     edge): what grows is the straight length between them;
//   - inside it, the design's own material (the cartouche's gold leaf, the shamsa's darkened gold, the stucco's plaster,
//     the tile's cobalt), the art at the cover's scale, never stretched: the cartouches' gold quilted from pieces of
//     their own leaf (./quilt.ts, decision 75), so no speck comes back on a grid; the shamsa's a piece tiled;
//   - round it, the cover's ornament as a band at its own scale: the painting itself (a crop at the cover's one scale;
//     where a story is taller than the art, rows of its own lapis let in beside the window's straight runs, quilted
//     with no seam or mirror, ./quilt.ts), or the cover's own code;
//   - its border in the cover's colours and at its stroke weights.
// The text keeps 4% of the card's width (44 px) from the window's edge on every side (§٣; 6%, 65 px, until add-on
// 0072-add259 §1.1, Talal 27 November); on a story the window grows
// taller, the band and the corners keep their size, and no text lies in the app's bands (decision 19). A window holds
// less than the panel did: a set it does not hold is drawn in «المخطوطة» with the builder's line (decision 72).
import { isStory, type Shape } from './model'
import { SAFE } from './legible'
import { ILL_GOLD, ILL_INK, ILL_SHADOW, illShape, KATIBEH_FACE, type IllShape, type IllStyle, type Rect, type Slot } from './illuminated'
import { BETA, darkenCanvas, G, I, I2, IZNIK, iznikEdge, iznikFrame, iznikGround, MP, TASHJIR_TOP, tashjirPage, Z } from './designs-r7'
import { quiltLeaf, quiltRows } from './quilt'

export type P = [number, number]

/** The text's least distance from a window's edge: 4% of the card's width, 44 px (add-on 0072-add171 §٣ as Talal
 *  changed it in add-on 0072-add259 §1.1: it was 6%, 65 px). */
export const TEXT_MARGIN = Math.ceil(0.04 * 1080)
/** The rectangles are placed 3 px further in: a letter's ink may pass its line box by 2 px (draw.ts `across`). */
const M = TEXT_MARGIN + 3

/** A design's text card: its frame for the text (the window), and how the card is drawn (`draw`, by code over its
 *  pieces of art). `window`: its outline in card px (the margin's check); `grounds`: the colours its texts lie on (its
 *  material where no picture has loaded, the e2e measuring the picture's own pixels); `rule`: the hairline between two
 *  texts; `key`: its ground's own place in draw.ts's cache, apart from the cover's. */
export type TextShape = IllShape & { window: P[]; grounds: string[]; rule: string; key: string }

// MARK: - Geometry

const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
function pointSeg(p: P, a: P, b: P): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}
const inRect = (p: P, r: Rect) => p[0] >= r.x0 && p[0] <= r.x1 && p[1] >= r.top && p[1] <= r.bottom
function pointRect(p: P, r: Rect): number {
  const dx = Math.max(r.x0 - p[0], 0, p[0] - r.x1)
  const dy = Math.max(r.top - p[1], 0, p[1] - r.bottom)
  return Math.hypot(dx, dy)
}
function cross(a: P, b: P, c: P, d: P): boolean {
  const o = (p: P, q: P, r: P) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)
}
function segRect(a: P, b: P, r: Rect): number {
  if (inRect(a, r) || inRect(b, r)) return 0
  const c: P[] = [
    [r.x0, r.top],
    [r.x1, r.top],
    [r.x1, r.bottom],
    [r.x0, r.bottom],
  ]
  for (let i = 0; i < 4; i++) if (cross(a, b, c[i], c[(i + 1) % 4])) return 0
  return Math.min(pointRect(a, r), pointRect(b, r), ...c.map((q) => pointSeg(q, a, b)))
}
/** Whether a point is inside a closed outline (even-odd). */
export function insidePoly(poly: P[], x: number, y: number): boolean {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}
/** A rectangle's least distance to a window's edge, or -1 where it is not inside the window. */
export function clearance(poly: P[], r: Rect): number {
  if (!insidePoly(poly, (r.x0 + r.x1) / 2, (r.top + r.bottom) / 2)) return -1
  let m = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [x0, x1] = poly[i][0] < poly[j][0] ? [poly[i][0], poly[j][0]] : [poly[j][0], poly[i][0]]
    const [y0, y1] = poly[i][1] < poly[j][1] ? [poly[i][1], poly[j][1]] : [poly[j][1], poly[i][1]]
    // far edges skipped
    if (x0 - r.x1 > m || r.x0 - x1 > m || y0 - r.bottom > m || r.top - y1 > m) continue
    m = Math.min(m, segRect(poly[j], poly[i], r))
    if (m === 0) return -1
  }
  return m
}
/** An outline sampled from a path of lines and curves (a canvas path's own points, for the margins). */
export class Outline {
  pts: P[] = []
  private at: P = [0, 0]
  moveTo(x: number, y: number) {
    this.at = [x, y]
    this.pts.push([x, y])
  }
  lineTo(x: number, y: number) {
    this.at = [x, y]
    this.pts.push([x, y])
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
    const [x0, y0] = this.at
    const n = Math.max(4, Math.ceil(dist(this.at, [x, y]) / 6))
    for (let i = 1; i <= n; i++) {
      const t = i / n
      const u = 1 - t
      this.pts.push([u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y])
    }
    this.at = [x, y]
  }
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number) {
    const [x0, y0] = this.at
    const n = Math.max(6, Math.ceil(dist(this.at, [x, y]) / 6))
    for (let i = 1; i <= n; i++) {
      const t = i / n
      const u = 1 - t
      this.pts.push([u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x, u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y])
    }
    this.at = [x, y]
  }
  arc(cx: number, cy: number, r: number, a0: number, a1: number, ccw = false) {
    let sweep = a1 - a0
    if (!ccw && sweep < 0) sweep += 2 * Math.PI
    if (ccw && sweep > 0) sweep -= 2 * Math.PI
    const n = Math.max(8, Math.ceil((Math.abs(sweep) * r) / 6))
    for (let i = 0; i <= n; i++) {
      const a = a0 + (sweep * i) / n
      this.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a))
    }
  }
  closePath() {}
  beginPath() {
    this.pts = []
  }
}

/** Where the texts go in a window: the body, the card's number over it (crown) and the app's name under it (foot), each
 *  `M` inside the window's edge and, on a story, between its app's bands. `cx`: the window's axis; `x0`: the body's
 *  reading side's far end where the window gives one (a cartouche past the card's edge); `crownX`/`footX`: the slots'
 *  centres. The slots as high and as low as they clear; the body the largest of the rectangles about the axis between
 *  them (each width's tallest), no narrower than `minW` where the window is wide enough (a line of 25 letters). */
type FitOpt = { cx: number; x0?: number; crownX?: number; footX?: number; slotW?: number; slotH?: number; gap?: number; minW?: number; band: { top: number; bottom: number }; slots?: { crown: Slot; foot: Slot }; pair?: boolean }
export function fitText(poly: P[], o: FitOpt): { body: Rect; crown: Slot; foot: Slot } {
  const slotW = o.slotW ?? 240
  const slotH = o.slotH ?? 44
  const gap = o.gap ?? 14
  const ys = poly.map((p) => p[1])
  const yTop = Math.max(Math.min(...ys), o.band.top)
  const yBot = Math.min(Math.max(...ys), o.band.bottom)
  const clear = (r: Rect) => clearance(poly, r) >= M
  // the slots: the highest (lowest) place a slot clears the edge at, inside the band
  const slot = (cx: number, down: boolean): Slot => {
    if (down) {
      for (let y = yBot; y > yTop; y -= 1) if (clear({ x0: cx - slotW / 2, x1: cx + slotW / 2, top: y - slotH, bottom: y })) return { cx, y0: y - slotH, y1: y, w: slotW }
    } else for (let y = yTop; y < yBot; y += 1) if (clear({ x0: cx - slotW / 2, x1: cx + slotW / 2, top: y, bottom: y + slotH })) return { cx, y0: y, y1: y + slotH, w: slotW }
    throw new Error('no room for a slot')
  }
  // the slots the design keeps outside its window (its inscription band) leave the window's height to the body; a pair
  // (`pair`, as «زليج»'s band writes them) side by side under the body: the number at the left, «مسلم» at the right
  let crown: Slot
  let foot: Slot
  if (o.slots) ({ crown, foot } = o.slots)
  else if (o.pair) {
    const both = { ...slot(o.cx, true), w: 2 * slotW + 40 }
    const row = (() => {
      for (let y = yBot; y > yTop; y -= 1) if (clear({ x0: o.cx - slotW - 20, x1: o.cx + slotW + 20, top: y - slotH, bottom: y })) return y
      return both.y1
    })()
    crown = { cx: o.cx - slotW / 2 - 20, y0: row - slotH, y1: row, w: slotW }
    foot = { cx: o.cx + slotW / 2 + 20, y0: row - slotH, y1: row, w: slotW, row: { x0: o.cx - slotW - 20, x1: o.cx + slotW + 20 } }
  } else {
    crown = slot(o.crownX ?? o.cx, false)
    foot = slot(o.footX ?? o.cx, true)
  }
  const lo = o.slots || o.pair ? Math.max(yTop, o.band.top) : crown.y1 + gap
  const hi = o.slots ? yBot : foot.y0 - gap
  // the foot's room (illuminated.ts Slot): 6 px over it in the gap the text keeps, 6 under it of the window's margin M
  // (68 px), for a line whose ink at its least is taller than the slot («मुस्लिम», cards255); the body as it was
  if (!o.slots) foot = { ...foot, room: { up: 6, down: 6 } }
  const sides = (h: number): [number, number] => (o.x0 !== undefined ? [o.x0, o.x0 + 2 * h] : [o.cx - h, o.cx + h])
  // a width's rows: from the middle of the room up and down as far as they clear (a thin band each step)
  const rowsAt = (h: number): [number, number] | null => {
    const [x0, x1] = sides(h)
    const mid = (lo + hi) / 2
    if (!clear({ x0, x1, top: mid - 1, bottom: mid + 1 })) return null
    let t = mid
    let b = mid
    for (let step = 64; step >= 1; step /= 2) {
      while (t - step >= lo && clear({ x0, x1, top: t - step, bottom: b })) t -= step
      while (b + step <= hi && clear({ x0, x1, top: t, bottom: b + step })) b += step
    }
    return [t, b]
  }
  let best: { h: number; t: number; b: number; score: number } | null = null
  const minW = o.minW ?? 520
  for (let h = 540; h >= 120; h -= 6) {
    const r = rowsAt(h)
    if (!r) continue
    const area = 2 * h * (r[1] - r[0])
    // a narrower body than a line of 25 letters only where no wider one has room
    const score = area * (2 * h >= minW ? 1 : 0.5)
    if (!best || score > best.score) best = { h, t: r[0], b: r[1], score }
  }
  if (!best) throw new Error('no room for the text')
  const [x0, x1] = sides(best.h)
  return { body: { x0: Math.ceil(x0), x1: Math.floor(x1), top: Math.ceil(best.t), bottom: Math.floor(best.b) }, crown, foot }
}

/** A story's band for the texts: between its app's bands, 6 px in (./illuminated.ts storySafe); the card elsewhere. */
const bandOf = (shape: Shape, H: number) => (isStory(shape) ? { top: SAFE[shape].top + 6, bottom: H - SAFE[shape].bottom - 6 } : { top: 0, bottom: H })

// MARK: - The material: a piece of the art tiled at the cover's scale

/** A tile of a patch of the art (`patch` in its pixels), drawn at the cover's scale `s`, made to repeat with no seam and
 *  no mirror: the patch, and over its edges the same patch rolled by half its size (whose edges are the patch's middle,
 *  so it meets its neighbours in the art's own continuity), the two crossfaded over the outer quarter of each side.
 *  Nothing is enlarged past the cover's scale, nothing redrawn. Made once per picture and patch; `filter` a tone the
 *  design gives its material (the shamsa's darkening). */
const tiles = new Map<string, HTMLCanvasElement>()
function tileOf(art: HTMLImageElement, patch: [number, number, number, number], s: number, filter?: (c: HTMLCanvasElement) => void): HTMLCanvasElement {
  const key = `${art.src}|${patch.join(',')}|${s}|${filter ? 'f' : ''}`
  let c = tiles.get(key)
  if (c) return c
  const [x, y, w, h] = patch
  const tw = Math.round(w * s)
  const th = Math.round(h * s)
  const canvas = () => {
    const k = document.createElement('canvas')
    k.width = tw
    k.height = th
    return k
  }
  // the patch at the cover's scale
  const a = canvas()
  const ga = a.getContext('2d')!
  ga.imageSmoothingEnabled = true
  ga.imageSmoothingQuality = 'high'
  ga.drawImage(art, x, y, w, h, 0, 0, tw, th)
  // the tile: the patch rolled by half (its four quarters swapped), the patch over it with its edges faded
  c = canvas()
  const g = c.getContext('2d', { willReadFrequently: !!filter })!
  const hx = Math.floor(tw / 2)
  const hy = Math.floor(th / 2)
  for (const [sx, sy, dx, dy] of [
    [0, 0, tw - hx, th - hy],
    [hx, 0, 0, th - hy],
    [0, hy, tw - hx, 0],
    [hx, hy, 0, 0],
  ])
    g.drawImage(a, sx, sy, sx ? tw - hx : hx, sy ? th - hy : hy, dx, dy, sx ? tw - hx : hx, sy ? th - hy : hy)
  const f = Math.round(Math.min(tw, th) / 4)
  const fx = ga.createLinearGradient(0, 0, tw, 0)
  fx.addColorStop(0, 'rgba(0,0,0,0)')
  fx.addColorStop(f / tw, 'rgba(0,0,0,1)')
  fx.addColorStop(1 - f / tw, 'rgba(0,0,0,1)')
  fx.addColorStop(1, 'rgba(0,0,0,0)')
  const fy = ga.createLinearGradient(0, 0, 0, th)
  fy.addColorStop(0, 'rgba(0,0,0,0)')
  fy.addColorStop(f / th, 'rgba(0,0,0,1)')
  fy.addColorStop(1 - f / th, 'rgba(0,0,0,1)')
  fy.addColorStop(1, 'rgba(0,0,0,0)')
  ga.globalCompositeOperation = 'destination-in'
  ga.fillStyle = fx
  ga.fillRect(0, 0, tw, th)
  ga.fillStyle = fy
  ga.fillRect(0, 0, tw, th)
  g.drawImage(a, 0, 0)
  filter?.(c)
  tiles.set(key, c)
  return c
}

/** The quilted pieces of the last few sizes drawn (./quilt.ts: each a canvas up to the painting's size), kept so a card's
 *  preview, its file and its neighbours do not quilt them again. */
const quilted = new Map<string, HTMLCanvasElement | null>()
function cached(key: string, make: () => HTMLCanvasElement | null): HTMLCanvasElement | null {
  if (quilted.has(key)) {
    const v = quilted.get(key)!
    quilted.delete(key)
    quilted.set(key, v)
    return v
  }
  const v = make()
  quilted.set(key, v)
  while (quilted.size > 4) quilted.delete(quilted.keys().next().value!)
  return v
}

/** A path's fill: the material's base colour (what a card shows where the picture has not loaded, and the colour the
 *  unit checks measure), then the tile over it anchored at (ox, oy). */
function fillTiled(ctx: CanvasRenderingContext2D, path: () => void, tile: HTMLCanvasElement | null, base: string, ox: number, oy: number) {
  path()
  ctx.fillStyle = base
  ctx.fill()
  if (!tile) return
  const pat = ctx.createPattern(tile, 'repeat')
  if (!pat) return
  ctx.save()
  path()
  ctx.clip()
  ctx.translate(ox, oy)
  ctx.fillStyle = pat
  ctx.fillRect(-ox - 8, -oy - 8, 1100, 1940)
  ctx.restore()
}

// MARK: - «تذهيب» and «ورق الذهب»: the gold cartouche of the frontispiece, grown

/** A contour traced from the art, half-pixels in base 36 as "x,y x,y …", clockwise from its top. */
const unpack = (s: string): P[] => s.split(' ').map((q) => q.split(',').map((v) => parseInt(v, 36) / 2) as P)

/** A cartouche of the frontispiece (CMA 1924.746.1.b, CC0) as its text cards draw it: its crop (./illuminated.ts ART),
 *  its gold's edge traced from the crop (the gold flood-filled from its centre and opened by 4 px so no scroll joins
 *  it, its outline followed, smoothed over 9 points and simplified to 0.6 px: relay/w1/0072-review-queue/
 *  cards-1.3-templates171/README.md), and where it grows: `cut` the four points (top left, top right, bottom right,
 *  bottom left) at the outer end of each corner's curl, where a straight run is let in, the top edge with its crest
 *  moved up over them and the bottom edge with its crest moved down, the side lobes in their place; `rows`, the rows of
 *  the crop above and below the side lobes where a taller card (a story) lets in more of the field (all of the window's
 *  straight run: under it the cartouche, beside it the lapis, `strips`, quilted from `lapis`, ./quilt.ts quiltRows);
 *  the window gilded with the cartouche's own gold (inside `outline`, ./quilt.ts quiltLeaf), at the crop's scale; the
 *  pearl line's three strokes measured on the crop (a brown hair on the gold, the white line, a slate hair on the
 *  lapis). */
type Cartouche = {
  src: string
  scale: number
  outline: P[]
  cut: [number, number, number, number]
  rows: [number, number]
  /** the crop's height (its last row), and the lapis field's first and last rows (inside its gold fillets) */
  height: number
  field: [number, number]
  /** the rows of the side lobes' middle, and how far each crest stands over its edge (crop px) */
  waist: number
  crest: [number, number]
  /** where the lapis let into a story may come from: the field inside its gold fillets and clear of its spandrels (crop
   *  px); and the bands of columns where it shows, beside the window's straight runs at the card's edges (under the
   *  window and its pearl line by 16 px) */
  lapis: P[]
  strips: [number, number][]
  /** each size: the crop's row at the card's top (a story's the post's: the field let in instead of the outer floral
   *  bands, which lie in its app's bands), and the lapis left between each crest's tip and the field's fillet */
  shapes: Record<Shape, { top: number; lapis: number }>
  /** the texts: centred on the cartouche's axis (crop px), or from the reading side, from x0 (card px); the slots under
   *  the crests (crop px), their width */
  axis: number
  center: boolean
  x0?: number
  crestX: number
  slotW: number
}
/** The rows of the crop let into a post's cartouche, in its straight runs as on a story, its crop's top moved down by
 *  half as many: each frieze, the top and the bottom, shows that many rows less (add-on 0072-add259 §2.1). */
const POST_GROW: Partial<Record<'tadhhib' | 'goldleaf', number>> = { tadhhib: 240 }
const PEARL = { brown: '#6b4a2a', white: '#ddd6ca', slate: '#5b6078', b: 1.5, w: 6, k: 2.5 }

const CARTOUCHES: Record<'tadhhib' | 'goldleaf', Cartouche> = {
  tadhhib: {
    src: '/art/cards/cards-illumination-upper.webp',
    scale: 1.2,
    outline: unpack('pb,x7 ph,x7 pn,xb q1,xp qh,yd qr,z3 r4,z6 rn,zf s4,zu so,10q su,11g t0,11m tf,11l u0,11m um,11e vl,119 w0,11a wp,117 ya,116 z2,10s zh,10p 100,10e 117,103 11z,zl 12q,ze 12z,z9 13b,z9 13r,zf 13z,zn 14k,10k 14q,10o 156,10s 15r,113 15x,11l 15z,125 162,12a 16f,12l 16m,12y 16l,13i 16j,13n 16c,13q 15w,13o 15h,13p 158,13w 153,147 153,14n 15e,15l 15e,168 15n,16n 15s,177 169,17g 16e,17e 16p,16l 17a,15u 17s,15e 184,14u 18e,14q 18s,14s 19f,157 19l,15n 19o,162 19s,168 1ab,16j 1an,16v 1aw,17a 1b2,17q 1az,186 1bi,18a 1bz,18j 1d8,19q 1db,19y 1d8,1a6 1cz,1ad 1bw,1ay 1b7,1b7 1b6,1bc 1ba,1bs 1b6,1c8 1as,1co 1ak,1cs 1ac,1cw 19z,1cz 19k,1d8 19g,1de 19e,1du 18y,1ec 18q,1eg 18h,1ed 185,1e1 17o,1du 17c,1ds 16y,1di 16g,1co 16e,1c4 16a,1by 15z,1bv 15t,1bx 15m,1c2 15b,1cf 155,1d0 157,1di 15d,1e3 15a,1ek 15c,1f4 15m,1fk 15v,1fr 168,1fu 16p,1fv 16u,1fy 16y,1g4 16w,1gg 16t,1gn 16i,1h0 15z,1h4 15t,1h8 15m,1i8 15a,1io 151,1it 14g,1iw 142,1jc 13m,1jy 136,1ka 12v,1kd 12l,1kd 12d,1k3 123,1jx 11i,1ji 10o,1j4 105,1iz z3,1il xb,1i3 vc,1hu ug,1hu u4,1ho tw,1hq to,1hw tk,1i6 td,1ih t7,1iv sw,1j4 sh,1jr rp,1kb r8,1kg qd,1lz ph,1mt pc,1mv p6,1mu oq,1mg o0,1lm nt,1lh no,1la nm,1ks nj,1kj n0,1k8 mq,1jw m3,1jd ls,1i8 lm,1i4 l3,1hz kk,1i0 ja,1hx i0,1hy gr,1i3 fj,1id cu,1je cd,1jn bx,1jz br,1k7 bl,1k9 aw,1kc al,1kb 9y,1k0 9l,1jr 9g,1ja 9d,1j5 98,1j2 8o,1iw 86,1ik 81,1i9 7y,1hm 7p,1hf 7i,1h4 72,1gu 6w,1gk 6n,1gb 6k,1g6 6o,1fu 6l,1fh 6p,1f1 6v,1ev 74,1ew 7b,1f3 7j,1f7 7p,1ff 7u,1fi 8a,1fg 8i,1fc 8l,1f7 8n,1ee 8k,1e0 8o,1di 8q,1d2 8m,1ck 8g,1cc 89,1c7 81,1c9 7v,1cn 7g,1d4 73,1dd 6p,1dj 6h,1dx 69,1e5 5t,1e9 5o,1eq 5k,1ew 5a,1ey 51,1ev 4r,1er 4j,1ej 40,1dc 3f,1cz 2z,1ct 2p,1cj 2g,1bm 2c,1bg 1t,1b5 1e,1b2 10,1au w,1ai y,1a6 h,19n e,19e i,194 u,190 15,18p 21,18d 24,188 2a,17k 2j,173 2z,16l 38,168 3e,165 3u,167 40,166 45,161 4k,15a 52,14y 5e,14w 5j,14z 5q,156 61,15d 66,15m 6b,15p 6s,15y 77,16d 7e,172 7h,177 7u,178 80,174 87,16r 88,15q 8a,15h 8f,159 8j,14t 8j,14d 8c,146 85,142 6u,144 6p,13v 6q,138 70,12u 7i,12i 7q,120 7x,11f 8c,112 8y,110 93,10x 96,10m 9n,zv 9w,zk a0,yz a2,yw aa,yw ah,z3 ay,ze bk,zi cc,zy co,102 d0,108 du,10k ek,10s g2,114 hl,11b ih,11n j4,11q jy,11s ke,11q kw,11r l4,11o lb,11f le,10m lu,zu m7,zj mo,za nh,z6 nq,yo nv,y9 o7,xt oj,xl'),
    cut: [268, 37, 109, 185],
    rows: [700, 940],
    height: 1600,
    field: [395, 1250],
    waist: 828,
    crest: [57, 55],
    lapis: [[0, 580], [35, 525], [85, 470], [140, 445], [760, 445], [815, 470], [865, 525], [900, 580], [900, 1100], [840, 1150], [780, 1190], [120, 1190], [60, 1150], [0, 1100]],
    strips: [
      [0, 128],
      [760, 900],
    ],
    shapes: { post: { top: 222, lapis: 24 }, square: { top: 372, lapis: 24 }, story: { top: 222, lapis: 24 }, snap: { top: 222, lapis: 24 } },
    axis: 444.5,
    center: true,
    crestX: 444.5,
    slotW: 200,
  },
  goldleaf: {
    src: '/art/cards/cards-illumination-lower.webp',
    scale: 1.68,
    outline: unpack('9p,jh 9u,jh 9z,jj a6,js ao,k4 b4,km b7,kt ba,la be,le bi,li by,lm c7,lx cn,m3 da,mk e1,n9 e5,no em,nk fr,nr gh,nm ir,nf j9,nb ky,mu lm,mk m0,mc mv,lz ne,li nq,la o1,l9 oc,lc ou,lo p0,ly p2,ma p6,me pu,mk q6,ms qf,n5 qk,ng qn,o1 qr,ob rg,os rr,p5 ru,pc ru,py rq,q4 ri,q6 qy,q2 qg,q2 q6,q4 q3,q9 pz,r8 q0,rc q5,rg q6,rm q3,s7 q3,sl q8,sw qh,tb qq,te r2,tc rc,sy sa,s0 ss,ro sz,rd t9,r5 tf,qt tm,qq tu,qs u5,qx ua,r4 um,ro up,s9 v2,sm v5,sp vq,ss w0,sy w7,t5 wa,tc wc,to wa,u5 wb,ud xb,ut xx,vd yb,vl ye,vu yd,w1 y9,w5 xw,wa xm,wm wf,xb vp,xn vo,xu vu,y6 vw,yg vv,yt vt,yz vk,za vb,zh v1,zl uh,zn ue,zs ud,107 u9,10f tx,10r tk,10y ta,110 t2,10w sv,10h sm,104 ri,zc r5,yv qu,yc qo,ya qi,yc qa,yi q5,yp q2,yu q0,104 pw,10a po,10g pj,10v pi,118 pk,11g po,11m pu,11q qi,11u qs,11y rb,123 rh,129 rk,12k rh,12v r8,138 r1,13d qm,13g qj,13n qo,140 qo,14i qm,14q qi,14y q9,155 pw,15c pe,15g p0,15e ow,15k or,15z oi,16c o7,16l nw,16o nh,16l mb,15p kw,154 jq,14g iw,14e fw,13y fi,13y et,141 eg,13y e6,13z e0,142 dv,149 dp,14p dc,15a cr,15j c6,15w bq,15y bl,161 bj,168 bj,16l bf,16t b3,175 ap,17d ac,17m a9,17r a6,184 a0,188 9s,186 9k,182 8z,179 8o,16q 8b,15l 7y,15g 7l,159 6v,14j 6o,146 6j,13j 6h,13e 6c,13e 5o,13q 4y,13m 2u,13o 1d,13v b,143 3,141 0,13s 0,mq 1,mj 4,mg 8,mf q,mg 1a,mm 1n,mx 1s,my 1w,mw 1y,ms 23,mb 2b,m9 2k,me 2r,mt 2w,my 3m,n1 3w,n6 4f,nb 4n,nf 4s,nl 4u,nm 53,nj 5e,nc 5s,nc 5x,nf 60,nn 63,no 6a,ni 6p,mv 7c,m6 7n,lx 82,lu 88,lq 8a,lg 87,l1 8c,km 8i,ke 8z,k5'),
    cut: [193, 41, 128, 192],
    rows: [405, 720],
    height: 1143,
    field: [140, 1000],
    waist: 568,
    crest: [55, 84],
    lapis: [[0, 175], [440, 175], [520, 190], [590, 240], [643, 320], [643, 830], [590, 900], [520, 950], [440, 965], [0, 965]],
    strips: [[478, 643]],
    shapes: { post: { top: 154.857, lapis: 24 }, square: { top: 249.571, lapis: 24 }, story: { top: 154.857, lapis: 24 }, snap: { top: 154.857, lapis: 24 } },
    axis: 174.5,
    center: false,
    x0: 96,
    crestX: 174.5,
    slotW: 200,
  },
}

/** The cartouche at a size: the rows of the crop on the card (a story's field let in, mirrored, above and below the
 *  side lobes), the window grown from the traced edge, and its texts' places. */
function cartoucheShape(style: 'tadhhib' | 'goldleaf', shape: Shape, W: number, H: number): TextShape {
  const a = CARTOUCHES[style]
  const s = a.scale
  const c = a.shapes[shape]
  // a post: rows let into the cartouche's straight runs as a story's are (POST_GROW), each frieze cropped by half of them
  const grow = shape === 'post' ? (POST_GROW[style] ?? 0) : 0
  const top = c.top + grow / 2
  const band = bandOf(shape, H)
  const y = (r: number) => (r - top) * s
  const ys = a.outline.map((p) => p[1])
  const [tipTop, tipBot] = [Math.min(...ys), Math.max(...ys)]
  // how much taller the card is than the crop from `top` down (rows let in at the two rows of the field)
  const extra = 2 * Math.round(Math.max(0, H / s - (a.height - top)) / 2) + grow
  // the window: its top crest `lapis` under the field's top fillet (or the card's top), its bottom crest as far over
  // the bottom one, and on a story no lower than its foot needs (the app's name over the app's band)
  const T = Math.max(y(a.field[0]), 0) + c.lapis
  let B = Math.min(y(a.field[1]) + extra * s, H) - c.lapis
  if (isStory(shape)) B = Math.min(B, band.bottom + M + a.crest[1] * s)
  // the side lobes in the window's middle: the rows let in over them so
  const hA = Math.max(0, Math.min(extra / 2, Math.round(((T + B) / 2 - y(a.waist)) / s / 2)))
  const hB = extra / 2 - hA
  const [ra, rb] = a.rows
  const iA = 2 * hA * s
  const iB = 2 * hB * s
  const up = y(tipTop) - T
  const down = B - (y(tipBot) + iA + iB)
  const [tl, tr, br, bl] = a.cut
  const n = a.outline.length
  const piece = (from: number, to: number) => {
    const out: P[] = []
    for (let i = from; ; i = (i + 1) % n) {
      out.push(a.outline[i])
      if (i === to) break
    }
    return out
  }
  const at = (p: P, dy: number): P => [p[0] * s, y(p[1]) + dy]
  const win: P[] = [
    ...piece(tl, tr).map((p) => at(p, -up)),
    ...piece(tr, br).map((p) => at(p, iA)),
    ...piece(br, bl).map((p) => at(p, iA + iB + down)),
    ...piece(bl, tl).map((p) => at(p, iA)),
  ]
  const box = { x0: Math.min(...win.map((p) => p[0])), x1: Math.max(...win.map((p) => p[0])), y0: Math.min(...win.map((p) => p[1])), y1: Math.max(...win.map((p) => p[1])) }
  // «تذهيب»: the number and «مسلم» side by side under the text (its cartouche's height on the post holds a hadith so)
  const fit = fitText(win, { cx: a.axis * s, x0: a.x0, crownX: a.crestX * s, footX: a.crestX * s, slotW: a.slotW, band, pair: style === 'tadhhib' })
  // the rows let in before the rows `ra` and `rb` (the window's straight runs beside them)
  const inserts = [
    { at: ra, n: 2 * hA },
    { at: rb, n: 2 * hB },
  ].filter((x) => x.n > 0)
  const pathOf = (ctx: CanvasRenderingContext2D) => () => {
    ctx.beginPath()
    win.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
    ctx.closePath()
  }
  const base = illShape(style, shape, W, H)
  return {
    ...base,
    sx: 0,
    sy: top,
    sw: W / s,
    sh: H / s,
    body: fit.body,
    crown: fit.crown,
    foot: fit.foot,
    center: a.center,
    specks: [],
    ink: ILL_INK,
    srcInk: ILL_INK,
    shadow: ILL_SHADOW,
    deco: KATIBEH_FACE,
    window: win,
    grounds: [ILL_GOLD],
    rule: 'rgba(10,12,34,0.55)',
    key: `text|${shape}`,
    draw(ctx, W, H, art) {
      ctx.fillStyle = '#1b2c66'
      ctx.fillRect(0, 0, W, H)
      if (art) {
        ctx.save()
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        // the painting from `top` down at its one scale; a story's rows let in quilted from its own lapis (decision 75)
        const field = inserts.length ? cached(`rows|${art.src}|${style}|${shape}`, () => quiltRows(art, { top, inserts, strips: a.strips, field: a.lapis, avoid: a.outline, key: `${style}|${shape}` })) : null
        if (field) {
          // the canvas from the whole row over `top`
          const dy = top - Math.floor(top)
          const rows = Math.min(field.height - dy, H / s)
          ctx.drawImage(field, 0, dy, W / s, rows, 0, 0, W, rows * s)
        } else {
          // no pixels to quilt from (a canvas that cannot be read): the rows before each place let in, as they are
          let at = 0
          let r = top
          for (const x of [...inserts, { at: a.height, n: 0 }]) {
            for (const [r0, rows] of [
              [r, x.at - r],
              [x.at - x.n, x.n],
            ]) {
              if (rows <= 0 || at >= H) continue
              const more = Math.min(1, a.height - r0 - rows)
              ctx.drawImage(art, 0, r0, W / s, rows + more, 0, at, W, (rows + more) * s)
              at += rows * s
            }
            r = x.at
          }
        }
        ctx.restore()
      }
      const path = pathOf(ctx)
      ctx.save()
      ctx.lineJoin = 'round'
      const k = PEARL
      for (const [w, col] of [
        [k.b + k.w + k.k, k.slate],
        [k.b + k.w, k.white],
        [k.b, k.brown],
      ] as const) {
        path()
        ctx.strokeStyle = col
        ctx.lineWidth = 2 * w * s
        ctx.stroke()
      }
      ctx.restore()
      // the window's gold: the cartouche's own leaf quilted over its box at the crop's scale (decision 75)
      path()
      ctx.fillStyle = ILL_GOLD
      ctx.fill()
      const leaf = art ? cached(`leaf|${art.src}|${shape}`, () => quiltLeaf(art, a.outline, Math.ceil((box.x1 - box.x0) / s) + 2, Math.ceil((box.y1 - box.y0) / s) + 2, `${style}|${shape}`)) : null
      if (leaf) {
        ctx.save()
        path()
        ctx.clip()
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(leaf, box.x0 - s, box.y0 - s, leaf.width * s, leaf.height * s)
        ctx.restore()
      }
    },
  }
}

// MARK: - «تشجير»: the shamsa grown

/** The shamsa of CMA 1924.746.1.a as the cover shows it (in the art's pixels, the crop drawn 1:1): its gold leaf's
 *  inner edge a pointed oval (two arcs meeting at its tips) of half-width `a` and half-height `b` about (cx, cy), its
 *  edge scalloped in `n` lobes a quarter, `d` deep, with a silver line, the bright gold `band` round it; measured on the
 *  art (the leaf flood-filled inside its silver line: x 229–829, y 420–1250, seven lobes from tip to waist). */
const SHAMSA = { cx: 529, cy: 835, a: 300, b: 415, n: 7, d: 10, band: 28, patch: [360, 640, 340, 420] as [number, number, number, number] }
/** The gold pendant under the shamsa on the page (CMA 1924.746.1.a; the art's rows of its gold's top and foot, at x 540):
 *  a window whose band would end on it ends 16 px over it instead, the pendant whole under it, as the cover shows it
 *  (decision 75 §4: the post's window covered its top half); a window past its foot hides it whole (the snap). */
const PENDANT = { top: 1516, foot: 1776, gap: 16 }
/** The darkened leaf's light where no picture has loaded, and the measure of the white text on it: under the tone
 *  curve's cap (./designs-r7.ts TC: white reaches 4.67:1 on any pixel of it). */
const SHAMSA_DARK = '#857035'
const SHAMSA_GOLD = '#b8974f'

/** The shamsa's right half, its top tip to its bottom tip through its waist, in its own px about its centre: each
 *  lobe a curve bulging `d` out between two notches on the oval's arc. With where it grows: `top`, the end of the tip's
 *  lobe (a straight run across from there to the side), `waist`, its widest (a straight run down), `bot` the bottom
 *  tip's lobe's start. */
function shamsaHalf(): { pts: P[]; top: number; waist: number; bot: number } {
  const { a, b, n, d } = SHAMSA
  const c = (a * a - b * b) / (2 * a)
  const r = a - c
  const t0 = Math.atan2(-b, -c)
  const t1 = Math.atan2(b, -c)
  const out = new Outline()
  out.moveTo(c + r * Math.cos(t0), r * Math.sin(t0))
  const lobes = (from: number, to: number) => {
    for (let i = 0; i < n; i++) {
      const ta = from + ((to - from) * i) / n
      const tb = from + ((to - from) * (i + 1)) / n
      const tm = (ta + tb) / 2
      // the lobes bulge out; the two at each tip hollow in, the ogee of the shamsa's point
      const tip = (i === 0 && from === t0) || (i === n - 1 && from === 0)
      const k = tip ? r - 3 * d : r + 2 * d
      out.quadraticCurveTo(c + k * Math.cos(tm), k * Math.sin(tm), c + r * Math.cos(tb), r * Math.sin(tb))
      if (i === 0 && from === t0) marks.top = out.pts.length - 1
      if (i === n - 2 && from === 0) marks.bot = out.pts.length - 1
    }
  }
  const marks = { top: 0, waist: 0, bot: 0 }
  lobes(t0, 0)
  marks.waist = out.pts.length - 1
  lobes(0, t1)
  return { pts: out.pts, ...marks }
}

function tashjirShape(shape: Shape, W: number, H: number): TextShape {
  const base = illShape('tashjir', shape, W, H)
  const top = TASHJIR_TOP[shape]
  const band = bandOf(shape, H)
  const S = SHAMSA
  // the page's floral band round the window (its outer gold edge 56 px inside the page's border, 38 px in)
  const edge = 38 + 56 + S.band
  const half = shamsaHalf()
  const wide = W / 2 - edge - S.a
  // the height: the page's less the band, its tips as near the border as its side lobes (they bulge 10 px past the
  // oval, the tips hollow in), on a story no lower than its foot needs; never shorter than the cover's
  let yt = edge - 10
  let yb = H - edge + 10
  if (shape === 'story') yb = Math.min(yb, band.bottom + 210)
  // the pendant whole under the window (the post)
  const pendant = PENDANT.top - top
  // (not on the post: there the window comes down to the floral band, the pendant left out, add-on 0072-add259 §2.2)
  if (shape !== 'post' && yb + S.band + S.d + PENDANT.gap > pendant && yb < PENDANT.foot - top) yb = pendant - S.band - S.d - PENDANT.gap
  if (yb - yt < 2 * S.b) {
    const m = (yt + yb) / 2
    yt = m - S.b
    yb = m + S.b
  }
  const run = yb - yt - 2 * S.b
  const cx = W / 2
  const cy = (yt + yb) / 2
  const right: P[] = []
  half.pts.forEach(([x, y], i) => {
    const Y = cy + y + (i <= half.waist ? -run / 2 : run / 2)
    const X = cx + x + (i > half.top && i < half.bot ? wide : 0)
    // the straight runs: across from the tip's lobe, down at the waist, back across to the bottom tip's lobe
    if (i === half.top) right.push([cx + x, Y], [cx + x + wide, Y])
    else if (i === half.bot) right.push([cx + x + wide, Y], [cx + x, Y])
    else if (i === half.waist) right.push([X, cy + y - run / 2], [X, cy + y + run / 2])
    else right.push([X, Y])
  })
  const win: P[] = [...right, ...right.slice().reverse().map(([x, y]) => [2 * cx - x, y] as P)]
  const fit = fitText(win, { cx, band })
  const pathOf = (ctx: CanvasRenderingContext2D, pts: P[]) => () => {
    ctx.beginPath()
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
    ctx.closePath()
  }
  return {
    ...base,
    src2: base.src2,
    body: fit.body,
    crown: fit.crown,
    foot: fit.foot,
    center: true,
    specks: [],
    window: win,
    grounds: [SHAMSA_DARK],
    rule: 'rgba(255,255,255,0.7)',
    key: `text|${shape}`,
    draw(ctx, W, H, art) {
      tashjirPage(ctx, W, H, art, top)
      const inner = pathOf(ctx, win)
      // the bright gold band: the window's outline stroked wide and round, its outer edge smoothing the lobes away
      ctx.save()
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      inner()
      ctx.lineWidth = 2 * S.band + 2 * S.d
      ctx.strokeStyle = '#7d6230'
      ctx.stroke()
      ctx.lineWidth = 2 * S.band + 2 * S.d - 3
      const gold = art ? ctx.createPattern(tileOf(art, S.patch, 1), 'repeat') : null
      ctx.strokeStyle = gold ?? SHAMSA_GOLD
      ctx.stroke()
      inner()
      ctx.fillStyle = gold ?? SHAMSA_GOLD
      ctx.fill()
      // the silver line on the leaf's edge
      inner()
      ctx.lineWidth = 6
      ctx.strokeStyle = '#8f8466'
      ctx.stroke()
      inner()
      ctx.lineWidth = 4
      ctx.strokeStyle = '#d3cbb0'
      ctx.stroke()
      ctx.restore()
      // the darkened leaf inside it (the cover's own curve, ./designs-r7.ts)
      fillTiled(ctx, inner, art ? tileOf(art, S.patch, 1, darkenCanvas) : null, SHAMSA_DARK, cx - S.patch[2] / 2, cy - S.patch[3] / 2)
    },
  }
}

// MARK: - «النجمة المملوكية»: the star drawn taller

/** The cover's drawing (./designs-r7.ts R7.mamluk) with the star stretched along its upright axis by `ey` each way:
 *  every point of the field above the star's centre moves up, every one under it down, a point on the axis line (the
 *  side tips, the rays across) becomes the two ends of a straight run; so the star's sides, its strap, its small stars
 *  and the field's kites keep their angles and sizes, the side tips growing into straight runs. `ey` as much as leaves
 *  48 px of field over and under its tips; the field of small stars drawn whole over the field (it does
 *  not move). The corner half-stars, the inscription band and the binding as the cover's. */
function mamlukShape(shape: Shape, W: number, H: number): TextShape {
  const base = illShape('mamluk', shape, W, H)
  const story = isStory(shape)
  const band = bandOf(shape, H)
  // the field the whole card: add-on 0072-add171 §٢ gives the text card the frame, its strap, the half-stars in its
  // corners and the star's window, the card's number and «مسلم» in the window (the cover's inscription band is the cover's)
  const FH = H
  const R0 = 486
  const R1 = (R0 * 574) / 486
  const k = R0 / 486
  // the star's centre: the field's (a story's between its app's bands); the stretch as much as leaves 48 px of field
  const C: P = [W / 2, story ? Math.round((band.top + band.bottom) / 2) : FH / 2]
  const room = Math.min(C[1], FH - C[1]) - 48 - R0
  const ey = Math.max(0, Math.floor(room))
  const on = (y: number) => Math.abs(y - C[1]) < 0.01
  const mv = (p: P, side: number): P => [p[0], p[1] + side * ey]
  /** A closed outline split at the axis: a point on it doubled into the run's two ends, in the order the outline
   *  crosses. */
  const split = (pts: P[]): P[] => {
    const out: P[] = []
    pts.forEach((p, i) => {
      if (!on(p[1])) return void out.push(mv(p, p[1] < C[1] ? -1 : 1))
      const prev = pts[(i + pts.length - 1) % pts.length]
      const next = pts[(i + 1) % pts.length]
      const a = on(prev[1]) ? 0 : prev[1] < C[1] ? -1 : 1
      const b = on(next[1]) ? 0 : next[1] < C[1] ? -1 : 1
      if (a && b && a !== b) out.push(mv(p, a), mv(p, b))
      else out.push(mv(p, a || b || -1))
    })
    return out
  }
  const ang = (i: number) => -Math.PI / 2 + (i * Math.PI) / 4
  const T = (i: number) => G.pol(C[0], C[1], ang(i), R0)
  const N = (i: number) => G.pol(C[0], C[1], ang(i) + Math.PI / 8, (R0 * Math.SQRT1_2) / Math.cos(Math.PI / 8))
  const O = (i: number) => G.pol(C[0], C[1], ang(i) + Math.PI / 8, R1)
  const far = (a: P, b: P, t = 6): P => [a[0] + (a[0] - b[0]) * t, a[1] + (a[1] - b[1]) * t]
  // the window: the star's strap's inner edge (the strap 15 wide on the star's outline)
  const win = split(G.khatam(C[0], C[1], R0 - 8))
  const fit = fitText(win, { cx: C[0], band, slotW: 220 })
  return {
    ...base,
    body: fit.body,
    crown: fit.crown,
    foot: fit.foot,
    center: true,
    specks: [],
    window: win,
    grounds: [MP.burg],
    rule: MP.goldDark,
    key: `text|${shape}`,
    draw(ctx, W, H) {
      const strap = (draw: () => void, w = 13) => {
        ctx.lineJoin = 'miter'
        ctx.miterLimit = 10
        ctx.lineCap = 'butt'
        ctx.strokeStyle = MP.burgDark
        ctx.lineWidth = w + 5
        draw()
        ctx.stroke()
        ctx.strokeStyle = MP.gold
        ctx.lineWidth = w
        draw()
        ctx.stroke()
        ctx.strokeStyle = MP.goldLight
        ctx.lineWidth = 1.6
        draw()
        ctx.stroke()
      }
      /** A strap along a line: across the axis it splits, a line on it becomes the two edges of the run. */
      const line = (a: P, b: P) => () => {
        ctx.beginPath()
        if (on(a[1]) && on(b[1])) {
          for (const sd of [-1, 1]) {
            ctx.moveTo(...mv(a, sd))
            ctx.lineTo(...mv(b, sd))
          }
          return
        }
        const sd = on(a[1]) ? (b[1] < C[1] ? -1 : 1) : a[1] < C[1] ? -1 : 1
        ctx.moveTo(...mv(a, on(a[1]) ? sd : a[1] < C[1] ? -1 : 1))
        ctx.lineTo(...mv(b, on(b[1]) ? sd : b[1] < C[1] ? -1 : 1))
      }
      const at = (p: P): P => (on(p[1]) ? p : mv(p, p[1] < C[1] ? -1 : 1))
      const smallStar = (x: number, y: number, r: number, fill = MP.burg) => {
        const rot = -Math.PI / 2 + Math.PI / 8
        G.poly(ctx, G.khatam(x, y, r, rot))
        ctx.fillStyle = fill
        ctx.fill()
        strap(() => G.poly(ctx, G.khatam(x, y, r, rot)), 7)
        G.poly(ctx, G.khatam(x, y, r * 0.5, rot))
        ctx.fillStyle = MP.ivory
        ctx.fill()
        G.poly(ctx, G.star(x, y, 4, r * 0.22, r * 0.09, rot))
        ctx.fillStyle = MP.goldDark
        ctx.fill()
      }
      ctx.fillStyle = MP.slateDark
      ctx.fillRect(0, 0, W, FH)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, W, FH)
      ctx.clip()
      for (let i = 0; i < 8; i++) {
        G.poly(ctx, split([O(i), far(O(i), T(i)), far(O(i), C, 3), far(O(i), T(i + 1))]))
        ctx.fillStyle = MP.burg
        ctx.fill()
      }
      for (let i = 0; i < 8; i++) {
        const j = i - 1 < 0 ? 7 : i - 1
        G.poly(ctx, split([T(i), O(i), far(O(i), T(i + 1)), far(T(i), C, 3), far(O(j), T(j)), O(j)]))
        ctx.fillStyle = MP.green
        ctx.fill()
      }
      for (let i = 0; i < 8; i++) {
        G.poly(ctx, split([N(i), T(i), O(i), T(i + 1)]))
        ctx.fillStyle = MP.slate
        ctx.fill()
      }
      // the silk's field of small stars, gold hairlines, whole over the field
      ctx.save()
      ctx.globalAlpha = 0.5
      ctx.strokeStyle = MP.goldDark
      ctx.lineWidth = 1.6
      const p = 92
      for (let j = -1; j <= Math.ceil(FH / p) + 1; j++)
        for (let i = -1; i <= Math.ceil(W / p) + 1; i++) {
          const x = C[0] + (i - Math.round(C[0] / p)) * p
          const y = C[1] + (j - Math.round(C[1] / p)) * p
          // apart from each other: touching, they closed a cross in every gap (24 December 2026)
          G.poly(ctx, G.khatam(x, y, p * 0.4))
          ctx.stroke()
          G.poly(ctx, G.khatam(x, y, p * 0.2))
          ctx.stroke()
        }
      ctx.restore()
      for (let i = 0; i < 8; i++) strap(line(T(i), far(T(i), C, 3)), 9)
      for (let i = 0; i < 8; i++) {
        strap(line(T(i), far(O(i), T(i))))
        strap(line(T(i + 1), far(O(i), T(i + 1))))
      }
      for (let i = 0; i < 8; i++)
        strap(() => {
          // an open line, its point on the axis at its neighbours' side
          ctx.beginPath()
          split([T(i), N(i), T(i + 1)]).forEach((q, n) => (n ? ctx.lineTo(...q) : ctx.moveTo(...q)))
        }, 9)
      for (let i = 0; i < 8; i++) {
        const q = at(O(i))
        smallStar(q[0], q[1], 46 * k)
      }
      for (const [x, y] of [
        [0, 0],
        [W, 0],
        [0, FH],
        [W, FH],
      ])
        smallStar(x, y, 132 * k)
      ctx.restore()
      // the shamsa, its sides at the side tips grown into straight runs
      const star = split(G.khatam(C[0], C[1], R0))
      G.poly(ctx, star)
      ctx.fillStyle = MP.burg
      ctx.fill()
      strap(() => G.poly(ctx, star), 15)
      ctx.strokeStyle = MP.goldDark
      ctx.lineWidth = 2.5
      G.poly(ctx, split(G.khatam(C[0], C[1], R0 - 30)))
      ctx.stroke()
      // the binding (add-on 0072-add106 §3)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, W, H)
      ctx.rect(22, 22, W - 44, H - 44)
      ctx.fillStyle = MP.burgDark
      ctx.fill('evenodd')
      ctx.restore()
      strap(() => {
        ctx.beginPath()
        ctx.rect(22, 22, W - 44, H - 44)
      }, 7)
      ctx.strokeStyle = MP.goldDark
      ctx.lineWidth = 2
      ctx.strokeRect(8, 8, W - 16, H - 16)
      for (const [x, y] of [
        [22, 22],
        [W - 22, 22],
        [22, H - 22],
        [W - 22, H - 22],
      ])
        smallStar(x, y, 20, MP.slateDark)
    },
  }
}

// MARK: - «زليج»: the horseshoe arch grown

/** An odd count near n (a lobe or a voussoir at the arch's crown, as the cover's 17 and 23). */
const odd = (n: number) => 2 * Math.round((n - 1) / 2) + 1

/** The cover's drawing (./designs-r7.ts R7.zellige) with its arch as wide and as tall as the frame round it allows: its
 *  lobes and its voussoirs as large as the cover's (more of them on a wider arch), its ring as deep, its spandrel's
 *  lattice, its frieze and the dado at their own sizes and places. The text, the card's number and «مسلم» in the arch's
 *  opening, its plaster. */
function zelligeShape(shape: Shape, W: number, H: number): TextShape {
  const base = illShape('zellige', shape, W, H)
  const band0 = bandOf(shape, H)
  const kk = shape === 'square' ? 0.8 : 1
  // the dado at its height, the lattice over it (add-on 0072-add171 §٢); the cover's epigraphic band is the cover's: the
  // card's number and «مسلم» are written in the arch, which comes down to the dado's rule
  // a post's dado 150 px high, the arch longer by as much (add-on 0072-add259 §2.3: it was 234, as the other sizes'
  // still are); the lattice and the dado's tiles keep their sizes
  const DADO = H - (shape === 'post' ? 150 : 234)
  const ARCH_BOT = DADO - 56
  // the widest arch whose spandrel frame (its two relief rules 30 px round the spandrels, as the cover's) meets the
  // card's moulding, the spandrels 16 px beside the ring (40 over it, as the cover's), the frame's top under the frieze;
  // as tall as the arch's springing allows over its foot
  const ringW = 74 * kk
  const side = 16
  const springMax = ARCH_BOT - 40
  const ri = Math.min(W / 2 - 28 - 30 - side - ringW, (springMax - 100 - ringW - 40) / (1 + Math.sin(BETA)))
  const re = ri + ringW
  const A: P = [W / 2, 100 + re + 40]
  const lobeDepth = 16 * kk
  const nl = odd((17 * ri) / (330 * kk))
  const nv = odd((23 * re) / (404 * kk))
  const jambX = (r: number) => r * Math.cos(BETA)
  const springY = A[1] + ri * Math.sin(BETA)
  const opening = (o: { moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; quadraticCurveTo(a: number, b: number, c: number, d: number): void; arc(cx: number, cy: number, r: number, a0: number, a1: number, ccw?: boolean): void; closePath(): void }, rr = ri, lobes = true) => {
    const a0 = Math.PI - BETA
    const span = (BETA + 2 * Math.PI - a0) / nl
    o.moveTo(A[0] - jambX(rr), ARCH_BOT)
    o.lineTo(A[0] - jambX(rr), A[1] + rr * Math.sin(BETA))
    for (let i = 0; i < nl; i++) {
      const ta = a0 + i * span
      const tb = ta + span
      if (!lobes) {
        o.arc(A[0], A[1], rr, ta, tb, false)
        continue
      }
      const pa = G.pol(A[0], A[1], ta, rr)
      const pb = G.pol(A[0], A[1], tb, rr)
      const pm = G.pol(A[0], A[1], (ta + tb) / 2, rr + lobeDepth * 2)
      o.lineTo(...pa)
      o.quadraticCurveTo(pm[0], pm[1], pb[0], pb[1])
    }
    o.lineTo(A[0] + jambX(rr), ARCH_BOT)
    o.closePath()
  }
  const out = new Outline()
  opening(out)
  // the lobes' crowns hang into the opening: the window's edge is the lobed line itself
  const win = out.pts
  const fit = fitText(win, { cx: A[0], band: band0, slotW: 200, pair: true })
  return {
    ...base,
    body: fit.body,
    crown: fit.crown,
    foot: fit.foot,
    center: true,
    specks: [],
    window: win,
    grounds: [G.mix(Z.paper, Z.paperLight, 0.6)],
    rule: G.mix(Z.paper, Z.brown, 0.55),
    key: `text|${shape}`,
    draw(ctx, W, H, art) {
      const deep = G.mix(Z.paper, Z.brown, 0.55)
      const relief = (path: () => void, w = 2.4) => {
        ctx.save()
        ctx.lineWidth = w
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.translate(1.3, 1.3)
        ctx.strokeStyle = deep
        path()
        ctx.stroke()
        ctx.translate(-2.4, -2.4)
        ctx.strokeStyle = Z.paperLight
        path()
        ctx.stroke()
        ctx.restore()
      }
      const open = (rr = ri, lobes = true) => {
        ctx.beginPath()
        opening(ctx, rr, lobes)
      }
      const sebka = (x0: number, y0: number, x1: number, y1: number, cw: number, ch: number) => {
        for (let j = 0, y = y0; y < y1 + ch; j++, y += ch / 2)
          for (let x = x0 + (j % 2 ? cw / 2 : 0); x < x1 + cw; x += cw) {
            relief(() => {
              ctx.beginPath()
              ctx.moveTo(x - cw / 2, y)
              ctx.quadraticCurveTo(x - cw * 0.18, y - ch * 0.12, x, y - ch / 2)
              ctx.quadraticCurveTo(x + cw * 0.18, y - ch * 0.12, x + cw / 2, y)
              ctx.quadraticCurveTo(x + cw * 0.18, y + ch * 0.12, x, y + ch / 2)
              ctx.quadraticCurveTo(x - cw * 0.18, y + ch * 0.12, x - cw / 2, y)
            }, 2)
            relief(() => {
              ctx.beginPath()
              ctx.arc(x, y, Math.min(cw, ch) * 0.07, 0, 2 * Math.PI)
            }, 1.6)
          }
      }
      ctx.fillStyle = Z.paper
      ctx.fillRect(0, 0, W, DADO)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, W, ARCH_BOT + 20)
      ctx.clip()
      sebka(0, 70, W, ARCH_BOT + 20, 64, 92)
      ctx.restore()
      ctx.fillStyle = Z.paper
      ctx.fillRect(0, 0, W, 64)
      for (let x = -20; x < W + 40; x += 60)
        relief(() => {
          ctx.beginPath()
          ctx.moveTo(x, 62)
          ctx.lineTo(x, 34)
          ctx.arc(x + 30, 34, 30, Math.PI, 0)
          ctx.lineTo(x + 60, 62)
        }, 2.2)
      relief(() => {
        ctx.beginPath()
        ctx.moveTo(0, 66)
        ctx.lineTo(W, 66)
      }, 3)
      const ax0 = A[0] - re - side
      const ax1 = A[0] + re + side
      const ay0 = A[1] - re - 40
      const ay1 = springY + 30
      ctx.fillStyle = Z.paper
      ctx.fillRect(ax0 - 30, ay0 - 30, ax1 - ax0 + 60, ay1 - ay0 + 30)
      ctx.save()
      ctx.beginPath()
      ctx.rect(ax0, ay0, ax1 - ax0, ay1 - ay0)
      ctx.clip()
      ctx.fillStyle = G.mix(Z.paper, Z.field, 0.5)
      ctx.fillRect(ax0, ay0, ax1 - ax0, ay1 - ay0)
      sebka(ax0, ay0, ax1, ay1, 40, 56)
      ctx.restore()
      for (const d of [0, 22])
        relief(() => {
          ctx.beginPath()
          ctx.rect(ax0 - 30 + d / 2 + 4, ay0 - 30 + d / 2 + 4, ax1 - ax0 + 60 - d - 8, ay1 - ay0 + 30 - d / 2 - 4)
        }, 2.6)
      open(re, false)
      ctx.fillStyle = Z.paper
      ctx.fill()
      relief(() => open(re, false), 3)
      const a0 = Math.PI - BETA
      const dv = (BETA + 2 * Math.PI - a0) / nv
      for (let i = 0; i < nv; i += 2) {
        const t = a0 + dv * i
        ctx.beginPath()
        ctx.arc(A[0], A[1], re - 4, t, t + dv)
        ctx.arc(A[0], A[1], ri + lobeDepth, t + dv, t, true)
        ctx.closePath()
        ctx.fillStyle = G.mix(Z.paper, Z.field, 0.9)
        ctx.fill()
        const c = G.pol(A[0], A[1], t + dv / 2, (ri + lobeDepth + re) / 2)
        relief(() => G.poly(ctx, G.khatam(c[0], c[1], 13 * kk, t + dv / 2)), 1.8)
      }
      for (let i = 0; i <= nv; i++) {
        const t = a0 + dv * i
        relief(() => {
          ctx.beginPath()
          ctx.moveTo(...G.pol(A[0], A[1], t, ri + lobeDepth))
          ctx.lineTo(...G.pol(A[0], A[1], t, re - 4))
        }, 2.4)
      }
      for (const sx of [-1, 1])
        relief(() => {
          ctx.beginPath()
          ctx.moveTo(A[0] + sx * jambX(re), springY + 30)
          ctx.lineTo(A[0] + sx * jambX(re), ARCH_BOT)
        }, 3)
      open()
      ctx.fillStyle = G.mix(Z.paper, Z.paperLight, 0.6)
      ctx.fill()
      relief(() => open(), 3)
      relief(() => {
        ctx.beginPath()
        ctx.moveTo(A[0] - jambX(re) - 10, ARCH_BOT + 3)
        ctx.lineTo(A[0] + jambX(re) + 10, ARCH_BOT + 3)
      }, 3.5)
      // the plaster's foot over the dado
      ctx.fillStyle = Z.paper
      ctx.fillRect(0, ARCH_BOT + 20, W, DADO - ARCH_BOT - 20)
      ctx.fillStyle = deep
      ctx.fillRect(0, DADO - 30, W, 14)
      ctx.fillStyle = Z.navy
      ctx.fillRect(0, DADO - 16, W, 16)
      for (let x = 0; x < W; x += 24) {
        ctx.fillStyle = (x / 24) % 2 ? Z.orange : Z.paperLight
        ctx.fillRect(x + 7, DADO - 11, 10, 6)
      }
      // the dado: plate XLIX as it is, at 1.4
      ctx.fillStyle = Z.navy
      ctx.fillRect(0, DADO, W, H - DADO)
      if (art) ctx.drawImage(art, 0, 0, W / 1.4, (H - DADO) / 1.4, 0, DADO, W, H - DADO)
      // the frame: a narrow zellige band, a plaster moulding inside it
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, W, H)
      ctx.rect(20, 20, W - 40, H - 40)
      ctx.fillStyle = Z.navy
      ctx.fill('evenodd')
      const chip = (x: number, y: number, n: number) => {
        ctx.fillStyle = n % 2 ? Z.orange : Z.paperLight
        ctx.fillRect(x - 4, y - 4, 8, 8)
      }
      let n = 0
      for (let x = 14; x < W - 10; x += 22) {
        chip(x, 10, n)
        chip(x, H - 10, n + 1)
        n++
      }
      for (let y = 36; y < H - 26; y += 22) {
        chip(10, y, n)
        chip(W - 10, y, n + 1)
        n++
      }
      ctx.restore()
      relief(() => {
        ctx.beginPath()
        ctx.rect(24, 24, W - 48, DADO - 24)
      }, 3)
    },
  }
}

// MARK: - «إزنيق»: the lobed oval grown into a lobed frame with arched corners

/** The cover's tile (./designs-r7.ts iznikGround, its border, cintemani and clouds as the cover's) with its tulips,
 *  carnations and saz leaves become a band (add-on 0072-add171 §٢), on a running stem down each side at their sizes,
 *  and its lobed oval grown into a rectangle with arched corners in the middle: the same three lobed lines (turquoise,
 *  the rose's, the cobalt field's edge) and the white line inside, the lobes as large as the cover's (its 30 round the
 *  oval: more round the longer frame). */
function iznikShape(shape: Shape, W: number, H: number, style: 'iznik' | 'iznik2' = 'iznik'): TextShape {
  const base = illShape(style, shape, W, H)
  const band = bandOf(shape, H)
  // the window in the middle of the band of flowers (iznikGround's `band`): its turquoise line's lobes 118 px from the
  // card's edge across (the flowers on their stem by the border), 124 down from the top and up from the foot (under the
  // cintemani and the clouds); its corners arched round the corner rosettes
  const C: P = [W / 2, H / 2]
  const EA = W / 2 - 46 - 118 - 34
  const EB = H / 2 - 46 - 124 - 34
  // the corner's radius at the oval's own line (o = 0)
  const R0 = 150 - 34
  const ax = EA - R0
  const by = EB - R0
  // the frame's line at o = 0 by its length from the top's middle, clockwise: its point and its outward normal
  const quarter = (Math.PI / 2) * R0
  const per = 4 * ax + 4 * by + 4 * quarter
  const at = (s: number): [P, P] => {
    s = ((s % per) + per) % per
    const segs: [number, (t: number) => [P, P]][] = [
      [ax, (t) => [[C[0] + t, C[1] - EB], [0, -1]]],
      [quarter, (t) => corner(ax, -by, -Math.PI / 2 + t / R0)],
      [2 * by, (t) => [[C[0] + EA, C[1] - by + t], [1, 0]]],
      [quarter, (t) => corner(ax, by, t / R0)],
      [2 * ax, (t) => [[C[0] + ax - t, C[1] + EB], [0, 1]]],
      [quarter, (t) => corner(-ax, by, Math.PI / 2 + t / R0)],
      [2 * by, (t) => [[C[0] - EA, C[1] + by - t], [-1, 0]]],
      [quarter, (t) => corner(-ax, -by, Math.PI + t / R0)],
      [ax, (t) => [[C[0] - ax + t, C[1] - EB], [0, -1]]],
    ]
    for (const [len, f] of segs) {
      if (s <= len) return f(s)
      s -= len
    }
    return segs[0][1](0)
  }
  function corner(cx: number, cy: number, a: number): [P, P] {
    const n: P = [Math.cos(a), Math.sin(a)]
    return [[C[0] + cx + R0 * n[0], C[1] + cy + R0 * n[1]], n]
  }
  // the cover's lobe: its oval's length at the rose's line over its 30
  const [ca, cb] = [352 + 2, IZNIK[shape].eb + 2]
  const ovalLen = Math.PI * (3 * (ca + cb) - Math.sqrt((3 * ca + cb) * (ca + 3 * cb)))
  const n = Math.round((per + 8 * Math.PI) / (ovalLen / 30))
  const lobed = (ctx: { moveTo(x: number, y: number): void; quadraticCurveTo(a: number, b: number, c: number, d: number): void; closePath(): void }, o: number, depth: number) => {
    const pt = (s: number, off: number): P => {
      const [p, nn] = at(s)
      return [p[0] + nn[0] * off, p[1] + nn[1] * off]
    }
    for (let i = 0; i < n; i++) {
      const p0 = pt((i * per) / n, o)
      const p1 = pt(((i + 1) * per) / n, o)
      const pm = pt(((i + 0.5) * per) / n, o + depth)
      if (i === 0) ctx.moveTo(...p0)
      ctx.quadraticCurveTo(2 * pm[0] - (p0[0] + p1[0]) / 2, 2 * pm[1] - (p0[1] + p1[1]) / 2, ...p1)
    }
    ctx.closePath()
  }
  const out = new Outline()
  lobed(out, -8, 10)
  const win = out.pts
  const fit = fitText(win, { cx: C[0], band, slotW: 220 })
  return {
    ...base,
    body: fit.body,
    crown: fit.crown,
    foot: fit.foot,
    center: true,
    specks: [],
    window: win,
    grounds: [I.cobalt],
    rule: I.turqLight,
    key: `text|${shape}`,
    draw(ctx, W, H) {
      // «إزنيق» (iznik2) (Talal, 1 December 10:28): the same window, its lines at their places, in the whole frame
      if (style === 'iznik2') {
        const pearls: P[] = []
        for (let i = 0; i < n; i++) {
          const [p, nn] = at(((i + 0.5) * per) / n)
          pearls.push([p[0] + nn[0] * 26, p[1] + nn[1] * 26])
        }
        iznikFrame(ctx, W, H, 'text', C, null, (ctx) => {
          iznikEdge(ctx, (o, depth) => lobed(ctx, o, depth), pearls)
          ctx.beginPath()
          for (let i = 0; i <= 400; i++) {
            const [p, nn] = at((i * per) / 400)
            const q: P = [p[0] - nn[0] * 26, p[1] - nn[1] * 26]
            if (i) ctx.lineTo(...q)
            else ctx.moveTo(...q)
          }
          ctx.closePath()
          ctx.lineWidth = 2.5
          ctx.strokeStyle = I2.white
          ctx.stroke()
        })
        return
      }
      iznikGround(ctx, W, H, shape, C, (ctx, ink) => {
        ctx.beginPath()
        lobed(ctx, 18, 16)
        ink(I.turq, 3)
        ctx.beginPath()
        lobed(ctx, 2, 12)
        ink(I.redLight, 2.5)
        ctx.beginPath()
        lobed(ctx, -8, 10)
        ctx.fillStyle = I.cobalt
        ctx.fill()
        // the white line inside, unlobed
        ctx.beginPath()
        for (let i = 0; i <= 400; i++) {
          const [p, nn] = at((i * per) / 400)
          const q: P = [p[0] - nn[0] * 26, p[1] - nn[1] * 26]
          if (i) ctx.lineTo(...q)
          else ctx.moveTo(...q)
        }
        ctx.closePath()
        ctx.lineWidth = 2.5
        ctx.strokeStyle = I.white
        ctx.stroke()
      }, true)
    },
  }
}

// MARK: - The text card of each design

const shapes = new Map<string, TextShape | null>()
/** A design's text card at a size; null for «كوفي», whose page was the larger frame already (its cover's own, reviewed
 *  only, add-on 0072-add171 §٢). */
export function textShape(style: IllStyle, shape: Shape, W: number, H: number): TextShape | null {
  const key = `${style}|${shape}|${W}x${H}`
  if (shapes.has(key)) return shapes.get(key)!
  let t: TextShape | null = null
  if (style === 'tadhhib' || style === 'goldleaf') t = cartoucheShape(style, shape, W, H)
  else if (style === 'tashjir') t = tashjirShape(shape, W, H)
  else if (style === 'mamluk') t = mamlukShape(shape, W, H)
  else if (style === 'zellige') t = zelligeShape(shape, W, H)
  else if (style === 'iznik' || style === 'iznik2') t = iznikShape(shape, W, H, style)
  shapes.set(key, t)
  return t
}
