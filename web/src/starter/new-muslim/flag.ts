// The short comprehension questions after a step (add-on 0072-add163 §٥ #5: «أسئلة الفهم أراجعها أنا، لا سالم»): each
// is in ./path.json marked «بانتظار مراجعة المنسّق», and every one is listed with its grounding text for the coordinator
// in relay/w1/0072-review-queue/new-muslim-1.3/questions.md. They ship off: on only when the build sets
// VITE_NEW_MUSLIM_QUESTIONS=1, which waits for the coordinator's review. vite.config.ts writes the result as the literal
// __NEW_MUSLIM_QUESTIONS__, as it writes __FAST_TOMORROW_CARD__ (src/v2/home/fast-tomorrow-flag.ts). Outside a vite
// build (the unit tests) the constant is not defined and the default (off) holds.
declare const __NEW_MUSLIM_QUESTIONS__: boolean | undefined

/** The switch from the build's setting (vite.config.ts uses the same rule). */
export const newMuslimQuestionsOn = (setting: string | undefined) => setting === '1'

export const NEW_MUSLIM_QUESTIONS: boolean =
  typeof __NEW_MUSLIM_QUESTIONS__ !== 'undefined' ? __NEW_MUSLIM_QUESTIONS__ : newMuslimQuestionsOn(undefined)
