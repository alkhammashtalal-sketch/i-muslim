// The Hijri months as they were announced (the council's decisions 3 to 5, 24 December 2026; shared/hijri-months.ts,
// web/src/daily/hijri.ts, worker/src/hijri-file.ts): a shift for each month; an Eid announced names its month by itself; nothing of
// Ramadan's shift is left in Shawwal; the home never writes «١ شوال» over «عيد الفطر غدًا»; an unannounced first of Shawwal has
// the line that the announcement decides; outside the Kingdom that line is of the reader's own country.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calendarOf, computedStart, dateIn, dayNumber, monthNumber, parseMonths, shiftOf } from '../../shared/hijri-months'
import { hijriFileAt } from '../src/hijri-file'

const ROOT = path.resolve(import.meta.dirname, '../..')
const at = (s: string) => dayNumber({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8)) })
const day = (s: string) => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8)) })
const iso = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10)
const said = (c: ReturnType<typeof calendarOf>, s: string) => {
  const h = dateIn(c, at(s))!
  return `${h.month}/${h.day}`
}
const RAMADAN = monthNumber(1448, 9)

describe('the calendar: Umm al-Qura, moved month by month', () => {
  it('nothing announced: the calendar as computed (Ramadan 1448 from 8 February 2027, 29 days)', () => {
    expect(calendarOf(new Map())).toBeNull()
    expect([iso(computedStart(RAMADAN)!), iso(computedStart(RAMADAN + 1)!)]).toEqual(['2027-02-08', '2027-03-09'])
  })
  it('the Fitr announced a day later: the day before it is the 30th of Ramadan; Shawwal is counted from it', () => {
    const c = calendarOf(new Map(), { fitr: day('2027-03-10') })
    expect(['2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-04-07', '2027-04-08'].map((d) => said(c, d))).toEqual(['9/29', '9/30', '10/1', '10/2', '10/29', '11/1'])
  })
  it('a day earlier: Ramadan keeps its 29 days, so it began a day earlier too', () => {
    const c = calendarOf(new Map(), { fitr: day('2027-03-08') })
    expect(['2027-02-07', '2027-03-07', '2027-03-08', '2027-03-09'].map((d) => said(c, d))).toEqual(['9/1', '9/29', '10/1', '10/2'])
  })
  it('the Adha names Dhul-Hijjah: Arafah is the day before it, the days after it its own', () => {
    for (const [d, first] of [['2027-05-15', '2027-05-06'], ['2027-05-16', '2027-05-07'], ['2027-05-17', '2027-05-08']] as const) {
      const c = calendarOf(new Map(), { adha: day(d) })
      expect([said(c, first), said(c, iso(at(d) - 1)), said(c, d), said(c, iso(at(d) + 3))], d).toEqual(['12/1', '12/9', '12/10', '12/13'])
    }
  })
  it('a month announced later leaves nothing in the next once that one has its own word', () => {
    const c = calendarOf(new Map([[RAMADAN, -1]]), { fitr: day('2027-03-10') })
    expect(['2027-02-08', '2027-02-09', '2027-03-09', '2027-03-10'].map((d) => said(c, d))).toEqual(['8/30', '9/1', '9/29', '10/1'])
    expect(shiftOf(c, monthNumber(1448, 11))).toBe(0)
  })
  it('every month of 1447 to 1453 is 29 or 30 days long, whatever is announced', () => {
    for (let y = 1447; y <= 1452; y++)
      for (const m of [9, 10, 12])
        for (const s of [-1, 1]) {
          const c = calendarOf(new Map([[monthNumber(y, m), s]]))!
          for (let i = 1; i < c.starts.length; i++) expect([29, 30], `${y}-${m} ${s}`).toContain(c.starts[i] - c.starts[i - 1])
          expect(shiftOf(c, monthNumber(y, m))).toBe(s)
          expect(c.starts.at(-1)).toBe(computedStart(c.first + c.starts.length - 1))
        }
  })
  it('a date typed for another month moves nothing; what is not well formed is dropped', () => {
    expect(calendarOf(new Map(), { fitr: day('2027-06-10') })).toBeNull()
    expect(parseMonths({ '1448-09': -1, '1448-13': 1, '2027-03': 1, '1448-10': 1.5, '1448-11': 3, x: 1 })).toEqual({ '1448-09': -1 })
    expect([parseMonths(undefined), parseMonths([]), parseMonths('x')]).toEqual([null, null, null])
  })
})

describe('the server: `offset`, the one number older versions and the native alarms read, is the shift of the month under way', () => {
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8')) as Record<string, unknown>
  const file = (months: Record<string, number>, eids: object = {}) => JSON.stringify({ ...base, months, occasions: { ...(base.occasions as object), ...eids } })
  const sent = (text: string, when: string) => JSON.parse(hijriFileAt(text, Date.parse(when))).offset
  it('Ramadan a day later: from 19:00 of the 29th of Sha’ban to its own end, and none of it in Shawwal', () => {
    const f = file({ '1448-09': -1 })
    // the 29th of Sha'ban is 6 February by the calendar; with a Ramadan a day later Sha'ban began a day later too
    expect(sent(f, '2027-02-07T18:59:00+03:00')).toBe(sent(f, '2027-01-20T12:00:00+03:00'))
    for (const t of ['2027-02-07T19:00:00+03:00', '2027-02-09T04:00:00+03:00', '2027-02-25T12:00:00+03:00', '2027-03-08T12:00:00+03:00']) expect(sent(f, t), t).toBe(-1)
    // the Fitr then announced on the calendar's own Shawwal: its shift goes with the evening it is said on
    const g = file({ '1448-09': 0 }, { eidFitr: { on: true, date: '2027-03-09' } })
    expect([sent(g, '2027-03-08T19:00:00+03:00'), sent(g, '2027-03-15T12:00:00+03:00')]).toEqual([0, 0])
    const h = file({}, { eidFitr: { on: true, date: '2027-03-10' } })
    // completed to thirty: from 19:00 of the evening it is said on, a day before the Eid itself may be (eid-doubt-1224.test.ts),
    // so the native alarm's suhoor of the thirtieth is the day under −1 that very night
    expect(['2027-03-08T18:59', '2027-03-08T19:00', '2027-03-09T03:00', '2027-03-09T19:00', '2027-03-20T12:00', '2027-04-20T12:00'].map((t) => sent(h, `${t}:00+03:00`))).toEqual([0, -1, -1, -1, -1, 0])
  })
  it('the deployed file is sent as it is; a file with no `months` keeps the number typed', () => {
    const raw = fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8')
    expect(hijriFileAt(raw, Date.parse('2027-02-20T12:00:00+03:00'))).toBe(raw)
    const { months: _, ...old } = base
    expect(sent(JSON.stringify({ ...old, offset: 1 }), '2027-02-20T12:00:00+03:00')).toBe(1)
  })
})

describe('the app: every date read and written by it', () => {
  const store = new Map<string, string>()
  const get = (json: object) => vi.stubGlobal('fetch', async () => new Response(JSON.stringify(json)))
  const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
  beforeEach(() => {
    vi.resetModules()
    store.clear()
    store.set('muslim.place.v1', JSON.stringify(RIYADH))
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) })
    vi.useFakeTimers({ toFake: ['Date'] })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const app = async () => ({
    ...(await import('../../web/src/v2/daily/store')),
    ...(await import('../../web/src/daily/hijri')),
    ...(await import('../../web/src/v2/daily/format')),
    ...(await import('../../web/src/v2/home/occasions')),
    ...(await import('../../web/src/occasions/eid-rule')),
    ...(await import('../../web/src/v2/home/hijri-disc')),
    ...(await import('../../web/src/v2/daily/court-line')),
  })
  const noon = (s: string) => new Date(`${s}T09:00:00Z`)

  it('the Fitr announced for the 10th: on the 9th «٣٠ رمضان» with its own weekday, and never «١ شوال» over «غدًا»', async () => {
    vi.setSystemTime(new Date('2027-03-09T19:30:00+03:00'))
    // the person's own «±» says otherwise, and rests
    store.set('muslim.hijri.offset.v1', '1')
    get({ offset: 0, months: {}, occasions: { eidFitr: { on: true, date: '2027-03-10', zones: ['Asia/Riyadh', 'UTC', Intl.DateTimeFormat().resolvedOptions().timeZone] } } })
    const m = await app()
    const s = await m.loadServerHijri()
    const total = m.totalOffset(m.loadHijriOffset(), s.offset)
    expect(total).toBe(0)
    const eids = m.eidsOf(s, ['Asia/Riyadh'])
    const c = m.cardHijri('ar', noon('2027-03-09'), total, eids)
    expect([c.disc!.day, c.disc!.month, c.occasion!.occasion.key, c.occasion!.days, c.unsaid]).toEqual(['٣٠', 'رمضان', 'eid_fitr', 1, false])
    expect(m.hijriWritten(noon('2027-03-09'), 'ar', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, 'UTC')).toMatch(/^الثلاثاء، ٣٠ رمضان ١٤٤٨/)
    expect(m.hijriText(noon('2027-03-10'), 'en', 0, 'UTC')).toMatch(/^Shawwal 1, 1448/)
    // a language with digits of its own writes its thirtieth in them
    expect(m.hijriWritten(noon('2027-03-09'), 'bn', { day: 'numeric', month: 'long' }, 'UTC')).toContain('৩০')
    expect(m.hijriParts(noon('2027-03-09'), 0, 'UTC')).toEqual({ day: 30, month: 9, year: 1448 })
  })
  it('kept on the phone: the same after the app is opened again with no connection', async () => {
    vi.setSystemTime(new Date('2027-02-10T10:00:00+03:00'))
    get({ offset: -1, months: { '1448-09': -1 }, occasions: {} })
    const a = await app()
    await a.loadServerHijri()
    vi.resetModules()
    vi.stubGlobal('fetch', async () => Promise.reject(new Error('offline')))
    const m = await app()
    expect(m.hijriParts(noon('2027-02-10'), m.totalOffset(0, m.lastGlobalOffset()), 'UTC')).toEqual({ day: 2, month: 9, year: 1448 })
    expect(m.totalOffset(0, m.lastGlobalOffset())).toBe(0)
  })
  it('a file with no `months`: its one number is for its month alone, so Shawwal is the calendar’s again', async () => {
    vi.setSystemTime(new Date('2027-02-07T20:00:00+03:00'))
    get({ offset: 1, occasions: {} })
    const m = await app()
    await m.loadServerHijri()
    // first seen on the 30th of Sha'ban: it is about Ramadan, which began that day
    expect(m.hijriParts(noon('2027-02-07'), 0, 'UTC')).toEqual({ day: 1, month: 9, year: 1448 })
    expect(m.hijriParts(noon('2027-04-20'), 0, 'UTC')).toEqual({ day: 13, month: 11, year: 1448 })
    // the same number still in the file in Shawwal is not Shawwal's
    vi.setSystemTime(new Date('2027-03-20T12:00:00+03:00'))
    m.forgetGlobalOffset()
    await m.loadServerHijri()
    expect(m.lastServerHijri().of).toBe(RAMADAN)
  })
  it('the first of Shawwal by the calendar, nobody having announced it: the date stands, and in the line’s place the announcement', async () => {
    const m = await app()
    const c = m.cardHijri('ar', new Date(2027, 2, 9, 10), 0)
    expect([c.disc!.day, c.disc!.month, c.unsaid]).toEqual(['١', 'شوال', true])
    expect(m.cardHijri('ar', new Date(2027, 2, 10, 10), 0).unsaid).toBe(false)
    expect(m.cardHijri('ar', new Date(2027, 2, 9, 10), 0, m.eidsOf({ offset: 0, occasions: { eidFitr: { on: true, date: '2027-03-09' } } }, ['Asia/Riyadh'])).unsaid).toBe(false)
    for (const f of ['v2/home/mihrab/MihrabHome.tsx', 'v2/home/sky/full/SkyFull.tsx', 'v2/home/DayCard.tsx']) expect(fs.readFileSync(path.join(ROOT, 'web/src', f), 'utf8'), f).toMatch(/unsaid \? \(|\(unsaid \|\|/)
  })
  it('whose announcement: the Supreme Court’s in the Kingdom, the reader’s own country’s elsewhere, in the 32 languages', async () => {
    const m = await app()
    expect(m.courtLine('ar', 'Asia/Riyadh')).toBe('وفق تقويم أم القرى، والعبرة في رمضان والعيدين بإعلان المحكمة العليا.')
    for (const z of ['Europe/London', 'Asia/Kuwait', null]) expect(m.courtLine('ar', z)).toBe('وفق تقويم أم القرى، والعبرة في رمضان والعيدين بإعلان بلدك.')
    const packs = fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json'))
    expect(packs).toHaveLength(22)
    for (const f of packs) {
      const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/i18n/packs', f), 'utf8'))['web/src/v2/daily/strings-today.ts#TODAY'] as Record<string, string>
      expect(t.countryLine && t.countryLine !== t.courtLine, f).toBeTruthy()
    }
    // every place that writes it asks where the reader is
    const src = (await import('node:child_process')).execFileSync('git', ['grep', '-lE', '\\.courtLine([^A-Za-z]|$)', '--', 'web/src'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').sort()
    expect(src).toEqual(['web/src/v2/daily/court-line.ts'])
  })
  it('the home says it too: under the line the day before Ramadan or Arafah by the calendar and on the day itself; never under an Eid’s, which is announced', () => {
    const home = fs.readFileSync(path.join(ROOT, 'web/src/v2/home/mihrab/MihrabHome.tsx'), 'utf8')
    expect(home).toMatch(/\{occ\.days <= 1 && SIGHTED\.has\(occ\.occasion\.key\) && !occ\.occasion\.key\.startsWith\('eid_'\) && \(\s*<p className="mh-occ-note" data-testid="mihrab-sighting">\s*\{courtLine\(lang\)\}/)
  })
  it('the fast by its own day: from Maghrib to midnight tomorrow’s, after midnight and by day the day’s (item 13)', async () => {
    const { fastName } = await import('../../web/src/v2/daily/ramadan/RamadanPage')
    const R = { fastToday: 'today', fastTomorrow: 'tomorrow' } as never
    const suhoor = { kind: 'suhoor', at: new Date('2027-02-16T05:08:00+03:00') } as never
    expect(fastName(R, suhoor, new Date('2027-02-15T21:01:00+03:00'), 'Asia/Riyadh')).toBe('tomorrow')
    expect(fastName(R, suhoor, new Date('2027-02-16T03:00:00+03:00'), 'Asia/Riyadh')).toBe('today')
    expect(fastName(R, { kind: 'iftar', at: new Date('2027-02-15T17:47:00+03:00') } as never, new Date('2027-02-15T10:00:00+03:00'), 'Asia/Riyadh')).toBe('today')
  })
})
