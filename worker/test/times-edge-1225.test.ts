// adhan's three times where its one step fails (web/src/daily/prayer-edge.ts; found by the review of the 64 alerts, 25
// December 2026): Isha hours early on the first night after midsummer that the sun reaches its angle, Fajr the other way
// round, and Asr anywhere at the edges of a polar winter. Held here against the library itself (nothing else changes, to the
// bit) and against another almanac than the repair's own (astronomy-engine).
import { describe, expect, it } from 'vitest'
import { Body, Equator, Horizon, Observer } from '../../web/node_modules/astronomy-engine'
import { Coordinates, HighLatitudeRule, PrayerTimes, Rounding, SunnahTimes } from '../../web/node_modules/adhan'
import { autoRule } from '../../web/src/daily/method-auto'
import { dayObject, dayTimes, isRamadan, methodParams, METHODS, type AsrSchool, type LatLng, type Method, type Ymd } from '../../web/src/daily/prayer'
import { edgeTimes, FROM_LAT } from '../../web/src/daily/prayer-edge'

const MIN = 60_000
const DAY = 86_400_000
const ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
type Six = Record<(typeof ORDER)[number], Date>
const dayOf = (t: number): Ymd => {
  const d = new Date(t)
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }
}
const ymd = (s: string, k = 0) => dayOf(Date.parse(`${s}T00:00:00Z`) + k * DAY)
/** The library's own times, with nothing of ours. */
const library = (at: LatLng, day: Ymd, method: Method, asr: AsrSchool = 'shafi') => new PrayerTimes(new Coordinates(at.lat, at.lng), new Date(day.y, day.m - 1, day.d), methodParams(method, asr, at))
const ours = (at: LatLng, day: Ymd, method: Method, asr: AsrSchool = 'shafi') => dayObject(at, day, { method, asr, ramadan: false }).pt as unknown as Six
const clock = (d: Date, timeZone: string) => new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d)
/** The sun's height by astronomy-engine, its centre and no refraction, as the methods' angles are. */
const height = (at: LatLng, d: Date) => {
  const o = new Observer(at.lat, at.lng, 0)
  const e = Equator(Body.Sun, d, o, true, false)
  return Horizon(d, o, e.ra, e.dec).altitude
}

// A city of the app's list, its place, zone and country; the day; the library's false Isha, and the one the app says
const FALSE_ISHA: [string, LatLng, string, string, string, string, string][] = [
  // (by the phone's own place: on a day the false evening falls on a band of latitude some hundred metres wide, here the city's north)
  ['Hamburg', { lat: 53.589, lng: 9.993 }, 'Europe/Berlin', 'DE', '2029-07-26', '18:51', '01:01'],
  ['Southampton', { lat: 50.904, lng: -1.4043 }, 'Europe/London', 'GB', '2027-07-18', '20:44', '22:23'],
  ['Naro-Fominsk, by Moscow', { lat: 55.3875, lng: 36.7331 }, 'Europe/Moscow', 'RU', '2027-08-03', '19:58', '00:12'],
  ['Kyiv', { lat: 50.4547, lng: 30.5238 }, 'Europe/Kyiv', 'UA', '2028-07-07', '20:13', '00:46'],
  ['Alfreton', { lat: 53.0977, lng: -1.3838 }, 'Europe/London', 'GB', '2028-07-28', '12:20', '22:15'],
  ['Halmstad', { lat: 56.6745, lng: 12.8568 }, 'Europe/Stockholm', 'SE', '2028-08-07', '18:12', '00:44'],
]

describe('an evening the library gives a false Isha', () => {
  it.each(FALSE_ISHA)('%s: before Maghrib in the library, in its place in the app', (_n, at, zone, country, day, was, now) => {
    const { method } = autoRule({ country })
    const lib = library(at, ymd(day), method)
    const t = ours(at, ymd(day), method)
    expect(lib.isha.getTime()).toBeLessThan(lib.maghrib.getTime())
    expect([clock(lib.isha, zone), clock(t.isha, zone)]).toEqual([was, now])
    // the first evening of the summer the sun reaches the angle: at it (the evening before had a seventh of the night)
    if (method !== 'MoonsightingCommittee') expect(Math.abs(height(at, t.isha) + methodParams(method, 'shafi', at).ishaAngle)).toBeLessThan(0.1)
    // the Moonsighting Committee's between the evenings on both sides of it, which are the library's own
    else {
    const near = [-1, 1].map((k) => {
      const isha = ours(at, ymd(day, k), method).isha
      expect(isha.getTime()).toBe(library(at, ymd(day, k), method).isha.getTime())
      return isha.getTime() - k * DAY
    })
    expect(t.isha.getTime()).toBeLessThanOrEqual(Math.max(...near) + MIN)
    expect(t.isha.getTime()).toBeGreaterThanOrEqual(Math.min(...near) - MIN)
    }
    // and nothing else of that day
    for (const k of ORDER) if (k !== 'isha' && (k !== 'fajr' || method === 'MoonsightingCommittee')) expect(t[k].getTime(), k).toBe(lib[k].getTime())
  })
  it('a Fajr too early, and one too late: at the angle’s own moment, by another almanac', () => {
    // from FROM_LAT to 48° the app's rule is the middle of the night: the angle comes before it, on the evenings the sun only just
    // reaches it (a false Isha by more than some minutes was found in no town of the list there)
    const rows: [LatLng, string, Method, number, number][] = [
      [{ lat: 47.979, lng: -122.202 }, '2027-07-12', 'Singapore', 20, 12], // Everett
      [{ lat: 47.642, lng: -122.08 }, '2033-07-04', 'Egyptian', 19.5, 10], // Sammamish
      [{ lat: 47.756, lng: -122.341 }, '2032-07-05', 'Egyptian', 19.5, -570], // Shoreline: the library's nine hours and a half after it
      [{ lat: 47.532, lng: 21.624 }, '2028-06-04', 'Singapore', 20, -25], // Debrecen
    ]
    for (const [at, day, method, angle, off] of rows) {
      const [lib, t] = [library(at, ymd(day), method).fajr, ours(at, ymd(day), method).fajr]
      expect((t.getTime() - lib.getTime()) / MIN, day).toBeCloseTo(off, -0.5)
      expect(Math.abs(height(at, t) + angle), `${day}: the sun ${height(at, t).toFixed(2)}`).toBeLessThan(0.05)
    }
  })
  it('and an Isha too late, where the middle of the night is the rule: the same', () => {
    // Punta Arenas and its neighbours, by the rule the library alone would give them
    const rows: ['isha' | 'fajr', LatLng, string][] = [
      ['isha', { lat: -53.1628, lng: -70.9092 }, '2027-01-21'],
      ['isha', { lat: -51.6253, lng: -69.2523 }, '2027-01-14'],
      ['fajr', { lat: -51.7299, lng: -72.506 }, '2028-01-20'],
    ]
    for (const [k, at, day] of rows) {
      const angle = k === 'isha' ? 17 : 18
      const { y, m, d } = ymd(day)
      const p = methodParams('MuslimWorldLeague', 'shafi', at)
      p.highLatitudeRule = HighLatitudeRule.MiddleOfTheNight
      const [c, date] = [new Coordinates(at.lat, at.lng), new Date(y, m - 1, d)]
      const [lib, t] = [new PrayerTimes(c, date, p)[k], edgeTimes(c, date, p)[k]]
      expect(Math.abs(lib.getTime() - t.getTime()), day).toBeGreaterThan(10 * MIN)
      expect(Math.abs(height(at, t) + angle), `${day}: the sun ${height(at, t).toFixed(2)}`).toBeLessThan(0.05)
    }
  })
})

describe('the edges of a polar winter', () => {
  it('Murmansk, the first days the sun is back: Asr by its shadow, between Dhuhr and Maghrib of the same day', () => {
    const at = { lat: 68.9678, lng: 33.0992 }
    // the library's: an hour after its true place, after Maghrib, eleven days early
    expect([14, 15, 16].map((d) => library(at, { y: 2027, m: 1, d }, 'MuslimWorldLeague').asr.toISOString().slice(0, 16))).toEqual(['2027-01-14T11:01', '2027-01-15T12:14', '2027-01-05T21:55'])
    for (let k = -30; k < 60; k++) {
      const day = ymd('2027-01-15', k)
      const t = ours(at, day, 'MuslimWorldLeague')
      expect(t.asr.getTime(), JSON.stringify(day)).toBeGreaterThan(t.dhuhr.getTime())
      expect(t.asr.getTime(), JSON.stringify(day)).toBeLessThan(t.maghrib.getTime())
    }
  })
})

/** Towns from FROM_LAT to the far north and south, an ordinary one at each step, and years of every kind of summer. */
const NORTH: [string, LatLng, string][] = [
  ['Simferopol', { lat: 44.9572, lng: 34.1108 }, 'UA'],
  ['Budapest', { lat: 47.4984, lng: 19.0404 }, 'HU'],
  ['Seattle', { lat: 47.6062, lng: -122.3321 }, 'US'],
  ['Munich', { lat: 48.1374, lng: 11.5755 }, 'DE'],
  ['London', { lat: 51.5085, lng: -0.1257 }, 'GB'],
  ['Hamburg', { lat: 53.5507, lng: 9.993 }, 'DE'],
  ['Edinburgh', { lat: 55.9521, lng: -3.1965 }, 'GB'],
  ['Moscow', { lat: 55.7522, lng: 37.6156 }, 'RU'],
  ['Stockholm', { lat: 59.3294, lng: 18.0687 }, 'SE'],
  ['Reykjavik', { lat: 64.1355, lng: -21.8954 }, 'IS'],
  ['Tromsø', { lat: 69.6489, lng: 18.9551 }, 'NO'],
  ['Longyearbyen', { lat: 78.2233, lng: 15.6469 }, 'SJ'],
  ['Punta Arenas', { lat: -53.1628, lng: -70.9092 }, 'CL'],
  ['Ushuaia', { lat: -54.8108, lng: -68.3159 }, 'AR'],
]

describe('two years of every day, by each country’s own method and three others', () => {
  it.each(NORTH)('%s: the six in their order; what differs from the library is what the library has false', (_n, at, country) => {
    const own = autoRule({ country })
    const polar = Math.abs(at.lat) > 65
    for (const [method, asr] of [[own.method, own.asr ?? 'shafi'], ['MoonsightingCommittee', 'shafi'], ['Turkey', 'hanafi'], ['UmmAlQura', 'shafi']] as [Method, AsrSchool][])
      for (let u = Date.UTC(2027, 0, 1); u < Date.UTC(2029, 0, 1); u += DAY) {
        const day = dayOf(u)
        const lib = library(at, day, method, asr) as unknown as Six
        const t = ours(at, day, method, asr)
        const say = `${method} ${new Date(u).toISOString().slice(0, 10)}`
        for (let i = 1; i < 6; i++) expect(t[ORDER[i]].getTime(), `${say}: ${ORDER[i - 1]} then ${ORDER[i]}`).toBeGreaterThan(t[ORDER[i - 1]].getTime())
        if (polar) continue
        const p = methodParams(method, asr, at)
        for (const k of ORDER) {
          if (t[k].getTime() === lib[k].getTime()) continue
          expect(['fajr', 'asr', 'isha'], `${say}: ${k}`).toContain(k)
          // (every night of the far towns by every method: «past 48° the angle decides» below)
          if (k === 'asr' || at.lat < 0) continue
          // a night whose seventh ends within a minute of the angle
          if (Math.abs(t[k].getTime() - lib[k].getTime()) < 2 * MIN) continue
          // the library's stands where the sun is not at the angle, by more than ours and by more than its rounding
          const angle = k === 'fajr' ? p.fajrAngle : p.ishaAngle
          const off = (d: Date) => Math.abs(height(at, d) + angle)
          expect(off(lib[k]), `${say}: the library's ${k}`).toBeGreaterThan(Math.min(0.2, off(t[k])))
        }
      }
  }, 60_000)
})

describe('past 48°, on either side, the angle decides on every night the sun reaches it, a seventh of the night on the others (the south: the coordinator, 25 December 2026, items 9 and 25; the north: the reviewer’s answer to question 1)', () => {
  // The library asks for a seventh of the night above 48° north alone. With the middle of the night, on the nights the sun does not reach
  // Isha's angle, their Isha came after the Fajr that follows it, on 58 to 89 nights of two years. The seventh is for those nights. On the
  // others a prayer is at its own sign: a seventh there held Fajr back, which is the end of suhoor, by 25 to 107 minutes in Ramadan 1448.
  const SOUTH: [string, LatLng, string, string][] = [
    ['Ushuaia', { lat: -54.8108, lng: -68.3159 }, 'AR', 'America/Argentina/Ushuaia'],
    ['Río Grande', { lat: -53.7877, lng: -67.7097 }, 'AR', 'America/Argentina/Ushuaia'],
    ['Punta Arenas', { lat: -53.1628, lng: -70.9092 }, 'CL', 'America/Punta_Arenas'],
    ['Río Gallegos', { lat: -51.6253, lng: -69.2523 }, 'AR', 'America/Argentina/Rio_Gallegos'],
  ]
  const FAR: [string, LatLng, string, string][] = [
    ['Berlin', { lat: 52.5244, lng: 13.4105 }, 'DE', 'Europe/Berlin'],
    ['Copenhagen', { lat: 55.6759, lng: 12.5655 }, 'DK', 'Europe/Copenhagen'],
    ['Moscow', { lat: 55.7522, lng: 37.6156 }, 'RU', 'Europe/Moscow'],
    ['Stockholm', { lat: 59.3294, lng: 18.0687 }, 'SE', 'Europe/Stockholm'],
    ['Oslo', { lat: 59.9127, lng: 10.7461 }, 'NO', 'Europe/Oslo'],
    ['Helsinki', { lat: 60.1695, lng: 24.9354 }, 'FI', 'Europe/Helsinki'],
    ['Reykjavik', { lat: 64.1355, lng: -21.8954 }, 'IS', 'Atlantic/Reykjavik'],
  ]
  const BOTH = [...SOUTH, ...FAR]
  /** What the released app says: the library by its own recommended rule, the middle of the night in the whole of the south. */
  const released = (at: LatLng, { y, m, d }: Ymd, method: Method) => {
    const p = methodParams(method, 'shafi', at)
    p.highLatitudeRule = HighLatitudeRule.recommended(new Coordinates(at.lat, at.lng))
    expect(p.highLatitudeRule).toBe(HighLatitudeRule.MiddleOfTheNight)
    return new PrayerTimes(new Coordinates(at.lat, at.lng), new Date(y, m - 1, d), p) as unknown as Six
  }
  /** The sun's least height of the night before a day's noon (−1) or after it (+1), by the other almanac. */
  const lowest = (at: LatLng, dhuhr: number, side: 1 | -1) => Math.min(...[-10, -5, 0, 5, 10].map((k) => height(at, new Date(dhuhr + (side * DAY) / 2 + k * MIN))))

  it('the part of the night of a place is that of its latitude on the other side, by every method', () => {
    for (const method of METHODS)
      for (let lat = 0; lat <= 90; lat += 0.5) {
        const [north, south] = [lat, -lat].map((x) => methodParams(method, 'shafi', { lat: x, lng: 10 }).highLatitudeRule)
        expect(south, `${method} ${lat}`).toBe(north)
        expect(north, `${method} ${lat}`).toBe(lat > 48 ? HighLatitudeRule.SeventhOfTheNight : HighLatitudeRule.MiddleOfTheNight)
      }
  })
  it.each(BOTH)('%s: every night of Ramadan 1448: Fajr with the sun 18° down, Isha 17°; in the south as the released app has them, to the bit', (_n, at, country) => {
    const { method } = autoRule({ country })
    expect(method).toBe('MuslimWorldLeague')
    let nights = 0
    for (let u = Date.UTC(2027, 1, 1); u < Date.UTC(2027, 2, 15); u += DAY) {
      if (!isRamadan(dayOf(u))) continue
      nights++
      const say = new Date(u).toISOString().slice(0, 10)
      const t = ours(at, dayOf(u), method)
      expect(Math.abs(height(at, t.fajr) + 18), `${say} Fajr`).toBeLessThan(0.1)
      expect(Math.abs(height(at, t.isha) + 17), `${say} Isha`).toBeLessThan(0.1)
      if (at.lat > 0) continue
      const was = released(at, dayOf(u), method)
      for (const k of ORDER) expect(t[k].getTime(), `${say} ${k}`).toBe(was[k].getTime())
    }
    expect(nights).toBe(29)
  })
  it.each(BOTH)('%s: every night of two years by every method: at the angle where the sun reaches it, a seventh of the night where it does not; Maghrib, Isha, Fajr, sunrise in their order', (_n, at) => {
    const seen = { sign: 0, none: 0 }
    for (const method of METHODS) {
      const p = methodParams(method, 'shafi', at)
      const add = (k: 'fajr' | 'sunrise' | 'maghrib' | 'isha') => (p.methodAdjustments[k] || 0) * MIN
      for (let u = Date.UTC(2026, 11, 1); u < Date.UTC(2028, 11, 1); u += DAY) {
        const [eve, morn] = [ours(at, dayOf(u), method), ours(at, dayOf(u + DAY), method)]
        const say = `${method} the night of ${new Date(u).toISOString().slice(0, 10)}`
        const seq = [eve.maghrib, eve.isha, morn.fajr, morn.sunrise].map((d) => d.getTime())
        // (Tehran's Maghrib, by its angle, and a seventh of the night may fall in one minute, as in the library)
        for (let i = 1; i < 4; i++) expect(seq[i], `${say}: ${seq.map((x) => new Date(x).toISOString().slice(11, 16)).join(' ')}`).toBeGreaterThan(seq[i - 1] - (i === 1 && method === 'Tehran' ? MIN : 0))
        // the Moonsighting Committee's are its season's own minutes; Umm al-Qura's Isha and Qatar's are minutes after Maghrib
        if (method === 'MoonsightingCommittee') continue
        // (the night is from sunset: Tehran's Maghrib is by an angle of its own)
        const [set, rise] = [library(at, dayOf(u), method).sunset.getTime(), morn.sunrise.getTime() - add('sunrise')]
        const seventh = (rise - set) / 7
        // the times are of whole minutes: half a minute of the sun's fastest, and a whole one where the method rounds up (Singapore's)
        const minute = 0.25 * Math.cos((at.lat * Math.PI) / 180)
        const near = 0.03 + minute * (p.rounding === Rounding.Up ? 1 : 0.5)
        const low = lowest(at, eve.dhuhr.getTime(), 1)
        const by = (angle: number, time: Date, part: number, which: string) => {
          if (low < -angle - 0.02) {
            seen.sign++
            expect(Math.abs(height(at, time) + angle), `${say}: ${which}, the sun ${height(at, time).toFixed(2)}`).toBeLessThan(near)
          } else if (low > -angle + 0.02) {
            seen.none++
            // (three minutes: the library takes its seventh of the night that follows a day, for its Fajr too)
            expect(Math.abs(part - seventh) / MIN, `${say}: ${which}, ${part / MIN} minutes of ${seventh / MIN}`).toBeLessThanOrEqual(3)
          }
        }
        by(p.fajrAngle, new Date(morn.fajr.getTime() - add('fajr')), rise - (morn.fajr.getTime() - add('fajr')), 'Fajr')
        if (!p.ishaInterval) by(p.ishaAngle, new Date(eve.isha.getTime() - add('isha')), eve.isha.getTime() - add('isha') - set, 'Isha')
        // a night with neither sign: the five sevenths of it between them
        if (!p.ishaInterval && low > -Math.min(p.ishaAngle, p.fajrAngle)) expect((seq[2] - seq[1]) / MIN, `${say}: the night’s Isha, then the Fajr`).toBeGreaterThan(((rise - set) / MIN) * (5 / 7) - 12)
      }
    }
    expect(seen.none).toBeGreaterThan(300)
    expect(seen.sign).toBeGreaterThan(8000)
  }, 120_000)
  it('and each leaps twice a summer and no more, by some two hours and a half: the day its sign ends and the day it comes back', () => {
    const leaps = (at: LatLng, country: string) => {
      const { method } = autoRule({ country })
      const found: string[] = []
      let was: Six | null = null
      for (let u = Date.UTC(2026, 11, 1); u < Date.UTC(2027, 11, 1); u += DAY) {
        const t = ours(at, dayOf(u), method)
        for (const k of ['isha', 'fajr'] as const) {
          const by = was ? Math.round((t[k].getTime() - was[k].getTime() - DAY) / MIN) : 0
          if (Math.abs(by) > 35) found.push(`${k} ${new Date(u).toISOString().slice(0, 10)} ${by}`)
        }
        was = t
      }
      return found
    }
    expect(Object.fromEntries(SOUTH.map(([name, at, country]) => [name, leaps(at, country)]))).toEqual({
      Ushuaia: ['isha 2027-01-28 148', 'fajr 2027-02-01 -168', 'fajr 2027-11-11 158', 'isha 2027-11-14 -160'],
      'Río Grande': ['isha 2027-01-24 147', 'fajr 2027-01-29 -149', 'fajr 2027-11-15 162', 'isha 2027-11-18 -156'],
      'Punta Arenas': ['isha 2027-01-21 151', 'fajr 2027-01-26 -160', 'fajr 2027-11-17 152', 'isha 2027-11-20 -142'],
      'Río Gallegos': ['isha 2027-01-13 158', 'fajr 2027-01-20 -147', 'fajr 2027-11-24 156', 'isha 2027-11-28 -146'],
    })
    expect(Object.fromEntries(FAR.map(([name, at, country]) => [name, leaps(at, country)]))).toEqual({
      Berlin: ['fajr 2027-05-19 164', 'isha 2027-05-22 -144', 'isha 2027-07-21 150', 'fajr 2027-07-27 -151'],
      Copenhagen: ['fajr 2027-05-06 154', 'isha 2027-05-09 -156', 'isha 2027-08-04 147', 'fajr 2027-08-08 -165'],
      Moscow: ['fajr 2027-05-06 158', 'isha 2027-05-09 -163', 'isha 2027-08-04 153', 'fajr 2027-08-09 -151'],
      Stockholm: ['fajr 2027-04-24 156', 'isha 2027-04-26 -149', 'isha 2027-08-16 162', 'fajr 2027-08-20 -171'],
      Oslo: ['fajr 2027-04-23 175', 'isha 2027-04-25 -169', 'isha 2027-08-18 159', 'fajr 2027-08-22 -165'],
      Helsinki: ['fajr 2027-04-22 167', 'isha 2027-04-24 -159', 'isha 2027-08-19 156', 'fajr 2027-08-23 -161'],
      Reykjavik: ['fajr 2027-04-11 187', 'isha 2027-04-12 -160', 'isha 2027-08-30 176', 'fajr 2027-09-03 -175'],
    })
  })
  it.each([
    [SOUTH[0], ['23:10', '03:57'], ['01:34', '01:33']],
    [SOUTH[2], ['23:13', '04:15'], ['01:44', '01:44']],
  ] as const)('the night of 25 December 2026: Isha and the Fajr after it, and what they were (%s)', ([, at, country, zone], now, before) => {
    const { method } = autoRule({ country })
    const [eve, next] = [ymd('2026-12-25'), ymd('2026-12-26')]
    expect([clock(ours(at, eve, method).isha, zone), clock(ours(at, next, method).fajr, zone)]).toEqual(now)
    const p = methodParams(method, 'shafi', at)
    p.highLatitudeRule = HighLatitudeRule.MiddleOfTheNight
    const lib = ({ y, m, d }: Ymd) => new PrayerTimes(new Coordinates(at.lat, at.lng), new Date(y, m - 1, d), p)
    expect([clock(lib(eve).isha, zone), clock(lib(next).fajr, zone)]).toEqual(before)
  })
})

describe('everywhere else the library as it is', () => {
  // the eight of daily-prayer.test.ts
  const KINGDOM: [string, LatLng][] = [['Makkah', { lat: 21.4266, lng: 39.8256 }], ['Madinah', { lat: 24.4686, lng: 39.6142 }], ['Riyadh', { lat: 24.6877, lng: 46.7219 }], ['Jeddah', { lat: 21.4901, lng: 39.1862 }], ['Dammam', { lat: 26.4344, lng: 50.1033 }], ['Abha', { lat: 18.2164, lng: 42.5053 }], ['Tabuk', { lat: 28.3998, lng: 36.5715 }], ['Ha’il', { lat: 27.5219, lng: 41.6907 }]]
  it.each(KINGDOM)('%s: seven years of days by Umm al-Qura, not a minute moved, Ramadan’s Isha half an hour later', (_n, at) => {
    let ramadan = 0
    for (const asr of ['shafi', 'hanafi'] as const)
      for (let u = Date.UTC(2026, 0, 1); u < Date.UTC(2033, 0, 1); u += DAY) {
        const day = dayOf(u)
        const lib = library(at, day, 'UmmAlQura', asr) as unknown as Six
        // as the app asks for them: the place with its clock, Ramadan by the calendar
        const t = dayTimes({ ...at, timeZone: 'Asia/Riyadh' }, day, { method: 'UmmAlQura', asr })
        const late = isRamadan(day) ? 30 * MIN : 0
        if (late) ramadan++
        if (ORDER.some((k) => t[k].getTime() !== lib[k].getTime() + (k === 'isha' ? late : 0))) expect(ORDER.map((k) => t[k].toISOString()), new Date(u).toISOString()).toEqual(ORDER.map((k) => lib[k].toISOString()))
      }
    // seven Ramadans, and the eighth that begins in December 2030
    expect(ramadan / 2).toBeGreaterThan(29 * 7)
  })
  it('below 44° every time of every method, to the bit, the night’s middle and its last third with them', () => {
    for (const at of [{ lat: 21.4225, lng: 39.8262 }, { lat: 24.6877, lng: 46.7219 }, { lat: 41.0138, lng: 28.9497 }, { lat: 43.99, lng: -79.4 }, { lat: -37.814, lng: 144.9633 }, { lat: -6.2146, lng: 106.8451 }]) {
      expect(Math.abs(at.lat)).toBeLessThan(FROM_LAT)
      for (const method of METHODS)
        for (let u = Date.UTC(2027, 0, 1); u < Date.UTC(2028, 0, 1); u += 9 * DAY) {
          const day = dayOf(u)
          const lib = library(at, day, method)
          const night = new SunnahTimes(lib)
          const t = dayTimes(at, day, { method, asr: 'shafi', ramadan: false })
          for (const k of ORDER) expect(t[k].getTime(), `${method} ${k}`).toBe((lib as unknown as Six)[k].getTime())
          expect([t.midnight.getTime(), t.lastThird.getTime()], method).toEqual([night.middleOfTheNight.getTime(), night.lastThirdOfTheNight.getTime()])
        }
    }
  })
  it('the night’s middle and its last third past it: the library’s, and by the right Fajr where the library’s is false', () => {
    const at = { lat: 51.5085, lng: -0.1257 }
    let same = 0
    for (let u = Date.UTC(2027, 0, 1); u < Date.UTC(2028, 0, 1); u += DAY) {
      const day = dayOf(u)
      const night = new SunnahTimes(library(at, day, 'MoonsightingCommittee'))
      const t = dayTimes(at, day, { method: 'MoonsightingCommittee', ramadan: false })
      if (t.midnight.getTime() === night.middleOfTheNight.getTime() && t.lastThird.getTime() === night.lastThirdOfTheNight.getTime()) same++
    }
    expect(same).toBe(365)
    // Puerto Natales, 19 January 2028: the morning after has a Fajr 14 minutes too late in the library
    const pn = { lat: -51.7299, lng: -72.506 }
    const t = dayTimes(pn, ymd('2028-01-19'), { method: 'MuslimWorldLeague', ramadan: false })
    const fajr = ours(pn, ymd('2028-01-20'), 'MuslimWorldLeague').fajr.getTime()
    expect(Math.abs(t.midnight.getTime() - (t.maghrib.getTime() + fajr) / 2)).toBeLessThanOrEqual(MIN / 2)
  })
})
