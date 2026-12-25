// «الحديث القدسي» in «حبر» (the look of all-pages-1224/screens/hadith.png), read only in a build with VITE_THEME_INK=on, and
// only when the reader's style is «حبر»: the day's hadith, or the one a notification names, as its card shows it whole
// (v2/home/qudsi/QudsiOfDay.tsx: the same text, grade, takhrij, translation, explanation and buttons; the line for a language
// that cannot show it yet), with nothing round it, dressed by qudsi-ink.css: each text of it in the manuscript's frame, its
// translation and its explanation out of it.
import type { ReactNode } from 'react'
import { InkFramed, InkPage } from '../kit'
import { HADITH_FRAMES } from './frames'
import './qudsi-ink.css'

export default function QudsiInk({ title, children }: { title: string; children: ReactNode }) {
  return (
    <InkPage title={title} testId="qudsi-ink" className="qdi" frames={HADITH_FRAMES}>
      <InkFramed of=".qd-text" full>
        {children}
      </InkFramed>
    </InkPage>
  )
}
