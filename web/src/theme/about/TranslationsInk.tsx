// «عن الترجمات» in «حبر» (rest-ink.md; the look of «المصادر والشكر», SourcesInk.tsx), read only in a build with VITE_THEME_INK=on,
// and only when the reader's style is «حبر»: the page's own parts as they stand (v2/sources/AboutTranslations.tsx: its lines, its
// counts, its links, «أبلغ عن خطأ»), each under its small star, their rows between hairlines, dressed by translations-ink.css.
import type { ReactNode } from 'react'
import { InkDivider, InkMarks, InkPage } from '../kit'
import './translations-ink.css'

export default function TranslationsInk({ title, children }: { title: string; children: ReactNode }) {
  return (
    <InkPage title={title} testId="translations-ink" className="tri">
      <InkDivider />
      <InkMarks of=".at-h, .sr-err > h2">{children}</InkMarks>
    </InkPage>
  )
}
