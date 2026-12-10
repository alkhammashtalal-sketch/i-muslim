// A language of the 16 (englishUi) leaves the English interface only when its static pack is complete and passed the gate
// (add-on 0072-add231 §2). The list is shared/static-ui.json; the paid-pack path (isPaidWorldLang, pack.ts, ui.ts) is not touched.
//
// 1.4.0, option (b) (Talal, 10 Dec 2026): the nine languages aa dag kbd nqo yao mos luy ilp mdh may also leave English with a PARTIAL
// DRAFT machine pack of interface strings alone (`draftMt` in static-ui.json: «draft-mt»). Such a language is exempt from the
// completeness rule and from the back-translation / quality gate, which every other language keeps (explicitly, and only these),
// and shows the label «ترجمة آلية — تحتاج مراجعة» wherever its pack is used (DraftMtNote). Never an ayah, a hadith, a dhikr, a
// tafsir or a sharh: those stay Arabic with the human translation, as before. nqo has no pack (no reliable N'Ko wording): it keeps English.
import data from './static-ui.json'
import { isEnglishUi } from './world-langs'

export const STATIC_UI_COMPLETE: readonly string[] = data.complete
/** The draft-mt languages (partial machine packs, labelled for review). */
export const DRAFT_MT: readonly string[] = data.draftMt
export const isDraftMt = (code: unknown): boolean => typeof code === 'string' && DRAFT_MT.includes(code)
export const hasStaticUi = (code: unknown): boolean => typeof code === 'string' && (STATIC_UI_COMPLETE.includes(code) || DRAFT_MT.includes(code))
/** True while a language still shows English: englishUi and no static pack. */
export const usesEnglishUi = (code: unknown): boolean => isEnglishUi(code) && !hasStaticUi(code)

/** «Machine translation — needs review» in the language's own words, with the Arabic beside it in the app (draftMtLabel).
 *  A first machine draft of its own, to be corrected by a native reader. */
export const DRAFT_MT_OWN: Readonly<Record<string, string>> = {
  aa: 'Makiinal tarjuma — gexsa ugutaah',
  dag: 'Mashin tarjuma — sɔɣisira bi',
  kbd: 'Машинэкӏэ зэдзэкӏа — зэплъыжын хуейщ',
  yao: 'Ciwalasyo ca makina — cikusosekwa kuŋanilwa',
  mos: 'Mashin tarjuma — a nong tɩ b gɛs-a la',
  luy: 'Okhuvula khwa mashine — khusinjire okhwongela okhulola',
  ilp: 'Salin a makina — kinawaliyan i pagsusuri',
  mdh: 'Terjemah sa makina — kinawaliyan i pagsusuri',
}
export const DRAFT_MT_AR = 'ترجمة آلية — تحتاج مراجعة'
/** The two parts of the label (own words, Arabic), null for a language that is not draft-mt. */
export const draftMtParts = (code: unknown): { own: string; ar: string } | null => (typeof code === 'string' && isDraftMt(code) ? { own: DRAFT_MT_OWN[code] ?? 'Machine translation — needs review', ar: DRAFT_MT_AR } : null)
