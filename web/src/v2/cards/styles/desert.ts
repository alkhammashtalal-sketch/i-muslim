// «الصحراء» (rebuilt, add-on 0072-add196, after the cards' council): a warm sky (#FAF1DF to #ECD1A2) over three layers of
// dunes, each in its own gradient with fine lines cut along its crest and a light line on its crest (#F7E3BB), the app's
// paper (art/paper3x.webp) laid over the whole card in overlay with no seam; on the cover a sun of tapering rays, a dot after
// each long one, a dotted ring and an ivory disc, the title in it. The scenes are the round's own vectors (art/cards/
// desert-cover.svg, desert-plain.svg and the small sun desert-sun.svg, made by its generator), drawn at the card's width,
// never stretched; a story keeps the post's scene from its top, its sand going on under it; a square from its foot.
// Amiri for the saying, the title and the short lines, Noto Naskh for long texts, Noto Serif for other scripts.
import { FACES, type Frame, type Kit, type Layout } from './kit'

const C = { sky: '#faf1df', sand: '#8e4c25', ink: '#4a2412', label: '#7f4a22', by: '#8a4a22', src: '#6b4a33', ivory: '#fbf4e4', gold: '#c8913e', light: '#f7e3bb' }

/** Where the post's 1440 px scene lies on a card: on a story its place for «مسلم» (y 1332 of the post's) on the story's
 *  own foot line, its sand under it in the apps' band; on the square 200 px up, the sun and its kicker whole. */
const sceneY = (f: Frame) => (f.story ? f.H - f.safe.bottom - 30 - 1332 : f.H <= 1080 ? -200 : 0)
/** The sun's middle on the cover (y 680 of the post's scene). */
export const SUN = { y: 680, disc: 205 }

function scene(ctx: CanvasRenderingContext2D, f: Frame, img: HTMLImageElement | null | undefined) {
  ctx.fillStyle = C.sky
  ctx.fillRect(0, 0, f.W, f.H)
  const y = sceneY(f)
  if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, 0, y, 1080, 1440)
  // a story's sand under the post's scene
  if (y + 1440 < f.H) {
    ctx.fillStyle = C.sand
    ctx.fillRect(0, y + 1440, f.W, f.H - y - 1440)
  }
  // the paper over all of it, every other tile mirrored so no seam shows
  const paper = f.pics?.extra?.paper
  if (paper && paper.width) {
    ctx.save()
    ctx.globalCompositeOperation = 'overlay'
    ctx.globalAlpha = 0.55
    for (let ty = 0, j = 0; ty < f.H; ty += paper.height, j++)
      for (let tx = 0, i = 0; tx < f.W; tx += paper.width, i++) {
        ctx.save()
        ctx.translate(tx + (i % 2 ? paper.width : 0), ty + (j % 2 ? paper.height : 0))
        ctx.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1)
        ctx.drawImage(paper, 0, 0, paper.width, paper.height, 0, 0, paper.width, paper.height)
        ctx.restore()
      }
    ctx.restore()
  }
}

export const desert: Kit = {
  style: 'desert',
  title: FACES.amiriB,
  // the long texts in the naskh as before (Amiri's taller line left the sets to «المخطوطة»), the saying in Amiri
  body: FACES.naskh,
  bold: FACES.naskhB,
  // the head's heading and «مسلم» in Markazi (its lower line keeps the text's room), the number in Amiri
  meta: FACES.markaziB,
  latin: FACES.serif,
  latinTitle: FACES.serifB,
  look: {
    pal: { ink: C.ink, big: C.ink, ref: C.src, label: C.label, num: C.label, app: C.ink, title: C.ink, kicker: C.label, closeInk: C.ink, closeHint: C.src, qrDark: '#5a2d17', qrLight: C.ivory },
    align: 'center',
    head: 'col',
    numSlash: true,
    numFace: FACES.amiriB,
    // the lower diamonds light, seen on the dark dunes (add-on 0072-add196 §3)
    diamondFoot: 'rgba(247, 227, 187, 0.8)',
    qrRim: C.gold,
    // «مسلم» on the dunes as the board has it; a long text's last lines may reach the back dunes' light crests
    layout: (f): Partial<Layout> => (f.story ? {} : f.H <= 1080 ? { headY: 92, footY: f.H - 92 } : { headY: 118, footY: f.H - 108 }),
    ground(ctx, f) {
      scene(ctx, f, f.kind === 'cover' ? f.pics?.extra?.cover : f.pics?.extra?.plain)
    },
    emblem(_ctx, x, y, s) {
      // the sun is the cover's scene (its ground): its ivory disc holds the title
      const cx = x + s / 2
      const cy = y + s / 2
      const r = SUN.disc * (s / 560)
      return { color: C.ink, ground: C.ivory, width: r * 1.6, at: cy, well: { kind: 'circle', cx, cy, r } }
    },
    // add-on 0072-add196 §4: the title on two lines in the sun's disc, its middle at y 680; «من أقوال السلف» over the
    // rays; no number
    round: {
      size: () => 560,
      cy: (f) => SUN.y + sceneY(f),
      reach: () => 300,
      fixed: true,
      kick: { px: 52, gap: 40, face: FACES.amiriB, ink: C.label, y: (f) => Math.max(f.story ? f.safe.top + 50 : 70, SUN.y + sceneY(f) - 330) },
      title: { from: () => 100, ink: C.ink },
    },
    sep(ctx, cx, _x0, _x1, y, f) {
      desertSep(ctx, cx, y, f)
    },
    heroSep: (ctx, cx, y, f) => desertSep(ctx, cx, y, f!),
    grounds: { body: [C.sky, '#f2ddb6', '#ecd1a2'], cover: [C.sky, '#f2ddb6', '#ecd1a2'], closing: [C.sky, '#f2ddb6', '#ecd1a2'] },
  },
}

/** The small sun (its whole viewBox, its rays never cut) between two rules fading outward (add-on 0072-add196 §5). */
function desertSep(ctx: CanvasRenderingContext2D, cx: number, y: number, f: Frame) {
  ctx.save()
  for (const s of [-1, 1]) {
    const x0 = cx + s * 54
    const x1 = cx + s * 174
    const g = ctx.createLinearGradient(x0, 0, x1, 0)
    g.addColorStop(0, C.gold)
    g.addColorStop(1, 'rgba(200,145,62,0)')
    ctx.fillStyle = g
    ctx.fillRect(Math.min(x0, x1), y - 1, 120, 2)
  }
  ctx.restore()
  const img = f.pics?.extra?.sun
  if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, cx - 42, y - 42, 84, 84)
}
