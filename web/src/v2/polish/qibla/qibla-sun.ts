// «القبلة» in the premium design (relay/w1/topics/qibla-premium.md B20 §الخصائص الجديدة), behind VITE_POLISH_QIBLA:
// the numbers of the two tiles and of «بلا بوصلة: الشمس فوق الكعبة», all worked out on the phone, nothing sent.
//   - the distance to the Kaaba (21.4225, 39.8262): haversine on a sphere of the mean Earth radius, rounded to 10 km,
//     none under 2 km;
//   - the compass's declination: daily/qibla.ts declination() as it is (WMM2025, magvar), rounded to a degree, east or
//     west;
//   - the two moments a year when the Sun stands over the Kaaba: the Kaaba's solar noon on the day the Sun's
//     declination is nearest the Kaaba's latitude. The Sun's place is the NOAA solar calculator's (Meeus, «Astronomical
//     Algorithms», ch. 25 low accuracy: declination within about 0.01°, the equation of time within seconds), written
//     here: the spec allows SunCalc «or an equivalent solar algorithm», and suncalc is not one of web/package.json's
//     dependencies (it sits in node_modules unlisted, so a clean install would not have it). The test checks 28 May
//     2027 12:17:56 and 16 July 2027 12:26:46 Makkah time (ephem, the spec) within a minute, and astronomy-engine.
//   - the Sun's height at the reader's place at that moment (under 10°: «لا تُرى الشمس عندك في هذا الوقت»).
// Pure: worker/test/qibla-premium-140.test.ts.
import type { LatLng, Ymd } from '../../../daily/prayer'

export const KAABA: LatLng = { lat: 21.4225, lng: 39.8262 }
/** Makkah's time zone (no daylight saving), for the moment's civil day and for the card without a place. */
export const MAKKAH_TZ = 'Asia/Riyadh'
const MAKKAH_OFFSET_MS = 3 * 3_600_000
/** Under this the distance tile is not shown (at the Haram the number says nothing). */
export const NEAR_KM = 2
/** Under this height the Sun is not to be seen at the reader's place. */
export const LOW_SUN_DEG = 10
const EARTH_KM = 6371.0088
const D = Math.PI / 180
const DAY_MS = 86_400_000

/** The great-circle distance in km (haversine). */
export function distanceKm(a: LatLng, b: LatLng = KAABA): number {
  const dLat = (b.lat - a.lat) * D
  const dLng = (b.lng - a.lng) * D
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D) * Math.cos(b.lat * D) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** The tile's distance: to the nearest 10 km; null under 2 km, and null where that rounds to 0 (under 5 km, which
 *  would read «٠ كم»). */
export function kaabaKm(at: LatLng): number | null {
  const km = distanceKm(at)
  if (km < NEAR_KM) return null
  const r = Math.round(km / 10) * 10
  return r > 0 ? r : null
}

/** The tile's declination: whole degrees and the side (0: no side). */
export function declinationTile(deg: number): { d: number; side: 'east' | 'west' | null } {
  const d = Math.round(Math.abs(deg))
  return { d, side: d === 0 ? null : deg > 0 ? 'east' : 'west' }
}

/** The Sun's apparent declination and the equation of time (minutes) at an instant (NOAA / Meeus ch. 25). */
export function sunAt(ms: number): { dec: number; eot: number } {
  const T = (ms / DAY_MS + 2440587.5 - 2451545) / 36525
  const L0 = (((280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360) + 360) % 360
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T)
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T)
  const C = Math.sin(M * D) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M * D) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * D) * 0.000289
  const omega = 125.04 - 1934.136 * T
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * D)
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60
  const eps = eps0 + 0.00256 * Math.cos(omega * D)
  const dec = Math.asin(Math.sin(eps * D) * Math.sin(lambda * D)) / D
  const y = Math.tan((eps * D) / 2) ** 2
  const eot = (4 * (y * Math.sin(2 * L0 * D) - 2 * e * Math.sin(M * D) + 4 * e * y * Math.sin(M * D) * Math.cos(2 * L0 * D) - 0.5 * y * y * Math.sin(4 * L0 * D) - 1.25 * e * e * Math.sin(2 * M * D))) / D
  return { dec, eot }
}

/** Solar noon at a longitude on a civil day (UTC date), ms. */
export function solarNoon(day: Ymd, lng: number): number {
  const midnight = Date.UTC(day.y, day.m - 1, day.d)
  let t = midnight + (720 - 4 * lng) * 60_000
  for (let i = 0; i < 3; i++) t = midnight + (720 - 4 * lng - sunAt(t).eot) * 60_000
  return Math.round(t)
}

/** The Sun's height above the horizon (degrees, no refraction) at a place and instant. */
export function sunHeight(at: LatLng, ms: number): number {
  const { dec, eot } = sunAt(ms)
  const utcMin = (((ms % DAY_MS) + DAY_MS) % DAY_MS) / 60_000
  const ha = (utcMin + eot + 4 * at.lng) / 4 - 180
  const s = Math.sin(at.lat * D) * Math.sin(dec * D) + Math.cos(at.lat * D) * Math.cos(dec * D) * Math.cos(ha * D)
  return Math.asin(Math.max(-1, Math.min(1, s))) / D
}

const makkahDay = (ms: number): Ymd => {
  const t = new Date(ms + MAKKAH_OFFSET_MS)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
const addDay = (d: Ymd, k: number): Ymd => {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d + k))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

export type SunOverKaaba = { at: number; day: Ymd; height: number }

/** The next `count` moments after `now` when the Sun is over the Kaaba: on the day (Makkah's) its declination at the
 *  Kaaba's noon is nearest the Kaaba's latitude, around each crossing, that noon. Two a year (late May, mid July). */
export function sunOverKaaba(now: number, count = 2): SunOverKaaba[] {
  const out: SunOverKaaba[] = []
  let day = addDay(makkahDay(now), -1)
  let prev: { day: Ymd; at: number; diff: number } | null = null
  for (let k = 0; k < 800 && out.length < count; k++, day = addDay(day, 1)) {
    const at = solarNoon(day, KAABA.lng)
    const diff = sunAt(at).dec - KAABA.lat
    if (prev && Math.sign(prev.diff) !== Math.sign(diff)) {
      const best = Math.abs(prev.diff) <= Math.abs(diff) ? prev : { day, at, diff }
      if (best.at > now && !out.some((o) => o.at === best.at)) out.push({ at: best.at, day: best.day, height: 90 - Math.abs(best.diff) })
    }
    prev = { day, at, diff }
  }
  return out
}

/** Whether the Sun is to be seen at the reader's place at that moment (10° and more above the horizon). */
export const sunSeen = (at: LatLng, ms: number) => sunHeight(at, ms) >= LOW_SUN_DEG

/** A moment to the nearest minute (the card shows «١٢:١٨» for 12:17:57). */
export const toMinute = (ms: number) => Math.round(ms / 60_000) * 60_000
