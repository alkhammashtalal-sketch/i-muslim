// «السدو» (add-on 0072-add163 §٤ تفادي التكرار: the new «الكوفي» renamed): the Sadu weave of Arabia, its bands of
// triangles, diamonds and stepped lines drawn by code; red, black, white and beige. Reem Kufi for the title, Kufam for
// the text, Montserrat for other scripts.
import { FACES, type Frame, type Kit, type Layout } from './kit'
import { fillPoly, rect, type P } from './paint'

const C = { red: '#8e2a20', black: '#1a1311', white: '#f7f1e6', beige: '#efe3cc', sand: '#d9c7a4' }

/** A woven band from y0 to y1: a black field, a row of red and white triangles each side, a chain of diamonds between. */
function band(ctx: CanvasRenderingContext2D, W: number, y0: number, y1: number) {
  const h = y1 - y0
  rect(ctx, 0, y0, W, h, C.black)
  const u = Math.max(18, Math.min(30, h / 4))
  // the rows of triangles along each edge («المثلث»)
  for (let x = 0, k = 0; x < W + u; x += u, k++) {
    fillPoly(ctx, [[x, y0], [x + u, y0], [x + u / 2, y0 + u * 0.8]], k % 2 ? C.red : C.white)
    fillPoly(ctx, [[x, y1], [x + u, y1], [x + u / 2, y1 - u * 0.8]], k % 2 ? C.white : C.red)
  }
  // the chain of diamonds in the middle («العين»), red with a white heart, stepped white lines between
  const cy = (y0 + y1) / 2
  const d = Math.max(10, h / 2 - u * 0.9 - 4)
  for (let x = d, k = 0; x < W + d; x += d * 2.4, k++) {
    const dia = (r: number): P[] => [[x, cy - r], [x + r, cy], [x, cy + r], [x - r, cy]]
    fillPoly(ctx, dia(d), C.red)
    fillPoly(ctx, dia(d * 0.55), C.white)
    fillPoly(ctx, dia(d * 0.22), C.black)
    rect(ctx, x + d + 4, cy - 2, d * 0.4 - 8, 4, C.sand)
  }
}

/** The bands at the top and the foot of the card, outside the text (on a story, in the apps' bands). */
const bands = (f: Frame) => {
  const h = f.H <= 1080 ? 84 : f.story ? Math.min(200, f.safe.top - 40) : 104
  return { top: [0, h] as const, bottom: [f.H - (f.story ? Math.min(200, f.safe.bottom - 40) : h), f.H] as const }
}

export const sadu: Kit = {
  style: 'sadu',
  title: FACES.reemB,
  body: FACES.kufam,
  bold: FACES.kufamB,
  meta: FACES.reemB,
  latin: FACES.mont,
  latinTitle: FACES.montB,
  look: {
    pal: { ink: C.black, big: C.black, ref: '#4a3b2c', label: C.red, num: C.black, app: C.red, title: C.black, kicker: C.red, closeInk: C.black, closeHint: '#4a3b2c', qrDark: C.black, qrLight: C.white },
    align: 'side',
    head: 'row',
    layout: (f): Partial<Layout> => {
      const b = bands(f)
      if (f.story) return {}
      return { headY: b.top[1] + 52, top: b.top[1] + 150, bottom: b.bottom[0] - 110, footY: b.bottom[0] - 50 }
    },
    ground(ctx, f) {
      rect(ctx, 0, 0, f.W, f.H, C.beige)
      const b = bands(f)
      band(ctx, f.W, b.top[0], b.top[1])
      band(ctx, f.W, b.bottom[0], b.bottom[1])
      // a thin red and black rule under and over the bands
      rect(ctx, 0, b.top[1] + 8, f.W, 4, C.red)
      rect(ctx, 0, b.bottom[0] - 12, f.W, 4, C.red)
    },
    emblem(ctx, x, y, s) {
      const cx = x + s / 2
      const cy = y + s / 2
      const dia = (r: number): P[] => [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]]
      fillPoly(ctx, dia(s * 0.5), C.black)
      fillPoly(ctx, dia(s * 0.46), C.red)
      // the stepped edge of the weave inside the diamond
      for (let k = 0; k < 4; k++) {
        const r = s * (0.42 - k * 0.012)
        fillPoly(ctx, dia(r), k % 2 ? C.red : C.white)
      }
      fillPoly(ctx, dia(s * 0.36), C.black)
      fillPoly(ctx, dia(s * 0.33), C.beige)
      return { color: C.black, ground: C.beige, width: s * 0.42, at: cy, well: { kind: 'diamond', cx, cy, r: s * 0.33 } }
    },
    sep(ctx, cx, _x0, _x1, y) {
      for (let k = -2; k <= 2; k++) fillPoly(ctx, [[cx + k * 34, y - 9], [cx + k * 34 + 9, y], [cx + k * 34, y + 9], [cx + k * 34 - 9, y]], k % 2 ? C.black : C.red)
    },
    grounds: { body: [C.beige], cover: [C.beige], closing: [C.beige] },
  },
}
