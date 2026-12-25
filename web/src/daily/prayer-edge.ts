// Where adhan's one step fails (4.4.4, Astronomical.js correctedHourAngle; found by the review of the 64 alerts, 25 December
// 2026). The library finds the moment the sun stands at a height from a first guess and ONE correction, divided by the sine
// of the sun's hour angle. On every ordinary day that is right to some seconds. Where the sun only just reaches the height it
// divides by almost nothing, and the time falls anywhere:
//   - Isha on the first nights after midsummer (and the last before it) on which the sun reaches Isha's angle, past about 48°:
//     Hamburg, 26 July 2029: 18:51, before Maghrib, for 22:35; near Moscow, 3 August 2027; Kyiv, 7 July 2028. One too late is
//     put right by the library's own high-latitude rule, one too early was not. Fajr the same, the other way round.
//   - Asr where the noon sun hardly rises (the edges of a polar winter, and the whole of it, whose days take the nearest day's
//     sun): after Maghrib, before Dhuhr, or on another date. Murmansk, 16 January 2027: eleven days early.
// So past FROM_LAT each of the three is held against the sun's own height (sun.ts), by halving, which nothing can throw off:
// one that stands where the sun is right stays as the library wrote it, to the bit; any other is put where the same rule puts
// it: the angle's moment or the high-latitude rule's, whichever the library itself would choose. Then the six are kept in
// their order inside the polar circle, by moving the later one later, never a prayer before its time.
//
// Inside the polar circle the same step misses sunset and sunrise too, on the first and last days that have them: Bodø, 13 July
// 2027: Maghrib 22:38 with the sun up until 00:41; Tromsø, 15 January: 12:33 for 12:12. Where the sun truly sets, Maghrib is
// its setting, and where it truly rises, sunrise is its rising (the coordinator's decision, 25 December 2026). Where it does
// not, the time is an estimate, on which there is more than one opinion: it stays as it was, to the bit, until the reviewer's
// word (docs/SHARIA_REVIEW_QUEUE.md).
//
// In the south, past 48° (Ushuaia, Punta Arenas), the angle decides on every night the sun reaches it, however long its twilight,
// and the part of the night only on the nights it does not (the coordinator's decision, 25 December 2026, 17:55: where the night has
// its sign, the prayer is at its sign). The library takes the part wherever it leaves the shorter twilight: in the north that is how
// it has always been, and it waits for the reviewer (the same page, question 1).
import { HighLatitudeRule, PrayerTimes, type CalculationParameters, type Coordinates } from 'adhan'
import { sunAt, sunHeight } from './sun'

const MIN = 60_000
const DAY = 86_400_000
const D = Math.PI / 180
/** The nearest place the sun only just reaches a method's angle at midsummer: 46.6° (Singapore's 20°). */
export const FROM_LAT = 44
/** From here on a day may have no sunrise or no sunset. */
const POLAR_LAT = 65
/** The library's own error on an ordinary day is under a minute, its rounding half of one. */
export const TRUST_MS = 3 * MIN
/** Its Asr is reckoned by the declination of the date's midnight in Greenwich, not of the afternoon: some minutes off for
 *  weeks from about 55° on, where an error that hovers about three minutes made Asr jump to and fro by them from one day to
 *  the next (Reykjavik 15:36, 15:36, 15:41). There it is held to a minute. */
const ASR_FROM = 55

/** Sunrise and sunset, as the methods and the almanacs have them: the sun's centre 50 minutes of arc under the horizon. */
const HORIZON = -50 / 60

type At = { lat: number; lng: number }
const ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
type Key = (typeof ORDER)[number]

/** The place where an angle the sun reaches decides, whatever the rule's part of the night. The Moonsighting Committee's times are its
 *  season's own minutes, on either side of the equator. */
const byAngle = (lat: number, p: CalculationParameters) => lat < 0 && p.method !== 'MoonsightingCommittee'
/** The one of the two that stands: the angle's own moment (null: the sun does not reach it), or the rule's part of the night. */
const chosen = (k: 'fajr' | 'isha', own: number | null, part: number, angle: boolean) =>
  own === null ? part : angle ? own : k === 'fajr' ? Math.max(own, part) : Math.min(own, part)
/** The library's times. Where the angle decides it is asked by the middle of the night, which no angle that is reached passes: a night
 *  that has its sign is the library's own, to the bit. */
function ask(c: Coordinates, date: Date, p: CalculationParameters): PrayerTimes {
  if (!byAngle(c.latitude, p)) return new PrayerTimes(c, date, p)
  const pt = new PrayerTimes(c, date, withOf(p, { highLatitudeRule: HighLatitudeRule.MiddleOfTheNight }))
  pt.calculationParameters = p
  return pt
}
const withOf = (p: CalculationParameters, but: Partial<CalculationParameters>) => Object.assign(Object.create(Object.getPrototypeOf(p)) as CalculationParameters, p, but)

/** A day's times without the minutes the method and the person add, and the hand that writes one. */
function hand(pt: PrayerTimes) {
  const p = pt.calculationParameters
  const added = (k: Key) => ((p.adjustments[k] || 0) + (p.methodAdjustments[k] || 0)) * MIN
  const raw = (t: PrayerTimes, k: Key) => t[k].getTime() - added(k)
  const put = (k: Key, ms: number) => (pt[k] = new Date(Math.round(ms / MIN) * MIN + added(k)))
  return { raw, put, noon: raw(pt, 'dhuhr') }
}

/** The moment between noon and `end` (the midnight before it or after it) at which the sun stands at `height`. */
function moment(at: At, noon: number, end: number, height: number): number {
  let over = noon
  let under = end
  while (Math.abs(over - under) > 500) {
    const m = (over + under) / 2
    if (sunHeight(at, m) > height) over = m
    else under = m
  }
  return (over + under) / 2
}

/** The sun rises and sets on this civil day, by the library's own test (its declination at the date's midnight UTC). */
function risesAndSets({ lat }: At, utcMidnight: number): boolean {
  const d = sunAt(utcMidnight).dec * D
  return Math.abs((Math.sin((-50 / 60) * D) - Math.sin(lat * D) * Math.sin(d)) / (Math.cos(lat * D) * Math.cos(d))) <= 1
}
/** The days from `date` to the one whose sun its times are of: 0, or the nearest with a sunrise and a sunset on it and on the
 *  day after it, looked for as adhan does (PolarCircleResolution.AqrabYaum: +1, −1, +2, −2 …). */
function sunDay(at: At, date: Date): number {
  const day = (k: number) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() + k)
  const whole = (k: number) => risesAndSets(at, day(k)) && risesAndSets(at, day(k + 1))
  if (whole(0)) return 0
  for (let k = 1; k <= 183; k++) for (const s of [k, -k]) if (whole(s)) return s
  return 0
}

/** The library's times of a day that has its own sunrise and sunset, with the three held against the sun. */
function held(pt: PrayerTimes, at: At): PrayerTimes {
  const p = pt.calculationParameters
  const { raw, put, noon } = hand(pt)
  const right = (k: Key, want: number, trust = TRUST_MS) => Math.abs(raw(pt, k) - want) <= trust

  // Asr: an upright thing's shadow is its noon shadow and once its length (twice for the Hanafis)
  const z = Math.abs(at.lat - sunAt(noon).dec)
  const asr = moment(at, noon, noon + DAY / 2, Math.atan(1 / ((p.madhab === 'hanafi' ? 2 : 1) + Math.tan(z * D))) / D)
  if (!right('asr', asr, Math.abs(at.lat) < ASR_FROM ? TRUST_MS : MIN)) put('asr', asr)

  // Fajr and Isha by an angle. The Moonsighting Committee's past 55° are a part of the night alone, with no angle in them.
  if (p.method === 'MoonsightingCommittee' && at.lat >= 55) return pt
  let rule: PrayerTimes | null = null
  for (const k of ['fajr', 'isha'] as const) {
    if (k === 'isha' && p.ishaInterval > 0) continue
    const angle = k === 'fajr' ? p.fajrAngle : p.ishaAngle
    const midnight = noon + (k === 'fajr' ? -DAY / 2 : DAY / 2)
    const own = sunHeight(at, midnight) < -angle ? moment(at, noon, midnight, -angle) : null
    if (own !== null && right(k, own)) continue
    // the high-latitude rule's own time, asked of the library with an angle the sun never reaches
    rule ??= new PrayerTimes(pt.coordinates, pt.date, withOf(p, { fajrAngle: 89, ishaAngle: 89 }))
    const want = chosen(k, own, raw(rule, k), byAngle(at.lat, p))
    if (right(k, want)) continue
    put(k, want)
    // Tehran's Maghrib is by an angle too, only where Isha comes after it
    if (k === 'isha' && p.maghribAngle) pt.maghrib = rule.maghrib
  }
  return pt
}

/** The sun's own rising in the half day before `noon` and its setting in the half day after it; null where there is none. */
function sunOf(at: At, noon: number): { rise: number | null; set: number | null } {
  const up = sunHeight(at, noon) > HORIZON
  const meets = (end: number) => (up && sunHeight(at, end) < HORIZON ? moment(at, noon, end, HORIZON) : null)
  return { rise: meets(noon - DAY / 2), set: meets(noon + DAY / 2) }
}

/** The evening the sun truly sets and the morning it truly rises, each at the sun's own moment where the library has it
 *  elsewhere, with the Isha and the Fajr that are reckoned from it, by the library's own rules. A side of the day on which the
 *  sun does not set, or does not rise, is not touched. */
function bySun(pt: PrayerTimes, at: At, { rise, set }: { rise: number | null; set: number | null }): void {
  const p = pt.calculationParameters
  const { raw, put, noon } = hand(pt)
  const lib = { rise: raw(pt, 'sunrise'), set: pt.sunset.getTime(), fajr: raw(pt, 'fajr'), isha: raw(pt, 'isha') }
  const rises = rise !== null && Math.abs(lib.rise - rise) > MIN
  const sets = set !== null && Math.abs(lib.set - set) > MIN
  // the night the rule takes its part of: the one that follows, as the library's; the last before the polar day or night, the
  // one that went before
  const after = set !== null ? sunOf(at, noon + DAY).rise : null
  const before = rise !== null ? sunOf(at, noon - DAY).set : null
  const night = set !== null && after !== null ? after - set : rise !== null && before !== null ? rise - before : DAY - (set! - rise!)
  // Fajr's own night is the one it ends. The library takes the next, the same to some minutes but on the first morning after
  // the polar day, when it is many times longer and its part begins before the sun has set (Harstad, 22 July 2027: the sun
  // down from 00:53 to 01:08, and Fajr at 00:51).
  const dawn = before !== null && night > 1.5 * (rise! - before) ? rise! - before : night
  const reached = (angle: number, end: number) => (sunHeight(at, end) < -angle ? moment(at, noon, end, -angle) : null)
  // the Moonsighting Committee's: a seventh of the night, or its season's own minutes where they are fewer, with no angle
  // (never under an hour: a shorter part is of the library's false night)
  const season = p.method === 'MoonsightingCommittee' && at.lat >= 55
  const part = (n: number, portion: number, was: number) => (season ? (was < 60 * MIN ? n / 7 : Math.min(n / 7, was)) : n * portion)
  // A sunrise or a sunset that is right may still have a false Fajr or Isha by it: the library's night is false wherever the
  // sun does not rise the day after (Cambridge Bay, 19 May 2028: sunrise 01:26, Fajr 01:28). South of the equator the
  // Moonsighting Committee's are its season's minutes, which are not reckoned here.
  const off = (was: number, want: number) => (season || p.method !== 'MoonsightingCommittee') && Math.abs(was - want) > TRUST_MS
  if (rise !== null) {
    const own = season ? null : reached(p.fajrAngle, noon - DAY / 2)
    const safe = rise - part(dawn, p.nightPortions().fajr, lib.rise - lib.fajr)
    const fajr = chosen('fajr', own, safe, byAngle(at.lat, p))
    if (rises) put('sunrise', rise)
    if (rises || off(lib.fajr, fajr)) put('fajr', fajr)
  }
  if (set !== null) {
    const own = season ? null : reached(p.ishaAngle, noon + DAY / 2)
    const safe = set + part(night, p.nightPortions().isha, lib.isha - lib.set)
    const isha = p.ishaInterval > 0 ? set + p.ishaInterval * MIN : chosen('isha', own, safe, byAngle(at.lat, p))
    // Tehran's Maghrib is by an angle, where the sun reaches it before Isha
    const dusk = p.maghribAngle ? reached(p.maghribAngle, noon + DAY / 2) : null
    if (sets) put('maghrib', dusk !== null && dusk < isha ? dusk : set)
    if (sets || (!p.ishaInterval && off(lib.isha, isha))) put('isha', isha)
  }
}

/** adhan's times for one civil day (`date`: a local midnight carrying it), right past FROM_LAT too. */
export function edgeTimes(c: Coordinates, date: Date, p: CalculationParameters): PrayerTimes {
  if (Math.abs(c.latitude) < FROM_LAT) return new PrayerTimes(c, date, p)
  const pt = ask(c, date, p)
  const at = { lat: c.latitude, lng: c.longitude }
  if (Math.abs(c.latitude) < POLAR_LAT) return held(pt, at)
  const k = sunDay(at, date)
  const sun = sunOf(at, hand(pt).noon)
  if (!k || (sun.rise !== null && sun.set !== null)) held(pt, at)
  else {
    // the times are the nearest day's own: what is put right on that day is put right here
    const near = ask(c, new Date(date.getFullYear(), date.getMonth(), date.getDate() + k), p)
    const was = { ...near }
    held(near, at)
    for (const x of ['fajr', 'asr', 'maghrib', 'isha'] as const) if (near[x] !== was[x]) pt[x] = new Date(near[x].getTime() - k * DAY)
  }
  bySun(pt, at, sun)
  // At the edges of the polar day and night a method's own minutes, or the rounding, can pass the next time by: Asr enters two
  // minutes after noon, and Diyanet's Maghrib (seven after sunset) comes after an Isha a seventh of half an hour's night on.
  // On a day whose sun is up for some minutes only (Inuvik, 6 January 2028: twelve), Asr by its shadow comes after the sun has
  // set: it takes the middle of the time there is.
  if (pt.asr >= pt.maghrib) pt.asr = new Date(Math.round((pt.dhuhr.getTime() + pt.maghrib.getTime()) / 2 / MIN) * MIN)
  for (let i = 1; i < ORDER.length; i++) if (pt[ORDER[i]] <= pt[ORDER[i - 1]]) pt[ORDER[i]] = new Date(pt[ORDER[i - 1]].getTime() + MIN)
  return pt
}
