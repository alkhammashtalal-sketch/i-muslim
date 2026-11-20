// The ayah meanings hidden from display (decisions-1.3 #202 (ب)): shared/meaning-exclusions.json says which and why.
// One rule for the Worker's reads (worker/src/meaning.ts, worker/src/anylang/rich.ts) and the meanings a device already
// keeps (web/src/native/offline.ts). The Node scripts read the same JSON (scripts/index/load-translations.mjs,
// scripts/translate/check.mjs, scripts/audit/lang-barrier.mjs).
import data from './meaning-exclusions.json'

export type MeaningExclusion = { lang: string; source: string; source_key: string; version: string; sura: number; ayat: number[]; decision: string; why: string }
export const MEANING_EXCLUSIONS: readonly MeaningExclusion[] = data.entries

const byAyah = new Map<string, string>()
for (const e of MEANING_EXCLUSIONS) for (const a of e.ayat) byAyah.set(`${e.lang}|${e.sura}:${a}`, e.source_key)

/** Whether the meaning of (sura, aya) in `lang` is hidden: the entry's ayah, from its QuranEnc key (a row that names
 *  another key is another translation, and stays). */
export function meaningExcluded(lang: string, sura: number, aya: number, sourceKey?: string | null): boolean {
  const key = byAyah.get(`${lang}|${sura}:${aya}`)
  return key !== undefined && (sourceKey == null || sourceKey === key)
}
