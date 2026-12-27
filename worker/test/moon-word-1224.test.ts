// The five notes of the Mac window's reviewer on the moon and the announcement (moon-word-1224.md, 24 December), each held on the
// code of the two sides made one:
//   1. an Eid announced with its day stands over the person's own «±» in the widgets;
//   2. the night of a thirtieth nobody has spoken of: the server's number stays the month's under way, and does not go back to 0;
//   3. whether an Eid is announced goes to the planner in its input, never from the storage: it runs under five numbers each time;
//   4. the thirtieth of Sha'ban, before Ramadan is announced: neither «لا يُصام» nor a call to its fast;
//   5. the ten places that name an Eid or end Ramadan ask occasions/eid-rule.ts.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ymd } from '../../web/src/daily/prayer'
import { hijriFileAt } from '../src/hijri-file'

vi.stubEnv('VITE_OCC_LANTERNS', 'on')
vi.stubEnv('VITE_POLISH_CALENDAR', 'on')
const ROOT = path.resolve(import.meta.dirname, '../..')
const ZONE = process.env.TZ
const LONG = 120_000
const PLACES = {
  riyadh: { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' },
  karachi: { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', name: 'كراتشي', source: 'city', country: 'PK' },
} as const
const FILE = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8')) as { occasions: Record<string, object> }
const file = (o: { months?: Record<string, number>; fitr?: string; adha?: string } = {}) =>
  JSON.stringify({ ...FILE, months: o.months ?? {}, occasions: { ...FILE.occasions, ...(o.fitr ? { eidFitr: { on: true, date: o.fitr, zones: ['Asia/Riyadh'] } } : {}), ...(o.adha ? { eidAdha: { on: true, date: o.adha, zones: ['Asia/Riyadh'] } } : {}) } })
const net = { up: true, file: file() }
const kept = new Map<string, string>()
const asked: string[] = []
beforeEach(() => {
  net.up = true
  net.file = file()
  kept.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => (asked.push(k), kept.get(k) ?? null), setItem: (k: string, v: string) => void kept.set(k, String(v)), removeItem: (k: string) => void kept.delete(k) })
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('fetch', async (u: unknown) => {
    if (!net.up || !String(u).includes('hijri')) throw new Error('offline')
    return new Response(hijriFileAt(net.file, Date.now()), { headers: { 'content-type': 'application/json' } })
  })
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  if (ZONE === undefined) delete process.env.TZ
  else process.env.TZ = ZONE
})
const at = (day: string, hour: string) => vi.setSystemTime(new Date(`${day}T${hour}:00+03:00`))
const ymd = (s: string): Ymd => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })
const noon = (s: string) => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)), 12)

async function phone(where: keyof typeof PLACES = 'riyadh', user = 0) {
  vi.resetModules()
  kept.clear()
  process.env.TZ = PLACES[where].timeZone
  kept.set('muslim.place.v1', JSON.stringify(PLACES[where]))
  if (user) kept.set('muslim.hijri.offset.v1', String(user))
  const [store, hijri, eids, rule, fast, line, widget, more, rem, notify, suhoor, ram, prayer, mine, occasions] = await Promise.all([
    import('../../web/src/v2/daily/store'),
    import('../../web/src/daily/hijri'),
    import('../../web/src/occasions/eid-store'),
    import('../../web/src/occasions/eid-rule'),
    import('../../web/src/v2/daily/fasting-model'),
    import('../../web/src/v2/daily/fasting-line'),
    import('../../web/src/native/widget-data'),
    import('../../web/src/native/widget-more'),
    import('../../web/src/native/reminders'),
    import('../../web/src/native/notify'),
    import('../../web/src/native/suhoor'),
    import('../../web/src/v2/daily/ramadan/ramadan-model'),
    import('../../web/src/daily/prayer'),
    import('../../web/src/v2/polish/calendar/MyCalendar'),
    import('../../web/src/occasions/occasion-store'),
  ])
  const place = PLACES[where]
  /** What every screen and planner takes now: the total offset, and what is known of the Eids. */
  const knows = () => {
    const server = store.lastServerHijri()
    return { server, offset: hijri.totalOffset(store.loadHijriOffset(), server.offset), eids: eids.knownEids(server) }
  }
  const open = async (day: string, hour: string) => {
    at(day, hour)
    store.forgetGlobalOffset()
    await store.loadServerHijri()
    return knows()
  }
  return { store, hijri, rule, fast, line, widget, more, rem, notify, suhoor, ram, prayer, mine, occasions, place, user, knows, open }
}
type Phone = Awaited<ReturnType<typeof phone>>

describe('1. an Eid announced with its day stands over the person’s own «±»', () => {
  it('the widgets say it on its day alone, from −2 to +2: the Fitr 1448, on time and completed, and the Adha', async () => {
    const said = (p: Phone, days: string[]) => {
      const { offset, eids } = p.knows()
      return days.map((d) => p.widget.occasionOf('ar', noon(d), offset, eids).occasion ?? null)
    }
    for (const user of [-2, -1, 0, 1, 2]) {
      const p = await phone('riyadh', user)
      net.file = file({ fitr: '2027-03-09' })
      await p.open('2027-03-08', '19:30')
      expect([user, said(p, ['2027-03-08', '2027-03-09'])]).toEqual([user, ['عيد الفطر · غدًا', 'عيد الفطر · اليوم']])
      expect([user, said(p, ['2027-03-10'])[0]]).not.toEqual([user, expect.stringContaining('عيد الفطر')])
      // and the date beside it is the first of Shawwal, not theirs
      expect([user, p.hijri.hijriText(noon('2027-03-09'), 'ar', p.knows().offset)]).toEqual([user, '١ شوال ١٤٤٨ هـ'])
      net.file = file({ fitr: '2027-03-10' })
      await p.open('2027-03-09', '19:30')
      expect([user, said(p, ['2027-03-09', '2027-03-10'])]).toEqual([user, ['عيد الفطر · غدًا', 'عيد الفطر · اليوم']])
      net.file = file({ adha: '2027-05-16' })
      await p.open('2027-05-15', '19:30')
      expect([user, said(p, ['2027-05-15', '2027-05-16'])]).toEqual([user, ['يوم عرفة · اليوم', 'عيد الأضحى · اليوم']])
    }
  }, LONG)
})

describe('2. the night of a thirtieth nobody has spoken of', () => {
  const sent = (o: Parameters<typeof file>[0], t: string) => (JSON.parse(hijriFileAt(file(o), Date.parse(`${t}:00+03:00`))) as { offset: number }).offset
  it('Ramadan 1451 begun a day late (−1; thirty by Umm al-Qura): the number stays −1 through its thirtieth, 4 February 2030, until the Eid is announced', () => {
    const late = { months: { '1451-09': -1 } }
    expect(['2030-02-03T18:59', '2030-02-03T19:00', '2030-02-04T00:05', '2030-02-04T12:00', '2030-02-04T18:59'].map((t) => sent(late, t))).toEqual([-1, -1, -1, -1, -1])
    // the Eid announced for the 4th, or for the 5th, is the word of the month to come
    expect(['2030-02-03T19:00', '2030-02-04T12:00'].map((t) => sent({ ...late, fitr: '2030-02-04' }, t))).toEqual([0, 0])
    expect(['2030-02-03T19:00', '2030-02-04T12:00', '2030-02-05T12:00'].map((t) => sent({ ...late, fitr: '2030-02-05' }, t))).toEqual([-1, -1, -1])
    // no month has a thirty-first
    expect(sent(late, '2030-02-05T12:00')).toBe(0)
  })
  it('a number is kept only where it keeps the day in Ramadan: 1448 begun a day early (+1; twenty-nine by Umm al-Qura) goes to 0, and its thirtieth, 8 March, is still fasted', async () => {
    const early = { months: { '1448-09': 1 } }
    expect(['2027-03-07T18:59', '2027-03-07T19:00', '2027-03-08T12:00'].map((t) => sent(early, t))).toEqual([1, 0, 0])
    const p = await phone()
    const by = (day: string, n: number) => p.hijri.byComputation(() => p.fast.fastDayYmd(ymd(day), n) && p.hijri.hijriParts(new Date(`${day}T12:00:00Z`), n, 'UTC'))
    // what a phone of 1.3.4, one number alone, makes of the two days
    expect([by('2027-03-08', 0), by('2030-02-04', -1)]).toEqual([expect.objectContaining({ day: 29, month: 9 }), expect.objectContaining({ day: 30, month: 9 })])
    expect([by('2027-03-08', 1), by('2030-02-04', 0)]).toEqual([expect.objectContaining({ day: 1, month: 10 }), expect.objectContaining({ day: 1, month: 10 })])
  })
  it('and the suhoor of that thirtieth is in the phone’s list under the number it reads at night', async () => {
    const p = await phone()
    net.file = file({ months: { '1451-09': -1 } })
    const { server, eids } = await p.open('2030-02-02', '12:00')
    const slots = p.suhoor.suhoorSlotsByGlobal({ place: p.place, method: 'UmmAlQura', asr: 'standard' as never, user: 0, prefs: { ...p.suhoor.SUHOOR_DEFAULTS, on: true, monThu: false, white: false }, now: new Date(), days: 4, occasions: server.occasions, eids })
    const night = sent({ months: { '1451-09': -1 } }, '2030-02-03T21:00')
    expect(slots.filter((s) => s.globals.includes(night)).map((s) => `${s.day.slice(5)}${s.doubt ? '?' : ''}`)).toEqual(['02-03', '02-04?'])
  }, LONG)
})

describe('3. what is known of the Eids goes to the planner in its input', () => {
  it('the five numbers: each by Umm al-Qura and itself alone, whatever months the page has; nothing read from the storage', async () => {
    const p = await phone()
    net.file = file({ months: { '1448-12': -1 }, adha: '2027-05-17' })
    const { server, offset, eids } = await p.open('2027-05-12', '12:00')
    const plan = async (global: number) => {
      let got: { notifications: unknown[]; moon?: import('../../web/src/native/fasting-moon').MoonNative } = { notifications: [] }
      const api = { checkPermissions: async () => ({ display: 'granted' }), apply: async (x: typeof got) => void (got = x) }
      const extra = { ...p.rem.EXTRA_DEFAULTS, fastBid: true, fastMonThu: true, fastArafah: true, fastDhulHijjah: true }
      asked.length = 0
      await p.notify.reschedule(api as never, { bells: [], ward: false, extra, occasions: { on: true, off: [] } } as never, { place: p.place, method: 'UmmAlQura', asr: 'standard', lang: 'ar', platform: 'ios', hijriOffset: offset, eids, moon: { user: 0, global, globalAt: server.at } } as never, new Date())
      expect(asked.filter((k) => /hijri|place|eid/.test(k))).toEqual([])
      return got.moon!.items.filter((i) => /عرفة/.test(String(i.notification.title)) && i.kind === 'fastSeason').map((i) => `${p.prayer.ymdIn(new Date(i.at), 'Asia/Riyadh').d} ${i.globals.join()}`)
    }
    expect(server.offset).toBe(-1)
    // Arafah's call under each number, on the evening before the day that number makes it (the 15th of May by Umm al-Qura)
    expect(await plan(server.offset)).toEqual(['12 2', '13 1', '14 0', '15 -1', '16 -2'])
  }, LONG)
  it('`eids` is a field of PlanInput, and no planner reads the storage for it', () => {
    const src = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
    expect(src('web/src/native/bells.ts')).toMatch(/export type PlanInput = \{[\s\S]*?\n {2}eids\?: Eids\n[\s\S]*?\n\}/)
    for (const f of ['bells', 'calendar-plan', 'reminders', 'occasions', 'fasting-moon', 'notify']) expect(src(`web/src/native/${f}.ts`), f).not.toMatch(/knownEids|useEids|lastServerHijri|eid-store/)
  })
})

describe('4. the thirtieth of Sha’ban, before Ramadan is announced', () => {
  // by Umm al-Qura Sha'ban 1448 is of thirty days, its last Sunday 7 February 2027; Ramadan is the 8th
  const SIGHTING = 'بحسب التقويم، والعبرة بإعلان الرؤية'
  const look = (p: Phone, day: string, read: string) => {
    const { offset, eids } = p.knows()
    const [d, e] = [ymd(day), ymd(read)]
    const all = { ...p.rem.EXTRA_DEFAULTS, fastBid: true, fastMonThu: true }
    return {
      tomorrow: p.line.tomorrowLine(p.fast.fastDayYmd(d, offset, eids, e), noon(day).getDay(), 'ar'),
      widget: p.more.fastingDays([{ date: day, start: 0 }], offset, 'ar', eids.at ?? null, undefined, eids).map((x) => `${x.name}: ${x.status}`),
      notice: p.rem.fastNotice(e, offset, all, 'ar', eids),
      call: p.rem.fastingFor(e, offset, all, eids),
      suhoor: p.suhoor.suhoorReason(d, offset, { on: true, monThu: true, white: true }, undefined, eids),
    }
  }
  it('neither «لا يُصام» nor a call: its name and the line that the announcement decides', async () => {
    const p = await phone()
    await p.open('2027-02-06', '15:00')
    expect(look(p, '2027-02-07', '2027-02-06')).toEqual({ tomorrow: { text: `غدًا الثلاثون من شعبان: ${SIGHTING}` }, widget: [`الثلاثون من شعبان: ${SIGHTING}`], notice: null, call: {}, suhoor: null })
    // whose own «±» is −1: the 8th, the first of Ramadan by the Kingdom's calendar, is the thirtieth of theirs, and a Monday
    const late = await phone('riyadh', -1)
    await late.open('2027-02-07', '15:00')
    // (its suhoor is Ramadan's: the alarm goes by the Kingdom's calendar at the month's beginning too, the coordinator, 25 December)
    expect(look(late, '2027-02-08', '2027-02-07')).toEqual({ tomorrow: { text: `غدًا الثلاثون من شعبان: ${SIGHTING}` }, widget: [`الثلاثون من شعبان: ${SIGHTING}`], notice: null, call: {}, suhoor: 'ramadan' })
  }, LONG)
  it('Ramadan named by the server as the 8th: the 7th is the thirtieth without a doubt, and what is fasted on it is said; the 29th always', async () => {
    const p = await phone()
    net.file = file({ months: { '1448-09': 0 } })
    await p.open('2027-02-06', '20:00')
    expect(look(p, '2027-02-07', '2027-02-06').widget).toEqual(['الثلاثون من شعبان: لا يُصام إلا لعادة أو قضاء أو نذر'])
    net.file = file()
    await p.open('2027-02-05', '15:00')
    expect(look(p, '2027-02-06', '2027-02-05').widget).toEqual(['قبل رمضان بيومين: لا يُصام إلا لعادة أو قضاء أو نذر'])
  }, LONG)
})

describe('5. the ten places that name an Eid or end Ramadan', () => {
  const src = (f: string) =>
    fs
      .readFileSync(path.join(ROOT, 'web/src', f), 'utf8')
      .split('\n')
      .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
      .join('\n')
  it('each hands what is known of the Eids to what it shows', () => {
    const asks: [string, RegExp][] = [
      ['v2/home/yourday/NewCards.tsx', /const eids = useEids\(\)[\s\S]*fastDayLocal\(tomorrow, offset, eids, now\)/],
      ['v2/home/DayCard.tsx', /const eids = useEids\(\)[\s\S]*cardHijri\(lang, now, offset, eids\)[\s\S]*unsaid \? null : next[\s\S]*fastDayLocal\(tomorrow, offset, eids, now\)/],
      ['v2/home/sky/full/SkyFull.tsx', /const eids = useEids\(\)[\s\S]*cardHijri\(lang, now, offset, eids\)[\s\S]*unsaid \? \(/],
      ['v2/home/mihrab/MihrabHome.tsx', /const eids = useEids\(\)[\s\S]*cardHijri\(lang, now, offset, eids\)[\s\S]*unsaid \? \(/],
      ['v2/home/builder/thumb-text.tsx', /const eids = useEids\(\)[\s\S]*cardHijri\(lang, now, offset, eids\)/],
      ['v2/polish/calendar/CalendarPremium.tsx', /fastDayLocal\(tomorrow, offset, eids, today\)[\s\S]*upcoming\(today, offset, eids, unsaid\)[\s\S]*word=\{dayWord\(civilOf\(sheetDay\.date\), offset, eids, civilOf\(today\)\)\}[\s\S]*inRamadan=\{ramadanOn\(sheetDay\.date, offset, eids\)\}/],
      ['v2/polish/calendar/MyCalendar.tsx', /!word\?\.noFast && !word\?\.unsure[\s\S]*canIntend\(date, today, fast, inRamadan, word\)/],
      ['native/widget-data.ts', /const eids = knownEids\(server, place\?\.timeZone\)[\s\S]*occasionOf\(lang, noon, hijriOffset, eids\)[\s\S]*cardHijri\(lang, noon, offset, eids\)/],
      ['v2/daily/ramadan/ramadan-model.ts', /ramadanMayGoOn\(d, offset, eids\)/],
      ['v2/daily/ramadan/RamadanCard.tsx', /const eids = useEids\(\)[\s\S]*switchHour\('ramadan'\), eids\)/],
    ]
    for (const [f, how] of asks) expect(src(f), f).toMatch(how)
    expect(src('v2/daily/ramadan/RamadanPage.tsx')).toMatch(/const eids = useEids\(\)[\s\S]*switchHour\('ramadan'\), eids\)/)
  })
  const page = (p: Phone) => {
    const { server, offset, eids } = p.knows()
    const opts = p.store.prayerOptions(p.store.loadPrayerPrefs(p.place as never))
    p.occasions.resetOccasions()
    const shown = p.occasions.shownRamadanDays()
    const s = p.ram.ramadanShownState(new Date(), p.place.timeZone, offset, shown, p.occasions.timesAt(p.place, opts), 'maghrib', eids)!
    const count = s.phase === 'ramadan' ? p.ram.countdownAt(p.place, new Date(), s.ramadan.days, opts) : null
    return [s.phase, s.ramadan.year, s.daysLeft ?? null, p.ram.cardShown(s), count?.kind ?? null]
  }
  it('Ramadan’s page and its card: from the Maghrib of the 29th, 8 March 2027, the last iftar is not said to be the last by a calculation', async () => {
    const p = await phone()
    await p.open('2027-03-08', '17:00')
    expect(page(p)).toEqual(['ramadan', 1448, null, true, 'iftar'])
    for (const [day, hour] of [['2027-03-08', '18:45'], ['2027-03-09', '04:00'], ['2027-03-09', '15:00']] as const) {
      await p.open(day, hour)
      // it counted the days left to the next one
      expect([day, hour, ...page(p)]).toEqual([day, hour, 'off', 1448, null, false, null])
    }
    // announced: the month is over, and the next is counted to; completed: its thirtieth is a day like the others
    net.file = file({ fitr: '2027-03-09' })
    await p.open('2027-03-08', '19:30')
    expect(page(p).slice(0, 2)).toEqual(['before', 1449])
    net.file = file({ fitr: '2027-03-10' })
    await p.open('2027-03-08', '19:30')
    expect(page(p)).toEqual(['ramadan', 1448, null, true, 'suhoor'])
    await p.open('2027-03-09', '15:00')
    expect(page(p)).toEqual(['ramadan', 1448, null, true, 'iftar'])
    // in Karachi, where the Kingdom's word is not theirs, the calendar's first of Shawwal is as quiet
    const k = await phone('karachi')
    net.file = file({ fitr: '2027-03-09' })
    await k.open('2027-03-09', '12:00')
    expect(page(k).slice(0, 2)).toEqual(['off', 1448])
    await k.open('2027-03-10', '12:00')
    expect(page(k).slice(0, 2)).toEqual(['before', 1449])
  }, LONG)
  /** Whether the calendar's sheet offers «نويتُ صيامه» on a day, read on `today` (CalendarPremium.tsx DayExtras). */
  const offered = (p: Phone, day: string, today: string) => {
    const { offset, eids } = p.knows()
    const [d, t] = [noon(day), noon(today)]
    return p.mine.canIntend(d, t, p.fast.fastDayLocal(d, offset, eids, t), p.mine.ramadanOn(d, offset, eids), p.rule.dayWord(ymd(day), offset, eids, ymd(today)))
  }
  it('«نويتُ صيامه» is not offered on a day that may be an Eid: the 9th and the 10th of March unannounced', async () => {
    const p = await phone()
    await p.open('2027-03-08', '12:00')
    expect(['2027-03-09', '2027-03-10', '2027-03-15'].map((d) => offered(p, d, '2027-03-08'))).toEqual([false, false, true])
    net.file = file({ fitr: '2027-03-09' })
    await p.open('2027-03-08', '19:30')
    expect(['2027-03-09', '2027-03-10'].map((d) => offered(p, d, '2027-03-08'))).toEqual([false, true])
  }, LONG)
  it('«نويتُ صيامه» at the end of Sha’ban, for a habit, a fast made up or a vow (HadeethEnc 4508): before Ramadan’s word and after it, never on a day of Ramadan; and what is offered rings', async () => {
    const seen = async (p: Phone, day: string, hour: string, days: string[]) => {
      await p.open(day, hour)
      const { offset, eids, server } = p.knows()
      return days.map((d) => {
        const on = offered(p, d, day)
        // the alarm of a day intended, its own switch off (native/suhoor.ts)
        if (on) expect([d, p.suhoor.suhoorReason(ymd(d), offset, { on: false, monThu: false, white: false, days: [d] }, server.occasions, eids)]).toEqual([d, 'intended'])
        return on
      })
    }
    const END = ['2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09'] // the 29th and the 30th of Sha'ban 1448, the 1st and the 2nd of Ramadan
    const p = await phone()
    expect(await seen(p, '2027-02-01', '12:00', END)).toEqual([true, true, false, false])
    // on the eve, nobody having spoken; completed to thirty; and begun a day early, so the 7th is of Ramadan
    expect(await seen(p, '2027-02-06', '12:00', END.slice(1))).toEqual([true, false, false])
    net.file = file({ months: { '1448-09': 0 } })
    expect(await seen(p, '2027-02-06', '20:00', END.slice(1))).toEqual([true, false, false])
    net.file = file({ months: { '1448-09': 1 } })
    expect(await seen(p, '2027-02-06', '20:00', END.slice(1))).toEqual([false, false, false])
    // a Sha'ban of twenty-nine, then the court completes it: its thirtieth
    net.file = file()
    const LATE = ['2030-01-03', '2030-01-04', '2030-01-05', '2030-01-06']
    const q = await phone()
    expect(await seen(q, '2030-01-01', '12:00', LATE)).toEqual([true, true, false, false])
    net.file = file({ months: { '1451-09': -1 } })
    expect(await seen(q, '2030-01-04', '20:00', LATE.slice(2))).toEqual([true, false])
    // their own «−1»: the 8th is a thirtieth of Sha'ban on their calendar. In the Kingdom it is Ramadan's first; elsewhere it is theirs
    net.file = file()
    const r = await phone('riyadh', -1)
    expect(await seen(r, '2027-02-01', '12:00', END)).toEqual([true, true, false, false])
    net.file = file({ months: { '1448-09': 0 } })
    expect((await seen(r, '2027-02-07', '20:00', END.slice(2)))).toEqual([false, false])
    net.file = file()
    const k = await phone('karachi', -1)
    expect(await seen(k, '2027-02-01', '12:00', END)).toEqual([true, true, true, false])
  }, LONG)
})
