// «الليل»: deep navy, gold and light stars kept to the margins, a crescent on the cover, a fine gold frame. Markazi Text
// for the title, Amiri for the text, Cormorant Garamond for other scripts.
import { FACES, type Kit, type Layout } from './kit'
import { circle, fillPoly, frameRect, khatam, rng, starPts, strokePoly, vgrad } from './paint'

const C = { top: '#0b1531', foot: '#16275a', gold: '#c9a24a', light: '#e6c777', disc: '#101d44' }

export const night: Kit = {
  style: 'night',
  title: FACES.markaziB,
  body: FACES.amiri,
  bold: FACES.amiriB,
  meta: FACES.markaziB,
  latin: FACES.corm,
  latinTitle: FACES.cormB,
  look: {
    pal: { ink: '#f3ecd9', big: '#f6e2a6', ref: '#d6c08a', label: C.light, num: C.light, app: C.light, title: '#f6e2a6', kicker: C.light, closeInk: '#f3ecd9', closeHint: '#d6c08a', qrDark: C.top, qrLight: '#f3ecd9' },
    align: 'center',
    head: 'col',
    // the text a little narrower, the stars in the margins beside it
    layout: (f): Partial<Layout> => (f.story ? { x0: 150, x1: f.W - 150 } : { x0: 150, x1: f.W - 150 }),
    ground(ctx, f, box) {
      vgrad(ctx, f.W, f.H, [C.top, C.foot])
      frameRect(ctx, 44, 44, f.W - 88, f.H - 88, C.gold, 1.5, 0.8)
      for (const [x, y] of [[44, 44], [f.W - 44, 44], [44, f.H - 44], [f.W - 44, f.H - 44]] as const) fillPoly(ctx, khatam(x, y, 14), C.gold)
      // light stars in the margins only: never under a line (left and right of the text, over the head, under the foot)
      const r = rng(7 + f.H)
      for (let k = 0; k < 220; k++) {
        const x = r() * f.W
        const y = r() * f.H
        const big = r() < 0.18
        const sz = big ? 8 + r() * 8 : 2 + r() * 3
        const tint = r() < 0.5 ? '#f3e0a3' : '#ffffff'
        const alpha = 0.55 + r() * 0.35
        const clear = x < box.x0 - 24 || x > box.x1 + 24 || y < box.headY - 60 || y > box.footY + 50
        if (!clear || x < 60 || x > f.W - 60 || y < 60 || y > f.H - 60) continue
        if (big) fillPoly(ctx, starPts(4, x, y, sz, sz * 0.28), tint, alpha)
        else circle(ctx, x, y, sz / 2, '#ffffff', undefined, 1, 0.35 + alpha * 0.3)
      }
    },
    emblem(ctx, x, y, s) {
      const k = s / 1000
      const cx = x + s / 2
      const cy = y + 520 * k
      strokePoly(ctx, starPts(16, cx, cy, 440 * k, 380 * k), C.gold, 6 * k)
      circle(ctx, cx, cy, 350 * k, C.disc, C.gold, 3 * k)
      // the crescent in the disc, over the name: a gold disc, the disc's own blue over most of it
      circle(ctx, cx, cy - 245 * k, 62 * k, C.light)
      circle(ctx, cx + 26 * k, cy - 262 * k, 56 * k, C.disc)
      // the disc, the crescent over the name kept clear (its foot 183 of 1000 over the centre)
      return { color: '#f6e2a6', ground: C.disc, width: 560 * k, at: cy, well: { kind: 'circle', cx, cy, r: 350 * k, top: cy - 175 * k } }
    },
    sep(ctx, cx, _x0, _x1, y) {
      ctx.fillStyle = C.gold
      ctx.fillRect(cx - 110, y - 0.75, 90, 1.5)
      ctx.fillRect(cx + 20, y - 0.75, 90, 1.5)
      fillPoly(ctx, khatam(cx, y, 9), C.gold)
    },
    grounds: { body: [C.top, C.foot], cover: [C.top, C.foot], closing: [C.top, C.foot] },
  },
}
