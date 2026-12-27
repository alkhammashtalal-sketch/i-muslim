// «المصادر والشكر» in «حبر» (rest-ink.md «عن التطبيق والمصادر»: in the same way, each source a row with its arrow and the
// date of its check; all-pages-1224.md: the headpiece and the divider), read only in a build with VITE_THEME_INK=on and only
// when the reader's style is «حبر». The page is its own (v2/sources/Sources.tsx), handed here whole, word for word: its
// opening in the headpiece, then its rows, its groups, what it follows, «وجدت خطأ؟», the fonts' line, the du'a and its sheets.
import type { ReactNode } from 'react'
import { SOURCES_INK } from '../../v2/ink-frames-rules8'
import { InkDivider, InkHeadpiece, InkMarks, InkPage } from '../kit'
import { tied } from './tied'
import './sources-ink.css'

export default function SourcesInk({ title, children }: { title: string; children: ReactNode }) {
  const all = children as ReactNode[]
  return (
    // (the rows centred by the page's own watch: Sources.tsx watches from the opening's place, which here is the headpiece alone)
    <InkPage title={title} testId="sources-ink" className="sri" frames={SOURCES_INK}>
      <InkHeadpiece>
        <div className="ik-opening">{tied(all[0])}</div>
      </InkHeadpiece>
      <InkDivider />
      <InkMarks of=".sr-group-h > h2, .sr-follow h2, .sr-err > h2" className="sri-page">
        {all.slice(1)}
      </InkMarks>
    </InkPage>
  )
}
