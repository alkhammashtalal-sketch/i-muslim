// adhan's three times where its one step fails (web/src/daily/prayer-edge.ts; found by the review of the 64 alerts, 25
// December 2026): Isha hours early on the first night after midsummer that the sun reaches its angle, Fajr the other way
// round, and Asr anywhere at the edges of a polar winter. Held here against the library itself (nothing else changes, to the
// bit) and against another almanac than the repair's own (astronomy-engine).
import { describe, expect, it } from 'vitest'
import { Body, Equator, Horizon, Observer } from '../../web/node_modules/astronomy-engine'
import { Coordinates, HighLatitudeRule, PrayerTimes, SunnahTimes } from '../../web/node_modules/adhan'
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
  ['Hamburg', { lat: 53.589, lng: 9.993 }, 'Europe/Berlin', 'DE', '2029-07-26', '18:51', '22:35'],
  ['Southampton', { lat: 50.904, lng: -1.4043 }, 'Europe/London', 'GB', '2027-07-18', '20:44', '22:23'],
  ['Naro-Fominsk, by Moscow', { lat: 55.3875, lng: 36.7331 }, 'Europe/Moscow', 'RU', '2027-08-03', '19:58', '21:44'],
  ['Kyiv', { lat: 50.4547, lng: 30.5238 }, 'Europe/Kyiv', 'UA', '2028-07-07', '20:13', '22:16'],
  ['Alfreton', { lat: 53.0977, lng: -1.3838 }, 'Europe/London', 'GB', '2028-07-28', '12:20', '22:15'],
  ['Halmstad', { lat: 56.6745, lng: 12.8568 }, 'Europe/Stockholm', 'SE', '2028-08-07', '18:12', '22:17'],
]

describe('an evening the library gives a false Isha', () => {
  it.each(FALSE_ISHA)('%s: before Maghrib in the library, in its place in the app', (_n, at, zone, country, day, was, now) => {
    const { method } = autoRule({ country })
    const lib = library(at, ymd(day), method)
    const t = ours(at, ymd(day), method)
    expect(lib.isha.getTime()).toBeLessThan(lib.maghrib.getTime())
    expect([clock(lib.isha, zone), clock(t.isha, zone)]).toEqual([was, now])
    // between the evenings on both sides of it, which are the library's own
    const near = [-1, 1].map((k) => {
      const isha = ours(at, ymd(day, k), method).isha
      expect(isha.getTime()).toBe(library(at, ymd(day, k), method).isha.getTime())
      return isha.getTime() - k * DAY
    })
    expect(t.isha.getTime()).toBeLessThanOrEqual(Math.max(...near) + MIN)
    expect(t.isha.getTime()).toBeGreaterThanOrEqual(Math.min(...near) - MIN)
    // and nothing else of that day
    for (const k of ORDER) if (k !== 'isha') expect(t[k].getTime(), k).toBe(lib[k].getTime())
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
    // Punta Arenas and its neighbours, by the rule the library alone would give them (the app's is a seventh of the night there)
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
          if (k === 'asr') continue
          // the library's stands where the sun is not at the angle, by more than ours and by more than its rounding
          const angle = k === 'fajr' ? p.fajrAngle : p.ishaAngle
          const off = (d: Date) => Math.abs(height(at, d) + angle)
          expect(off(lib[k]), `${say}: the library's ${k}`).toBeGreaterThan(Math.min(0.2, off(t[k])))
        }
      }
  }, 60_000)
  it('no Isha and no Fajr leaps from one day to the next: 35 minutes at most below the polar circle, where the angle takes over from the rule', () => {
    for (const [name, at, country] of NORTH.filter(([, at]) => Math.abs(at.lat) < 65)) {
      const { method } = autoRule({ country })
      let was: Six | null = null
      for (let u = Date.UTC(2026, 11, 31); u < Date.UTC(2029, 0, 1); u += DAY) {
        const t = ours(at, dayOf(u), method)
        for (const k of ['isha', 'fajr'] as const) if (was) expect(Math.abs(t[k].getTime() - was[k].getTime() - DAY) / MIN, `${name} ${k} ${new Date(u).toISOString().slice(0, 10)}`).toBeLessThanOrEqual(35)
        was = t
      }
    }
  }, 60_000)
})

describe('as far south as north: one rule for one latitude (the coordinator, 25 December 2026)', () => {
  // the library asks for a seventh of the night above 48° north alone: with the middle of the night their Isha came after the
  // Fajr that follows it, on 58 to 89 nights of two years
  const SOUTH: [string, LatLng, string, string][] = [
    ['Ushuaia', { lat: -54.8108, lng: -68.3159 }, 'AR', 'America/Argentina/Ushuaia'],
    ['Punta Arenas', { lat: -53.1628, lng: -70.9092 }, 'CL', 'America/Punta_Arenas'],
  ]
  it('the rule of a place is the rule of its latitude on the other side, by every method', () => {
    for (const method of METHODS)
      for (let lat = 0; lat <= 90; lat += 0.5) {
        const [north, south] = [lat, -lat].map((x) => methodParams(method, 'shafi', { lat: x, lng: 10 }).highLatitudeRule)
        expect(south, `${method} ${lat}`).toBe(north)
        expect(north, `${method} ${lat}`).toBe(lat > 48 ? HighLatitudeRule.SeventhOfTheNight : HighLatitudeRule.MiddleOfTheNight)
      }
  })
  it.each(SOUTH)('%s: every night of two years ends after its Isha, by every method: three hours at least', (_n, at, country) => {
    expect(METHODS).toContain(autoRule({ country }).method)
    for (const method of METHODS) {
      let was: Six | null = null
      for (let u = Date.UTC(2026, 11, 1); u < Date.UTC(2028, 11, 1); u += DAY) {
        const t = ours(at, dayOf(u), method)
        const say = `${method} ${new Date(u).toISOString().slice(0, 10)}`
        for (let i = 1; i < 6; i++) expect(t[ORDER[i]].getTime(), `${say}: ${ORDER[i - 1]} then ${ORDER[i]}`).toBeGreaterThan(t[ORDER[i - 1]].getTime())
        if (was) expect((t.fajr.getTime() - was.isha.getTime()) / MIN, `${say}: the night’s Isha, then this Fajr`).toBeGreaterThan(180)
        was = t
      }
    }
  }, 60_000)
  it.each([
    [SOUTH[0], ['23:10', '03:57'], ['01:34', '01:33']],
    [SOUTH[1], ['23:13', '04:15'], ['01:44', '01:44']],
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
