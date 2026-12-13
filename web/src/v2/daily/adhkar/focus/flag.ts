// The adhkar's reading mode and the shared motion (relay/w1/topics/adhkar-focus.md G3 and G4; Talal 12 Dec 18:57: «لازم
// يكون اللي بينطقه في نفس الوقت هو اللي جاهز قدامك»). It ships off until its independent review: on only when the build
// sets VITE_ADHKAR_FOCUS=1. Vite writes import.meta.env.VITE_ADHKAR_FOCUS into the code as its value at build time, as
// it does VITE_SKY_TEST (main.tsx), so off, this is the literal false: every branch that reads it is dead code and its
// lazy chunks (the reading mode, the vibration row) are not in the build at all; the app is the same as before.
// Outside a vite build (the unit tests) it is not set: off.

/** The switch from the build's setting. */
export const adhkarFocusOn = (setting: string | undefined) => setting === '1'

export const ADHKAR_FOCUS: boolean = import.meta.env.VITE_ADHKAR_FOCUS === '1'
