// A language of the 16 (englishUi) leaves the English interface only when its static pack is complete and passed the gate
// (add-on 0072-add231 §2). The list is shared/static-ui.json; the paid-pack path (isPaidWorldLang, pack.ts, ui.ts) is not touched.
import data from './static-ui.json'
import { isEnglishUi } from './world-langs'

export const STATIC_UI_COMPLETE: readonly string[] = data.complete
export const hasStaticUi = (code: unknown): boolean => typeof code === 'string' && STATIC_UI_COMPLETE.includes(code)
/** True while a language still shows English: englishUi and no complete static pack. */
export const usesEnglishUi = (code: unknown): boolean => isEnglishUi(code) && !hasStaticUi(code)
