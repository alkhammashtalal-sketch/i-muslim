// The four directions and the qibla as marks, not words (Talal, 4 November): north a slim eight-point star, the
// strongest; east, south and west the same small diamond; the qibla a small cube at the end of its gold shaft, a
// different shape and weight. Each at its true direction for the view (option 3 the map, east on the right; options 1
// and 2 overhead, east on the left), each on a soft band of its own so it stands 3:1 or more against every pixel of its
// box (WCAG 1.4.11), and each named for screen readers.
import type { SkyText } from './strings'
import { deviceStorage } from '../../../storage/device'

export type MarkPts = { n: [number, number]; s: [number, number]; e: [number, number]; w: [number, number]; q: [number, number] }
/** «القبلة» beside the cube, or the cube alone (two versions for Talal; with the word by default). */
export type QiblaVariant = 'word' | 'symbol'
export const QIBLA_VARIANT: QiblaVariant = 'word'
/** For the comparison on a device: «sky-qibla-variant.v1» = "symbol" shows the cube alone. */
export function qiblaVariant(): QiblaVariant {
  try {
    return deviceStorage.getItem('sky-qibla-variant.v1') === 'symbol' ? 'symbol' : QIBLA_VARIANT
  } catch {
    return QIBLA_VARIANT
  }
}

const Star = () => (
  <svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true" focusable="false">
    <path d="M0-7.5 1.5-3.6 5.3-5.3 3.6-1.5 7.5 0 3.6 1.5 5.3 5.3 1.5 3.6 0 7.5-1.5 3.6-5.3 5.3-3.6 1.5-7.5 0-3.6-1.5-5.3-5.3-1.5-3.6Z" fill="currentColor" />
    <circle r="1.4" fill="var(--lb)" />
  </svg>
)
const Diamond = () => (
  <svg width="9" height="9" viewBox="-4.5 -4.5 9 9" aria-hidden="true" focusable="false">
    <path d="M0-4 4 0 0 4-4 0Z" fill="currentColor" />
  </svg>
)
const Cube = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="11" height="11" rx="1" fill="currentColor" />
    <rect x="1" y="3.6" width="11" height="1.8" fill="var(--lb)" />
  </svg>
)

export function Marks({ pts, t, lc, lb, variant, className = '' }: { pts: MarkPts; t: SkyText; lc: string; lb: string; variant: QiblaVariant; className?: string }) {
  const at = (p: [number, number]) => ({ left: p[0], top: p[1] })
  return (
    <div className={`sky-marks ${className}`} style={{ ['--lc' as string]: lc, ['--lb' as string]: lb }} data-testid="sky-marks">
      <span className="sky-mark is-n" role="img" aria-label={t.points.n} style={at(pts.n)} data-dir="n">
        <Star />
      </span>
      {(['e', 's', 'w'] as const).map((k) => (
        <span key={k} className="sky-mark" role="img" aria-label={t.points[k]} style={at(pts[k])} data-dir={k}>
          <Diamond />
        </span>
      ))}
      {Number.isFinite(pts.q[0]) && (
        <span className={`sky-mark is-q q-${variant}`} role="img" aria-label={t.points.q} style={at(pts.q)} data-dir="q">
          <Cube />
          {variant === 'word' && (
            <span className="sky-q-word" aria-hidden="true">
              {t.points.q}
            </span>
          )}
        </span>
      )}
    </div>
  )
}
