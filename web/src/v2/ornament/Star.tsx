import type { ReactNode } from 'react'
import { starPath } from './geometry'
import './ornament.css'

const LARGE = /* @__PURE__ */ starPath(47, 0.79)
const SMALL = /* @__PURE__ */ starPath(48, 0.7)

/** (هـ) The eight-pointed star, drawn: with children, a large one round a number or an icon (`now`: filled, for what is
 *  current); without, the small gold one before a section's name. The drawing is decoration only. */
export function Star({ children, size = 52, now = false }: { children?: ReactNode; size?: number; now?: boolean }) {
  if (children === undefined)
    return (
      <svg className="ilm ilm-star-mini" width="13" height="13" viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-testid="ilm-star">
        <path d={SMALL} />
        <circle cx="50" cy="50" r="13" />
      </svg>
    )
  return (
    <span className={`ilm-star${now ? ' is-now' : ''}`} style={{ width: size, height: size }}>
      <svg className="ilm ilm-star-art" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-testid="ilm-star">
        <path d={LARGE} strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
      <span className="ilm-star-in">{children}</span>
    </span>
  )
}
