// The four directions and the qibla as marks, not words (Talal, 4 November): north a slim eight-point star, the
// strongest; east, south and west the same small diamond; each at its true direction for the view (option 3 the map,
// east on the right; options 1 and 2 overhead, east on the left), on a soft band so it stands 3:1 or more against every
// pixel of its box (WCAG 1.4.11), and named for screen readers.
// The qibla (Talal's correction of v7): no word on the screen, a small abstract Kaaba in the rete's brass, drawn in
// vector, pointing along the exact bearing, unlike the star and the diamonds. Two styles for his choice:
//   A  a small cube in perspective, its gold band (the kiswa's belt) engraved, at the end of a fine engraved index line;
//   B  a flat square seal with a thin gold band and a small notch toward the qibla, fitted on the ring like a plate.
// No figure of a person or an animal. Its accessible name is «القبلة».
import type { SkyText } from './strings'
import { deviceStorage } from '../../../storage/device'

export type MarkPts = { n: [number, number]; s: [number, number]; e: [number, number]; w: [number, number]; q: [number, number] | [number, number, number] }
export type QiblaStyle = 'A' | 'B'
export const QIBLA_STYLE: QiblaStyle = 'A'
/** For the comparison on a device: «sky-qibla-variant.v1» = "B" shows the seal. */
export function qiblaStyle(): QiblaStyle {
  try {
    return deviceStorage.getItem('sky-qibla-variant.v1') === 'B' ? 'B' : QIBLA_STYLE
  } catch {
    return QIBLA_STYLE
  }
}
/** The brass of the qibla mark: its light (the polished rim), body and shadow, and the dark edge. The rim and the edge
 *  together hold it 3:1 against any sky: the light against the dark and middle ones, the edge against the light. */
export const BRASS = { light: '#f6dc96', body: '#c89a45', shade: '#7a5520', edge: '#2e1c06' }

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
/** A: the cube in a slight perspective (top, front, side), lit from the upper left like the rete, its belt engraved. */
const CubeA = ({ id }: { id: string }) => (
  <svg width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-f`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={BRASS.body} />
        <stop offset="1" stopColor={BRASS.shade} />
      </linearGradient>
      <linearGradient id={`${id}-t`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={BRASS.light} />
        <stop offset="1" stopColor={BRASS.body} />
      </linearGradient>
    </defs>
    {/* the polished rim: a light hairline round the whole silhouette, outside its dark edge (so the mark holds 3:1 on
        dark, middle and light skies alike) */}
    <path d="M-6.5-2.5-3-5.5H7V4.5L3.5 7.5H-6.5Z" fill="none" stroke={BRASS.light} strokeWidth="2.6" strokeLinejoin="round" />
    {/* front, side, top */}
    <path d="M-6.5-2.5H3.5V7.5H-6.5Z" fill={`url(#${id}-f)`} stroke={BRASS.edge} strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M3.5-2.5 7-5.5V4.5L3.5 7.5Z" fill={BRASS.shade} stroke={BRASS.edge} strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M-6.5-2.5-3-5.5H7L3.5-2.5Z" fill={`url(#${id}-t)`} stroke={BRASS.edge} strokeWidth="0.9" strokeLinejoin="round" />
    {/* the belt, engraved: a light line over its dark cut */}
    <path d="M-6.5 0.6H3.5L7-2.4" fill="none" stroke={BRASS.edge} strokeWidth="1.5" />
    <path d="M-6.5 0.1H3.5L7-2.9" fill="none" stroke={BRASS.light} strokeWidth="0.7" />
  </svg>
)
/** B: the flat seal, a square plate with a thin gold band and a small notch that points to the qibla (rotated). */
const SealB = ({ id, angle }: { id: string; angle: number }) => (
  <svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true" focusable="false" style={{ transform: `rotate(${angle}deg)` }}>
    <defs>
      <linearGradient id={`${id}-p`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={BRASS.light} />
        <stop offset="0.55" stopColor={BRASS.body} />
        <stop offset="1" stopColor={BRASS.shade} />
      </linearGradient>
    </defs>
    {/* the polished rim round the plate and its notch */}
    <path d="M-6.6-6.6H-2.2L0-10 2.2-6.6H6.6V6.6H-6.6Z" fill="none" stroke={BRASS.light} strokeWidth="2.8" strokeLinejoin="round" />
    {/* the notch, outward (up before the rotation) */}
    <path d="M-2.2-6.6 0-10 2.2-6.6Z" fill={BRASS.body} stroke={BRASS.edge} strokeWidth="0.9" strokeLinejoin="round" />
    <rect x="-6.6" y="-6.6" width="13.2" height="13.2" rx="1.2" fill={`url(#${id}-p)`} stroke={BRASS.edge} strokeWidth="1" />
    <path d="M-6.6-2.6H6.6" stroke={BRASS.edge} strokeWidth="1.8" />
    <path d="M-6.6-3.1H6.6" stroke={BRASS.light} strokeWidth="0.7" />
    <rect x="-4.4" y="-4.4" width="8.8" height="8.8" rx="0.6" fill="none" stroke={BRASS.edge} strokeWidth="0.5" opacity="0.55" />
  </svg>
)

export function Marks({ pts, t, lc, lb, style = 'A', className = '' }: { pts: MarkPts; t: SkyText; lc: string; lb: string; style?: QiblaStyle; className?: string }) {
  const at = (p: readonly number[]) => ({ left: p[0], top: p[1] })
  const q = pts.q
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
      {Number.isFinite(q[0]) && (
        <span className={`sky-qibla q-${style}`} role="img" aria-label={t.points.q} style={at(q)} data-dir="q" data-ink={`${BRASS.light} ${BRASS.edge}`}>
          {style === 'A' ? <CubeA id="qa" /> : <SealB id="qb" angle={q[2] ?? 0} />}
        </span>
      )}
    </div>
  )
}
