// What the ayah panel shows in the reader's language in the tafsir's place («اشرح لي بلغتي», ReviewedBox), in Talal's
// order for each language (add-on 0072-add160 §أ1; CLAUDE.md §1, the first rule):
//   1. al-Mukhtasar from QuranEnc where the language has it (unchanged since reply 0031-add14 §3);
//   2. else the footnotes of the language's QuranEnc translation of the meanings on that ayah, where the translator
//      wrote one (source ط: QuranEnc's own text, verbatim, with its translator, version and link; never edited);
//   3. the reviewed translation of al-Muyassar (command 21) stays where it was published, after the footnotes.
// Ayat with none of these keep today's display. The Arabic al-Muyassar and al-Saʿdi above stay as they are.
import type { Meaning } from '../../../shared/api'

/** The translator's footnotes on one ayah, as QuranEnc gives them with the meaning (ayah_translations.footnotes). */
export type Footnotes = { lang: string; text: string; translator: string; version: string | null; source_key: string }

/** The footnotes of a QuranEnc meaning, verbatim, or null (no QuranEnc row, no footnote, or only blanks). */
export function translatorFootnotes(meaning: Meaning | null | undefined): Footnotes | null {
  if (!meaning?.source_key || typeof meaning.footnotes !== 'string' || !meaning.footnotes.trim()) return null
  return { lang: meaning.lang, text: meaning.footnotes, translator: meaning.translator, version: meaning.version ?? null, source_key: meaning.source_key }
}

export type PlaceItem = 'mukhtasar' | 'footnotes' | 'reviewed'

/** The boxes shown, in order: al-Mukhtasar alone where it is (as before); else the footnotes, then the reviewed
 *  translation of al-Muyassar, each where there is one. */
export function tafsirPlace(has: { mukhtasar: boolean; footnotes: boolean; reviewed: boolean }): PlaceItem[] {
  if (has.mukhtasar) return ['mukhtasar']
  return [...(has.footnotes ? (['footnotes'] as const) : []), ...(has.reviewed ? (['reviewed'] as const) : [])]
}
