// A leather spine of «الكتب»'s shelves and of a book's sheet (relay/w1/topics/library-premium.md B13, add-on 23:25): the
// board's three pieces (the head's ornament, the title's panel stretched by border-image so the ornaments never stretch,
// the tail's ornament; art/, library-premium.css) and the title in gold leaf down the panel.
import type { CSSProperties } from 'react'
import type { Spine } from './shelf-model'

const RTL = new Set(['ar', 'ur', 'fa', 'ps', 'ku', 'ug', 'sd'])
export const dirOf = (l: string) => (RTL.has(l) ? 'rtl' : 'ltr')

/** A spine's three pieces and its title (the board's 3-piece spine: the head's ornament, the title's panel stretched by
 *  border-image, the tail's ornament), as the shelf and the sheet draw it; decoration but for the title's words. */
export function SpineArt({ s }: { s: Spine }) {
  return (
    <>
      {s.ribbon && <i className="lbp-rib" aria-hidden="true" data-testid="lbp-ribbon" />}
      <span className="lbp-cap lbp-cap-t" aria-hidden="true" />
      <span className="lbp-pn">
        <span className={`lbp-spt${s.lines > 1 ? ' is-more' : ''}`}>
          <span lang={s.textLang} dir={dirOf(s.textLang)}>
            {s.text}
          </span>
        </span>
      </span>
      <span className="lbp-cap lbp-cap-b" aria-hidden="true" />
    </>
  )
}

export const spineStyle = (s: Spine, k = 1) => ({ '--w': `${s.w}px`, '--h': `${s.h}px`, '--f': `${s.size}px`, '--k': k }) as CSSProperties
