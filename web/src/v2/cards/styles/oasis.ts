// «الواحة» (add-on 0072-add163 §٤ تفادي التكرار: the new «الزليج» renamed): palms drawn as simple geometric shapes by
// code (a trunk of stacked rings, fronds of plain leaves, a cluster of dates as dots), a low sand line under them,
// date-green and warm brown, calm. Add-on 0072-add200: the scene as it was, and between the palms an oasis in their
// own flat manner and colours (art/cards/oasis-pond.svg, the round's generator: a pool with a natural edge, the far
// bank's reflection, glints, wet sand, a bank of leaves, papyrus, stones and a tuft of grass) with two saplings of
// the same palm drawn smaller behind its bank. Amiri for the saying, the title, the kicker and the number, El Messiri
// for the short lines, Noto Naskh Arabic for long texts, Lora for other scripts.
import { FACES, type Frame, type Kit, type Layout } from './kit'
import { circle, fillPoly, rect, vgrad, type P } from './paint'

const C = { sand: '#f5eedd', sandLow: '#efe5cf', dune: '#e3d3ad', green: '#3f5f2c', greenLight: '#6f8a4a', brown: '#7a4a26', brownDark: '#5a3418', disc: '#fbf6ea' }

/** A palm of height h standing at (x, base): its trunk a column of rings leaning a little, seven fronds, its dates. */
function palm(ctx: CanvasRenderingContext2D, x: number, base: number, h: number, lean: number) {
  const top: P = [x + lean * h, base - h]
  const rings = 9
  for (let i = 0; i < rings; i++) {
    const t0 = i / rings
    const t1 = (i + 1) / rings
    const w0 = h * 0.06 * (1 - t0 * 0.35)
    const w1 = h * 0.06 * (1 - t1 * 0.35)
    const x0 = x + lean * h * t0
    const x1 = x + lean * h * t1
    const y0 = base - h * t0
    const y1 = base - h * t1
    fillPoly(ctx, [[x0 - w0, y0], [x0 + w0, y0], [x1 + w1, y1 + 2], [x1 - w1, y1 + 2]], i % 2 ? C.brown : C.brownDark)
  }
  // the fronds: plain pointed leaves fanned from the crown
  const L = h * 0.42
  for (const a of [-160, -130, -100, -80, -50, -20, 10, 170]) {
    const r = (a * Math.PI) / 180
    const tip: P = [top[0] + L * Math.cos(r), top[1] + L * Math.sin(r) + (Math.abs(Math.cos(r)) > 0.6 ? L * 0.25 : 0)]
    const mid: P = [(top[0] + tip[0]) / 2, (top[1] + tip[1]) / 2 - L * 0.12]
    const nx = -(tip[1] - top[1]) / L
    const ny = (tip[0] - top[0]) / L
    const w = L * 0.11
    ctx.beginPath()
    ctx.moveTo(top[0], top[1])
    ctx.quadraticCurveTo(mid[0] + nx * w, mid[1] + ny * w, tip[0], tip[1])
    ctx.quadraticCurveTo(mid[0] - nx * w, mid[1] - ny * w, top[0], top[1])
    ctx.fillStyle = a % 20 === 0 ? C.greenLight : C.green
    ctx.fill()
  }
  // a cluster of dates under the crown
  for (let i = 0; i < 6; i++) circle(ctx, top[0] + (i % 3) * h * 0.03 - h * 0.03, top[1] + h * 0.05 + Math.floor(i / 3) * h * 0.035, h * 0.018, C.brown)
}

/** The palm's crown alone (its fronds and dates), its middle at (cx, y): the text card's separator (add-on 0072-add200 §13). */
function crown(ctx: CanvasRenderingContext2D, cx: number, y: number) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(cx - 60, y - 50, 120, 66)
  ctx.clip()
  palm(ctx, cx, y + 96, 104, 0)
  ctx.restore()
  for (const s of [-1, 1]) rect(ctx, s < 0 ? cx - 70 - 120 : cx + 70, y - 0.5, 120, 1, C.brown)
}

/** Where the post's oasis lies on a card: its 1440 px drawing at the card's foot. */
const oasisY = (f: Frame) => f.H - 1440

/** The palms' band: at the foot of the card, below the text (on a story, under the apps' bottom band's line). */
const bandTop = (f: Frame) => (f.H <= 1080 ? f.H - 170 : f.story ? Math.max(f.H - 420, f.H - f.safe.bottom + 20) : f.H - 300)

export const oasis: Kit = {
  style: 'oasis',
  title: FACES.amiriB,
  body: FACES.naskh,
  bold: FACES.naskhB,
  meta: FACES.messiriB,
  extra: [FACES.amiriB, FACES.amiri],
  latin: FACES.lora,
  latinTitle: FACES.loraB,
  look: {
    pal: { ink: '#2b2a1c', big: '#2a4419', ref: '#5a4a32', label: C.brown, num: C.brown, app: C.brown, title: '#2a4419', kicker: C.brown, closeInk: '#2a4419', closeHint: '#5a4a32', qrDark: '#2a4419', qrLight: C.disc },
    align: 'center',
    head: 'col',
    numFace: FACES.amiriB,
    qrRim: C.brown,
    heroSep: (ctx, cx, y) => crown(ctx, cx, y),
    // add-on 0072-add200 §6-§10: «من أقوال السلف» over the roundel (Amiri 52, brown, y 132), the roundel 564 across at
    // (258, 250), the title over its two palms (Amiri bold to 88, 400 wide, y 438), «مسلم» at y 872; no number
    round: {
      size: (f) => (f.H <= 1080 ? 480 : 600),
      cy: (f) => (f.H <= 1080 ? 400 : f.story ? f.safe.top + 360 : 532),
      kick: { px: 52, gap: 40, face: FACES.amiriB, ink: C.brown, y: (f) => (f.H <= 1080 ? 100 : f.story ? f.safe.top + 50 : 158) },
      title: { from: () => 88, one: true },
      signY: (f) => (f.H <= 1080 ? 700 : f.story ? f.safe.top + 760 : 894),
    },
    layout: (f): Partial<Layout> => {
      // the post as the board sets it: the number at y 84, the text from y 250, «مسلم» at 990 between the palms
      if (!f.story && f.H > 1080) return { headY: 102, bottom: 905, footY: 1012 }
      // the palms' crowns rise over the band: the foot's line over them
      const t = bandTop(f) - (f.H - bandTop(f)) * 0.55
      return { bottom: t - 90, footY: t - 40 }
    },
    ground(ctx, f) {
      vgrad(ctx, f.W, f.H, [C.sand, C.sandLow])
      const b = bandTop(f)
      // the sand line, a low wave
      ctx.beginPath()
      ctx.moveTo(0, f.H)
      ctx.lineTo(0, b + 40)
      ctx.bezierCurveTo(f.W * 0.3, b + 10, f.W * 0.6, b + 60, f.W, b + 30)
      ctx.lineTo(f.W, f.H)
      ctx.closePath()
      ctx.fillStyle = C.dune
      ctx.fill()
      const h = (f.H - b) * 1.25
      palm(ctx, f.W * 0.16, f.H - 10, h, 0.08)
      palm(ctx, f.W * 0.3, f.H + 20, h * 0.75, -0.06)
      palm(ctx, f.W * 0.84, f.H - 10, h * 0.95, -0.08)
      // the oasis between the palms, its two saplings behind its far bank (add-on 0072-add200 §3, §4); on the post
      // where the round set it, on the other sizes at the same distance from the foot
      const oy = oasisY(f)
      palm(ctx, 500, 1312 + oy, 104, 0.05)
      ctx.save()
      ctx.translate(702 * 2, 0)
      ctx.scale(-1, 1)
      palm(ctx, 702, 1300 + oy, 80, 0.05)
      ctx.restore()
      const pond = f.pics?.extra?.pond
      if (pond && pond.width) ctx.drawImage(pond, 0, 0, pond.width, pond.height, 0, oy, 1080, 1440)
      // a green rule over the head
      rect(ctx, f.W / 2 - 60, f.story ? Math.max(40, f.safe.top - 40) : f.H <= 1080 ? 36 : 50, 120, 3, C.green)
    },
    emblem(ctx, x, y, s) {
      const k = s / 1000
      const cx = x + s / 2
      const cy = y + s / 2
      circle(ctx, cx, cy, 470 * k, null, C.green, 10 * k)
      circle(ctx, cx, cy, 440 * k, null, C.brown, 3 * k)
      circle(ctx, cx, cy, 420 * k, C.disc)
      // two small palms under the name, inside the disc, low in it: the name is centred in the disc (add-on
      // 0072-add170 §١), and the palms' fronds (300 and 250 of 1000 tall from 900, they reached over the centre to 476)
      // stay under it, to 636
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, 420 * k, 0, Math.PI * 2)
      ctx.clip()
      rect(ctx, x, y + 800 * k, s, 300 * k, C.dune)
      palm(ctx, cx - 110 * k, y + 905 * k, 190 * k, 0.06)
      palm(ctx, cx + 120 * k, y + 905 * k, 160 * k, -0.06)
      ctx.restore()
      // the disc, the dune and its palms under the name kept clear (from 636 of 1000)
      return { color: '#2a4419', ground: C.disc, width: 560 * k, at: cy, well: { kind: 'circle', cx, cy, r: 420 * k, bottom: y + 620 * k } }
    },
    sep(ctx, cx, _x0, _x1, y) {
      ctx.fillStyle = C.green
      ctx.fillRect(cx - 90, y - 1, 70, 2)
      ctx.fillRect(cx + 20, y - 1, 70, 2)
      circle(ctx, cx, y, 5, C.brown)
    },
    grounds: { body: [C.sand, C.sandLow], cover: [C.sand, C.sandLow, C.disc], closing: [C.sand, C.sandLow] },
  },
}
