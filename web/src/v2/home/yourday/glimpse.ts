// The glimpse on a folded card of «يومك» (add-on 0072-add177 §0, Talal 15 November 20:44): the first words of a text
// the card already shows (the ayah, the hadith), whole words only, never cut inside one, with an ellipsis when words
// are left out. The text itself is never changed: the glimpse is its beginning, letter for letter. Pure (tested in
// worker/test/daily-short-0072-add177.test.ts).

/** The letters counted against the limit: the Arabic marks (tashkeel, Quranic signs) and the tatweel take no room. */
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g
export const visibleLength = (s: string) => s.replace(MARKS, '').length

export const ELLIPSIS = '…'

/** The first whole words of `text` within `max` visible letters (one word at least, however long), and «…» when
 *  words are left out. Whitespace inside is kept as it is between the words taken. */
export function glimpse(text: string, max = 26): string {
  const t = text.trim()
  if (!t) return ''
  const words = t.split(/(\s+)/)
  let out = ''
  for (let k = 0; k < words.length; k += 2) {
    const next = out + (k ? words[k - 1] : '') + words[k]
    if (k && visibleLength(next) > max) return `${out.replace(/[\s،,.:;؛]+$/u, '')}${ELLIPSIS}`
    out = next
  }
  return out
}

/** The glimpse's room beside a title on the one line of a folded card (390 px and 375 px at the default text size):
 *  about thirty letters for the two together, the title's own counted a little wider (the interface face, bold). */
export const glimpseRoom = (title: string) => Math.max(8, 30 - Math.round(visibleLength(title) * 1.1))
