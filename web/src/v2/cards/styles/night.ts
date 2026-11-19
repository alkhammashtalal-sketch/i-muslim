// «الليل» (rebuilt from the app's sky card, add-on 0072-add193, after the cards' council): the welcome painting's starless
// lapis (art/sky-lapis.png, every other row mirrored), its gold rays and lilies (art/sky-gold-mask.png, its scattered
// stars left out) in one gold round the shamsa (art/medallion.png, a soft round mask), a gold frame of 4 px and a 1 px
// rule inside it, and a few small gold eight-pointed stars in the margins, 80 px clear of every text and ornament.
// Amiri for the Arabic texts and the numbers, Markazi Text for the short lines, Cormorant Garamond for other scripts.
import { FACES, type Frame, type Kit, type Layout } from './kit'
import { khatam, fillPoly, rng } from './paint'

const C = { navy: '#16275a', gold: '#e0c078', rays: '#ecb959', ivory: '#f3ecd9', cream: '#f0e8d0', lapis: '#1e3a6b', ground: '#1b2f63' }
/** The ivory disc of medallion.png: its radius, a part of the picture's side (as draw.ts SHAMSA_DISC). */
const DISC = 150 / 660
/** The gold mask's ring (1034 × 711): its middle, the empty circle the rays stand round, the lilies' reach (its
 *  scattered stars lie further out and are left out). */
const MASK = { cx: 517, cy: 353, hole: 258, reach: 352 }

/** The lapis paper at the card's width, never stretched, every other row mirrored. */
function lapis(ctx: CanvasRenderingContext2D, f: Frame) {
  ctx.fillStyle = C.ground
  ctx.fillRect(0, 0, f.W, f.H)
  const img = f.pics?.lapis
  if (!img || !img.width) return
  const k = f.W / img.width
  const h = img.height * k
  for (let y = 0, row = 0; y < f.H; y += h, row++) {
    ctx.save()
    if (row % 2) {
      ctx.translate(0, y * 2 + h)
      ctx.scale(1, -1)
    }
    ctx.drawImage(img, 0, y, f.W, h)
    ctx.restore()
  }
}

/** The shamsa whole, faded at its rim (medallion.png, `s` square from x, y), and round it the sky's rays and lilies. */
function shamsa(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, f: Frame) {
  const cx = x + s / 2
  const cy = y + s / 2
  const gold = f.pics?.gold
  if (gold && gold.width) {
    // the rays' empty circle round the shamsa's ornament (its 0.44 of the side)
    const k = (s * 0.45) / MASK.hole
    const off = document.createElement('canvas')
    off.width = Math.ceil(MASK.reach * 2 * k)
    off.height = off.width
    const g = off.getContext('2d')!
    g.translate(off.width / 2, off.height / 2)
    g.beginPath()
    g.arc(0, 0, MASK.reach * k, 0, Math.PI * 2)
    g.clip()
    g.drawImage(gold, -MASK.cx * k, -MASK.cy * k, gold.width * k, gold.height * k)
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = C.rays
    g.fillRect(-off.width, -off.height, off.width * 2, off.height * 2)
    // drawn as a picture (its whole rectangle into its place), as the shamsa's
    ctx.drawImage(off, 0, 0, off.width, off.height, cx - off.width / 2, cy - off.height / 2, off.width, off.height)
  }
  const img = f.pics?.shamsa
  if (img && img.width) {
    const off = document.createElement('canvas')
    off.width = off.height = Math.round(s)
    const g = off.getContext('2d')!
    g.drawImage(img, 0, 0, s, s)
    g.globalCompositeOperation = 'destination-in'
    const m = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * Math.SQRT1_2)
    m.addColorStop(0, '#000')
    m.addColorStop(0.6, '#000')
    m.addColorStop(0.7, 'rgba(0,0,0,0)')
    g.fillStyle = m
    g.fillRect(0, 0, s, s)
    ctx.drawImage(off, 0, 0, off.width, off.height, x, y, off.width, off.height)
  }
}

/** Up to 14 small gold stars of eight points (12 or 18 px, 0.5 to 0.85), 80 px clear of every text and ornament
 *  (`avoid`) and 140 px of each other, none in a story's bands (add-on 0072-add193 §6). */
function stars(ctx: CanvasRenderingContext2D, f: Frame, avoid: (x: number, y: number) => boolean, most = 14, seed = 0) {
  const r = rng(11 + f.H + seed + (f.kind === 'cover' ? 3 : f.kind === 'closing' ? 5 : 0))
  const keep: [number, number][] = []
  for (let k = 0; k < 600 && keep.length < most; k++) {
    const x = 80 + r() * (f.W - 160)
    const y = 80 + r() * (f.H - 160)
    const size = r() < 0.4 ? 18 : 12
    const alpha = 0.5 + r() * 0.35
    if (f.story && (y < f.safe.top || y > f.H - f.safe.bottom)) continue
    if (avoid(x, y) || keep.some(([a, b]) => Math.hypot(a - x, b - y) < 140)) continue
    keep.push([x, y])
    fillPoly(ctx, khatam(x, y, size / 2), C.gold, alpha)
  }
}
/** The text's column on a text card and the closing card, from the head to the foot, 70 px round it. */
const column = (box: Layout) => (x: number, y: number) => x > box.x0 - 70 && x < box.x1 + 70 && y > box.headY - 80 && y < box.footY + 80

export const night: Kit = {
  style: 'night',
  title: FACES.amiriB,
  body: FACES.amiri,
  bold: FACES.amiriB,
  // the short lines (the heading, «مسلم») in Markazi as before, the number in Amiri (numFace)
  meta: FACES.markaziB,
  latin: FACES.corm,
  latinTitle: FACES.cormB,
  look: {
    pal: { ink: C.ivory, big: C.ivory, ref: C.gold, label: C.gold, num: C.gold, app: C.gold, title: '#f6e2a6', kicker: C.gold, closeInk: C.ivory, closeHint: 'rgba(240, 232, 208, 0.7)', qrDark: C.lapis, qrLight: C.ivory },
    align: 'center',
    head: 'col',
    numFace: FACES.amiriB,
    qrRim: C.gold,
    // the text as wide as before (a long text's lines reach its sides); the stars over the head and under the foot, and
    // on a large saying's card beside it too, 80 px clear of its ink (around)
    layout: (): Partial<Layout> => ({ x0: 150, x1: 930 }),
    around(ctx, f, ink) {
      const cover = f.kind === 'cover'
      stars(ctx, f, (x, y) => (x > ink.x0 - 80 && x < ink.x1 + 80 && y > ink.y0 - 80 && y < ink.y1 + 80) || (!cover && (y < 200 || y > f.H - 200)), cover ? 14 : 8, 97)
    },
    ground(ctx, f, box) {
      lapis(ctx, f)
      ctx.save()
      ctx.strokeStyle = C.gold
      ctx.lineWidth = 4
      ctx.strokeRect(38, 38, f.W - 76, f.H - 76)
      ctx.lineWidth = 1
      ctx.strokeRect(52, 52, f.W - 104, f.H - 104)
      ctx.restore()
      // a text card's and the closing card's stars over the head and under the foot; the cover's once its block is
      // placed (around)
      if (f.kind !== 'cover') stars(ctx, f, column(box), 6)
    },
    emblem(ctx, x, y, s, f) {
      shamsa(ctx, x, y, s, f)
      const cx = x + s / 2
      const cy = y + s / 2
      // the title in the ivory disc, 20 px at the least from its edge (add-on 0072-add193 §2)
      const r = s * DISC
      return { color: C.lapis, ground: C.ivory, width: r * 1.6, at: cy, well: { kind: 'circle', cx, cy, r, margin: 20 / (2 * r) } }
    },
    // add-on 0072-add193 §1-§3: the shamsa about 600 across with its middle near y 720, the title on two lines in its
    // disc in Amiri bold, lapis; «من أقوال السلف» over it in gold; no number
    round: {
      size: (f) => (f.H <= 1080 ? 560 : f.story ? 660 : 660),
      cy: (f) => (f.H <= 1080 ? 560 : f.story ? f.safe.top + (f.H - f.safe.bottom - f.safe.top) / 2 + 30 : 720),
      kick: { px: 44, gap: 100, ink: C.gold },
      reach: (s) => s * 0.45 * (MASK.reach / MASK.hole),
      title: { from: (s) => s * DISC * 0.5, ink: C.lapis },
    },
    sep(ctx, cx, _x0, _x1, y, f) {
      nightSep(ctx, cx, y, f)
    },
    heroSep: (ctx, cx, y, f) => nightSep(ctx, cx, y, f!),
    grounds: { body: [C.ground, '#22356b', '#18295a'], cover: [C.ground, '#22356b', '#18295a'], closing: [C.ground, '#22356b', '#18295a'] },
  },
}

/** A small shamsa between two gold rules (add-on 0072-add193 §4). */
function nightSep(ctx: CanvasRenderingContext2D, cx: number, y: number, f: Frame) {
  ctx.save()
  ctx.fillStyle = C.gold
  ctx.fillRect(cx - 150, y - 0.75, 112, 1.5)
  ctx.fillRect(cx + 38, y - 0.75, 112, 1.5)
  ctx.restore()
  const img = f.pics?.shamsa
  if (img && img.width) {
    const s = 64
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, y, s * 0.36, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(img, cx - s / 2, y - s / 2, s, s)
    ctx.restore()
  } else fillPoly(ctx, khatam(cx, y, 10), C.gold)
}
