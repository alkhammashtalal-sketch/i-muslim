// «جلسة خمس دقائق» in «حبر» (the look of the approved plan, goals/ink/ink-1-plan-today.png), read only in a build with
// VITE_THEME_INK=on, and only when the reader's style is «حبر»: the page's own hadith, steps and button as they stand
// (v2/wird/FiveMinutes.tsx), the hadith's words in the manuscript's frame, the three steps rows between hairlines, «ابدأ» the
// one filled button; dressed by five-ink.css.
import type { ReactNode } from 'react'
import { InkFramed, InkPage } from '../kit'
import { PLAN_FRAMES } from './frames'
import './quote-ink.css'
import './five-ink.css'

export default function FiveInk({ title, children }: { title: string; children: ReactNode }) {
  return (
    <InkPage title={title} testId="five-ink" className="fvi wqi" frames={PLAN_FRAMES}>
      <InkFramed of=".wd-hadith > .wd-hadith-text">{children}</InkFramed>
    </InkPage>
  )
}
