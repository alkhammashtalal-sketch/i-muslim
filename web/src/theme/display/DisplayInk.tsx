// «الخط والحجم» as a page of the reader (/quran/display, v2/reading/ReaderDisplay.tsx) in «حبر», read only in a build with
// VITE_THEME_INK=on, and only when the reader's style is «حبر». The panel is the page's own, each choice kept where it was and seen
// at once in its preview: the Mushaf's font, the Complex's mushafs with their sizes, the coloured tajweed and its key, the three
// sizes, the markers' digits, the ayah as it will be, and the way back to the app's own. Its dress is here (display-ink.css): no
// card, each part under its small star, the choices between hairlines, and the ayah in the manuscript's frame. The same panel in a
// sheet over a sura is the reader's own, and meets nothing of this.
import type { ReactNode } from 'react'
import { navigate } from '../../quran/route'
import type { InkAxes } from '../../v2/ink-centre'
import { InkFramed, InkMarks, InkPage, useWholeShell } from '../kit'
import './display-ink.css'

const DISPLAY_FRAMES: Record<string, InkAxes> = {
  '.rd-chip': 'both',
  '.rdd-reset': 'both',
}

/** Back as the page did before: to where it was opened from, else the reader. */
const back = () => (history.state?.muslimToday ? history.back() : navigate('/quran'))

export default function DisplayInk({ title, children }: { title: string; children: ReactNode }) {
  useWholeShell()
  return (
    <InkPage inMain title={title} testId="display-ink" className="di" frames={DISPLAY_FRAMES} onBack={back}>
      <InkMarks of=".rd-section-title">
        <InkFramed of=".rdd-preview-ayah">{children}</InkFramed>
      </InkMarks>
    </InkPage>
  )
}
