import { useSyncExternalStore } from 'react'
import { pageOf } from '../../v2/reading/meta'
import type { MushafData } from '../uthmani'

// Search by word (add-on 0072-add130 §1.6) in the King Fahd Complex's own Hafs text (uthmani.ts): each word of the
// Complex's file compared by its letters alone, so «الكتاب» typed in everyday spelling finds «ٱلۡكِتَٰبِ». The text
// shown is the Complex's word as it is; the comparison key is never shown. Search by root needs a roots dataset from a
// source in the fixed list (QUL's morphology; an open question for Talal), so it is not built.

/** The letters a word is compared by: no marks (vowels, sukun, shadda, small letters, pause marks), no tatweel, no
 *  alif of any form and no lone hamza (the Uthmani script writes many alifs small, which everyday spelling writes in
 *  full), hamza seats to their letters, alif maqsura and ta marbuta to ya and ha. */
export function letters(word: string): string {
  return word
    .normalize('NFC')
    .replace(/[\p{M}ـۥۦ۞۩‌‍]/gu, '')
    .replace(/[اٱأإآءٲٳ]/g, '')
    .replace(/ؤ/g, 'و')
    .replace(/[ئىی]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}]/gu, '')
}

export type Hit = { sura: number; aya: number; page: number; words: number[] }
/** Every ayah with a word whose letters contain the query's (whole words when `whole`), and those words (1-based). */
export function searchWords(data: MushafData, query: string, { whole = false, limit = 1000 } = {}): { hits: Hit[]; total: number } {
  const q = letters(query)
  const hits: Hit[] = []
  let total = 0
  if (q.length < 2) return { hits, total }
  for (const s of data.suras)
    for (const a of s.ayat) {
      const ws: number[] = []
      a.words.forEach((w, i) => {
        const l = letters(w)
        if (whole ? l === q || l === `و${q}` || l === `ف${q}` || l === `ب${q}` || l === `ل${q}` : l.includes(q)) ws.push(i + 1)
      })
      if (ws.length) {
        total += ws.length
        if (hits.length < limit) hits.push({ sura: s.sura, aya: a.aya, page: pageOf(s.sura, a.aya), words: ws })
      }
    }
  return { hits, total }
}

// The words of a result lit on its page when the person opens it (until another page is opened).
let lit: { page: number; keys: Set<string> } | null = null
const listeners = new Set<() => void>()
export function setLit(page: number, hits: Hit[]) {
  lit = { page, keys: new Set(hits.flatMap((h) => h.words.map((w) => `${h.sura}:${h.aya}:${w}`))) }
  for (const f of listeners) f()
}
const NONE = new Set<string>()
export function useLit(page: number): Set<string> {
  const v = useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    () => lit,
    () => lit,
  )
  return v && v.page === page ? v.keys : NONE
}
