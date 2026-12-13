// B12 (relay/w1/topics/times-premium.md): the premium times, month and Ramadan screens behind VITE_POLISH_TIMES.
//   - the card's sky (web/src/v2/polish/times/hero-model.ts): the path of widget-manuscript.md (ز) on gen_rtl.py's board,
//     Fajr at the right in a right-to-left language, day or night by the app's sky, the next day's path after Maghrib,
//     the sun held between sunrise and Maghrib, the ring at the next prayer, the stars clear of the words; checked with a
//     fake clock before Fajr, at Dhuhr, at Asr and after Isha;
//   - the times inside the tables (times-format.ts bareTime): the screen's own timeOf without its day period, letter for
//     letter otherwise, in the 32 languages;
//   - the times themselves: Riyadh's day, December and Ramadan 1448 equal the board's dataset (times-riyadh-adhan.json,
//     the app's adhan library, Umm al-Qura, Ramadan's Isha +120), and the screen's engine is the one both designs read;
//   - the rows' marks (row-marks.ts, called as the screen calls them): the classic two marks of add271 with the flag
//     off, one at a time in the premium build (item 1);
//   - the flag: off by default, every branch on a literal, and the four new words in the 32 languages.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { dayTimes, ymdIn, type DayTimes } from '../../web/src/daily/prayer'
import { prayerState } from '../../web/src/v2/daily/prayer-state'
import { isCurrentRowOf, isNextRowOf, ONE_MARK } from '../../web/src/v2/daily/row-marks'
import { prayerOptions, resolvePrayer } from '../../web/src/v2/daily/store'
import { timeOf } from '../../web/src/v2/daily/format'
import { monthRows } from '../../web/src/v2/daily/month/month-model'
import { monthTable, ramadanOf } from '../../web/src/v2/daily/ramadan/ramadan-model'
import { BOARD, FIVE, heroSky, keepClear, nightOf, nightStars, openingAt, pathPoint } from '../../web/src/v2/polish/times/hero-model'
import { bareTime } from '../../web/src/v2/polish/times/times-format'
import { TIMES_PREMIUM } from '../../web/src/v2/polish/times/strings-times-premium'
import { registerPack, type Pack } from '../../web/src/i18n/pack-core'
import { INTERFACE_LANGS, PACK_LANGS } from '../../shared/langs'
import type { Place } from '../../web/src/daily/location'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
// the board's dataset, copied from relay/w1/0072-review-queue/design-audit/times/times-riyadh-adhan.json
const DATA = path.join(ROOT, 'worker/test/fixtures/times-riyadh-adhan.json')
const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const RIYADH: Place = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', source: 'city', country: 'SA', name: 'Riyadh' }
const auto = { choice: 'auto', asrChoice: 'auto' } as const
const optsOf = (p: Place) => prayerOptions(resolvePrayer(auto, p))
const at = (iso: string) => new Date(iso)

describe('the card\'s path (widget-manuscript.md ز, gen_rtl.py hero())', () => {
  const T = dayTimes(RIYADH, { y: 2026, m: 12, d: 13 }, optsOf(RIYADH))
  it('runs from Fajr at the right to Isha at the left in Arabic, mirrored in English', () => {
    expect(pathPoint(T.fajr.getTime(), T, true).x).toBeCloseTo(BOARD.x1, 6)
    expect(pathPoint(T.isha.getTime(), T, true).x).toBeCloseTo(BOARD.x0, 6)
    expect(pathPoint(T.fajr.getTime(), T, false).x).toBeCloseTo(BOARD.x0, 6)
    expect(pathPoint(T.isha.getTime(), T, false).x).toBeCloseTo(BOARD.x1, 6)
    for (const k of SIX) {
      const r = pathPoint(T[k].getTime(), T, true)
      const l = pathPoint(T[k].getTime(), T, false)
      expect(r.x + l.x).toBeCloseTo(BOARD.x0 + BOARD.x1, 6)
      expect(r.y).toBeCloseTo(l.y, 9)
    }
  })
  it('meets the horizon at sunrise and Maghrib, peaks at the middle of the day, dips below it at Fajr and Isha', () => {
    expect(pathPoint(T.sunrise.getTime(), T, true).y).toBeCloseTo(BOARD.hz, 6)
    expect(pathPoint(T.maghrib.getTime(), T, true).y).toBeCloseTo(BOARD.hz, 6)
    const mid = (T.sunrise.getTime() + T.maghrib.getTime()) / 2
    expect(pathPoint(mid, T, true).y).toBeCloseTo(BOARD.hz - BOARD.amp, 2)
    expect(pathPoint(T.fajr.getTime(), T, true).y).toBeGreaterThan(BOARD.hz)
    expect(pathPoint(T.isha.getTime(), T, true).y).toBeGreaterThan(BOARD.hz)
    // the path's top stays in the card's lower third (the words above it): 242 of 330
    expect(BOARD.hz - BOARD.amp).toBeGreaterThan(BOARD.h * 0.7)
  })
  it('is day in morning, dhuhr and asr only, by the app\'s sky (the widget\'s MSModel.isNight)', () => {
    expect(['night', 'fajr', 'morning', 'dhuhr', 'asr', 'maghrib', null].map(nightOf)).toEqual([true, true, false, false, false, true, true])
  })
})

describe('the card at four moments with a fake clock (Riyadh, 13 December 2026)', () => {
  const opts = optsOf(RIYADH)
  const today = dayTimes(RIYADH, { y: 2026, m: 12, d: 13 }, opts)
  const tomorrow = dayTimes(RIYADH, { y: 2026, m: 12, d: 14 }, opts)
  const yesterday = dayTimes(RIYADH, { y: 2026, m: 12, d: 12 }, opts)
  const scene = (iso: string, sky: string, dayOf: DayTimes = today) => {
    const now = at(iso)
    const st = prayerState(RIYADH, now, auto)
    return { st, sky: heroSky(now, sky, dayOf, dayOf === yesterday ? today : tomorrow, st.next.name) }
  }
  it('before Fajr (04:30): night, today\'s path all dotted, the ring at Fajr, no sun', () => {
    const { st, sky } = scene('2026-12-13T04:30:00+03:00', 'night')
    expect(st.next.name).toBe('fajr')
    expect(sky).toMatchObject({ night: true, next: 0, pastTo: null, sunAt: null })
    expect(sky.path.fajr.getTime()).toBe(today.fajr.getTime())
  })
  it('at Dhuhr (12:30): day, the past solid from Fajr to now, the sun at now, the ring at Asr', () => {
    const { st, sky } = scene('2026-12-13T12:30:00+03:00', 'dhuhr')
    expect(st.now.current).toBe('dhuhr')
    expect(st.next.name).toBe('asr')
    expect(sky.night).toBe(false)
    expect(sky.next).toBe(FIVE.indexOf('asr'))
    expect(sky.pastTo).toBe(at('2026-12-13T12:30:00+03:00').getTime())
    expect(sky.sunAt).toBe(sky.pastTo)
    // the sun between the ring (Asr, to its left in Arabic) and Dhuhr's star (to its right)
    const sun = pathPoint(sky.sunAt!, today, true).x
    expect(sun).toBeLessThan(pathPoint(today.dhuhr.getTime(), today, true).x)
    expect(sun).toBeGreaterThan(pathPoint(today.asr.getTime(), today, true).x)
  })
  it('at Asr (15:30): day, the ring at Maghrib, the sun past Asr\'s star', () => {
    const { st, sky } = scene('2026-12-13T15:30:00+03:00', 'asr')
    expect(st.now.current).toBe('asr')
    expect(sky).toMatchObject({ night: false, next: FIVE.indexOf('maghrib') })
    expect(pathPoint(sky.sunAt!, today, true).x).toBeLessThan(pathPoint(today.asr.getTime(), today, true).x)
  })
  it('after Isha (21:38, the board\'s night): night, tomorrow\'s path all dotted, the ring at Fajr', () => {
    const { st, sky } = scene('2026-12-13T21:38:00+03:00', 'night')
    expect(st.now.current).toBe('isha')
    expect(st.next.name).toBe('fajr')
    expect(sky).toMatchObject({ night: true, next: 0, sunAt: null })
    expect(sky.path.fajr.getTime()).toBe(tomorrow.fajr.getTime())
  })
  it('between Maghrib and Isha: night by the sky, the ring at Isha on the next day\'s path', () => {
    const { sky } = scene('2026-12-13T17:30:00+03:00', 'maghrib')
    expect(sky).toMatchObject({ night: true, next: 4 })
  })
  it('the sun never leaves the day\'s arc: held at sunrise before it, at Maghrib after it', () => {
    const early = heroSky(at('2026-12-13T06:00:00+03:00'), 'morning', today, tomorrow, 'dhuhr')
    expect(early.sunAt).toBe(today.sunrise.getTime())
    expect(early.pastTo).toBe(at('2026-12-13T06:00:00+03:00').getTime())
  })
  it('the opening runs the sun from sunrise and the past from Fajr to their places, and ends there', () => {
    const sky = heroSky(at('2026-12-13T12:30:00+03:00'), 'dhuhr', today, tomorrow, 'asr')
    expect(openingAt(sky, 0)).toEqual({ pastTo: today.fajr.getTime(), sunAt: today.sunrise.getTime() })
    expect(openingAt(sky, 1)).toEqual({ pastTo: sky.pastTo, sunAt: sky.sunAt })
    const half = openingAt(sky, 0.5)
    expect(half.sunAt!).toBeGreaterThan(today.sunrise.getTime())
    expect(half.sunAt!).toBeLessThan(sky.sunAt!)
  })
})

describe('the night\'s stars (§ز 3)', () => {
  for (const rtl of [true, false])
    it(`none under the words, round the crescent or on the horizon (${rtl ? 'rtl' : 'ltr'}); 26 stars and 70 dots`, () => {
      const { sparks, dots } = nightStars(rtl)
      const k = keepClear(rtl)
      expect(sparks).toHaveLength(26)
      expect(dots).toHaveLength(70)
      const inside = (x: number, y: number, [a, b, c, d]: number[]) => x >= a && x <= c && y >= b && y <= d
      for (const s of [...sparks, ...dots]) for (const box of [k.heading, k.moon, k.horizon]) expect(inside(s.x, s.y, box)).toBe(false)
      // the crescent at the end side, away from the words
      expect(rtl ? k.moonAt.x < BOARD.w / 2 : k.moonAt.x > BOARD.w / 2).toBe(true)
      expect(rtl ? k.heading[0] > BOARD.w / 3 : k.heading[2] < (BOARD.w * 2) / 3).toBe(true)
    })
})

describe('the tables\' times (times-format.ts): timeOf without «ص/م», nothing else changed', () => {
  const zones = ['Asia/Riyadh', 'America/New_York', 'Australia/Sydney']
  const instants = ['2026-12-13T02:05:00Z', '2026-12-13T08:47:00Z', '2026-12-13T14:06:00Z', '2026-12-13T21:59:00Z']
  for (const lang of INTERFACE_LANGS)
    it(`${lang}`, () => {
      for (const tz of zones)
        for (const iso of instants) {
          const d = new Date(iso)
          const full = timeOf(d, lang, tz)
          const bare = bareTime(d, lang, tz)
          // the digits and the minutes are timeOf's, in its order
          expect(full.includes(bare) || full.replace(/\s+/g, ' ').includes(bare.replace(/\s+/g, ' '))).toBe(true)
          expect(bare.length).toBeLessThanOrEqual(full.length)
          // only letters of the day period are gone: every digit of timeOf is there
          const digits = (x: string) => x.replace(/[^\p{Nd}]/gu, '')
          expect(digits(bare)).toBe(digits(full))
        }
    })
  it('Arabic: «٥:٠٥» for «٥:٠٥ ص», «٢:٤٦» for «٢:٤٦ م»', () => {
    const t = dayTimes(RIYADH, { y: 2026, m: 12, d: 13 }, optsOf(RIYADH))
    expect(timeOf(t.fajr, 'ar', RIYADH.timeZone)).toBe('٥:٠٥ ص')
    expect(bareTime(t.fajr, 'ar', RIYADH.timeZone)).toBe('٥:٠٥')
    expect(timeOf(t.asr, 'ar', RIYADH.timeZone)).toBe('٢:٤٦ م')
    expect(bareTime(t.asr, 'ar', RIYADH.timeZone)).toBe('٢:٤٦')
    expect(bareTime(t.asr, 'en', RIYADH.timeZone)).toBe('2:46')
  })
})

describe('the times equal the board\'s dataset (times-riyadh-adhan.json: the app\'s adhan library, Umm al-Qura, Riyadh)', () => {
  const data = JSON.parse(fs.readFileSync(DATA, 'utf8')) as { today: string[]; dec: string[][]; ram: (string | number)[][] }
  const opts = optsOf(RIYADH)
  const clock = (d: Date) => bareTime(d, 'en', RIYADH.timeZone)
  it('13 December 2026 (the screen\'s day)', () => {
    const st = prayerState(RIYADH, at('2026-12-13T12:30:00+03:00'), auto)
    expect(SIX.map((k) => clock(st.today[k]))).toEqual(data.today)
  })
  it('December 2026, day by day (the month\'s table)', () => {
    const rows = monthRows(RIYADH, 2026, 12, opts)
    expect(rows.map((r) => SIX.map((k) => clock(r[k])))).toEqual(data.dec)
  })
  it('Ramadan 1448, day by day, with Isha two hours after Maghrib (Ramadan\'s table)', () => {
    const r = ramadanOf({ y: 2027, m: 1, d: 15 })!
    const rows = monthTable(RIYADH, r.days, opts)
    const got = rows.map((x) => [x.day.d, x.day.m, ...SIX.map((k) => clock(x[k]))])
    // The board listed a 30th day (9 March 2027); Umm al-Qura's calendar, which the page reads (ramadanOf), makes
    // Ramadan 1448 29 days, so the page has 29 rows. Each of them equals the board's, and the 30th's times, computed by
    // the same engine with Ramadan's Isha, equal the board's 30th too.
    expect(rows).toHaveLength(29)
    expect(got).toEqual(data.ram.slice(0, 29))
    const last = dayTimes(RIYADH, { y: 2027, m: 3, d: 9 }, { ...opts, ramadan: true })
    expect([9, 3, ...SIX.map((k) => clock(last[k]))]).toEqual(data.ram[29])
    for (const x of rows) expect(x.isha.getTime() - x.maghrib.getTime()).toBe(120 * 60_000)
  })
})

describe('the rows\' marks (row-marks.ts): two on the classic screen as add271 has them, one in the premium build', () => {
  const src = read('web/src/v2/daily/PrayerTimes.tsx')
  it('the screen reads the shared functions, the premium flag choosing one mark', () => {
    expect(src).toContain('const isCurrentRow = (n: string) => isCurrentRowOf(state, n)')
    expect(src).toContain('const isNextRow = (n: string) => isNextRowOf(state, n, ONE_MARK)')
    expect(src).toContain("className={`dt-time${isNextRow(n) ? ' is-next' : ''}${isCurrentRow(n) ? ' is-current' : ''}")
    expect(read('web/src/v2/daily/row-marks.ts')).toContain("export const ONE_MARK = import.meta.env.VITE_POLISH_TIMES === 'on'")
  })
  it('flag off (the test run, as the shipped build): ONE_MARK is false', () => {
    expect(ONE_MARK).toBe(false)
  })
  const marks = (st: ReturnType<typeof prayerState>, oneMark: boolean) => ({
    current: SIX.filter((n) => isCurrentRowOf(st, n)),
    next: SIX.filter((n) => isNextRowOf(st, n, oneMark)),
  })
  it('Riyadh at Dhuhr (12:30): classic, Dhuhr current and Asr tinted; premium, Dhuhr alone', () => {
    const st = prayerState(RIYADH, at('2026-12-13T12:30:00+03:00'), auto)
    expect(marks(st, false)).toEqual({ current: ['dhuhr'], next: ['asr'] })
    expect(marks(st, true)).toEqual({ current: ['dhuhr'], next: [] })
  })
  it('Riyadh before Fajr (04:30) and after midnight: no row current, Fajr tinted in both', () => {
    for (const iso of ['2026-12-13T04:30:00+03:00', '2026-12-13T00:40:00+03:00']) {
      const st = prayerState(RIYADH, at(iso), auto)
      expect(marks(st, false)).toEqual({ current: [], next: ['fajr'] })
      expect(marks(st, true)).toEqual({ current: [], next: ['fajr'] })
    }
  })
  it('Riyadh after Isha (21:38): Isha current; tomorrow\'s Fajr is not today\'s row, so no tint in either', () => {
    const st = prayerState(RIYADH, at('2026-12-13T21:38:00+03:00'), auto)
    expect(marks(st, false)).toEqual({ current: ['isha'], next: [] })
    expect(marks(st, true)).toEqual({ current: ['isha'], next: [] })
  })
  const CITIES: Place[] = [
    RIYADH,
    { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', source: 'city', country: 'SA' },
    { lat: 59.9127, lng: 10.7461, timeZone: 'Europe/Oslo', source: 'city', country: 'NO' },
    { lat: -33.8688, lng: 151.2093, timeZone: 'Australia/Sydney', source: 'city', country: 'AU' },
    { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta', source: 'city', country: 'ID' },
    { lat: 30.0444, lng: 31.2357, timeZone: 'Africa/Cairo', source: 'city', country: 'EG' },
    { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York', source: 'city', country: 'US' },
    { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London', source: 'city', country: 'GB' },
  ]
  it('8 cities, 3 days, every 15 minutes: at most one current row; premium never two marks; classic unchanged beside it', () => {
    let premiumBoth = 0
    let classicBoth = 0
    let checked = 0
    for (const p of CITIES)
      for (const day of ['2026-12-13', '2027-02-20', '2027-06-21']) {
        const t0 = new Date(`${day}T00:00:00Z`).getTime()
        for (let m = 0; m < 24 * 60; m += 15) {
          const st = prayerState(p, new Date(t0 + m * 60_000), auto)
          const one = marks(st, true)
          const two = marks(st, false)
          expect(one.current.length).toBeLessThanOrEqual(1)
          expect(two.current).toEqual(one.current)
          // the premium tint is the classic one, kept only while no row is current
          expect(one.next).toEqual(one.current.length ? [] : two.next)
          if (one.current.length && one.next.length) premiumBoth++
          if (two.current.length && two.next.length) classicBoth++
          checked++
        }
      }
    expect(checked).toBe(8 * 3 * 96)
    expect(premiumBoth).toBe(0)
    // the classic screen's two marks, as at ba5152bdb: present wherever a prayer is current and the next is today's
    expect(classicBoth).toBeGreaterThan(0)
  })
})

describe('the flag: off by default, every branch on a literal', () => {
  it('each gate reads VITE_POLISH_TIMES itself (folded at build time)', () => {
    for (const f of ['web/src/v2/daily/PrayerTimes.tsx', 'web/src/v2/daily/month/MonthPage.tsx', 'web/src/v2/daily/ramadan/RamadanPage.tsx'])
      expect(read(f)).toMatch(/const \w+Premium = import\.meta\.env\.VITE_POLISH_TIMES === 'on' \? lazy\(\(\) => import\('[^']+'\)\) : null/)
  })
  it('the build scripts do not turn it on', () => {
    const pkg = read('web/package.json')
    expect(pkg).not.toContain('VITE_POLISH_TIMES')
  })
})

describe('the four new words in the 32 languages (CLAUDE.md §4)', () => {
  for (const code of PACK_LANGS) registerPack(code, JSON.parse(read(`web/src/i18n/packs/${code}.json`)) as Pack)
  it('every language has its own four, each with {m} where English has it', () => {
    for (const lang of INTERFACE_LANGS) {
      const t = TIMES_PREMIUM[lang]
      for (const k of ['suhoorIftar', 'allTimes', 'monthCard', 'wholeMonth'] as const) {
        expect(t[k], `${lang}.${k}`).toBeTruthy()
        if (lang !== 'en') expect(t[k], `${lang}.${k} is English`).not.toBe(TIMES_PREMIUM.en[k])
      }
      expect(t.monthCard).toContain('{m}')
    }
  })
})

describe('the time zone of the screen\'s day', () => {
  it('Sydney\'s civil day, not the device\'s', () => {
    const p: Place = { lat: -33.8688, lng: 151.2093, timeZone: 'Australia/Sydney', source: 'city', country: 'AU' }
    expect(ymdIn(at('2026-12-13T20:00:00Z'), p.timeZone)).toEqual({ y: 2026, m: 12, d: 14 })
  })
})
