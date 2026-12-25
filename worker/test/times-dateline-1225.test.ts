// Prayer times by the date line (the review of 25 December 2026; web/src/daily/prayer.ts askedDate, isRamadan). Two faults
// that hid one another in Samoa and Tonga, so held together:
//   - the library's day is the longitude's, and there the clock is a day ahead of it: the app said «Fajr» all day;
//   - Ramadan's day was read in the phone's own zone, where from UTC+12 on noon in Greenwich is already the next day: Umm
//     al-Qura's half hour on Isha began and ended a day early in New Zealand, Fiji and Kamchatka.
import { afterAll, describe, expect, it, vi } from 'vitest'
import { planAlerts } from '../../web/src/native/bells'
import { dayTimes, nextPrayer, ymdIn, type Ymd } from '../../web/src/daily/prayer'
import { prayerState } from '../../web/src/v2/daily/prayer-state'
import { nextBell } from '../src/push/schedule'

const MIN = 60_000
const AHEAD = [
  { name: 'Apia', lat: -13.8333, lng: -171.7667, timeZone: 'Pacific/Apia' },
  { name: 'Nukuʻalofa', lat: -21.1394, lng: -175.2018, timeZone: 'Pacific/Tongatapu' },
  { name: 'Kiritimati', lat: 1.8721, lng: -157.4278, timeZone: 'Pacific/Kiritimati' },
  { name: 'Lavrentiya', lat: 65.5833, lng: -171, timeZone: 'Asia/Anadyr' },
]
const USUAL = [
  { name: 'Auckland', lat: -36.8485, lng: 174.7633, timeZone: 'Pacific/Auckland' },
  { name: 'Suva', lat: -18.1416, lng: 178.4419, timeZone: 'Pacific/Fiji' },
  { name: 'Petropavlovsk-Kamchatsky', lat: 53.0195, lng: 158.6467, timeZone: 'Asia/Kamchatka' },
  { name: 'Sydney', lat: -33.8678, lng: 151.2073, timeZone: 'Australia/Sydney' },
  { name: 'Pago Pago', lat: -14.2756, lng: -170.702, timeZone: 'Pacific/Pago_Pago' },
  { name: 'Honolulu', lat: 21.3069, lng: -157.8583, timeZone: 'Pacific/Honolulu' },
  { name: 'Riyadh', lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh' },
]
const place = (p: (typeof AHEAD)[number]) => ({ ...p, source: 'city' as const })
/** The instant a place's clock shows `hour` on a day. */
function clockAt({ timeZone }: { timeZone: string }, { y, m, d }: Ymd, hour: number): Date {
  const want = Date.UTC(y, m - 1, d, hour)
  let t = want
  for (let i = 0; i < 3; i++) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(t).map((x) => [x.type, Number(x.value)]))
    t -= Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - want
  }
  return new Date(t)
}

const ZONE = process.env.TZ
afterAll(() => {
  if (ZONE === undefined) delete process.env.TZ
  else process.env.TZ = ZONE
})

const DAY = { y: 2027, m: 2, d: 10 }
const NEXT = { y: 2027, m: 2, d: 11 }
describe('today’s times are today’s', () => {
  it.each([...AHEAD, ...USUAL].map((p) => [p.name, p] as const))('%s: at ten in the morning and at ten at night', (_n, p) => {
    const league = { choice: 'MuslimWorldLeague', asrChoice: 'auto' } as const
    const [morning, night] = [clockAt(p, DAY, 10), clockAt(p, DAY, 22)]
    const a = prayerState(place(p), morning, league)
    expect([a.now.current, a.next.name, ymdIn(a.next.at, p.timeZone)]).toEqual([null, 'dhuhr', DAY])
    const b = prayerState(place(p), night, league)
    expect([b.now.current, b.next.name, ymdIn(b.next.at, p.timeZone)]).toEqual(['isha', 'fajr', NEXT])
    for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) expect(ymdIn(a.today[k], p.timeZone), k).toEqual(DAY)
    const n = nextPrayer(p, morning, p.timeZone, { method: 'MuslimWorldLeague' })
    expect([n.name, ymdIn(n.at, p.timeZone)]).toEqual(['dhuhr', DAY])
    const first = planAlerts({ place: place(p), bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false, lang: 'en', method: 'MuslimWorldLeague', now: morning })[0]
    expect([first.kind, ymdIn(new Date(first.at), p.timeZone)]).toEqual(['dhuhr', DAY])
  })
  it.each([...AHEAD, ...USUAL].map((p) => [p.name, p] as const))('%s: the site’s own push rings each of the five in its turn', (_n, p) => {
    const sub = { cell_lat: Math.round(p.lat * 10) / 10, cell_lng: Math.round(p.lng * 10) / 10, tz: p.timeZone, method: 'MuslimWorldLeague', asr: 'shafi', adjust: '{}', prayers: '["fajr","dhuhr","asr","maghrib","isha"]', ward: null }
    const rung: string[] = []
    let now = clockAt(p, DAY, 0)
    for (let i = 0; i < 6; i++) {
      const b = nextBell(sub, now)!
      rung.push(`${b.kind} ${ymdIn(new Date(b.at), p.timeZone).d}`)
      now = new Date(b.at)
    }
    expect(rung).toEqual(['fajr 10', 'dhuhr 10', 'asr 10', 'maghrib 10', 'isha 10', 'fajr 11'])
  })
  it('where the clock keeps the longitude’s day nothing moves, to the bit', () => {
    for (const p of USUAL)
      for (let k = 0; k < 730; k += 3) {
        const u = new Date(Date.UTC(2027, 0, 1 + k))
        const day = { y: u.getUTCFullYear(), m: u.getUTCMonth() + 1, d: u.getUTCDate() }
        expect(dayTimes(p, day, { ramadan: false }), p.name).toEqual(dayTimes({ lat: p.lat, lng: p.lng }, day, { ramadan: false }))
      }
  })
})

describe('Ramadan’s half hour on Umm al-Qura’s Isha, on the page and in that evening’s alert', () => {
  // the first of Ramadan 1448 is 8 February 2027, and the last 8 March
  it.each([...USUAL, ...AHEAD.slice(0, 3)].map((p) => [p.name, p] as const))('%s: from its first evening to its last', async (_n, p) => {
    // the phone set to the place's zone before the calendar is first read (hijri.ts keeps its formatter)
    process.env.TZ = p.timeZone
    vi.resetModules()
    const { dayTimes } = await import('../../web/src/daily/prayer')
    const { planAlerts } = await import('../../web/src/native/bells')
    const rows = [{ y: 2027, m: 2, d: 7 }, { y: 2027, m: 2, d: 8 }, { y: 2027, m: 3, d: 8 }, { y: 2027, m: 3, d: 9 }].map((day) => {
      const t = dayTimes(p, day, { method: 'UmmAlQura' })
      const plan = planAlerts({ place: place(p), bells: ['maghrib', 'isha'], ward: false, lang: 'en', method: 'UmmAlQura', now: clockAt(p, day, 10) })
      const [maghrib, isha] = (['maghrib', 'isha'] as const).map((k) => plan.find((a) => a.kind === k)!.at)
      return [(t.isha.getTime() - t.maghrib.getTime()) / MIN, (isha - maghrib) / MIN]
    })
    expect(rows).toEqual([[90, 90], [120, 120], [120, 120], [90, 90]])
  })
})
