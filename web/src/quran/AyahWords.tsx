import type { KeyboardEvent, ReactNode } from 'react'
import { useI18n } from '../i18n'
import { fmt, numFmt } from './format'
import type { Span } from './tajweed'
import { TajweedWord } from './WordSheet'
import { ONE_LINE, isWaqf } from './waqf'
import { WORD } from './word-strings'

type Token = { text: string; w: number | null }

/** The tokens of a text split at its spaces, the spaces kept, so the text is drawn exactly as stored. */
function split(text: string, map: (i: number) => number | null): (Token | string)[] {
  let k = 0
  return text.split(/( +)/).map((part) => (/^ +$/.test(part) || part === '' ? part : { text: part, w: map(k++) }))
}

/** The ayah of the ayah sheet with each word its own element (add-on 0072-add66 §1 and §4): touching one opens its word
 *  sheet, and VoiceOver reads each as «الكلمة ٣ من ٧» rather than reading the ayah with a machine voice. The marker
 *  stays on the line of the last word (AyahEnd); every space is a node of its own, that after «۞» too (AyahEnd says why:
 *  the iPhone's justified lines). Two forms:
 *   - the reading text (أ), as today, each word tied to its Complex word by align.ts (`map`; a word with none, or a
 *     waqf mark standing alone, is plain text);
 *   - the Complex's Uthmanic words coloured by tajweed («التجويد الملوّن» on), `words` and `spans`. */
export function AyahWords({
  text,
  map,
  words,
  spans,
  hizb,
  total: count,
  onWord,
  children,
}: {
  text?: string
  map?: (number | null)[]
  words?: string[]
  spans?: Span[] | null
  hizb?: boolean
  /** The Complex's words in the ayah, for «الكلمة ٣ من ٧» (the reading's words may tie to fewer). */
  total?: number
  onWord?: (w: number) => void
  children: ReactNode
}) {
  const { lang } = useI18n()
  const s = WORD[lang]
  const num = numFmt(lang)
  const total = words?.length ?? count ?? (map ? Math.max(-1, ...map.map((x) => x ?? -1)) + 1 : 0)
  const tokens: (Token | string)[] = words ? words.flatMap((w, i) => (i ? [' ', { text: w, w: i }] : [{ text: w, w: i }])) : split((text ?? '').trimEnd(), (k) => map?.[k] ?? null)
  const word = (t: Token, key: number) => {
    const body = words ? <TajweedWord word={t.text} spans={spans} w={t.w!} /> : t.text
    if (t.w === null || !onWord)
      return (
        <span key={key} aria-hidden="true">
          {body}
        </span>
      )
    const open = () => onWord(t.w!)
    return (
      <span
        key={key}
        role="button"
        tabIndex={0}
        className="ayw"
        data-w={t.w}
        aria-label={fmt(s.wordLabel, { n: num(t.w + 1), m: num(total) })}
        onClick={(e) => {
          e.stopPropagation()
          open()
        }}
        onKeyDown={(e: KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            open()
          }
        }}
      >
        {body}
      </span>
    )
  }
  const draw = (t: Token | string, i: number) => (typeof t === 'string' ? t : word(t, i))
  // a word and the pause marks after it, each with its space, never part at a line's end (waqf.tsx)
  const mark = (i: number) => typeof tokens[i] === 'object' && isWaqf((tokens[i] as Token).text)
  const pieces: { from: number; to: number }[] = []
  for (let i = 0; i < tokens.length; i++) {
    const from = i
    while (typeof tokens[from] === 'object' && typeof tokens[i + 1] === 'string' && mark(i + 2)) i += 2
    pieces.push({ from, to: i + 1 })
  }
  while (pieces.length && typeof tokens[pieces[pieces.length - 1].from] === 'string') pieces.pop()
  const end = pieces.pop()
  return (
    <>
      {hizb && <span aria-hidden="true">۞</span>}
      {hizb && ' '}
      {pieces.map(({ from, to }) =>
        to - from === 1 ? (
          draw(tokens[from], from)
        ) : (
          <span key={from} style={ONE_LINE}>
            {tokens.slice(from, to).map((t, k) => draw(t, from + k))}
          </span>
        ),
      )}
      <span className="ayah-end">
        {end && tokens.slice(end.from, end.to).map((t, k) => draw(t, end.from + k))}
        {' '}
        {children}
      </span>
    </>
  )
}
