import { useSyncExternalStore } from 'react'
import { pageOf } from '../../v2/reading/meta'
import type { MushafData } from '../uthmani'
import { letters } from './letters'
import { ayahOfPlace, ayahOrder, decodePlaces, placeOf, rootKey, wordOfPlace, type RootsData } from './roots'

export { letters }

// Search by word (add-on 0072-add130 §1.6) in the King Fahd Complex's own Hafs text (uthmani.ts): each word of the
// Complex's file compared by its letters alone, so «الكتاب» typed in everyday spelling finds «ٱلۡكِتَٰبِ». The text
// shown is the Complex's word as it is; the comparison key is never shown. Search by root (add-on 0072-add144 §2) is an
// extra choice: searchRoot below, on the roots of roots.ts, with the same results.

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

export type RootResult = {
  /** The root found (rootKey), or null. */
  root: string | null
  hits: Hit[]
  /** Words of that root, and the ayat they are in. */
  total: number
  ayat: number
  /** When the letters typed are not a root: the roots of the Quran's words with those letters (a word typed whole),
   *  then the roots that begin with them, most frequent first; at most 12. */
  suggest: string[]
  /** Of the words found, those the two sources root differently ("s:a:w"), shown with both roots. */
  two: string[]
}

type RootIndex = { data: RootsData; places: Map<string, number[]>; byPlace: Map<number, string[]>; order: [number, number][] }
const indexes = new WeakMap<RootsData, RootIndex>()
function rootIndex(mushaf: MushafData, data: RootsData): RootIndex {
  let ix = indexes.get(data)
  if (!ix) {
    const places = new Map<string, number[]>()
    const byPlace = new Map<number, string[]>()
    for (const [root, enc] of Object.entries(data.roots)) {
      const ps = decodePlaces(enc)
      places.set(root, ps)
      for (const p of ps) byPlace.set(p, [...(byPlace.get(p) ?? []), root])
    }
    ix = { data, places, byPlace, order: ayahOrder(mushaf) }
    indexes.set(data, ix)
  }
  return ix
}

/** Every ayah with a word of the root typed («رحم», «ر ح م» or «رحِم» alike), and those words (1-based). */
export function searchRoot(mushaf: MushafData, data: RootsData, query: string, { limit = 1000 } = {}): RootResult {
  const ix = rootIndex(mushaf, data)
  const key = rootKey(query)
  const none: RootResult = { root: null, hits: [], total: 0, ayat: 0, suggest: [], two: [] }
  if (key.length < 2) return none
  const ps = ix.places.get(key)
  if (!ps) {
    const seen = new Set<string>()
    const add = (r: string) => seen.size < 12 && seen.add(r)
    // A word typed whole: the roots of the Quran's words with its letters (with «و», «ف», «ب» or «ل» before it).
    const q = letters(query)
    if (q.length >= 2)
      ix.order.forEach(([s, a], i) =>
        mushaf.suras[s - 1].ayat[a - 1].words.forEach((w, j) => {
          const l = letters(w)
          if (l === q || l === `و${q}` || l === `ف${q}` || l === `ب${q}` || l === `ل${q}`) for (const r of ix.byPlace.get(placeOf(i, j + 1)) ?? []) add(r)
        }),
      )
    ;[...ix.places.entries()]
      .filter(([r]) => r.startsWith(key))
      .sort((x, y) => y[1].length - x[1].length)
      .forEach(([r]) => add(r))
    return { ...none, suggest: [...seen] }
  }
  const hits: Hit[] = []
  const two: string[] = []
  let ayat = 0
  for (let i = 0; i < ps.length; ) {
    const ayah = ayahOfPlace(ps[i])
    const words: number[] = []
    for (; i < ps.length && ayahOfPlace(ps[i]) === ayah; i++) words.push(wordOfPlace(ps[i]))
    const [s, a] = ix.order[ayah]
    for (const w of words) if (data.two?.[`${s}:${a}:${w}`]) two.push(`${s}:${a}:${w}`)
    ayat++
    if (hits.length < limit) hits.push({ sura: s, aya: a, page: pageOf(s, a), words })
  }
  return { root: key, hits, total: ps.length, ayat, suggest: [], two }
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
