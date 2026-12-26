// «مراجعة الحفظ», the memorised pages (/quran/hifz), in «حبر» (all-pages-1224.md §5: the divider under its title, the small star before
// a part's name; the rows of the approved library), read only in a build with VITE_THEME_INK=on, and only when the reader's
// style is «حبر»: the page's own words, pages and buttons as they stand (quran/mushaf/HifzViews.tsx HifzPlan), what is due
// today first, dressed by hifz-ink.css. `open`: with no page in it yet, the one filled button, which opens the Mushaf where the
// reader left it.
import type { ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { InkButton, InkDivider, InkMarks, InkPage, useWholeShell } from '../kit'
import './hifz-ink.css'

export default function HifzInk({ title, onBack, open, children }: { title: string; onBack: () => void; open?: () => void; children: ReactNode }) {
  const { t } = useI18n()
  // its own head, then what it says: the opening line, and that nothing is in it yet
  const [, intro, empty, ...rest] = children as ReactNode[]
  useWholeShell()
  return (
    <InkPage title={title} testId="hifz-ink" className="hzi" inMain onBack={onBack}>
      <InkDivider />
      <InkMarks of=".section-label">
        {intro}
        {empty}
        {open && (
          <InkButton className="hzi-open" onClick={open} testId="hifz-open">
            {t.readQuran}
          </InkButton>
        )}
        {rest}
      </InkMarks>
    </InkPage>
  )
}
