// The days that may be an Eid (the recheck of 24 December and the coordinator's eight items on it), by the app's own functions
// on a fake clock, the server's answer always through the server's own gate (worker/src/hijri-file.ts) by the server's clock:
//   1. Ramadan completed to thirty: from 19:00 of that evening every phone knows the thirtieth, the published versions among
//      them (one number, read at any hour of the night, and never again), and nobody hears of the Eid before its hour;
//   2. «منبّه السحور» on the thirtieth: it rings while no Eid is announced for it, its line saying what to do either way, on the
//      page and by the phones' own rules (Android's by javac, the iPhone's where there is a Swift compiler); never on a
//      thirty-first; gone once the Eid is announced. 2b: on the first of Ramadan by the Kingdom's calendar for whoever its
//      announcements are, whatever their own «±». 2c: on the thirtieth of Sha'ban for who fasts it by habit or intended it, and
//      for nobody else (HadeethEnc 4508);
//   3. outside the Kingdom's zones no fast is called to on the calendar's fourteenth of Dhul-Hijjah;
//   4. an Arafah nobody has vouched for is named, and not called to;
//   5. «غدًا عيد الفطر» is never said on the Eid itself.
// The number in each title is the item's in relay's EID-FIXES (24 December).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ymd } from '../../web/src/daily/prayer'
import { hijriFileAt } from '../src/hijri-file'

vi.stubEnv('VITE_OCC_LANTERNS', 'on')
vi.stubEnv('VITE_POLISH_CALENDAR', 'on')
const ROOT = path.resolve(import.meta.dirname, '../..')
const ZONE = process.env.TZ
const LONG = 120_000

const PLACES = {
  riyadh: { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' },
  jakarta: { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta', name: 'جاكرتا', source: 'city', country: 'ID' },
  karachi: { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', name: 'كراتشي', source: 'city', country: 'PK' },
  london: { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London', name: 'لندن', source: 'city', country: 'GB' },
  newyork: { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York', name: 'نيويورك', source: 'city', country: 'US' },
  istanbul: { lat: 41.0082, lng: 28.9784, timeZone: 'Europe/Istanbul', name: 'إسطنبول', source: 'city', country: 'TR' },
} as const
type Place = keyof typeof PLACES

// ———————————————————————————————————————— the server and the phone
const FILE = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8')) as { occasions: Record<string, object> }
const file = (o: { months?: Record<string, number>; fitr?: string; adha?: string } = {}) =>
  JSON.stringify({ ...FILE, months: o.months ?? {}, occasions: { ...FILE.occasions, ...(o.fitr ? { eidFitr: { on: true, date: o.fitr, zones: ['Asia/Riyadh'] } } : {}), ...(o.adha ? { eidAdha: { on: true, date: o.adha, zones: ['Asia/Riyadh'] } } : {}) } })
const net = { up: true, file: file() }
const kept = new Map<string, string>()
beforeEach(() => {
  net.up = true
  net.file = file()
  kept.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, String(v)), removeItem: (k: string) => void kept.delete(k) })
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
/** Riyadh's clock. */
const at = (day: string, hour: string) => vi.setSystemTime(new Date(`${day}T${hour}:00+03:00`))

/** A phone in a place, the app opened on it for the first time. */
async function phone(where: Place = 'riyadh', user = 0) {
  vi.resetModules()
  kept.clear()
  process.env.TZ = PLACES[where].timeZone
  kept.set('muslim.place.v1', JSON.stringify(PLACES[where]))
  if (user) kept.set('muslim.hijri.offset.v1', String(user))
  const [store, hijri, eidStore, rule, home, fast, line, occ, ram, bells, plan, suhoor, state, widget, more, rem, late, prayer] = await Promise.all([
    import('../../web/src/v2/daily/store'),
    import('../../web/src/daily/hijri'),
    import('../../web/src/occasions/eid-store'),
    import('../../web/src/occasions/eid-rule'),
    import('../../web/src/v2/home/occasions'),
    import('../../web/src/v2/daily/fasting-model'),
    import('../../web/src/v2/daily/fasting-line'),
    import('../../web/src/occasions/occasion-store'),
    import('../../web/src/v2/daily/ramadan/ramadan-model'),
    import('../../web/src/native/bells'),
    import('../../web/src/native/calendar-plan'),
    import('../../web/src/native/suhoor'),
    import('../../web/src/native/suhoor-state'),
    import('../../web/src/native/widget-data'),
    import('../../web/src/native/widget-more'),
    import('../../web/src/native/reminders'),
    import('../../web/src/native/eid-late'),
    import('../../web/src/daily/prayer'),
  ])
  const place = PLACES[where]
  const M = { place, store, hijri, eidStore, rule, home, fast, line, occ, ram, bells, plan, suhoor, state, widget, more, rem, late, prayer }
  /** The app opened now: the server's file read again if there is a connection. */
  const open = async () => {
    store.forgetGlobalOffset()
    await store.loadServerHijri()
  }
  return { ...M, open, says: (prefs?: object) => says(M, prefs) }
}
type Phone = Omit<Awaited<ReturnType<typeof phone>>, 'open' | 'says'>
const iso = (d: Ymd) => `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
const plus = (d: Ymd, k: number): Ymd => {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d + k))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
const DOUBT = 'إن أُعلن العيد فلا صيام اليوم، وإلا فأكمل الثلاثين'
// a day intended near Ramadan, in the critic's words (25 December)
const THIRTIETH = 'إن أُعلن رمضان فهو أوله، وإلا فلا يُصام إلا لعادة أو قضاء أو نذر.'
const BEFORE = 'لا يُصام إلا لعادة أو قضاء أو نذر.'
const PREFS = { on: true, minutes: 45, monThu: true, white: true, sound: 'default', days: [] } as const

/** What the app shows and plans now, by the functions its screens and planners call. `prefs`: the suhoor alarm's choice. */
function says(m: Phone, prefs: object = PREFS) {
  const now = new Date()
  const server = m.store.lastServerHijri()
  const eids = m.eidStore.knownEids(server)
  const user = m.store.loadHijriOffset()
  const offset = m.hijri.totalOffset(user, server.offset)
  const today = m.rule.civilOf(now)
  const card = m.home.cardHijri('ar', now, offset, eids)
  const opts = m.store.prayerOptions(m.store.loadPrayerPrefs(m.place as never))
  const keys = m.occ.wantedOccasions(server, now)
  const ramadan = m.ram.ramadanShownState(now, m.place.timeZone, offset, keys.includes('ramadan'), m.occ.timesAt(m.place, opts), 'maghrib', eids)
  const count = keys.includes('ramadan') && ramadan ? m.ram.countdownAt(m.place, now, ramadan.ramadan.days, opts) : null
  const line = (d: Ymd) => m.line.tomorrowLine(m.fast.fastDayYmd(d, offset, eids, today), new Date(Date.UTC(d.y, d.m - 1, d.d, 12)).getUTCDay(), 'ar')?.text ?? null
  const extra = { ...m.rem.EXTRA_DEFAULTS, fastBid: true, fastMonThu: true, fastArafah: true, fastShawwal: true, fastDhulHijjah: true }
  const input = { place: m.place, bells: [], ward: false, method: opts.method, asr: opts.asr, adjust: opts.adjust, lang: 'ar', now, hijriOffset: offset, eids, eidLate: m.late.eidLateNow(eids, m.place.timeZone, now), extra, occasions: { on: true, off: [] }, days: 5 }
  const local = (t: number) => m.prayer.ymdIn(new Date(t), m.place.timeZone)
  const plan = { place: m.place, method: opts.method, asr: opts.asr, adjust: opts.adjust, prefs: prefs as never, now, days: 5, occasions: server.occasions, eids }
  const slots = m.suhoor.suhoorSlots({ ...plan, offset })
  return {
    /** The number an older version read, and all that the native alarms know of the calendar. */
    number: server.offset,
    date: `${card.disc!.day} ${card.disc!.month}`,
    /** The home's line: an occasion and how many days on, or that the announcement decides. */
    line: card.unsaid ? 'announcement' : card.occasion && `${card.occasion.occasion.key} ${card.occasion.days}`,
    occasions: keys,
    ramadanDay: ramadan?.phase === 'ramadan' ? ramadan.dayN : null,
    count: count?.kind ?? null,
    today: line(today),
    tomorrow: line(plus(today, 1)),
    /** The notifications ahead, each with the evening it comes on. */
    alerts: m.plan.planWithCalendar(input as never, { intended: [] }).map((a) => `${iso(local(a.at)).slice(5)} ${a.body.split('\n')[0]}`),
    /** The suhoor's days, «?» on one in doubt, and what is said of one intended near Ramadan. */
    suhoor: slots.map((s) => `${s.day.slice(5)} ${s.reason}${s.doubt ? '?' : ''}${s.eve ? ` ${s.eve}` : ''}`),
    notes: m.suhoor.suhoorAlerts(slots, prefs as never, 'ar', m.place.timeZone, () => 1).map((a) => a.body),
    widgets: [0, 1, 2].map((k) => m.widget.occasionOf('ar', new Date(today.y, today.m - 1, today.d + k, 12), offset, eids).occasion ?? null),
    list: m.more.fastingDays(Array.from({ length: 7 }, (_, k) => ({ date: iso(plus(today, k)), start: 0 })), offset, 'ar', server.at, 31, eids).map((x) => `${x.date.slice(5)} ${x.name}: ${x.status}`),
    /** What the native sides were handed (suhoor-device.ts). */
    native: m.suhoor.suhoorNative(m.suhoor.suhoorSlotsByGlobal({ ...plan, user }), prefs as never, 'ar', m.place.timeZone, 'إيقاف', { global: server.offset, globalAt: server.at, eids }),
  }
}
type Said = ReturnType<typeof says>
/** A call to a fast on a day, in anything said or planned but Ramadan's own suhoor. */
const calls = (s: Said, day: string) => [
  ...s.alerts.filter((a) => /يُستحب|يبدأ وقت صيام/.test(a) && a.slice(0, 5) === iso(plus({ y: 2000, m: Number(day.slice(0, 2)), d: Number(day.slice(3)) }, -1)).slice(5)),
  ...s.suhoor.filter((x) => x.startsWith(day) && !x.includes('ramadan')),
  ...s.list.filter((x) => x.startsWith(day) && x.includes('يُستحب')),
]
const eidWords = (s: Said) => [...(s.line?.startsWith('eid_') && Number(s.line.split(' ')[1]) <= 1 ? [s.line] : []), ...s.occasions.filter((k) => k.startsWith('eid')), ...[s.today, s.tomorrow, ...s.alerts, ...s.widgets.filter((w) => w && /اليوم|غدًا/.test(w))].filter((x) => x && /عيد/.test(x))]

// ———————————————————————————————————————— the phones' own rules, on what the page handed over
const has = (cmd: string, ...args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const javac = has('javac', '-version')
const swiftc = has('xcrun', '--find', 'swiftc')
let built = ''
beforeAll(() => {
  if (!javac) return
  built = fs.mkdtempSync(path.join(os.tmpdir(), 'eid-doubt-'))
  execFileSync('javac', ['-d', built, path.join(ROOT, 'web/android/app/src/main/java/com/alkhammashtalal/imuslim/suhoor/SuhoorRules.java'), path.join(import.meta.dirname, 'java/EidDoubtMain.java')], { stdio: 'ignore' })
  if (!swiftc) return
  fs.mkdirSync(path.join(built, 'main'))
  fs.copyFileSync(path.join(import.meta.dirname, 'swift/eid-doubt-main.swift'), path.join(built, 'main/main.swift'))
  execFileSync('xcrun', ['swiftc', '-o', path.join(built, 'iphone'), path.join(ROOT, 'web/ios/App/App/SuhoorPlanCore.swift'), path.join(built, 'main/main.swift')], { stdio: 'pipe' })
}, 600_000)
afterAll(() => void (built && fs.rmSync(built, { recursive: true, force: true })))
/** The alarms set with the app closed since `n` was handed over, each with its line's mark: by what the page read, or by the server's
 *  answer the phone reads now. Android's rules (javac), and where there is a Swift compiler the iPhone's, which must say the same. */
const MARKS: Record<string, string> = { [DOUBT]: '?', [THIRTIETH]: ' thirtieth', [BEFORE]: ' before' }
function closed(n: Said['native'], read: boolean, zones: string[] = ['Asia/Riyadh', 'Asia/Riyadh']): string[] {
  if (!n.on) return []
  const body = read ? hijriFileAt(net.file, Date.now()) : '-'
  const rows = n.slots.map((s) => [s.day, s.at, s.fajr, (s.globals ?? []).join(';'), s.ramadan ? 'r' : '-', s.sub].join('\t'))
  const input = [Date.now(), body.replaceAll('\n', ' '), n.global ?? 0, `${n.eids?.fitr ?? '-'} ${n.eids?.adha ?? '-'}`, ...rows].join('\n')
  const days = (cmd: string, args: string[]) =>
    execFileSync(cmd, args, { input, encoding: 'utf8' }).trim().split('\n').filter(Boolean).map((x) => { const [day, sub] = x.split('\t'); return `${day.slice(5)}${MARKS[sub] ?? ''}` })
  const android = days('java', ['-cp', built, 'EidDoubtMain', ...zones])
  if (swiftc) expect(days(path.join(built, 'iphone'), zones), 'the iPhone’s rules').toEqual(android)
  return android
}

/** The days the widget counts to iftar on (native/widget-iftar.ts), of these, by what the phone knows now and the alarm's choice. */
async function counts(p: Phone, days: string[], prefs: object): Promise<string[]> {
  const { widgetIftar } = await import('../../web/src/native/widget-iftar')
  const server = p.store.lastServerHijri()
  const built = days.map((date) => ({ date, weekday: '', gregorianShort: date, times: [{ key: 'fajr', at: Date.parse(`${date}T05:30:00+03:00`), text: '' }, { key: 'maghrib', at: Date.parse(`${date}T18:10:00+03:00`), text: '' }] }))
  const w = widgetIftar(built, p.hijri.totalOffset(p.store.loadHijriOffset(), server.offset), prefs as never, 'ar', { occasions: server.occasions, at: server.at, eids: p.eidStore.knownEids(server) })
  return w.days.filter((d) => d.fast).map((d) => d.date.slice(5))
}

/** The published 1.3.4 and 1.3.5, all they do with the file: one number, added to every day before Umm al-Qura is read
 *  (origin/release-134 web/src/v2/daily/store.ts loadGlobalOffset, web/src/v2/home/occasions.ts cardHijri). */
const published = async (body: string, day: string): Promise<string> => {
  const { computedDate, dayNumber } = await import('../../shared/hijri-months')
  const n = Math.max(-2, Math.min(2, Math.trunc(Number((JSON.parse(body) as { offset?: number }).offset)) || 0))
  const [y, m, d] = day.split('-').map(Number)
  const h = computedDate(dayNumber({ y, m, d }) + n)!
  return `${h.month}/${h.day}`
}

describe('1. Ramadan completed to thirty: known from 19:00 of that evening', () => {
  // the court completes the month on the evening of 8 March 2027; the operator types the Eid's day alone
  const DONE = file({ fitr: '2027-03-10' })
  const answer = (day: string, hour: string, text = DONE) => JSON.parse(hijriFileAt(text, Date.parse(`${day}T${hour}:00+03:00`))) as { offset: number; months: Record<string, number>; occasions: { eidFitr: { on: boolean } } }
  it('the server: the month’s shift that evening and all the thirtieth, the Eid itself not before its hour', () => {
    expect(answer('2027-03-08', '18:59')).toMatchObject({ offset: 0, months: {}, occasions: { eidFitr: { on: false } } })
    for (const [d, h] of [['2027-03-08', '19:00'], ['2027-03-08', '21:00'], ['2027-03-09', '03:30'], ['2027-03-09', '12:00'], ['2027-03-09', '18:59']]) expect(answer(d, h), `${d} ${h}`).toMatchObject({ offset: -1, months: { '1448-10': -1 }, occasions: { eidFitr: { on: false } } })
    for (const [d, h] of [['2027-03-09', '19:05'], ['2027-03-20', '12:00']]) expect(answer(d, h), `${d} ${h}`).toMatchObject({ offset: -1, months: { '1448-10': -1 }, occasions: { eidFitr: { on: true } } })
    // nothing of it in the month after
    expect(answer('2027-04-20', '12:00').offset).toBe(0)
  })
  it('the operator’s own word of the month stands; an Eid turned off, or of other countries, moves no month', () => {
    const typed = JSON.stringify({ ...JSON.parse(DONE), months: { '1448-10': 0, '1448-09': 0 } })
    expect(answer('2027-03-08', '21:00', typed)).toMatchObject({ offset: 0, months: { '1448-10': 0, '1448-09': 0 } })
    for (const e of [{ on: false, date: '2027-03-10' }, { on: true, date: '2027-03-10', zones: ['Asia/Kuala_Lumpur'] }]) expect(answer('2027-03-08', '21:00', JSON.stringify({ ...FILE, months: {}, occasions: { ...FILE.occasions, eidFitr: e } })), JSON.stringify(e)).toMatchObject({ offset: 0, months: {} })
    // a file of before `months`, its number typed by hand, is as typed
    const { months: _, ...old } = JSON.parse(DONE)
    expect(JSON.parse(hijriFileAt(JSON.stringify({ ...old, offset: 1 }), Date.parse('2027-03-08T21:00:00+03:00')))).toMatchObject({ offset: 1 })
    expect(JSON.parse(hijriFileAt(JSON.stringify({ ...old, offset: 1 }), Date.parse('2027-03-08T21:00:00+03:00'))).months).toBeUndefined()
  })
  it('the Adha’s day names Dhul-Hijjah from the evening the month is announced: Arafah on its own day, ten days ahead', () => {
    for (const [adha, shift, evening] of [['2027-05-15', 1, '2027-05-05'], ['2027-05-17', -1, '2027-05-06']] as const) {
      const a = answer(evening, '19:00', file({ adha }))
      expect(a, adha).toMatchObject({ months: { '1448-12': shift }, occasions: { eidAdha: { on: false } } })
      expect(answer('2027-05-12', '12:00', file({ adha })).offset, adha).toBe(shift)
    }
  })
  it('a date typed for another month is nobody’s Eid, and moves nothing', () => {
    for (const fitr of ['2027-02-20', '2027-04-09', '2027-03-13']) {
      const a = answer('2027-04-20', '12:00', file({ fitr }))
      expect([a.occasions.eidFitr.on, a.months], fitr).toEqual([false, {}])
    }
    // three days off is still the calendar's Eid; a year gone by is only dated
    expect(answer('2027-03-11', '20:00', file({ fitr: '2027-03-12' })).occasions.eidFitr.on).toBe(true)
    expect(answer('2027-03-01', '12:00', file({ fitr: '2026-03-20' })).occasions.eidFitr.on).toBe(true)
  })
  it('the published versions: whenever the number was read since, never «عيد الفطر اليوم» on the thirtieth', async () => {
    for (const [d, h] of [['2027-03-08', '19:00'], ['2027-03-08', '21:00'], ['2027-03-08', '23:59'], ['2027-03-09', '03:30'], ['2027-03-09', '12:00'], ['2027-03-09', '19:05']]) {
      const body = hijriFileAt(DONE, Date.parse(`${d}T${h}:00+03:00`))
      expect(await published(body, '2027-03-09'), `read ${d} ${h}`).toBe('9/29')
      expect(await published(body, '2027-03-10'), `read ${d} ${h}`).toBe('10/1')
    }
    // and an Eid announced for the calendar's day is theirs that day, read at night and never again
    expect(await published(hijriFileAt(file({ fitr: '2027-03-09' }), Date.parse('2027-03-08T21:00:00+03:00')), '2027-03-09')).toBe('10/1')
    // the months a day early or late: the evening's number is the next day's own
    for (const [m, night, day, h] of [[{ '1448-09': 1 }, '2027-02-06', '2027-02-07', '9/1'], [{ '1448-09': -1 }, '2027-02-08', '2027-02-09', '9/1'], [{ '1448-09': 1 }, '2027-03-07', '2027-03-08', '9/29']] as const) expect(await published(hijriFileAt(file({ months: m }), Date.parse(`${night}T21:00:00+03:00`)), day), night).toBe(h)
  })
  it('the app: «٣٠ رمضان» with its fast, read at 21:00 and cut off since, or read again', async () => {
    for (const cut of [true, false]) {
      const p = await phone()
      net.up = true
      net.file = file()
      at('2027-03-07', '21:00')
      await p.open()
      net.file = DONE
      at('2027-03-08', '21:00')
      await p.open()
      let s = p.says()
      expect([s.date, s.ramadanDay, s.count, eidWords(s)], `cut ${cut}`).toEqual(['٢٩ رمضان', 30, 'suhoor', []])
      // the word has come: the thirtieth's alarm says its Fajr, with no doubt
      expect(s.suhoor[0]).toBe('03-09 ramadan')
      net.up = !cut
      at('2027-03-09', '03:30')
      await p.open()
      expect(p.says().suhoor[0]).toBe('03-09 ramadan')
      at('2027-03-09', '12:00')
      await p.open()
      s = p.says()
      expect([s.date, s.ramadanDay, s.count, s.line === 'announcement', eidWords(s)], `cut ${cut}`).toEqual(['٣٠ رمضان', 30, 'iftar', false, []])
      // the thirty-first is the Eid, announced to this phone or not: no fast on it
      expect(s.suhoor.filter((x) => x.startsWith('03-10'))).toEqual([])
      at('2027-03-09', '19:05')
      await p.open()
      s = p.says()
      expect([s.date, s.line], `cut ${cut}`).toEqual(['٣٠ رمضان', cut ? s.line : 'eid_fitr 1'])
      if (cut) expect(eidWords(s)).toEqual([])
      at('2027-03-10', '10:00')
      await p.open()
      s = p.says()
      expect([s.date, s.line, s.ramadanDay], `cut ${cut}`).toEqual(['١ شوال', cut ? 'announcement' : 'eid_fitr 0', null])
    }
  }, LONG)
})

describe('2. «منبّه السحور» on the thirtieth', () => {
  /** A phone that read the server on 28 Ramadan and is cut off since, on the evening of the 29th. */
  const cutOff = async (o: { where?: Place; user?: number; months?: Record<string, number>; read?: string; evening?: string } = {}) => {
    const p = await phone(o.where, o.user)
    net.up = true
    net.file = file({ months: o.months })
    at(o.read ?? '2027-03-07', '21:00')
    await p.open()
    net.up = false
    at(o.evening ?? '2027-03-08', '21:00')
    await p.open()
    return p
  }
  it('1448, cut off since the 28th: it rings on 9 March with the line of both cases, and on no day after', async () => {
    const p = await cutOff()
    const s = p.says()
    expect(s.suhoor.filter((x) => x.includes('ramadan'))).toEqual(['03-09 ramadan?'])
    expect(s.native.slots.find((x) => x.day === '2027-03-09' && x.globals?.includes(0))?.sub).toBe(DOUBT)
    // before iOS 26, the notification: that first, then the Fajr's own line
    expect(s.notes[0].split('\n')).toEqual([DOUBT, expect.stringMatching(/^أذان الفجر .+، بعد ٤٥ دقيقة\.$/)])
    // nothing else calls to a fast that day, nor says it is the Eid
    expect([calls(s, '03-09'), calls(s, '03-10'), eidWords(s)]).toEqual([[], [], []])
    at('2027-03-09', '12:00')
    const next = p.says()
    expect(next.suhoor.filter((x) => x.includes('ramadan'))).toEqual([])
    expect(next.line).toBe('announcement')
  }, LONG)
  it.skipIf(!javac)('1448, Android with the app closed since the 28th: the same by the page’s number; the Eid announced takes it away, the month completed takes its doubt away', async () => {
    const p = await phone()
    at('2027-03-07', '21:00')
    await p.open()
    const n = p.says().native
    expect(closed(n, false).slice(0, 2)).toEqual(['03-08', '03-09?'])
    at('2027-03-08', '22:07')
    // no connection: it rings; the court announced the 9th: silent; completed: it rings, by its word
    expect(closed(n, false).slice(0, 1)).toEqual(['03-09?'])
    net.file = file({ fitr: '2027-03-09' })
    expect(closed(n, true).filter((x) => x < '03-11')).toEqual([])
    net.file = file({ fitr: '2027-03-10' })
    expect(closed(n, true).filter((x) => x < '03-11')).toEqual(['03-09'])
    // …and that number never makes a thirtieth of the 10th, read once and cut off since
    at('2027-03-09', '12:00')
    expect(closed(n, true).filter((x) => x < '03-11')).toEqual([])
  }, LONG)
  it('the Eid announced: none on its day, on the page or the lists handed over', async () => {
    const p = await phone()
    net.file = file({ fitr: '2027-03-09' })
    at('2027-03-08', '21:00')
    await p.open()
    const s = p.says()
    expect(s.suhoor.filter((x) => x < '03-11')).toEqual([])
    expect(s.native.eids).toEqual({ fitr: '2027-03-09', adha: null })
    if (javac) expect(closed(s.native, false).filter((x) => x < '03-11')).toEqual([])
  }, LONG)
  it('the person’s own «±»: the Kingdom’s thirtieth, never theirs', async () => {
    for (const [user, days] of [[-2, ['03-09 ramadan?']], [-1, ['03-09 ramadan?']], [1, ['03-09 ramadan?']], [2, ['03-09 ramadan?']]] as const) {
      const s = (await cutOff({ user })).says()
      expect(s.suhoor.filter((x) => x.includes('ramadan')), `«${user}»`).toEqual(days)
      if (javac) expect(closed(s.native, false).filter((x) => x < '03-11'), `«${user}» closed`).toEqual(['03-09?'])
    }
  }, LONG)
  it('1451, thirty days by the calendar: its thirtieth in doubt, and never a thirty-first', async () => {
    const p = await cutOff({ read: '2030-02-01', evening: '2030-02-02' })
    const s = p.says()
    expect(s.suhoor.filter((x) => x.includes('ramadan'))).toEqual(['02-03 ramadan?'])
    if (javac) expect(closed(s.native, false).filter((x) => x < '02-05')).toEqual(['02-03?'])
    // announced for that day (a day before the calendar's): silent; completed, by the server's word: its own line
    net.up = true
    net.file = file({ fitr: '2030-02-03' })
    await p.open()
    expect(p.says().suhoor.filter((x) => x.includes('ramadan'))).toEqual([])
    net.file = file({ fitr: '2030-02-04' })
    await p.open()
    expect(p.says().suhoor.filter((x) => x.includes('ramadan'))).toEqual(['02-03 ramadan'])
    if (javac) expect(closed(p.says().native, false).filter((x) => x < '02-05')).toEqual(['02-03'])
  }, LONG)
  it('Ramadan announced a day early or late: the thirtieth from its own first day', async () => {
    // from 7 February: 8 March is the thirtieth, 9 March the thirty-first
    const early = (await cutOff({ months: { '1448-09': 1 }, read: '2027-03-06', evening: '2027-03-07' })).says()
    expect(early.suhoor.filter((x) => x.includes('ramadan'))).toEqual(['03-08 ramadan?'])
    if (javac) expect(closed(early.native, false).filter((x) => x < '03-11')).toEqual(['03-08?'])
    // from 9 February: 9 March is the twenty-ninth, 10 March the thirtieth
    const late = (await cutOff({ months: { '1448-09': -1 }, read: '2027-03-08', evening: '2027-03-09' })).says()
    expect(late.suhoor.filter((x) => x.includes('ramadan'))).toEqual(['03-10 ramadan?'])
    if (javac) expect(closed(late.native, false).filter((x) => x < '03-12')).toEqual(['03-10?'])
  }, LONG)
  it('whatever number is read later, and however the person moved the date: thirty days at the most, from the first day announced', async () => {
    for (const months of [{}, { '1448-09': 1 }, { '1448-09': -1 }] as Record<string, number>[])
      for (const user of [-2, -1, 0, 1, 2]) {
        const s = await (async () => {
          const p = await phone('riyadh', user)
          net.up = true
          net.file = file({ months })
          at('2027-03-01', '12:00')
          await p.open()
          return p.says()
        })()
        const last = months['1448-09'] === 1 ? '2027-03-08' : months['1448-09'] === -1 ? '2027-03-10' : '2027-03-09'
        for (const x of s.native.slots.filter((y) => y.ramadan)) expect(x.day <= last, `${JSON.stringify(months)} «${user}» ${x.day} under ${x.globals}`).toBe(true)
      }
  }, LONG)
  it('elsewhere the person’s own calendar: its thirtieth in doubt whatever the Kingdom’s word, by a calendar of twenty-nine days as by one of thirty', async () => {
    for (const where of ['jakarta', 'karachi', 'london', 'newyork', 'istanbul'] as const) {
      const s = (await cutOff({ where })).says()
      expect(s.suhoor.filter((x) => x < '03-11' && x > '03-08 z'), where).toEqual(['03-09 ramadan?'])
      expect([calls(s, '03-09'), calls(s, '03-10'), eidWords(s)], where).toEqual([[], [], []])
    }
    // a day later by their own hand, in a year of thirty: their thirtieth
    const s = (await cutOff({ where: 'karachi', user: -1, read: '2030-02-02', evening: '2030-02-03' })).says()
    expect(s.suhoor.filter((x) => x.includes('ramadan'))).toEqual(['02-04 ramadan?'])
    // the Kingdom completes the month: the calendar's thirtieth is theirs too, and still in doubt to them
    const p = await phone('istanbul')
    net.up = true
    net.file = file({ fitr: '2027-03-10' })
    at('2027-03-08', '21:00')
    await p.open()
    expect(p.says().suhoor.filter((x) => x.includes('ramadan'))).toEqual(['03-09 ramadan?'])
    if (javac) expect(closed(p.says().native, false, ['Europe/Istanbul', 'Europe/Istanbul']).filter((x) => x < '03-11')).toEqual(['03-09?'])
  }, LONG)
  it('the settings’ «next ring» is the one that is set', async () => {
    const p = await cutOff()
    kept.set('muslim.suhoor.v1', JSON.stringify(PREFS))
    expect(iso(p.state.suhoorNextNow(p.suhoor.loadSuhoorPrefs())!.day)).toBe('2027-03-09')
    // not read since before Dhul-Hijjah: the fourteenth and the fifteenth may be of Tashreeq, and are not named
    net.up = true
    at('2027-05-01', '12:00')
    await p.open()
    net.up = false
    at('2027-05-19', '12:00')
    await p.open()
    expect(iso(p.state.suhoorNextNow(p.suhoor.loadSuhoorPrefs())!.day)).toBe('2027-05-24')
    expect(p.says().suhoor[0]).toBe('05-24 monThu')
  }, LONG)
  it('the lines in the 32 languages: each its own words, the doubt with both halves in two lines of a phone at the most', async () => {
    const { SUHOOR_TEXT } = await import('../../web/src/native/suhoor-strings')
    const { LANG_REGISTRY } = await import('../../shared/langs')
    const { registerPack } = await import('../../web/src/i18n/pack-core')
    for (const l of LANG_REGISTRY.filter((x) => x.strings === 'pack')) registerPack(l.code, JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${l.code}.json`), 'utf8')))
    const built = LANG_REGISTRY.filter((l) => l.status === 'built').map((l) => l.code)
    expect(built).toHaveLength(32)
    expect(SUHOOR_TEXT.ar.doubt).toBe(DOUBT)
    expect(SUHOOR_TEXT.en.doubt).toBe('If Eid was announced, do not fast today. Otherwise complete the thirty.')
    expect(new Set(built.map((l) => SUHOOR_TEXT[l].doubt)).size).toBe(32)
    for (const l of built) {
      const t = SUHOOR_TEXT[l].doubt
      // (Thai parts its sentences by a space)
      expect(t, l).toMatch(l === 'th' ? /\S \S/ : /[،؛;,.；，、。፤।]/)
      expect(t, l).not.toMatch(/[{}!0-9]/)
      expect(t.length, l).toBeLessThanOrEqual(['ja', 'zh'].includes(l) ? 36 : 84)
    }
    // a day intended near Ramadan (2c): the critic's words, and the same said of the thirtieth after its first half
    expect([SUHOOR_TEXT.ar.thirtieth, SUHOOR_TEXT.ar.before]).toEqual([THIRTIETH, BEFORE])
    for (const k of ['thirtieth', 'before'] as const) expect(new Set(built.map((l) => SUHOOR_TEXT[l][k])).size, k).toBe(32)
    for (const l of built) {
      const [t, b] = [SUHOOR_TEXT[l].thirtieth, SUHOOR_TEXT[l].before]
      expect(t, l).toMatch(l === 'th' ? /\S \S/ : /[،؛;,.；，、。፤।]/)
      expect(`${t}${b}`, l).not.toMatch(/[{}!0-9]/)
      expect(t.length, l).toBeGreaterThan(b.length)
      expect([t.length, b.length], l).toEqual([Math.min(t.length, ['ja', 'zh'].includes(l) ? 50 : 126), Math.min(b.length, 72)])
    }
  })
})

/** Up to a day, of the lists by day («02-08 ramadan», «02-08»). */
const upTo = (day: string) => (x: string) => x.slice(0, 5) <= day
describe('2b. «منبّه السحور» on the first of Ramadan: in the Kingdom by its calendar, as on the last, whatever the person’s own «±» (the coordinator, 25 December)', () => {
  it('1448, from −2 to +2: the 8th of February rings for Ramadan, and the 7th does not; the app open, and closed since', async () => {
    for (const user of [-2, -1, 0, 1, 2]) {
      const p = await phone('riyadh', user)
      at('2027-02-06', '15:00')
      await p.open()
      const s = p.says()
      expect([user, s.suhoor.filter(upTo('02-09'))]).toEqual([user, ['02-08 ramadan', '02-09 ramadan']])
      if (javac) {
        expect([user, closed(s.native, false).filter(upTo('02-09'))]).toEqual([user, ['02-08', '02-09']])
        at('2027-02-06', '22:07')
        expect([user, closed(s.native, true).filter(upTo('02-09'))]).toEqual([user, ['02-08', '02-09']])
      }
      // the evening before: the settings name that ring, and its line is the Fajr's alone
      at('2027-02-07', '21:00')
      await p.open()
      kept.set('muslim.suhoor.v1', JSON.stringify(PREFS))
      expect([user, iso(p.state.suhoorNextNow(p.suhoor.loadSuhoorPrefs())!.day)]).toEqual([user, '2027-02-08'])
      expect(p.says().notes[0]).toMatch(/^أذان الفجر .+، بعد ٤٥ دقيقة\.$/)
    }
  }, LONG)
  it('announced off the calendar’s day, read at night with the app closed: the day announced, for every one of them', async () => {
    for (const user of [-2, -1, 0, 1, 2]) {
      // 1448 from the 7th, a day early
      let p = await phone('riyadh', user)
      net.file = file()
      at('2027-02-05', '15:00')
      await p.open()
      let n = p.says().native
      net.file = file({ months: { '1448-09': 1 } })
      at('2027-02-06', '22:07')
      if (javac) expect([user, closed(n, true).filter(upTo('02-08'))]).toEqual([user, ['02-07', '02-08']])
      await p.open()
      expect([user, p.says().suhoor.filter(upTo('02-08'))]).toEqual([user, ['02-07 ramadan', '02-08 ramadan']])
      // 1451, Sha'ban completed to thirty: the calendar's first, 5 January 2030, is its thirtieth
      p = await phone('riyadh', user)
      net.file = file()
      at('2030-01-03', '15:00')
      await p.open()
      n = p.says().native
      net.file = file({ months: { '1451-09': -1 } })
      at('2030-01-04', '22:07')
      if (javac) expect([user, closed(n, true).filter(upTo('01-07'))]).toEqual([user, ['01-06', '01-07']])
      await p.open()
      expect([user, p.says().suhoor.filter(upTo('01-07'))]).toEqual([user, ['01-06 ramadan', '01-07 ramadan']])
    }
  }, LONG)
  it('elsewhere by the person’s own «±», as before', async () => {
    for (const [user, first] of [[-1, '02-09'], [0, '02-08'], [1, '02-07']] as const) {
      const p = await phone('karachi', user)
      at('2027-02-06', '15:00')
      await p.open()
      const s = p.says({ ...PREFS, monThu: false })
      expect([user, s.suhoor[0]]).toEqual([user, `${first} ramadan`])
      if (javac) expect([user, closed(s.native, false, ['Asia/Karachi', 'Asia/Karachi'])[0]]).toEqual([user, first])
    }
  }, LONG)
  it('the widget’s count to iftar takes its days from the alarm’s: it runs on the 8th at −1, and at +1 it names the 8th and does not run on the 7th', async () => {
    for (const user of [-1, 0, 1]) {
      const p = await phone('riyadh', user)
      at('2027-02-06', '15:00')
      await p.open()
      expect([user, await counts(p, ['2027-02-07', '2027-02-08'], { on: false, monThu: false, white: false })]).toEqual([user, ['02-08']])
    }
  }, LONG)
})

// «لا تقدّموا رمضان بصوم يوم ولا يومين، إلا رجل كان يصوم صومًا فليصمه» (HadeethEnc 4508, agreed upon). Its explanation there names who fasts
// Mondays and Thursdays and meets one of the two days, and adds what is made up or vowed. Whoever chose those days, or that very day, is
// not left asleep on it with nothing said; nobody else is woken (the coordinator, 25 December: 76d312d23 had silenced it for all).
describe('2c. «منبّه السحور» on the thirtieth of Sha’ban: «إلا رجل كان يصوم صومًا فليصمه» (HadeethEnc 4508)', () => {
  const NONE = { on: true, minutes: 45, monThu: false, white: false, sound: 'default', days: [] as string[] }
  const EVERY = ([[-1, '−1'], [0, '0'], [1, '+1']] as const).flatMap(([user, own]) => [{ user, own, typed: undefined, month: 'not announced yet' }, { user, own, typed: 0, month: 'announced' }])
  /** The two days, the thirtieth and the first of Ramadan, as the alarm has them: on the page, and by the phones' own rules with the
   *  app closed since, offline and by the answer read that night; and the widget's count. */
  async function days(o: { year: number; day: string; user: number; typed?: number; prefs: typeof NONE; where?: Place }) {
    const [y, m, d] = o.day.split('-').map(Number)
    const [eve, first] = [iso(plus({ y, m, d }, -1)), iso(plus({ y, m, d }, 1))]
    const p = await phone(o.where, o.user)
    net.file = file(o.typed === undefined ? {} : { months: { [`${o.year}-09`]: o.typed } })
    at(eve, '20:00')
    await p.open()
    const s = p.says(o.prefs)
    const [until, zone] = [upTo(first.slice(5)), PLACES[o.where ?? 'riyadh'].timeZone]
    const out = { page: s.suhoor.filter(until), offline: null as string[] | null, read: null as string[] | null, iftar: await counts(p, [o.day, first], o.prefs) }
    if (javac) {
      out.offline = closed(s.native, false, [zone, zone]).filter(until)
      at(eve, '22:07')
      out.read = closed(s.native, true, [zone, zone]).filter(until)
    }
    return out
  }
  const both = (day: string, why: string, first: string, ramadan = true, line = '') => {
    const list = [`${day}${line}`, ...(ramadan ? [first] : [])]
    return { page: [`${day} ${why}${line}`, ...(ramadan ? [`${first} ramadan`] : [])], offline: javac ? list : null, read: javac ? list : null, iftar: [day, first] }
  }
  // (what is said of a day intended, which the app does not know the reason of; of a Monday or a Thursday chosen, nothing)
  const line = (c: { typed?: number }) => (c.typed === undefined ? ' thirtieth' : ' before')
  it.each(EVERY)('1449, a Thursday, 27 January 2028, Mondays and Thursdays chosen: it rings («±» $own, Ramadan $month)', async (c) => {
    expect(await days({ year: 1449, day: '2028-01-27', user: c.user, typed: c.typed, prefs: { ...NONE, monThu: true } })).toEqual(both('01-27', 'monThu', '01-28'))
  }, LONG)
  it.each(EVERY)('1450, a Monday, 15 January 2029, Mondays and Thursdays chosen: it rings («±» $own, Ramadan $month)', async (c) => {
    expect(await days({ year: 1450, day: '2029-01-15', user: c.user, typed: c.typed, prefs: { ...NONE, monThu: true } })).toEqual(both('01-15', 'monThu', '01-16'))
  }, LONG)
  it.each(EVERY)('1448, a Sunday, 7 February 2027, intended, the alarm’s own switch on: it rings («±» $own, Ramadan $month)', async (c) => {
    expect(await days({ year: 1448, day: '2027-02-07', user: c.user, typed: c.typed, prefs: { ...NONE, days: ['2027-02-07'] } })).toEqual(both('02-07', 'intended', '02-08', true, line(c)))
  }, LONG)
  it.each(EVERY)('1448, intended, the alarm’s own switch off: that day rings, and it alone («±» $own, Ramadan $month)', async (c) => {
    expect(await days({ year: 1448, day: '2027-02-07', user: c.user, typed: c.typed, prefs: { ...NONE, on: false, days: ['2027-02-07'] } })).toEqual(both('02-07', 'intended', '02-08', false, line(c)))
  }, LONG)
  it('two days before Ramadan too, as the hadith says: Thursday 3 January 2030, the 28th of a Sha’ban of twenty-nine', async () => {
    for (const user of [-1, 0, 1]) {
      const p = await phone('riyadh', user)
      at('2030-01-02', '20:00')
      await p.open()
      const s = p.says({ ...NONE, monThu: true })
      expect([user, s.suhoor.filter(upTo('01-05'))]).toEqual([user, ['01-03 monThu', '01-05 ramadan']])
      if (javac) expect([user, closed(s.native, false).filter(upTo('01-05'))]).toEqual([user, ['01-03', '01-05']])
    }
  }, LONG)
  it('elsewhere by the person’s own calendar, the same: Karachi, 27 January 2028; the Kingdom’s word of the month is not theirs', async () => {
    expect(await days({ year: 1449, day: '2028-01-27', user: 0, where: 'karachi', prefs: { ...NONE, monThu: true } })).toEqual(both('01-27', 'monThu', '01-28'))
    for (const typed of [undefined, 0]) expect(await days({ year: 1449, day: '2028-01-27', user: 0, typed, where: 'karachi', prefs: { ...NONE, days: ['2028-01-27'] } })).toEqual(both('01-27', 'intended', '01-28', true, ' thirtieth'))
  }, LONG)
  it('a day intended a day or two before Ramadan has the line of no doubt; three days before, and a Thursday chosen, the Fajr’s alone', async () => {
    for (const user of [-1, 0, 1]) {
      // 1448: Sha'ban of thirty, its 28th to its 30th; 1451: of twenty-nine, its 27th to its 29th
      for (const [now, list, said] of [
        ['2027-02-04', ['2027-02-05', '2027-02-06', '2027-02-07'], ['02-05 intended', '02-06 intended before', '02-07 intended thirtieth', '02-08 ramadan']],
        ['2030-01-01', ['2030-01-02', '2030-01-03', '2030-01-04'], ['01-02 intended', '01-03 intended before', '01-04 intended before', '01-05 ramadan']],
      ] as const) {
        const p = await phone('riyadh', user)
        at(now, '20:00')
        await p.open()
        const s = p.says({ ...NONE, days: list })
        expect([user, s.suhoor.slice(0, 4)]).toEqual([user, said])
        if (javac) expect([user, closed(s.native, false).slice(0, 4)]).toEqual([user, said.map((x) => x.replace(/ (intended|ramadan)/, ''))])
        // before iOS 26, the notification: that first, then the Fajr's own line
        expect(s.notes[1].split('\n')).toEqual([BEFORE, expect.stringMatching(/^أذان الفجر .+، بعد ٤٥ دقيقة\.$/)])
        expect(s.notes[0]).toMatch(/^أذان الفجر .+، بعد ٤٥ دقيقة\.$/)
      }
    }
    // both chosen and intended: the choice says why; with the switch off there is only the intention
    const p = await phone()
    at('2028-01-26', '20:00')
    await p.open()
    expect([true, false].map((on) => p.says({ ...NONE, on, monThu: true, days: ['2028-01-27'] }).suhoor[0])).toEqual(['01-27 monThu', '01-27 intended thirtieth'])
  }, LONG)
  it('intended, and announced that night as the first of Ramadan with the app closed: its Fajr’s line alone', async () => {
    for (const on of [true, false]) {
      const p = await phone()
      net.file = file()
      at('2027-02-05', '15:00')
      await p.open()
      const n = p.says({ ...NONE, on, days: ['2027-02-07'] }).native
      expect(n.slots.filter((x) => x.day === '2027-02-07').map((x) => [x.globals!.join(), x.sub === THIRTIETH ? 'thirtieth' : x.sub === BEFORE ? 'before' : ''])).toEqual(expect.arrayContaining([['0', 'thirtieth'], ['-1', 'before'], ['-2,1,2', '']]))
      if (!javac) continue
      at('2027-02-06', '22:07')
      expect(closed(n, true)[0]).toBe('02-07 thirtieth')
      net.file = file({ months: { '1448-09': 1 } })
      expect(closed(n, true)[0]).toBe('02-07')
    }
  }, LONG)
  it.each([-1, 0, 1])('nothing chosen: nothing rings, nor does the widget count, in 1448, 1449 and 1450 (their «±» %i)', async (user) => {
    for (const [year, day, first] of [[1448, '2027-02-07', '02-08'], [1449, '2028-01-27', '01-28'], [1450, '2029-01-15', '01-16']] as const)
      for (const typed of [undefined, 0]) {
        const only = [first]
        expect([year, typed, await days({ year, day, user, typed, prefs: NONE })]).toEqual([year, typed, { page: [`${first} ramadan`], offline: javac ? only : null, read: javac ? only : null, iftar: only }])
        // the white days alone chosen are no choice of that day either
        expect((await days({ year, day, user, typed, prefs: { ...NONE, white: true } })).page).toEqual([`${first} ramadan`])
      }
  }, LONG)
  it('announced as the first of Ramadan, 27 January 2028: Ramadan’s, for whoever chose Thursdays and whoever chose nothing', async () => {
    for (const user of [-1, 0, 1])
      for (const monThu of [true, false]) {
        const s = await days({ year: 1449, day: '2028-01-27', user, typed: 1, prefs: { ...NONE, monThu } })
        expect([user, monThu, s]).toEqual([user, monThu, { page: ['01-27 ramadan', '01-28 ramadan'], offline: javac ? ['01-27', '01-28'] : null, read: javac ? ['01-27', '01-28'] : null, iftar: ['01-27', '01-28'] }])
      }
  }, LONG)
})

describe('3. outside the Kingdom’s zones: the calendar’s fourteenth of Dhul-Hijjah may be of Tashreeq', () => {
  it('Karachi and Jakarta, connected, on the evening of 19 May 2027: nothing calls to the fast of the 20th', async () => {
    net.file = file({ adha: '2027-05-16' })
    for (const where of ['karachi', 'jakarta'] as const) {
      const p = await phone(where)
      at('2027-05-14', '15:00')
      await p.open()
      expect([calls(p.says(), '05-20'), eidWords(p.says())], where).toEqual([[], []])
      at('2027-05-19', '12:00')
      await p.open()
      const s = p.says()
      expect([calls(s, '05-20'), s.tomorrow, s.date], where).toEqual([[], null, '١٣ ذو الحجة'])
      // the fifteenth is no day of Tashreeq anywhere
      expect(calls(s, '05-21').length, where).toBeGreaterThan(0)
    }
    // in the Kingdom the fourteenth is a white day, as before
    const p = await phone()
    at('2027-05-19', '12:00')
    await p.open()
    expect(p.says().tomorrow).toBe('غدًا من الأيام البيض: يُستحب صيامه')
    expect(calls(p.says(), '05-20').length).toBeGreaterThan(0)
  }, LONG)
})

describe('4. an Arafah nobody has vouched for', () => {
  it('not read since 1 May: named, with the line that the announcement decides, and nothing calls to its fast', async () => {
    const p = await phone()
    at('2027-05-01', '12:00')
    await p.open()
    net.up = false
    at('2027-05-14', '15:00')
    await p.open()
    const s = p.says()
    expect(s.tomorrow).toBe('غدًا يوم عرفة: بحسب التقويم، والعبرة بإعلان الرؤية')
    expect([calls(s, '05-15'), s.line, s.widgets.slice(0, 2)]).toEqual([[], 'arafah 1', [null, null]])
    // «أيام الصيام»: the first day in doubt by its name and the same line, and the list ends there
    expect(s.list).toEqual(['05-14 من عشر ذي الحجة: بحسب التقويم، والعبرة بإعلان الرؤية'])
    at('2027-05-15', '09:00')
    expect(p.says().list).toEqual(['05-15 يوم عرفة: بحسب التقويم، والعبرة بإعلان الرؤية'])
    // two days before, and the months ahead, the calendar has it as before
    const f = p.fast.fastDayYmd({ y: 2028, m: 5, d: 4 }, 0, p.eidStore.knownEids(), { y: 2027, m: 5, d: 14 })
    expect(f).toMatchObject({ kind: 'recommended', reasons: expect.arrayContaining(['arafah']) })
    // the eighth is the Adha if the two months not read began a day sooner each: nothing is said of it; the days before it are
    // what they were
    expect(s.today).toBeNull()
    at('2027-05-13', '09:00')
    expect(p.says().today).toBe('غدًا من عشر ذي الحجة: يُستحب صيامه')
  }, LONG)
  it('read since the month began: called to, as before', async () => {
    const p = await phone()
    at('2027-05-14', '15:00')
    await p.open()
    const s = p.says()
    expect([s.tomorrow, s.widgets.slice(0, 2)]).toEqual(['غدًا يوم عرفة: يُستحب صيامه', ['يوم عرفة · غدًا', 'يوم عرفة · اليوم']])
    expect(calls(s, '05-15').length).toBeGreaterThan(1)
  }, LONG)
  it('the phone’s own calendar keeps its Arafah in the years ahead', async () => {
    const p = await phone()
    at('2027-01-10', '12:00')
    await p.open()
    const { occasionSpans } = await import('../../web/src/v2/daily/device-calendar')
    const spans = occasionSpans(['arafah', 'dhul_hijjah_ten'], new Date(), 0, 3, p.eidStore.knownEids())
    expect(spans.filter((x) => x.key === 'arafah')).toHaveLength(3)
    expect(spans.filter((x) => x.key === 'dhul_hijjah_ten').map((x) => Math.round((x.end.getTime() - x.start.getTime()) / 86_400_000) + 1)).toEqual([9, 9, 9])
  }, LONG)
  it('the hadith under its name is the sighting’s, never the virtue of its fast; a Friday is not called one alone', async () => {
    const { fastDay, hadithsOf } = await import('../../web/src/v2/daily/fasting-model')
    const w = { h: { month: 12, day: 9 }, eid: null, hidden: false, announced: false, noFast: false, unsure: true }
    for (const weekday of [5, 6]) {
      const d = fastDay((k) => (k === 0 ? w : null), weekday)!
      expect(d, String(weekday)).toEqual({ kind: null, reasons: ['arafah'], sighting: true })
      expect(hadithsOf(d).map((x) => x.reason)).toEqual(['sighting'])
    }
  })
})

describe('5. «غدًا عيد الفطر», heard late', () => {
  it('a minute on, that evening; not where the minute falls on the Eid itself', async () => {
    net.file = file({ fitr: '2027-03-09' })
    const p = await phone()
    at('2027-03-08', '23:57')
    await p.open()
    expect(p.says().alerts[0]).toBe('03-08 غدًا عيد الفطر: لا يُصام')
    const q = await phone()
    vi.setSystemTime(new Date('2027-03-08T23:59:30+03:00'))
    await q.open()
    expect(q.says().alerts.filter((a) => /غدًا عيد/.test(a))).toEqual([])
    expect(kept.has(q.late.EID_LATE_KEY)).toBe(false)
  }, LONG)
})

describe('the scenarios of the recheck, 1449 and the other zones', () => {
  it('1449: announced for the calendar’s day; completed; the Adha a day early', async () => {
    let p = await phone()
    net.file = file({ fitr: '2028-02-26' })
    const seen: unknown[] = []
    for (const [d, h] of [['2028-02-25', '12:00'], ['2028-02-25', '21:00'], ['2028-02-26', '09:00'], ['2028-02-26', '19:00'], ['2028-02-27', '10:00']]) {
      at(d, h)
      await p.open()
      const s = p.says()
      seen.push([s.date, s.line, s.occasions.filter((k) => k.startsWith('eid')).join()])
    }
    // (the day a thirtieth or the Eid may follow counts to nothing: «الأيام البيض بعد ١٣ يومًا» would say that Shawwal begins tomorrow)
    expect(seen).toEqual([['٢٩ رمضان', 'announcement', ''], ['٢٩ رمضان', 'eid_fitr 1', ''], ['١ شوال', 'eid_fitr 0', 'eidFitr'], ['١ شوال', 'eid_fitr 0', ''], ['٢ شوال', 'white_days 11', '']])
    p = await phone()
    net.file = file({ fitr: '2028-02-27' })
    at('2028-02-26', '12:00')
    await p.open()
    expect([p.says().date, p.says().count, p.says().number]).toEqual(['٣٠ رمضان', 'iftar', -1])
    p = await phone()
    net.file = file({ adha: '2028-05-04' })
    at('2028-05-02', '15:00')
    await p.open()
    // typed the night the month began: Arafah is the 3rd of May, and nothing calls to a fast from the 4th to the 7th
    let s = p.says()
    expect([s.tomorrow, s.date]).toEqual(['غدًا يوم عرفة: يُستحب صيامه', '٨ ذو الحجة'])
    for (const d of ['05-04', '05-05', '05-06', '05-07']) expect(calls(s, d), d).toEqual([])
    at('2028-05-03', '21:00')
    await p.open()
    s = p.says()
    expect([s.line, s.tomorrow]).toEqual(['arafah 0', 'غدًا عيد الأضحى: لا يُصام'])
    for (const d of ['05-04', '05-05', '05-06', '05-07']) expect(calls(s, d), d).toEqual([])
  }, LONG)
  it('the Kingdom’s Fitr is nobody else’s: Jakarta, London, New York, Istanbul say nothing of it for three days', async () => {
    net.file = file({ fitr: '2027-03-09' })
    for (const where of ['jakarta', 'london', 'newyork', 'istanbul'] as const) {
      const p = await phone(where)
      for (const t of ['2027-03-08T17:00:00Z', '2027-03-09T08:00:00Z', '2027-03-10T08:00:00Z']) {
        vi.setSystemTime(new Date(t))
        await p.open()
        const s = p.says()
        expect(eidWords(s), `${where} ${t}`).toEqual([])
        expect([calls(s, '03-09'), calls(s, '03-10')], `${where} ${t}`).toEqual([[], []])
      }
    }
  }, LONG)
  it('midnight and the Maghrib: the line by the civil day, the ornaments by the day’s own hours', async () => {
    net.file = file({ fitr: '2027-03-09' })
    const p = await phone()
    const seen: string[] = []
    for (const t of ['2027-03-08T23:59:30', '2027-03-09T00:00:30', '2027-03-09T07:00:00', '2027-03-09T19:00:00', '2027-03-09T23:59:30', '2027-03-10T00:00:30']) {
      vi.setSystemTime(new Date(`${t}+03:00`))
      await p.open()
      const s = p.says()
      seen.push(`${s.line} ${s.occasions.join()}`.trim())
    }
    expect(seen).toEqual(['eid_fitr 1', 'eid_fitr 0', 'eid_fitr 0 eidFitr', 'eid_fitr 0', 'eid_fitr 0', 'white_days 11'])
  }, LONG)
})
