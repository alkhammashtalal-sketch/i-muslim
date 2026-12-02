// The finger's drag, one system for the app (add-on 0072-add253 §1, the «شارك العلم» fan; carried to the page turns by
// Talal's decision of 26 November 23:03: «تقليب صفحات الأسماء والآية والمصحف يتبع الإصبع مثل بطاقات add253»):
//   - @use-gesture/react's drag on the x axis (MIT, 10.3.1, docs/COMPONENTS.csv), 1:1 with the finger;
//   - a move first across takes the touch (lockAcross): the page or the sheet under it no longer scrolls up and down
//     with the same finger; a move first down is the scroll, as before;
//   - let go, the finger's speed carries it on over FLING ms, then the nearest step (releaseTo);
//   - the person's turns settle in USER ms (Talal's 250–350), by transform alone.
// The fan (CardsSheet.tsx FanStage) and the pages (usePageTurn.ts) both use these.

/** The person's own moves: settle time (ms), the fling's reach (ms of the finger's speed), a flick's least speed
 *  (px/ms), and the give past the last step (a share of the finger's distance). */
export const TURN_MOTION = { user: 300, fling: 180, flick: 0.3, rubber: 0.35 } as const
/** The settle's ease (the fan's). */
export const TURN_EASE = 'cubic-bezier(.2,.8,.2,1)'

/** Where a release settles, in steps: the place `p` carried on by the speed `v` (steps a millisecond, signed) over
 *  FLING ms, then the nearest step; a quick flick that would land back on `from` goes one step its way. `speed` is the
 *  finger's own speed (px/ms). */
export function releaseTo(p: number, from: number, v: number, speed: number): number {
  let to = Math.round(p + v * TURN_MOTION.fling)
  if (to === from && speed > TURN_MOTION.flick && Math.abs(p - from) > 0.1) to = from + Math.sign(p - from)
  return to
}

/** A move first across takes the touch on `el`: the first move's direction decides, and across, every move of that
 *  touch is the drag's alone (a non-passive touchmove that prevents the scroll; iOS scrolled the sheet under the fan with
 *  the same finger, Talal's recording of 26 November, 0.80 s). Down first: the scroll's. `down` and `up` say when a
 *  finger is on and off. Returns the function that stops listening. */
export function lockAcross(el: HTMLElement, on: { down?: () => void; up?: () => void; /** a touch that is not `el`'s own (a sheet over it): left alone */ mine?: (e: TouchEvent) => boolean } = {}): () => void {
  let sx = 0
  let sy = 0
  let lock: 'x' | 'y' | null = null
  const start = (e: TouchEvent) => {
    on.down?.()
    lock = e.touches.length === 1 && (on.mine?.(e) ?? true) ? null : 'y'
    sx = e.touches[0]?.clientX ?? 0
    sy = e.touches[0]?.clientY ?? 0
  }
  const move = (e: TouchEvent) => {
    const t = e.touches[0]
    if (!t) return
    if (lock == null) {
      const ax = Math.abs(t.clientX - sx)
      const ay = Math.abs(t.clientY - sy)
      if (ax + ay < 2) return
      lock = ax > ay ? 'x' : 'y'
    }
    if (lock === 'x' && e.cancelable) e.preventDefault()
  }
  const end = (e: TouchEvent) => {
    if (e.touches.length) return
    on.up?.()
  }
  el.addEventListener('touchstart', start, { passive: true })
  el.addEventListener('touchmove', move, { passive: false })
  el.addEventListener('touchend', end, { passive: true })
  el.addEventListener('touchcancel', end, { passive: true })
  return () => {
    el.removeEventListener('touchstart', start)
    el.removeEventListener('touchmove', move)
    el.removeEventListener('touchend', end)
    el.removeEventListener('touchcancel', end)
  }
}
