// An evening's prayer that enters after the clock's midnight: Isha in June in the west of a zone (Vigo, 00:19), Maghrib itself
// farther north (Reykjavik, 00:04; Bodø on the first evenings after the midnight sun, 00:42). Until it enters, the one before it
// is current, and nothing says «the time of Isha» with the sun still up: the home, the times' page, the widgets and the watch
// (web/src/daily/prayer-window.ts). And the server rings it, as the phone does (worker/src/push/schedule.ts).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { dayTimes, ymdIn, type Method } from '../../web/src/daily/prayer'
import type { Place } from '../../web/src/daily/location'
import { planAlerts, type PlanInput } from '../../web/src/native/bells'
import { windowsOfDay } from '../../web/src/native/widget-data'
import { prayerState } from '../../web/src/v2/daily/prayer-state'
import { passedOf } from '../../web/src/v2/home/glass/Sky2'
import type { PrayerChoices } from '../../web/src/v2/daily/store'
import { AFTER_ISHA_MS, nextBell, type SubPrefs } from '../src/push/schedule'

const MIN = 60_000
const DAY = 86_400_000
const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const place = (lat: number, lng: number, timeZone: string): Place => ({ lat, lng, timeZone, source: 'city' })
const VIGO = place(42.233, -8.723, 'Europe/Madrid')
const REYKJAVIK = place(64.135, -21.895, 'Atlantic/Reykjavik')
const BODO = place(67.28, 14.405, 'Europe/Oslo')
const ANCHORAGE = place(61.218, -149.9, 'America/Anchorage')
const by = (choice: Method): PrayerChoices => ({ choice, asrChoice: 'shafi' })
const MWL = by('MuslimWorldLeague')
const iso = (d: Date) => d.toISOString().slice(0, 16)

describe('until an evening’s prayer enters, the one before it is current', () => {
  // [place, method, the instant, the prayer current then, the next, its time, the one before it, its time], in Greenwich's hours
  const AT: [string, Place, PrayerChoices, string, string, string, string, string, string][] = [
    ['Vigo at midnight', VIGO, MWL, '2027-06-21T22:00', 'maghrib', 'isha', '2027-06-21T22:19', 'maghrib', '2027-06-21T20:15'],
    ['Vigo at 00:19', VIGO, MWL, '2027-06-21T22:19', 'isha', 'fajr', '2027-06-22T02:45', 'isha', '2027-06-21T22:19'],
    ['Reykjavik at 00:02, the sun still up', REYKJAVIK, MWL, '2027-06-22T00:02', 'asr', 'maghrib', '2027-06-22T00:04', 'asr', '2027-06-21T18:22'],
    ['Reykjavik at 00:10', REYKJAVIK, MWL, '2027-06-22T00:10', 'maghrib', 'isha', '2027-06-22T00:28', 'maghrib', '2027-06-22T00:04'],
    ['Bodø at 00:20, the sun still up', BODO, MWL, '2027-07-13T22:20', 'asr', 'maghrib', '2027-07-13T22:42', 'asr', '2027-07-13T16:02'],
    ['Bodø at 00:45', BODO, MWL, '2027-07-13T22:45', 'maghrib', 'isha', '2027-07-13T22:49', 'maghrib', '2027-07-13T22:42'],
    // ninety minutes after that Maghrib the sun is up again: Fajr ends its time, and Isha never comes to be named
    ['Bodø at 01:00 by Umm al-Qura, chosen by hand', BODO, by('UmmAlQura'), '2027-07-13T23:00', 'maghrib', 'fajr', '2027-07-13T23:24', 'maghrib', '2027-07-13T22:42'],
  ]
  it.each(AT)('%s', (_name, at, choices, now, current, next, nextAt, prev, prevAt) => {
    const s = prayerState(at, new Date(`${now}:00Z`), choices)
    expect([s.now.current, s.next.name, iso(s.next.at), s.prev.name, iso(s.prev.at)]).toEqual([current, next, nextAt, prev, prevAt])
    expect(s.now.done).toBeGreaterThanOrEqual(0)
    expect(s.now.done).toBeLessThan(1)
  })
  it.each([['Vigo', VIGO, '2027-06-20'], ['Reykjavik', REYKJAVIK, '2027-06-20'], ['Bodø', BODO, '2027-07-12'], ['Anchorage', ANCHORAGE, '2027-06-20']] as const)('%s, three days from minute to minute: never one whose time has not come', (_name, at, from) => {
    const start = Date.parse(`${from}T12:00:00Z`)
    const times = Array.from({ length: 7 }, (_, k) => dayTimes(at, ymdIn(new Date(start + (k - 2) * DAY), at.timeZone), { method: 'MuslimWorldLeague' })).flatMap((d) => FIVE.map((name) => ({ name, at: d[name].getTime() }))).sort((a, b) => a.at - b.at)
    for (let t = start; t < start + 3 * DAY; t += 2 * MIN) {
      const s = prayerState(at, new Date(t), MWL)
      const entered = times.filter((x) => x.at <= t).at(-1)!
      // (none is current from sunrise to Dhuhr, nor from the middle of the night to Fajr)
      if (s.now.current) expect(`${iso(new Date(t))} ${s.now.current}`).toBe(`${iso(new Date(t))} ${entered.name}`)
      expect(s.next.at.getTime(), iso(new Date(t))).toBe(times.find((x) => x.at > t)!.at)
    }
  }, 60_000)
  it('the widgets’ day says the same, from its first minute', () => {
    for (const [at, day] of [[VIGO, '2027-06-22'], [REYKJAVIK, '2027-06-22'], [BODO, '2027-07-14']] as const) {
      const noon = Date.parse(`${day}T12:00:00Z`)
      const d = [-1, 0, 1].map((k) => dayTimes(at, ymdIn(new Date(noon + k * DAY), at.timeZone), { method: 'MuslimWorldLeague' }))
      const start = Date.parse(`${day}T00:00:00Z`) - (at === REYKJAVIK ? 0 : 2 * 60 * MIN)
      const w = windowsOfDay(start, start + DAY, d[0], d[1], d[2], 'ar', at.timeZone)
      expect([w[0].from, w.at(-1)!.to]).toEqual([start, start + DAY])
      w.forEach((x, i) => {
        if (i) expect(x.from).toBe(w[i - 1].to)
        expect(x.current ?? null, `${day} ${iso(new Date(x.from))}`).toBe(prayerState(at, new Date((x.from + x.to) / 2), MWL).now.current)
      })
      expect(w[0].current).toBe(at === VIGO ? 'maghrib' : 'asr')
    }
  })
})

describe('the server rings an evening’s prayer that comes after midnight, as the phone does', () => {
  it.each([['Vigo', VIGO, '2027-06-20T10:00'], ['Reykjavik', REYKJAVIK, '2027-06-20T10:00'], ['Bodø', BODO, '2027-07-12T10:00'], ['Anchorage', ANCHORAGE, '2027-06-20T10:00']] as const)('%s, three days: the five and the portion after Isha', (_name, at, from) => {
    const cell = { lat: Math.round(at.lat * 10) / 10, lng: Math.round(at.lng * 10) / 10 }
    const sub: SubPrefs = { cell_lat: cell.lat, cell_lng: cell.lng, tz: at.timeZone, method: 'MuslimWorldLeague', asr: 'shafi', adjust: '{}', prayers: JSON.stringify(FIVE), ward: 'after_isha' }
    const start = Date.parse(`${from}:00Z`)
    const end = start + 3 * DAY
    const rung: string[] = []
    for (let n = nextBell(sub, new Date(start)); n && n.at < end; n = nextBell(sub, new Date(n.at))) rung.push(`${iso(new Date(n.at))} ${n.kind}`)
    const input = { now: new Date(start), place: { ...cell, timeZone: at.timeZone }, method: 'MuslimWorldLeague', asr: 'shafi', adjust: {}, bells: [...FIVE], ward: true, lang: 'ar' } as unknown as PlanInput
    const phone = planAlerts(input).filter((x) => x.at > start && x.at < end).map((x) => `${iso(new Date(x.at))} ${x.kind}`)
    expect(rung).toEqual(phone)
    expect(rung.filter((x) => x.endsWith('isha'))).toHaveLength(3)
    // the portion comes half an hour after each Isha
    for (const x of rung.filter((y) => y.endsWith('isha'))) expect(rung).toContain(`${iso(new Date(Date.parse(`${x.slice(0, 16)}:00Z`) + AFTER_ISHA_MS))} ward`)
  })
})

describe('the ring of «السماء الممتدّة ٢»', () => {
  const RIYADH = place(24.6877, 46.7219, 'Asia/Riyadh')
  // after Isha it was counted from last night's: two hours into a night of some ten it stood at four fifths
  it.each([['2026-12-25T21:00', 0.2], ['2026-12-25T23:58', 0.5], ['2026-12-26T00:02', 0.5], ['2026-12-26T04:50', 0.95]] as const)('Riyadh, %s: the share of this night', (at, about) => {
    const now = new Date(`${at}:00+03:00`)
    const s = prayerState(RIYADH, now, by('UmmAlQura'))
    expect(s.next.name).toBe('fajr')
    expect(passedOf(s.prev.at, s.next.at, now)).toBeGreaterThan(about - 0.08)
    expect(passedOf(s.prev.at, s.next.at, now)).toBeLessThan(about + 0.08)
  })
  it('its card says the next prayer’s own time: the night London’s clock changes, tomorrow’s Fajr', () => {
    const src = fs.readFileSync(path.resolve(import.meta.dirname, '../../web/src/v2/home/glass/Sky2.tsx'), 'utf8')
    expect(src).toContain('{clockOf(state.next.at, lang, place.timeZone)}')
    expect(src).not.toMatch(/times\[next\]/)
  })
})
