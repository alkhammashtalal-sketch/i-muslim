import type { Meaning, SourceReportKind } from '../../../../shared/api'

// From place.ts (which re-exports both), so the home page's name card reads it without the sources' registry (add-on
// 0072-add160 §ب12).

/** A source and its version, as a report names them. */
export type ReportSource = { source: string; version?: string }

/** The source of an ayah's meaning in the reader's language, when it is not the ayah's own (KSU): QuranEnc's
 *  translation, with its version. The Ayat archive's Bengali and Malay and Sahih International are KSU's. */
export function meaningSource(meaning: Meaning | null | undefined): Partial<Record<SourceReportKind, ReportSource>> | undefined {
  if (!meaning?.source_key) return undefined
  return { translation: { source: 'quranenc', ...(meaning.version ? { version: meaning.version } : {}) } }
}
