// «المحراب»: an ivory pointed arch on emerald, its gold rules, a star at its apex, the text in the arch. Scheherazade New
// for the title and the text, Playfair Display for other scripts.
import { FACES, type Frame, type Kit, type Layout } from './kit'
import { archPath, fillPoly, khatam, rect } from './paint'

const C = { emerald: '#0d4a3a', ivory: '#f6f0e1', gold: '#b8963f', goldLine: '#c9a24a', star: '#e7cf8f' }

/** The arch at a size: its sides, its apex, its springing and its foot (on a story the apex and the foot in the apps'
 *  bands, so the arch's straight part holds the text). */
const arch = (f: Frame) => {
  const m = 56
  const archH = f.H <= 1080 ? 190 : 300
  const ya = f.story ? Math.max(m, f.safe.top - 150) : m
  return { m, ya, ys: ya + archH, bottom: f.story ? Math.min(f.H - m, f.H - f.safe.bottom + 120) : f.H - m }
}

export const mihrab: Kit = {
  style: 'mihrab',
  title: FACES.wideB,
  body: FACES.wide,
  bold: FACES.wideB,
  meta: FACES.wideB,
  latin: FACES.play,
  latinTitle: FACES.playB,
  look: {
    pal: { ink: '#123d31', big: '#0b3a2e', ref: '#57451a', label: C.emerald, num: C.emerald, app: C.emerald, title: '#0b3a2e', kicker: '#57451a', closeInk: '#0b3a2e', closeHint: '#57451a', qrDark: C.emerald, qrLight: C.ivory },
    align: 'center',
    head: 'col',
    layout: (f): Partial<Layout> => {
      const a = arch(f)
      // the number under the apex's star, the heading under it, the text in the arch's straight part
      const headY = Math.max(a.ya + 150, f.story ? f.safe.top + 30 : 0)
      return { x0: a.m + 70, x1: f.W - a.m - 70, headY, top: Math.max(a.ys + 20, headY + 120), bottom: a.bottom - 110, footY: a.bottom - 50 }
    },
    ground(ctx, f) {
      const a = arch(f)
      rect(ctx, 0, 0, f.W, f.H, C.emerald)
      archPath(ctx, a.m - 14, f.W - a.m + 14, a.ys, a.ya - 14, a.bottom + 14)
      ctx.strokeStyle = C.goldLine
      ctx.lineWidth = 3
      ctx.stroke()
      archPath(ctx, a.m, f.W - a.m, a.ys, a.ya, a.bottom)
      ctx.fillStyle = C.ivory
      ctx.fill()
      archPath(ctx, a.m + 22, f.W - a.m - 22, a.ys + 8, a.ya + 26, a.bottom - 22)
      ctx.strokeStyle = C.gold
      ctx.lineWidth = 2
      ctx.stroke()
      fillPoly(ctx, khatam(f.W / 2, a.ya + (f.H <= 1080 ? 52 : 74), f.H <= 1080 ? 18 : 22), C.gold)
    },
    emblem(ctx, x, y, s) {
      const k = s / 1000
      archPath(ctx, x + 220 * k, x + 780 * k, y + 420 * k, y + 90 * k, y + 940 * k)
      ctx.strokeStyle = C.gold
      ctx.lineWidth = 6 * k
      ctx.stroke()
      archPath(ctx, x + 260 * k, x + 740 * k, y + 440 * k, y + 150 * k, y + 900 * k)
      ctx.fillStyle = C.emerald
      ctx.fill()
      fillPoly(ctx, khatam(x + 500 * k, y + 280 * k, 40 * k), C.star)
      // the niche under the arch's spring (x 260–740, y 440–900 of 1000), the star in the arch over it
      return { color: C.ivory, ground: C.emerald, width: 400 * k, at: y + 670 * k, well: { kind: 'rect', cx: x + 500 * k, cy: y + 670 * k, r: 0, w: 480 * k, h: 460 * k, margin: 0.08 } }
    },
    sep(ctx, cx, _x0, _x1, y) {
      ctx.fillStyle = C.gold
      ctx.fillRect(cx - 100, y - 1, 200, 2)
    },
    grounds: { body: [C.ivory], cover: [C.ivory], closing: [C.ivory] },
  },
}
