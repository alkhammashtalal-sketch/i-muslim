// The app's motion tokens (relay/w1/topics/adhkar-focus.md G4.1): three durations and one curve to come in, one to go
// out, in place of the values scattered in each screen's style sheet, the adhkar's first (motion.css, behind
// VITE_ADHKAR_FOCUS). CLAUDE.md §11 holds every duration to 200 ms at most («حركة قليلة لا تتجاوز 200 مللي ثانية»):
// the topic's 220 and 320 are over it, so the scale is 120 / 160 / 200 (160 the adhkar's own value until now), and
// raising it is this file and motion.css alone, by Talal's word (§9: a conflict with CLAUDE.md is his to settle).
// With «تقليل الحركة» every motion is a fade or nothing (G4.5): `reduced()` here, the media query in motion.css.

/** The durations, ms: a press or a fade; a move (one dhikr to the next, a fold); the sheet settling. */
export const MOTION = { fast: 120, base: 160, slow: 200 } as const
/** The longest motion CLAUDE.md §11 allows. */
export const MOTION_CAP = 200
/** Coming in: fast at first, settling softly (a deceleration). */
export const EASE_ENTER = 'cubic-bezier(0.2, 0, 0, 1)'
/** Going out: leaving gently, quicker at the end (an acceleration). */
export const EASE_EXIT = 'cubic-bezier(0.3, 0, 1, 1)'

/** Whether the reader asked for less motion (the phone's «تقليل الحركة»). */
export const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
