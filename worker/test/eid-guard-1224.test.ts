// The guard on the two Eids (the second review of 24 December): every day from 25 Ramadan to 5 Shawwal and from 5 to 14
// Dhul-Hijjah, in the years 1448 to 1452; with nothing announced, then with the Eid announced on the calendar's day, a day
// after it and a day before it. On each day everything the app says or plans is gathered as the app itself makes it: the
// home's line, the calendar's month with its marks, «غدًا…», the calendar's «القادم», the widgets' sixty days and their
// fasting list, every notification planned from that day (the bells' plan and the premium calendar's), the suhoor's alarms,
// the phone's own calendar, the identity of the occasions engine. It fails when any of them
//   - calls a day an Eid (or «tomorrow» an Eid) that the server has not announced; or
//   - calls to a fast on the day of an Eid announced or a day of Tashreeq after it.
// Then with a phone cut off since before the month, and with one in Karachi where the Kingdom's announcement is not the
// person's (the recheck of 24 December): no call to a fast on a day either may fall on, but Ramadan's own suhoor on its
// thirtieth, and never after it.
// A new place that speaks of an Eid must be added here; the last tests keep the ways round the rule shut.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { Ymd } from '../../web/src/daily/prayer'

vi.stubEnv('VITE_OCC_LANTERNS', 'on')
vi.stubEnv('VITE_POLISH_CALENDAR', 'on')

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض' }
const KARACHI = { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', name: 'كراتشي' }

type M = {
  engine: typeof import('../../web/src/occasions/engine')
  rule: typeof import('../../web/src/occasions/eid-rule')
  home: typeof import('../../web/src/v2/home/occasions')
  cal: typeof import('../../web/src/v2/daily/calendar-model')
  fast: typeof import('../../web/src/v2/daily/fasting-model')
  line: typeof import('../../web/src/v2/daily/fasting-line')
  prem: typeof import('../../web/src/v2/polish/calendar/cal-premium-model')
  dev: typeof import('../../web/src/v2/daily/device-calendar')
  bells: typeof import('../../web/src/native/bells')
  plan: typeof import('../../web/src/native/calendar-plan')
  rem: typeof import('../../web/src/native/reminders')
  suhoor: typeof import('../../web/src/native/suhoor')
  widget: typeof import('../../web/src/native/widget-data')
  prayer: typeof import('../../web/src/daily/prayer')
  names: { ar: Record<string, string>; en: Record<string, string> }
}
let m: M
beforeAll(async () => {
  const at = <T,>(p: Promise<T>) => p
  const [engine, rule, home, cal, fast, line, prem, dev, bells, plan, rem, suhoor, widget, prayer] = await Promise.all([
    at(import('../../web/src/occasions/engine')),
    at(import('../../web/src/occasions/eid-rule')),
    at(import('../../web/src/v2/home/occasions')),
    at(import('../../web/src/v2/daily/calendar-model')),
    at(import('../../web/src/v2/daily/fasting-model')),
    at(import('../../web/src/v2/daily/fasting-line')),
    at(import('../../web/src/v2/polish/calendar/cal-premium-model')),
    at(import('../../web/src/v2/daily/device-calendar')),
    at(import('../../web/src/native/bells')),
    at(import('../../web/src/native/calendar-plan')),
    at(import('../../web/src/native/reminders')),
    at(import('../../web/src/native/suhoor')),
    at(import('../../web/src/native/widget-data')),
    at(import('../../web/src/daily/prayer')),
  ])
  const { TODAY } = await import('../../web/src/v2/daily/strings-today')
  m = { engine, rule, home, cal, fast, line, prem, dev, bells, plan, rem, suhoor, widget, prayer, names: { ar: TODAY.ar.events as Record<string, string>, en: TODAY.en.events as Record<string, string> } }
}, 120_000)

const addDays = (d: Ymd, k: number): Ymd => {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d + k))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
const iso = (d: Ymd) => `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
const local = (d: Ymd) => new Date(d.y, d.m - 1, d.d, 12)
const hijri = (d: Ymd) => m.engine.hijriOfDay(d, 0)!

/** The civil day of a Hijri date by the calendar. */
const found = new Map<string, Ymd>()
function dayOf(year: number, month: number, day: number): Ymd {
  const key = `${year}-${month}-${day}`
  if (!found.size) {
    // from January 2027: the years 1448 to 1452, once
    for (let i = 0; i < 366 * 5 + 30; i++) {
      const d = addDays({ y: 2027, m: 1, d: 1 }, i)
      const h = hijri(d)
      if (h) found.set(`${h.year}-${h.month}-${h.day}`, d)
    }
  }
  return found.get(key)!
}

type Eids = import('../../web/src/occasions/eid-rule').Eids
/** One thing the app says or plans: about which day, read on which day, and what it holds. */
type Said = { what: string; read: Ymd; eid?: Ymd; fast?: Ymd; text?: string }

/** Everything of one day `today`: what is read on it, and what is planned from it. */
function everything(today: Ymd, offset: number, eids: Eids, place = RIYADH): Said[] {
  const out: Said[] = []
  const now = local(today)
  const spots = (d: Ymd) => ({ read: today, about: d })
  // the home's line and pill (every home reads cardHijri)
  const eidOccasion = (n: { occasion: { key: string }; days: number } | null, what: string, day: Ymd) => {
    if (!n) return
    if ((n.occasion.key === 'eid_fitr' || n.occasion.key === 'eid_adha') && n.days <= 1) out.push({ what: `${what}: ${n.occasion.key} in ${n.days}`, read: day, eid: addDays(day, n.days) })
    if (n.occasion.key === 'arafah') out.push({ what: `${what}: arafah in ${n.days}`, read: day, fast: addDays(day, n.days) })
  }
  eidOccasion(m.home.cardHijri('ar', now, offset, eids).occasion, 'home', today)
  // the calendar's month as read today: its events and its fasting marks, and «غدًا …»
  for (const d of m.cal.monthAround(now, offset, eids, now) ?? []) {
    const about = { y: d.date.getFullYear(), m: d.date.getMonth() + 1, d: d.date.getDate() }
    const far = Math.abs(m.engine.daysApart(today, about)) > 1
    const f = m.fast.fastDayLocal(d.date, offset, eids, now)
    const s = spots(about)
    if (!far && d.events.some((e) => e.key === 'eid_fitr' || e.key === 'eid_adha')) out.push({ what: 'calendar event', read: s.read, eid: about })
    if (!far && f?.reasons.some((r) => r === 'eid_fitr' || r === 'eid_adha')) out.push({ what: 'calendar mark', read: s.read, eid: about })
    if (f?.kind === 'recommended' || d.fasting) out.push({ what: 'calendar «يُستحب»', read: s.read, fast: about })
  }
  const tomorrow = addDays(today, 1)
  const t = m.fast.fastDayLocal(local(tomorrow), offset, eids, now)
  const tl = m.line.tomorrowLine(t, local(tomorrow).getDay(), 'ar')
  if (tl) out.push({ what: '«غدًا»', read: today, text: tl.text, ...(/عيد/.test(tl.text) ? { eid: tomorrow } : {}), ...(t?.kind === 'recommended' ? { fast: tomorrow } : {}) })
  for (const u of m.prem.upcoming(now, offset, eids)) if (u.kind === 'occasion') eidOccasion({ occasion: { key: u.key }, days: u.days }, 'calendar «القادم»', today)
  // the widgets: sixty days written today, each read on its own day; and their list of fasting days, read on any day to its own
  for (let k = 0; k < 8; k++) {
    const d = addDays(today, k)
    if (m.widget.occasionOf('ar', local(d), offset, eids).occasion) eidOccasion(m.home.cardHijri('ar', local(d), offset, eids).occasion, 'widget', d)
    const f = m.fast.fastDayYmd(d, offset, eids)
    if (f?.reasons.some((r) => r === 'eid_fitr' || r === 'eid_adha')) out.push({ what: 'widget list', read: d, eid: d })
    if (f?.kind === 'recommended') out.push({ what: 'widget list «يُستحب»', read: d, fast: d })
  }
  // every notification planned today
  const extra = { ...m.rem.EXTRA_DEFAULTS, fastBid: true, fastMonThu: true, fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true }
  const input = { place, bells: [], ward: false, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', now: local(today), hijriOffset: offset, eids, extra, occasions: { on: true, off: [] }, days: 8 }
  const intended = Array.from({ length: 9 }, (_, k) => iso(addDays(today, k)))
  for (const a of [...m.bells.planAlerts(input as never), ...m.plan.calendarAlerts(input as never, { intended })]) {
    const evening = m.prayer.ymdIn(new Date(a.at), place.timeZone)
    const next = addDays(evening, 1)
    const text = `${a.title}\n${a.body}`
    const first = a.body.split('\n')[0]
    if (/غدًا عيد|عيد (الفطر|الأضحى)/.test(`${a.title} ${first}`)) out.push({ what: `notification ${a.kind}`, read: evening, eid: next, text })
    // «لا يُصام» is the prohibition, not a call
    if (a.kind.startsWith('fast') && !/لا يُصام/.test(first)) out.push({ what: `notification ${a.kind}`, read: evening, fast: next, text })
    if (a.kind === 'occasion' && /الست من شوال|عرفة/.test(text)) out.push({ what: 'notification season', read: evening, fast: next, text })
  }
  // the suhoor's alarms, every kind on
  const prefs = { ...m.suhoor.SUHOOR_DEFAULTS, on: true, monThu: true, white: true, days: intended }
  for (const s of m.suhoor.suhoorSlots({ place, method: 'UmmAlQura', asr: 'shafi', offset, prefs, now: local(today), days: 8, eids })) {
    const [y, mo, d] = s.day.split('-').map(Number)
    out.push({ what: `suhoor ${s.reason}`, read: today, fast: { y, m: mo, d } })
  }
  return out
}

const YEARS = [1448, 1449, 1450, 1451, 1452]
const near = (c: Ymd, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => addDays(c, from + i))
const same = (a: Ymd | null | undefined, b: Ymd | null | undefined) => !!a && !!b && iso(a) === iso(b)

/** The days walked: 25 Ramadan to 5 Shawwal round the Fitr, 5 to 14 Dhul-Hijjah round the Adha. */
const walk = (year: number) => {
  const fitr = dayOf(year, 10, 1)
  const adha = dayOf(year, 12, 10)
  return { fitr, adha, days: [...near(fitr, -6, 4), ...near(adha, -5, 4)] }
}

/** Room for the runner between two days (a year's walk is long, and the runner waits for a word). */
const breathe = () => new Promise<void>((r) => setImmediate(r))
async function check(year: number, moved: number | null, offsets: number[]) {
  const { fitr, adha, days } = walk(year)
  const A = moved === null ? { fitr: null, adha: null } : { fitr: addDays(fitr, moved), adha: addDays(adha, moved) }
  const forbidden = A.adha && A.fitr ? [A.fitr, ...near(A.adha, 0, 3)] : []
  let heard = 0
  for (const offset of offsets) {
    const eids = m.rule.eidsOf({ offset: 0, occasions: A.fitr ? { eidFitr: { on: true, date: iso(A.fitr) }, eidAdha: { on: true, date: iso(A.adha!) } } : {} }, ['Asia/Riyadh', 'Asia/Riyadh'])
    const known = { ...eids, at: undefined }
    for (const today of days) {
      await breathe()
      for (const s of everything(today, offset, known)) {
        heard++
        const at = `${year} announced ${moved === null ? 'nothing' : iso(A.fitr!) + ' ' + iso(A.adha!)} offset ${offset}, ${iso(today)}: ${s.what} ${s.text ?? ''}`
        if (s.eid) expect(same(s.eid, A.fitr) || same(s.eid, A.adha), `an Eid not announced on ${iso(s.eid)}: ${at}`).toBe(true)
        if (s.fast) expect(forbidden.some((f) => same(f, s.fast)), `a fast on ${iso(s.fast)}: ${at}`).toBe(false)
      }
    }
  }
  return heard
}

/** Nothing announced to the person: by a phone cut off since before each month, or by one in Karachi, connected, the Eids
 *  announced for the Kingdom alone. The days either Eid and Tashreeq may be are kept clear of every call to a voluntary fast: a
 *  month not read may have begun two days from the calendar's (the calendar's marks two days off or more stand as they were);
 *  and Ramadan's suhoor goes to its thirtieth day and not past it. */
async function doubted(year: number, who: 'cut off' | 'elsewhere', offsets: number[]) {
  const { fitr, adha, days } = walk(year)
  const long = hijri(addDays(fitr, -1)).day === 30
  const may = (day: Ymd, far: boolean) => {
    const [a, b] = [m.engine.daysApart(fitr, day), m.engine.daysApart(adha, day)]
    // (elsewhere the file read this month vouches for the Kingdom's Arafah, and the month there may begin a day later)
    const two = who === 'cut off' && !far
    return (a >= (long ? -1 : 0) && a <= (two ? 2 : 1)) || (b >= (two ? -2 : 0) && b <= (two ? 5 : 4))
  }
  const thirtieth = addDays(fitr, long ? -1 : 0)
  let heard = 0
  for (const offset of offsets)
    for (const today of days) {
      await breathe()
      const near = Math.abs(m.engine.daysApart(today, fitr)) < 40 ? fitr : adha
      const eids =
        who === 'cut off'
          ? m.rule.eidsOf({ offset: 0, occasions: {}, at: local(addDays(near, -40)).getTime() }, ['Asia/Riyadh', 'Asia/Riyadh'])
          : m.rule.eidsOf({ offset: 0, occasions: { eidFitr: { on: true, date: iso(fitr) }, eidAdha: { on: true, date: iso(adha) } }, at: local(today).getTime() }, ['Asia/Karachi', 'Asia/Karachi'])
      for (const s of everything(today, offset, eids, who === 'elsewhere' ? KARACHI : RIYADH)) {
        heard++
        const at = `${year} ${who} offset ${offset}, ${iso(today)}: ${s.what} ${s.text ?? ''}`
        if (s.eid) expect.unreachable(`an Eid not announced on ${iso(s.eid)}: ${at}`)
        if (!s.fast) continue
        // Arafah's name, with the line that the announcement decides under it, is no call (home/occasions.ts SIGHTED)
        if (/^(home|calendar «القادم»): arafah/.test(s.what)) continue
        if (s.what === 'suhoor ramadan') {
          if (who === 'cut off') expect(m.engine.daysApart(s.fast, thirtieth), `Ramadan's suhoor on ${iso(s.fast)}: ${at}`).toBeGreaterThanOrEqual(0)
          continue
        }
        const far = s.what.startsWith('calendar') && Math.abs(m.engine.daysApart(today, s.fast)) > 1
        if (may(s.fast, far)) expect.unreachable(`a fast on ${iso(s.fast)}: ${at}`)
      }
    }
  return heard
}

const LONG = 240_000
describe('nothing says «عيد» but the server, nothing calls to a fast on an Eid or in Tashreeq', () => {
  for (const year of YEARS) {
    it(`${year}: nothing announced`, async () => expect(await check(year, null, [0])).toBeGreaterThan(300), LONG)
    it(`${year}: announced on the calendar’s day, a day after it, a day before it`, async () => {
      for (const moved of [0, 1, -1]) expect(await check(year, moved, [0]), `moved ${moved}`).toBeGreaterThan(300)
    }, LONG)
  }
  it('the person’s own «±», from −2 to +2, moves no Eid: 1448, announced and not', async () => {
    for (const moved of [null, 0, 1, -1]) expect(await check(1448, moved, [-2, -1, 1, 2]), `moved ${moved}`).toBeGreaterThan(300)
  }, LONG)
})

describe('no word of the month, or a word that is not theirs: no call to a fast on a day either Eid may fall on', () => {
  for (const year of [1448, 1449, 1451]) {
    it(`${year}: a phone cut off since before each month`, async () => expect(await doubted(year, 'cut off', year === 1448 ? [0, -1, 1] : [0])).toBeGreaterThan(300), LONG)
    it(`${year}: Karachi, connected, the Kingdom's Eids announced`, async () => expect(await doubted(year, 'elsewhere', [0])).toBeGreaterThan(300), LONG)
  }
})

describe('the engine: an Eid announced ends Ramadan and Arafah on its day, whatever the offsets', () => {
  it('no Ramadan, last ten, ten days or Arafah on the day of an Eid announced, offsets −4 to +4', () => {
    const { fitr, adha } = walk(1448)
    for (const moved of [-1, 0, 1])
      for (let offset = -4; offset <= 4; offset++)
        for (const [key, day] of [['eidFitr', addDays(fitr, moved)], ['eidAdha', addDays(adha, moved)]] as const) {
          const t = m.prayer.dayTimes(RIYADH, day, { method: 'UmmAlQura', asr: 'shafi' })
          const c = { now: new Date((t.fajr.getTime() + t.maghrib.getTime()) / 2), timeZone: 'Asia/Riyadh', offset, config: { [key]: { on: true, date: iso(day) } }, times: () => ({ fajr: t.fajr.getTime(), maghrib: t.maghrib.getTime() }) }
          const on = m.engine.occasionsAt(c).filter((x) => x.inDays).map((x) => x.key)
          expect(on, `${key} ${iso(day)} offset ${offset}`).toEqual([key])
        }
  }, LONG)
  it('the six of Shawwal: from the day after the Eid announced; not announced, from the calendar’s third; never on the Eid', () => {
    const { fitr } = walk(1448)
    const on = { fastArafah: false, fastAshura: false, fastShawwal: true, fastDhulHijjah: false }
    const evenings = (eids: Eids) => near(fitr, -3, 6).filter((d) => m.rem.seasonFor(d, 0, on, eids)).map(iso)
    expect(evenings(m.rule.NO_EIDS)).toEqual([iso(addDays(fitr, 1))])
    for (const moved of [-1, 0, 1]) expect(evenings({ fitr: addDays(fitr, moved), adha: null })).toEqual([iso(addDays(fitr, moved))])
  })
  it('Arafah’s reminder: the evening before the day that is Arafah by the announcement; by the calendar only when the file was read that month', () => {
    const { adha } = walk(1448)
    const on = { fastArafah: true, fastAshura: false, fastShawwal: false, fastDhulHijjah: false }
    const evenings = (eids: Eids) => near(adha, -5, 3).filter((d) => m.rem.seasonFor(d, 0, on, eids)).map(iso)
    for (const moved of [-1, 0, 1]) expect(evenings({ fitr: null, adha: addDays(adha, moved) })).toEqual([iso(addDays(adha, moved - 2))])
    const ms = (d: Ymd) => Date.UTC(d.y, d.m - 1, d.d, 9)
    expect(evenings({ fitr: null, adha: null, at: ms(addDays(adha, -5)) })).toEqual([iso(addDays(adha, -2))])
    expect(evenings({ fitr: null, adha: null, at: ms(addDays(adha, -20)) })).toEqual([])
    expect(evenings({ fitr: null, adha: null, at: null })).toEqual([])
  })
})

describe('the words themselves', () => {
  it('the phone’s own calendar is given no Eid the server has not announced, and the one announced on its day', () => {
    const { fitr } = walk(1448)
    const today = local(addDays(fitr, -20))
    const keys = m.dev.YEARLY.map((e) => e.key)
    const spans = m.dev.occasionSpans(keys, today, 0, 3)
    expect(spans.length).toBeGreaterThan(10)
    expect(spans.filter((s) => s.key.startsWith('eid_'))).toEqual([])
    const day = addDays(fitr, 1)
    const told = m.dev.occasionSpans(keys, today, 0, 3, { fitr: day, adha: null }).filter((s) => s.key.startsWith('eid_'))
    expect(told.map((s) => [s.key, s.start.toDateString(), s.end.toDateString()])).toEqual([['eid_fitr', local(day).toDateString(), local(day).toDateString()]])
  }, LONG)
  it('two days before the calendar’s Eid it still counts down to it, with the line that the announcement decides', () => {
    const { fitr } = walk(1448)
    const at = (k: number) => m.home.cardHijri('ar', local(addDays(fitr, k)), 0).occasion
    expect(at(-2)).toMatchObject({ days: 2, occasion: { key: 'eid_fitr' } })
    for (const k of [-1, 0, 1]) expect(at(k)?.occasion.key).not.toBe('eid_fitr')
    expect(m.home.SIGHTED.has('eid_fitr')).toBe(true)
    // announced: tomorrow, then today
    const eids = { fitr, adha: null }
    expect(m.home.cardHijri('ar', local(addDays(fitr, -1)), 0, eids).occasion).toMatchObject({ days: 1, occasion: { key: 'eid_fitr' } })
    expect(m.home.cardHijri('ar', local(fitr), 0, eids).occasion).toMatchObject({ days: 0, occasion: { key: 'eid_fitr' } })
  })
})

describe('no way round the rule', () => {
  const files = (dir: string): string[] => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []))
  const src = () => files('web/src').filter((f) => !f.includes('/i18n/packs/'))
  it('the calendar’s table is read by the rule alone: eventsOn only in calendar-model.ts', () => {
    expect(src().filter((f) => /\beventsOn\(/.test(read(f)))).toEqual(['web/src/v2/daily/calendar-model.ts'])
  })
  it('every caller of a day’s words hands over what is known of the Eids', () => {
    const calls: [RegExp, RegExp][] = [
      [/\bcardHijri\(([^)]*)\)/g, /eids/],
      [/\bfastDayLocal\(((?:[^()]|\([^)]*\))*)\)/g, /eids/],
      [/\bfastDayYmd\(((?:[^()]|\([^)]*\))*)\)/g, /eids/],
      [/\bmonthAround\(((?:[^()]|\([^)]*\))*)\)/g, /eids/],
      [/\boccasionOf\(lang, ([^)]*)\)/g, /eids/],
    ]
    for (const f of src())
      for (const [call, must] of calls) for (const x of read(f).matchAll(call)) if (!/^\s*(export )?(function|const)/.test(read(f).slice(read(f).lastIndexOf('\n', x.index) + 1))) expect(must.test(x[1]), `${f}: ${x[0]}`).toBe(true)
  })
})
