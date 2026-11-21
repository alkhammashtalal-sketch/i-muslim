// «سماء» options (relay/w1/0072-talal-sky-options.md, improvements 1, 3 and 4): the sky's geometry, pure functions.
// The Sun's and the Moon's places, the sidereal time and the precession are astronomy-engine's (MIT, Don Cross),
// not formulas of our own. Tested in worker/test/sky-options-0072.test.ts.
//
// Two views:
// - «astrolabe» (options 1 and 3): the astrolabe's own projection, stereographic from the south celestial pole onto the
//   equator's plane, the north pole at the centre. Shown as a map from above (north up, east right): a point of hour
//   angle H and declination δ lies at r = Req·tan((90° − δ)/2) and screen angle φ = H + 90° (from +x, y down). The rete's
//   outer circle is the Tropic of Capricorn, r = Req·tan((90° + ε)/2).
// - «zenith» (option 2 and the full sky viewer): the sky overhead as seen looking up (north up, east left),
//   stereographic from the nadir: r = Rh·tan((90° − alt)/2), the horizon at r = Rh.
import { Body, Equator, Illumination, MoonPhase, Observer, Rotation_EQJ_EQD, SearchRiseSet, SiderealTime, type RotationMatrix } from 'astronomy-engine'

export const D2R = Math.PI / 180
export const R2D = 180 / Math.PI
/** The obliquity used for the plate's tropics (the mean value of our era; the retes' own makers used about 23.5°). */
export const OBLIQUITY = 23.44
export const norm360 = (x: number) => ((x % 360) + 360) % 360
const sgnAngle = (x: number) => norm360(x + 180) - 180

export type LatLng = { lat: number; lng: number }

/** Local apparent sidereal time in degrees (astronomy-engine's Greenwich apparent sidereal time plus the longitude). */
export const lstDeg = (at: Date, lng: number) => norm360(SiderealTime(at) * 15 + lng)

/** J2000 (the catalogue's) → equator and equinox of the date, as astronomy-engine's precession-nutation rotation. */
export function precessor(at: Date): (ra: number, de: number) => [number, number] {
  const m: RotationMatrix = Rotation_EQJ_EQD(at)
  const r = m.rot
  return (ra, de) => {
    const a = ra * D2R, d = de * D2R
    const x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d)
    const X = r[0][0] * x + r[1][0] * y + r[2][0] * z
    const Y = r[0][1] * x + r[1][1] * y + r[2][1] * z
    const Z = r[0][2] * x + r[1][2] * y + r[2][2] * z
    return [norm360(Math.atan2(Y, X) * R2D), Math.asin(Math.max(-1, Math.min(1, Z))) * R2D]
  }
}

/** Hour angle and declination → altitude and azimuth (azimuth from north through east), degrees. */
export function horizontal(ha: number, dec: number, lat: number): { alt: number; az: number } {
  const h = ha * D2R, d = dec * D2R, p = lat * D2R
  const sa = Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(h)
  const alt = Math.asin(Math.max(-1, Math.min(1, sa)))
  const az = Math.atan2(-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(h))
  return { alt: alt * R2D, az: norm360(az * R2D) }
}
/** Altitude and azimuth → hour angle and declination, degrees. */
export function equatorial(alt: number, az: number, lat: number): { ha: number; dec: number } {
  const a = alt * D2R, z = az * D2R, p = lat * D2R
  const sd = Math.sin(a) * Math.sin(p) + Math.cos(a) * Math.cos(p) * Math.cos(z)
  const dec = Math.asin(Math.max(-1, Math.min(1, sd)))
  const ha = Math.atan2(-Math.cos(a) * Math.sin(z), Math.sin(a) * Math.cos(p) - Math.cos(a) * Math.sin(p) * Math.cos(z))
  return { ha: norm360(ha * R2D), dec: dec * R2D }
}

// ---- The astrolabe's projection (map view: north up, east right)
/** The radius of the equator for a plate whose Tropic of Capricorn has radius `rcap`. */
export const reqOf = (rcap: number, eps = OBLIQUITY) => rcap / Math.tan(((90 + eps) / 2) * D2R)
export function astrolabeXY(ra: number, dec: number, lst: number, req: number): [number, number] {
  const r = req * Math.tan(((90 - dec) / 2) * D2R)
  const phi = (lst - ra + 90) * D2R
  return [r * Math.cos(phi), r * Math.sin(phi)]
}
export function astrolabeInverse(dx: number, dy: number, lst: number, req: number): [number, number] {
  const r = Math.hypot(dx, dy)
  const dec = 90 - 2 * Math.atan(r / req) * R2D
  const ra = norm360(lst + 90 - Math.atan2(dy, dx) * R2D)
  return [ra, dec]
}
/** The city's horizon (almucantar 0) on the plate: points of altitude `alt` all around, in the astrolabe's projection. */
export function almucantar(lat: number, lst: number, req: number, alt = 0, n = 240): [number, number][] {
  const out: [number, number][] = []
  for (let k = 0; k <= n; k++) {
    const { ha, dec } = equatorial(alt, (360 * k) / n, lat)
    out.push(astrolabeXY(lst - ha, dec, lst, req))
  }
  return out
}

// ---- The zenith view (looking up: north up, east left)
export function zenithXY(alt: number, az: number, rh: number): [number, number] {
  const r = rh * Math.tan(((90 - alt) / 2) * D2R)
  return [-r * Math.sin(az * D2R), -r * Math.cos(az * D2R)]
}
export function zenithInverse(dx: number, dy: number, rh: number): { alt: number; az: number } {
  const r = Math.hypot(dx, dy)
  return { alt: 90 - 2 * Math.atan(r / rh) * R2D, az: norm360(Math.atan2(-dx, -dy) * R2D) }
}

// ---- A rete's calibration (web/public/sky/rete-calibration.json, from scripts/sky/calibrate-rete.py)
/** In the rete's own image: its centre and Tropic of Capricorn in pixels, and `th`, the image angle (degrees from +x,
 *  y down) of right ascension 0h; a star of right ascension α is at image angle th − α (the rete seen from its front). */
export type ReteCal = { file: string; w: number; h: number; cx: number; cy: number; rcap: number; th: number; working: boolean }

/** Where a star of the date's (ra, dec) lies in the rete image under this calibration. */
export function reteStarPixel(cal: ReteCal, ra: number, dec: number, eps = OBLIQUITY): [number, number] {
  const r = reqOf(cal.rcap, eps) * Math.tan(((90 - dec) / 2) * D2R)
  const a = (cal.th - ra) * D2R
  return [cal.cx + r * Math.cos(a), cal.cy + r * Math.sin(a)]
}
/** The rete image's placement on a plate centred at (0, 0) whose Capricorn has radius `rcap` on the screen, at sidereal
 *  time `lst`: scale, then rotation in degrees (clockwise on the screen), about the image's calibrated centre. The
 *  rete's right ascension α then lies at screen angle lst − α + 90°, as astrolabeXY puts the star. */
export function retePlacement(cal: ReteCal, lst: number, rcap: number): { scale: number; rot: number } {
  return { scale: rcap / cal.rcap, rot: norm360(lst + 90 - cal.th) }
}

// ---- The Sun and the Moon (astronomy-engine)
export type Bodies = {
  sun: { ra: number; dec: number; alt: number; az: number }
  moon: { ra: number; dec: number; alt: number; az: number; distKm: number }
  /** Sun–Moon–Earth angle, degrees: 0 full, 180 new. */
  phaseAngle: number
  /** The lit fraction of the disc, 0–1. */
  fraction: number
  /** The Moon's ecliptic longitude east of the Sun, 0–360: 0 new, 90 first quarter, 180 full, 270 last quarter. */
  elongation: number
  /** The bright limb's position angle, degrees from celestial north through east (Meeus 48.5). */
  limbPA: number
}
export function bodies(at: Date, place: LatLng): Bodies {
  const obs = new Observer(place.lat, place.lng, 0)
  const lst = lstDeg(at, place.lng)
  const s = Equator(Body.Sun, at, obs, true, true)
  const m = Equator(Body.Moon, at, obs, true, true)
  const sRa = s.ra * 15, mRa = m.ra * 15
  const sh = horizontal(lst - sRa, s.dec, place.lat), mh = horizontal(lst - mRa, m.dec, place.lat)
  const il = Illumination(Body.Moon, at)
  const a0 = sRa * D2R, d0 = s.dec * D2R, a = mRa * D2R, d = m.dec * D2R
  const limbPA = norm360(Math.atan2(Math.cos(d0) * Math.sin(a0 - a), Math.sin(d0) * Math.cos(d) - Math.cos(d0) * Math.sin(d) * Math.cos(a0 - a)) * R2D)
  return {
    sun: { ra: sRa, dec: s.dec, alt: sh.alt, az: sh.az },
    moon: { ra: mRa, dec: m.dec, alt: mh.alt, az: mh.az, distKm: m.dist * 149597870.7 },
    phaseAngle: il.phase_angle,
    fraction: il.phase_fraction,
    elongation: MoonPhase(at),
    limbPA,
  }
}

// ---- The five naked-eye planets (the sky viewer, 1.3.1): astronomy-engine's own positions, the same shape as the Sun's
export const PLANETS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'] as const
export type PlanetId = (typeof PLANETS)[number]
export type PlanetPlace = { id: PlanetId; ra: number; dec: number; alt: number; az: number; mag: number }
const PLANET_BODY: Record<PlanetId, Body> = { mercury: Body.Mercury, venus: Body.Venus, mars: Body.Mars, jupiter: Body.Jupiter, saturn: Body.Saturn }
/** Where the five planets are at `at` for `place` (equator of the date, as `bodies`), with their visual magnitudes. */
export function planets(at: Date, place: LatLng): PlanetPlace[] {
  const obs = new Observer(place.lat, place.lng, 0)
  const lst = lstDeg(at, place.lng)
  return PLANETS.map((id) => {
    const e = Equator(PLANET_BODY[id], at, obs, true, true)
    const ra = e.ra * 15
    const h = horizontal(lst - ra, e.dec, place.lat)
    return { id, ra, dec: e.dec, alt: h.alt, az: h.az, mag: Illumination(PLANET_BODY[id], at).mag }
  })
}

export const PHASES = ['new', 'waxingCrescent', 'firstQuarter', 'waxingGibbous', 'full', 'waningGibbous', 'lastQuarter', 'waningCrescent'] as const
export type PhaseName = (typeof PHASES)[number]
/** The phase's name from the elongation: the four quarters within ±7.5° of their exact moment, the rest between. */
export function phaseName(elongation: number): PhaseName {
  const e = norm360(elongation)
  const near = (x: number) => Math.abs(sgnAngle(e - x)) <= 7.5
  if (near(0)) return 'new'
  if (near(90)) return 'firstQuarter'
  if (near(180)) return 'full'
  if (near(270)) return 'lastQuarter'
  if (e < 90) return 'waxingCrescent'
  if (e < 180) return 'waxingGibbous'
  if (e < 270) return 'waningGibbous'
  return 'waningCrescent'
}

/** Whether `at` is in the evening after the day's sunset (the night then belongs to the next Hijri day), or the Sun is
 *  up. The last sunset by astronomy-engine, compared with the local date in the place's time zone. */
export function nightOf(at: Date, place: LatLng & { timeZone: string }): { evening: boolean; sunUp: boolean } {
  const obs = new Observer(place.lat, place.lng, 0)
  const lastSet = SearchRiseSet(Body.Sun, obs, -1, at, -1.2)
  const lastRise = SearchRiseSet(Body.Sun, obs, +1, at, -1.2)
  const ymd = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: place.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
  const sunUp = !!lastRise && (!lastSet || lastRise.date.getTime() > lastSet.date.getTime())
  const evening = !sunUp && !!lastSet && ymd(lastSet.date) === ymd(at)
  return { evening, sunUp }
}

// ---- The time of the sky (improvement 3): four looks by the app's own prayer times
export type SkyTime = 'night' | 'fajr' | 'day' | 'maghrib'
/** The app's six states (web/src/v2/home/sky-state.ts, adhan's current prayer) → the four looks of the options. */
export function skyTimeOf(state: 'night' | 'fajr' | 'morning' | 'dhuhr' | 'asr' | 'maghrib' | null, sunAlt: number, evening = false): SkyTime {
  if (state === 'night' || state === 'fajr' || state === 'maghrib') return state
  if (state) return 'day'
  // No city yet (no prayer times on the line): by the Sun's altitude at the sky's stand-in place, the twilights at
  // −18° as Fajr's and Isha's common angle.
  if (sunAlt > 0) return 'day'
  if (sunAlt > -18) return evening ? 'maghrib' : 'fajr'
  return 'night'
}
