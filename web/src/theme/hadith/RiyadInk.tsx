// «رياض الصالحين» as a book in «حبر», its index and a chapter of it (all-pages-1224.md §5: a list page with the divider under its
// title; the look of the approved library and of screens/hadith.png), read only in a build with VITE_THEME_INK=on, and only
// when the reader's style is «حبر»: the book's own screen as it stands (v2/riyad/RiyadBook.tsx: its words, its texts, its links),
// between hairlines, dressed by riyad-ink.css.
//   - the index: the book and its author, what it is and where its text and its translation come from; the author's
//     introduction, opened in place; the books of it by name, their chapters in rows, each to its own page;
//   - a chapter: its book, its number, its name, its opening ayat; its hadiths, each in the manuscript's frame with its grade
//     and its translation out of it, «شارك كبطاقة» and HadeethEnc's page; at its end the chapter before, the index, the next.
// The index is found where it was left, on the way back from a chapter; a chapter from its first word.
import { useLayoutEffect, useRef, type ReactNode, type UIEvent } from 'react'
import { InkDivider, InkFramed, InkMarks, InkPage } from '../kit'
import { HADITH_FRAMES } from './frames'
import './riyad-ink.css'

/** `bab`: the chapter shown, or null for the index. */
export default function RiyadInk({ title, bab, children }: { title: string; bab: number | null; children: ReactNode }) {
  const stage = useRef<HTMLElement>(null)
  const index = useRef(0)
  const was = useRef(bab)
  useLayoutEffect(() => {
    const el = stage.current
    if (!el || was.current === bab) return
    was.current = bab
    el.scrollTo(0, bab ? 0 : index.current)
  }, [bab])
  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    if (was.current === null && e.target === e.currentTarget) index.current = e.currentTarget.scrollTop
  }
  return (
    <InkPage title={title} testId="riyad-ink" className="ryi" frames={HADITH_FRAMES} stageRef={stage} stage={{ onScroll }}>
      {!bab && <InkDivider />}
      <InkMarks of=".ry-kitab-card > h2, .ry-day > h2">
        <InkFramed of=".ry-text:not([data-weak])">{children}</InkFramed>
      </InkMarks>
    </InkPage>
  )
}
