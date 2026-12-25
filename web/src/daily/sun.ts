// The Sun's place by the NOAA solar calculator (Meeus, «Astronomical Algorithms», ch. 25 low accuracy: declination within
// about 0.01°, the equation of time within seconds), nothing sent. Pure. Read by «الشمس فوق الكعبة»
// (v2/polish/qibla/qibla-sun.ts) and by the prayer times where adhan's one step fails (prayer-edge.ts).
type LatLng = { lat: number; lng: number }
type Ymd = { y: number; m: number; d: number }
const D = Math.PI / 180
const DAY_MS = 86_400_000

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
