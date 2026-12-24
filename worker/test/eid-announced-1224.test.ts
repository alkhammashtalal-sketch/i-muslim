// An Eid is never computed (the review of 24 December; web/src/occasions/engine.ts eidNow, occasion-store.ts leaveEid): a
// phone without the server's file called a day Eid by the calendar, and a personal +1 called the 29th of Ramadan Eid;
// either may be a day of fasting. It shows by the server's announcement alone, dated: `on: true`, its civil day, the time
// zones it was announced for, from the day's Fajr to its Maghrib; and it leaves the screen the moment the file says so.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DayTimes, OccasionConfig, OccasionContext, OccasionKey } from '../../web/src/occasions/engine'
import { addDays } from '../../web/src/native/add-days'
import { dayTimes, type Ymd } from '../../web/src/daily/prayer'

const ROOT = path.resolve(__dirname, '../..')
const OPTS = { method: 'UmmAlQura' as const, asr: 'shafi' as const }
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const KARACHI = { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi' }
const KUWAIT = { lat: 29.3759, lng: 47.9774, timeZone: 'Asia/Kuwait' }
const LONDON = { lat: 51.5072, lng: -0.1276, timeZone: 'Europe/London' }
type At = typeof RIYADH
/** Each day's two times worked out once: the year is walked many times over. */
const kept = new Map<string, { fajr: number; maghrib: number }>()
const timesAt = (p: At): DayTimes => (d) => {
  const key = `${p.timeZone} ${d.y}-${d.m}-${d.d}`
  let t = kept.get(key)
  if (!t) {
    const x = dayTimes(p, d, OPTS)
    kept.set(key, (t = { fajr: x.fajr.getTime(), maghrib: x.maghrib.getTime() }))
  }
  return t
}
/** A year walked by every offset takes a few seconds, more on a busy machine. */
const YEAR = 90_000
const ymd = (s: string): Ymd => {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d }
}
const FITR = '2027-03-09'
const ADHA = '2027-05-16'
const EIDS: OccasionKey[] = ['eidFitr', 'eidAdha']
type Engine = typeof import('../../web/src/occasions/engine')
let e: Engine
beforeEach(async () => {
  vi.resetModules()
  vi.stubEnv('VITE_OCC_LANTERNS', 'on')
  e = await import('../../web/src/occasions/engine')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.doUnmock('../../web/src/daily/location')
})
const keys = (now: Date | number, config: OccasionConfig, p: At = RIYADH, more: Partial<OccasionContext> = {}) =>
  e.activeKeys(e.occasionsAt({ now: new Date(now), timeZone: p.timeZone, offset: 0, config, times: timesAt(p), ...more }))
const eids = (now: Date | number, config: OccasionConfig, p: At = RIYADH, more: Partial<OccasionContext> = {}) => keys(now, config, p, more).filter(e.isEid)
/** Five moments of a day at a place: before Fajr, at it, its noon, before Maghrib, after it. */
const moments = (d: Ymd, p: At) => {
  const t = timesAt(p)(d)!
  return [t.fajr - 60_000, t.fajr, (t.fajr + t.maghrib) / 2, t.maghrib - 60_000, t.maghrib + 60_000]
}

describe('never by a calculation', () => {
  it('a whole year with no server file: no Eid on any day, with every offset, the person’s and the server’s (−4 to +4 in all)', () => {
    let looked = 0
    // every day's noon; and within a week of the two Eids every hour that could turn the day (moments)
    const near = [FITR, ADHA].flatMap((x) => Array.from({ length: 15 }, (_, k) => JSON.stringify(addDays(ymd(x), k - 7))))
    for (let offset = -4; offset <= 4; offset++)
      for (let i = 0; i < 390; i++) {
        const d = addDays(ymd('2027-01-01'), i)
        const all = moments(d, RIYADH)
        for (const now of near.includes(JSON.stringify(d)) ? all : [all[2]]) {
          expect(eids(now, {}, RIYADH, { offset }), `${JSON.stringify(d)} offset ${offset}`).toEqual([])
          looked++
        }
      }
    expect(looked).toBe(9 * (390 + 30 * 4))
  }, YEAR)

  it('the same through the store, as the app asks it: no file kept, each personal offset from −2 to +2', async () => {
    const mem = storage()
    vi.useFakeTimers()
    for (let user = -2; user <= 2; user++) {
      mem.set('muslim.hijri.offset.v1', String(user))
      const occ = await store()
      let ramadan = 0
      for (let i = 0; i < 390; i++) {
        const now = new Date(Date.UTC(2027, 0, 1 + i, 9))
        vi.setSystemTime(now)
        occ.resetOccasions()
        const k = occ.shownOccasions(now)
        expect(k.some(e.isEid), `${now.toISOString()} with ${user}`).toBe(false)
        if (k.includes('ramadan')) ramadan++
      }
      expect(ramadan).toBeGreaterThanOrEqual(29) // the sweep did pass through the month, by that offset
    }
  }, YEAR)

  it('«on» with no day, with a day that is none, or with the day alone: no Eid all year', () => {
    const bad: unknown[] = [
      { on: true },
      { on: true, date: null },
      { on: true, date: '' },
      { on: true, date: '2027-02-30' },
      { on: true, date: '2027-3-9' },
      { on: true, date: '09-03-2027' },
      { on: true, date: 20270309 },
      { on: true, date: `${FITR}T00:00:00Z` },
      { date: FITR },
      { on: 'true', date: FITR },
      { on: false, date: FITR },
    ]
    for (const b of bad) {
      const cfg = e.parseOccasionConfig({ eidFitr: b, eidAdha: b })
      for (let i = 0; i < 390; i++) {
        const now = Date.UTC(2027, 0, 1 + i, 9)
        expect(eids(now, cfg), `${JSON.stringify(b)} on ${new Date(now).toISOString()}`).toEqual([])
      }
    }
  }, YEAR)

  it('no season asks for it by the Hijri date either (occasionOnDay)', () => {
    const cfg: OccasionConfig = { eidFitr: { on: true, date: FITR }, eidAdha: { on: true, date: ADHA } }
    for (const k of EIDS) for (let i = 0; i < 390; i++) for (const o of [-1, 0, 1]) expect(e.occasionOnDay(k, addDays(ymd('2027-01-01'), i), o, cfg)).toBe(false)
  }, YEAR)
})

describe('by the announcement: its day, its zones, its hours', () => {
  const cfg: OccasionConfig = { eidFitr: { on: true, date: FITR }, eidAdha: { on: true, date: ADHA } }

  it('on that civil day alone, whatever the offsets say of it', () => {
    for (const offset of [-3, -1, 0, 1, 3])
      for (let i = 0; i < 390; i++) {
        const d = addDays(ymd('2027-01-01'), i)
        const [, , noon] = moments(d, RIYADH)
        const s = `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
        expect(eids(noon, cfg, RIYADH, { offset }), s).toEqual(s === FITR ? ['eidFitr'] : s === ADHA ? ['eidAdha'] : [])
      }
  }, YEAR)

  it('a day the calendar did not expect: announced on the 10th of March, Eid is the 10th and not the 9th', () => {
    const moved: OccasionConfig = { eidFitr: { on: true, date: '2027-03-10' } }
    expect(eids(moments(ymd(FITR), RIYADH)[2], moved)).toEqual([])
    expect(eids(moments(ymd('2027-03-10'), RIYADH)[2], moved)).toEqual(['eidFitr'])
  })

  it('from the day’s Fajr to its Maghrib, to the millisecond', () => {
    for (const [k, day] of [['eidFitr', FITR], ['eidAdha', ADHA]] as const) {
      const t = timesAt(RIYADH)(ymd(day))!
      expect(eids(t.fajr - 1, cfg)).toEqual([])
      expect(eids(t.fajr, cfg)).toEqual([k])
      expect(eids(t.maghrib - 1, cfg)).toEqual([k])
      expect(eids(t.maghrib, cfg)).toEqual([])
      expect(eids(t.maghrib + 5 * 3600_000, cfg)).toEqual([])
    }
  })

  it('the Kingdom alone when no zone is named; the zones named and no other; a broken list is nobody’s', () => {
    const noon = (p: At) => moments(ymd(FITR), p)[2]
    for (const p of [KARACHI, KUWAIT, LONDON]) expect(eids(noon(p), cfg, p), p.timeZone).toEqual([])
    expect(eids(noon(RIYADH), cfg)).toEqual(['eidFitr'])
    const two: OccasionConfig = { eidFitr: { on: true, date: FITR, zones: ['Asia/Riyadh', 'Asia/Kuwait'] } }
    expect(eids(noon(KUWAIT), two, KUWAIT)).toEqual(['eidFitr'])
    expect(eids(noon(RIYADH), two)).toEqual(['eidFitr'])
    expect(eids(noon(KARACHI), two, KARACHI)).toEqual([])
    const other = e.parseOccasionConfig({ eidFitr: { on: true, date: FITR, zones: ['Asia/Karachi'] } })
    expect(eids(noon(RIYADH), other)).toEqual([])
    for (const zones of [[], null, 'Asia/Riyadh', { 0: 'Asia/Riyadh' }, [5]]) expect(eids(noon(RIYADH), e.parseOccasionConfig({ eidFitr: { on: true, date: FITR, zones } })), JSON.stringify(zones)).toEqual([])
  })

  it('a traveller whose phone is in another zone than the saved city, where it may be a day of fasting: no Eid', () => {
    const noon = moments(ymd(FITR), RIYADH)[2]
    expect(eids(noon, cfg, RIYADH, { phoneZone: 'Asia/Riyadh' })).toEqual(['eidFitr'])
    expect(eids(noon, cfg, RIYADH, { phoneZone: 'Asia/Karachi' })).toEqual([])
    expect(eids(noon, { eidFitr: { on: true, date: FITR, zones: ['Asia/Riyadh', 'Asia/Karachi'] } }, RIYADH, { phoneZone: 'Asia/Karachi' })).toEqual(['eidFitr'])
  })

  it('no city, so no Fajr and no Maghrib: no Eid', () => {
    expect(eids(moments(ymd(FITR), RIYADH)[2], cfg, RIYADH, { times: null })).toEqual([])
  })

  it('Ramadan and the last ten are as they were, whatever an Eid’s entry says', () => {
    for (const now of [Date.UTC(2027, 1, 15, 9), Date.UTC(2027, 2, 2, 9), Date.UTC(2027, 2, 8, 9)]) expect(keys(now, cfg)).toEqual(keys(now, {}))
    expect(keys(Date.UTC(2027, 1, 15, 9), {})).toEqual(['ramadan'])
  })

  it('the file the app carries: an Eid turned on in it has its day, real, and zones that exist', () => {
    const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8')).occasions as Record<string, { on?: boolean; date?: string; zones?: string[] }>
    for (const k of EIDS) {
      if (f[k]?.on !== true) continue
      expect(e.civilDay(f[k].date), `${k}: a day, YYYY-MM-DD`).not.toBeNull()
      for (const z of f[k].zones ?? []) expect(() => new Intl.DateTimeFormat('en', { timeZone: z }), `${k}: ${z}`).not.toThrow()
    }
  })
})

// ---- the store: what is shown, as the app asks it
function storage() {
  const m = new Map<string, string>([['muslim.place.v1', JSON.stringify({ ...RIYADH, name: 'الرياض', source: 'city', country: 'SA' })]])
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: () => null, length: 0 })
  return m
}
let phone = 'Asia/Riyadh'
async function store() {
  vi.resetModules()
  phone = 'Asia/Riyadh'
  vi.doMock('../../web/src/daily/location', async (orig) => ({ ...(await orig<typeof import('../../web/src/daily/location')>()), deviceZone: () => phone }))
  return import('../../web/src/occasions/occasion-store')
}

describe('off at once (occasion-store.ts): the file, the clock', () => {
  let answer: unknown
  const ON = { offset: 0, occasions: { eidFitr: { on: true, date: FITR, zones: ['Asia/Riyadh'] } } }
  const t = timesAt(RIYADH)(ymd(FITR))!
  const TEN = Date.parse(`${FITR}T10:00:00+03:00`)
  const open = async (now = TEN) => {
    const mem = storage()
    vi.useFakeTimers()
    vi.setSystemTime(now)
    vi.stubGlobal('fetch', async () => (answer instanceof Error ? Promise.reject(answer) : { ok: true, json: async () => answer }))
    const occ = await store()
    const s = await import('../../web/src/v2/daily/store')
    return { occ, s, mem, read: () => s.forgetGlobalOffset() }
  }

  it('turned on, it waits as every occasion does; turned off, it leaves in a reading and in a prayer’s quiet window', async () => {
    answer = ON
    const { occ, read } = await open()
    expect(occ.shownOccasions()).toEqual([]) // no file yet
    expect(await occ.refreshOccasions('resume', false)).toEqual([]) // over a reading: not yet
    expect(await occ.refreshOccasions('screen', false)).toEqual(['eidFitr'])
    // five minutes after the Dhuhr adhan, a reading open: the file says it is off
    vi.setSystemTime(dayTimes(RIYADH, ymd(FITR), OPTS).dhuhr.getTime() + 5 * 60_000)
    read()
    answer = { offset: 0, occasions: { eidFitr: { on: false } } }
    expect(await occ.refreshOccasions('resume', false)).toEqual([])
  })

  it('its day moved to another, it leaves at once; a file with no occasions, the same', async () => {
    for (const after of [{ offset: 0, occasions: { eidFitr: { on: true, date: '2027-03-10', zones: ['Asia/Riyadh'] } } }, { offset: 0 }]) {
      answer = ON
      const { occ, read } = await open()
      expect(await occ.refreshOccasions('resume', true)).toEqual(['eidFitr'])
      read()
      answer = after
      expect(await occ.refreshOccasions('resume', false)).toEqual([])
    }
  })

  it('whoever reads the file: the calendar’s own read of the offset takes it off, with no look of the app', async () => {
    answer = ON
    const { occ, s, read } = await open()
    await occ.refreshOccasions('resume', true)
    expect(occ.shownOccasions()).toEqual(['eidFitr'])
    read()
    answer = { offset: 0, occasions: { eidFitr: { on: false } } }
    await s.loadGlobalOffset()
    expect(occ.shownOccasions()).toEqual([])
  })

  it('the Ramadan the same file turns on waits its turn: only the Eid’s leaving is at once', async () => {
    answer = ON
    const { occ, read } = await open()
    await occ.refreshOccasions('resume', true)
    read()
    // the announcement corrected: it is the 30th of Ramadan (offset −1), and no Eid
    answer = { offset: -1, occasions: { ramadan: { on: true }, eidFitr: { on: false } } }
    expect(await occ.refreshOccasions('resume', false)).toEqual([])
    expect(await occ.refreshOccasions('screen', false)).toEqual(['ramadan', 'lastTen'])
  })

  it('at its Maghrib it is over, the home lying open; and the next look finds nothing', async () => {
    answer = ON
    const { occ } = await open(t.maghrib - 10 * 60_000)
    expect(await occ.refreshOccasions('launch', true)).toEqual([]) // in the Maghrib's quiet window: not turned on
    vi.setSystemTime(TEN)
    expect(await occ.refreshOccasions('resume', true)).toEqual(['eidFitr'])
    vi.advanceTimersByTime(t.maghrib - TEN - 1000)
    expect(occ.shownOccasions()).toEqual(['eidFitr'])
    vi.advanceTimersByTime(3000)
    expect(occ.shownOccasions()).toEqual([])
    expect(await occ.refreshOccasions('resume', true)).toEqual([])
  })

  it('over by the clock, it is gone before the network answers, not after it', async () => {
    answer = ON
    const { occ, read } = await open()
    await occ.refreshOccasions('resume', true)
    expect(occ.shownOccasions()).toEqual(['eidFitr'])
    // the phone slept across the Maghrib (its timers with it), and the server never answers
    vi.clearAllTimers()
    vi.setSystemTime(t.maghrib + 60_000)
    read()
    vi.stubGlobal('fetch', () => new Promise(() => undefined))
    void occ.refreshOccasions('resume', true)
    expect(occ.shownOccasions()).toEqual([])
  })

  it('while it is shown the file is read again every five minutes, the home lying open: called off, it goes; not shown, no read', async () => {
    answer = ON
    const { occ } = await open()
    await occ.refreshOccasions('resume', true)
    let reads = 0
    vi.stubGlobal('fetch', async () => (reads++, { ok: true, json: async () => answer }))
    await vi.advanceTimersByTimeAsync(occ.EID_WATCH_MS * 2 + 500)
    expect(reads).toBe(2)
    expect(occ.shownOccasions()).toEqual(['eidFitr'])
    answer = { offset: 'spoilt', occasions: { eidFitr: { on: false } } }
    await vi.advanceTimersByTimeAsync(occ.EID_WATCH_MS)
    expect(occ.shownOccasions()).toEqual([])
    await vi.advanceTimersByTimeAsync(occ.EID_WATCH_MS * 4)
    expect(reads).toBe(3)
  })

  it('kept on the phone it is safe, being dated: the next launch without a connection shows it that day, and never after', async () => {
    answer = ON
    const { occ } = await open()
    await occ.refreshOccasions('resume', true)
    answer = new Error('offline')
    occ.resetOccasions()
    expect(occ.shownOccasions()).toEqual(['eidFitr'])
    for (const later of ['2027-03-10T10:00:00+03:00', '2028-02-26T10:00:00+03:00', '2028-03-09T10:00:00+03:00']) {
      vi.setSystemTime(Date.parse(later))
      occ.resetOccasions()
      expect(occ.shownOccasions(), later).toEqual([])
    }
  })

  it('the phone lands in another country with the saved city still Riyadh: it leaves at the next look', async () => {
    answer = ON
    const { occ } = await open()
    await occ.refreshOccasions('resume', true)
    expect(occ.shownOccasions()).toEqual(['eidFitr'])
    phone = 'Asia/Karachi'
    expect(await occ.refreshOccasions('resume', false)).toEqual([])
  })
})

describe('without the build’s switch', () => {
  it('no Eid’s identity, announced or not; the day announced is kept, for the words every build says (eid-rule.ts)', async () => {
    vi.unstubAllEnvs()
    vi.resetModules()
    e = await import('../../web/src/occasions/engine')
    const cfg = e.parseOccasionConfig({ eidFitr: { on: true, date: FITR, zones: ['Asia/Riyadh'] } })
    expect(cfg).toEqual({ eidFitr: { on: true, date: FITR, zones: ['Asia/Riyadh'] } })
    expect(e.announcedDay('eidFitr', cfg, ['Asia/Riyadh'])).toEqual(ymd(FITR))
    expect(eids(moments(ymd(FITR), RIYADH)[2], { eidFitr: { on: true, date: FITR } })).toEqual([])
  })
})
