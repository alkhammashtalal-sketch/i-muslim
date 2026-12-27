// Outside the Kingdom's zones, in a month the Kingdom began off Umm al-Qura (the review of 27 December, finding 1). Its word moves the
// calendar of every phone (v2/daily/store.ts applyCalendar), but a country may have kept to Umm al-Qura: Istanbul keeps the Adha of 1448
// on Sunday 16 May 2027, and were the court's month to begin a day later (the Adha typed 17 May), a phone there said on the evening
// before that Eid «غدًا يوم عرفة: يُستحب صيامه»; and were Ramadan to begin a day later, it left its owner asleep on the first of theirs.
// By the app's own planners and the server's own file, for the calendars a country may go by: the Kingdom's, the day after it, Umm al-Qura's.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Ymd } from '../../web/src/daily/prayer'
import { calendarOf, computedStart, monthKey, monthNumber, parseMonths, shiftsOf } from '../../shared/hijri-months'
import { setHijriCalendar, totalOffset } from '../../web/src/daily/hijri'
import type { MoonNative } from '../../web/src/native/fasting-moon'
import { reschedule } from '../../web/src/native/notify'
import { occasionOnEvening } from '../../web/src/native/occasions'
import { EXTRA_DEFAULTS, remindersOfDay } from '../../web/src/native/reminders'
import { SEASON_REMINDER_TEXT } from '../../web/src/native/season-reminder-strings'
import { SUHOOR_DEFAULTS, suhoorAlerts, suhoorReason, suhoorSlots, suhoorSlotsByGlobal } from '../../web/src/native/suhoor'
import { SUHOOR_TEXT } from '../../web/src/native/suhoor-strings'
import { widgetIftar } from '../../web/src/native/widget-iftar'
import { eidDays, parseOccasionConfig } from '../../web/src/occasions/engine'
import { eidsOf } from '../../web/src/occasions/eid-rule'
import { tomorrowLine } from '../../web/src/v2/daily/fasting-line'
import { fastDayYmd } from '../../web/src/v2/daily/fasting-model'
import { FAST } from '../../web/src/v2/daily/strings-fasting'
import { hijriFileAt } from '../src/hijri-file'

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض' }
const DOHA = { lat: 25.2854, lng: 51.531, timeZone: 'Asia/Qatar', name: 'الدوحة' }
const ISTANBUL = { lat: 41.0082, lng: 28.9784, timeZone: 'Europe/Istanbul', name: 'إسطنبول' }
const KARACHI = { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', name: 'كراتشي' }
const EVERY = { ...EXTRA_DEFAULTS, fastBid: true, fastMonThu: true, fastArafah: true, fastShawwal: true, fastDhulHijjah: true }
const DAY = 86_400_000
const riyadh = (t: string) => Date.parse(`${t}:00+03:00`)
const ymd = (s: string): Ymd => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })
const iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10)
const before = (s: string) => iso(Date.parse(`${s}T00:00:00Z`) / DAY - 1)
const DECIDES = `${FAST.ar.sighting}`

type Typed = { adha?: string; fitr?: string; zones?: string[]; months?: Record<string, number> }
const file = (o: Typed) => {
  const eid = (date?: string) => (date ? { on: true, date, zones: ['Asia/Riyadh', ...(o.zones ?? [])] } : { on: false })
  return JSON.stringify({ offset: 0, months: o.months ?? {}, occasions: { eidFitr: eid(o.fitr), eidAdha: eid(o.adha) } })
}
/** What a phone knows that read the server's file at `read` (ms), and what its calendar goes by. */
function known(text: string, read: number, zone: string, user = 0) {
  const j = JSON.parse(hijriFileAt(text, read)) as { offset: number; months?: unknown; occasions?: unknown }
  const server = { offset: j.offset, months: parseMonths(j.months), occasions: parseOccasionConfig(j.occasions), at: read, of: null }
  setHijriCalendar(calendarOf(shiftsOf(server.months), eidDays(server.occasions, [zone])))
  return { server, offset: totalOffset(user, server.offset), eids: eidsOf(server, [zone]) }
}

beforeAll(() => void vi.stubEnv('VITE_POLISH_CALENDAR', 'on'))
afterAll(() => void vi.unstubAllEnvs())
afterEach(() => void setHijriCalendar(undefined))

/** Every line the phone says of tomorrow on the evening of `eve`, planned at noon that day, and the calls it hands to the native side. */
async function evening(typed: Typed, eve: string, place: typeof RIYADH, user = 0) {
  const read = riyadh(`${eve}T11:00`)
  const { server, offset, eids } = known(file(typed), read, place.timeZone, user)
  let got: { notifications: { title: string; body: string; extra: { at: number } }[]; moon?: MoonNative } = { notifications: [] }
  const api = { checkPermissions: async () => ({ display: 'granted' }), apply: async (x: typeof got) => void (got = x) }
  await reschedule(
    api as never,
    { bells: [], ward: false, extra: EVERY, occasions: { on: true, off: [] } } as never,
    { place, method: 'UmmAlQura', asr: 'standard', lang: 'ar', platform: 'ios', hijriOffset: offset, eids, moon: { user, global: server.offset, globalAt: read } } as never,
    new Date(riyadh(`${eve}T12:00`)),
  )
  const that = (t: number) => t > riyadh(`${eve}T12:00`) && t < riyadh(`${eve}T12:00`) + DAY * 0.6
  const lines = (b: unknown) => String(b).split('\n').slice(0, 2).join(' | ')
  const day = iso(Date.parse(`${eve}T00:00:00Z`) / DAY + 1)
  return {
    said: got.notifications.filter((n) => that(n.extra.at)).map((n) => lines(n.body)),
    /** by the server's number in force, a call the native side sets itself */
    kept: (got.moon?.items ?? []).filter((i) => that(i.at) && i.globals.includes(server.offset)).map((i) => lines(i.notification.body)),
    line: tomorrowLine(fastDayYmd(ymd(day), offset, eids, ymd(eve)), new Date(`${day}T12:00Z`).getUTCDay(), 'ar'),
  }
}

describe('the Adha of 1448, typed for the Kingdom a day after Umm al-Qura: 17 May 2027', () => {
  const LATE = { adha: '2027-05-17' }
  it('Istanbul on the eve of its own Eid: nothing calls to a fast, and the calendar names Arafah with the line that the announcement decides', async () => {
    const x = await evening(LATE, '2027-05-15', ISTANBUL)
    expect(x.said).toEqual([])
    expect(x.kept).toEqual([])
    expect(x.line).toEqual({ text: `غدًا يوم عرفة: ${DECIDES}` })
  })
  it('the Kingdom, and a country the file names beside it: called to, as before', async () => {
    for (const [place, typed] of [[RIYADH, LATE], [DOHA, { ...LATE, zones: ['Asia/Qatar'] }]] as const) {
      const x = await evening(typed, '2027-05-15', place)
      expect([place.name, x.line]).toEqual([place.name, { text: 'غدًا يوم عرفة: يُستحب صيامه' }])
      expect(x.said.some((s) => s.startsWith('غدًا يوم عرفة: يُستحب صيامه | «')), x.said.join('\n')).toBe(true)
      expect(x.said).toContain('غدًا يوم عرفة بحسب التقويم')
    }
  })
  it('on Umm al-Qura’s own day: Istanbul is called to it as before', async () => {
    const x = await evening({ adha: '2027-05-16' }, '2027-05-14', ISTANBUL)
    expect(x.line).toEqual({ text: 'غدًا يوم عرفة: يُستحب صيامه' })
    expect(x.said).toContain('غدًا يوم عرفة بحسب التقويم')
  })
  it('two days before, the calendar has its Arafah as before', () => {
    const { offset, eids } = known(file(LATE), riyadh('2027-05-13T12:00'), ISTANBUL.timeZone)
    expect(fastDayYmd(ymd('2027-05-16'), offset, eids, ymd('2027-05-13'))).toMatchObject({ kind: 'recommended', sighting: false })
  })
})

describe('the person’s own «±» outside the Kingdom', () => {
  it('−1 (Karachi most years): Arafah is called to on their own day, with the line that the announcement decides under it', async () => {
    // Umm al-Qura and the Kingdom have the Adha on 16 May: it is Arafah where the month began a day later, and the Eid where it did not
    const x = await evening({ adha: '2027-05-16' }, '2027-05-15', KARACHI, -1)
    expect(x.line).toEqual({ text: 'غدًا يوم عرفة: يُستحب صيامه', sighting: DECIDES })
    expect([...x.said, ...x.kept]).toContain(`غدًا يوم عرفة: يُستحب صيامه | ${DECIDES}`)
    // without it, not a word is added
    expect((await evening({ adha: '2027-05-16' }, '2027-05-14', KARACHI)).line).toEqual({ text: 'غدًا يوم عرفة: يُستحب صيامه' })
  })
  it('−1 kept from another month, and the Kingdom’s month moved a day late as well: nobody is called to a fast on what Umm al-Qura has in Tashreeq', async () => {
    const x = await evening({ adha: '2027-05-17' }, '2027-05-16', KARACHI, -1)
    expect([x.said, x.kept]).toEqual([[], []])
    expect(x.line).toEqual({ text: `غدًا يوم عرفة: ${DECIDES}` })
  })
})

describe('«منبّه السحور» outside the Kingdom, Ramadan 1448 named a day after Umm al-Qura (9 February 2027)', () => {
  const LATE = { months: { '1448-09': -1 } }
  const prefs = { ...SUHOOR_DEFAULTS, on: true }
  const input = (place: typeof RIYADH, day: string, o: { user?: number; typed?: Typed; read?: string } = {}) => {
    const k = known(file(o.typed ?? LATE), riyadh(o.read ?? `${before(day)}T21:00`), place.timeZone, o.user)
    return { ...k, i: { place, method: 'UmmAlQura' as const, asr: 'standard' as const, prefs, now: new Date(riyadh(`${before(day)}T21:30`)), days: 3, offset: k.offset, occasions: k.server.occasions, eids: k.eids } }
  }
  const line = (place: typeof RIYADH, day: string, o?: Parameters<typeof input>[2]) => {
    const { i } = input(place, day, o)
    const s = suhoorSlots(i).filter((x) => x.day === day)
    return s.length ? suhoorAlerts(s, prefs, 'ar', place.timeZone, () => 1)[0].body.split('\n')[0].replace(/^أذان الفجر .+/, 'the Fajr') : null
  }
  it('Istanbul: it rings on the 8th, which is the first of Ramadan there, with what the day is either way', () => {
    expect(line(ISTANBUL, '2027-02-08')).toBe(SUHOOR_TEXT.ar.thirtieth)
    expect(line(ISTANBUL, '2027-02-09')).toBe('the Fajr')
    // as in every month the Kingdom does not move: no line but the Fajr's, and none on the day before
    expect(line(ISTANBUL, '2027-02-08', { typed: { months: { '1448-09': 0 } } })).toBe('the Fajr')
    expect(line(ISTANBUL, '2027-02-07')).toBe(null)
    // in the Kingdom the 8th is the thirtieth of Sha'ban, and nobody is woken for it
    expect(line(RIYADH, '2027-02-08')).toBe(null)
  })
  it('Karachi at −1, moved a second time by the Kingdom’s own day: not left asleep on the 9th', () => {
    expect(line(KARACHI, '2027-02-09', { user: -1 })).toBe(SUHOOR_TEXT.ar.thirtieth)
    expect(line(KARACHI, '2027-02-10', { user: -1 })).toBe('the Fajr')
  })
  it('the last days: from the thirtieth by either calendar the line is the Eid’s, and nobody rings past both', () => {
    expect(['2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11'].map((d) => line(ISTANBUL, d))).toEqual(['the Fajr', SUHOOR_TEXT.ar.doubt, SUHOOR_TEXT.ar.doubt, null])
    // begun a day before Umm al-Qura: a country that kept to it may complete its thirty on the 9th of March
    const early = { typed: { months: { '1448-09': 1 } } }
    expect(['2027-02-07', '2027-02-08', '2027-03-08', '2027-03-09', '2027-03-10'].map((d) => line(ISTANBUL, d, early))).toEqual([SUHOOR_TEXT.ar.thirtieth, 'the Fajr', SUHOOR_TEXT.ar.doubt, SUHOOR_TEXT.ar.doubt, null])
  })
  it('the native sides are given it for the number they may read that night with the app closed', () => {
    // planned at noon, nothing named yet; in the evening the number is −1
    const { i } = input(ISTANBUL, '2027-02-08', { typed: {}, read: '2027-02-07T12:00' })
    const under = (g: number) => suhoorSlotsByGlobal({ ...i, user: 0 }).find((s) => s.day === '2027-02-08' && s.globals.includes(g))
    expect([-1, 0].map((g) => under(g)?.eve ?? null)).toEqual(['thirtieth', null])
    expect(under(-1)?.reason).toBe('ramadan')
  })
  it('the widget: a day the two calendars do not both have in the month neither counts to iftar nor is passed over', () => {
    const of = (day: string) => {
      const { offset, eids, server } = input(ISTANBUL, day)
      const d = { date: day, weekday: 'الاثنين', gregorianShort: day, times: [{ key: 'fajr', at: riyadh(`${day}T06:00`), text: '' }, { key: 'maghrib', at: riyadh(`${day}T18:30`), text: '' }] }
      return widgetIftar([d], offset, { on: true, monThu: false, white: false }, 'ar', { occasions: server.occasions, at: server.at, eids }).days.map((x) => (x.wait ? 'waits' : x.fast ? 'fast' : 'named'))[0] ?? null
    }
    expect(['2027-02-08', '2027-02-09', '2027-03-08', '2027-03-09', '2027-03-10'].map(of)).toEqual(['waits', 'fast', 'fast', 'waits', 'waits'])
  })
})

describe('swept: every day about the Eids of 1448 and 1449, the Kingdom’s months a day early, on Umm al-Qura and a day late', () => {
  it('no call to a voluntary fast on an Eid or in Tashreeq of a country that goes by the Kingdom, by the day after it, or by Umm al-Qura', () => {
    const wrong: string[] = []
    let calls = 0
    for (const year of [1448, 1449])
      for (const [sR, sS, sH] of [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => [-1, 0, 1].map((c) => [a, b, c])))) {
        const C = (m: number) => computedStart(monthNumber(year, m))!
        const [ram, fitr, dh] = [C(9) - sR, C(10) - sS, C(12) - sH]
        if (fitr - ram !== 29 && fitr - ram !== 30) continue
        // the file as the operator has written it by an evening (Dhul-Hijjah named beside its Eid: once the Eid may be said, the server
        // leaves a month on Umm al-Qura's own day unnamed, worker/src/hijri-file.ts, and its place is then what the months before leave)
        const at = (t: number) => {
          const said = (n: number) => t >= (n - 1) * DAY + 16 * 3_600_000
          return file({ months: { ...(said(ram) ? { [monthKey(monthNumber(year, 9))]: sR } : {}), ...(said(dh) ? { [monthKey(monthNumber(year, 12))]: sH } : {}) }, ...(said(fitr) ? { fitr: iso(fitr) } : {}), ...(said(dh) ? { adha: iso(dh + 9) } : {}) })
        }
        const theirs = [[fitr, dh + 9], [fitr + 1, dh + 10], [C(10), C(12) + 9]]
        const forbidden = new Set(theirs.flatMap(([f, a]) => [f, a, a + 1, a + 2, a + 3]))
        for (const age of [0, 1, 3, 7])
          for (const [from, to] of [[Math.min(fitr, C(10)) - 3, fitr + 5], [Math.min(dh, C(12)), dh + 18]])
            for (let D = from; D <= to; D++) {
              const read = (D - age) * DAY + 17 * 3_600_000
              const { offset, eids, server } = known(at(read), read, ISTANBUL.timeZone)
              const [day, next] = [ymd(iso(D)), ymd(iso(D + 1))]
              const t = { sunrise: new Date(D * DAY + 4 * 3_600_000), maghrib: new Date(D * DAY + 15 * 3_600_000) }
              const got = remindersOfDay(day, t as never, EVERY, 'ar', offset, undefined, SEASON_REMINDER_TEXT, eids).filter((r) => r.title !== FAST.ar.noticeTitle).map((r) => r.body.split('\n')[0])
              const o = occasionOnEvening(day, offset, eids)
              if (o?.id === 'arafah' || o?.id === 'shawwal') got.push(o.id)
              const s = suhoorReason(next, offset, { on: true, monThu: true, white: true }, server.occasions, eids)
              if (s && s !== 'ramadan') got.push(`suhoor ${s}`)
              calls += got.length
              if (got.length && forbidden.has(D + 1)) wrong.push(`${iso(D + 1)} (${sR} ${sS} ${sH}, read ${age} days before): ${got.join(', ')}`)
            }
      }
    expect(wrong).toEqual([])
    expect(calls).toBeGreaterThan(1000)
  }, 120_000)
  it('and no day of any of their Ramadans, thirty days from its first, is without its suhoor', () => {
    const asleep: string[] = []
    for (const year of [1448, 1449])
      for (const s of [-1, 0, 1]) {
        const c = computedStart(monthNumber(year, 9))!
        const k = c - s
        for (let D = Math.min(c, k); D < Math.max(c, k) + 30; D++) {
          const { offset, eids, server } = known(file({ months: { [monthKey(monthNumber(year, 9))]: s } }), (D - 1) * DAY + 17 * 3_600_000, ISTANBUL.timeZone)
          if (suhoorReason(ymd(iso(D)), offset, { on: true, monThu: false, white: false }, server.occasions, eids) !== 'ramadan') asleep.push(`${iso(D)} at ${s}`)
        }
      }
    expect(asleep).toEqual([])
  })
})
