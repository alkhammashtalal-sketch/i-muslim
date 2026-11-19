// «الروشان» (add-on 0072-add202, after the cards' council; in the place of «السدو», removed by Talal's decision of 18
// November): the Hijazi roshan of Historic Jeddah as the card's frame, flat vectors with carved bevels drawn by the
// round's generator (roshan_gen.py, run at each card's height): a crown of 22 pointed carved units each with a small
// pierced arch (no battlements), a cornice of 45 dentils and a frieze of carved lozenges; the outer stiles, the side
// screens of شيش lattice at ±45° with knots on their crossings, the inner stiles, the cream panel of the text; a base of
// raised panels running off the card's foot (no legs, no hanging brackets). Natural teak, unpainted. On the cover a
// shutter with a pointed arch, its lattice band round a cream field with the title in it; the separator a small
// diamond of the lattice between two rules. Amiri for the saying, the title and the short lines, Noto Naskh Arabic for long texts, Noto Serif for other scripts.
import { FACES, type Frame, type Kit, type Layout } from './kit'

const C = { wall: '#ece5d7', panel: '#f5efe4', wood: '#7a5236', dark: '#56371f', ink: '#3e2718' }

/** The frame's picture at the card's height (the post's 1440, a story's 1920, the square's 1080). */
const framePic = (f: Frame) => f.pics?.extra?.[f.H >= 1920 ? 'roshanStory' : f.H <= 1080 ? 'roshanSquare' : 'roshanPost']
/** The cream panel's inner rule, from the generator: x 202-878, y 222 to the base's line less 34 (the base 178 px
 *  tall, one row of its panels on the square: 110). */
const PANEL = { x0: 202, x1: 878, top: 222, bottom: (f: Frame) => f.H - (f.H <= 1080 ? 110 : 178) - 34 }

/** The cover's shutter: 460 × 580 at the post's (310, 330); its cream field's middle 56 px under its own. */
const SHUTTER = { w: 460, h: 580, cy: (f: Frame) => (f.story ? f.safe.top + 120 + 290 : f.H <= 1080 ? 560 : 620) }

function sep(ctx: CanvasRenderingContext2D, cx: number, y: number, f?: Frame) {
  ctx.save()
  ctx.globalAlpha = 0.7
  ctx.fillStyle = C.wood
  ctx.fillRect(cx - 44 - 110, y - 1.5, 110, 3)
  ctx.fillRect(cx + 44, y - 1.5, 110, 3)
  ctx.restore()
  const img = f?.pics?.extra?.roshanSep
  if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, cx - 30, y - 30, 60, 60)
}

export const roshan: Kit = {
  style: 'roshan',
  title: FACES.amiriB,
  // the long texts in the naskh (Amiri's line of 2.05 held half the sets in the panel), the short lines in Amiri
  body: FACES.naskh,
  bold: FACES.naskhB,
  meta: FACES.amiriB,
  extra: [FACES.amiri, FACES.amiriB],
  latin: FACES.serif,
  latinTitle: FACES.serifB,
  look: {
    pal: { ink: C.ink, big: C.ink, ref: C.dark, label: C.wood, num: C.wood, app: C.dark, title: C.ink, kicker: C.wood, closeInk: C.ink, closeHint: C.dark, qrDark: C.ink, qrLight: C.panel },
    align: 'center',
    head: 'col',
    numFace: FACES.amiri,
    qrRim: C.wood,
    layout: (f): Partial<Layout> => {
      // the text inside the panel's rule, 12 px from it (the round's saying 640 wide)
      const x = { x0: PANEL.x0 + 12, x1: PANEL.x1 - 12 }
      if (f.story) return x
      if (f.H <= 1080) return { ...x, headY: 250, top: 320, bottom: PANEL.bottom(f) - 70, footY: PANEL.bottom(f) - 22 }
      // the post as the round sets it: «٢ من ٣» at y 236, the heading at 302, the saying from 386, «مسلم» at 1110
      return { ...x, headY: 262, top: 362, bottom: PANEL.bottom(f) - 92, footY: 1150 }
    },
    ground(ctx, f) {
      ctx.fillStyle = C.wall
      ctx.fillRect(0, 0, f.W, f.H)
      const img = framePic(f)
      if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, f.W, f.H)
    },
    emblem(ctx, x, y, s, f) {
      // `s` the shutter's width (460 on the post)
      const k = s / SHUTTER.w
      const cx = x + s / 2
      const cy = y + s / 2
      const img = f.pics?.extra?.roshanShutter
      if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, cx - (SHUTTER.w / 2) * k, cy - (SHUTTER.h / 2) * k, SHUTTER.w * k, SHUTTER.h * k)
      // the cream field under its arch: 340 wide from the arch's spring (y 203 of 580) to 520
      const w = 300 * k
      return { color: C.ink, ground: C.panel, width: w, at: cy + 56 * k, well: { kind: 'rect', cx, cy: cy + 56 * k, r: w / 2, w, h: 290 * k } }
    },
    // add-on 0072-add202 §9-§12: no number, «من أقوال السلف» in Amiri bold 44 at y 262, the shutter 460 × 580 at
    // (310, 330), the title in its field on two lines in Amiri bold to 88, «مسلم» at y 1080
    round: {
      size: (f) => (f.H <= 1080 ? 400 : SHUTTER.w),
      cy: (f) => SHUTTER.cy(f),
      reach: (s) => (s * SHUTTER.h) / SHUTTER.w / 2,
      fixed: true,
      kick: { px: 44, gap: 36, face: FACES.amiriB, ink: C.wood, y: (f) => SHUTTER.cy(f) - ((f.H <= 1080 ? 400 : SHUTTER.w) * SHUTTER.h) / SHUTTER.w / 2 - 44 },
      title: { from: () => 88, ink: C.ink, two: true },
      signY: (f) => (f.story ? f.H - f.safe.bottom - 40 : f.H <= 1080 ? PANEL.bottom(f) - 30 : 1110),
    },
    sep(ctx, cx, _x0, _x1, y, f) {
      sep(ctx, cx, y, f)
    },
    heroSep: (ctx, cx, y, f) => sep(ctx, cx, y, f),
    grounds: { body: [C.panel], cover: [C.panel, C.wall], closing: [C.panel] },
  },
}
