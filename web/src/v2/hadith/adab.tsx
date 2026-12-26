import { Fragment, type CSSProperties, type ReactNode } from 'react'

// Words of the Arabic that a line's end does not part (the council's sharia and type critics, 25 December 2026): «لا إله» stood
// alone at the end of a line with «إلا الله» under it, «رسول / الله» in a sacred hadith, «صلى الله / عليه وسلم», «لا شريك / له». The scholars of
// hadith asked it of whoever writes a book (Ibn as-Salah, the twenty-fifth kind). Nothing is written here: the text is the
// source's letter for letter, and each of these is one piece on its line; where the screen has no room for one (a small phone
// with large text) it wraps inside itself, as before.

const MARKS = '[\\u064B-\\u0655\\u0670\\u0640]*'
/** The letters of a word with whatever vowels the source gives them, and its hamza written or not. */
const w = (word: string) => [...word].map((c) => (c === 'إ' ? '[إا]' : c) + MARKS).join('')
const words = (s: string) => s.split(' ').map(w).join('\\s+')
const any = (...s: string[]) => `(?:${s.map(words).join('|')})`
const HOLD = new RegExp(
  [
    `[^\\s]*${any('لا إله إلا')}\\s+${any('الله', 'هو', 'أنت', 'أنا')}`,
    `[^\\s]*${any('لا شريك له')}`,
    `[^\\s]*${any('صلى الله عليه')}(?:\\s+${any('وعلى آله', 'وآله')})?\\s+${any('وسلم')}`,
    `[^\\s]*${any('رضي الله')}(?:\\s+${any('تعالى')})?\\s+${any('عن')}`,
    `[^\\s]*(?:${any('عز وجل', 'سبحانه وتعالى', 'تبارك وتعالى', 'جل وعلا', 'جل جلاله', 'عليه السلام', 'عليهم السلام', 'رحمه الله', 'رحمها الله', 'رحمهم الله')})`,
    `[^\\s]*${any('رسول', 'نبي')}\\s+${any('الله')}`,
    `[^\\s]*${any('عبد', 'عبيد')}\\s+${w('ال')}`,
    `[^\\s]+(?=\\s+ﷺ)`,
  ]
    .map((x) => `(?:${x}[^\\s]*(?:\\s+[^\\s]*ﷺ[^\\s]*)?)`)
    .join('|'),
  'g',
)
const PIECE: CSSProperties = { display: 'inline-block', maxWidth: '100%' }

/** A text with those words held together, in one box of its own (a frame that sets its text in its middle takes the whole of it as one,
 *  theme/kit/kit.css .ik-framed); the text itself where it has none. `within`: what the page draws of a stretch of it
 *  («ﷺ» in a face of its own), every letter still the text's. `role="text"`: VoiceOver on the iPhone stops at each box within a text;
 *  so it reads the whole of it at one stop, as when it was one (another engine knows the role not, and reads the words as they are). */
export function adab(text: string, within: (part: string) => ReactNode = (part) => part): ReactNode {
  const out: ReactNode[] = []
  const rest = (part: string, at: number) => out.push(<Fragment key={`r${at}`}>{within(part)}</Fragment>)
  let from = 0
  for (const m of text.matchAll(HOLD)) {
    if (m.index > from) rest(text.slice(from, m.index), from)
    out.push(
      <span key={m.index} style={PIECE}>
        {within(m[0])}
      </span>,
    )
    from = m.index + m[0].length
  }
  if (!out.length) return within(text)
  if (from < text.length) rest(text.slice(from), from)
  return <span role="text">{out}</span>
}
