// The shape of data/hisn-meanings/<code>.json and the credit line (decision 15 of 1.3), apart from the screen so the
// tests read them without React (web/src/v2/daily/adhkar/hisn.tsx shows them).
export type HisnFile = {
  lang: string
  /** `site`: the edition is not IslamHouse's (Talal, 1 Dec 2026 10:33: binwahaf.com, the author's own site) */
  source: { item: number; url: string; title: string; by: string | null; file: string; version: string; site?: string }
  rows: Record<string, { text: string; hisn?: number }>
}

/** The credit line: the book, its translator or publisher where IslamHouse names one, and IslamHouse (or the site the
 *  edition is from, binwahaf.com). */
export const hisnCredit = (book: string, by: string | null, site = 'IslamHouse') => [book, by, site].filter(Boolean).join(' · ')

/** A dhikr's row: `k` its key («part:id», «id», «mq:<situation>-<index>»); none when the book had no confident match. */
export const hisnRow = (file: HisnFile | null, k: string) => file?.rows[k] ?? null
