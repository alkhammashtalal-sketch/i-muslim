// «النستعليق»: for the readers of Urdu and Persian: a lapis border with a turquoise girih line, shamsas in the corners,
// the heading in Nastaliq in a lapis cartouche. Noto Nastaliq Urdu for the titles and the short lines, Noto Naskh
// Arabic for the Arabic texts (Nastaliq for a long Arabic text needs a line of 3.35), Noto Serif for other scripts;
// Urdu in Nastaliq, as in every design (add-on 0072-add163 §٤ الخطوط 6).
import { FACES, type Kit } from './kit'
// Add-on 0072-add201: the frame as it is (the lapis border and its stars, the corner roses, the inner gold rule, the
// paper's grain); the star of twelve points drawn by the round's table at its scale; the cover's title on two lines in
// it; the saying in Nastaliq with its words set apart; «مسلم», the numbers, the source and the closing card's lines in
// Amiri (Nastaliq's quotation marks part from its falling words).
import { circle, fillPoly, frameRect, grain, khatam, rect, starPts, strokePoly } from './paint'

const C = { cream: '#f4ebd8', lapis: '#1f3a68', turq: '#3a8f8b', gold: '#c9a24a', brown: '#584830' }

/** The round's star at scale s (add-on 0072-add201 §2): its tips and notches 245 / 205 lapis, the turquoise ring 194,
 *  the gold saw of 24 teeth 183 / 168, the inner disc 162 (or gold, for the separator's). */
function star12(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, disc = C.cream) {
  fillPoly(ctx, starPts(12, cx, cy, 245 * s, 205 * s), C.lapis)
  circle(ctx, cx, cy, 194 * s, C.turq)
  fillPoly(ctx, starPts(24, cx, cy, 183 * s, 168 * s), C.gold)
  circle(ctx, cx, cy, 162 * s, disc)
}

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
  extra: [FACES.amiri, FACES.amiriB],
  look: {
    pal: { ink: '#23201a', big: C.lapis, ref: C.brown, label: C.lapis, num: C.brown, app: C.lapis, title: C.lapis, kicker: C.brown, closeInk: C.lapis, closeHint: C.brown, qrDark: C.lapis, qrLight: C.cream },
    align: 'center',
    head: 'col',
    chip: { fill: C.lapis, ink: C.cream },
    numFace: FACES.amiri,
    signFace: FACES.amiriB,
    closeFace: FACES.amiri,
    qrRim: C.gold,
    heroSep: (ctx, cx, y) => {
      for (const s of [-1, 1]) {
        const x0 = cx + s * 44
        const g = ctx.createLinearGradient(x0, 0, x0 + s * 150, 0)
        g.addColorStop(0, C.gold)
        g.addColorStop(1, 'rgba(201,162,74,0)')
        ctx.fillStyle = g
        ctx.fillRect(Math.min(x0, x0 + s * 150), y - 1, 150, 2)
      }
      star12(ctx, cx, y, 0.16, C.gold)
    },
    // add-on 0072-add201 §4-§7: «من أقوال السلف» over the star in Nastaliq 400 at 56, the star 710 across at (185, 345),
    // the title in it on two lines «العمل» / «بالعلم» in Nastaliq 700 at 88, 16 px to the right; no number
    round: {
      size: (f) => (f.H <= 1080 ? 560 : 710),
      cy: (f) => (f.H <= 1080 ? 470 : f.story ? f.safe.top + 120 + 355 : 700),
      kick: { px: 56, face: FACES.nastaliq, gap: 40 },
      title: { from: () => 88, two: true },
      signY: (f) => (f.story ? f.H - f.safe.bottom - 40 : f.H <= 1080 ? f.H - 100 : 1278),
    },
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
      // `s` the star's width: 2 × 245 at scale 1 (1.42 on the post's cover: 710)
      const k = s / 490
      const cx = x + s / 2
      const cy = y + s / 2
      star12(ctx, cx, cy, k)
      // the cream disc, the title's ink 53 px from its edge, 16 px to the right (add-on 0072-add201 §7)
      const r = 162 * k
      return { color: C.lapis, ground: C.cream, width: 1.6 * r, at: cy, well: { kind: 'circle', cx: cx + 16 * (k / 1.42), cy, r, margin: 53 / (2 * r) } }
    },
    sep(ctx, cx, _x0, _x1, y) {
      ctx.fillStyle = C.turq
      ctx.fillRect(cx - 100, y - 1, 200, 2)
      fillPoly(ctx, starPts(12, cx, y, 11, 8), C.lapis)
    },
    grounds: { body: [C.cream, '#ebe2cf'], cover: [C.cream, '#ebe2cf'], closing: [C.cream, '#ebe2cf'] },
  },
}
