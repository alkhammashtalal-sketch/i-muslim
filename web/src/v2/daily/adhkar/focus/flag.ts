// The adhkar's reading mode and the shared motion (relay/w1/topics/adhkar-focus.md G3 and G4; Talal 12 Dec 18:57: «لازم
// يكون اللي بينطقه في نفس الوقت هو اللي جاهز قدامك»). It ships off until its independent review: on only when the build
// sets VITE_ADHKAR_FOCUS=1. vite.config.ts writes the result as the literal __ADHKAR_FOCUS__, as it writes
// __NEW_MUSLIM_QUESTIONS__ (src/starter/new-muslim/flag.ts); off, the constant is false and every branch that reads it
// is dead code, so the app is the same as before. Outside a vite build (the unit tests) it is not defined: off.
declare const __ADHKAR_FOCUS__: boolean | undefined

/** The switch from the build's setting (vite.config.ts uses the same rule). */
export const adhkarFocusOn = (setting: string | undefined) => setting === '1'

export const ADHKAR_FOCUS: boolean = typeof __ADHKAR_FOCUS__ !== 'undefined' ? __ADHKAR_FOCUS__ : adhkarFocusOn(undefined)
