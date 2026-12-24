// The first letter of a reciter who has no photo (v2/reading/ReciterAvatar.tsx draws it by CSS, data-initial), in the middle
// of its circle by its own ink (CLAUDE.md §8 «التوسيط البصري»): «خ», «ش» and «ع» hang far under their line and stood low. A
// letter drawn by CSS is not in the kit's watch (v2/ink-nudge.ts), so its place is read here from the font itself, once for
// each letter and at a hundred pixels, and written in its own ems (--ini-x, --ini-y; ink-components.css moves it by them).
// Where the engine does not give a font's own ascent (Chrome before 87) the letter stays as it was.
import { useLayoutEffect } from 'react'
import { afterFonts, canvas } from '../../v2/ink-centre'

const SIZE = 100
const places = new Map<string, [x: string, y: string]>()
function placeOf(letter: string, e: Element): [string, string] | null {
  const g = canvas()
  if (!g) return null
  const cs = getComputedStyle(e)
  const font = `${cs.fontStyle} ${cs.fontWeight} ${SIZE}px ${cs.fontFamily}`
  const key = `${font} ${letter}`
  const had = places.get(key)
  if (had) return had
  g.font = font
  g.direction = 'ltr'
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  const m = g.measureText(letter)
  const y = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent - (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent)) / 2 / SIZE
  const x = (m.width - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft)) / 2 / SIZE
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  const at: [string, string] = [`${x.toFixed(3)}em`, `${y.toFixed(3)}em`]
  places.set(key, at)
  return at
}

export function placeInitials(root: ParentNode = document) {
  for (const e of root.querySelectorAll<HTMLElement>('.rd-avatar[data-initial]')) {
    const at = placeOf(e.dataset.initial!, e)
    if (!at || e.style.getPropertyValue('--ini-y') === at[1]) continue
    e.style.setProperty('--ini-x', at[0])
    e.style.setProperty('--ini-y', at[1])
  }
}

/** For a page whose rows come and go (a search, a list opened): after each of its drawings, and once its fonts are in. */
export function useInitials() {
  useLayoutEffect(() => {
    placeInitials()
  })
  useLayoutEffect(() => {
    if (document.fonts?.status === 'loaded') return
    afterFonts(() => {
      places.clear()
      placeInitials()
    })
  }, [])
}
