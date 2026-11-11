import type { FastDay } from './fasting-model'

// From FastingSheet.tsx (which re-exports it): the date card shows the mark, and the sheet's code (its hadiths and the
// method 2 lines) loads when it first opens (add-on 0072-add160 §ب12).

/** The small mark of a day's kind, as in the calendar's cells and legend. */
export function FastMark({ kind }: { kind: FastDay['kind'] }) {
  if (kind === 'recommended') return <span className="dt-cal-dot is-legend" aria-hidden="true" />
  if (kind === 'not') return <span className="dt-cal-mark is-not is-legend" aria-hidden="true" />
  if (kind === 'single') return <span className="dt-cal-mark is-single is-legend" aria-hidden="true" />
  return null
}
