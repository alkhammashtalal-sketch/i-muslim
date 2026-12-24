// The Hijri file as the server sends it (web/public/config/hijri.json; web/src/occasions/engine.ts): the deployed bytes,
// but an Eid's `on: true` only from its announcement's hour by the server's own clock, 19:00 in Riyadh on the day before its
// `date`. A phone whose clock runs ahead, a file deployed a day early, or a date typed before the Supreme Court has spoken,
// tells nobody «عيد» while a day of fasting may be due (the second review of 24 December). Turning one off, the offset and
// the rest are never held back.
// And for the readers of one number (the versions before `months`, and the native alarms, which know `offset` alone): where the
// file has `months`, `offset` is the shift of the month it is about now, with the Eid the Kingdom announced; so Ramadan's never
// stands in Shawwal, with nobody to set it back. Pure: the clock is given (worker/test/eid-gate-1224.test.ts,
// hijri-months-1224.test.ts).
import { calendarOf, monthAbout, parseMonths, shiftOf, shiftsOf } from '../../shared/hijri-months'

/** Nineteen o'clock in Riyadh (UTC+3, no summer time), in milliseconds of the UTC day: sixteen. */
export const ANNOUNCED_AT_MS = 16 * 3_600_000
const DAY_MS = 86_400_000
const EIDS = ['eidFitr', 'eidAdha'] as const
const RIYADH_MS = 3 * 3_600_000

/** The first moment the server says `on: true` for an Eid of this civil day; null where it is no real day. */
export function announcedFrom(date: unknown): number | null {
  const m = typeof date === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null
  if (!m) return null
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return new Date(t).toISOString().slice(0, 10) === date ? t - DAY_MS + ANNOUNCED_AT_MS : null
}

/** The file's text at `now` (ms, the server's clock): the same text when nothing is to be held back. */
export function hijriFileAt(text: string, now: number): string {
  let file: { offset?: unknown; months?: unknown; occasions?: Record<string, { on?: unknown; date?: unknown; zones?: unknown } | null | undefined> }
  try {
    file = JSON.parse(text)
  } catch {
    return text
  }
  let held = false
  for (const key of EIDS) {
    const e = file?.occasions?.[key]
    if (!e || typeof e !== 'object' || e.on !== true) continue
    const from = announcedFrom(e.date)
    if (from !== null && now >= from) continue
    e.on = false
    held = true
  }
  const offset = offsetNow(file, now)
  if (offset !== null && offset !== file.offset) {
    file.offset = offset
    held = true
  }
  return held ? JSON.stringify(file) : text
}

/** The one number the file's `months` come to at `now`: the shift of the month Riyadh's day is in, and from 19:00 on its
 *  29th of the month to come. Null where the file has no `months`, or the engine no Umm al-Qura: then `offset` as typed. */
function offsetNow(file: { months?: unknown; occasions?: Record<string, { on?: unknown; date?: unknown; zones?: unknown } | null | undefined> } | null, now: number): number | null {
  const months = parseMonths(file?.months)
  if (!months) return null
  // an Eid's day as announced for the Kingdom, once it may be said
  const day = (key: (typeof EIDS)[number]) => {
    const e = file?.occasions?.[key]
    const to = Array.isArray(e?.zones) ? e.zones : ['Asia/Riyadh']
    const m = e?.on === true && to.includes('Asia/Riyadh') && typeof e.date === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.date) : null
    return m && { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) }
  }
  const cal = calendarOf(shiftsOf(months), { fitr: day('eidFitr'), adha: day('eidAdha') })
  const local = now + RIYADH_MS
  const n = Math.floor(local / DAY_MS)
  const about = monthAbout(cal, n, local - n * DAY_MS >= ANNOUNCED_AT_MS + RIYADH_MS)
  return about === null ? null : Math.max(-2, Math.min(2, shiftOf(cal, about)))
}
