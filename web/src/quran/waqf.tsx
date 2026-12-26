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

/** A letter with what stands on it: the vowels, the small letters and the marks of the two texts (our data's and the Complex's). */
const V = '[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]*'
const letters = (...of: string[]) => of.map((c) => c + V).join('')
/** «لا إله إلا هو», and with «الله», «أنت» and «أنا», in either text: «لَا إِلَٰهَ إِلَّا», «لَآ إِلَـٰهَ إِلَّآ». */
const TAWHID = new RegExp(
  `(\\S*${[letters('ل', '[اآ]'), letters('[إٱا]', 'ل', 'ه'), letters('[إٱا]', 'ل', '[اآ]')].join('\\s+')}\\s+(?:${[letters('ه', 'و'), letters('[ٱا]', 'ل', 'ل', 'ه'), letters('[أا]', 'ن', 'ت'), letters('[أا]', 'ن', '[اآ]')].join('|')})(?!\\S*[\\u0621-\\u064A])\\S*(?: ${MARKS})*)`,
)
const PIECE: CSSProperties = { display: 'inline-block', maxWidth: '100%' }

/** An ayah quoted in a frame, its words of tawhid whole on their line too («لا إله إلا ‖ الله» stood at a line's end in a step of the new
 *  Muslim: the council's sharia critic, 25 December 2026). The Mushaf's own reading is `waqfTied`'s: no line of it moves. */
export function ayahTied(text: string): ReactNode {
  const parts = text.split(TAWHID)
  if (parts.length === 1) return waqfTied(text)
  return parts.map((p, i) => (i % 2 ? <span key={i} style={PIECE}>{waqfTied(p)}</span> : p && <Fragment key={i}>{waqfTied(p)}</Fragment>))
}
