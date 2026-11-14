// «النستعليق»: for the readers of Urdu and Persian: a lapis border with a turquoise girih line, shamsas in the corners,
// the heading in Nastaliq in a lapis cartouche. Noto Nastaliq Urdu for the titles and the short lines, Noto Naskh
// Arabic for the Arabic texts (Nastaliq for a long Arabic text needs a line of 3.35), Noto Serif for other scripts;
// Urdu in Nastaliq, as in every design (add-on 0072-add163 §٤ الخطوط 6).
import { FACES, type Kit } from './kit'
import { circle, fillPoly, frameRect, grain, khatam, rect, starPts, strokePoly } from './paint'

const C = { cream: '#f4ebd8', lapis: '#1f3a68', turq: '#3a8f8b', gold: '#c9a24a', brown: '#584830' }

function shamsa12(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number) {
  fillPoly(ctx, starPts(12, cx, cy, R, R * 0.78), C.lapis)
  circle(ctx, cx, cy, R * 0.66, C.turq)
  fillPoly(ctx, starPts(12, cx, cy, R * 0.58, R * 0.44), C.cream)
  circle(ctx, cx, cy, R * 0.2, C.gold)
}

export const nastaliq: Kit = {
  style: 'nastaliq',
  title: FACES.nastaliqB,
  body: FACES.naskh,
  bold: FACES.naskhB,
  meta: FACES.nastaliqB,
  latin: FACES.serif,
  latinTitle: FACES.serifB,
  look: {
    pal: { ink: '#23201a', big: C.lapis, ref: C.brown, label: C.lapis, num: C.brown, app: C.lapis, title: C.lapis, kicker: C.brown, closeInk: C.lapis, closeHint: C.brown, qrDark: C.lapis, qrLight: C.cream },
    align: 'center',
    head: 'col',
    chip: { fill: C.lapis, ink: C.cream },
    layout: (f) => (f.story ? {} : { x0: 130, x1: f.W - 130 }),
    ground(ctx, f) {
      rect(ctx, 0, 0, f.W, f.H, C.cream)
      grain(ctx, f.W, f.H)
      const b = 40
      ctx.save()
      ctx.lineWidth = b
      ctx.strokeStyle = C.lapis
      ctx.strokeRect(b / 2, b / 2, f.W - b, f.H - b)
      ctx.restore()
      // the girih line along the border: a star and a bar, 40 px a cell
      for (const [x0, y0, x1, y1] of [[0, b / 2, f.W, b / 2], [0, f.H - b / 2, f.W, f.H - b / 2], [b / 2, 0, b / 2, f.H], [f.W - b / 2, 0, f.W - b / 2, f.H]] as const) {
        const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 40)
        for (let i = 0; i < n; i++) {
          const x = x0 + ((x1 - x0) * (i + 0.5)) / n
          const y = y0 + ((y1 - y0) * (i + 0.5)) / n
          strokePoly(ctx, khatam(x, y, 12), C.turq, 2.4)
        }
      }
      frameRect(ctx, b + 8, b + 8, f.W - 2 * b - 16, f.H - 2 * b - 16, C.gold, 2)
      for (const [x, y] of [[b, b], [f.W - b, b], [b, f.H - b], [f.W - b, f.H - b]] as const) shamsa12(ctx, x, y, 46)
    },
    emblem(ctx, x, y, s) {
      const k = s / 1000
      const cx = x + s / 2
      const cy = y + s / 2
      fillPoly(ctx, starPts(12, cx, cy, 480 * k, 400 * k), C.lapis)
      circle(ctx, cx, cy, 380 * k, C.turq)
      fillPoly(ctx, starPts(24, cx, cy, 360 * k, 330 * k), C.gold)
      circle(ctx, cx, cy, 318 * k, C.cream)
      // the cream disc inside the gold star (add-on 0072-add170: the name was written 40 px of 1000 over its centre, and
      // Nastaliq's line box put its ink higher still, over the ring)
      return { color: C.lapis, ground: C.cream, width: 520 * k, at: cy, well: { kind: 'circle', cx, cy, r: 318 * k } }
    },
    sep(ctx, cx, _x0, _x1, y) {
      ctx.fillStyle = C.turq
      ctx.fillRect(cx - 100, y - 1, 200, 2)
      fillPoly(ctx, starPts(12, cx, y, 11, 8), C.lapis)
    },
    grounds: { body: [C.cream, '#ebe2cf'], cover: [C.cream, '#ebe2cf'], closing: [C.cream, '#ebe2cf'] },
  },
}
