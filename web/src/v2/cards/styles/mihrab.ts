// «المحراب» (add-on 0072-add194, after the cards' council): an ivory page under a true two-centred pointed arch on
// emerald, flowing into its sides with no corner (the arch before met its sides at a sharp angle, a gable rather than
// a mihrab), its gold rules, one gold of #C29A3E for every rule and ornament, and one star (two squares, their corners
// rounded, the heart hollow) at its apex, in the small mihrab of the cover and in the separator. Amiri for the Arabic,
// Playfair Display for other scripts.
import { FACES, type Frame, type Kit, type Layout } from './kit'
import { rect } from './paint'

const C = { emerald: '#0d4a3a', ivory: '#f6f0e1', gold: '#c29a3e', green: '#0b3a2e', brown: '#6a531f' }
/** The arch on the post (add-on 0072-add194 §1): its two centres at x 640 and 440, on the line where it springs (y 633),
 *  the radii of its outer gold rule, the ivory page's edge and its inner gold rule. */
const A = { cr: 640, cl: 440, spring: 633, out: 598.25, page: 584, inner: 562.5 }
/** The page's apex over the springing line: sqrt(584² - 100²). */
const RISE = Math.sqrt(A.page * A.page - 100 * 100)

/** The arch at a size: its springing line (633 on the post, the page's apex at 57.6; on a story the apex in the top
 *  band, so the page's straight part holds the text) and its foot. */
const arch = (f: Frame) => {
  const m = 56
  const apex = f.story ? Math.max(57.6, f.safe.top - 150) : 57.6
  return { m, spring: apex + RISE, apex, bottom: f.story ? Math.min(f.H - m, f.H - f.safe.bottom + 120) : f.H - m }
}

/** The pointed arch of radius `r` (its left half about the right centre, its right half about the left one), its sides
 *  down from the springing line to `bottom`. */
function archPath2(ctx: CanvasRenderingContext2D, f: Frame, r: number, spring: number, bottom: number) {
  const dx = (A.cr - A.cl) / 2
  const cx = f.W / 2
  const right = cx + dx
  const left = cx - dx
  const h = Math.sqrt(r * r - dx * dx)
  ctx.beginPath()
  ctx.moveTo(right - r, bottom)
  ctx.lineTo(right - r, spring)
  ctx.arc(right, spring, r, Math.PI, Math.atan2(-h, -dx) + 2 * Math.PI, false)
  ctx.arc(left, spring, r, Math.atan2(-h, dx) + 2 * Math.PI, 2 * Math.PI, false)
  ctx.lineTo(left + r, bottom)
  ctx.closePath()
}

/** The design's one star: two squares, their corners rounded, the heart hollow (add-on 0072-add194 §2). */
export function mihrabStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hollow = C.ivory) {
  ctx.save()
  ctx.beginPath()
  for (const rot of [Math.PI / 4, 0])
    for (let k = 0; k < 4; k++) {
      const a = rot + (k * Math.PI) / 2
      const px = x + r * Math.cos(a)
      const py = y + r * Math.sin(a)
      if (k) ctx.lineTo(px, py)
      else ctx.moveTo(px, py)
      if (k === 3) ctx.closePath()
    }
  ctx.fillStyle = C.gold
  ctx.strokeStyle = C.gold
  ctx.lineJoin = 'round'
  ctx.lineWidth = r * 0.28
  ctx.fill('nonzero')
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x, y, r * 0.34, 0, Math.PI * 2)
  ctx.fillStyle = hollow
  ctx.fill()
  ctx.restore()
}

/** The cover's small mihrab, in its own units (add-on 0072-add194 §3): the gold and the green arches, x about its
 *  middle, y from its apex; the title in the green under its star. */
const SMALL = { h: 642, w: 400 }
function smallMihrab(ctx: CanvasRenderingContext2D, cx: number, top: number, k: number) {
  const P = (x: number, y: number): [number, number] => [cx + x * k, top + (y + 2) * k]
  const arch = (half: number, foot: number, r: number, apexY: number, fill: string | null, line?: string) => {
    ctx.beginPath()
    ctx.moveTo(...P(-half, foot))
    ctx.lineTo(...P(-half, 260))
    // the two arcs through the apex, each of radius r (the SVG's A r,r 0 0 1)
    const arc = (from: [number, number], to: [number, number]) => {
      const mx = (from[0] + to[0]) / 2
      const my = (from[1] + to[1]) / 2
      const dx = to[0] - from[0]
      const dy = to[1] - from[1]
      const d = Math.hypot(dx, dy)
      const R = r * k
      const hh = Math.sqrt(Math.max(0, R * R - (d / 2) * (d / 2)))
      // the centre on the right of the chord's direction (sweep 1: clockwise on the canvas)
      const ox = mx - (dy / d) * hh
      const oy = my + (dx / d) * hh
      ctx.arc(ox, oy, R, Math.atan2(from[1] - oy, from[0] - ox), Math.atan2(to[1] - oy, to[0] - ox), false)
    }
    arc(P(-half, 260), P(0, apexY))
    arc(P(0, apexY), P(half, 260))
    ctx.lineTo(...P(half, foot))
    ctx.closePath()
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (line) {
      ctx.strokeStyle = line
      ctx.lineWidth = 2.5 * k
      ctx.stroke()
    }
  }
  // the gold arch a fine rule round the green one, the page between them (the board's)
  arch(200, 640, 271.6, -2, null, C.gold)
  arch(172, 618, 243.6, 27.2, C.emerald)
}

export const mihrab: Kit = {
  style: 'mihrab',
  title: FACES.amiriB,
  body: FACES.amiri,
  bold: FACES.amiriB,
  meta: FACES.amiriB,
  latin: FACES.play,
  latinTitle: FACES.playB,
  look: {
    pal: { ink: C.green, big: C.green, ref: C.brown, label: C.brown, num: C.brown, app: C.emerald, title: C.green, kicker: C.brown, closeInk: C.green, closeHint: C.brown, qrDark: C.emerald, qrLight: C.ivory },
    align: 'center',
    head: 'col',
    numSlash: true,
    qrRim: C.gold,
    // inside the inner gold rule at the heading's first line, 24 px clear of it each side
    headW: (f, y) => {
      const v = Math.max(0, arch(f).spring - y + 16)
      return 2 * (Math.sqrt(A.inner * A.inner - v * v) - (A.cr - A.cl) / 2 - 24)
    },
    layout: (f): Partial<Layout> => {
      const a = arch(f)
      // the number under the apex's star, the heading under it, the text in the arch; «مسلم» over the lower rule
      const headY = Math.max(a.apex + 150, f.story ? f.safe.top + 30 : 0)
      return { x0: 120, x1: f.W - 120, headY, top: headY + 120, bottom: a.bottom - 150, footY: a.bottom - 92 }
    },
    ground(ctx, f) {
      const a = arch(f)
      rect(ctx, 0, 0, f.W, f.H, C.emerald)
      archPath2(ctx, f, A.out, a.spring, a.bottom + 14)
      ctx.strokeStyle = C.gold
      ctx.lineWidth = 2.5
      ctx.stroke()
      archPath2(ctx, f, A.page, a.spring, a.bottom)
      ctx.fillStyle = C.ivory
      ctx.fill()
      archPath2(ctx, f, A.inner, a.spring, a.bottom - 22)
      ctx.strokeStyle = C.gold
      ctx.lineWidth = 2
      ctx.stroke()
      mihrabStar(ctx, f.W / 2, a.apex + 74, f.H <= 1080 ? 16 : 19)
    },
    emblem(ctx, x, y, s) {
      // `s`: the small mihrab's height (642 on the post), its apex at y
      const k = s / SMALL.h
      const cx = x + s / 2
      smallMihrab(ctx, cx, y, k)
      mihrabStar(ctx, cx, y + 120 * k, 22 * k, C.emerald)
      // the title in the green under its star
      return { color: C.ivory, ground: C.emerald, width: 300 * k, at: y + 400 * k, well: { kind: 'rect', cx, cy: y + 410 * k, r: 0, w: 330 * k, h: 380 * k, margin: 0.06 } }
    },
    // add-on 0072-add194 §3: «من أقوال السلف» over the small mihrab, 1.35 of its size before, the title on two lines in
    // it in ivory under its star; no number
    round: {
      size: (f) => (f.H <= 1080 ? 520 : 642),
      cy: (f) => (f.H <= 1080 ? 300 + 260 : f.story ? f.safe.top + 120 + 321 : 438 + 321),
      kick: { px: 44, gap: 40, ink: C.brown },
      // under the apex's star (a long title's block moves up from the round's place)
      top: (f) => arch(f).apex + 130,
      title: { from: (s) => s * 0.16, ink: C.ivory },
    },
    sep(ctx, cx, _x0, _x1, y) {
      mihrabSep(ctx, cx, y)
    },
    heroSep: (ctx, cx, y) => mihrabSep(ctx, cx, y),
    grounds: { body: [C.ivory], cover: [C.ivory], closing: [C.ivory] },
  },
}

/** The star between two fine gold rules (add-on 0072-add194 §4). */
function mihrabSep(ctx: CanvasRenderingContext2D, cx: number, y: number) {
  ctx.save()
  ctx.fillStyle = C.gold
  ctx.fillRect(cx - 160, y - 0.75, 125, 1.5)
  ctx.fillRect(cx + 35, y - 0.75, 125, 1.5)
  ctx.restore()
  mihrabStar(ctx, cx, y, 12)
}
