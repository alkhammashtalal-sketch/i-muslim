// The floating bar hides while the page is read downwards and comes back at once when it is wanted (add-on 0072-add152
// §2, Talal: «الشريط السفلي … إلقَ حلولًا وعالجه»), as the tab bars of iOS and Android do:
//   - hides on scrolling down (after `travel` px in that direction, so a finger's small shake does nothing);
//   - comes back on scrolling up (the same travel), after a pause of `idleMs` with no scrolling, at the end of the page,
//     at its top, on a tap in the top strip of the screen (where the status bar is: the iPhone's «back to top» gesture),
//     and when the keyboard's or a screen reader's focus moves into it;
//   - never hides on a page with little or no scrolling (`minScroll`), and every new page starts with it shown (the
//     mushaf reader covers the whole screen, bar and all, and leaves it shown).
// The bar stays in the accessibility tree all the time (no aria-hidden, no visibility: hidden): only moved off the
// screen, or faded out with «reduce motion» (v2-shell.css .v2-nav.is-hidden). This file is the pure part, tested in
// worker/test/bar-hide-0072-add152.test.ts; App.tsx useBarAutoHide feeds it the page's scrolling.

export const BAR = {
  /** px scrolled in one direction before the bar hides or shows */
  travel: 12,
  /** px from the page's top or end that count as the top or the end */
  edge: 8,
  /** a page that scrolls less than this keeps the bar */
  minScroll: 160,
  /** ms without scrolling after which the bar comes back */
  idleMs: 1000,
  /** px under the safe area's top that make the top strip */
  topStrip: 32,
} as const

export type BarState = { hidden: boolean; lastY: number; travel: number }
export type BarEvent =
  | { kind: 'scroll'; y: number; max: number }
  | { kind: 'idle' }
  | { kind: 'top-tap' }
  | { kind: 'focus' }
  | { kind: 'reset' }

export const BAR_START: BarState = { hidden: false, lastY: 0, travel: 0 }

export function barStep(s: BarState, e: BarEvent): BarState {
  if (e.kind === 'reset') return BAR_START
  if (e.kind !== 'scroll') return s.hidden ? { ...s, hidden: false, travel: 0 } : s
  const { y, max } = e
  const shown = { hidden: false, lastY: y, travel: 0 }
  if (max < BAR.minScroll || y <= BAR.edge || y >= max - BAR.edge) return shown
  const d = y - s.lastY
  // The distance gone in the current direction: added to while it keeps on, started afresh when it turns.
  const travel = d === 0 ? s.travel : Math.sign(d) === Math.sign(s.travel) ? s.travel + d : d
  const hidden = travel > BAR.travel ? true : travel < -BAR.travel ? false : s.hidden
  return { hidden, lastY: y, travel }
}

/** The state kept outside React (device pass add158 §2.2): every scroll event moves `lastY`, so a state in React
 *  rendered the whole app on each one (the iPhone SE: 98% of the frames late while scrolling al-Baqara, 2% in 1.1.1).
 *  `onHidden` is called only when the bar's hidden flag changes; the steps are `barStep`'s, unchanged. */
export function barTracker(onHidden: (hidden: boolean) => void) {
  let s: BarState = BAR_START
  return {
    step(e: BarEvent) {
      const next = barStep(s, e)
      const flip = next.hidden !== s.hidden
      s = next
      if (flip) onHidden(next.hidden)
    },
    get state() {
      return s
    },
  }
}
