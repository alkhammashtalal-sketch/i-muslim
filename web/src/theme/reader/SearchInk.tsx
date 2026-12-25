// «البحث في القرآن» in «حبر» (all-pages-1224.md §5; the approved library's search box and rows), read only in a build with
// VITE_THEME_INK=on, and only when the reader's style is «حبر»: the page's own two ways of searching, its box, its counts, its
// results and the line of their source as they stand (quran/mushaf/SearchPage.tsx), the ayat in the Complex's Hafs font with the
// words found marked, a row each between hairlines, dressed by search-ink.css.
import type { ReactNode } from 'react'
import { InkPage, InkSearchBox, useWholeShell } from '../kit'
import './search-ink.css'

export default function SearchInk({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  useWholeShell()
  const [, ways, box, ...found] = children as ReactNode[]
  // the page's own box is a pill with its glass: here its field alone, in the kit's
  const field = (box as { props: { children: ReactNode[] } }).props.children[1]
  return (
    <InkPage title={title} testId="search-ink" className="sqi" inMain onBack={onBack}>
      {ways}
      <InkSearchBox role="search">{field}</InkSearchBox>
      {found}
    </InkPage>
  )
}
