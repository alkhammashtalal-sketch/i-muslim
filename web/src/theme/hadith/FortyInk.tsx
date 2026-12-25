// «أحاديث للحفظ: من الأربعين النووية» in «حبر» (all-pages-1224.md §5: a list page with the divider under its title, its texts in
// the frame), read only in a build with VITE_THEME_INK=on, and only when the reader's style is «حبر»: the page's own two parts
// as they stand (v2/wird/Forty.tsx: the same hadiths in the same order, their grades, the review), a row each between
// hairlines, opened in place: the hadith in the manuscript's frame, its translation out of it, «أخفِ النص» and the review;
// dressed by forty-ink.css.
import type { ReactNode } from 'react'
import { InkDivider, InkFramed, InkMarks, InkPage } from '../kit'
import { FORTY_FRAMES } from './frames'
import './forty-ink.css'

export default function FortyInk({ title, children }: { title: string; children: ReactNode }) {
  return (
    <InkPage title={title} testId="forty-ink" className="fti" frames={FORTY_FRAMES}>
      <InkDivider />
      <InkMarks of=".wd-head > h2">
        <InkFramed of=".wd-forty-body > .wd-hadith-text">{children}</InkFramed>
      </InkMarks>
    </InkPage>
  )
}
