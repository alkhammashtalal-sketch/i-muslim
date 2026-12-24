// What «شارك كبطاقة» may pass on (all-pages-1224 §3; Talal, 24 December 2026, 14:28: «كل شيء لازم يكون على السنة
// الصحيحة المتفق عليها، لا تجيب لي أشياء ما هي ثوابت»): the Quran, and a hadith or a dhikr its own source grades sahih.
// The grade is the data's, as the page shows it beside the text: read here, never worked out (not from who narrated it,
// not from the takhrij). A hasan, a «لغيره», a verdict on the chain alone («إسناده صحيح»), a Companion's saying
// («موقوف», «وقفه», «من قول ابن عباس»), a grade with anything else written in it, or no grade: no button, and no set from
// ./decks.ts either. Nor a hadith whose text the source has incomplete (shared/incomplete-hadiths.json), nor one held
// back by its number with the reason (shared/unshared-hadiths.json).
// It asks about the new button alone: what a page shows, and the buttons that were there before it, are as they were.
import { incompleteHadith } from '../../../../shared/incomplete-hadiths'
import { unsharedHadith } from '../../../../shared/unshared-hadiths'

/** THE RULE, in one place: the grades that are shared, each whole as its source writes it. Add or take off one here. */
export const SHARED_GRADES: readonly string[] = [
  'صحيح',
  // HadeethEnc's own word for an entry of two hadiths, each of them sahih (6206, 3058)
  'صحيحان',
  // sunnah.com's «Sahih (Al-Albani)»: the grade with who gave it (Abu Dawud 1047, the Friday reminder's)
  'صحيح (الألباني)',
]

/** The grade's letters: without its marks («صَحِيحٌ») and the full stop after it («صحيح.»). Nothing else is taken off. */
const letters = (t: string | null | undefined) =>
  (t ?? '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .trim()
    .replace(/\s*\.$/, '')

/** A takhrij that says the saying is a Companion's or a Successor's: «موقوف(ًا)», «وقفه» («ووقفه», «أوقفه فلان», «والصواب
 *  وقفه»), «من قول فلان», «من قوله»; not «من قول النبي ﷺ», which is the Prophet's own. */
export const MAWQUF = /موقوف|وقفه|من\s+قول(?:ه(?!\s*(?:ﷺ|صلى|عليه))|(?!\s*(?:ه|النبي|رسول\s+الله|نبينا)))/

/** What is asked about: an ayah, or a hadith or a dhikr by HadeethEnc's number (null for a text that is not from it) and
 *  the grade and the takhrij its source gives it. */
export type ShareItem = { ayah: true } | { id: string | null; grade: string | null | undefined; attribution?: string | null }

/** Whether the item may be shared as a card. Pure. */
export function shareable(item: ShareItem): boolean {
  if ('ayah' in item) return item.ayah === true
  if (item.id && (incompleteHadith(item.id) || unsharedHadith(item.id))) return false
  return SHARED_GRADES.includes(letters(item.grade)) && !MAWQUF.test(letters(item.attribution))
}

/** The qudsi hadith of the day: by its book's grade and, where HadeethEnc has the same hadith, by HadeethEnc's too; and
 *  only with a takhrij in words, the one source line its page has (no book is named, add-on 0072-add225 §1). */
export const qudsiShareable = (item: { grade: string; takhrij: string }, he: { ar: { id: string; grade: string | null; attribution: string | null } } | null): boolean =>
  !!item.takhrij.trim() && shareable({ id: he?.ar.id ?? null, grade: item.grade, attribution: item.takhrij }) && (!he || shareable(he.ar))
