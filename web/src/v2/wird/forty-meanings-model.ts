// The shape of data/processed/forty-meanings/<code>.json and its credit line (add-ons 0072-add177 §3أ, 0072-add178 §2), apart
// from the screen so the tests read them without React (./forty-meanings.tsx shows them).
export type FortyFile = {
  lang: string
  source: { item: number; url: string; title: string; by: string | null; file: string; version: string }
  rows: Record<string, { text: string; n: number }>
}

/** The credit line: the book's own title in its language, its translator where IslamHouse names one, and IslamHouse. */
export const fortyCredit = (f: FortyFile) => [f.source.title, f.source.by, 'IslamHouse'].filter(Boolean).join(' · ')

/** A hadith's row by its HadeethEnc id; none when the book had no match by number and Arabic text. */
export const fortyRow = (file: FortyFile | null, id: string) => file?.rows[id] ?? null
