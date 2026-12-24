// «العدّ إلى الإفطار» (Ramadan 1.4.0, r140/spec.md §3; web/src/native/widget-iftar.ts): which days the count runs on, their
// Fajr and Maghrib as the app has them, and the words in the 32 languages.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LANG_REGISTRY, PACK_LANGS } from '../../shared/langs'
import { registerPack } from '../../web/src/i18n/pack-core'
import { NO_EIDS, type Eids } from '../../web/src/occasions/eid-rule'
import { hijriOfDay } from '../../web/src/occasions/engine'
import { monthNumber } from '../../shared/hijri-months'
import { IFTAR_DAYS, IFTAR_WIDGET, waits, widgetIftar } from '../../web/src/native/widget-iftar'
import { fastingDays } from '../../web/src/native/widget-more'
import { FAST } from '../../web/src/v2/daily/strings-fasting'

const ROOT = path.resolve(import.meta.dirname, '../..')
for (const c of PACK_LANGS) registerPack(c, JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${c}.json`), 'utf8')))

const HOUR = 3_600_000
/** The widgets' days from `first`, Riyadh: Fajr 05:10, Maghrib 17:40. */
const days = (first: string, n: number, cut: string[] = []) =>
  Array.from({ length: n }, (_, i) => {
    const t = Date.parse(`${first}T00:00:00+03:00`) + i * 24 * HOUR
    const date = new Date(t + 3 * HOUR).toISOString().slice(0, 10)
    return {
      date,
      weekday: 'الاثنين',
      gregorianShort: `يوم ${date}`,
      times: [
        { key: 'fajr', at: t + 5 * HOUR + 10 * 60_000, text: '٥:١٠ ص' },
        { key: 'dhuhr', at: t + 12 * HOUR, text: '١٢:٠٠ م' },
        { key: 'maghrib', at: t + 17 * HOUR + 40 * 60_000, text: '٥:٤٠ م' },
      ].filter((x) => !cut.includes(`${date}/${x.key}`)),
    }
  })
const OFF = { on: false, monThu: false, white: false }
const fasts = (i: ReturnType<typeof widgetIftar>) => i.days.filter((d) => d.fast).map((d) => d.date)
const named = (i: ReturnType<typeof widgetIftar>) => i.days.filter((d) => !d.fast && !d.wait).map((d) => d.date)
const waiting = (i: ReturnType<typeof widgetIftar>) => i.days.filter((d) => d.wait).map((d) => d.date)
/** The server's calendar read at this moment (Riyadh), by a person of the Kingdom, and what it said of the end of Ramadan: a word
 *  of its own since the one rule on the Eids (occasions/eid-rule.ts; the coordinator, 24 Dec 23:35: a number read after midnight
 *  is no announcement). `fitr`: the Eid announced; `thirty`: the month completed (Shawwal named, worker/src/hijri-file.ts). */
const read = (at: string, occasions?: { ramadan: { on: boolean } }, said: Partial<Eids> = {}) => {
  const t = Date.parse(`${at}+03:00`)
  return { at: t, occasions, eids: { ...NO_EIDS, at: t, kingdom: 0, ...said } }
}
const EID = read('2027-03-09T02:00:00', undefined, { fitr: { y: 2027, m: 3, d: 9 } })
const LATE = read('2027-03-09T02:00:00', undefined, { fitr: { y: 2027, m: 3, d: 10 }, kingdom: -1 })
const thirty = (at: string, year: number, kingdom = 0) => read(at, undefined, { kingdom, named: [monthNumber(year, 10)] })

afterEach(() => vi.unstubAllEnvs())

describe('the days the count runs on', () => {
  // Ramadan 1448 by Umm al-Qura: 8 February to 8 March 2027 (29 days); Eid al-Fitr on the 9th.
  it('every day of Ramadan with the suhoor alarm off, none before it nor on the Eid', () => {
    const i = widgetIftar(days('2027-02-01', 45), 0, OFF, 'ar', EID)
    const f = fasts(i)
    expect(f[0]).toBe('2027-02-08')
    expect(f.at(-1)).toBe('2027-03-08')
    expect(f).toHaveLength(29)
    expect(i.days.map((d) => d.date)).not.toContain('2027-03-09')
  })
  it('the announcement a day later moves both ends', () => {
    const f = fasts(widgetIftar(days('2027-02-01', 45), -1, OFF, 'ar', LATE))
    expect(f[0]).toBe('2027-02-09')
    expect(f.at(-1)).toBe('2027-03-09')
  })
  it('the server’s switch stops Ramadan’s count and leaves the calendar’s days named', () => {
    const i = widgetIftar(days('2027-02-01', 45), 0, OFF, 'ar', read('2027-02-01T12:00:00', { ramadan: { on: false } }))
    expect(fasts(i)).toEqual([])
    expect(waiting(i)).toEqual([])
  })
  it('an optional day counts only when the person turned it on: Monday and Thursday, the white days', () => {
    // 21 June 2027 is a Monday, in Muharram 1449 (the 16th); the white days are 18–20 June
    const from = days('2027-06-14', 14)
    const JUNE = read('2027-06-14T12:00:00')
    expect(fasts(widgetIftar(from, 0, OFF, 'ar', JUNE))).toEqual([])
    expect(named(widgetIftar(from, 0, OFF, 'ar', JUNE))).toEqual(expect.arrayContaining(['2027-06-17', '2027-06-21']))
    expect(fasts(widgetIftar(from, 0, { on: true, monThu: true, white: false }, 'ar', JUNE))).toEqual(['2027-06-14', '2027-06-17', '2027-06-21', '2027-06-24'])
    // a choice kept while the alarm itself is off is no choice now
    expect(fasts(widgetIftar(from, 0, { on: false, monThu: true, white: true }, 'ar', JUNE))).toEqual([])
  })
  it('never an Eid, nor a day of Tashreeq, named or counted', () => {
    const i = widgetIftar(days('2027-05-10', 14), 0, { on: true, monThu: true, white: true }, 'ar', read('2027-05-10T12:00:00'))
    for (const d of ['2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19']) expect(i.days.map((x) => x.date), d).not.toContain(d)
    expect(i.days.map((x) => x.date)).toContain('2027-05-15') // Arafah
  })
  it('a day with no Fajr or no Maghrib is left out, and the list stays within its length', () => {
    const i = widgetIftar(days('2027-02-08', 5, ['2027-02-09/fajr', '2027-02-10/maghrib']), 0, OFF, 'ar', EID)
    expect(fasts(i)).toEqual(['2027-02-08', '2027-02-11', '2027-02-12'])
    expect(widgetIftar(days('2027-02-08', 60), 0, { on: true, monThu: true, white: true }, 'ar', EID).days.length).toBeLessThanOrEqual(IFTAR_DAYS)
  })
})

// The phone may stay closed for weeks: the days the moon decides are not said by calculation (Talal's coordinator, 24 Dec 2026).
describe('a day the moon decides waits for its announcement', () => {
  const at = (i: ReturnType<typeof widgetIftar>, date: string) => i.days.find((d) => d.date === date)
  it('the day after the 29th of Ramadan: neither the Eid nor the thirtieth until the calendar is read on that day', () => {
    // read on the evening itself is before the announcement as far as the app can tell
    for (const r of ['2027-02-08T06:00:00', '2027-03-08T18:30:00', '2027-03-08T23:59:00']) {
      const i = widgetIftar(days('2027-02-08', 45), 0, OFF, 'ar', read(r))
      expect(fasts(i), r).toHaveLength(29)
      expect(at(i, '2027-03-09'), r).toMatchObject({ fast: false, wait: true })
    }
    // the Eid announced: the day is not in the list, and the next fast is named
    const eid = widgetIftar(days('2027-03-09', 30), 0, OFF, 'ar', EID)
    expect(at(eid, '2027-03-09')).toBeUndefined()
    expect(waiting(eid)).toEqual([])
    expect(named(eid)[0]).toBe('2027-03-10')
    // the month completed: the thirtieth is counted, and the day after it is the Eid without asking
    const full = widgetIftar(days('2027-03-09', 30), -1, OFF, 'ar', thirty('2027-03-09T02:00:00', 1448, -1))
    expect(at(full, '2027-03-09')).toMatchObject({ fast: true, url: 'imuslim://today/ramadan' })
    expect(at(full, '2027-03-09')).not.toHaveProperty('wait')
  })
  it('a calendar month of thirty: its last day is counted only once the month is said to be thirty (Ramadan 1451, 5 January to 3 February 2030)', () => {
    const month = days('2030-01-05', 32)
    const last = '2030-02-03'
    expect(at(widgetIftar(month, 0, OFF, 'ar', read('2030-02-02T20:00:00')), last)).toMatchObject({ fast: false, wait: true })
    expect(at(widgetIftar(month, 0, OFF, 'ar', read('2030-02-03T04:30:00')), last)).toMatchObject({ fast: false, wait: true })
    expect(at(widgetIftar(month, 0, OFF, 'ar', thirty('2030-02-02T20:00:00', 1451)), last)).toMatchObject({ fast: true })
    // announced as 29: the Eid on it, and no count; the day after the thirtieth is the Eid without asking
    expect(at(widgetIftar(month, 1, OFF, 'ar', read('2030-02-03T04:30:00', undefined, { fitr: { y: 2030, m: 2, d: 3 }, kingdom: 1 })), last)).toBeUndefined()
    expect(at(widgetIftar(month, 0, OFF, 'ar', read('2030-02-02T20:00:00')), '2030-02-04')).toBeUndefined()
  })
  it('the last two days when the calendar was never read since the month began: it may have begun earlier', () => {
    for (const s of [{ at: null }, read('2027-02-07T12:00:00')]) {
      const i = widgetIftar(days('2027-02-01', 45), 0, OFF, 'ar', s)
      expect(fasts(i).at(-1)).toBe('2027-03-06')
      expect(waiting(i)).toEqual(['2027-03-07', '2027-03-08', '2027-03-09'])
    }
  })
  it('the days beside the Eid and Tashreeq of a month not yet read: counted for nobody, named to nobody', () => {
    // Dhul-Hijjah 1448 from 7 May 2027: Arafah on the 15th, the 14th of the month a Thursday (20 May)
    const all = { on: true, monThu: true, white: true }
    const before = read('2027-05-01T12:00:00')
    const since = read('2027-05-08T12:00:00')
    const mine = widgetIftar(days('2027-05-08', 20), 0, all, 'ar', before)
    expect(at(mine, '2027-05-20')).toMatchObject({ fast: false, wait: true })
    expect(at(widgetIftar(days('2027-05-08', 20), 0, all, 'ar', since), '2027-05-20')).toMatchObject({ fast: true })
    const seen = widgetIftar(days('2027-05-08', 20), 0, OFF, 'ar', before)
    expect(waiting(seen)).toEqual([])
    for (const d of ['2027-05-15', '2027-05-20']) expect(named(seen), d).not.toContain(d)
    expect(named(widgetIftar(days('2027-05-08', 20), 0, OFF, 'ar', since))).toContain('2027-05-15')
  })
  it('the home widget «أيام الصيام» (the same waits): the day is the calendar’s word alone, never «لا يُصام», and nothing after it', () => {
    const list = (first: string, n: number, offset: number, r: ReturnType<typeof read>) => fastingDays(days(first, n).map((d) => ({ date: d.date, start: 0 })), offset, 'ar', r.at, undefined, r.eids)
    const A = FAST.ar
    // read on 8 March after the sunset, seen on the 9th: it may be the thirtieth, and the 10th the Eid. The Eid is not named by
    // the calendar: the sighting is
    expect(list('2027-03-09', 30, 0, read('2027-03-08T19:00:00'))).toEqual([{ date: '2027-03-09', start: 0, kind: 'sighting', name: A.heads.sighting, status: A.sighting }])
    // the Eid announced: it is not fasted, and Shawwal's days follow
    const eid = list('2027-03-09', 30, 0, EID)
    expect(eid[0]).toMatchObject({ date: '2027-03-09', kind: 'not', status: A.status.not })
    expect(eid[1]).toMatchObject({ date: '2027-03-10', kind: 'recommended' })
    // the month completed: Ramadan's last day, then the Eid
    expect(list('2027-03-09', 30, -1, LATE).slice(0, 2).map((d) => [d.date, d.name])).toEqual([['2027-03-09', A.names.ramadanLast], ['2027-03-10', A.names.eid_fitr]])
    // in Ramadan the list ends at the Eid the calendar has, without saying it is not fasted
    const month = list('2027-02-08', 31, 0, read('2027-02-10T12:00:00'))
    expect(month.map((d) => d.date)).toEqual(['2027-02-08', '2027-03-08', '2027-03-09'])
    expect(month.every((d) => d.status === A.sighting)).toBe(true)
    // Dhul-Hijjah not read since it began: neither Arafah nor the Eid is said for sure
    const hajj = list('2027-05-08', 20, 0, read('2027-05-01T12:00:00'))
    expect(hajj.at(-1)).toMatchObject({ status: A.sighting })
    expect(hajj.some((d) => d.kind === 'not')).toBe(false)
    const adha = (said: Partial<Eids>) => list('2027-05-08', 20, 0, read('2027-05-08T12:00:00', undefined, said)).filter((d) => d.kind === 'not').map((d) => d.date)
    expect(adha({ adha: { y: 2027, m: 5, d: 16 } })).toEqual(['2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19'])
    // the month's word alone: Tashreeq is known, and the Adha is named by its own announcement
    expect(adha({})).toEqual(['2027-05-17', '2027-05-18', '2027-05-19'])
  })
  it('through ten years, however the months are announced: no Eid and no day of Tashreeq is counted or named before its own announcement is read', () => {
    const DAY = 24 * HOUR
    // the calendar's first days of the months, by their number and that of the one before
    const firsts: { month: number; t: number }[] = []
    for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2037, 0, 1); t += DAY) {
      const d = new Date(t)
      const h = hijriOfDay({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }, 0)!
      if (h.day === 1) firsts.push({ month: h.month, t })
    }
    const midnight = (t: number) => t - 3 * HOUR
    const OFFSETS = [-1, 0, 1]
    let seen = 0
    for (let k = 1; k < firsts.length; k++) {
      if (firsts[k].month !== 10 && firsts[k].month !== 12) continue
      for (const was of OFFSETS)
        for (const now of OFFSETS) {
          const [start, before] = [firsts[k].t - now * DAY, firsts[k - 1].t - was * DAY]
          if (![29, 30].includes((start - before) / DAY)) continue // no such month
          const reads = [
            // the server follows the evening of the 29th, the month ended or completed: the last moment before it is read,
            // the first after it, and the first midnight of the month
            { at: midnight(before + 29 * DAY) - 1, offset: was },
            { at: midnight(before + 29 * DAY), offset: now },
            { at: midnight(before), offset: was },
            // closed since the month before that one, whatever the server said then, or never read
            ...OFFSETS.map((offset) => ({ at: midnight(before) - 1, offset })),
            { at: null, offset: 0 },
          ]
          for (const n of firsts[k].month === 10 ? [0] : [9, 10, 11, 12]) {
            const date = new Date(start + n * DAY).toISOString().slice(0, 10)
            for (const r of reads) {
              const i = widgetIftar(days(date, 1), r.offset, { on: true, monThu: true, white: true }, 'ar', r)
              expect(i.days.filter((x) => !x.wait), `${date}: the month before at ${was}, this one at ${now}, read ${JSON.stringify(r)}`).toEqual([])
              seen++
            }
          }
        }
    }
    expect(seen).toBeGreaterThan(1700) // some 1,785 closed phones: none left out by a month that cannot be
  })
})

describe('what each day carries', () => {
  it('its Fajr, its Maghrib, the time in the app’s own text and the day’s name', () => {
    const [d] = widgetIftar(days('2027-02-08', 1), 0, OFF, 'ar', EID).days
    expect(d).toEqual({ date: '2027-02-08', from: Date.parse('2027-02-08T05:10:00+03:00'), to: Date.parse('2027-02-08T17:40:00+03:00'), at: 'الإفطار ٥:٤٠ م', day: 'يوم 2027-02-08', weekday: 'الاثنين', fast: true, url: 'imuslim://today/ramadan' })
  })
  it('the 32 languages: every word its own, the time’s place kept, no Latin letters inside an Arabic-script line', () => {
    const en = IFTAR_WIDGET.en
    for (const { code } of LANG_REGISTRY) {
      const w = IFTAR_WIDGET[code as 'ar']
      for (const k of ['name', 'desc', 'at', 'next'] as const) expect(w[k]?.trim(), `${code} ${k}`).toBeTruthy()
      expect(w.at.match(/\{time\}/g), code).toHaveLength(1)
      if (code !== 'en') for (const k of ['desc', 'next'] as const) expect(w[k], `${code} ${k}`).not.toBe(en[k])
      if (['ar', 'ur', 'fa', 'ps', 'ku'].includes(code)) expect(Object.values(w).join(' ').replace('{time}', ''), code).not.toMatch(/[A-Za-z]/)
      expect(Object.values(w).join(' '), code).not.toMatch(/[!！]/)
      expect(widgetIftar(days('2027-02-08', 1), 0, OFF, code as 'ar', EID).title.length, code).toBeGreaterThan(3)
    }
  })
})
