// «المناسبات» (occasions-148; Talal 21 Dec 08:01 and 08:03, relay/w1/QUEUE.md «08:10ب»; the evidence in
// relay/w1/topics/occasions.md): the engine (web/src/occasions/engine.ts), the Ramadan page's and card's state through it
// (ramadan-model.ts ramadanShownState), the suhoor's Ramadan days through its kill switch (suhoor.ts), and the server
// file's read (v2/daily/store.ts loadServerHijri).
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  activeKeys,
  DEFAULT_ON,
  FORBIDDEN,
  governingDay,
  hijriOfDay,
  latch,
  mayApply,
  OCCASIONS,
  occasionOn,
  occasionOnDay,
  occasionsAt,
  parseOccasionConfig,
  register,
  type DayTimes,
  type Occasion,
  type OccasionConfig,
} from '../../web/src/occasions/engine'
import { addDays } from '../../web/src/native/add-days'
import { dayTimes, type Ymd } from '../../web/src/daily/prayer'
import { ramadanShownState, ramadanState } from '../../web/src/v2/daily/ramadan/ramadan-model'
import { suhoorAlerts, suhoorNative, suhoorReason, suhoorSlots, suhoorSlotsByGlobal, SUHOOR_DEFAULTS } from '../../web/src/native/suhoor'
import { toNotification } from '../../web/src/native/notify'
import { monthNumber } from '../../shared/hijri-months'

const ROOT = path.resolve(__dirname, '../..')
const TZ = 'Asia/Riyadh'
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: TZ }
const OPTS = { method: 'UmmAlQura' as const, asr: 'shafi' as const }
const times: DayTimes = (d) => {
  const t = dayTimes(RIYADH, d, OPTS)
  return { fajr: t.fajr.getTime(), maghrib: t.maghrib.getTime() }
}
const ymd = (s: string): Ymd => {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d }
}
/** A local Riyadh time (UTC+3) as an instant. */
const at = (day: string, hh: number, mm = 0) => {
  const { y, m, d } = ymd(day)
  return new Date(Date.UTC(y, m - 1, d, hh - 3, mm))
}
const maghribOf = (day: string) => times(ymd(day))!.maghrib
const fajrOf = (day: string) => times(ymd(day))!.fajr
const keysAt = (now: Date, offset = 0, config: OccasionConfig = {}, t: DayTimes | null = times) => activeKeys(occasionsAt({ now, timeZone: TZ, offset, config, times: t }))

// Ramadan 1448 by Umm al-Qura (offset 0): 1 Ramadan = 2027-02-08, 21 Ramadan = 2027-02-28, 29 Ramadan = 2027-03-08
// (the month has 29 days), 1 Shawwal = 2027-03-09.
describe('the registry (occasions.md §3) and the forbidden (§4)', () => {
  it('holds the eight occasions of the table, the two Eids alone of type «eid»', () => {
    expect(OCCASIONS.map((o) => o.key)).toEqual(['ramadan', 'lastTen', 'eidFitr', 'dhulHijjahTen', 'arafah', 'eidAdha', 'tashreeq', 'tasuaAshura'])
    expect(OCCASIONS.filter((o) => o.type === 'eid').map((o) => o.key)).toEqual(['eidFitr', 'eidAdha'])
    for (const o of OCCASIONS) expect(o.evidence).toMatch(/^occasions\.md §3\.\d$/)
  })

  it('refuses a forbidden occasion by its key or by its days, and the registry has none', () => {
    const one = (o: Partial<Occasion>): Occasion => ({ key: 'ramadan', type: 'worship-season', from: { month: 9, day: 1 }, to: { month: 9, day: 1 }, switchAt: 'fajr', evidence: 'x', ...o })
    expect(() => register([one({ key: 'mawlid' as never, from: { month: 3, day: 12 }, to: { month: 3, day: 12 } })])).toThrow(/forbidden/)
    expect(() => register([one({ from: { month: 3, day: 10 }, to: { month: 3, day: 14 } })])).toThrow(/mawlid/)
    expect(() => register([one({ from: { month: 7, day: 27 }, to: { month: 7, day: 27 } })])).toThrow(/israMiraj/)
    expect(() => register([one({ from: { month: 8, day: 1 }, to: { month: 8, day: 30 } })])).toThrow(/midShaban/)
    expect(() => register([one({ from: { month: 1, day: 1 }, to: { month: 1, day: 10 } })])).toThrow(/hijriNewYear/)
    expect(() => register([one({ key: 'israMiraj' as never, from: { month: 6, day: 1 }, to: { month: 6, day: 1 } })])).toThrow(/forbidden/)
    expect(() => register([one({ key: 'hijriNewYear' as never, from: { month: 2, day: 1 }, to: { month: 2, day: 1 } })])).toThrow(/forbidden/)
    expect(() => register(OCCASIONS)).not.toThrow()
    expect(FORBIDDEN.map((f) => f.key)).toEqual(['mawlid', 'israMiraj', 'midShaban', 'hijriNewYear'])
  })

  it('over a whole Hijri year, no occasion is in its days on a forbidden day, whatever the server turns on', () => {
    const everything: OccasionConfig = Object.fromEntries(OCCASIONS.map((o) => [o.key, { on: true }]))
    const seen = new Set<string>()
    for (let i = 0; i < 400; i++) {
      const day = addDays(ymd('2027-01-01'), i)
      const h = hijriOfDay(day, 0)!
      seen.add(`${h.month}/${h.day}`)
      const s = occasionsAt({ now: new Date(Date.UTC(day.y, day.m - 1, day.d, 9)), timeZone: TZ, offset: 0, config: everything, times: null })
      if (FORBIDDEN.some((f) => f.month === h.month && f.day === h.day)) expect(s.filter((x) => x.inDays || x.active), `${h.day}/${h.month}`).toEqual([])
    }
    for (const f of FORBIDDEN) expect(seen.has(`${f.month}/${f.day}`)).toBe(true)
  })
})

describe('on and off: the build, the server and the safe default', () => {
  it('only Ramadan and the last ten are on in this build; the server cannot turn the others on', () => {
    expect(Object.entries(DEFAULT_ON).filter(([, v]) => v).map(([k]) => k)).toEqual(['ramadan', 'lastTen'])
    const everything: OccasionConfig = Object.fromEntries(OCCASIONS.map((o) => [o.key, { on: true }]))
    expect(OCCASIONS.filter((o) => occasionOn(o.key, everything)).map((o) => o.key)).toEqual(['ramadan', 'lastTen'])
  })

  it('a missing or broken server file is the default; the kill switch turns Ramadan (and the last ten in it) off', () => {
    for (const raw of [undefined, null, 'x', [], { ramadan: 'off' }, { ramadan: { on: 'false' } }, { mawlid: { on: true } }]) expect(occasionOn('ramadan', parseOccasionConfig(raw))).toBe(true)
    expect(parseOccasionConfig({ ramadan: { on: false, switchAt: 'noon' }, junk: { on: true } })).toEqual({ ramadan: { on: false } })
    const off = parseOccasionConfig({ ramadan: { on: false } })
    expect(occasionOn('ramadan', off)).toBe(false)
    expect(occasionOn('lastTen', off)).toBe(false)
    expect(occasionOn('lastTen', parseOccasionConfig({ lastTen: { on: false } }))).toBe(false)
    expect(occasionOn('ramadan', parseOccasionConfig({ lastTen: { on: false } }))).toBe(true)
    expect(keysAt(at('2027-03-01', 12), 0, off)).toEqual([])
  })

  it('the server file the app carries says the same as the build', () => {
    const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8'))
    expect(f.offset).toBe(0)
    const cfg = parseOccasionConfig(f.occasions)
    expect(OCCASIONS.filter((o) => occasionOn(o.key, cfg)).map((o) => o.key)).toEqual(['ramadan', 'lastTen'])
    expect(cfg.ramadan?.switchAt).toBe('maghrib')
  })
})

describe('the switch hour (ينتظر المراجع الشرعي, occasions.md §5 question 1)', () => {
  it('defaults: Maghrib for Ramadan and the last ten (they begin with a night), Fajr for the others', () => {
    expect(Object.fromEntries(OCCASIONS.map((o) => [o.key, o.switchAt]))).toEqual({ ramadan: 'maghrib', lastTen: 'maghrib', eidFitr: 'fajr', dhulHijjahTen: 'fajr', arafah: 'fajr', eidAdha: 'fajr', tashreeq: 'fajr', tasuaAshura: 'fajr' })
    const src = fs.readFileSync(path.join(ROOT, 'web/src/occasions/engine.ts'), 'utf8')
    expect(src).toContain('ينتظر المراجع الشرعي')
    expect(src).toContain('occasions.md §5 question 1')
  })

  it('Ramadan begins at the eve’s Maghrib and ends at its last Maghrib once that is said, or at the next Fajr; the last ten at the Maghrib of the 20th', () => {
    const eve = '2027-02-07'
    expect(keysAt(new Date(maghribOf(eve) - 60_000))).toEqual([])
    expect(keysAt(new Date(maghribOf(eve)))).toEqual(['ramadan'])
    expect(keysAt(at('2027-02-08', 12))).toEqual(['ramadan'])
    expect(keysAt(new Date(maghribOf('2027-02-27') - 60_000))).toEqual(['ramadan'])
    expect(keysAt(new Date(maghribOf('2027-02-27') + 60_000))).toEqual(['ramadan', 'lastTen'])
    expect(keysAt(new Date(maghribOf('2027-03-08') - 60_000))).toEqual(['ramadan', 'lastTen'])
    // the twenty-ninth's Maghrib: nobody knows yet that it was the last (occasions-doubt-1225.test.ts); once Shawwal is said Ramadan
    // is over, or at the next day's Fajr by the calendar, and Eid stays off (ordinary)
    const last = new Date(maghribOf('2027-03-08') + 60_000)
    expect(keysAt(last)).toEqual(['ramadan', 'lastTen'])
    expect(activeKeys(occasionsAt({ now: last, timeZone: TZ, offset: 0, config: {}, times, named: [monthNumber(1448, 10)] }))).toEqual([])
    const fajr = fajrOf('2027-03-09')
    expect(keysAt(new Date(fajr - 60_000))).toEqual(['ramadan', 'lastTen'])
    expect(keysAt(new Date(fajr))).toEqual([])
    expect(keysAt(at('2027-03-09', 9))).toEqual([])
    expect(keysAt(at('2027-03-12', 9))).toEqual([])
  })

  it('the announcement moves the days: +1 a day earlier, −1 a day later', () => {
    expect(keysAt(new Date(maghribOf('2027-02-06') + 60_000), 1)).toEqual(['ramadan'])
    expect(keysAt(new Date(maghribOf('2027-02-07') + 60_000), -1)).toEqual([])
    expect(keysAt(new Date(maghribOf('2027-02-08') + 60_000), -1)).toEqual(['ramadan'])
    // −1: the month completes 30 days (the 30th is 2027-03-09), the last ten from the Maghrib of 2027-02-28
    expect(keysAt(at('2027-03-09', 12), -1)).toEqual(['ramadan', 'lastTen'])
    expect(keysAt(new Date(maghribOf('2027-02-28') + 60_000), -1)).toEqual(['ramadan', 'lastTen'])
  })

  it('a Fajr occasion turns at Fajr; without a place the civil day decides', () => {
    const cfg: OccasionConfig = { ramadan: { switchAt: 'fajr' } }
    expect(keysAt(new Date(maghribOf('2027-02-07') + 60_000), 0, cfg)).toEqual([])
    expect(keysAt(new Date(fajrOf('2027-02-08') - 60_000), 0, cfg)).toEqual([])
    expect(keysAt(new Date(fajrOf('2027-02-08') + 60_000), 0, cfg)).toEqual(['ramadan'])
    expect(governingDay(at('2027-02-07', 23), TZ, 'maghrib', null)).toEqual(ymd('2027-02-07'))
    expect(keysAt(at('2027-02-07', 23), 0, {}, null)).toEqual([])
    expect(keysAt(at('2027-02-08', 0, 1), 0, {}, null)).toEqual(['ramadan'])
  })

  it('at Maghrib exactly it turns, a millisecond before it does not (the instant, not the minute)', () => {
    const m = maghribOf('2027-02-07')
    expect(keysAt(new Date(m - 1), 0)).toEqual([])
    expect(keysAt(new Date(m), 0)).toEqual(['ramadan'])
    expect(governingDay(new Date(m), TZ, 'maghrib', times)).toEqual(ymd('2027-02-08'))
    expect(governingDay(new Date(m - 1), TZ, 'maghrib', times)).toEqual(ymd('2027-02-07'))
  })

  it('a clock change (New York, 14 Mar and 7 Nov 2027): the switch is the prayer’s instant, the day the place’s own', () => {
    const NY = { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York' }
    const nyTimes: DayTimes = (d) => {
      const t = dayTimes(NY, d, OPTS)
      return { fajr: t.fajr.getTime(), maghrib: t.maghrib.getTime() }
    }
    for (const day of ['2027-03-14', '2027-11-07']) {
      const t = nyTimes(ymd(day))!
      const next = addDays(ymd(day), 1)
      const prev = addDays(ymd(day), -1)
      expect(governingDay(new Date(t.maghrib - 1), NY.timeZone, 'maghrib', nyTimes)).toEqual(ymd(day))
      expect(governingDay(new Date(t.maghrib), NY.timeZone, 'maghrib', nyTimes)).toEqual(next)
      expect(governingDay(new Date(t.fajr - 1), NY.timeZone, 'fajr', nyTimes)).toEqual(prev)
      expect(governingDay(new Date(t.fajr), NY.timeZone, 'fajr', nyTimes)).toEqual(ymd(day))
    }
    // the hour that does not exist (02:00–03:00 on 14 Mar) and the one that comes twice (01:00–02:00 on 7 Nov): still
    // that civil day, before Fajr (the day before for a Fajr occasion)
    expect(governingDay(new Date('2027-03-14T07:30:00Z'), NY.timeZone, 'fajr', nyTimes)).toEqual(ymd('2027-03-13')) // 03:30 EDT
    expect(governingDay(new Date('2027-11-07T05:30:00Z'), NY.timeZone, 'maghrib', nyTimes)).toEqual(ymd('2027-11-07')) // 01:30 EDT
    expect(governingDay(new Date('2027-11-07T06:30:00Z'), NY.timeZone, 'maghrib', nyTimes)).toEqual(ymd('2027-11-07')) // 01:30 EST
  })

  it('the suhoor’s days are the civil days by date, under the kill switch', () => {
    expect(occasionOnDay('ramadan', ymd('2027-02-08'), 0)).toBe(true)
    expect(occasionOnDay('ramadan', ymd('2027-02-08'), -1)).toBe(false)
    expect(occasionOnDay('ramadan', ymd('2027-03-09'), 0)).toBe(false)
    expect(occasionOnDay('ramadan', ymd('2027-02-08'), 0, { ramadan: { on: false } })).toBe(false)
    expect(occasionOnDay('eidFitr', ymd('2027-03-09'), 0)).toBe(false)
  })
})

describe('never mid-reading or mid-prayer (the rule of «يتوفر إصدار جديد», update-rules.ts)', () => {
  const now = maghribOf('2027-02-07') + 60 * 60_000
  const quiet: [number, number][] = [[now - 10 * 60_000, now + 40 * 60_000]]
  it('a launch shows at once; a return only at rest and outside the prayers’ quiet; a screen change outside the quiet', () => {
    expect(mayApply('launch', { now, atRest: false, quiet })).toBe(true)
    expect(mayApply('resume', { now, atRest: true, quiet: [] })).toBe(true)
    expect(mayApply('resume', { now, atRest: false, quiet: [] })).toBe(false)
    expect(mayApply('resume', { now, atRest: true, quiet })).toBe(false)
    expect(mayApply('screen', { now, atRest: false, quiet: [] })).toBe(true)
    expect(mayApply('screen', { now, atRest: true, quiet })).toBe(false)
  })
  it('the shown state waits until it may change', () => {
    expect(latch(null, ['ramadan'], 'resume', { now, atRest: false, quiet })).toEqual(['ramadan'])
    expect(latch([], ['ramadan'], 'resume', { now, atRest: false, quiet: [] })).toEqual([])
    expect(latch([], ['ramadan'], 'screen', { now, atRest: false, quiet })).toEqual([])
    expect(latch([], ['ramadan'], 'screen', { now, atRest: false, quiet: [] })).toEqual(['ramadan'])
  })
})

describe('the Ramadan page and card through the engine (ramadan-model.ts ramadanShownState)', () => {
  const st = (now: Date, shown: boolean, offset = 0) => ramadanShownState(now, TZ, offset, shown, times)
  it('outside the month it is exactly as before the engine', () => {
    for (const t of [at('2027-01-20', 9), at('2027-01-20', 21), at('2027-02-05', 21), at('2027-03-20', 21)]) {
      const civil = ramadanState(ymd(new Date(t.getTime() + 3 * 3600_000).toISOString().slice(0, 10)), 0)
      expect(st(t, false)).toEqual(civil)
    }
  })
  it('the eve after Maghrib: day 1 once shown, Sha’ban’s count until then', () => {
    const t = new Date(maghribOf('2027-02-07') + 5 * 60_000)
    expect(st(t, true)).toMatchObject({ phase: 'ramadan', dayN: 1 })
    expect(st(t, false)).toMatchObject({ phase: 'shaban', daysLeft: 1 })
  })
  it('the last day after Maghrib: over once applied and announced; the last day while a reading holds it', () => {
    const t = new Date(maghribOf('2027-03-08') + 5 * 60_000)
    // (nobody has said yet that it was the last: quiet, not a count to the next one; the reviewer's note of 24 December,
    // moon-word-1224.test.ts)
    expect(st(t, false)).toMatchObject({ phase: 'off', dayN: undefined, ramadan: { year: 1448 } })
    expect(ramadanShownState(t, TZ, 0, false, times, 'maghrib', { fitr: ymd('2027-03-09'), adha: null, kingdom: 0 })).toMatchObject({ phase: 'before' })
    expect(st(t, true)).toMatchObject({ phase: 'ramadan', dayN: 29 })
  })
  it('turned off by the server in the month: «off», no day, no card', () => {
    expect(st(at('2027-02-20', 12), false)).toMatchObject({ phase: 'off', dayN: undefined })
    expect(st(at('2027-02-20', 12), true)).toMatchObject({ phase: 'ramadan', dayN: 13 })
  })
})

describe('the suhoor’s Ramadan days follow the kill switch (suhoor.ts)', () => {
  const prefs = { ...SUHOOR_DEFAULTS, on: true }
  it('Ramadan’s day, unless the server turns Ramadan off; never on Eid', () => {
    expect(suhoorReason(ymd('2027-02-10'), 0, prefs)).toBe('ramadan')
    expect(suhoorReason(ymd('2027-02-10'), 0, prefs, { ramadan: { on: false } })).toBeNull()
    expect(suhoorReason(ymd('2027-03-09'), 0, prefs)).toBeNull()
    const slots = suhoorSlots({ place: RIYADH, ...OPTS, offset: 0, prefs, now: at('2027-02-06', 20), days: 5, occasions: { ramadan: { on: false } } })
    expect(slots).toEqual([])
    expect(suhoorSlots({ place: RIYADH, ...OPTS, offset: 0, prefs, now: at('2027-02-06', 20), days: 5 }).map((s) => s.day)).toEqual(['2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11'])
  })
})

describe('the kill switch reaches the phone’s alarms with the app closed (occasions-148 review)', () => {
  it('the native slots are tagged Ramadan when Ramadan under every offset kept; none is kept under one that makes the day an Eid or the day after it', () => {
    const prefs = { ...SUHOOR_DEFAULTS, on: true, monThu: true }
    const by = suhoorSlotsByGlobal({ place: RIYADH, ...OPTS, user: 0, prefs, now: at('2027-03-05', 20), days: 4 })
    const of = (d: string) => by.find((x) => x.day === d)
    // 8 Mar is a Monday: Ramadan under −2, −1, 0; Eid under +1; and under +2 the 2nd of Shawwal, which unannounced may be
    // the Eid itself, so no longer the person’s Monday (occasions/eid-rule.ts)
    expect(of('2027-03-08')?.globals).toEqual([-2, -1, 0])
    expect(of('2027-03-08')?.ramadan).toBe(true)
    expect(of('2027-03-07')?.ramadan).toBe(true)
    const n = suhoorNative(by, prefs, 'ar', TZ, 'إيقاف', { global: 0, globalAt: 5, ramadanOn: false })
    expect(n.ramadanOn).toBe(false)
    expect(n.slots.find((x) => x.day === '2027-03-08')?.ramadan).toBe(true)
    expect(n.slots.find((x) => x.day === '2027-03-07')?.ramadan).toBe(true)
    expect(suhoorNative(by, prefs, 'ar', TZ, 'إيقاف', { global: 0 }).ramadanOn).toBeUndefined()
  })
  it('before iOS 26 the Ramadan suhoor notification carries the mark the background refresh removes it by', () => {
    const prefs = { ...SUHOOR_DEFAULTS, on: true }
    const slots = suhoorSlots({ place: RIYADH, ...OPTS, offset: 0, prefs, now: at('2027-02-07', 20), days: 2 })
    const [a] = suhoorAlerts(slots, prefs, 'ar', TZ, () => 77)
    expect(a.ramadan).toBe(true)
    const ios = toNotification(a as never, true, 'ios') as { extra: Record<string, unknown> }
    expect(ios.extra.ramadan).toBe(true)
    const and = toNotification(a as never, true, 'android') as { extra: Record<string, unknown> }
    expect(and.extra.ramadan).toBeUndefined()
  })
})

describe('the server file’s read (v2/daily/store.ts loadServerHijri)', () => {
  const mem = new Map<string, string>()
  beforeEach(() => {
    mem.clear()
    vi.resetModules()
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear(), key: () => null, length: 0 },
    })
  })
  afterEach(() => vi.unstubAllGlobals())
  it('keeps the offset, the occasions and when it was read; a failed read gives them back', async () => {
    let answer: unknown = { offset: -1, occasions: { ramadan: { on: false } } }
    vi.stubGlobal('fetch', async () => (answer instanceof Error ? Promise.reject(answer) : { ok: true, json: async () => answer }))
    const store = await import('../../web/src/v2/daily/store')
    const r = await store.loadServerHijri()
    expect(r.offset).toBe(-1)
    expect(r.occasions).toEqual({ ramadan: { on: false } })
    expect(typeof r.at).toBe('number')
    expect(await store.loadGlobalOffset()).toBe(-1)
    store.forgetGlobalOffset()
    answer = new Error('offline')
    const again = await store.loadServerHijri()
    expect(again).toEqual(r)
  })
  it('one offset for the engine and the Ramadan card and page (occasions-148 review): the device’s +1 before the server answers, never 0', async () => {
    // the server said +1 yesterday; today its answer is still on the way (a slow network) when the home draws
    mem.set('muslim.hijri.global.v1', '1')
    mem.set('muslim.hijri.server.v1', JSON.stringify({ at: Date.parse('2027-02-06T09:00:00Z'), occasions: { ramadan: { on: true }, lastTen: { on: true } } }))
    vi.stubGlobal('fetch', () => new Promise(() => {}))
    const occ = await import('../../web/src/occasions/occasion-store')
    const now = new Date('2027-02-07T09:00:00Z') // 7 Feb, noon in Riyadh: 1 Ramadan under +1, 30 Sha'ban under 0
    expect(occ.shownOccasions(now)).toEqual(['ramadan'])
    // the +1 is in the calendar itself, from the file kept, for the month it was said about (24 December 2026,
    // shared/hijri-months.ts): what is added over it is the person's own, none here
    expect(occ.occasionOffset(now)).toBe(0)
    // the card and the page count by the engine's offset: Ramadan's first day, not «off»
    const model = await import('../../web/src/v2/daily/ramadan/ramadan-model')
    const card = model.ramadanShownState(now, TZ, occ.occasionOffset(now), true, null)
    expect([card.phase, card.dayN]).toEqual(['ramadan', 1])
    // what the card showed before (nothing of the server's until the fetch): not Ramadan on a true Ramadan day
    expect(ramadanShownState(now, TZ, 0, true, null).phase).not.toBe('ramadan')
    // and the hook's first value is now the device's last good read
    const store = await import('../../web/src/v2/daily/store')
    expect(store.lastGlobalOffset()).toBe(1)
    expect(fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/hijri-offset.ts'), 'utf8')).toContain('useState(lastGlobalOffset)')
    for (const f of ['RamadanCard.tsx', 'RamadanPage.tsx']) {
      const c = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/ramadan', f), 'utf8')
      expect(c).toContain('const offset = useOccasionOffset()')
      expect(c).not.toContain('useHijriOffset')
    }
  })
  it('a file without `occasions` (a server before this build) keeps the defaults', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ offset: 1 }) }))
    const store = await import('../../web/src/v2/daily/store')
    const r = await store.loadServerHijri()
    expect(r.offset).toBe(1)
    expect(occasionOn('ramadan', r.occasions)).toBe(true)
    expect(occasionOn('eidFitr', r.occasions)).toBe(false)
  })
})
