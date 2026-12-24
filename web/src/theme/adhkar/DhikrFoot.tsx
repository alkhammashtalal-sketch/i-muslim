// The foot of a dhikr read alone, one for the reading mode (FocusInk.tsx) and a situation's page (SituationInk.tsx): near the
// thumb, «١ من ٨», then «تمّ», the one filled button, between two quiet arrows (the council of 24 Dec 2026, item 3; its second
// list, items 14 and 22: a situation had twelve dots, a small «التالي» in the page's middle, and no way back until the second).
import type { ReactNode } from 'react'
import { InkIconButton } from '../kit'

export type FootWay = { label: string; onClick: () => void; off?: boolean; testId: string }

const RIGHT = 'M9 5l7 7-7 7'
const LEFT = 'M15 5l-7 7 7 7'
const Arrow = ({ d }: { d: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
)

/** `of`: where the dhikr is among how many; `children`: the filled button; `hint`: the line under it. */
export function DhikrFoot({ of, ofId, rtl, prev, next, hint, children }: { of: string; ofId: string; rtl: boolean; prev: FootWay; next: FootWay; hint?: ReactNode; children: ReactNode }) {
  return (
    <>
      <p className="af-of" aria-live="polite" data-testid={ofId}>
        {of}
      </p>
      <div className="af-row">
        <InkIconButton label={prev.label} disabled={prev.off} onClick={prev.onClick} testId={prev.testId}>
          <Arrow d={rtl ? RIGHT : LEFT} />
        </InkIconButton>
        {children}
        <InkIconButton label={next.label} disabled={next.off} onClick={next.onClick} testId={next.testId}>
          <Arrow d={rtl ? LEFT : RIGHT} />
        </InkIconButton>
      </div>
      {hint}
    </>
  )
}
