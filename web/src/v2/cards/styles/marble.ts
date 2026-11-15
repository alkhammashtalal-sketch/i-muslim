// «الرخام»: white marble with calm grey veins drawn by code, a quiet gold in a fine double frame, no more ornament.
// Amiri for the title, Noto Naskh Arabic for the text, Cormorant Garamond for other scripts.
import { FACES, type Kit } from './kit'
import { circle, fillPoly, frameRect, khatam, rect, rng, starPts, strokePoly } from './paint'

const C = { marble: '#f5f3ef', shade: '#e9e5de', vein: '#8f8a80', gold: '#b8954a', disc: '#fbfaf7' }
/** The veins' strongest: 20% of their grey over the marble (the darkest ground a line may lie on). */
export const VEIN_ALPHA = 0.2

function veins(ctx: CanvasRenderingContext2D, W: number, H: number, seed: number) {
  const r = rng(seed)
  for (let k = 0; k < 9; k++) {
    let x = r() * W
    let y = -40
    ctx.beginPath()
    ctx.moveTo(x, y)
    while (y < H + 40) {
      const nx = x + (r() - 0.5) * 360
      const ny = y + 160 + r() * 260
      ctx.quadraticCurveTo(x + (r() - 0.5) * 300, (y + ny) / 2, nx, ny)
      x = nx
      y = ny
    }
    ctx.save()
    ctx.globalAlpha = 0.08 + r() * (VEIN_ALPHA - 0.08)
    ctx.strokeStyle = C.vein
    ctx.lineWidth = 1 + r() * 4
    ctx.stroke()
    ctx.restore()
  }
}

export const marble: Kit = {
  style: 'marble',
  title: FACES.amiriB,
  body: FACES.naskh,
  bold: FACES.naskhB,
  meta: FACES.amiriB,
  latin: FACES.corm,
  latinTitle: FACES.cormB,
  look: {
    pal: { ink: '#2a2824', big: '#2a2824', ref: '#565045', label: '#6f531c', num: '#6f531c', app: '#6f531c', title: '#2a2824', kicker: '#6f531c', closeInk: '#2a2824', closeHint: '#565045', qrDark: '#2a2824', qrLight: '#ffffff' },
    align: 'center',
    head: 'col',
    ground(ctx, f) {
      rect(ctx, 0, 0, f.W, f.H, C.marble)
      const g = ctx.createRadialGradient(f.W * 0.3, f.H * 0.2, 0, f.W * 0.3, f.H * 0.2, Math.max(f.W, f.H))
      g.addColorStop(0, 'rgba(255,255,255,0.6)')
      g.addColorStop(1, 'rgba(233,229,222,0.5)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, f.W, f.H)
      veins(ctx, f.W, f.H, 11 + f.H)
      frameRect(ctx, 48, 48, f.W - 96, f.H - 96, C.gold, 2)
      frameRect(ctx, 60, 60, f.W - 120, f.H - 120, C.gold, 1)
      for (const [x, y] of [[54, 54], [f.W - 54, 54], [54, f.H - 54], [f.W - 54, f.H - 54]] as const) {
        fillPoly(ctx, [[x, y - 16], [x + 16, y], [x, y + 16], [x - 16, y]], C.marble)
        strokePoly(ctx, [[x, y - 16], [x + 16, y], [x, y + 16], [x - 16, y]], C.gold, 2)
      }
    },
    emblem(ctx, x, y, s) {
      const k = s / 1000
      const cx = x + s / 2
      const cy = y + s / 2
      circle(ctx, cx, cy, 470 * k, null, C.gold, 3 * k)
      circle(ctx, cx, cy, 445 * k, null, C.gold, 1.5 * k)
      strokePoly(ctx, starPts(12, cx, cy, 420 * k, 330 * k), C.gold, 4 * k)
      circle(ctx, cx, cy, 300 * k, C.disc, C.gold, 2 * k)
      return { color: '#2a2824', ground: C.disc, width: 500 * k, at: cy, well: { kind: 'circle', cx, cy, r: 300 * k } }
    },
    sep(ctx, cx, _x0, _x1, y) {
      ctx.fillStyle = C.gold
      ctx.fillRect(cx - 80, y - 0.75, 160, 1.5)
      fillPoly(ctx, khatam(cx, y, 6), C.gold)
    },
    grounds: { body: [C.marble, C.shade, '#d9d6cf'], cover: [C.marble, C.shade, '#d9d6cf'], closing: [C.marble, C.shade, '#d9d6cf'] },
  },
}
