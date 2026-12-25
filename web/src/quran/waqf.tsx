import { Fragment, type CSSProperties, type ReactNode } from 'react'

// A pause mark of the Mushaf stays on the line of its word. The King Saud University text writes it after a space of its own
// («الْقَيُّومُ ۚ لَا»), where a line may break: 14 of al-Baqara's 460 marks opened a line of the reading at one width, away from
// the word they stop at (the council's sharia critic, 25 December 2026, and the sign of a prostration the same). Nothing is
// written here: the letters, the marks and the spaces are the stored text's, one by one. How high they stand is the font's
// (scripts/glyphs/amiri-waqf.py).

/** The marks that end a word: ۖ ۗ ۘ ۙ ۚ ۛ and ۜ, and the sign of a prostration ۩. */
const MARKS = '[\\u06D6-\\u06DC\\u06E9]+'
const ALONE = new RegExp(`^${MARKS}$`)
/** A token that is such a mark, standing alone. */
export const isWaqf = (token: string): boolean => ALONE.test(token)
/** A word and the marks after it. */
const TIED = new RegExp(`(\\S+(?: ${MARKS})+)`)
export const ONE_LINE: CSSProperties = { whiteSpace: 'nowrap' }

/** Where an ayah's last word begins, with the marks after it («يَسْجُدُونَ ۩»); 0 for an ayah of one word. */
export function lastWordAt(text: string): number {
  let i = text.lastIndexOf(' ')
  while (i > 0 && isWaqf(text.slice(i + 1).split(' ')[0])) i = text.lastIndexOf(' ', i - 1)
  return i + 1
}

/** The text with each word that a mark follows kept whole on one line. A space between two pieces is a node of its own, as
 *  AyahEnd's: the iPhone gives no width in a justified line to a space that ends its first piece. */
export function waqfTied(text: string): ReactNode {
  const parts = text.split(TIED)
  if (parts.length === 1) return text
  return parts.map((p, i) => {
    if (i % 2)
      return (
        <span key={i} style={ONE_LINE}>
          {p}
        </span>
      )
    const body = p.trim()
    return (
      <Fragment key={i}>
        {p.startsWith(' ') && ' '}
        {body}
        {body && p.endsWith(' ') && ' '}
      </Fragment>
    )
  })
}
