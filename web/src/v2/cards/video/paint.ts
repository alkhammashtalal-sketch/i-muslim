// «حفظ فيديو» (add-on 0072-add169 §٢): one frame of the video, the fan itself on the board's ground. The cards are the
// fan's pictures (draw.ts, the same drawing as the files), each placed as the fan places it (FAN in ../CardsSheet.tsx):
// 62 px further and 9° more turned a card, 14 px lower and 7% smaller, turned about a point under the card (50% 110%),
// the next card at the reading's end, gone past 2.4 cards; at the video's size, the middle card about 760 px wide.
import { VIDEO } from './timeline'

export type FanLook = { step: number; turn: number; drop: number; shrink: number; gone: number }
export type FanFrame = {
  /** the fan's card in css px at this shape (the fan's FAN_CARD) */
  css: { w: number; h: number }
  /** the card in the video, px */
  w: number
  h: number
  /** the fan's numbers (FAN) */
  fan: FanLook
  /** 1 left to right, -1 right to left (the next card on the left) */
  side: 1 | -1
}

/** The board's ground (relay/w1/0072-review-queue/cards-fan-1.3/fan-mockup.dc.html): the sheet's warm sand. */
export const GROUND = '#F3EEE4'
/** The middle card's widest and tallest in the video: the cards beside it show on either side, as in the fan. */
const MOST = { w: 760, h: 1240 }

/** A card's size in the video for a card drawn `w` × `h` (model.ts SIZES): 760 px wide, or 1240 px tall for a story. */
export function videoCard(w: number, h: number): { w: number; h: number; scale: number } {
  const scale = Math.min(MOST.w / w, MOST.h / h)
  return { w: Math.round(w * scale), h: Math.round(h * scale), scale }
}

/** Where each card stands at the fan's place `at` (fractional while it turns): drawn farthest first. */
export function placesAt(n: number, at: number, f: FanFrame) {
  const k = f.w / f.css.w
  const out: { i: number; x: number; y: number; turn: number; scale: number; alpha: number; a: number }[] = []
  for (let i = 0; i < n; i++) {
    const eff = i - at
    const a = Math.abs(eff)
    // the fan hides a card past 2.4 (its opacity eased in 600 ms): here faded out over the next half card
    const alpha = Math.max(0, Math.min(1, (f.fan.gone + 0.5 - a) / 0.5))
    if (alpha <= 0) continue
    out.push({ i, a, alpha, x: f.side * eff * f.fan.step * k, y: a * f.fan.drop * k, turn: (f.side * eff * f.fan.turn * Math.PI) / 180, scale: 1 - a * f.fan.shrink })
  }
  return out.sort((p, q) => q.a - p.a)
}

/**
 * The frame at the fan's place `at`: the ground, then each card the fan shows, farthest first, rounded as the fan's
 * pictures are (16 css px), its shadow the fan's (the middle card's deeper). `card(i)` gives the card's picture at the
 * video's size, or null while it is not drawn (never: the exporter draws the ones in view first).
 */
export function paintFrame(ctx: CanvasRenderingContext2D, n: number, at: number, f: FanFrame, card: (i: number) => CanvasImageSource | null) {
  const { w: W, h: H } = VIDEO
  const k = f.w / f.css.w
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.fillStyle = GROUND
  ctx.fillRect(0, 0, W, H)
  // a little over the middle: the cards beside it lean lower
  const top = Math.round((H - f.h) / 2 - 60)
  // the point the fan turns its cards about: the card's middle, 110% down from its top
  const ox = W / 2
  const oy = top + f.h * 1.1
  const r = 16 * k
  for (const p of placesAt(n, at, f)) {
    const pic = card(p.i)
    ctx.save()
    ctx.globalAlpha = p.alpha
    ctx.translate(ox + p.x, oy + p.y)
    ctx.rotate(p.turn)
    ctx.scale(p.scale, p.scale)
    const x = -f.w / 2
    const y = -f.h * 1.1
    // the fan's shadows (cards-fan.css): 0 26px 50px .32 on the middle card, 0 10px 24px .16 on the others
    const m = Math.min(1, p.a)
    ctx.shadowColor = `rgba(20, 24, 40, ${(0.32 - 0.16 * m).toFixed(3)})`
    ctx.shadowBlur = (50 - 26 * m) * k * p.scale
    ctx.shadowOffsetY = (26 - 16 * m) * k * p.scale
    rounded(ctx, x, y, f.w, f.h, r)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.shadowColor = 'transparent'
    if (pic) {
      ctx.clip()
      ctx.drawImage(pic, x, y, f.w, f.h)
    }
    ctx.restore()
  }
  // The ground once more, behind all that is drawn (destination-over: only where nothing is): Android's web view
  // (Chrome 113 on Android 14) handed frames whose ground was gone outside one card's box, the cards whole.
  ctx.save()
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = GROUND
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

/** A rounded rectangle's path (not ctx.roundRect: Android's older web views lack it). */
function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
