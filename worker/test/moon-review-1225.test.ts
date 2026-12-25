// What the independent review of the moon and the two Eids found (25 December 2026;
// relay/w1/0072-review-queue/review-moon-1225.md), each held by the app's own functions in the store's build (no VITE_ switch on),
// on a fake clock, the server's answer always through the server's own gate (worker/src/hijri-file.ts):
//   1. outside the Kingdom «منبّه السحور» rings on the thirtieth of Ramadan in doubt by a calendar of twenty-nine days as by one of
//      thirty (relay/w1/QUEUE.md 24 Dec 23:42 items 7 and 14);
//   2. a calendar of thirty days does not deny an Eid that may be announced: the Ramadan page and its card, the home's line, the
//      widgets' (item 6);
//   3. an app left open knows what a later read of the file settled, as its reminders do;
//   4. the Maghrib adhan tapped (item 12): the thirtieth the server has said opens «عند الإفطار»; and a tap with the Ramadan page
//      open already opens it too;
//   5. the last day's pages of «ختمة رمضان» stay on the page after its Maghrib, their reminder being after Isha;
//   6. the home's «تقويم الصيام» card, on a home kept drawn from one day to the next, calls to no fast on an Eid.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ymd } from '../../web/src/daily/prayer'
import { hijriFileAt } from '../src/hijri-file'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const ZONE = process.env.TZ
const LONG = 120_000
const PLACES = {
  riyadh: { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' },
  karachi: { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', name: 'كراتشي', source: 'city', country: 'PK' },
  jakarta: { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta', name: 'جاكرتا', source: 'city', country: 'ID' },
  london: { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London', name: 'لندن', source: 'city', country: 'GB' },
  newyork: { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York', name: 'نيويورك', source: 'city', country: 'US' },
} as const
type Place = keyof typeof PLACES
const DOUBT = 'إن أُعلن العيد فلا صيام اليوم، وإلا فأكمل الثلاثين'

const FILE = JSON.parse(read('web/public/config/hijri.json')) as { occasions: Record<string, object> }
const file = (o: { months?: Record<string, number>; fitr?: string; adha?: string; zones?: string[] } = {}) => {
  const eid = (date: string) => ({ on: true, date, zones: o.zones ?? ['Asia/Riyadh'] })
  return JSON.stringify({ ...FILE, months: o.months ?? {}, occasions: { ...FILE.occasions, ...(o.fitr ? { eidFitr: eid(o.fitr) } : {}), ...(o.adha ? { eidAdha: eid(o.adha) } : {}) } })
}
const net = { file: file() }
/** The app's minute clock (useNow): the hour it stands at in a home that has stayed drawn, or the phone's own. */
const minute = vi.hoisted(() => ({ at: null as Date | null }))
vi.mock('../../web/src/v2/daily/prayer-state', async (orig) => ({ ...(await orig<object>()), useNow: () => minute.at ?? new Date() }))
const kept = new Map<string, string>()
beforeEach(() => {
  net.file = file()
  minute.at = null
  kept.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, String(v)), removeItem: (k: string) => void kept.delete(k) })
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('fetch', async (u: unknown) => {
    if (!String(u).includes('hijri')) throw new Error('offline')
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
const ymd = (s: string): Ymd => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })
/** Each place's own clock in January to the first days of March, and in May where it has no summer time. */
const OFF = { riyadh: '+03:00', karachi: '+05:00', jakarta: '+07:00', london: '+00:00', newyork: '-05:00' } as const

/** A phone in a place, its first opening still to come. */
async function phone(where: Place = 'riyadh', user = 0) {
  vi.resetModules()
  kept.clear()
  process.env.TZ = PLACES[where].timeZone
  kept.set('muslim.place.v1', JSON.stringify(PLACES[where]))
  if (user) kept.set('muslim.hijri.offset.v1', String(user))
  const [store, hijri, eidStore, rule, home, fast, occ, ram, model, suhoor, widget, iftar, tap, android] = await Promise.all([
    import('../../web/src/v2/daily/store'),
    import('../../web/src/daily/hijri'),
    import('../../web/src/occasions/eid-store'),
    import('../../web/src/occasions/eid-rule'),
    import('../../web/src/v2/home/occasions'),
    import('../../web/src/v2/daily/fasting-model'),
    import('../../web/src/occasions/occasion-store'),
    import('../../web/src/v2/daily/ramadan/ramadan-model'),
    import('../../web/src/v2/daily/ramadan/parts/model'),
    import('../../web/src/native/suhoor'),
    import('../../web/src/native/widget-data'),
    import('../../web/src/native/widget-iftar'),
    import('../../web/src/native/iftar-tap'),
    import('../../web/src/native/android/adhan-tap'),
  ])
  const place = PLACES[where]
  const knows = () => {
    const server = store.lastServerHijri()
    return { server, offset: hijri.totalOffset(store.loadHijriOffset(), server.offset), eids: eidStore.knownEids(server) }
  }
  const opts = () => store.prayerOptions(store.loadPrayerPrefs(place as never))
  return {
    place,
    eidStore,
    fast,
    rule,
    tap,
    android,
    model,
    knows,
    opts,
    /** The app opened then, by the place's own clock: the server's file read again. */
    open: async (day: string, hour: string) => {
      vi.setSystemTime(new Date(`${day}T${hour}:00${OFF[where]}`))
      store.forgetGlobalOffset()
      await store.loadServerHijri()
    },
    /** The suhoor alarm's days from now, «?» on one in doubt; and the line of the last. */
    suhoor: (days = 12) => {
      const { server, offset, eids } = knows()
      const prefs = { ...suhoor.SUHOOR_DEFAULTS, on: true }
      const slots = suhoor.suhoorSlots({ place, method: 'UmmAlQura', asr: 'shafi', offset, prefs, now: new Date(), days, occasions: server.occasions, eids })
      return { days: slots.map((s) => `${s.day}${s.doubt ? '?' : ''}`), last: suhoor.suhoorAlerts(slots, prefs, 'ar', place.timeZone, () => 1).at(-1)?.body ?? null }
    },
    /** The days of the same alarm by the server's number that a closed phone reads for itself (the native sides' tags). */
    tagged: (g: number) => {
      const { server, eids } = knows()
      return suhoor
        .suhoorSlotsByGlobal({ place, method: 'UmmAlQura', asr: 'shafi', user, prefs: { ...suhoor.SUHOOR_DEFAULTS, on: true }, now: new Date(), days: 12, occasions: server.occasions, eids })
        .filter((s) => s.globals.includes(g))
        .map((s) => s.day)
    },
    /** The Ramadan page's state, and the count at its head. */
    page: () => {
      const { server, offset, eids } = knows()
      const shown = occ.wantedOccasions(server, new Date()).includes('ramadan')
      const s = ram.ramadanShownState(new Date(), place.timeZone, offset, shown, occ.timesAt(place, opts()), 'maghrib', eids)!
      return { state: s, said: [s.phase, s.ramadan.year, s.phase === 'ramadan' ? s.dayN : null, ram.cardShown(s)] }
    },
    /** The home's occasion line and the widgets' for the same day. */
    line: () => {
      const { offset, eids } = knows()
      const card = home.cardHijri('ar', new Date(), offset, eids)
      const now = new Date()
      return { home: card.unsaid ? 'announcement' : card.occasion && `${card.occasion.occasion.key} ${card.occasion.days}`, widget: widget.occasionOf('ar', new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12), offset, eids).occasion ?? null }
    },
    /** Whether the iftar's widget waits for the announcement on a day. */
    waits: (day: string) => {
      const { offset, eids } = knows()
      return iftar.waits(ymd(day), offset, eids)
    },
    tapped: (day: string) => {
      const { server, offset, eids } = knows()
      return tap.tapUrl('/today/times', 'maghrib', ymd(day), offset, server.occasions, eids)
    },
  }
}

describe('1. «منبّه السحور» on the thirtieth of Ramadan outside the Kingdom', () => {
  // 1448 has twenty-nine days by Umm al-Qura, the ninth of March its first of Shawwal; where the month began on the same day by a
  // sighting, that ninth is the thirtieth fast unless the moon is seen
  for (const where of ['karachi', 'jakarta', 'london', 'newyork'] as const)
    it(`${where}, 1448: it rings on 9 March 2027 with the line of both cases, and on no day after; by the person’s own «±» as well`, async () => {
      for (const [user, last, after] of [[0, '2027-03-09', '2027-03-10'], [-1, '2027-03-10', '2027-03-11'], [1, '2027-03-08', '2027-03-09']] as const) {
        const p = await phone(where, user)
        await p.open('2027-03-04', '12:00')
        const s = p.suhoor()
        expect([user, s.days.at(-1)]).toEqual([user, `${last}?`])
        expect(s.days.filter((d) => d.endsWith('?'))).toHaveLength(1)
        expect(s.last).toContain(DOUBT)
        // a phone that reads the server's number with the app closed keeps it too, and has no thirty-first
        expect([user, p.tagged(0).at(-1), p.tagged(0).includes(after)]).toEqual([user, last, false])
        // the other surfaces were already waiting on that day
        expect([p.waits(last), p.rule.thirtieth(ymd(last), p.knows().offset, p.knows().eids)]).toEqual([true, 'doubt'])
      }
    }, LONG)
  it('the Kingdom’s announcement is not theirs, and takes nothing away; one for their own zone does', async () => {
    const p = await phone('karachi')
    net.file = file({ fitr: '2027-03-09' })
    await p.open('2027-03-08', '23:00')
    expect(p.suhoor().days).toEqual(['2027-03-09?'])
    net.file = file({ fitr: '2027-03-09', zones: ['Asia/Riyadh', 'Asia/Karachi'] })
    await p.open('2027-03-08', '23:00')
    expect(p.suhoor().days).toEqual([])
  }, LONG)
  it('1451, thirty days by Umm al-Qura: as before, its thirtieth in doubt and no thirty-first', async () => {
    const p = await phone('karachi')
    await p.open('2030-01-30', '12:00')
    expect(p.suhoor().days.slice(-2)).toEqual(['2030-02-02', '2030-02-03?'])
  }, LONG)
})

describe('2. a calendar of thirty days does not deny an Eid that may be announced', () => {
  it('1451: from the Maghrib of the 29th, 2 February 2030, the page and its card say neither the thirtieth nor the next Ramadan', async () => {
    for (const where of ['riyadh', 'karachi'] as const) {
      const p = await phone(where)
      await p.open('2030-02-02', '12:00')
      expect([where, ...p.page().said]).toEqual([where, 'ramadan', 1451, 29, true])
      for (const [day, hour] of [['2030-02-02', '21:30'], ['2030-02-03', '03:30'], ['2030-02-03', '12:00']] as const) {
        await p.open(day, hour)
        expect([where, day, hour, ...p.page().said]).toEqual([where, day, hour, 'off', 1451, null, false])
        // what the alarm and the iftar's widget say at the same moments
        expect(p.waits('2030-02-03')).toBe(true)
      }
      expect(p.suhoor().days.filter((d) => !d.startsWith('2030-02-03'))).toEqual([])
    }
    // the month completed, or the Eid announced: the page says it at once
    const p = await phone()
    net.file = file({ fitr: '2030-02-04' })
    await p.open('2030-02-02', '21:30')
    expect(p.page().said).toEqual(['ramadan', 1451, 30, true])
    net.file = file({ fitr: '2030-02-03' })
    await p.open('2030-02-02', '21:30')
    expect(p.page().said.slice(0, 2)).toEqual(['before', 1452])
  }, LONG)
  it('1448 announced for 7 February, a day before Umm al-Qura: its thirtieth, 8 March, the same', async () => {
    const p = await phone()
    net.file = file({ months: { '1448-09': 1 } })
    await p.open('2027-03-07', '12:00')
    expect(p.page().said).toEqual(['ramadan', 1448, 29, true])
    for (const [day, hour] of [['2027-03-07', '21:30'], ['2027-03-08', '12:00']] as const) {
      await p.open(day, hour)
      expect([day, ...p.page().said]).toEqual([day, 'off', 1448, null, false])
      expect([day, p.suhoor().days.filter((d) => d >= '2027-03-08')]).toEqual([day, day === '2027-03-07' ? ['2027-03-08?'] : []])
    }
  }, LONG)
  it('the home’s line and the widget’s: «عيد الفطر · بعد يومين» is not said on the 29th; it is on the 28th, and once the thirty are announced', async () => {
    const p = await phone()
    await p.open('2030-02-01', '12:00')
    expect(p.line()).toEqual({ home: 'eid_fitr 3', widget: 'عيد الفطر · بعد ٣ أيام' })
    for (const hour of ['12:00', '21:30']) {
      await p.open('2030-02-02', hour)
      // nor «الأيام البيض بعد ١٤ يومًا», which would say that tomorrow is a day of fasting; the widget, with no room for the line, counts to nothing
      expect([hour, p.line()]).toEqual([hour, { home: 'announcement', widget: null }])
    }
    net.file = file({ fitr: '2030-02-04' })
    await p.open('2030-02-02', '21:30')
    expect(p.line()).toEqual({ home: 'eid_fitr 2', widget: 'عيد الفطر · بعد يومين' })
    // announced for the next day: said
    net.file = file({ fitr: '2030-02-03' })
    await p.open('2030-02-02', '21:30')
    expect(p.line()).toEqual({ home: 'eid_fitr 1', widget: 'عيد الفطر · غدًا' })
  }, LONG)
  it('in the Kingdom, the person’s own «±» a day later: on its doubtful thirtieth, and the day before it, the line counts to no Eid of theirs', async () => {
    const p = await phone('riyadh', -1)
    net.file = file({ months: { '1448-09': 1 } })
    await p.open('2027-03-06', '12:00')
    expect(p.line().home).toBe('eid_fitr 4')
    for (const day of ['2027-03-07', '2027-03-08']) {
      await p.open(day, '12:00')
      expect([day, p.line()]).toEqual([day, { home: 'announcement', widget: null }])
    }
  }, LONG)
  it('a calendar of twenty-nine days is as it was: 1448 through 7 March the count of days, on the 8th none', async () => {
    const p = await phone()
    await p.open('2027-03-07', '21:30')
    expect(p.line().home).toBe('eid_fitr 2')
    expect(p.page().said).toEqual(['ramadan', 1448, 29, true])
    await p.open('2027-03-08', '12:00')
    expect(p.line()).toEqual({ home: 'announcement', widget: null })
  }, LONG)
})

describe('3. an app left open', () => {
  /** What the screens know (useEids), beside what the planners know (knownEids). */
  const screens = async (p: Awaited<ReturnType<typeof phone>>) => {
    const { createElement } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    let got: unknown = null
    const Screen = () => {
      got = p.eidStore.useEids()
      return null
    }
    renderToStaticMarkup(createElement(Screen))
    return got as ReturnType<typeof p.eidStore.knownEids>
  }
  it('open since the first of May, the file read again on the eve of Arafah: the screens call to its fast as the reminder does', async () => {
    for (const where of ['riyadh', 'karachi'] as const) {
      const p = await phone(where)
      await p.open('2027-05-01', '12:00')
      const first = await screens(p)
      await p.open('2027-05-14', '21:30')
      const word = (eids: typeof first) => {
        const f = p.fast.fastDayYmd(ymd('2027-05-15'), p.knows().offset, eids, ymd('2027-05-14'))
        return [f?.reasons[0], f?.kind, f?.sighting]
      }
      // by the first read alone that ninth may be the Adha itself: named, and that the announcement decides
      expect([where, word(first)]).toEqual([where, ['arafah', null, true]])
      expect([where, word(p.knows().eids)]).toEqual([where, ['arafah', 'recommended', false]])
      expect([where, word(await screens(p))]).toEqual([where, ['arafah', 'recommended', false]])
    }
  }, LONG)
  it('a read that changes no Eid writes neither the reminders nor the widgets again', async () => {
    const p = await phone()
    await p.open('2027-05-01', '12:00')
    await screens(p)
    let n = 0
    for (const e of ['muslim:hijri', 'muslim:widgets']) window.addEventListener(e, () => n++)
    await p.open('2027-05-14', '21:30')
    expect((await screens(p)).at).toBe(Date.now())
    expect(n).toBe(0)
  }, LONG)
})

describe('4. the Maghrib adhan tapped', () => {
  it('the thirtieth the server has said opens «عند الإفطار», one in doubt the prayer times: on the phone’s own number, and by Android’s own link', async () => {
    const p = await phone()
    await p.open('2027-03-08', '18:10')
    expect(p.tapped('2027-03-08')).toBe(p.tap.IFTAR_URL)
    // begun a day early, nothing announced: 8 March may be the Eid
    net.file = file({ months: { '1448-09': 1 } })
    await p.open('2027-03-08', '18:10')
    expect([p.tapped('2027-03-08'), p.android.adhanTap('/today/times?tap=maghrib')]).toEqual(['/today/times', '/today/times'])
    // completed to thirty: 9 March is a day of fasting like the others
    net.file = file({ fitr: '2027-03-10' })
    await p.open('2027-03-09', '18:10')
    expect([p.tapped('2027-03-09'), p.android.adhanTap('/today/times?tap=maghrib')]).toEqual([p.tap.IFTAR_URL, p.tap.IFTAR_URL])
  }, LONG)
  it('with the Ramadan page open already: each tap is heard, a move to another page is not', async () => {
    const at = { pathname: '/today/ramadan', search: '', hash: '' }
    const go = (_s: unknown, _t: string, url: string) => {
      const u = new URL(url, 'https://x.invalid')
      Object.assign(at, { pathname: u.pathname, search: u.search, hash: u.hash })
    }
    vi.stubGlobal('location', at)
    vi.stubGlobal('history', { state: null, pushState: go, replaceState: go })
    const { IFTAR_URL, onIftarAsked } = await import('../../web/src/native/iftar-tap')
    const { navigate } = await import('../../web/src/quran/route')
    let asked = 0
    const stop = onIftarAsked(() => asked++)
    navigate(IFTAR_URL)
    expect(asked).toBe(1)
    // the app drops the open page's own query before it moves (NativeDevice.tsx onAlertTap)
    history.replaceState(null, '', '/today/ramadan')
    navigate(IFTAR_URL)
    expect(asked).toBe(2)
    history.replaceState(null, '', '/today/ramadan')
    navigate('/today/times')
    expect(asked).toBe(2)
    stop()
    navigate(IFTAR_URL)
    expect(asked).toBe(2)
    // the section opens and is brought to the top each time
    const src = read('web/src/v2/daily/ramadan/parts/RamadanParts.tsx')
    expect(src).toMatch(/onIftarAsked\(\(\) => \{\s+setPicked\(true\)\s+setAsked\(\(n\) => n \+ 1\)\s+\}\)/)
    expect(src).toMatch(/if \(asked\) box\.current\?\.scrollIntoView\(\{ block: 'start' \}\)\s+\}, \[asked\]\)/)
  }, LONG)
})

describe('5. «ختمة رمضان» on the evening of its last day', () => {
  it('8 March 2027: the plan stays on the page after the Maghrib, and no new one is offered; from the 9th it is gone', async () => {
    const p = await phone()
    const { createElement } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { useRamadanParts } = await import('../../web/src/v2/daily/ramadan/parts/RamadanParts')
    const { khatmaGoalId } = await import('../../web/src/v2/ramadan/khatma')
    const parts = () => {
      let got: ReturnType<typeof useRamadanParts> | null = null
      const Page = () => {
        got = useRamadanParts({ state: p.page().state, place: p.place, now: new Date(), offset: p.knows().offset, opts: p.opts() })
        return null
      }
      renderToStaticMarkup(createElement(Page))
      return got as unknown as ReturnType<typeof useRamadanParts>
    }
    const offered = () => {
      const { span, khatma } = parts()
      return !!span && p.model.khatmaOffered(span, khatma)
    }
    for (const plan of [false, true]) {
      if (plan) kept.set('muslim.goals.v1', JSON.stringify([{ id: khatmaGoalId(1448), title: 'ختمة رمضان', createdAt: '2027-02-08T09:00:00.000Z', doneDays: [] }]))
      await p.open('2027-03-08', '15:00')
      expect([plan, 'day', offered()]).toEqual([plan, 'day', plan])
      await p.open('2027-03-08', '21:30')
      expect(p.page().said[0]).toBe('off')
      expect([plan, 'evening', offered()]).toEqual([plan, 'evening', plan])
      await p.open('2027-03-09', '12:00')
      expect([plan, 'the 9th', offered()]).toEqual([plan, 'the 9th', false])
    }
  }, LONG)
})

describe('6. «تقويم الصيام» on a home kept from one day to the next', () => {
  it('drawn on Friday 14 May 2027, the app taken up again on Saturday: tomorrow is the Adha, and the card calls to no fast', async () => {
    const p = await phone()
    const { createElement } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { FastingCard } = await import('../../web/src/v2/home/yourday/NewCards')
    const { FAST } = await import('../../web/src/v2/daily/strings-fasting')
    const H = (await import('../../web/src/v2/home/yourday/strings')).HOME_CARDS.ar
    const card = () => renderToStaticMarkup(createElement(FastingCard))
    net.file = file({ adha: '2027-05-16' })
    await p.open('2027-05-14', '21:30')
    expect(card()).toContain('غدًا يوم عرفة: يُستحب صيامه')
    // a day on, the file read again: the card is still that first drawing (the clock of its mounting), its minute clock the hour's
    for (const [hour, says] of [['08:00', H.fastingOpen], ['21:30', 'غدًا عيد الأضحى: لا يُصام']] as const) {
      await p.open('2027-05-15', hour)
      minute.at = new Date()
      vi.setSystemTime(new Date('2027-05-14T21:30:00+03:00'))
      const said = card()
      expect([hour, said.includes(FAST.ar.status.rec), said.includes(says)]).toEqual([hour, false, true])
    }
  }, LONG)
})
