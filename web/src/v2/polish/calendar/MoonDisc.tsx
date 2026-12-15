// The moon of a date as drawn in the premium calendar (B16 §3–5): SunCalc's lit fraction and waxing (cal-premium-model.ts
// moonOf), the dark disc and its lit part, lit on the right while it waxes. Decoration: hidden from screen readers.
import { moonOf, moonPath } from './cal-premium-model'

export function MoonDisc({ date, r = 12 }: { date: Date; r?: number }) {
  const m = moonOf(date)
  const d = moonPath(m, r)
  const s = 2 * r + 2
  return (
    <svg
      className="cp-moon"
      viewBox={`${-r - 1} ${-r - 1} ${s} ${s}`}
      width={s}
      height={s}
      aria-hidden="true"
      focusable="false"
      data-fraction={m.fraction.toFixed(3)}
      data-waxing={m.waxing ? '1' : '0'}
    >
      <circle r={r} fill="#24386a" stroke="rgba(247, 236, 200, 0.35)" strokeWidth="0.8" />
      {d && <path d={d} fill="#f7ecc8" />}
    </svg>
  )
}
