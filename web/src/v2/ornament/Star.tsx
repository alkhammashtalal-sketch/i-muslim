import { starPath } from './geometry'
import './ornament.css'

/** The star of two squares, one turned on the other: the inner points at cos 45° ÷ cos 22.5° of the outer, so the sides run
 *  straight through and every point is a right angle (as «الأثر» and the cards' khatam draw it). By eye it had been 0.79 large
 *  and 0.7 small, and the small one, with a hole in its middle, was read as the settings' cog (the council of 24 Dec 2026,
 *  second list, item 4). */
const KHATAM = 0.7654
const LARGE = /* @__PURE__ */ starPath(47, KHATAM)
const SMALL = /* @__PURE__ */ starPath(48, KHATAM)

/** (هـ) The eight-pointed star, drawn in the page: with a `size`, the large one round a number or an icon (`now`: filled,
 *  for what is current); without, the small gold one before a section's name. Decoration only. */
export function Star({ size, now = false }: { size?: number; now?: boolean }) {
  if (size === undefined)
    return (
      <svg className="ilm ilm-star-mini" width="13" height="13" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path d={SMALL} />
      </svg>
    )
  return (
    <svg className={`ilm ilm-star-art${now ? ' is-now' : ''}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path d={LARGE} strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  )
}
