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
import { PrayerTimes, type CalculationParameters, type Coordinates } from 'adhan'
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

type At = { lat: number; lng: number }
type Key = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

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
  const added = (k: Key) => ((p.adjustments[k] || 0) + (p.methodAdjustments[k] || 0)) * MIN
  const raw = (t: PrayerTimes, k: Key) => t[k].getTime() - added(k)
  const right = (k: Key, want: number, trust = TRUST_MS) => Math.abs(raw(pt, k) - want) <= trust
  const put = (k: Key, ms: number) => (pt[k] = new Date(Math.round(ms / MIN) * MIN + added(k)))
  const noon = raw(pt, 'dhuhr')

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
    rule ??= new PrayerTimes(pt.coordinates, pt.date, Object.assign(Object.create(Object.getPrototypeOf(p)) as CalculationParameters, p, { fajrAngle: 89, ishaAngle: 89 }))
    const safe = raw(rule, k)
    const want = own === null ? safe : k === 'fajr' ? Math.max(own, safe) : Math.min(own, safe)
    if (right(k, want)) continue
    put(k, want)
    // Tehran's Maghrib is by an angle too, only where Isha comes after it
    if (k === 'isha' && p.maghribAngle) pt.maghrib = rule.maghrib
  }
  return pt
}

/** adhan's times for one civil day (`date`: a local midnight carrying it), right past FROM_LAT too. */
export function edgeTimes(c: Coordinates, date: Date, p: CalculationParameters): PrayerTimes {
  const pt = new PrayerTimes(c, date, p)
  if (Math.abs(c.latitude) < FROM_LAT) return pt
  const at = { lat: c.latitude, lng: c.longitude }
  if (Math.abs(c.latitude) < POLAR_LAT) return held(pt, at)
  const k = sunDay(at, date)
  if (!k) held(pt, at)
  else {
    // the times are the nearest day's own: what is put right on that day is put right here
    const near = new PrayerTimes(c, new Date(date.getFullYear(), date.getMonth(), date.getDate() + k), p)
    const was = { ...near }
    held(near, at)
    for (const x of ['fajr', 'asr', 'maghrib', 'isha'] as const) if (near[x] !== was[x]) pt[x] = new Date(near[x].getTime() - k * DAY)
  }
  // At the edges of the polar day and night a method's own minutes, or the rounding, can pass the next time by: Asr enters two
  // minutes after noon, and Diyanet's Maghrib (seven after sunset) comes after an Isha a seventh of half an hour's night on.
  for (const [a, b] of [['fajr', 'sunrise'], ['dhuhr', 'asr'], ['maghrib', 'isha']] as const) if (pt[b] <= pt[a]) pt[b] = new Date(pt[a].getTime() + MIN)
  return pt
}
