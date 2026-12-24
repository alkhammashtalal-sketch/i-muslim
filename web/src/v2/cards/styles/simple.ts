// «البسيط» (add-on 0072-add197, after the cards' council): white and black with no ornament, one emerald accent (#0F7A5A)
// and the corner diamonds; IBM Plex Sans Arabic (700, 600, 400), the app's own face; the text from its reading side, the
// design's identity. Noto Sans for other scripts.
import { FACES, type Kit, type Layout } from './kit'
import { rect } from './paint'

const C = { white: '#ffffff', black: '#141414', grey: '#4d4d4d', emerald: '#0f7a5a' }

export const simple: Kit = {
  style: 'simple',
  title: FACES.plexB,
  body: FACES.plex,
  bold: FACES.plexB,
  meta: FACES.plexSemi,
  latin: FACES.sans,
  latinTitle: FACES.sansB,
  look: {
    pal: { ink: C.black, big: C.black, ref: C.grey, label: C.emerald, num: C.black, app: C.black, title: C.black, kicker: C.emerald, closeInk: C.black, closeHint: '#555555', qrDark: C.black, qrLight: C.white },
    align: 'side',
    head: 'row',
    nameK: 0.42,
    numSlash: true,
    // «مسلم» at the text's side on the text cards, its edge at x 930 (add-on 0072-add199 §3); the closing card's head
    // as the text card's (§3)
    signSide: true,
    closeHead: true,
    layout: (f): Partial<Layout> => (f.story ? { x0: 150, x1: 930 } : f.H <= 1080 ? { x0: 150, x1: 930, headY: 120, top: 250, footY: f.H - 92 } : { x0: 150, x1: 930, headY: 140, top: 300, footY: f.H - 136 }),
    ground(ctx, f, box) {
      rect(ctx, 0, 0, f.W, f.H, C.white)
      if (f.kind === 'cover') return
      // the head's black rule (2 px) and the emerald bar under it at the reading side, under the heading's last line
      const y = box.headY + (box.headMore ?? 0)
      rect(ctx, box.x0, y + 48, box.x1 - box.x0, 2, C.black)
      rect(ctx, f.rtl ? box.x1 - 120 : box.x0, y + 58, 120, 10, C.emerald)
    },
    emblem(ctx, x, y, s) {
      // no shape: an emerald bar over the title, the title one line as large as fits (add-on 0072-add197 §1)
      const cx = x + s / 2
      rect(ctx, cx - 60, y, 120, 10, C.emerald)
      return { color: C.black, ground: C.white, width: 760, at: y + 30 + s * 0.4, well: { kind: 'rect', cx, cy: y + 30 + s * 0.4, r: 0, w: 780, h: s * 0.8, margin: 0 } }
    },
    round: {
      size: () => 260,
      kick: { px: 46, face: FACES.plexSemi, gap: 36, ink: C.emerald },
      title: { from: () => 150, one: true },
    },
    heroSep: (ctx, x, y) => rect(ctx, x - 120, y - 5, 120, 10, C.emerald),
    grounds: { body: [C.white], cover: [C.white], closing: [C.white] },
  },
}
