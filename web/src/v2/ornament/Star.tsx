import { starPath } from './geometry'
import './ornament.css'

const LARGE = /* @__PURE__ */ starPath(47, 0.79)
const SMALL = /* @__PURE__ */ starPath(48, 0.7)

/** (هـ) The eight-pointed star, drawn in the page: with a `size`, the large one round a number or an icon (`now`: filled,
 *  for what is current); without, the small gold one before a section's name. Decoration only. */
export function Star({ size, now = false }: { size?: number; now?: boolean }) {
  if (size === undefined)
    return (
      <svg className="ilm ilm-star-mini" width="13" height="13" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path d={SMALL} />
        <circle cx="50" cy="50" r="13" />
      </svg>
    )
  return (
    <svg className={`ilm ilm-star-art${now ? ' is-now' : ''}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path d={LARGE} strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  )
}
