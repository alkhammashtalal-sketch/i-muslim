// «كلمات القرآن» waiting for the Complex's data (B9 item 4): the words shown are one phrase of our Quran text as the
// server or the bundled mushaf gives it (getAyah), letter for letter, cut only at the ayah's own pause marks (U+06D6 to
// U+06DC): in Ar-Ra'd 17, «فَأَمَّا الزَّبَدُ فَيَذْهَبُ جُفَاءً», the board's example. No meaning is written here: the
// meanings stay locked behind WORD_MEANINGS_SOURCE until the Complex's data arrives. Pure, tested in
// worker/test/empty-premium-140.test.ts.

export const WORDS_SAMPLE = { sura: 13, aya: 17, from: 'فاما' } as const

const PAUSE = /^[ۖ-ۜ]$/
/** The letters alone: no harakat, no small marks, the hamza seats as a bare alif. */
export const bare = (w: string) =>
  w
    .replace(/[ً-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')

/** The phrase that starts with the word whose bare letters are `from`, up to the next pause mark: its words as the text
 *  writes them. Empty when the text has no such word. */
export function phraseFrom(text: string, from: string): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const at = words.findIndex((w) => bare(w) === from)
  if (at < 0) return []
  const out: string[] = []
  for (let i = at; i < words.length && !PAUSE.test(words[i]); i++) out.push(words[i])
  return out
}
