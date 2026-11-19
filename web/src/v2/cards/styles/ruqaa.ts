// «الرقعة»: warm as a letter written by hand: cream paper and brown ink, a ruled double border with diamonds, a seal of
// eight lobes. Aref Ruqaa for the title, Scheherazade New for the text, Lora for other scripts.
import { FACES, type Kit, type Layout } from './kit'
// The rounds (add-on 0072-add192): the numbers in Amiri (Ruqaa's «١» reads as an alif and its «٣» misleads), the rosette
// a separator, the cover's title in the seal's disc.
import { circle, fillPoly, frameRect, grain, khatam, rect, strokePoly } from './paint'

const C = { paper: '#f6eddb', ink: '#3d2716', brown: '#644629', red: '#7a3a1c', rule: '#8a6a48', seal: '#9c3d22' }

/** The rosette between two fine rules (add-on 0072-add192 §3). */
function sealRule(ctx: CanvasRenderingContext2D, cx: number, y: number) {
  rect(ctx, cx - 150, y - 0.75, 112, 1.5, C.rule)
  rect(ctx, cx + 38, y - 0.75, 112, 1.5, C.rule)
  seal(ctx, cx, y, 22)
}

function seal(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    circle(ctx, x + r * 0.62 * Math.cos(a), y + r * 0.62 * Math.sin(a), r * 0.42, C.seal)
  }
  circle(ctx, x, y, r * 0.72, C.seal)
  strokePoly(ctx, khatam(x, y, r * 0.5), C.paper, r * 0.06, 0.75)
}

export const ruqaa: Kit = {
  style: 'ruqaa',
  title: FACES.ruqaaB,
  body: FACES.wide,
  bold: FACES.wideB,
  meta: FACES.ruqaaB,
  latin: FACES.lora,
  latinTitle: FACES.loraB,
  extra: [FACES.amiri, FACES.amiriB],
  look: {
    numFace: FACES.amiriB,
    // «مسلم» in the middle of the foot clear of the frame's middle diamond under it (on the square it lay on it)
    layout: (f): Partial<Layout> => (f.H <= 1080 ? { footY: f.H - 104, bottom: f.H - 164 } : {}),
    heroSep: sealRule,
    // add-on 0072-add192 §1: «من أقوال السلف» over the seal in Ruqaa, the title on two lines in its disc in large Ruqaa,
    // the seal down near the card's middle; no number
    round: { size: (f) => (f.H <= 1080 ? 480 : 560), kick: { px: 44, gap: 34 }, title: { from: (s) => s * 0.17 } },
    pal: { ink: C.ink, big: C.ink, ref: C.brown, label: C.red, num: C.red, app: C.red, title: C.ink, kicker: C.red, closeInk: C.ink, closeHint: C.brown, qrDark: C.ink, qrLight: C.paper },
    align: 'side',
    head: 'row',
    ground(ctx, f) {
      rect(ctx, 0, 0, f.W, f.H, C.paper)
      grain(ctx, f.W, f.H)
      const o1 = 40
      const o2 = 54
      frameRect(ctx, o1, o1, f.W - 2 * o1, f.H - 2 * o1, C.rule, 2.5)
      frameRect(ctx, o2, o2, f.W - 2 * o2, f.H - 2 * o2, C.rule, 1)
      const m = (o1 + o2) / 2
      for (const [x, y] of [[m, m], [f.W - m, m], [m, f.H - m], [f.W - m, f.H - m], [f.W / 2, m], [f.W / 2, f.H - m]] as const)
        fillPoly(ctx, [[x, y - 12], [x + 12, y], [x, y + 12], [x - 12, y]], C.red)
      // the seal is the separator now (add-on 0072-add192 §3), no longer at the foot's corner
    },
    emblem(ctx, x, y, s) {
      const cx = x + s / 2
      const cy = y + s / 2
      const k = s / 1000
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        circle(ctx, cx + 360 * k * Math.cos(a), cy + 360 * k * Math.sin(a), 118 * k, null, C.rule, 5 * k)
      }
      circle(ctx, cx, cy, 330 * k, C.paper, C.red, 8 * k)
      circle(ctx, cx, cy, 300 * k, null, C.rule, 2 * k)
      // inside the inner rule
      return { color: C.red, ground: C.paper, width: 520 * k, at: cy, well: { kind: 'circle', cx, cy, r: 300 * k } }
    },
    sep(ctx, cx, _x0, _x1, y) {
      for (let k = -6; k <= 6; k++) circle(ctx, cx + k * 24, y, 3, C.rule)
    },
    grounds: { body: [C.paper, '#ece3d1'], cover: [C.paper, '#ece3d1'], closing: [C.paper, '#ece3d1'] },
  },
}
