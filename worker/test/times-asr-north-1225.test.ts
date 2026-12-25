// Asr past 55°, where the library's is some minutes off for weeks (the review of the prayer times, 25 December 2026;
// web/src/daily/prayer-edge.ts ASR_FROM): one day put right and the next one not made it jump to and fro.
import { describe, expect, it } from 'vitest'
import { Body, Equator, Horizon, Observer, SearchHourAngle } from '../../web/node_modules/astronomy-engine'
import { dayObject, type LatLng, type Ymd } from '../../web/src/daily/prayer'

const MIN = 60_000
const DAY = 86_400_000
const dayOf = (t: number): Ymd => {
  const d = new Date(t)
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }
}

describe('Asr in the north, where the library’s is some minutes off for weeks', () => {
  const NORTH: [string, LatLng][] = [
    ['Reykjavik', { lat: 64.1355, lng: -21.8954 }],
    ['Anchorage', { lat: 61.2181, lng: -149.9003 }],
    ['Juneau', { lat: 58.3019, lng: -134.4197 }],
    ['Trondheim', { lat: 63.4305, lng: 10.3951 }],
  ]
  it.each(NORTH)('%s: no day’s stands apart from the days on both sides of it', (_n, at) => {
    const asr = Array.from({ length: 367 }, (_, i) => dayObject(at, dayOf(Date.UTC(2027, 0, 1) + (i - 1) * DAY), { method: 'MuslimWorldLeague', ramadan: false }).pt.asr.getTime())
    for (let i = 1; i < 366; i++) expect(Math.abs(asr[i - 1] - 2 * asr[i] + asr[i + 1]) / MIN, new Date(asr[i]).toISOString()).toBeLessThanOrEqual(2)
  })
  it.each(NORTH)('%s: by its shadow, to a minute and a half by another almanac', (_n, at) => {
    const o = new Observer(at.lat, at.lng, 0)
    const sun = (t: number) => {
      const e = Equator(Body.Sun, new Date(t), o, true, false)
      return { dec: e.dec, height: Horizon(new Date(t), o, e.ra, e.dec).altitude }
    }
    for (let u = Date.UTC(2027, 0, 1); u < Date.UTC(2028, 0, 1); u += 5 * DAY) {
      const noon = SearchHourAngle(Body.Sun, o, 0, new Date(u + (720 - 4 * at.lng) * MIN - DAY / 2), 1).time.date.getTime()
      const want = (Math.atan(1 / (1 + Math.tan((Math.abs(at.lat - sun(noon).dec) * Math.PI) / 180))) * 180) / Math.PI
      const asr = dayObject(at, dayOf(u), { method: 'MuslimWorldLeague', ramadan: false }).pt.asr.getTime()
      // the sun passes that height within a minute and a half of it
      expect(sun(asr - 1.5 * MIN).height, new Date(u).toISOString()).toBeGreaterThan(want)
      expect(sun(asr + 1.5 * MIN).height, new Date(u).toISOString()).toBeLessThan(want)
    }
  })
})
