// «جدول مواقيت الشهر» (add-on 0072-add68 §2, scope-1.3.2 row 2.5; web/src/v2/daily/month): the civil month's days and
// their lengths, the same times as the daily engine for every day (method, Asr, the user's minutes, Umm al-Qura's
// Ramadan Isha), the change of clocks (DST) in London and New York, the high latitudes the engine resolves, the Hijri
// dates with the offset, and the strings in the 32 languages.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { registerPack, type Pack } from '../../web/src/i18n/pack-core'
import { dayTimes, hhmm, type PrayerOptions } from '../../web/src/daily/prayer'
import { hijriSpan, monthLength, monthRows, namesHijriMonth, shiftMonth } from '../../web/src/v2/daily/month/month-model'
import { MONTH } from '../../web/src/v2/daily/month/strings-month'
import { INTERFACE_LANGS, PACK_LANGS } from '../../shared/langs'

const RIYADH = { lat: 24.6877, lng: 46.7219 }
const LONDON = { lat: 51.5074, lng: -0.1278 }
const NEW_YORK = { lat: 40.7128, lng: -74.006 }
const OSLO = { lat: 59.9127, lng: 10.7461 }
const TROMSO = { lat: 69.6496, lng: 18.956 }
const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const MIN = 60_000

describe('the civil month', () => {
  it('has its own length: 31, 30, 28 and 29 in a leap year', () => {
    expect(monthLength(2026, 12)).toBe(31)
    expect(monthLength(2027, 4)).toBe(30)
    expect(monthLength(2027, 2)).toBe(28)
    expect(monthLength(2028, 2)).toBe(29)
    expect(monthLength(2100, 2)).toBe(28)
    expect(monthRows(RIYADH, 2028, 2, {}).map((r) => r.day.d)).toEqual(Array.from({ length: 29 }, (_, i) => i + 1))
    expect(monthRows(RIYADH, 2026, 12, {})).toHaveLength(31)
  })

  it('moves across the year both ways', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ y: 2027, m: 1 })
    expect(shiftMonth(2027, 1, -1)).toEqual({ y: 2026, m: 12 })
    expect(shiftMonth(2026, 12, -12)).toEqual({ y: 2025, m: 12 })
    expect(shiftMonth(2026, 3, 25)).toEqual({ y: 2028, m: 4 })
  })

  it('gives each day its weekday (1 December 2026 is a Tuesday)', () => {
    const rows = monthRows(RIYADH, 2026, 12, {})
    expect(rows[0].weekday).toBe(2)
    expect(rows[3].weekday).toBe(5)
  })
})

describe('the same engine and settings as the daily times', () => {
  const cases: [string, PrayerOptions][] = [
    ['defaults', {}],
    ['Muslim World League, Hanafi Asr, minutes', { method: 'MuslimWorldLeague', asr: 'hanafi', adjust: { fajr: 2, isha: -3, dhuhr: 4 } }],
    ['Umm al-Qura', { method: 'UmmAlQura', asr: 'shafi' }],
  ]
  for (const [name, opts] of cases)
    it(`every day equals dayTimes (${name})`, () => {
      for (const [y, m] of [
        [2026, 12],
        [2027, 2],
      ] as const)
        for (const r of monthRows(RIYADH, y, m, opts))
          for (const k of SIX) expect(r[k].getTime()).toBe(dayTimes(RIYADH, r.day, opts)[k].getTime())
    })

  it('Umm al-Qura’s Isha is 120 minutes after Maghrib on Ramadan’s days and 90 on the others (February 2027)', () => {
    const rows = monthRows(RIYADH, 2027, 2, { method: 'UmmAlQura' })
    const gap = (d: number) => (rows[d - 1].isha.getTime() - rows[d - 1].maghrib.getTime()) / MIN
    expect(gap(7)).toBe(90) // 29 Sha'ban
    expect(gap(8)).toBe(120) // 1 Ramadan 1448
    expect(gap(28)).toBe(120)
  })

  it('the six are in order on every day of the year in Riyadh', () => {
    for (let m = 1; m <= 12; m++)
      for (const r of monthRows(RIYADH, 2027, m, {})) for (let i = 1; i < 6; i++) expect(r[SIX[i]].getTime()).toBeGreaterThan(r[SIX[i - 1]].getTime())
  })
})

describe('the change of clocks (DST)', () => {
  it('London, March 2027: the clock moves an hour on the 28th, the instants a day apart', () => {
    const rows = monthRows(LONDON, 2027, 3, { method: 'MuslimWorldLeague' })
    const tz = 'Europe/London'
    expect(hhmm(rows[26].dhuhr, tz)).toMatch(/^12:/)
    expect(hhmm(rows[27].dhuhr, tz)).toMatch(/^13:/)
    // The sun does not jump: the day after the change its Dhuhr is a day later, give or take a minute.
    const step = rows[27].dhuhr.getTime() - rows[26].dhuhr.getTime()
    expect(Math.abs(step - 86_400_000)).toBeLessThanOrEqual(MIN)
    for (const r of rows) for (let i = 1; i < 6; i++) expect(r[SIX[i]].getTime()).toBeGreaterThan(r[SIX[i - 1]].getTime())
  })

  it('New York, November 2026: the clock moves back on the 1st', () => {
    const rows = monthRows(NEW_YORK, 2026, 11, { method: 'NorthAmerica' })
    const tz = 'America/New_York'
    const prev = monthRows(NEW_YORK, 2026, 10, { method: 'NorthAmerica' }).at(-1)!
    expect(hhmm(prev.dhuhr, tz)).toMatch(/^12:/)
    expect(hhmm(rows[0].dhuhr, tz)).toMatch(/^11:/)
    expect(Math.abs(rows[0].dhuhr.getTime() - prev.dhuhr.getTime() - 86_400_000)).toBeLessThanOrEqual(MIN)
  })
})

describe('high latitudes, as the daily engine resolves them', () => {
  it('Oslo in June and December, Tromsø in June and December: every time real, and the same as the daily times', () => {
    for (const [at, y, m] of [
      [OSLO, 2027, 6],
      [OSLO, 2026, 12],
      [TROMSO, 2027, 6],
      [TROMSO, 2026, 12],
    ] as const) {
      const opts: PrayerOptions = { method: 'MuslimWorldLeague' }
      const rows = monthRows(at, y, m, opts)
      expect(rows).toHaveLength(monthLength(y, m))
      for (const r of rows)
        for (const k of SIX) {
          expect(Number.isFinite(r[k].getTime())).toBe(true)
          expect(r[k].getTime()).toBe(dayTimes(at, r.day, opts)[k].getTime())
        }
    }
  })

  it('Oslo in June: Fajr before sunrise and Isha after Maghrib on every day (the recommended rule)', () => {
    for (const r of monthRows(OSLO, 2027, 6, { method: 'MuslimWorldLeague' })) {
      expect(r.fajr.getTime()).toBeLessThan(r.sunrise.getTime())
      expect(r.isha.getTime()).toBeGreaterThan(r.maghrib.getTime())
    }
  })
})

describe('the Hijri dates', () => {
  it('December 2026 spans Jumada al-Akhirah and Rajab 1448; the month is named on the first row and on the 1st', () => {
    const rows = monthRows(RIYADH, 2026, 12, {})
    const span = hijriSpan(rows)
    expect(span.map((h) => [h.month, h.year])).toEqual([
      [6, 1448],
      [7, 1448],
    ])
    const named = rows.map((_, i) => i).filter((i) => namesHijriMonth(rows, i))
    expect(named[0]).toBe(0)
    expect(named).toHaveLength(2)
    expect(rows[named[1]].hijri!.day).toBe(1)
    expect(rows[named[1]].hijri!.month).toBe(7)
  })

  it('the offset moves the Hijri date and never the times', () => {
    const a = monthRows(RIYADH, 2026, 12, {}, 0)
    const b = monthRows(RIYADH, 2026, 12, {}, 1)
    for (let i = 0; i < a.length; i++) {
      expect(b[i].fajr.getTime()).toBe(a[i].fajr.getTime())
      if (a[i].hijri!.day < 29) expect(b[i].hijri!.day).toBe(a[i].hijri!.day + 1)
    }
  })
})

describe('strings', () => {
  it('every one of the 32 languages has every string, and the share title keeps {m}', () => {
    const ROOT = path.resolve(__dirname, '../..')
    for (const code of PACK_LANGS) registerPack(code, JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${code}.json`), 'utf8')) as Pack)
    const keys = Object.keys(MONTH.en) as (keyof typeof MONTH.en)[]
    expect(INTERFACE_LANGS).toHaveLength(32)
    for (const code of INTERFACE_LANGS) {
      const t = MONTH[code]
      for (const k of keys) {
        expect(t[k]?.trim(), `${code}.${k}`).toBeTruthy()
        // a later language's own words from its pack, never English's in their place
        if ((PACK_LANGS as readonly string[]).includes(code)) expect(t[k], `${code}.${k}`).not.toBe(MONTH.en[k])
      }
      expect(t.shareTitle, code).toContain('{m}')
    }
  })
})
