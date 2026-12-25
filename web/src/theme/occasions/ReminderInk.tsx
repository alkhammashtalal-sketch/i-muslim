// The page an optional reminder opens (/today/reminder/friday|fastBid|fastMonThu|nameDay, v2/daily/reminders/ReminderPage.tsx) in
// «حبر» (all-pages-1224.md §6), read only in a build with VITE_THEME_INK=on, and only when the reader's style is «حبر»: the page's
// own words, hadith, grade, source, «شارك كبطاقة» and way on, as it writes them, dressed by occasions-ink.css: no card, the
// manuscript's frame round the hadith, and one filled button.
import type { ReactNode } from 'react'
import { InkFramed, InkPage } from '../kit'
import { OCCASION_FRAMES } from './frames'
import './occasions-ink.css'

export default function ReminderInk({ title, children }: { title: string; children: ReactNode }) {
  return (
    <InkPage title={title} testId="reminder-ink" className="oi" frames={OCCASION_FRAMES}>
      <InkFramed of=".tool-text" className="ik-hadith">
        {children}
      </InkFramed>
    </InkPage>
  )
}
