// The geometry the ten designs of this folder draw with (the approved mockups' kits.js, from SVG to the canvas):
// stars, the khatam, arches, a seeded noise. No picture: every ornament is drawn by code, and no person or animal.
export type P = [number, number]

/** An n-point star: its tips at radius R, its notches at r, the first tip at `rot` degrees. */
export function starPts(n: number, cx: number, cy: number, R: number, r: number, rot = -90): P[] {
  const out: P[] = []
  for (let k = 0; k < 2 * n; k++) {
    const a = ((rot + (k * 180) / n) * Math.PI) / 180
    const rr = k % 2 ? r : R
    out.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)])
  }
  return out
}
/** The eight-pointed star of two squares (khatam). */
export const khatam = (cx: number, cy: number, R: number, rot = -90) => starPts(8, cx, cy, R, R * 0.7654, rot)

export function poly(ctx: CanvasRenderingContext2D, pts: P[]) {
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
}
export function fillPoly(ctx: CanvasRenderingContext2D, pts: P[], fill: string, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  poly(ctx, pts)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.restore()
}
export function strokePoly(ctx: CanvasRenderingContext2D, pts: P[], stroke: string, width: number, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  poly(ctx, pts)
  ctx.strokeStyle = stroke
  ctx.lineWidth = width
  ctx.lineJoin = 'miter'
  ctx.stroke()
  ctx.restore()
}
export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = fill
  ctx.fillRect(x, y, w, h)
  ctx.restore()
}
export function frameRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stroke: string, width: number, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = stroke
  ctx.lineWidth = width
  ctx.strokeRect(x, y, w, h)
  ctx.restore()
}
export function circle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string | null, stroke?: string, width = 1, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke()
  }
  ctx.restore()
}
/** A vertical gradient over the card through the given stops (even). */
export function vgrad(ctx: CanvasRenderingContext2D, W: number, H: number, stops: string[]) {
  const g = ctx.createLinearGradient(0, 0, 0, H)
  stops.forEach((c, i) => g.addColorStop(stops.length > 1 ? i / (stops.length - 1) : 0, c))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

/** A seeded random (the same ornament on every card of a design). */
export function rng(seed: number) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A light grain (a fixed noise tile, each pixel at most 3% lighter or darker), as «الورق»'s. */
let grainTile: HTMLCanvasElement | null = null
export function grain(ctx: CanvasRenderingContext2D, W: number, H: number) {
  if (!grainTile) {
    const n = 256
    grainTile = document.createElement('canvas')
    grainTile.width = grainTile.height = n
    const g = grainTile.getContext('2d')!
    const img = g.createImageData(n, n)
    const r = rng(0x5eed)
    for (let i = 0; i < n * n; i++) {
      const v = r()
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v < 0.5 ? 60 : 255
      img.data[i * 4 + 3] = Math.round(Math.abs(v - 0.5) * 2 * 0.03 * 255)
    }
    g.putImageData(img, 0, 0)
  }
  const pat = ctx.createPattern(grainTile, 'repeat')
  if (!pat) return
  ctx.save()
  ctx.fillStyle = pat
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

/** A pointed (two-centred) arch from x0 to x1, springing at ys, its apex at ya, its jambs down to `bottom`: each half an
 *  arc of radius 0.82 of the width through its springing and the apex (as the mockups' SVG arcs). */
export function archPath(ctx: CanvasRenderingContext2D, x0: number, x1: number, ys: number, ya: number, bottom: number) {
  const cx = (x0 + x1) / 2
  const r = (x1 - x0) * 0.82
  const centre = (p: P, q: P, right: boolean): P => {
    const mx = (p[0] + q[0]) / 2
    const my = (p[1] + q[1]) / 2
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    const d = Math.hypot(dx, dy) / 2
    const h = Math.sqrt(Math.max(0, r * r - d * d))
    const nx = -dy / (2 * d)
    const ny = dx / (2 * d)
    const a: P = [mx + nx * h, my + ny * h]
    const b: P = [mx - nx * h, my - ny * h]
    return (a[0] > b[0]) === right ? a : b
  }
  const apex: P = [cx, ya]
  const c0 = centre([x0, ys], apex, true)
  const c1 = centre(apex, [x1, ys], false)
  const rad = (c: P, p: P) => Math.atan2(p[1] - c[1], p[0] - c[0])
  ctx.beginPath()
  ctx.moveTo(x0, bottom)
  ctx.lineTo(x0, ys)
  ctx.arc(c0[0], c0[1], Math.hypot(x0 - c0[0], ys - c0[1]), rad(c0, [x0, ys]), rad(c0, apex), false)
  ctx.arc(c1[0], c1[1], Math.hypot(cx - c1[0], ya - c1[1]), rad(c1, apex), rad(c1, [x1, ys]), false)
  ctx.lineTo(x1, bottom)
  ctx.closePath()
}

/** A colour between two (#rrggbb), at t. */
export function mix(a: string, b: string, t: number): string {
  const h = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  const A = h(a)
  const B = h(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
