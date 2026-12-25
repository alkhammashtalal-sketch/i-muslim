// A name of «هو الله» in «حبر» (all-pages-1224.md §5: «ميداليتها المعتمدة»), read only in a build with VITE_THEME_INK=on, and
// only when the reader's style is «حبر»: the name's own card open whole, as it stands (v2/daily/names/NameCard.tsx: every
// section, text, source and button of it, its turn by the finger, its sheets), on the page itself: its approved medallion with
// the name in its disc, in a gold line; its sections under the small star, the ayat and the hadiths in the manuscript's frame,
// the scholars' words and the tafsir between hairlines; dressed by name-ink.css.
import { useEffect, useRef, type ReactNode } from 'react'
import { InkFramed, InkPage } from '../kit'
import { NAME_FRAMES } from './frames'
import './name-ink.css'

/** `at`: the name shown; the one turned to is read from its first word. */
export default function NameInk({ title, at, children }: { title: string; at: string; children: ReactNode }) {
  const stage = useRef<HTMLElement>(null)
  useEffect(() => {
    stage.current?.scrollTo(0, 0)
  }, [at])
  return (
    <InkPage title={title} testId="name-ink" className="nci" frames={NAME_FRAMES} stageRef={stage}>
      <InkFramed of=".nc-item > .ma, .nd-ayah, .tool-text" className="ik-hadith">
        {children}
      </InkFramed>
    </InkPage>
  )
}
