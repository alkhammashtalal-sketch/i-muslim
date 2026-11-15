// HadeethEnc's twins on the hadith page (decisions-1.3 #116): HadeethEnc sometimes holds one hadith twice, under two
// ids whose Arabic field is the same byte for byte (data/hadith-twins.json, built from the data by
// scripts/ingest/hadith-twins-build.mjs, never by hand). Where the reader's language has no human translation of a
// field for this id but a twin has one, the page shows the twin's (the first rule, CLAUDE.md §1: the human translation
// first), under the Arabic, attributed to HadeethEnc with the twin's own page and version: the attribution points to
// where the text is. It ranks above our «معناه», which is then not shown for that field.
// Pure, so the unit tests read what the page shows (worker/test/hadith-twins-1.3.test.ts); the language-barrier audit
// counts the same (scripts/audit/lang-barrier.mjs hadithPageClasses, `twin`).
import data from '../../../../data/hadith-twins.json'
import type { Hadith, HadithPair } from './api'

export type TwinField = 'text' | 'sharh' | 'benefits'
export type TwinGroups = Record<TwinField, string[][]>
/** The twin row shown for a field: the twin's row in the reader's language. */
export type TwinShown = Partial<Record<TwinField, Hadith>>

const GROUPS = data as unknown as TwinGroups

/** The twins of a hadith in one field (never itself), in the file's order. */
export function twinIds(id: string, field: TwinField, groups: TwinGroups = GROUPS): string[] {
  const g = groups[field]?.find((x) => x.includes(id))
  return g ? g.filter((x) => x !== id) : []
}

/** Every twin of a hadith in any field, once: the pages to read when the reader's language may need one. */
export const twinCandidates = (id: string, groups: TwinGroups = GROUPS): string[] => [...new Set((['text', 'sharh', 'benefits'] as const).flatMap((f) => twinIds(id, f, groups)))]

const filled = (s: string | null | undefined) => typeof s === 'string' && s.trim() !== ''
/** The Arabic of a field, compared byte for byte (a stale map never borrows a field whose Arabic has changed). */
const arabicOf = (h: Hadith, field: TwinField) => (field === 'text' ? (filled(h.text) ? h.text : null) : field === 'sharh' ? (filled(h.explanation) ? h.explanation : null) : h.hints?.length ? JSON.stringify(h.hints) : null)
/** Whether a language row is a human translation of the field: the text, and the explanation or the benefits. */
const humanOf = (t: Hadith | undefined, field: TwinField, content: string): t is Hadith =>
  !!t && t.lang === content && filled(t.text) && (field === 'text' || (field === 'sharh' ? filled(t.explanation) : t.hints.length > 0))

/**
 * What the page shows from a twin, per field, in the content language: `pair` this hadith (its Arabic row and its row
 * in the language, if any), `twins` the twins' pairs as read (by id). Nothing in Arabic. Where the language row is the
 * page's own (as before): the text when it has one; the explanation and benefits when it has an explanation. A twin
 * fills what is left: the text with no row; the explanation shown in Arabic; the benefits shown in Arabic, or absent
 * from a row that has an explanation and no benefits. The twin's Arabic of that field must be this hadith's, byte for
 * byte.
 */
export function twinShown(content: string, pair: HadithPair, twins: ReadonlyMap<string, HadithPair>, groups: TwinGroups = GROUPS): TwinShown {
  if (content === 'ar') return {}
  const { ar } = pair
  const tr = pair.tr && pair.tr.lang === content && filled(pair.tr.text) ? pair.tr : undefined
  const exTr = !!tr && filled(tr.explanation)
  const want: Record<TwinField, boolean> = {
    text: !tr,
    sharh: !exTr && filled(ar.explanation),
    benefits: exTr ? !tr!.hints.length && ar.hints.length > 0 : ar.hints.length > 0,
  }
  const out: TwinShown = {}
  for (const field of ['text', 'sharh', 'benefits'] as const) {
    if (!want[field]) continue
    const mine = arabicOf(ar, field)
    if (mine === null) continue
    for (const id of twinIds(ar.id, field, groups)) {
      const p = twins.get(id)
      if (p && arabicOf(p.ar, field) === mine && humanOf(p.tr, field, content)) {
        out[field] = p.tr
        break
      }
    }
  }
  return out
}
