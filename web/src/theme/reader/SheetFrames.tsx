// The manuscript's frame round the ayah of a panel over the reading in «حبر» (all-pages-1224.md §5 «ورقة الآية»: ج), read only in a build
// with VITE_THEME_INK=on, and only when a sheet opens in that style (v2/ink-parts.tsx SheetBody). The panel is the app's own in both
// styles (quran/AyahSheet.tsx); the frame's room round the words is in sheets-ink.css, there before the picture comes.
import { InkFramed } from '../kit'

export default function SheetFrames({ body }: { body: HTMLElement }) {
  return <InkFramed root={body} of=".rd-ayah-box" full />
}
