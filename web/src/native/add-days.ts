import type { Ymd } from '../daily/prayer'

/** The civil date `k` days after `d`, by the calendar (never by adding 24 hours, which a DST change can skip). From
 *  bells.ts, which re-exports it, so the rating's rules (review.ts) read it without the alerts' code at start. */
export const addDays = (d: Ymd, k: number): Ymd => {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d + k))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
