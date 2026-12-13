// The motion of the four premium screens (relay/w1/topics/motion-premium.md, Talal 13 Dec 21:04; B9's addendum), on G4's
// shared tokens (v2/motion/tokens.ts, motion.css): every duration here is a token, so clamping them is that file alone.
// CLAUDE.md §11 holds a motion to 200 ms; the topic's 220 and 320 are the tokens' base and slow (160 and 200) until
// Talal rules (an open decision in B9's report). With «تقليل الحركة» a motion is a fade or nothing (premium-empty.css).
//   - the page comes in sliding and fading the way the language reads (forward from the left in Arabic), back reversed;
//   - a press: the card or button sinks to 0.97 (CSS) with the app's light tap (adhkar/focus/haptics.ts feel);
//   - «رياض الصالحين»'s previous and next: the hadith slides the way the reading goes, by document.startViewTransition
//     where the browser has it, else the CSS entrance on the new hadith (iOS 15–17).
import { flushSync } from 'react-dom'
import { feel } from '../../daily/adhkar/focus/haptics'
import { reduced } from '../../motion/tokens'

export type Way = 'fwd' | 'back'

/** The way the next page comes: back after the back button or the history's back, forward otherwise. */
let next: Way = 'fwd'
if (typeof window !== 'undefined') window.addEventListener('popstate', () => (next = 'back'))
export const markBack = () => (next = 'back')
/** Read once by the page that mounts, then forward again. */
export function takeWay(): Way {
  const w = next
  next = 'fwd'
  return w
}

/** The horizontal start of a page or hadith coming in, px: forward comes from the left in a right-to-left language. */
export const slideFrom = (way: Way, rtl: boolean) => ((way === 'fwd') === rtl ? -24 : 24)

/** What sinks and taps when pressed on these screens. */
export const PRESS = '.pe-btn, .pe-cta, .pe-cta2, .pe-chip, .pe-word, .pe-row, .ph-back, .pe-link'

/** The light tap of a press on one of them (the reader's own switch for vibration, as the adhkar). */
export function pressTap(target: EventTarget | null) {
  if (target instanceof Element && target.closest(PRESS)) feel('tap')
}

type ViewTR = { finished: Promise<void> }
type StartVT = (cb: () => void) => ViewTR

/** Moves to another hadith with the slide: true when the browser's view transition carries it (the CSS entrance then
 *  stays off), false when the caller's CSS entrance should. With less motion, the move alone. */
export function slideTo(way: Way, rtl: boolean, run: () => void): boolean {
  const d = document as Document & { startViewTransition?: StartVT }
  if (reduced() || typeof d.startViewTransition !== 'function') {
    run()
    return false
  }
  const html = document.documentElement
  html.style.setProperty('--pe-dx', `${slideFrom(way, rtl)}px`)
  html.dataset.peSlide = ''
  const t = d.startViewTransition.call(document, () => flushSync(run))
  void t.finished.finally(() => delete html.dataset.peSlide)
  return true
}
