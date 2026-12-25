// «تحقّق بنفسك» in «حبر» (/verify, on the web alone; no board of its own: the kit, and all-pages-1224.md §5 for a page not in its table:
// the divider), read only in a build with VITE_THEME_INK=on, and only when the reader's style is «حبر». The page's own words, numbers
// and links as they stand (verify/Verify.tsx), its title in the head; each case under the small star between hairlines, what it says
// in words and no badge, «جرّبها الآن» its one button; the comparisons in their tables. Dressed by verify-ink.css.
import type { ReactElement, ReactNode } from 'react'
import type { InkAxes } from '../../v2/ink-centre'
import { InkDivider, InkMarks, InkPage, InkSettings, useWholeShell } from '../kit'
import './verify-ink.css'

const VERIFY_FRAMES: Record<string, InkAxes> = { '.verify-try': 'both' }

/** `children`: the ornate page's, in its order: its head (whose first is the title), the cases, an ornament, the comparisons and the
 *  reports. */
export default function VerifyInk({ title, children }: { title: string; children: ReactNode }) {
  useWholeShell()
  const [head, cases, , ...rest] = children as ReactNode[]
  const [, ...opening] = (head as ReactElement<{ children: ReactNode[] }>).props.children
  return (
    <InkPage title={title} testId="verify-ink" className="vfi" frames={VERIFY_FRAMES} end={<InkSettings />}>
      <InkDivider />
      <div className="vfi-head">{opening}</div>
      <InkMarks of=".cartouche-name, section > h2">
        {cases}
        {rest}
      </InkMarks>
    </InkPage>
  )
}
