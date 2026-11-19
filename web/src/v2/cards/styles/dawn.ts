// «الفجر» (add-on 0072-add198 §1, after the cards' council): the calm of the first design kept, a light blue sky deepening
// a little at its top (#C5D3EB to 0.18) to pink at the foot, the last stars of dawn (seven, soft), the rings round the
// rising sun at the foot (.55/.46/.38/.30, 1.6 px, one close to the disc at r 206), fading under y 950, a soft peach glow
// round the sun and a blurred clearing behind «مسلم»; the rose of the texts #86405A (the board's #94455D was 4.25:1 on
// the sky's top); on the cover a shamsa of tapering rays and dots (the family of
// «الصحراء») about y 668, the title on two lines in it. The scenes are the round's own vectors (art/cards/dawn-cover.svg,
// dawn-plain.svg, dawn-sun.svg from its generator), drawn at the card's width, never stretched: a story keeps the post's
// scene from its top, its pink going on under it; a square from its foot. Amiri for the saying, the title and the
// number, Markazi Text for the short lines, Noto Naskh for long texts, Lora for other scripts.
import { FACES, type Frame, type Kit, type Layout } from './kit'

const C = { sky: '#c5d3eb', foot: '#f9d6c8', ink: '#2b2f5e', rose: '#86405a', by: '#7a4258', src: '#4a4f72', disc: '#fdf6f1', ring: '#d98a7a', peach: '#e3a08d' }

/** Where the post's 1440 px scene lies on a card: on a story its «مسلم» (y 1188 of the post's) on the story's own foot
 *  line, its pink going on under it in the apps' band; on the square 220 px up, the shamsa and its kicker whole. */
const sceneY = (f: Frame) => (f.story ? f.H - f.safe.bottom - 30 - 1188 : f.H <= 1080 ? -220 : 0)
/** The cover's shamsa: its middle at y 668 of the post's scene, its ivory disc's radius. */
const SUN = { y: 668, disc: 190 }

function scene(ctx: CanvasRenderingContext2D, f: Frame, img: HTMLImageElement | null | undefined) {
  ctx.fillStyle = C.sky
  ctx.fillRect(0, 0, f.W, f.H)
  if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, 0, sceneY(f), 1080, 1440)
  const y = sceneY(f)
  if (y + 1440 < f.H) {
    ctx.fillStyle = C.foot
    ctx.fillRect(0, y + 1440, f.W, f.H - y - 1440)
  }
}

export const dawn: Kit = {
  style: 'dawn',
  title: FACES.amiriB,
  body: FACES.naskh,
  bold: FACES.naskhB,
  meta: FACES.markaziB,
  latin: FACES.lora,
  latinTitle: FACES.loraB,
  look: {
    pal: { ink: C.ink, big: C.ink, ref: C.src, label: C.rose, num: C.rose, app: C.rose, title: C.ink, kicker: C.rose, closeInk: C.ink, closeHint: C.src, qrDark: C.ink, qrLight: C.disc },
    align: 'center',
    head: 'col',
    numFace: FACES.amiriB,
    qrRim: C.ring,
    // «مسلم» at y 1166 over the rising sun (add-on 0072-add198 §5), the text over it
    layout: (f): Partial<Layout> => (f.story ? {} : f.H <= 1080 ? { headY: 92, footY: 1188 + sceneY(f), bottom: 1120 + sceneY(f) } : { headY: 118, footY: 1188, bottom: 1120 }),
    ground(ctx, f) {
      scene(ctx, f, f.kind === 'cover' ? f.pics?.extra?.dawnCover : f.pics?.extra?.dawnPlain)
    },
    emblem(_ctx, x, y, s) {
      // the shamsa is the cover's scene: its disc holds the title
      const cx = x + s / 2
      const cy = y + s / 2
      return { color: C.ink, ground: C.disc, width: SUN.disc * 1.6, at: cy, well: { kind: 'circle', cx, cy, r: SUN.disc } }
    },
    // add-on 0072-add198 §3: «من أقوال السلف» high (y 222), the title on two lines in the shamsa's disc; no number
    round: {
      size: () => 520,
      cy: (f) => SUN.y + sceneY(f),
      reach: () => 300,
      fixed: true,
      kick: { px: 52, gap: 40, face: FACES.amiriB, ink: C.rose, y: (f) => Math.max(f.story ? f.safe.top + 50 : 80, 250 + sceneY(f)) },
      title: { from: () => 96, ink: C.ink },
      signY: (f) => (f.story ? f.H - f.safe.bottom - 30 : 1188 + sceneY(f)),
    },
    sep(ctx, cx, _x0, _x1, y, f) {
      dawnSep(ctx, cx, y, f)
    },
    heroSep: (ctx, cx, y, f) => dawnSep(ctx, cx, y, f!),
    grounds: { body: [C.sky, '#e7e1ee', '#f6ddd9'], cover: [C.sky, '#e7e1ee', '#f6ddd9'], closing: [C.sky, '#e7e1ee', '#f6ddd9'] },
  },
}

/** A small sun, its heart one disc (r 8, #E3A08D), between two rules fading outward (add-on 0072-add198 §4). */
function dawnSep(ctx: CanvasRenderingContext2D, cx: number, y: number, f: Frame) {
  ctx.save()
  for (const s of [-1, 1]) {
    const x0 = cx + s * 48
    const x1 = cx + s * 168
    const g = ctx.createLinearGradient(x0, 0, x1, 0)
    g.addColorStop(0, C.ring)
    g.addColorStop(1, 'rgba(217,138,122,0)')
    ctx.fillStyle = g
    ctx.fillRect(Math.min(x0, x1), y - 1, 120, 2)
  }
  ctx.restore()
  const img = f.pics?.extra?.dawnSun
  if (img && img.width) ctx.drawImage(img, 0, 0, img.width, img.height, cx - 38, y - 38, 76, 76)
  ctx.beginPath()
  ctx.arc(cx, y, 8, 0, Math.PI * 2)
  ctx.fillStyle = C.peach
  ctx.fill()
}
