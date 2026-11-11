// «حالي اليوم»'s «المصدر» links (add-on 0072-add154 §١; verify.md §٢): each state opens its hadith in the app, with its
// grade and attribution as written and the al-Bukhari and Muslim numbers of its references. No text on the screen.
// From ./state-sources.json (scripts/wird/build-hadiths.mjs), checked byte for byte by worker/test/wird-0072.test.ts.
import data from './state-sources.json'

export type Tr = { hadeeth?: string; title?: string; grade: string; attribution: string }
export type SourceRef = { id: string; grade: string; attribution: string; bukhari: number | null; muslim: number | null; tr: Record<string, Tr> }
export const SOURCES = data.sources as Record<'travel' | 'ill' | 'hayd', SourceRef>

/** The reader's language's own translation from HadeethEnc, else its English; null when HadeethEnc has neither (the
 *  Arabic alone, with a line saying so). Arabic readers get none. */
export function trFor(tr: Record<string, Tr>, lang: string): { lang: string; tr: Tr } | null {
  if (lang === 'ar') return null
  if (tr[lang]) return { lang, tr: tr[lang] }
  if (tr.en) return { lang: 'en', tr: tr.en }
  return null
}
