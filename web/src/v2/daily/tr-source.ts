// The grade and the takhrij in the reader's language (add-on 0072-add160; CLAUDE.md §1 the first rule, §3.10): where
// HadeethEnc has the hadith's row in that language, its own `grade` and `attribution`, verbatim, shown beside the
// Arabic grade and takhrij, which stay as they are. As the hadith page does (GradeBadge's `alt`, the takhrij row's
// `hd-row-tr`): a field the row lacks, or that is the Arabic's letter for letter (HadeethEnc's Urdu and Bosnian rows give
// the Arabic grade and takhrij for some hadiths), is not shown again; no row, nothing.
// Never translated by us. Pure, so the unit tests read what the screens show (worker/test/adhkar-grade-langs-0072-add160.test.ts).

import { lineBeside, type Method2File } from '../method2/m2-model'

/** What the language row adds beside the Arabic: its grade and takhrij as HadeethEnc writes them, each or both; and,
 *  where it has neither, the reviewed method 2 line (`machine`: marked «ترجمة آلية», add-on 0072-add163 §ب). */
export type TrSource = { lang: string; grade: string | null; attribution: string | null; machine?: { grade: boolean; attribution: boolean } }

type Field = string | null | undefined
const shown = (v: Field): v is string => typeof v === 'string' && v.trim() !== ''

/** `ar`: the Arabic grade and takhrij on the screen; `tr`: the language row's (HadeethEnc), when there is one. */
export function trSource(ar: { grade: Field; attribution: Field }, tr: { lang: string; grade?: Field; attribution?: Field } | null | undefined): TrSource | null {
  if (!tr || tr.lang === 'ar') return null
  // beside the Arabic only: an Arabic field that is not on the screen has nothing to stand beside
  const grade = shown(ar.grade) && shown(tr.grade) && tr.grade.trim() !== ar.grade.trim() ? tr.grade : null
  const attribution = shown(ar.attribution) && shown(tr.attribution) && tr.attribution.trim() !== ar.attribution.trim() ? tr.attribution : null
  return grade || attribution ? { lang: tr.lang, grade, attribution } : null
}

/** «أذكار المواقف»'s file for one language (data/mawaqif-grades/<code>.json): HadeethEnc's row of each hadith there. */
export type MawaqifTrRow = { grade?: string; attribution?: string }
export type MawaqifTrFile = { lang: string; rows: Record<string, MawaqifTrRow> }

/** One hadith's row in the language's file, in the shape trSource takes (null: no row in that language). */
export const mawaqifTrOf = (file: MawaqifTrFile | null | undefined, hadith: string) => {
  const r = file?.rows[hadith]
  return file && r ? { lang: file.lang, grade: r.grade ?? null, attribution: r.attribution ?? null } : null
}

/** HadeethEnc's row first, then the reviewed method 2 line for a part it does not give (add-on 0072-add163 §ب):
 *  `human` is what trSource returned for the screen (or null), `file` the language's method 2 file, `lang` the
 *  reader's content language. Arabic, or a language still in draft (no file): what trSource gave, unchanged. */
export function withMethod2(ar: { grade: Field; attribution: Field }, human: TrSource | null, file: Method2File | null | undefined, lang: string): TrSource | null {
  // a row in another language than the reader's (never mixed with a line in the reader's): as it is
  if (!file || lang === 'ar' || (human && human.lang !== lang)) return human
  const l = lineBeside(ar, human, file, lang)
  return l ? { lang: l.lang, grade: l.grade, attribution: l.attribution, machine: l.machine } : null
}
