import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calendarOf, computedStart, dateIn, dayNumber, monthNumber, parseMonths, shiftsOf } from '../../shared/hijri-months'
import { withAnnounced } from '../src/hijri-announced'
import { hijriFileAt } from '../src/hijri-file'

// Review 9.1, the sharia reviewer, 27 December: a phone outside the Kingdom's zones has the Kingdom's months from `months`
// alone, not from its Eids. A month on Umm al-Qura's own day went out of `months` at the hour its Eid was said, so where the
// months announced before it carry the ones after them along, it went with them: 1449 with Ramadan and Shawwal a day early and
// Dhul-Hijjah on its day had 9 May 2028 the 15th in Karachi and the 14th in Riyadh. It is named there now, and only there.
// (Only words that leave a month of 28 or 31 days do this, one corrected later or typed wrong: none of the rest is touched.)

const ROOT = path.resolve(import.meta.dirname, '../..')
const FILE = fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8')
const DAY = 86_400_000
const ZONE = process.env.TZ
const iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10)
const civil = (s: string) => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8)) })
type Sent = { offset: number; months: Record<string, number>; occasions: Record<string, { on?: boolean; date: string }> }

/** What scripts/announce.mjs writes for a year: each of the three a day early (1), on its day (0), a day late (−1), or not said. */
function said(year: number, by: { ramadan?: number; fitr?: number; adha?: number }) {
  const value: Record<string, unknown> = {}
  for (const [k, name, month, nth] of [['ramadan', '09-01', 9, 1], ['fitr', '10-01', 10, 1], ['adha', '12-10', 12, 10]] as const) {
    const shift = by[k]
    if (shift === undefined) continue
    const date = iso(computedStart(monthNumber(year, month))! + nth - 1 - shift)
    value[`${year}-${name}`] = shift > 0 ? { date, early: true } : date
  }
  return value
}
const sent = (value: object, t: number) => hijriFileAt(withAnnounced(FILE, JSON.stringify(value)), t)
const EARLY = said(1449, { ramadan: 1, fitr: 1, adha: 0 })

describe('the server’s file, read in the Kingdom and elsewhere', () => {
  it('whatever is announced, 1448 to 1451: the same date in both, by day and once an Eid is said', () => {
    const off: string[] = []
    const each = [undefined, 1, 0, -1]
    for (const year of [1448, 1449, 1450, 1451])
      for (const ramadan of each)
        for (const fitr of each)
          for (const adha of each) {
            const value = said(year, { ramadan, fitr, adha })
            for (let n = computedStart(monthNumber(year, 9))! - 2; n < computedStart(monthNumber(year, 12))! + 60; n += 1)
              for (const hour of [9, 16.5]) {
                const f = JSON.parse(sent(value, n * DAY + hour * 3_600_000)) as Sent
                const months = shiftsOf(parseMonths(f.months))
                const eid = (k: string) => (f.occasions[k]?.on === true ? civil(f.occasions[k].date) : null)
                const [here, there] = [calendarOf(months, { fitr: eid('eidFitr'), adha: eid('eidAdha') }), calendarOf(months)]
                const [a, b] = [dateIn(here, n)!, dateIn(there, n)!]
                if (a.day !== b.day || a.month !== b.month) off.push(`${year} ${JSON.stringify([ramadan, fitr, adha])} ${iso(n)}: ${a.day}/${a.month}, elsewhere ${b.day}/${b.month}`)
              }
          }
    expect(off.slice(0, 5)).toEqual([])
  }, 60_000)
  it('named only where the months before would move it; where they do not, the file is as it was', () => {
    const at = (value: object, t: string) => (JSON.parse(sent(value, Date.parse(`${t}:00+03:00`))) as Sent).months
    expect(at(EARLY, '2028-05-09T12:00')).toEqual({ '1449-09': 1, '1449-10': 1, '1449-12': 0 })
    expect(at(said(1448, { ramadan: 0, fitr: 0, adha: 0 }), '2027-05-20T12:00')).toEqual({ '1448-09': 0 })
    expect(at(said(1448, { ramadan: 1, fitr: 0, adha: 0 }), '2027-05-20T12:00')).toEqual({ '1448-09': 1 })
    expect(at(said(1448, { ramadan: 0, fitr: -1, adha: 0 }), '2027-05-20T12:00')).toEqual({ '1448-09': 0, '1448-10': -1 })
  })
})

describe('the two published readers of it', () => {
  let body = ''
  const kept = new Map<string, string>()
  beforeEach(() => {
    kept.clear()
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, String(v)), removeItem: (k: string) => void kept.delete(k) })
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('fetch', async () => new Response(body, { headers: { 'content-type': 'application/json' } }))
    vi.useFakeTimers({ toFake: ['Date'] })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    if (ZONE === undefined) delete process.env.TZ
    else process.env.TZ = ZONE
  })
  const DAYS = [['2028-02-25', '1/10'], ['2028-04-26', '1/12'], ['2028-05-04', '9/12'], ['2028-05-05', '10/12'], ['2028-05-09', '14/12'], ['2028-05-24', '29/12']] as const

  it('1.4.0, by its own store: Riyadh, Karachi and New York read each day alike, noon and night', async () => {
    for (const timeZone of ['Asia/Riyadh', 'Asia/Karachi', 'America/New_York']) {
      vi.resetModules()
      kept.clear()
      process.env.TZ = timeZone
      kept.set('muslim.place.v1', JSON.stringify({ name: timeZone, lat: 0, lng: 0, timeZone, source: 'city' }))
      const [store, hijri] = await Promise.all([import('../../web/src/v2/daily/store'), import('../../web/src/daily/hijri')])
      for (const [day, date] of DAYS)
        for (const hour of ['12:00', '21:00']) {
          vi.setSystemTime(new Date(`${day}T${hour}:00+03:00`))
          body = sent(EARLY, Date.now())
          store.forgetGlobalOffset()
          const { offset } = await store.loadServerHijri()
          const h = hijri.hijriParts(new Date(`${day}T12:00:00Z`), hijri.totalOffset(0, offset), 'UTC')!
          expect([timeZone, day, hour, `${h.day}/${h.month}`]).toEqual([timeZone, day, hour, date])
        }
    }
  })
  it('1.3.4 and the phones’ own alarms, by the one number: right on the same days', () => {
    for (const [day, date] of DAYS)
      for (const hour of ['12:00', '18:59', '21:00']) {
        const { offset } = JSON.parse(sent(EARLY, Date.parse(`${day}T${hour}:00+03:00`))) as Sent
        const h = dateIn(null, dayNumber(civil(day)) + offset)!
        expect([day, hour, `${h.day}/${h.month}`]).toEqual([day, hour, date])
      }
  })
})

it('scripts/announce.mjs shows Karachi the right days: Arafah on the 4th of May at night too, and the tenth on the 5th', () => {
  const r = spawnSync(path.join(ROOT, 'worker/node_modules/.bin/vite-node'), [path.join(ROOT, 'scripts/announce/say.ts')], {
    cwd: path.join(ROOT, 'worker'),
    env: { ...process.env, TZ: 'Asia/Karachi' },
    input: JSON.stringify({ which: 'adha', evening: '2028-04-24', date: '2028-05-05', announced: EARLY }),
    encoding: 'utf8',
  })
  expect(r.stderr).toBe('')
  const [, , first, arafah, night, tenth] = r.stdout.trimEnd().split('\n')
  expect(first).toContain('١ ذو الحجة ١٤٤٩ هـ')
  for (const line of [arafah, night]) expect(line).toContain('٩ ذو الحجة ١٤٤٩ هـ · يوم عرفة اليوم')
  expect(tenth).toContain('١٠ ذو الحجة ١٤٤٩ هـ')
}, 60_000)
