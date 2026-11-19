// «الرخام» (add-on 0072-add195, after the cards' council): white marble with directional veins after Perlin's marble,
// generated once (art/cards/marble.webp, 1080 × 1920, by the round's own method) and drawn at its own scale, never at the
// card's time; a sharp double gold frame with diamonds at its corners; on the cover a fine gold star of twelve points
// round a light disc. Amiri for the saying, the title and the short lines, Noto Naskh for long texts, Cormorant
// Garamond for other scripts.
import { FACES, type Kit } from './kit'
import { circle, fillPoly, frameRect, starPts, strokePoly } from './paint'

const C = { marble: '#edece8', gold: '#b08a3e', ring: '#d6c49c', disc: 'rgba(251, 250, 248, 0.45)', ink: '#2a2824', grey: '#565045', label: '#6f531c' }

/** The fine gold star of twelve points (its notches at 0.80 of its tips), its fill at 0.28 (add-on 0072-add195 §3). */
function star12(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, line: number) {
  const pts = starPts(12, cx, cy, R, R * 0.8)
  fillPoly(ctx, pts, C.gold, 0.28)
  strokePoly(ctx, pts, C.gold, line)
}

export const marble: Kit = {
  style: 'marble',
  title: FACES.amiriB,
  // the long texts in the naskh as before (Amiri's taller line left three more sets to «المخطوطة»), the saying, the
  // title and the short lines in Amiri (add-on 0072-add195 §4)
  body: FACES.naskh,
  bold: FACES.amiriB,
  meta: FACES.amiriB,
  latin: FACES.corm,
  latinTitle: FACES.cormB,
  look: {
    pal: { ink: C.ink, big: C.ink, ref: C.grey, label: C.label, num: C.label, app: C.label, title: C.ink, kicker: C.label, closeInk: C.ink, closeHint: C.grey, qrDark: C.ink, qrLight: '#ffffff' },
    align: 'center',
    head: 'col',
    numSlash: true,
    qrRim: C.gold,
    ground(ctx, f) {
      ctx.fillStyle = C.marble
      ctx.fillRect(0, 0, f.W, f.H)
      const img = f.pics?.marble
      // the marble at its own scale, its top left at the card's (never stretched)
      if (img && img.width) ctx.drawImage(img, 0, 0, Math.min(f.W, img.width), Math.min(f.H, img.height), 0, 0, Math.min(f.W, img.width), Math.min(f.H, img.height))
      frameRect(ctx, 46, 46, f.W - 92, f.H - 92, C.gold, 2.5)
      frameRect(ctx, 58, 58, f.W - 116, f.H - 116, C.gold, 1.5)
      for (const [x, y] of [[52, 52], [f.W - 52, 52], [52, f.H - 52], [f.W - 52, f.H - 52]] as const) fillPoly(ctx, [[x, y - 13], [x + 13, y], [x, y + 13], [x - 13, y]], C.gold)
    },
    emblem(ctx, x, y, s) {
      const k = s / 560
      const cx = x + s / 2
      const cy = y + s / 2
      star12(ctx, cx, cy, 250 * k, 2 * k)
      circle(ctx, cx, cy, 236 * k, null, C.ring, 1.5 * k)
      circle(ctx, cx, cy, 186 * k, C.disc)
      // the title in the disc, its middle 18 px over the disc's (add-on 0072-add195 §3)
      return { color: C.ink, ground: '#f4f3f0', width: 300 * k, at: cy - 18 * k, well: { kind: 'circle', cx, cy: cy - 18 * k, r: 186 * k - 18 * k } }
    },
    // add-on 0072-add195 §3: «من أقوال السلف» over the star, the title on two lines in its disc; no number
    round: {
      size: (f) => (f.H <= 1080 ? 500 : 560),
      kick: { px: 44, gap: 40, ink: C.label },
      title: { from: (s) => s * 0.15, ink: C.ink },
    },
    sep(ctx, cx, _x0, _x1, y) {
      marbleSep(ctx, cx, y)
    },
    heroSep: (ctx, cx, y) => marbleSep(ctx, cx, y),
    grounds: { body: [C.marble, '#e2e0da', '#d7d4cd'], cover: [C.marble, '#e2e0da', '#d7d4cd'], closing: [C.marble, '#e2e0da', '#d7d4cd'] },
  },
}

/** A small star of twelve points in a ring between two gold rules (add-on 0072-add195 §4). */
function marbleSep(ctx: CanvasRenderingContext2D, cx: number, y: number) {
  ctx.save()
  ctx.fillStyle = C.gold
  ctx.fillRect(cx - 160, y - 0.75, 128, 1.5)
  ctx.fillRect(cx + 32, y - 0.75, 128, 1.5)
  ctx.restore()
  circle(ctx, cx, y, 15, null, C.gold, 1.2)
  star12(ctx, cx, y, 11, 1.2)
}
