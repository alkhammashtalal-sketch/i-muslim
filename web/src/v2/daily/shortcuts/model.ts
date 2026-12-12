// Quick-access buttons in «يومك» (add-on 0072-add13 §3): which buttons, their routes, their order on this device, and
// the two looks Talal compares. Pure functions (no React), tested in worker/test/shortcuts-0072.test.ts.
//
// Talal's choice (add-on 0072-add15): look (a), the emoji, 📍 for the mosques and 🎯 for the goals; «أذكار المواقف»
// stays a card under the grid. On since he approved the «ﷲ» fix (add-on 0072-add23 §3), under the date card (add-on
// 0072-add28 §3). Their two build switches are removed (add-on 0072-add158 §2.1); the
// address's ?shortcuts= (off | emoji | line) and ?shortcutsAt= (times | cards | date) still show the other looks and
// places, for the review and the tests (?shortcuts=off: the «يومك» grid of eight).
import { deviceStorage } from '../../../storage/device'

const pick = <T extends string>(v: string | null | undefined, allowed: readonly T[]): T | undefined =>
  allowed.includes(v as T) ? (v as T) : undefined

/** Talal's default order (add-on 0072-add254 §1, 26 November 11:55), in reading order (right to left in Arabic and
 *  Urdu, left to right otherwise; the DOM order is the same in every language): «هو الله», «علّمني الصلاة», «الوضوء»,
 *  «الأذكار», «القبلة», «المسبحة», «القرآن», «أهدافي», «المواقيت», «التقويم», «المساجد», «اسأل». It was prayerLesson,
 *  wuduLesson, names, tasbih, adhkar, quran, qibla, times, calendar, mosques, goals, ask.
 *  - It is the order of a reader with nothing stored, and the one «إعادة الترتيب الافتراضي» gives.
 *  - A stored order is never rewritten: muslim.shortcuts.order.v1 exists only for a reader who rearranged (saveOrder
 *    removes it when the order equals the default), so readers who never rearranged get this order.
 *  - A button added later goes after these twelve, in the order it is listed here (append it at the end).
 *  This list is read only by the «يومك» tiles (Shortcuts.tsx) and their tests; the cards of «رتّب يومك» and the widgets
 *  keep their own lists. */
export const DEFAULT_ORDER = [
  'names',
  'prayerLesson',
  'wuduLesson',
  'adhkar',
  'qibla',
  'tasbih',
  'quran',
  'goals',
  'times',
  'calendar',
  'mosques',
  'ask',
] as const
export type ShortcutId = (typeof DEFAULT_ORDER)[number]

/** «أهدافي» first of the first row (Ramadan 1.4.0, relay/w1/topics/goals.md (د), r140 spec §6; Talal approved
 *  recommendation 11 of recs-1212.md on 12 Dec 18:00: «أهدافي» in the first row, because the fourth place hides it at
 *  359 px, where the row holds three). The default is now 'first'; the others stay for the boards (?goalsRow=). History:
 *  'fourth' (proposal (أ): «هو الله», «علّمني الصلاة», «الوضوء», «أهدافي», then «الأذكار» first behind «كل الاختصارات»),
 *  'first' (alternative (ب)), or 'off' (the order above, as in build 43). The first row is inside the locked first
 *  screen (web/e2e/v2-0072-first-screen-lock.spec.ts): 'off' until Talal approves and the lock's approval line is
 *  written; the address's ?goalsRow=fourth|first shows the others for the boards and the simulator's shots. */
export type GoalsRow = 'off' | 'fourth' | 'first'
export const GOALS_ROW: GoalsRow = 'first'
/** The tiles of the compact grid's first row (yourday.css .is-first-row: four, three under 360 px). */
export const FIRST_ROW = 4

/** The default order with «أهدافي» placed by `row`. */
export function orderFor(row: GoalsRow): ShortcutId[] {
  const rest = DEFAULT_ORDER.filter((id) => id !== 'goals')
  if (row === 'first') return ['goals', ...rest]
  if (row === 'fourth') return [...rest.slice(0, FIRST_ROW - 1), 'goals', ...rest.slice(FIRST_ROW - 1)]
  return [...DEFAULT_ORDER]
}

/** The choice in force: the address's ?goalsRow=, else GOALS_ROW. */
export function goalsRow(search: string = typeof location === 'undefined' ? '' : location.search): GoalsRow {
  const q = new URLSearchParams(search).get('goalsRow')
  return pick(q, ['off', 'fourth', 'first'] as const) ?? GOALS_ROW
}

/** Every button, in the default order. */
export const SHORTCUT_IDS: readonly ShortcutId[] = orderFor(goalsRow())

/** Each button's route. «ask» has none: it brings the question box on the home page into view and focuses it. */
export const SHORTCUT_PATHS: Record<ShortcutId, string | null> = {
  prayerLesson: '/today/lesson/prayer',
  wuduLesson: '/today/lesson/wudu',
  names: '/today/names',
  tasbih: '/today/tasbih',
  adhkar: '/today/adhkar',
  quran: '/quran',
  qibla: '/today/qibla',
  times: '/today/times',
  calendar: '/today/calendar',
  mosques: '/today/mosques',
  goals: '/today/goals',
  ask: null,
}

/** The calendar (add-on 0072-add15 §📅): 📅 prints «JUL 17» (Apple) or «July 17» (Noto) inside the Arabic interface,
 *  and 🗓️ too prints «JUL» on its spiral pad in Apple Color Emoji (iOS 18.5 simulator, relay/w1/0072-shortcuts/fix/).
 *  So the crescent, for the Hijri calendar. */
export const CALENDAR_EMOJI = '🌙'
/** Emoji drawn with Latin letters in Apple Color Emoji or Noto Color Emoji: never in the grid. */
export const LATIN_EMOJI = ['📅', '🗓️', '🗓', '🆗', '🆕', '🆓', '🔙', '🔚', '🔛', '🔜', '🔝', '🆒', '🆙', '🆘'] as const

/** Look (a): the emoji Talal named (00:44), his choice (add-on 0072-add15). The Names of Allah have no emoji: the
 *  letter «ﷲ» in gold instead (nothing that concerns Allah is shown by a coloured symbol). Mosques 📍 and goals 🎯 as
 *  proposed, approved in add15 §3. The calendar: see CALENDAR_EMOJI. */
export const SHORTCUT_EMOJI: Record<Exclude<ShortcutId, 'names'>, string> = {
  prayerLesson: '🕌',
  wuduLesson: '💧',
  tasbih: '📿',
  adhkar: '🤲',
  quran: '📖',
  qibla: '🧭',
  times: '🕰️',
  calendar: CALENDAR_EMOJI,
  ask: '💬',
  mosques: '📍',
  goals: '🎯',
}
/** U+FDF2 ARABIC LIGATURE ALLAH ISOLATED FORM: drawn from Amiri's own outline (allah-mark.ts), not set as text. */
export const ALLAH_MARK = 'ﷲ'

/** «ﷲ» in its well (add-on 0072-add15). As text it rose out of the well: its ascenders stand above the font's box, so
 *  no font size keeps it inside. It is Amiri's outline instead, placed by its measured bounds, in fractions of the well
 *  (so it does not grow with the text size: the well is 44 px whatever the setting):
 *  - every side keeps at least ALLAH_MIN_MARGIN of the well; the placement aims at ALLAH_MARGIN, a little more, so the
 *    edge's anti-aliasing stays inside the minimum on the pixels too;
 *  - the optical centre, put at the well's centre, is ALLAH_PULL of the way from the box's centre to the centre of
 *    mass: on the mass alone the tall thin ascenders bind the size and the letter is half the emoji's weight; on the
 *    box alone the heavy bowl sits low;
 *  - ALLAH_STROKE (font units) of the same gold around the outline, so its weight is near the emoji beside it. */
export const ALLAH_MIN_MARGIN = 0.14
export const ALLAH_MARGIN = 0.15
export const ALLAH_PULL = 0.5
export const ALLAH_STROKE = 24

export type WellBox = { left: number; top: number; width: number; height: number }

/** The outline's drawn box (its measured bounds widened by half the stroke) in the well, as fractions of the well, and
 *  the viewBox that maps it. `box` and `mass` are the outline's measured size and centre of mass (allah-mark.ts). */
export function allahPlacement(
  box: { w: number; h: number },
  mass: { x: number; y: number },
  o: { margin?: number; pull?: number; stroke?: number } = {},
): WellBox & { viewBox: string; centre: { x: number; y: number }; massAt: { x: number; y: number } } {
  const margin = o.margin ?? ALLAH_MARGIN
  const pull = o.pull ?? ALLAH_PULL
  const sw = o.stroke ?? ALLAH_STROKE
  const w = box.w + sw
  const h = box.h + sw
  const mx = (mass.x + sw / 2) / w
  const my = (mass.y + sw / 2) / h
  // the optical centre within the drawn box, as fractions of it
  const ox = 0.5 + pull * (mx - 0.5)
  const oy = 0.5 + pull * (my - 0.5)
  const aspect = w / h
  // the largest height for which every side keeps `margin` with (ox, oy) at the well's centre
  const height = (0.5 - margin) / Math.max(oy, 1 - oy, ox * aspect, (1 - ox) * aspect)
  const width = height * aspect
  const left = 0.5 - ox * width
  const top = 0.5 - oy * height
  return {
    left,
    top,
    width,
    height,
    viewBox: `${-sw / 2} ${-sw / 2} ${w} ${h}`,
    centre: { x: left + ox * width, y: top + oy * height },
    massAt: { x: left + mx * width, y: top + my * height },
  }
}

export type ShortcutStyle = 'off' | 'emoji' | 'line'
export type ShortcutPlace = 'times' | 'cards' | 'date'


/** Talal's look (add-on 0072-add15 §1). */
export const SHORTCUTS_LOOK: Exclude<ShortcutStyle, 'off'> = 'emoji'

/** The look in force: the address's ?shortcuts=, else Talal's look. */
export function shortcutStyle(search: string): ShortcutStyle {
  const q = new URLSearchParams(search).get('shortcuts')
  return pick(q, ['off', 'emoji', 'line'] as const) ?? SHORTCUTS_LOOK
}

/** The place (add-on 0072-add28 §3, Talal 25 October 13:40): the first screen of «يومك» stays as in build 17, the blue
 *  date card in its place under «اسأل», and the grid comes right under it («date»). It was under «اسأل», above the day's
 *  cards (0072-add15 §2), which made the first screen mostly white. */
export const SHORTCUTS_PLACE: ShortcutPlace = 'date'

/** Where the grid stands: right under the date card («date», the default), above the day's cards under «اسأل»
 *  («cards»), or under the next-prayer line, above «اسأل» («times»). */
export function shortcutPlace(search: string): ShortcutPlace {
  const q = new URLSearchParams(search).get('shortcutsAt')
  return pick(q, ['times', 'cards', 'date'] as const) ?? SHORTCUTS_PLACE
}

/** A stored order made whole: unknown and repeated ids dropped, and any id it lacks (a button added later) put back
 *  at its default place. */
export function normalizeOrder(stored: unknown, all: readonly ShortcutId[] = SHORTCUT_IDS): ShortcutId[] {
  const seen = new Set<ShortcutId>()
  const out: ShortcutId[] = []
  if (Array.isArray(stored))
    for (const v of stored)
      if (all.includes(v as ShortcutId) && !seen.has(v as ShortcutId)) {
        seen.add(v as ShortcutId)
        out.push(v as ShortcutId)
      }
  all.forEach((id, k) => {
    if (seen.has(id)) return
    // after the default neighbour that precedes it, if present; else first
    const before = all.slice(0, k).reverse().find((p) => seen.has(p))
    out.splice(before ? out.indexOf(before) + 1 : 0, 0, id)
    seen.add(id)
  })
  return out
}

/** `order` with the item at `from` moved to `to` (both clamped). */
export function moveItem<T>(order: readonly T[], from: number, to: number): T[] {
  const out = order.slice()
  if (from < 0 || from >= out.length) return out
  const [x] = out.splice(from, 1)
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x)
  return out
}

export const isDefaultOrder = (order: readonly ShortcutId[], all: readonly ShortcutId[] = SHORTCUT_IDS) => order.join() === all.join()

export const ORDER_KEY = 'muslim.shortcuts.order.v1'
/** Set once «أهدافي» was moved into a rearranged first row (never moved twice: the reader's later order stands). */
export const GOALS_MOVED_KEY = 'muslim.shortcuts.goalsRow.v1'

/** A rearranged order with «أهدافي» in the first row: left as it is when it already is there; else moved to the place
 *  `row` names (fourth, or first). */
export function goalsIntoFirstRow(order: readonly ShortcutId[], row: GoalsRow): ShortcutId[] {
  const i = order.indexOf('goals')
  if (row === 'off' || i < 0 || i < FIRST_ROW) return order as ShortcutId[]
  return moveItem(order, i, row === 'first' ? 0 : Math.min(FIRST_ROW - 1, order.length - 1))
}

/** The order kept on this device, over the buttons this build has (`all`; a lesson not yet merged has none). Browser
 *  storage may be missing or refuse: the default order then. */
export function loadOrder(all: readonly ShortcutId[] = SHORTCUT_IDS, row: GoalsRow = goalsRow()): ShortcutId[] {
  try {
    const raw = deviceStorage.getItem(ORDER_KEY)
    const order = normalizeOrder(raw ? JSON.parse(raw) : null, all)
    // A reader who rearranged: never reordered, but for one move of «أهدافي» into the first row, once (as the qudsi
    // card's, yourday/model.ts), and only while the choice is on.
    if (raw && row !== 'off' && !deviceStorage.getItem(GOALS_MOVED_KEY)) {
      deviceStorage.setItem(GOALS_MOVED_KEY, '1')
      const moved = goalsIntoFirstRow(order, row)
      if (moved !== order) saveOrder(moved, all)
      return moved
    }
    return order
  } catch {
    return normalizeOrder(null, all)
  }
}

export function saveOrder(order: readonly ShortcutId[], all: readonly ShortcutId[] = SHORTCUT_IDS) {
  try {
    if (isDefaultOrder(order, all)) deviceStorage.removeItem(ORDER_KEY)
    else deviceStorage.setItem(ORDER_KEY, JSON.stringify(order))
  } catch {
    // storage refused: the order holds for this visit only
  }
}
