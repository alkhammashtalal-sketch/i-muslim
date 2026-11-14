// «الصحراء»: dunes in layers of brick and sand under a light sand sky, a pale sun; the text always over the dunes'
// line. Kufam for the title, Amiri for the text, Noto Serif for other scripts.
import { FACES, type Frame, type Kit, type Layout } from './kit'
import { circle } from './paint'

const C = { sky: '#f7ebd2', skyLow: '#eed3a5', sun: '#fbefd6', d1: '#e2b47a', d2: '#c98552', d3: '#a5562f', disc: '#fbf2e0' }

/** Where the dunes rise: the foot of the card, below the text (on a story, under the apps' bottom band's line). */
const dunesTop = (f: Frame) => (f.H <= 1080 ? f.H - 150 : f.story ? Math.max(f.H - 380, f.H - f.safe.bottom + 20) : f.H - 280)

function dunes(ctx: CanvasRenderingContext2D, W: number, H: number, top: number) {
  const h = H - top
  const layer = (y0: number, amp: number, ph: number, fill: string) => {
    ctx.beginPath()
    ctx.moveTo(0, H)
    ctx.lineTo(0, top + h * y0)
    const seg = 4
    for (let i = 0; i < seg; i++) {
      const x0 = (i * W) / seg
      const x1 = ((i + 1) * W) / seg
      const yA = top + h * y0 + Math.sin(i * 1.7 + ph) * amp
      const yB = top + h * y0 + Math.sin((i + 1) * 1.7 + ph) * amp
      ctx.bezierCurveTo(x0 + (x1 - x0) * 0.45, yA - amp * 0.9, x0 + (x1 - x0) * 0.6, yB - amp * 0.6, x1, yB)
    }
    ctx.lineTo(W, H)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  }
  layer(0.05, h * 0.12, 0.3, C.d1)
  layer(0.35, h * 0.12, 2.1, C.d2)
  layer(0.62, h * 0.1, 4.0, C.d3)
}

export const desert: Kit = {
  style: 'desert',
  title: FACES.kufamB,
  body: FACES.amiri,
  bold: FACES.amiriB,
  meta: FACES.kufamB,
  latin: FACES.serif,
  latinTitle: FACES.serifB,
  look: {
    pal: { ink: '#3a2213', big: '#4a2412', ref: '#5f3d20', label: '#8a3d1c', num: '#8a3d1c', app: '#8a3d1c', title: '#4a2412', kicker: '#8a3d1c', closeInk: '#4a2412', closeHint: '#5f3d20', qrDark: '#4a2412', qrLight: C.disc },
    align: 'center',
    head: 'col',
    layout: (f): Partial<Layout> => {
      // the dunes' highest crest is 22% of their band over their line: the foot's line over it
      const t = dunesTop(f) - (f.H - dunesTop(f)) * 0.17
      return { bottom: t - 100, footY: t - 45 }
    },
    ground(ctx, f) {
      const top = dunesTop(f)
      const g = ctx.createLinearGradient(0, 0, 0, f.H)
      g.addColorStop(0, C.sky)
      g.addColorStop(0.75, C.skyLow)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, f.W, f.H)
      circle(ctx, f.W * 0.68, top + 20, f.H <= 1080 ? 80 : 110, C.sun, undefined, 1, 0.95)
      dunes(ctx, f.W, f.H, top)
    },
    emblem(ctx, x, y, s) {
      const k = s / 1000
      const cx = x + s / 2
      circle(ctx, cx, y + 470 * k, 330 * k, C.disc, C.d2, 6 * k)
      ctx.save()
      ctx.setLineDash([4 * k, 18 * k])
      circle(ctx, cx, y + 470 * k, 380 * k, null, C.d2, 2 * k)
      ctx.restore()
      ctx.beginPath()
      ctx.moveTo(x + 60 * k, y + 900 * k)
      ctx.bezierCurveTo(x + 260 * k, y + 760 * k, x + 380 * k, y + 820 * k, x + 520 * k, y + 860 * k)
      ctx.bezierCurveTo(x + 660 * k, y + 900 * k, x + 760 * k, y + 780 * k, x + 940 * k, y + 840 * k)
      ctx.lineTo(x + 940 * k, y + 960 * k)
      ctx.lineTo(x + 60 * k, y + 960 * k)
      ctx.closePath()
      ctx.fillStyle = C.d2
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(x + 60 * k, y + 960 * k)
      ctx.bezierCurveTo(x + 240 * k, y + 880 * k, x + 420 * k, y + 930 * k, x + 560 * k, y + 950 * k)
      ctx.bezierCurveTo(x + 700 * k, y + 970 * k, x + 820 * k, y + 900 * k, x + 940 * k, y + 930 * k)
      ctx.lineTo(x + 940 * k, y + 980 * k)
      ctx.lineTo(x + 60 * k, y + 980 * k)
      ctx.closePath()
      ctx.fillStyle = C.d3
      ctx.fill()
      return { color: '#4a2412', ground: C.disc, width: 520 * k, at: y + 470 * k, well: { kind: 'circle', cx, cy: y + 470 * k, r: 330 * k } }
    },
    sep(ctx, cx, _x0, _x1, y) {
      for (let k = -3; k <= 3; k++) circle(ctx, cx + k * 28, y, 3, C.d3)
    },
    grounds: { body: [C.sky, C.skyLow, C.sun], cover: [C.sky, C.skyLow, C.sun], closing: [C.sky, C.skyLow, C.sun] },
  },
}
