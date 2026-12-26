// A book of the creed in «حبر» (/book/<book>; no board of its own: the kit, and all-pages-1224.md §5 for a page not in its table: the
// divider), read only in a build with VITE_THEME_INK=on, and only when the reader's style is «حبر». The page's own words, letter for
// letter and in its own order (library/BookView.tsx): the book's name large under the divider, its chapters folded between hairlines,
// each chapter's name under the small star, each passage with its page in the margin, a button as it was; the passage's sheet is the
// app's (SegmentSheet.tsx). Dressed by book-ink.css.
import { useEffect, type ReactNode } from 'react'
import { bookPath, navigate } from '../../quran/route'
import type { InkAxes } from '../../v2/ink-centre'
import { InkDivider, InkMarks, InkPage, InkSettings, useWholeShell } from '../kit'
import './book-ink.css'

const BOOK_FRAMES: Record<string, InkAxes> = { '.reader-state > .btn': 'both' }

export default function BookInk({ title, children }: { title: string; children: ReactNode }) {
  useWholeShell()
  // a passage's own address (/book/<book>/<passage>): BookView.tsx goes to it as the book comes; where the book came before this page's
  // file was read, there was nothing to go to yet, so it is gone to here
  useEffect(() => {
    document.querySelector('.bki .segment.is-selected')?.scrollIntoView({ block: 'center' })
  }, [])
  return (
    <InkPage inMain title={title} testId="book-ink" className="bki" frames={BOOK_FRAMES} onBack={() => navigate(bookPath())} end={<InkSettings />}>
      <InkDivider />
      <InkMarks of=".book-chapter-title">{children}</InkMarks>
    </InkPage>
  )
}
