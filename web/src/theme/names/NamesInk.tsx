// «هو الله», the ninety-nine names, in «حبر» (all-pages-1224.md §5: a list page with the divider under its title; the search box
// and the rows of the approved library), read only in a build with VITE_THEME_INK=on, and only when the reader's style is
// «حبر»: the page's own parts as they stand (v2/daily/names/Names.tsx: what the list is, why not the well-known one, the search,
// the names in the card's order with their numbers and their evidence, the appendix with its notes; or the book's grid where the
// server has no list; and after them all, so that the names come soon (the council's third round, 19), in what order they stand and the
// book they come from) and a name's sheet, its texts in the manuscript's frame; dressed by names-ink.css.
import type { ReactElement, ReactNode } from 'react'
import { InkDivider, InkFramed, InkMarks, InkPage, InkSearchBox } from '../kit'
import './names-ink.css'

export default function NamesInk({ title, sub, sheet, children }: { title: string; sub: string; sheet: ReactNode; children: ReactNode }) {
  const [about, search, ...list] = children as [ReactElement<{ className: string; children: ReactNode[] }>, ReactNode, ...ReactNode[]]
  const [intro, order, why, quote, source] = about.props.children
  return (
    <InkPage title={title} testId="names-ink" className="nmi">
      <InkDivider />
      <p className="nmi-sub">{sub}</p>
      <section className={about.props.className}>
        {intro}
        {why}
        {quote}
      </section>
      <InkSearchBox role="search">{(search as { props: { children: ReactNode } }).props.children}</InkSearchBox>
      <InkMarks of=".nm-appendix > h2">{list}</InkMarks>
      <div className="nmi-end">
        {order}
        {source}
      </div>
      <InkFramed of=".tool-text" className="ik-hadith is-ayah">
        {sheet}
      </InkFramed>
    </InkPage>
  )
}
