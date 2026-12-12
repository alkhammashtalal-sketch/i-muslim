// The reading mode's rules (relay/w1/topics/adhkar-focus.md G3), apart from its screen so the unit tests read them:
// - the list is the page's own (adhkar-model.ts partItems), in its order: nothing is added, dropped or rewritten;
// - a dhikr is said when its count is complete (the list's own counts, by the list's countKey, so the two share them and
//   both start again each day) or, where its hadith states no number, when the reader pressed «تمّ» (kept here);
// - the place reached today in each list, so a list opens where it was left (G3.7), and from the start the next day;
// - the swipe: which way is «next» in the page's direction, and when a drag is a swipe.
import { deviceStorage } from '../../../../storage/device'
import { adhkarToday, countKey, type AdhkarItem, type AdhkarPart } from '../adhkar-model'

/** Today's place in each list and the dhikrs without a number said today (G3.4, G3.7); another day starts afresh. */
export const FOCUS_KEY = 'muslim.adhkar.focus.v1'
export type PartPlace = { at: number; said: string[]; ended?: boolean }
type FocusDay = { day: string; parts: Partial<Record<AdhkarPart, PartPlace>> }

const blank = (): PartPlace => ({ at: 0, said: [] })

function readDay(): FocusDay {
  try {
    const v = JSON.parse(deviceStorage.getItem(FOCUS_KEY) ?? '{}') as Partial<FocusDay>
    return v.day === adhkarToday() && v.parts && typeof v.parts === 'object' ? { day: v.day, parts: v.parts } : { day: adhkarToday(), parts: {} }
  } catch {
    return { day: adhkarToday(), parts: {} }
  }
}

/** The list's place today. */
export function loadPlace(part: AdhkarPart): PartPlace {
  const p = readDay().parts[part]
  if (!p) return blank()
  return { at: Number.isInteger(p.at) && p.at >= 0 ? p.at : 0, said: Array.isArray(p.said) ? p.said.filter((x) => typeof x === 'string') : [], ...(p.ended ? { ended: true } : {}) }
}

export function savePlace(part: AdhkarPart, place: PartPlace) {
  const d = readDay()
  d.parts[part] = place
  try {
    deviceStorage.setItem(FOCUS_KEY, JSON.stringify({ day: d.day, parts: d.parts }))
  } catch {
    // a full storage: the place is not kept, the reading goes on
  }
}

/** Where the list opens: the dhikr a link names (the widget's page, a search), else the place reached today, else the
 *  first; the closing screen (`items.length`) when the list was ended today. */
export function startAt(items: Pick<AdhkarItem, 'id'>[], place: PartPlace, opened: string | null): number {
  if (opened) {
    const i = items.findIndex((h) => h.id === opened)
    if (i >= 0) return i
  }
  if (place.ended) return items.length
  return Math.min(Math.max(0, place.at), Math.max(0, items.length - 1))
}

/** A press on the counter: one more, up to the hadith's number. `complete` on the press that reaches it. */
export function press(n: number, total: number): { n: number; complete: boolean } {
  if (n >= total) return { n, complete: false }
  const next = n + 1
  return { n: next, complete: next === total }
}

/** The pause after a count is complete before the next dhikr comes (G3.4: 0.6 s). */
export const ADVANCE_MS = 600

/** Whether the dhikr is said today in this list: its count complete, or «تمّ» pressed where it has no number. */
export function isSaid(h: Pick<AdhkarItem, 'id' | 'count'>, part: AdhkarPart, counts: Record<string, number>, said: string[]): boolean {
  if (h.count) return (counts[countKey(h.id, part)] ?? 0) >= h.count.n
  return said.includes(h.id)
}

/** The progress over the screen (G3.5): one part per dhikr, said ones `done`, the one shown `cur`. */
export function segments(items: Pick<AdhkarItem, 'id' | 'count'>[], part: AdhkarPart, at: number, counts: Record<string, number>, said: string[]): ('done' | 'cur' | '')[] {
  return items.map((h, i) => (i === at ? 'cur' : isSaid(h, part, counts, said) ? 'done' : ''))
}

/** A horizontal drag's meaning: +1 the next dhikr, −1 the previous, 0 none. The next comes from the reading's end side:
 *  in a right-to-left page the finger moves right to bring it, in a left-to-right page it moves left. A drag is a swipe
 *  when it went a fifth of the width, or flicked (0.4 px/ms), more across than down. */
export function swipeOf(dx: number, dy: number, ms: number, width: number, rtl: boolean): -1 | 0 | 1 {
  if (Math.abs(dx) <= Math.abs(dy) * 1.2) return 0
  const fast = ms > 0 && Math.abs(dx) / ms >= 0.4 && Math.abs(dx) >= 24
  if (!fast && Math.abs(dx) < width * 0.2) return 0
  const toEnd = rtl ? dx > 0 : dx < 0
  return toEnd ? 1 : -1
}

/** The sheet's drag (G4.3): it closes past a quarter of its height, or on a flick down (0.5 px/ms). */
export const closesAt = (dy: number, ms: number, height: number) => dy > height * 0.25 || (ms > 0 && dy > 24 && dy / ms >= 0.5)
