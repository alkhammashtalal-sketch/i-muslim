// «البسيط»: modern, white and black at high contrast, a bold face, one emerald accent, no ornament. Alexandria for the
// title and the text (it has Urdu's letters), Noto Sans for other scripts.
import { FACES, type Kit } from './kit'
import { rect } from './paint'

const C = { white: '#ffffff', black: '#0e0e0e', grey: '#474747', emerald: '#0b6e4f' }

export const simple: Kit = {
  style: 'simple',
  title: FACES.alexB,
  body: FACES.alex,
  bold: FACES.alexB,
  meta: FACES.alexB,
  latin: FACES.sans,
  latinTitle: FACES.sansB,
  look: {
    pal: { ink: C.black, big: C.black, ref: C.grey, label: C.emerald, num: C.black, app: C.black, title: C.black, kicker: C.emerald, closeInk: C.black, closeHint: C.grey, qrDark: C.black, qrLight: C.white },
    align: 'side',
    head: 'row',
    nameK: 0.42,
    ground(ctx, f, box) {
      rect(ctx, 0, 0, f.W, f.H, C.white)
      if (f.kind !== 'body') return
      // the rule under the head, and the accent at the text's start
      rect(ctx, box.x0, box.headY + 34, box.x1 - box.x0, 3, C.black)
      rect(ctx, f.rtl ? box.x1 - 120 : box.x0, box.top - 40, 120, 14, C.emerald)
    },
    emblem(ctx, x, y, s) {
      // no shape: the name large, an emerald bar under it
      rect(ctx, x + s / 2 - 80, y + s * 0.78, 160, 18, C.emerald)
      return { color: C.black, ground: C.white, width: s * 1.6, at: y + s * 0.45, well: { kind: 'rect', cx: x + s / 2, cy: y + s * 0.45, r: 0, w: s * 1.6, h: s * 0.62 } }
    },
    grounds: { body: [C.white], cover: [C.white], closing: [C.white] },
  },
}
