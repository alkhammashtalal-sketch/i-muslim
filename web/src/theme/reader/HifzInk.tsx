// «خطتي» of the memorised pages (/quran/hifz) in «حبر» (all-pages-1224.md §5: the divider under its title, the small star before
// a part's name; the rows of the approved library), read only in a build with VITE_THEME_INK=on, and only when the reader's
// style is «حبر»: the page's own words, pages and buttons as they stand (quran/mushaf/HifzViews.tsx HifzPlan), what is due
// today first, dressed by hifz-ink.css.
import type { ReactNode } from 'react'
import { InkDivider, InkMarks, InkPage, useWholeShell } from '../kit'
import './hifz-ink.css'

export default function HifzInk({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  useWholeShell()
  return (
    <InkPage title={title} testId="hifz-ink" className="hzi" inMain onBack={onBack}>
      <InkDivider />
      <InkMarks of=".section-label">{(children as ReactNode[]).slice(1)}</InkMarks>
    </InkPage>
  )
}
