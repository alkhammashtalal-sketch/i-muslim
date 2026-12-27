// What «حبر» draws in a sheet over the reading, read only in a build with VITE_THEME_INK=on, and only when a sheet opens in that style
// (v2/in-style.tsx InSheet, which the style gives this as it starts): the sheets are the app's own in both looks (components/Sheet.tsx), dressed by sheets-ink.css.
//   - the manuscript's frame round the ayah of its panel (quran/AyahSheet.tsx; all-pages-1224.md §5 «ورقة الآية»: ج); its room round the
//     words is in the style sheet, there before the picture comes;
//   - the framed words, each in its frame's middle by its ink (CLAUDE.md §8), as the kit's are on a page (theme/kit/frames.ts).
import { useEffect } from 'react'
import type { InkAxes } from '../../v2/ink-centre'
import { watchNudge } from '../../v2/ink-nudge'
import { InkFramed } from '../kit'

const SHEET_FRAMES: Record<string, InkAxes> = {
  '.rd-chip': 'both',
  '.rd-primary': 'both',
  '.rd-secondary': 'both',
  '.rd-stepper button': 'both',
  '.rd-asbab-btn': 'both',
  '.cd-make': 'both',
  '.actions > .btn:not(.btn-quiet), .ayah-nav > .btn:not(.btn-quiet), .word-nav > .btn:not(.btn-quiet), .ms-offline > .btn:not(.btn-quiet)': 'both',
  '.word-listen': 'both',
  '.rdd-mushaf': 'y',
  '.np-tile': 'y',
  '.ms-paper': 'y',
}

export default function SheetFrames({ body }: { body: HTMLElement }) {
  useEffect(() => watchNudge(body, SHEET_FRAMES), [body])
  return <InkFramed root={body} of=".rd-ayah-box" full />
}
