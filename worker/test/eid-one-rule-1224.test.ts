// One judge of «is this day an Eid or of Tashreeq, or may it be»: web/src/occasions/eid-rule.ts. Two were written on 24 December,
// one on each side: the rule of the announcement, and the calls that follow the moon with the app closed (native/fasting-moon.ts,
// native/widget-iftar.ts), which reckoned it for themselves by the server's number. Run side by side they differed on five things;
// each is held here on the day it was found on, by the planner the phone runs (notify.ts reschedule) and the widgets' own lists:
//   1. an Eid is a word of its own, not a number read after midnight;
//   2. a phone that has not read the file since the month began: the month may be two days from the calendar's;
//   3. one read settles Dhul-Hijjah: from its second day on;
//   4. the Kingdom's calendar stands beside the person's own «±», and its word is its own zones' alone;
//   5. the thirtieth of Ramadan: the suhoor rings, in doubt, and nothing names the Eid.
// Then: nothing else in the app reckons it.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Ymd } from '../../web/src/daily/prayer'
import { calendarOf, parseMonths, shiftsOf } from '../../shared/hijri-months'
import { setHijriCalendar, totalOffset } from '../../web/src/daily/hijri'
import type { MoonNative } from '../../web/src/native/fasting-moon'
import { reschedule } from '../../web/src/native/notify'
import { EXTRA_DEFAULTS } from '../../web/src/native/reminders'
import { suhoorReason } from '../../web/src/native/suhoor'
import { waits, widgetIftar } from '../../web/src/native/widget-iftar'
import { fastingDays } from '../../web/src/native/widget-more'
import { eidDays, parseOccasionConfig } from '../../web/src/occasions/engine'
import { eidsOf } from '../../web/src/occasions/eid-rule'
import { hijriFileAt } from '../src/hijri-file'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض' }
const KARACHI = { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', name: 'كراتشي' }
const EVERY = { ...EXTRA_DEFAULTS, fastBid: true, fastMonThu: true, fastArafah: true, fastShawwal: true, fastDhulHijjah: true }
const FILE = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8')) as { occasions: Record<string, object> }
type Typed = { fitr?: string; adha?: string; months?: Record<string, number> }
const file = (o: Typed) =>
  JSON.stringify({ ...FILE, months: o.months ?? {}, occasions: { ...FILE.occasions, ...(o.fitr ? { eidFitr: { on: true, date: o.fitr, zones: ['Asia/Riyadh'] } } : {}), ...(o.adha ? { eidAdha: { on: true, date: o.adha, zones: ['Asia/Riyadh'] } } : {}) } })
const riyadh = (t: string) => Date.parse(`${t}:00+03:00`)
const ymd = (s: string): Ymd => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })
const before = (s: string) => new Date(Date.parse(`${s}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)

beforeAll(() => void vi.stubEnv('VITE_POLISH_CALENDAR', 'on'))
afterAll(() => void vi.unstubAllEnvs())
afterEach(() => void setHijriCalendar(undefined))

/** What a phone knows that last read the file (as the server sends it, by its clock) at `read`. */
function phone(typed: Typed, read: string, o: { place?: typeof RIYADH; user?: number } = {}) {
  const [place, user, at] = [o.place ?? RIYADH, o.user ?? 0, riyadh(read)]
  const j = JSON.parse(hijriFileAt(file(typed), at)) as { offset: number; months?: unknown; occasions?: unknown }
  const server = { offset: j.offset, months: parseMonths(j.months), occasions: parseOccasionConfig(j.occasions), at, of: null }
  setHijriCalendar(calendarOf(shiftsOf(server.months), eidDays(server.occasions, [place.timeZone])))
  const [offset, eids] = [totalOffset(user, server.offset), eidsOf(server, [place.timeZone])]
  return {
    offset,
    eids,
    /** The calls to fast on a day, said on the evening before it, and what the native side keeps for them (planned that noon). */
    async called(day: string) {
      const eve = before(day)
      let got: { notifications: { title: string; body: string; extra: { at: number } }[]; moon?: MoonNative } = { notifications: [] }
      const api = { checkPermissions: async () => ({ display: 'granted' }), apply: async (x: typeof got) => void (got = x) }
      await reschedule(
        api as never,
        { bells: [], ward: false, extra: EVERY, occasions: { on: true, off: [] } } as never,
        { place, method: 'UmmAlQura', asr: 'standard', lang: 'ar', platform: 'ios', hijriOffset: offset, eids, moon: { user, global: server.offset, globalAt: at } } as never,
        new Date(riyadh(`${eve}T12:00`)),
      )
      const that = (t: number) => t > riyadh(`${eve}T12:00`) && t < riyadh(`${eve}T23:59`)
      const call = (s: string) => /يُستحب|يبدأ وقت صيام|يوم عرفة بحسب/.test(s)
      return {
        now: got.notifications.filter((n) => that(n.extra.at) && call(n.body.split('\n')[0])).map((n) => n.body.split('\n')[0]),
        kept: (got.moon?.items ?? []).filter((i) => that(i.at) && call(String(i.notification.body).split('\n')[0]) && i.globals.includes(server.offset) && i.needs !== undefined).map((i) => i.needs!),
      }
    },
    list: (from: string, n = 7) =>
      fastingDays(
        Array.from({ length: n }, (_, k) => ({ date: new Date(Date.parse(`${from}T00:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10), start: 0 })),
        offset,
        'ar',
        at,
        undefined,
        eids,
      ).map((x) => `${x.date.slice(5)} ${x.name}: ${x.status}`),
    waits: (day: string) => waits(ymd(day), offset, eids),
    suhoor: (day: string) => suhoorReason(ymd(day), offset, { on: true, monThu: false, white: false }, undefined, eids),
    iftar: (day: string) =>
      widgetIftar(
        [{ date: day, weekday: 'الثلاثاء', gregorianShort: day, times: [{ key: 'fajr', at: riyadh(`${day}T05:10`), text: '' }, { key: 'maghrib', at: riyadh(`${day}T18:10`), text: '' }] }],
        offset,
        { on: false, monThu: false, white: false },
        'ar',
        { occasions: server.occasions, at, eids },
      ).days.map((d) => (d.wait ? 'waits' : d.fast ? 'fast' : 'named'))[0] ?? null,
  }
}

describe('the five days the two logics differed on', () => {
  it('1. the Eid is the 10th of March 2027 and nobody has typed it: a read at two in the morning on the 9th announces nothing', async () => {
    const p = phone({}, '2027-03-09T02:00')
    // it was «غدًا من شوال: يُستحب صيام ستة أيام منه», on the eve of the Eid itself
    expect(await p.called('2027-03-10')).toEqual({ now: [], kept: [] })
    expect(p.list('2027-03-09')).toEqual(['03-09 رؤية الهلال: بحسب التقويم، والعبرة بإعلان الرؤية'])
    expect(['2027-03-09', '2027-03-10'].map(p.waits)).toEqual([true, true])
    // typed, it is a word: the day before the Eid is the thirtieth, the day after it is the six's first
    const said = phone({ fitr: '2027-03-10' }, '2027-03-09T20:00')
    expect([said.iftar('2027-03-09'), said.iftar('2027-03-10'), said.waits('2027-03-11')]).toEqual(['fast', null, false])
    expect((await said.called('2027-03-11')).now.length).toBeGreaterThan(0)
  })
  it('2. a phone not read since the month before: the third of Shawwal, the eighth, the fourteenth and the fifteenth of Dhul-Hijjah wait', async () => {
    const [march, may] = ['2027-02-01T12:00', '2027-05-01T12:00']
    // the 11th of March is the Eid if Ramadan began a day late and was completed; in Karachi, if the Kingdom completed it
    const x = await phone({}, march).called('2027-03-11')
    expect(x.now).toEqual([])
    expect(x.kept.length).toBeGreaterThan(0)
    expect((await phone({}, march, { place: KARACHI }).called('2027-03-11')).now).toEqual([])
    for (const day of ['2027-05-14', '2027-05-15', '2027-05-20', '2027-05-21']) expect([day, phone({}, may).waits(day), (await phone({}, may).called(day)).now]).toEqual([day, true, []])
    // the days that no month two days off makes an Eid's are called to as ever
    expect((await phone({}, march).called('2027-03-15')).now.length).toBeGreaterThan(0)
    expect((await phone({}, may).called('2027-05-13')).now.length).toBeGreaterThan(0)
    expect((await phone({}, may).called('2027-05-24')).now.length).toBeGreaterThan(0)
  })
  it('3. one read settles Dhul-Hijjah 1448 (from the 7th of May): from the 8th, three in the morning; a call held for it is kept with that moment', async () => {
    const limit = riyadh('2027-05-08T03:00')
    for (const read of ['2027-05-06T23:00', '2027-05-07T12:00', '2027-05-08T02:59']) {
      const a = await phone({}, read).called('2027-05-15')
      expect([read, a.now, a.kept.length > 0 && a.kept.every((t) => t === limit)]).toEqual([read, [], true])
      expect(phone({}, read).list('2027-05-15')).toEqual(['05-15 يوم عرفة: بحسب التقويم، والعبرة بإعلان الرؤية'])
    }
    expect((await phone({}, '2027-05-08T03:00').called('2027-05-15')).now.length).toBeGreaterThan(0)
    // or the Adha's day typed on the evening the month is announced: the month is named, and nothing waits
    expect((await phone({ adha: '2027-05-16' }, '2027-05-06T20:00').called('2027-05-15')).now.length).toBeGreaterThan(0)
  })
  it('4. in Riyadh the Kingdom’s calendar beside the person’s own «±»; in Karachi the Kingdom’s word is not theirs', async () => {
    const read = '2027-05-10T12:00'
    // −1: the calendar's own Arafah of theirs is the Adha; +1: their fourteenth is the third day of Tashreeq
    expect((await phone({}, read, { user: -1 }).called('2027-05-16')).now).toEqual([])
    expect((await phone({}, read, { user: 1 }).called('2027-05-19')).now).toEqual([])
    // the 20th of May is Karachi's thirteenth where its month began a day after the Kingdom's; in Riyadh it is the fourteenth
    expect((await phone({}, read, { place: KARACHI }).called('2027-05-20')).now).toEqual([])
    expect((await phone({}, read).called('2027-05-20')).now.length).toBeGreaterThan(0)
    // and the Eid announced for the Kingdom on the 9th of March is no word for Karachi's 10th
    const k = phone({ fitr: '2027-03-09' }, '2027-03-08T20:00', { place: KARACHI })
    expect([(await k.called('2027-03-10')).now, k.waits('2027-03-09'), k.waits('2027-03-10')]).toEqual([[], true, true])
  })
  it('5. the 9th of March with nothing announced: the suhoor rings, the count waits, and no Eid is named', () => {
    for (const read of ['2027-02-10T12:00', '2027-03-08T18:00', '2027-03-09T03:00']) {
      const p = phone({}, read)
      expect([read, p.suhoor('2027-03-09'), p.suhoor('2027-03-10'), p.iftar('2027-03-09'), p.list('2027-03-08', 4)]).toEqual([
        read,
        'ramadan',
        null,
        'waits',
        ['03-08 آخر رمضان: بحسب التقويم، والعبرة بإعلان الرؤية', '03-09 رؤية الهلال: بحسب التقويم، والعبرة بإعلان الرؤية'],
      ])
    }
    const eid = phone({ fitr: '2027-03-09' }, '2027-03-08T19:30')
    expect([eid.suhoor('2027-03-09'), eid.iftar('2027-03-09'), eid.list('2027-03-09', 1)]).toEqual([null, null, ['03-09 عيد الفطر: لا يُصام']])
  })
})

describe('nothing else reckons it', () => {
  const walk = (d: string): string[] => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${d}/${e.name}`] : []))
  const code = (f: string) =>
    fs
      .readFileSync(path.join(ROOT, f), 'utf8')
      .split('\n')
      .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
      .join('\n')
  it('the first of Shawwal and the days of Tashreeq are told from a Hijri date in the rule alone', () => {
    // engine.ts counts the days beside an Eid announced; fasting-model.ts takes a table's day in a test; suhoor.ts asks whether
    // Ramadan is over by the person's own «±»
    const known = ['web/src/native/suhoor.ts', 'web/src/occasions/eid-rule.ts', 'web/src/occasions/engine.ts', 'web/src/v2/daily/fasting-model.ts']
    expect(walk('web/src').filter((f) => /month [!=]== 1[02]\b/.test(code(f))).sort()).toEqual(known)
  })
  it('the count to iftar, «أيام الصيام», the suhoor and the moon’s list ask the rule', () => {
    expect(code('web/src/native/widget-iftar.ts')).toMatch(/export const waits = \(day: Ymd, offset: number, eids: Eids\): boolean => undecided\(day, offset, eids\)/)
    expect(code('web/src/native/widget-more.ts')).toContain('const waiting = undecided(day, offset, eids)')
    expect(code('web/src/native/fasting-moon.ts')).toMatch(/: settledBy\(day, off, known, eve\)/)
    expect(code('web/src/native/suhoor.ts')).toMatch(/import \{[^}]*ramadanDay[^}]*\} from '\.\.\/occasions\/eid-rule'/)
    for (const f of ['widget-iftar', 'widget-more', 'fasting-moon']) expect(code(`web/src/native/${f}.ts`), f).not.toMatch(/\bhijri(?:Of|OfDay|Parts)\(/)
  })
})
