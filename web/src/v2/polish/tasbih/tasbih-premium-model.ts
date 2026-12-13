// The tasbih in the premium design (relay/w1/topics/tasbih-premium.md B11): what is pure in it, tested in
// worker/test/tasbih-premium-140.test.ts.
//   - the 33 small dots inside the painted ring (item 3, the dots of board (أ) Talal liked, 21:15: «النقاط الصغيرة دي اللي
//     تتعبى كل ما تضغط مع الأرقام بالعكس شكلها جميل»): their places on the board (models_final.html: a circle of radius 76
//     in a 300 medallion, the first at the top, clockwise), how many are gold for the count and its limit, and which one
//     glows; with no limit they fill one a tap and start again after the 33rd;
//   - the focus mode's tap (item 6): anywhere counts except its three buttons;
//   - the view of the count the screen draws: the current words and the limit, from the same words and steps the
//     current screen cuts from the hadiths (tasbih-model.ts tasbihWords, tasbihSteps), untouched.
import type { TasbihSaved } from '../../daily/tasbih/tasbih-model'

/** The dots on the ring. */
export const DOTS = 33
/** Their circle on the board: the centre and the radius as fractions of the medallion's side (150 and 76 of 300). */
export const DOT_RADIUS = 76 / 300

/** Each dot's centre, in percent of the medallion's side: the first at the top, then clockwise, as on the board. */
export const dotPlaces = (): { x: number; y: number }[] =>
  Array.from({ length: DOTS }, (_, i) => {
    const a = (i / DOTS) * 2 * Math.PI
    return { x: Math.round((50 + DOT_RADIUS * 100 * Math.sin(a)) * 1000) / 1000, y: Math.round((50 - DOT_RADIUS * 100 * Math.cos(a)) * 1000) / 1000 }
  })

/** How many of the 33 dots are gold for `n` counted of `limit` (0: no limit):
 *  - a limit: in proportion, full only at the limit, and one at least from the first tap (33 of 33: one a tap; 100: a dot
 *    every three taps or so);
 *  - no limit: one a tap; after the 33rd a new round starts at one (the 33rd itself shows the ring full). */
export function dotsFilled(n: number, limit: number): number {
  if (n <= 0) return 0
  if (!limit) return ((n - 1) % DOTS) + 1
  if (n >= limit) return DOTS
  return Math.max(1, Math.min(DOTS - 1, Math.floor((n * DOTS) / limit)))
}

/** The dot that glows: the last gold one (none at zero). */
export const dotCurrent = (n: number, limit: number) => dotsFilled(n, limit) - 1

/** The round's end, when the whole ring glows once (the motion's main moment): the tap that the current count gives the
 *  longer vibration for (tasbih-model.ts tasbihTap's 200), so the light and the vibration are one moment. */
export const roundDone = (buzz: number | null) => buzz === 200

/** The focus mode counts a tap anywhere on its screen but on its buttons (the limit, «إنهاء التركيز», «صفّر»). */
export const FOCUS_CONTROLS = 'button, a, input, [role="switch"], [role="tab"]'
export function focusCounts(target: { closest(sel: string): unknown } | null): boolean {
  return !!target && !target.closest(FOCUS_CONTROLS)
}

/** The next limit from the focus mode's limit button: 33, 100, none, then 33 again (the screen's three choices). */
export const nextLimit = (l: TasbihSaved['limit']): TasbihSaved['limit'] => (l === 33 ? 100 : l === 100 ? 0 : 33)

type Step = { words: string | null; label: string | null; count: number }

/** What the ring counts now: the words shown over it and the limit, from the words and steps as cut from the hadiths
 *  (no letter changed here), or the reader's own words. */
export function countView(st: TasbihSaved, words: readonly (string | null)[], steps: readonly Step[]) {
  const limit = st.after ? (steps[st.step]?.count ?? 33) : st.limit
  const current = st.after ? (steps[st.step]?.label ?? steps[st.step]?.words ?? null) : st.word < words.length ? words[st.word] : st.custom
  const afterDone = st.after && st.step === steps.length - 1 && st.n >= (steps[st.step]?.count ?? 1)
  return { limit, current, afterDone }
}

/** A step of «بعد الصلاة» on the running head: done (gold, a tick), current (lapis, its count), or to come. */
export const stepState = (st: TasbihSaved, i: number, afterDone: boolean): 'done' | 'cur' | 'next' =>
  !st.after ? 'next' : i < st.step || (afterDone && i === st.step) ? 'done' : i === st.step ? 'cur' : 'next'
