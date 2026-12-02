// The card viewer's gestures (add-on 0072-add276, ./CardViewer.tsx), as plain numbers so the unit tests hold them:
// a move across turns to the next or the previous card by the reading's direction, a move down closes, two fingers or
// two taps zoom, and while zoomed the finger moves the card and turns nothing.

/** The viewer's timings and thresholds. Every motion 200 ms at most (CLAUDE.md §11), none under «تقليل الحركة». */
export const VIEWER = {
  /** every move of the viewer: the cards along, the opening from the fan, the closing, the zoom by two taps */
  ms: 200,
  /** a move this far across the screen (a share of its width) turns the card, let go at any speed */
  swipe: 0.18,
  /** or a flick this fast (px/ms) across, at least `flickPx` long */
  flick: 0.45,
  flickPx: 24,
  /** a move down this far (px), or a flick down this fast (px/ms) at least `flickPx` long, closes the viewer */
  down: 110,
  downFlick: 0.5,
  /** a finger that moved less than this (px) has not moved: a tap */
  tap: 8,
  /** two taps this close in time (ms) and place (px): the zoom by two taps */
  doubleMs: 300,
  doublePx: 30,
  /** the zoom: never under the card's whole size, never over four times it; two taps take it to 2.5 */
  maxZoom: 4,
  tapZoom: 2.5,
  /** past the first or the last card the cards follow the finger at this share only */
  rubber: 0.35,
} as const

export type Axis = 'swipe' | 'down' | 'pan' | 'none'

/** What a finger's first move is for: zoomed, it moves the card; across, it turns the cards; down, it closes; up, nothing. */
export function axisOf(dx: number, dy: number, zoomed: boolean): Axis {
  if (zoomed) return 'pan'
  if (Math.abs(dx) >= Math.abs(dy)) return 'swipe'
  return dy > 0 ? 'down' : 'none'
}

/** A card's place along the row: `o` cards from the one shown (1 the next), the next to the reading's end. `side` is -1
 *  right to left (the next card waits on the left, the finger brings it by moving right) and 1 left to right. */
export const slideX = (o: number, width: number, side: number) => o * width * side

/** How far the row follows the finger: all the way, past the first and the last card only a little. */
export function dragX(dx: number, at: number, total: number, side: number): number {
  const fwd = -side * dx
  if ((fwd > 0 && at >= total - 1) || (fwd < 0 && at <= 0)) return dx * VIEWER.rubber
  return dx
}

/** The card a move across lands on, let go: the next or the previous by its length or its speed (px/ms), by the reading's
 *  direction; never past the first or the last. */
export function swipeTo(at: number, total: number, dx: number, vx: number, width: number, side: number): number {
  const fwd = -side * dx
  const fv = -side * vx
  let to = at
  if (fwd > width * VIEWER.swipe || (fwd > VIEWER.flickPx && fv > VIEWER.flick)) to = at + 1
  else if (fwd < -width * VIEWER.swipe || (fwd < -VIEWER.flickPx && fv < -VIEWER.flick)) to = at - 1
  return Math.max(0, Math.min(total - 1, to))
}

/** Whether a move down, let go, closes the viewer. */
export const closes = (dy: number, vy: number) => dy > VIEWER.down || (dy > VIEWER.flickPx && vy > VIEWER.downFlick)

export const clampZoom = (s: number) => Math.max(1, Math.min(VIEWER.maxZoom, s))

/** The card zoomed `s` times, moved by (x, y) from the middle: kept so its edges never come inside the screen's. */
export function clampPan(x: number, y: number, s: number, card: { w: number; h: number }, stage: { w: number; h: number }) {
  const lx = Math.max(0, (card.w * s - stage.w) / 2)
  const ly = Math.max(0, (card.h * s - stage.h) / 2)
  return { x: Math.max(-lx, Math.min(lx, x)), y: Math.max(-ly, Math.min(ly, y)) }
}

/** Two taps: zoomed in on the place tapped (px, py from the card's middle), which stays under the finger; zoomed, back
 *  to the whole card. */
export function tapZoom(s: number, px: number, py: number, card: { w: number; h: number }, stage: { w: number; h: number }) {
  if (s > 1.01) return { s: 1, x: 0, y: 0 }
  const z = VIEWER.tapZoom
  return { s: z, ...clampPan(px * (1 - z), py * (1 - z), z, card, stage) }
}

/** The card's whole size on the screen: its own proportions, as large as the room allows. */
export function fitBox(size: { w: number; h: number }, room: { w: number; h: number }) {
  const k = Math.max(0, Math.min(room.w / size.w, room.h / size.h))
  return { w: Math.round(size.w * k), h: Math.round(size.h * k) }
}
