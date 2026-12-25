// A translation's footnote marks, «[1]» (QuranEnc writes them inside the text): shown where its footnotes stand under it, and taken
// off where they do not: a share card with no footnotes in the source (v2/cards/decks.ts, add-on 0072-add115 §3), the suras of the
// adhkar (v2/daily/adhkar/QuranBox.tsx), whose reader finds the footnotes in the ayah's own panel. Nothing else of the text is touched.
export const FOOTNOTE_MARK = /\[\d+\]/
/** Every mark, with the space before it. */
const MARKS = /\s*\[\d+\]/g
/** A mark before a comma or a stop, with the spaces about it: «چاہے[1] ،» becomes «چاہے،». */
const BEFORE_STOP = /\s*\[\d+\]\s*(?=[،,.۔])/g
export const withoutMarks = (text: string) => text.replace(BEFORE_STOP, '').replace(MARKS, '')
