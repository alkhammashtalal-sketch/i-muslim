// The plan's days (board B2): what is memorised cut into days of about N lines of the Mushaf, each day ending at the
// end of an ayah. The lines are the 1439 print's (quran/mushaf/lines-1439.json: the first word of each line); an
// ayah ends on the line before the one its next ayah opens, or on that line when the next ayah starts inside it.
// Read only by the plan's own screen (its chunk), never by the home page: the days are stored in the plan.
import table from '../../quran/mushaf/lines-1439.json'
import { JUZ, SURA_AYAT } from '../reading/meta'
import { next, type Plan, type Pos, type What } from './model'

type Start = { s: number; a: number; w: number }
const cmp = (x: Pos | Start, y: Pos | Start) => {
  const [xs, xa, xw] = Array.isArray(x) ? [x[0], x[1], 1] : [x.s, x.a, x.w]
  const [ys, ya, yw] = Array.isArray(y) ? [y[0], y[1], 1] : [y.s, y.a, y.w]
  return xs - ys || xa - ya || xw - yw
}

let LINES: Start[] | null = null
/** Every text line of the Mushaf in order: the first word on it (headers, basmalas and empty lines left out). */
function lines(): Start[] {
  if (LINES) return LINES
  const out: Start[] = []
  for (const spec of table.pages as string[])
    for (const x of spec.split(' ')) {
      const m = x.match(/^(\d+):(\d+):(\d+)/)
      if (m) out.push({ s: +m[1], a: +m[2], w: +m[3] })
    }
  return (LINES = out)
}

/** The index of the last line starting at or before a position. */
function lineAt(p: Pos | Start): number {
  const L = lines()
  let lo = 0
  let hi = L.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (cmp(L[mid], p) <= 0) lo = mid
    else hi = mid - 1
  }
  return lo
}
const LAST: Pos = [114, 6]
/** The line an ayah ends on. */
export function endLine(p: Pos): number {
  if (p[0] === LAST[0] && p[1] === LAST[1]) return lines().length - 1
  const n = next(p)
  const k = lineAt(n)
  const L = lines()[k]
  return L.s === n[0] && L.a === n[1] && L.w === 1 ? k - 1 : k
}
/** The line an ayah starts on. */
export const startLine = (p: Pos) => lineAt(p)

/** The range of what is memorised. */
export function rangeOf(what: What): { from: Pos; to: Pos } {
  if (what.kind === 'sura') return { from: [what.n, 1], to: [what.n, SURA_AYAT[what.n]] }
  const from = JUZ[what.n - 1] as Pos
  const after = JUZ[what.n] as Pos | undefined
  if (!after) return { from, to: LAST }
  const to: Pos = after[1] > 1 ? [after[0], after[1] - 1] : [after[0] - 1, SURA_AYAT[after[0] - 1]]
  return { from, to }
}

/** Each day's last ayah: a day takes the ayat that end within `perDay` lines of where it starts (at least one ayah,
 *  however long), so every day ends at the end of an ayah. */
export function planEnds(from: Pos, to: Pos, perDay: number): Pos[] {
  const ends: Pos[] = []
  let at = from
  for (let guard = 0; guard < 7000 && cmp(at, to) <= 0; guard++) {
    const first = startLine(at)
    let end = at
    let p = at
    while (cmp(p, to) <= 0 && endLine(p) - first + 1 <= perDay) {
      end = p
      if (p[0] === to[0] && p[1] === to[1]) break
      p = next(p)
    }
    ends.push(end)
    if (end[0] === to[0] && end[1] === to[1]) break
    at = next(end)
  }
  return ends
}

/** A new plan, made today. */
export function makePlan(what: What, lines: Plan['lines'], after: Plan['after'], withKhatma: boolean, today: string): Plan {
  const { from, to } = rangeOf(what)
  return { v: 1, what, lines, after, withKhatma, from, ends: planEnds(from, to, lines), done: 0, start: today }
}
