// «الأندلس» (add-on 0072-add203, approved by Talal on 18 November, after the cards' council): an Andalusian portal in
// carved ivory stucco drawn by the round's generator (andalus_gen.py, run at each card's height): a rectangular alfiz
// of faded Nasrid blue with one ivory rule (no fine ornament: it flickered on a phone), a horseshoe arch of 27
// alternating red and ivory voussoirs as at Córdoba, its intrados of nine lobes, the opening a cream panel; the sebka's
// lobed net on blue in the spandrels, over the springing only; two slender columns with cubic capitals, a ledge under
// the portal. The cover's title in the Maghribi face (Bouazzi), in Amiri bold where a word of it ends in «ف» (the
// face's final fa has no dot); the saying and the short lines in Amiri, long texts in Noto Naskh Arabic, Noto Serif for other scripts; the red of
// the texts #9A4E36 (the board's #A4553B was 4.46:1 on the panel).
import { FACES, type Frame, type Kit, type Layout } from './kit'

const C = { ivory: '#f2eadb', panel: '#faf5ea', red: '#9a4e36', redD: '#7f3f2b', ink: '#22324a', blue: '#2b4e74', rule: '#3a6591' }

const framePic = (f: Frame) => f.pics?.extra?.[f.H >= 1920 ? 'andalusStory' : f.H <= 1080 ? 'andalusSquare' : 'andalusPost']
/** The arch's centre at a size (the generator's CY): the post's 560, the story's 600 (its opening from the top band),
 *  the square's 520; the opening's lobes on a radius of 332, its jambs 303 px either side, down to the ledge. */
const archY = (f: Frame) => (f.H >= 1920 ? 600 : f.H <= 1080 ? 520 : 560)

function sep(ctx: CanvasRenderingContext2D, cx: number, y: number, f?: Frame) {
  ctx.save()
  ctx.globalAlpha = 0.7
  ctx.fillStyle = C.red
  ctx.fillRect(cx - 46 - 120, y - 1, 120, 2)
  ctx.fillRect(cx + 46, y - 1, 120, 2)
  ctx.restore()
  const img = f?.pics?.extra?.andalusSep
  if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, cx - 32, y - 26, 64, 52)
}

export const andalus: Kit = {
  style: 'andalus',
  title: FACES.amiriB,
  // the long texts in the naskh (Amiri's line of 2.05 left half the sets unheld in the opening), the short lines in Amiri
  body: FACES.naskh,
  bold: FACES.naskhB,
  meta: FACES.amiriB,
  latin: FACES.serif,
  latinTitle: FACES.serifB,
  extra: [FACES.bouazzi, FACES.amiri, FACES.amiriB],
  look: {
    pal: { ink: C.ink, big: C.ink, ref: C.blue, label: C.red, num: C.redD, app: C.red, title: C.ink, kicker: C.red, closeInk: C.ink, closeHint: C.blue, qrDark: C.ink, qrLight: C.panel },
    align: 'center',
    head: 'col',
    numFace: FACES.amiri,
    qrRim: C.red,
    // between the intrados' lobes at the heading's height
    headW: () => 520,
    layout: (f): Partial<Layout> => {
      // the text in the arch's opening (its jambs at 237 and 843), the round's 620 of the saying's width
      const x = { x0: 240, x1: 840 }
      const a = archY(f)
      if (f.story) return { ...x, headY: a - 240, top: a - 130 }
      // the post as the round sets it: «٢ من ٣» at y 282, the heading at 338, the saying from 430, «مسلم» at 1180
      if (f.H > 1080) return { ...x, headY: a - 260, top: a - 140, bottom: 1160, footY: 1205 }
      return { ...x, headY: a - 260, top: a - 150, bottom: 884, footY: 944 }
    },
    ground(ctx, f) {
      ctx.fillStyle = C.ivory
      ctx.fillRect(0, 0, f.W, f.H)
      const img = framePic(f)
      if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, f.W, f.H)
    },
    emblem(ctx, x, y, s, f) {
      // no emblem of its own: the opening holds «من أقوال السلف», the three voussoirs under it, the title under them
      const cx = x + s / 2
      const cy = y + s / 2
      sep(ctx, cx, cy - 170, f)
      return { color: C.ink, ground: C.panel, width: 540, at: cy, well: { kind: 'rect', cx, cy, r: 270, w: 560, h: 230 } }
    },
    // add-on 0072-add203 §8-§11: no number, «من أقوال السلف» in Amiri bold, red, 44 at y 420, the separator at 500, the
    // title under it in the Maghribi face to 150 (540 wide), blue-black ink, «مسلم» red at y 1120
    round: {
      size: () => 560,
      cy: (f) => archY(f) + 135,
      reach: () => 210,
      fixed: true,
      kick: { px: 44, gap: 30, face: FACES.amiriB, ink: C.red, y: (f) => archY(f) - 110 },
      title: { from: () => 150, face: FACES.bouazzi, faceOf: (t) => (/ف(?=[\s»«"'.,،؛؟!)]|$)/.test(t) ? FACES.amiriB : undefined), ink: C.ink, one: true },
      signY: (f) => (f.story ? f.H - f.safe.bottom - 40 : f.H <= 1080 ? 940 : 1145),
    },
    sep(ctx, cx, _x0, _x1, y, f) {
      sep(ctx, cx, y, f)
    },
    heroSep: (ctx, cx, y, f) => sep(ctx, cx, y, f),
    grounds: { body: [C.panel], cover: [C.panel], closing: [C.panel] },
  },
}
