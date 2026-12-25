// Inside the polar circle, on the first and last days that have a sunset or a sunrise (the coordinator's decision, 25 December
// 2026; web/src/daily/prayer-edge.ts bySun): where the sun truly sets, Maghrib is its setting, and no Maghrib is shown with the
// sun up; where it truly rises, sunrise is its rising. Where it does not, the time is an estimate and stays as it was, to the
// minute, until the reviewer's word (docs/SHARIA_REVIEW_QUEUE.md).
import { describe, expect, it } from 'vitest'
import { Body, Equator, Horizon, Observer } from '../../web/node_modules/astronomy-engine'
import { dayObject, dayTimes, isRamadan, type LatLng, type Method, type Ymd } from '../../web/src/daily/prayer'

const MIN = 60_000
const DAY = 86_400_000
const ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const TOWN = {
  Bodo: { lat: 67.28, lng: 14.405 },
  Tromso: { lat: 69.6492, lng: 18.9553 },
  Longyearbyen: { lat: 78.2232, lng: 15.6267 },
  Utqiagvik: { lat: 71.2906, lng: -156.7886 },
  Inuvik: { lat: 68.3607, lng: -133.723 },
  Vorkuta: { lat: 67.4974, lng: 64.0601 },
  Ilulissat: { lat: 69.2198, lng: -51.0986 },
  Murmansk: { lat: 68.9585, lng: 33.0827 },
  Rovaniemi: { lat: 66.5039, lng: 25.7294 },
  Kiruna: { lat: 67.8558, lng: 20.2253 },
} satisfies Record<string, LatLng>
type Town = keyof typeof TOWN
const ymd = (s: string): Ymd => ({ y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) })
const dayOf = (u: number) => new Date(u).toISOString().slice(0, 10)
const times = (town: Town, day: string, method: Method = 'MuslimWorldLeague', ramadan: 'auto' | boolean = 'auto') => dayTimes(TOWN[town], ymd(day), { method, ramadan })
/** The sun's centre by another almanac than the engine's own; the horizon of sunset is 50 minutes of arc under it. */
const height = (at: LatLng, t: number) => {
  const o = new Observer(at.lat, at.lng, 0)
  const e = Equator(Body.Sun, new Date(t), o, true, false)
  return Horizon(new Date(t), o, e.ra, e.dec).altitude
}
const HORIZON = -50 / 60

// The United States Naval Observatory's sunrise and sunset (aa.usno.navy.mil/api/rstt/oneday, read 25 December 2026), in the
// hours east of Greenwich that were asked for. The setting is of that day's evening, after its midnight where it is written +.
// null: the almanac has none on that side of the day, and the app's stays the estimate it was.
const USNO: [Town, string, number, string | null, string | null][] = [
  ['Bodo', '2027-05-30', 2, '01:31', '+00:44'],
  ['Bodo', '2027-05-31', 2, '01:15', null],
  ['Bodo', '2027-07-13', 2, null, '+00:41'],
  ['Bodo', '2027-07-14', 2, '01:36', '+00:29'],
  ['Tromso', '2027-01-15', 1, '11:35', '12:13'],
  ['Tromso', '2027-01-16', 1, '11:16', '12:32'],
  ['Tromso', '2027-11-26', 1, '10:53', '12:09'],
  ['Tromso', '2027-11-27', 1, '11:12', '11:51'],
  ['Tromso', '2027-05-17', 2, '01:22', '+00:19'],
  ['Tromso', '2027-05-18', 2, '01:01', null],
  ['Tromso', '2027-07-26', 2, null, '+00:17'],
  ['Tromso', '2027-07-27', 2, '01:25', '+00:02'],
  ['Longyearbyen', '2027-02-16', 1, '11:21', '13:04'],
  ['Longyearbyen', '2027-02-17', 1, '10:56', '13:29'],
  ['Longyearbyen', '2027-10-26', 1, '11:01', '12:20'],
  ['Longyearbyen', '2027-04-17', 2, '02:13', '+00:04'],
  ['Longyearbyen', '2027-04-18', 2, '01:47', null],
  ['Longyearbyen', '2027-08-24', 2, null, '+00:45'],
  ['Longyearbyen', '2027-08-25', 2, '01:17', '+00:02'],
  ['Longyearbyen', '2027-08-26', 2, '01:59', '23:39'],
  ['Utqiagvik', '2027-08-01', -8, null, '+02:07'],
  ['Utqiagvik', '2027-08-02', -8, '03:01', '+01:46'],
  // the sun is up for some ten minutes: the first day of it, or the last
  ['Inuvik', '2028-01-06', -7, '13:56', '14:06'],
  ['Vorkuta', '2027-12-27', 3, '10:38', '10:51'],
  ['Vorkuta', '2029-12-16', 3, '10:32', '10:47'],
  ['Ilulissat', '2027-01-12', -2, '13:27', '13:39'],
]

describe('the first and the last days with a sunset or a sunrise', () => {
  it.each(USNO)('%s, %s: sunrise and Maghrib by the Naval Observatory, to two minutes', (town, day, east, rise, set) => {
    const t = times(town, day)
    const at = (s: string) => Date.parse(`${day}T${s.replace('+', '')}:00Z`) - east * 60 * MIN + (s[0] === '+' ? DAY : 0)
    if (rise) expect(Math.abs(t.sunrise.getTime() - at(rise)) / MIN, `sunrise ${t.sunrise.toISOString()}`).toBeLessThanOrEqual(2)
    if (set) expect(Math.abs(t.maghrib.getTime() - at(set)) / MIN, `Maghrib ${t.maghrib.toISOString()}`).toBeLessThanOrEqual(2)
    for (let i = 1; i < 6; i++) expect(t[ORDER[i]].getTime(), `${ORDER[i - 1]} then ${ORDER[i]}`).toBeGreaterThan(t[ORDER[i - 1]].getTime())
  })
  it('Longyearbyen’s first sun of 2027 is in Ramadan, and the fast ends with its setting', () => {
    expect([isRamadan(ymd('2027-02-15')), isRamadan(ymd('2027-02-16'))]).toEqual([true, true])
    expect(times('Longyearbyen', '2027-02-16', 'UmmAlQura').iftar.toISOString()).toBe('2027-02-16T12:04:00.000Z')
    // Umm al-Qura's Isha: two hours after it in Ramadan, an hour and a half out of it
    const gap = (ramadan: boolean) => { const t = times('Longyearbyen', '2027-02-16', 'UmmAlQura', ramadan); return (t.isha.getTime() - t.maghrib.getTime()) / MIN }
    expect([gap(true), gap(false)]).toEqual([120, 90])
  })
  it('Isha and Fajr by the rule they had, from the true sunset and the true sunrise: a seventh of the night', () => {
    // Bodø, the night of 13 July: from 00:42 to 01:35
    const t = times('Bodo', '2027-07-13')
    const night = times('Bodo', '2027-07-14').sunrise.getTime() - t.maghrib.getTime()
    expect(Math.abs(t.isha.getTime() - t.maghrib.getTime() - night / 7)).toBeLessThanOrEqual(MIN)
    // the last morning of it, 31 May: the night that went before, 29 minutes
    const last = times('Bodo', '2027-05-31')
    const went = last.sunrise.getTime() - times('Bodo', '2027-05-30').maghrib.getTime()
    expect(Math.abs(last.sunrise.getTime() - last.fajr.getTime() - went / 7)).toBeLessThanOrEqual(MIN)
  })
  it('the minutes a method adds stay: Diyanet’s Maghrib seven after sunset, its sunrise seven before', () => {
    const [own, tr] = (['MuslimWorldLeague', 'Turkey'] as const).map((m) => times('Tromso', '2027-01-15', m))
    expect((tr.maghrib.getTime() - own.maghrib.getTime()) / MIN).toBe(7)
    expect((tr.sunrise.getTime() - own.sunrise.getTime()) / MIN).toBe(-7)
  })
})

describe('the days without a sunset or without a sunrise: as they were', () => {
  // the six of the app on 25 December 2026, before this change, in Greenwich's hours
  const WAS: [Town, string, Method, string][] = [
    ['Bodo', '2027-06-01', 'MuslimWorldLeague', '05-31T23:26 05-31T23:31 06-01T11:01 06-01T15:55 06-01T22:41 06-01T22:46'],
    ['Bodo', '2027-06-21', 'MuslimWorldLeague', '06-20T22:40 06-20T23:05 06-21T11:09 06-21T16:02 06-21T20:38 06-21T21:03'],
    ['Bodo', '2027-07-05', 'MuslimWorldLeague', '07-04T22:40 07-04T23:05 07-05T11:09 07-05T16:02 07-05T20:38 07-05T21:03'],
    ['Bodo', '2027-07-12', 'MuslimWorldLeague', '07-11T22:40 07-11T23:05 07-12T11:09 07-12T16:02 07-12T20:38 07-12T21:03'],
    ['Tromso', '2027-01-05', 'MuslimWorldLeague', '01-05T07:03 01-05T10:16 01-05T10:55 01-05T11:00 01-05T11:33 01-05T14:46'],
    ['Tromso', '2027-01-14', 'MuslimWorldLeague', '01-14T07:03 01-14T10:16 01-14T10:55 01-14T11:00 01-14T11:33 01-14T14:46'],
    ['Tromso', '2027-06-20', 'UmmAlQura', '06-19T23:15 06-19T23:21 06-20T10:41 06-20T15:29 06-20T22:15 06-20T23:45'],
    ['Tromso', '2027-11-28', 'MuslimWorldLeague', '11-28T06:36 11-28T09:53 11-28T10:32 11-28T10:37 11-28T11:09 11-28T14:26'],
    ['Tromso', '2027-12-21', 'MoonsightingCommittee', '12-21T08:02 12-21T09:53 12-21T10:36 12-21T10:37 12-21T11:12 12-21T12:56'],
    ['Longyearbyen', '2027-02-08', 'MuslimWorldLeague', '02-08T07:10 02-08T10:17 02-08T11:13 02-08T11:20 02-08T12:08 02-08T15:15'],
    ['Longyearbyen', '2027-02-15', 'MuslimWorldLeague', '02-15T07:10 02-15T10:17 02-15T11:13 02-15T11:20 02-15T12:08 02-15T15:15'],
    ['Longyearbyen', '2027-02-15', 'UmmAlQura', '02-15T07:10 02-15T10:17 02-15T11:12 02-15T11:20 02-15T12:08 02-15T14:08'],
    ['Longyearbyen', '2027-06-01', 'Turkey', '05-31T23:58 06-01T00:06 06-01T11:02 06-01T15:02 06-01T22:08 06-01T22:16'],
    ['Longyearbyen', '2027-12-01', 'MuslimWorldLeague', '12-01T06:21 12-01T09:31 12-01T10:43 12-01T10:45 12-01T11:50 12-01T15:00'],
    ['Utqiagvik', '2027-07-20', 'NorthAmerica', '07-20T10:59 07-20T11:31 07-20T22:34 07-21T03:14 07-21T07:38 07-21T08:10'],
  ]
  it.each(WAS)('%s, %s, %s', (town, day, method, six) => {
    const t = times(town, day, method)
    expect(ORDER.map((k) => t[k].toISOString().slice(5, 16)).join(' ')).toBe(six)
  })
  it('and the side of a day that has none: the sunrise of the first evening, the Maghrib of the last morning', () => {
    expect(times('Bodo', '2027-07-13').sunrise.toISOString()).toBe('2027-07-12T23:05:00.000Z')
    expect(times('Bodo', '2027-05-31').maghrib.toISOString()).toBe('2027-05-31T22:41:00.000Z')
  })
})

describe('every day of two years, in ten towns inside the circle', () => {
  it.each(Object.keys(TOWN) as Town[])('%s: no Maghrib with the sun up where it sets, no sunrise with the sun up or long down, the six in their order', (town) => {
    const at = TOWN[town]
    for (const method of ['MuslimWorldLeague', 'MoonsightingCommittee', 'UmmAlQura'] as const) {
      // what the method adds to the two (the Moonsighting Committee: three minutes to Maghrib)
      const late = method === 'MoonsightingCommittee' ? 3 * MIN : 0
      for (let u = Date.UTC(2027, 0, 1); u < Date.UTC(2029, 0, 1); u += DAY) {
        const t = dayObject(at, ymd(dayOf(u)), { method, ramadan: false }).pt
        for (let i = 1; i < 6; i++) expect(t[ORDER[i]].getTime(), `${method} ${dayOf(u)}: ${ORDER[i - 1]} then ${ORDER[i]}`).toBeGreaterThan(t[ORDER[i - 1]].getTime())
        const noon = u + (720 - 4 * at.lng) * MIN
        // it truly rises and sets where it stands clear of the horizon at noon and clear under it at the two midnights
        const clear = (end: number) => height(at, noon) > HORIZON + 0.05 && height(at, end) < HORIZON - 0.05
        for (const [side, end, ms] of [[-1, noon - DAY / 2, t.sunrise.getTime()], [1, noon + DAY / 2, t.maghrib.getTime() - late]] as const) {
          if (!clear(end)) continue
          const say = `${method} ${dayOf(u)} ${side < 0 ? 'sunrise' : 'Maghrib'} ${new Date(ms).toISOString()}`
          // two minutes to the day's side the sun is up, two minutes to the night's it is down
          expect(height(at, ms - side * 2 * MIN), say).toBeGreaterThan(HORIZON - 0.01)
          expect(height(at, ms + side * 2 * MIN), say).toBeLessThan(HORIZON + 0.01)
        }
      }
    }
  }, 60_000)
})
