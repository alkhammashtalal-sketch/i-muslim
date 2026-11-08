// hadith_vec, hadith, hadith_en: HadeethEnc's sahih and hasan hadiths by meaning, by Arabic keyword and by English keyword
// (reply 0048, HADITH_RETRIEVAL on): lists of their own, so the passages' lists stay as they were.
// phrase, hadith_phrase: the question's words near one another, for a partial or approximate quote (fix «phrase», reply 0071 §2.2).
// u_terms, u_phrase and their hadith lists: the search words the model gave (fix «understand», reply 0071 §2.3).
// hadith_lex: the lexicon's phrases alone in the hadiths' keyword table (fix «hadith-lex», add-on 0072-add157 §4.4).
export type Source =
  | 'vector' | 'ayah' | 'tafsir' | 'en' | 'lex' | 'hadith_vec' | 'hadith' | 'hadith_en' | 'phrase' | 'hadith_phrase'
  | 'u_terms' | 'u_phrase' | 'hadith_u_terms' | 'hadith_u_phrase' | 'hadith_lex'
export type Retrieved = {
  id: string // a displayable passage: quran:<s>:<a> | aqeedah:… | hadith:…
  score: number // RRF score
  foundBy: Partial<Record<Source, number>> // rank (1-based) in each list that found it
  vectorScore?: number // best cosine similarity among vectors mapped to this passage
}

/** A tafsir chunk or tafsir row maps back to the ayah it explains; a part of a hadith's explanation (hadithex:<id>:<n>)
 *  to its hadith. */
export function passageIdOf(id: string): string {
  if (id.startsWith('tafsir:')) {
    const [, , s, a] = id.split(':')
    return `quran:${s}:${a}`
  }
  if (id.startsWith('hadithex:')) return `hadith:${id.split(':')[1]}`
  return id
}

/** Reciprocal Rank Fusion over ranked id lists; each id keeps its best rank per list. */
export function rrf(lists: Partial<Record<Source, string[]>>, weights: Record<Source, number>, k: number): Retrieved[] {
  const acc = new Map<string, Retrieved>()
  for (const [src, ids] of Object.entries(lists) as [Source, string[]][]) {
    ids.forEach((id, i) => {
      const r = acc.get(id) ?? { id, score: 0, foundBy: {} }
      if (r.foundBy[src] === undefined) {
        r.foundBy[src] = i + 1
        r.score += (weights[src] ?? 1) / (k + i + 1)
      }
      acc.set(id, r)
    })
  }
  return [...acc.values()].sort((a, b) => b.score - a.score)
}

