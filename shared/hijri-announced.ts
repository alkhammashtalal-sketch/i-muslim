// The Supreme Court's three announcements as the app's server keeps them (QUEUE 24 Dec 2026 23:42 item 8): the civil day of
// 1 Ramadan, of 1 Shawwal and of 10 Dhul-Hijjah under their Hijri names, { "1448-10-01": "2027-03-09" }; for an Eid that other
// countries announced for the same day too, { "1448-10-01": { "date": "2027-03-09", "zones": ["Asia/Kuwait"] } }. scripts/announce.mjs
// writes them, in the evening they are made, as one value of the Worker (HIJRI_ANNOUNCED); worker/src/hijri-announced.ts lays
// them over the deployed file. Which day may be written for each is judged here as in the tool (scripts/announce/rule.mjs; the
// two are held together by worker/test/announce-1224.test.ts): the calendar's day or the day after it; and the day before it where the
// value has the mark the tool writes once its word was typed, { "1448-09-01": { "date": "2027-02-07", "early": true } }. A value
// of any other day, however it came to be there, is nobody's word. Pure: no clock.
import { computedStart, dayNumber, monthNumber } from './hijri-months.ts'

export type Announced = 'ramadan' | 'fitr' | 'adha'
const WHAT: Readonly<Record<string, Announced>> = { '09-01': 'ramadan', '10-01': 'fitr', '12-10': 'adha' }
/** How many days after the calendar's (Umm al-Qura) the day announced may be. */
const LATE_MAX = 1
/** And how many before it, with the mark. */
const EARLY_MAX = 1

/** What a line of the announcements says: which one, its month (hijri-months.ts monthNumber) and how many days after the
 *  calendar's it falls (0 or 1; −1, the day before, with the mark `early` alone). Null for a name or a day that is none of
 *  theirs, and where the engine has no Umm al-Qura. */
export function announcedOf(name: string, date: unknown, early?: unknown): { what: Announced; month: number; late: number } | null {
  const k = /^(1[3-6]\d\d)-(09-01|10-01|12-10)$/.exec(name)
  const d = typeof date === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null
  if (!k || !d) return null
  const day = { y: Number(d[1]), m: Number(d[2]), d: Number(d[3]) }
  const n = dayNumber(day)
  if (new Date(n * 86_400_000).toISOString().slice(0, 10) !== date) return null
  const month = monthNumber(Number(k[1]), Number(k[2].slice(0, 2)))
  const first = computedStart(month)
  if (first === null) return null
  const late = n - (first + Number(k[2].slice(3)) - 1)
  return late >= (early === true ? -EARLY_MAX : 0) && late <= LATE_MAX ? { what: WHAT[k[2]], month, late } : null
}

/** The other countries of an announcement, by their zones' names as the phones write them: «Asia/Kuwait», known to Intl; anything else
 *  is nobody's (scripts/announce/rule.mjs `knownZone`, held together by the same test). */
const ZONE = /^[A-Z][a-z]+(?:\/[A-Z][a-z]+(?:[_-][A-Z]?[a-z]+)*){1,2}$/
export function announcedZones(zones: unknown): string[] {
  const known = (z: unknown): z is string => {
    if (typeof z !== 'string' || !ZONE.test(z) || z.startsWith('Etc/') || z === 'Asia/Riyadh') return false
    try {
      return !!new Intl.DateTimeFormat('en', { timeZone: z })
    } catch {
      return false
    }
  }
  return Array.isArray(zones) ? [...new Set(zones.filter(known))] : []
}
