// «خطتي» and «أهدافي» in the premium design (relay/w1/topics/goals-premium.md B15): the pure part, no React, tested in
// worker/test/goals-premium-140.test.ts.
//   - The plan's days come from the plan itself (../../wird/days.ts planEnds): the 1439 print's own lines
//     (quran/mushaf/lines-1439.json), each day cut at the end of an ayah. «تُتمّها في نحو N يومًا» is that count and
//     nothing else; when the days cannot be made whole (a range that does not end where the plan ends, the lines' table
//     not the 604 pages of fifteen lines), it is null and the line is not shown: never a number estimated otherwise.
//   - The page drawn beside it is a page of that print, its fifteen lines as the table has them (a surah's header, the
//     basmala, an empty line, a line of text), and the day's lines on it: only shapes, no word of the Quran.
import table from '../../../quran/mushaf/lines-1439.json'
import { endLine, planEnds, rangeOf, startLine } from '../../wird/days'
import { next, type Pos, type What } from '../../wird/model'
import { pageOf, SURA_AYAT, SURA_TYPE } from '../../reading/meta'

/** A line of a Mushaf page: a surah's header, the basmala, an empty line, or a line of text. */
export type Row = 'h' | 'b' | '-' | 't'
export const PAGE_ROWS = 15
const PAGES = table.pages as string[]
const TEXT = /^(\d+):(\d+):(\d+)/

/** The table is whole: 604 pages of fifteen lines each. */
export const tableWhole = () => PAGES.length === 604 && PAGES.every((p) => p.split(' ').length === PAGE_ROWS)

let AT: [page: number, row: number][] | null = null
/** Where each text line of the Mushaf is (its page from 1, its row from 0), in the order days.ts counts them: the
 *  same entries, the same test, so the text line k here is days.ts's line k. */
function textAt(): [number, number][] {
  if (AT) return AT
  const out: [number, number][] = []
  PAGES.forEach((spec, p) => spec.split(' ').forEach((x, r) => TEXT.test(x) && out.push([p + 1, r])))
  return (AT = out)
}

/** A page's fifteen lines (1–604). */
export function pageRows(page: number): Row[] {
  return (PAGES[page - 1] ?? '').split(' ').map((x) => (TEXT.test(x) ? 't' : x === 'h' || x === 'b' ? x : '-'))
}

const same = (a: Pos, b: Pos) => a[0] === b[0] && a[1] === b[1]
const before = (a: Pos, b: Pos) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])

/** The first day's lines of a range as they lie on the page it starts on: that page's rows and the rows that are the
 *  day's (from the line its first ayah starts on to the line its last ayah ends on). */
export function dayOnPage(from: Pos, to: Pos): { page: number; rows: Row[]; gold: number[] } | null {
  try {
    const at = textAt()
    const a = startLine(from)
    const b = endLine(to)
    if (!(a >= 0 && b >= a && b < at.length)) return null
    const page = at[a][0]
    const gold: number[] = []
    for (let k = a; k <= b && at[k][0] === page; k++) gold.push(at[k][1])
    return { page, rows: pageRows(page), gold }
  } catch {
    return null
  }
}

/** The plan's days for a choice, or null when they cannot be made whole. */
export function planDays(what: What, lines: number): Pos[] | null {
  try {
    if (!tableWhole()) return null
    const { from, to } = rangeOf(what)
    const ends = planEnds(from, to, lines)
    return validEnds(from, to, ends) ? ends : null
  } catch {
    return null
  }
}

/** Ends that make the range whole: each after the one before, the last at the range's end. */
export function validEnds(from: Pos, to: Pos, ends: Pos[]): boolean {
  if (!ends.length || !same(ends[ends.length - 1], to)) return false
  let at = from
  for (const e of ends) {
    if (before(e, at)) return false
    at = next(e)
  }
  return true
}

/** «تُتمّها في نحو N يومًا»: the days of a plan from the portion now on (the whole of a new plan); null when the plan's
 *  days are not whole, or none is left. */
export function daysLeft(plan: { from: Pos; ends: Pos[]; done: number; what: What }): number | null {
  const { to } = rangeOf(plan.what)
  if (!tableWhole() || !validEnds(plan.from, to, plan.ends)) return null
  const n = plan.ends.length - plan.done
  return n > 0 ? n : null
}

/** The ayat in a range. */
export function ayatIn(from: Pos, to: Pos): number {
  let n = 0
  for (let s = from[0]; s <= to[0]; s++) n += (s === to[0] ? to[1] : SURA_AYAT[s]) - (s === from[0] ? from[1] : 1) + 1
  return n
}

/** The pages a range spans. */
export const pagesOf = (from: Pos, to: Pos) => ({ a: pageOf(...from), b: pageOf(...to) })

/** A surah's place of revelation, as the reader's data has it (Tanzil's metadata), or null. */
export const suraType = (n: number) => SURA_TYPE[n] ?? null

/** A whole page's lines with as many lit as a day takes (three, five, seven or fifteen lines), in its middle: the
 *  cards of «كم كل يوم؟». */
export function shareRows(lines: number): boolean[] {
  const n = Math.max(0, Math.min(PAGE_ROWS, lines))
  const a = Math.floor((PAGE_ROWS - n) / 2)
  return Array.from({ length: PAGE_ROWS }, (_, i) => i >= a && i < a + n)
}

// ———————————————————————————— «خطتي»'s daily face: read from what is stored, nothing added ————————————————————————————

/** The plan's days around today's, for «أيام الخطة»: seven of them, each memorised (before `done`), today's, or to come.
 *  Only the plan's own count is read (model.ts Plan.done): no calendar day is marked missed, and none is stored. */
export function weekOf(plan: { ends: unknown[]; done: number }, current: number): { i: number; state: 'done' | 'today' | 'ahead'; marked: boolean }[] {
  const total = plan.ends.length
  if (!total) return []
  const at = Math.max(0, Math.min(total - 1, current))
  const first = Math.max(0, Math.min(at - 3, total - 7))
  const out: { i: number; state: 'done' | 'today' | 'ahead'; marked: boolean }[] = []
  for (let i = first; i < Math.min(total, first + 7); i++) out.push({ i, state: i === at ? 'today' : i < plan.done ? 'done' : 'ahead', marked: i < plan.done })
  return out
}

type Read = Pick<Storage, 'getItem'>
/** The review cards' pages as stored (quran/mushaf/hifz-keys.ts JUZ_KEYS, or 1.2's one key before they moved), with the
 *  local day each was last reviewed: read without the scheduler, as the home card reads the pages due. */
export function hifzCards(keys: readonly string[], storage: Read): { page: number; due: number; last: string | null }[] {
  const has = keys.some((k) => storage.getItem(k) !== null)
  const out: { page: number; due: number; last: string | null }[] = []
  for (const k of has ? keys : ['imuslim.hifz.v1']) {
    try {
      const j = JSON.parse(storage.getItem(k) ?? 'null') as { cards?: Record<string, { due?: string; last_review?: string }> } | null
      for (const [p, c] of Object.entries(j?.cards ?? {})) {
        const last = c?.last_review ? new Date(c.last_review) : null
        out.push({ page: Number(p), due: Date.parse(c?.due ?? ''), last: last && !Number.isNaN(+last) ? localDayOf(last) : null })
      }
    } catch {
      // unreadable: none from this key
    }
  }
  return out
}
const localDayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The review's pages for today: those due now, and those already reviewed today (marked done), page order. */
export function reviewToday(cards: { page: number; due: number; last: string | null }[], today: string, now = Date.now()) {
  const due = cards.filter((c) => Number.isFinite(c.due) && c.due <= now).map((c) => c.page)
  const done = cards.filter((c) => c.last === today && !due.includes(c.page)).map((c) => c.page)
  return [...due.map((page) => ({ page, done: false })), ...done.map((page) => ({ page, done: true }))].sort((a, b) => a.page - b.page)
}

/** The first and last line of a day's portion on its page, counted 1–15 as the page's own lines are (headers and the
 *  basmala among them), when the portion lies on one page; else null (the pages are said instead). */
export function linesOnPage(from: Pos, to: Pos): { page: number; a: number; b: number } | null {
  const d = dayOnPage(from, to)
  if (!d || !d.gold.length || pageOf(...to) !== d.page) return null
  return { page: d.page, a: d.gold[0] + 1, b: d.gold[d.gold.length - 1] + 1 }
}

// ———————————————————————————— «أهدافي»'s sun path ————————————————————————————

/** The five on the sun's path over the sky (addendum 17:45 §3): Fajr at the right, Dhuhr at the top, Isha at the left,
 *  in the box's fractions; the same in every language (the sky's east and west). The arc is half an ellipse. Two stations
 *  and two names are 8 px apart on every phone, with the next prayer's ring (CLAUDE.md §8; Maghrib's circle touched Isha's
 *  and Asr's name Dhuhr's circle at 320 with the arc 0.03 higher and the three nearer: goals-premium-140.test.ts). */
export const PATH = { cx: 0.5, cy: 0.58, rx: 0.4, ry: 0.48 } as const
export const PATH_DEG: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', number> = { fajr: 20, dhuhr: 90, asr: 137, maghrib: 159.2, isha: 180 }
/** Where a station's name sits: toward the inside of the arc, so the names do not crowd (addendum 17:45 §3). */
export const LABEL_SIDE: Record<keyof typeof PATH_DEG, 'below' | 'right' | 'left'> = { fajr: 'below', dhuhr: 'right', asr: 'right', maghrib: 'right', isha: 'right' }
/** The arc as an SVG path in a box of `w` × `h`, from Isha's end to Fajr's (for the dashed line and the soft glow). */
export function arcPath(w: number, h: number): string {
  const pts: string[] = []
  for (let d = 180; d >= 0; d -= 6) {
    const t = (d * Math.PI) / 180
    pts.push(`${(PATH.cx + PATH.rx * Math.cos(t)) * w},${(PATH.cy - PATH.ry * Math.sin(t)) * h}`)
  }
  return `M${pts.join(' L')}`
}
export function onPath(p: keyof typeof PATH_DEG): { x: number; y: number } {
  const t = (PATH_DEG[p] * Math.PI) / 180
  return { x: PATH.cx + PATH.rx * Math.cos(t), y: PATH.cy - PATH.ry * Math.sin(t) }
}

/** The next prayer of the day at `now` from its times (none after Isha, or without times). */
export function nextPrayer<P extends string>(times: Record<P, Date> | null, order: readonly P[], now: Date): P | null {
  if (!times) return null
  for (const p of order) if (times[p] && times[p].getTime() > now.getTime()) return p
  return null
}
