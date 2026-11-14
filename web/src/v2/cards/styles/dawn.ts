// «الفجر»: a calm gradient from light blue to light pink, the rings of a rising sun at the foot, the morning star at the
// top. Markazi Text for the title, Noto Naskh Arabic for the text, Lora for other scripts.
import { FACES, type Kit } from './kit'
import { circle, fillPoly, khatam, vgrad } from './paint'

const C = { blue: '#cfdcf0', mauve: '#ece4ef', pink: '#f8dcdc', ring: '#e6a99b', sun: '#f6c3b2', disc: '#fdf3f1' }

export const dawn: Kit = {
  style: 'dawn',
  title: FACES.markaziB,
  body: FACES.naskh,
  bold: FACES.naskhB,
  meta: FACES.markaziB,
  latin: FACES.lora,
  latinTitle: FACES.loraB,
  look: {
    pal: { ink: '#1c2645', big: '#1c2645', ref: '#434a68', label: '#7a3350', num: '#7a3350', app: '#7a3350', title: '#1c2645', kicker: '#7a3350', closeInk: '#1c2645', closeHint: '#434a68', qrDark: '#1c2645', qrLight: '#ffffff' },
    align: 'center',
    head: 'col',
    ground(ctx, f) {
      vgrad(ctx, f.W, f.H, [C.blue, C.mauve, C.pink])
      const cy = f.H + (f.H <= 1080 ? 60 : 40)
      for (let k = 0; k < 5; k++) circle(ctx, f.W / 2, cy, 160 + k * 70, null, C.ring, 2, 0.5 - k * 0.08)
      circle(ctx, f.W / 2, cy, 150, C.sun, undefined, 1, 0.75)
      fillPoly(ctx, khatam(f.W / 2, f.story ? Math.max(58, f.safe.top - 70) : f.H <= 1080 ? 40 : 58, 16), '#ffffff', 0.9)
    },
    emblem(ctx, x, y, s) {
      const k = s / 1000
      const cx = x + s / 2
      const cy = y + s / 2
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12
        ctx.beginPath()
        ctx.moveTo(cx + 330 * k * Math.cos(a), cy + 330 * k * Math.sin(a))
        ctx.lineTo(cx + 470 * k * Math.cos(a), cy + 470 * k * Math.sin(a))
        ctx.strokeStyle = C.ring
        ctx.lineWidth = (i % 2 ? 2 : 5) * k
        ctx.stroke()
      }
      circle(ctx, cx, cy, 310 * k, C.disc, C.ring, 4 * k)
      return { color: '#1c2645', ground: C.disc, width: 520 * k, at: cy, well: { kind: 'circle', cx, cy, r: 310 * k } }
    },
    sep(ctx, cx, _x0, _x1, y) {
      ctx.fillStyle = C.ring
      ctx.fillRect(cx - 70, y - 1, 140, 2)
    },
    // the sun's disc at 75% over the pink, where the foot's line may lie
    grounds: { body: [C.blue, C.mauve, C.pink, '#f7c9bd'], cover: [C.blue, C.mauve, C.pink, '#f7c9bd'], closing: [C.blue, C.mauve, C.pink, '#f7c9bd'] },
  },
}
