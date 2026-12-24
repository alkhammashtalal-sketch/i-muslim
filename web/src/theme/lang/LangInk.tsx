// «اللغة» in «حبر» (rest/ink/ink-language.png; rest-ink.md «اللغة»; all-pages-1224.md: the small star alone), read only in a
// build with VITE_THEME_INK=on and only when the reader's style is «حبر». The page is the picker's own (v2/lang/LangPicker.tsx),
// handed here whole: the search first, the device's language and the last chosen, every language in its groups with what is
// missing in it, the tiers' and the badges' lines, the note, and a search's results, its slips and its request. What is
// drawn here is the page round it and its look: rows between hairlines, the badges as quiet words, the chosen one's tick in
// the ink's disc.
import type { ReactNode } from 'react'
import { InkMarks, InkPage } from '../kit'
import './lang-ink.css'

export default function LangInk({ title, children }: { title: string; children: ReactNode }) {
  return (
    <InkPage title={title} testId="lang-ink" className="lgi ik-edge">
      <InkMarks of=".lp-head > h2, .lp-h2" className="lgi-page">
        {children}
      </InkMarks>
    </InkPage>
  )
}
