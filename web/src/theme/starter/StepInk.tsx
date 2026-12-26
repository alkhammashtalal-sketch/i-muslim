// A step of the starting path in «حبر» (/start/<step>; no board of its own: the kit, and all-pages-1224.md §5 for a page not in its
// table: the divider), read only in a build with VITE_THEME_INK=on, and only when the reader's style is «حبر». The page's own words and
// controls as they stand (starter/StarterStep.tsx): its question large with «اسأل هذا السؤال» the one filled button, the step's
// lesson, «قصص من السنة» in rows between hairlines, «أنهيت هذه الخطوة»; the previous and the next step held at the foot, near the
// thumb, as in «المسلم الجديد» (its §4 1). Dressed by step-ink.css.
import type { ReactElement, ReactNode } from 'react'
import type { InkAxes } from '../../v2/ink-centre'
import { InkDivider, InkMarks, InkPage } from '../kit'
import './step-ink.css'

const STEP_FRAMES: Record<string, InkAxes> = {
  '.dt-btn': 'both',
  '.ss-num': 'both',
  '.ss-pn > a': 'both',
}

/** `children`: the ornate page's, in its order: where the step stands, its question, its stories (or none), its end. */
export default function StepInk({ title, children }: { title: string; children: ReactNode }) {
  const [where, ask, stories, end] = children as ReactNode[]
  const [done, steps] = (end as ReactElement<{ children: ReactNode[] }>).props.children
  return (
    <InkPage title={title} testId="starter-ink" className="ssi" frames={STEP_FRAMES} foot={steps}>
      <InkDivider />
      {where}
      {ask}
      <InkMarks of=".ss-stories-h">{stories}</InkMarks>
      {done}
    </InkPage>
  )
}
