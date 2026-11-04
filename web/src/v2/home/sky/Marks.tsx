// The four directions and the qibla as marks, not words (Talal, 4 November): north a slim eight-point star, the
// strongest; east, south and west the same small diamond; each at its true direction for the view (option 3 the map,
// east on the right; options 1 and 2 overhead, east on the left), on a soft band so it stands 3:1 or more against every
// pixel of its box (WCAG 1.4.11), and named for screen readers.
// The qibla (Talal's correction of v7): no word on the screen, a small abstract Kaaba in the rete's brass, drawn in
// vector, pointing along the exact bearing, unlike the star and the diamonds. Two styles for his choice:
//   A  a small cube in perspective, its gold band (the kiswa's belt) engraved, at the end of a fine engraved index line;
//   B  a flat square seal with a thin gold band and a small notch toward the qibla, fitted on the ring like a plate.
// No figure of a person or an animal. Its accessible name is «اتجاه القبلة». B is the default and A the person’s choice
// (Talal’s consolidated decision 1.2; the setting in look.ts, the picker in LookSettings.tsx); the glyphs in QiblaGlyph.tsx.
import type { SkyText } from './strings'
import { QIBLA_DEFAULT, type QiblaStyle } from './look'
import { BRASS, CubeA, SealB } from './QiblaGlyph'

export type MarkPts = { n: [number, number]; s: [number, number]; e: [number, number]; w: [number, number]; q: [number, number] | [number, number, number] }
export type { QiblaStyle }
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
export function Marks({ pts, t, lc, lb, style = QIBLA_DEFAULT, className = '' }: { pts: MarkPts; t: SkyText; lc: string; lb: string; style?: QiblaStyle; className?: string }) {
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
