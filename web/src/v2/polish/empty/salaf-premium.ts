// «من أقوال السلف» at /today/salaf and /today/salaf/<n> in the premium design (B9 item 1): pure, tested in
// worker/test/empty-premium-140.test.ts. The fix of item 1: a path whose number is not in the list (or no number at all)
// shows the day's saying and the list, not a lone link home.
import { SALAF_CARDS, salafOfDay, type SalafCard } from '../../daily/salaf/salaf-model'

export type SalafPageState = {
  /** The saying shown in the frame: the path's, else the day's. */
  card: SalafCard | null
  /** The day's saying (Riyadh date), to mark the frame «قول اليوم» when it is the same. */
  day: SalafCard | null
  /** True when the path named no saying of the list. */
  fallback: boolean
  /** The share image opens at once (the widget's «شارك»): only for a saying the path names. */
  share: boolean
}

export function salafPageOf(path: string, now = Date.now(), cards: SalafCard[] = SALAF_CARDS): SalafPageState {
  const m = path.match(/^\/today\/salaf(?:\/(\d{1,3}))?(\/share)?\/?$/)
  const asked = m?.[1] ? (cards.find((c) => c.n === Number(m[1])) ?? null) : null
  const day = cards === SALAF_CARDS ? salafOfDay(now) : (cards[0] ?? null)
  return { card: asked ?? day, day, fallback: !asked, share: !!asked && !!m?.[2] }
}

/** The topics for the chips: the most frequent first, ties in the list's order; `max` of them. */
export function salafTopics(cards: SalafCard[] = SALAF_CARDS, max = 8): string[] {
  const count = new Map<string, number>()
  for (const c of cards) count.set(c.topic, (count.get(c.topic) ?? 0) + 1)
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([t]) => t)
}

/** The list under a topic chip (null: all), in the list's order. */
export const salafUnder = (topic: string | null, cards: SalafCard[] = SALAF_CARDS) => (topic ? cards.filter((c) => c.topic === topic) : cards)
