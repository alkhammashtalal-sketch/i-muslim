// «المسجد النبوي» (add-on 0072-add204, after three designers' brainstorm and the cards' council; Talal's decisions of
// 18 November: no Kaaba's covering, inspired by Madinah and the Prophet's Mosque, the umbrellas' idea bettered): «تحت
// الظُّلّة», drawn by the round's generator (final_gen.py, run at each card's height): on the cover, as if looking up
// under the central umbrella, its sand membrane with the light through it, its eight main arms and sixteen passive
// ones, its blue ribbons (an edge band, two rings round the crown, eight almond petals with their buds), its brass
// crown of 32 lobes with a marble disc; the neighbouring umbrellas' edges at two heights round it. On the text cards
// and the closing card the umbrellas a row over an open sky. A frame of Madinah green with brass rules and corner
// studs. Nothing of the Mosque itself (no dome, no chamber, no minaret, no skyline), no letters in any ornament.
// Amiri for the saying, the title and the short lines, Noto Naskh Arabic for long texts, Noto Serif for other scripts.
import { FACES, type Frame, type Kit, type Layout } from './kit'

const C = { sky: '#cce1ec', skyM: '#e2edf0', skyB: '#faf5e9', marble: '#fcfaf4', green: '#1c5641', brass: '#7a5a1f', num: '#6e5220', label: '#6e511c', by: '#2b3a33', src: '#3e4a44', tile: '#f6eedc', brassM: '#b8893a' }

const pic = (f: Frame, kind: 'cover' | 'plain') => f.pics?.extra?.[`madinah${kind === 'cover' ? 'Cover' : 'Plain'}${f.H >= 1920 ? 'Story' : f.H <= 1080 ? 'Square' : 'Post'}`]
/** The central umbrella's centre on the cover (the generator's CY): the post's 702, the story's 760, the square's 470. */
const hub = (f: Frame) => (f.H >= 1920 ? 760 : f.H <= 1080 ? 470 : 702)

function sep(ctx: CanvasRenderingContext2D, cx: number, y: number, f?: Frame) {
  ctx.save()
  for (const s of [-1, 1]) {
    const x0 = cx + s * 52
    const g = ctx.createLinearGradient(x0, 0, x0 + s * 130, 0)
    g.addColorStop(0, C.brassM)
    g.addColorStop(1, 'rgba(184,137,58,0)')
    ctx.fillStyle = g
    ctx.fillRect(Math.min(x0, x0 + s * 130), y - 1, 130, 2)
  }
  ctx.restore()
  const img = f?.pics?.extra?.madinahSep
  if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, cx - 36, y - 36, 72, 72)
}

export const madinah: Kit = {
  style: 'madinah',
  title: FACES.amiriB,
  // the long texts in the naskh (Amiri's line of 2.05 left 45 sets unheld), the short lines in Amiri
  body: FACES.naskh,
  bold: FACES.naskhB,
  meta: FACES.amiriB,
  extra: [FACES.amiri, FACES.amiriB],
  latin: FACES.serif,
  latinTitle: FACES.serifB,
  look: {
    pal: { ink: C.green, big: C.green, ref: C.src, label: C.label, num: C.num, app: C.green, title: C.green, kicker: C.brass, closeInk: C.green, closeHint: C.src, qrDark: C.green, qrLight: C.tile },
    align: 'center',
    head: 'col',
    numFace: FACES.amiri,
    qrRim: C.brassM,
    layout: (f): Partial<Layout> => {
      // under the umbrellas' row, the round's 800 of the saying's width
      const x = { x0: 140, x1: 940 }
      if (f.story) return { ...x, headY: 384, top: 500 }
      // the post as the round sets it: «٢ من ٣» with its ink's top at y 366, the heading at 404, the saying from 486,
      // «مسلم» at 1242
      if (f.H > 1080) return { ...x, headY: 384, top: 500, bottom: 1210, footY: 1272 }
      return { ...x, headY: 282, top: 392, bottom: 950, footY: 1016 }
    },
    ground(ctx, f) {
      ctx.fillStyle = C.skyB
      ctx.fillRect(0, 0, f.W, f.H)
      const img = pic(f, f.kind === 'cover' ? 'cover' : 'plain')
      if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, f.W, f.H)
    },
    emblem(_ctx, x, y, s) {
      // the crown's marble disc is the scene's (radius 204, its brass line at 193): the title under «من أقوال السلف» in
      // it, the block's middle on the hub
      const cx = x + s / 2
      const cy = y + s / 2
      return { color: C.green, ground: C.marble, width: 300, at: cy + 34, well: { kind: 'rect', cx, cy: cy + 34, r: 150, w: 300, h: 214 } }
    },
    // add-on 0072-add204 §9-§11: no number; in the disc one block on the hub, «من أقوال السلف» in Amiri bold 42 #7A5A1F
    // over the title on two lines at 92 in the green #1C5641; «مسلم» at 48 in the middle of the sky's strip
    round: {
      size: () => 408,
      cy: (f) => hub(f),
      reach: () => 236,
      fixed: true,
      kick: { px: 42, gap: 12, face: FACES.amiriB, ink: C.brass, w: () => 320, y: (f) => hub(f) - 104 },
      title: { from: () => 92, ink: C.green, two: true },
      signY: (f) => (f.story ? f.H - f.safe.bottom - 40 : f.H <= 1080 ? 1010 : 1277),
    },
    sep(ctx, cx, _x0, _x1, y, f) {
      sep(ctx, cx, y, f)
    },
    heroSep: (ctx, cx, y, f) => sep(ctx, cx, y, f),
    grounds: { body: [C.sky, C.skyM, C.skyB], cover: [C.marble, C.sky, C.skyB], closing: [C.sky, C.skyM, C.skyB] },
  },
}
