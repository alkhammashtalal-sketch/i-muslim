// The Hijri months as they were announced (the council's third decision, 24 December 2026): a shift for each month, not one
// number for all of them. Umm al-Qura stands for every month nobody spoke of; a month the server names (`months` in
// config/hijri.json, «1448-09»: -1, a day later) begins on its own day, and an Eid announced names its month by itself: the
// Fitr is the first of Shawwal, the Adha the tenth of Dhul-Hijjah. A month is 29 or 30 days long, so the months beside an
// announced one give way by the least that keeps that, back and forth, until they meet the calendar again: nothing of
// Ramadan's shift is left in a Shawwal that has its own start, and the day before a Fitr announced a day later is the
// thirtieth of Ramadan, which no moving of the computed date can write. Where two words do not agree, the later month's
// stands. Pure: no clock, no storage (worker/test/hijri-months-1224.test.ts); the web's calendar (web/src/daily/hijri.ts) and
// the server's own answer to older readers (worker/src/hijri-file.ts) use it.

export type HijriDay = { day: number; month: number; year: number }
type Civil = { y: number; m: number; d: number }

const DAY_MS = 86_400_000
/** A civil day as a number (days since 1 January 1970). */
export const dayNumber = (d: Civil) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / DAY_MS)
/** A Hijri month as a number: 1448-09 is 1448 × 12 + 8. */
export const monthNumber = (year: number, month: number) => year * 12 + month - 1

let reader: Intl.DateTimeFormat | null | undefined
/** Umm al-Qura's date of a civil day; null where the engine has no such calendar (then nothing is guessed). */
export function computedDate(n: number): HijriDay | null {
  if (reader === undefined) {
    try {
      const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })
      reader = f.resolvedOptions().calendar === 'islamic-umalqura' ? f : null
    } catch {
      reader = null
    }
  }
  if (!reader) return null
  const p = reader.formatToParts(new Date(n * DAY_MS + DAY_MS / 2))
  const of = (t: string) => Number.parseInt(p.find((x) => x.type === t)?.value ?? '', 10)
  const h = { day: of('day'), month: of('month'), year: of('year') }
  return Number.isFinite(h.day) && Number.isFinite(h.month) && Number.isFinite(h.year) ? h : null
}

const firsts = new Map<number, number>()
/** The civil day Umm al-Qura begins a month on. */
export function computedStart(month: number): number | null {
  const kept = firsts.get(month)
  if (kept !== undefined) return kept
  // 1 Muharram 1448 was 16 June 2026; a lunation is 29.530588 days, so three days on is inside the month
  let n = dayNumber({ y: 2026, m: 6, d: 16 }) + Math.round((month - monthNumber(1448, 1)) * 29.530588) + 3
  for (let i = 0; i < 4; i++) {
    const h = computedDate(n)
    if (!h) return null
    const off = month - monthNumber(h.year, h.month)
    if (!off) {
      firsts.set(month, n - h.day + 1)
      return n - h.day + 1
    }
    n += off * 29
  }
  return null
}

/** The run of months the announcements move: `starts[i]` is the first day of the month `first + i`; the last is the first
 *  month after it that the calendar keeps. `rest`: the civil days on which an announced Eid is the word, and the person's
 *  own «±» rests (from the day before the Eid to the end of its month). */
export type HijriCalendar = { readonly first: number; readonly starts: readonly number[]; readonly rest: readonly (readonly [number, number])[] }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
/** No announcement is further than this from the calendar: a date typed for another month moves nothing. */
const FAR = 3

/** The month an Eid's day names, its first day, and how far that is from Umm al-Qura's (+1 a day earlier): the Fitr is the first
 *  of Shawwal, the Adha the tenth of Dhul-Hijjah. Null for a day further than FAR from the computed Eid (typed for another month;
 *  the server then says no Eid of it, worker/src/hijri-file.ts), and where the engine has no such calendar. */
export function eidMonth(day: Civil, eid: 'fitr' | 'adha'): { month: number; start: number; shift: number } | null {
  const start = dayNumber(day) - (eid === 'fitr' ? 0 : 9)
  const h = computedDate(start + 14)
  if (!h) return null
  const month = monthNumber(h.year, eid === 'fitr' ? 10 : 12)
  const at = computedStart(month)
  return at === null || Math.abs(at - start) > FAR ? null : { month, start, shift: at - start }
}
/** A month's name in the server's file: «1448-09». */
export const monthKey = (month: number) => `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}`

/** The calendar with what was announced: `shifts`, days for a month (+1 a day earlier, −1 a day later, as the server's
 *  offset always was); `fitr`, `adha`, the Eids' own days. Null where the calendar stands as computed. */
export function calendarOf(shifts: ReadonlyMap<number, number>, eids: { fitr?: Civil | null; adha?: Civil | null } = {}): HijriCalendar | null {
  const known = new Map<number, number>()
  for (const [m, s] of shifts) {
    const at = computedStart(m)
    if (at !== null) known.set(m, at - s)
  }
  const said: number[] = []
  for (const eid of ['fitr', 'adha'] as const) {
    const m = eids[eid] ? eidMonth(eids[eid]!, eid) : null
    if (!m) continue
    known.set(m.month, m.start)
    said.push(m.month)
  }
  if (!known.size) return null
  const [lo, hi] = [Math.min(...known.keys()), Math.max(...known.keys())]
  const starts = new Map(known)
  for (let m = lo + 1; m <= hi; m++) if (!starts.has(m)) starts.set(m, clamp(computedStart(m)!, starts.get(m - 1)! + 29, starts.get(m - 1)! + 30))
  for (let m = hi - 1; m >= lo; m--) starts.set(m, clamp(starts.get(m)!, starts.get(m + 1)! - 30, starts.get(m + 1)! - 29))
  let first = lo
  while (starts.get(first) !== computedStart(first) && lo - first < 12) {
    first--
    starts.set(first, clamp(computedStart(first)!, starts.get(first + 1)! - 30, starts.get(first + 1)! - 29))
  }
  let last = hi
  do {
    last++
    starts.set(last, clamp(computedStart(last)!, starts.get(last - 1)! + 29, starts.get(last - 1)! + 30))
  } while (starts.get(last) !== computedStart(last) && last - hi < 12)
  return {
    first,
    starts: Array.from({ length: last - first + 1 }, (_, i) => starts.get(first + i)!),
    rest: said.map((m) => [starts.get(m)! + (m % 12 === 11 ? 8 : -1), starts.get(m + 1)! - 1] as const),
  }
}

/** A month's first day in the calendar. */
export const startIn = (c: HijriCalendar | null, month: number): number | null => c?.starts[month - c.first] ?? computedStart(month)

/** A civil day's date in the calendar (`h`: Umm al-Qura's, where the caller has it). */
export function dateIn(c: HijriCalendar | null, n: number, h: HijriDay | null = computedDate(n)): HijriDay | null {
  if (!c || !h || n < c.starts[0] || n >= c.starts[c.starts.length - 1]) return h
  let i = c.starts.length - 2
  while (c.starts[i] > n) i--
  const m = c.first + i
  return { day: n - c.starts[i] + 1, month: (m % 12) + 1, year: Math.floor(m / 12) }
}

/** The month one number (`offset`, all that older versions and the native alarms read) is about on a day: the day's own,
 *  and once it is the 29th (`evening`: its evening, when the court speaks) the month to come. */
export function monthAbout(c: HijriCalendar | null, n: number, evening = true): number | null {
  const h = dateIn(c, n)
  return h && monthNumber(h.year, h.month) + (h.day >= 30 || (h.day === 29 && evening) ? 1 : 0)
}
/** The days a month was moved by (+1 a day earlier). */
export function shiftOf(c: HijriCalendar | null, month: number): number {
  const [a, b] = [computedStart(month), startIn(c, month)]
  return a === null || b === null ? 0 : a - b
}

/** `months` of the server's file: «1448-09» and a whole number of days from −2 to 2; anything else is dropped. Null where
 *  the file has none. */
export function parseMonths(raw: unknown): Record<string, number> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (/^1[3-6]\d\d-(0[1-9]|1[0-2])$/.test(k) && typeof v === 'number' && Number.isInteger(v) && Math.abs(v) <= 2) out[k] = v
  return out
}
export const shiftsOf = (months: Readonly<Record<string, number>> | null | undefined): Map<number, number> =>
  new Map(Object.entries(months ?? {}).map(([k, v]) => [monthNumber(Number(k.slice(0, 4)), Number(k.slice(5))), v] as const))
