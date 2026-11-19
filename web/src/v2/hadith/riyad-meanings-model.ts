// The shape of data/processed/riyad-meanings/<code>.json (Riyad al-Salihin from IslamHouse; add-ons 0072-add177 §3أ,
// 0072-add178 §2) and its credit line, apart from the screen so the tests read them without React (./riyad-meanings.tsx).
export type RiyadFile = {
  lang: string
  source: { item: number; url: string; title: string; by: string | null; file: string; version: string }
  rows: Record<string, { text: string; n: number }>
}

/** The credit line: the book's own title in its language, its translator where IslamHouse names one, and IslamHouse. */
export const riyadCredit = (f: RiyadFile) => [f.source.title, f.source.by, 'IslamHouse'].filter(Boolean).join(' · ')

/** A hadith's row by its HadeethEnc id; none when the book had no match by number and Arabic text. */
export const riyadRow = (file: RiyadFile | null, id: string) => file?.rows[id] ?? null
