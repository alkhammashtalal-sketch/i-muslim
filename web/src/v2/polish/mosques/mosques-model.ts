// The premium mosques screen's arithmetic (relay/w1/topics/mosques-premium.md, addendum 14 Dec 18:40), pure, on the device:
//   - the walk: round(distance ÷ 80 m) minutes, never under one, written «نحو» (item 3); worked out here from the
//     coordinates the phone holds, never by a service (the location is sent nowhere for it);
//   - «طريقك إلى الصلاة»: leave = adhan − walk − margin, arrive = adhan − margin (item 3), for the next adhan after now
//     among yesterday's, today's and tomorrow's, so a late Isha after midnight and a Fajr after it are both found;
//   - «حولك» (item 8): the rings of 500 m, 1, 2 and 3 km on a square-root scale (so the near ones do not crowd the
//     middle), each mosque at its bearing from true north and its distance, a mosque past 3 km on the rim; with the
//     compass on, the whole disc turned by the phone's heading so «أمامك» is up; the Qibla's bearing the Qibla screen's
//     own (daily/qibla.ts qiblaBearing, adhan-js).
import type { DayTimes } from '../../../daily/prayer'
import type { LatLng } from '../../../daily/prayer'
import { distanceM } from '../../../daily/mosques'
import { FIVE_PRAYERS, type PrayerOfFive, type SavedMosque } from '../../../daily/saved-mosques'

/** Metres walked in a minute (item 3). */
export const WALK_M_PER_MIN = 80
/** The walk in whole minutes, never under one. */
export const walkMinutes = (metres: number) => Math.max(1, Math.round(metres / WALK_M_PER_MIN))

/** The disc's outer ring and the list's radius (worker/src/mosques.ts RADIUS_M). */
export const DISC_M = 3000
export const RINGS = [500, 1000, 2000, 3000] as const
/** A distance as a fraction of the disc's radius, on the square-root scale; past the rim, the rim. */
export const ringScale = (metres: number) => Math.sqrt(Math.min(Math.max(0, metres), DISC_M) / DISC_M)

/** The initial great-circle bearing from `a` to `b`, in degrees clockwise from true north. */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const r = (x: number) => (x * Math.PI) / 180
  const p1 = r(a.lat)
  const p2 = r(b.lat)
  const dl = r(b.lng - a.lng)
  const y = Math.sin(dl) * Math.cos(p2)
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)
  return (((Math.atan2(y, x) * 180) / Math.PI) % 360 + 360) % 360
}

/** A point of the disc as fractions of its box (0..1, the middle at 0.5): `f` of the radius `rimFrac` out, at `deg` on
 *  the screen (0 up, clockwise). */
export function onDisc(f: number, deg: number, rimFrac: number) {
  const t = (deg * Math.PI) / 180
  return { x: 0.5 + f * rimFrac * Math.sin(t), y: 0.5 - f * rimFrac * Math.cos(t) }
}

/** Where a bearing falls on the screen: the bearing less the phone's heading when the compass turns the disc. */
export const screenDeg = (bearing: number, heading: number | null) => (((bearing - (heading ?? 0)) % 360) + 360) % 360

export type Trip = { prayer: PrayerOfFive; adhan: number; arrive: number; leave: number; walk: number; margin: number }

/** leave = adhan − walk − margin; arrive = adhan − margin (ms since 1970). */
export const tripOf = (prayer: PrayerOfFive, adhan: number, walk: number, margin: number): Trip => ({ prayer, adhan, arrive: adhan - margin * 60_000, leave: adhan - (walk + margin) * 60_000, walk, margin })

/** The next adhan after `now` among the days given (yesterday's, today's and tomorrow's, as the alerts' plan reads them),
 *  with its trip. Null when none (no times). */
export function nextTrip(now: number, days: readonly Pick<DayTimes, PrayerOfFive>[], walk: number, margin: number, prayers: readonly PrayerOfFive[] = FIVE_PRAYERS): Trip | null {
  let best: Trip | null = null
  for (const t of days)
    for (const p of prayers) {
      const at = t[p]?.getTime()
      if (!Number.isFinite(at) || at <= now) continue
      if (!best || at < best.adhan) best = tripOf(p, at, walk, margin)
    }
  return best
}

/** The same mosque in two lists: the same id, or the same place within 25 m (Apple Maps' ids are its own per search). */
export const sameMosque = (a: Pick<SavedMosque, 'id' | 'lat' | 'lng'> | null | undefined, b: Pick<SavedMosque, 'id' | 'lat' | 'lng'> | null | undefined) =>
  !!a && !!b && (a.id === b.id || distanceM(a, b) < 25)

/** A saved mosque past this distance from where the phone is now gives no alert (the place changed far away). */
export const LEAVE_FAR_M = 5000
