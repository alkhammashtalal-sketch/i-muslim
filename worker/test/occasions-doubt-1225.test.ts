// The night after a month's twenty-ninth, for the look of Ramadan (relay/w1/0072-review-queue/review-occasions-art-1225.md,
// finding 7; islamic-art-1224.md: «الدخول والخروج: بإعلان الخادم لا بالحساب»; occasions/engine.ts `doubtfulEve`). Nobody knows on
// it whether the month goes on until it is announced: the lanterns neither go at a Maghrib and come back an hour later with the
// court's thirtieth, nor hang before Ramadan is announced; and what names a day (the card, the page, the count) names none. The
// months here are Umm al-Qura's: Ramadan 1448 has twenty-nine days (8 February to 8 March 2027), Sha'ban 1448 thirty, Sha'ban
// 1451 twenty-nine (Ramadan from 5 January 2030).
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hijriFileAt } from '../src/hijri-file'

const ROOT = path.resolve(import.meta.dirname, '../..')
const ZONE = process.env.TZ
const LONG = 120_000
const PLACES = {
  riyadh: { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' },
  karachi: { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', name: 'كراتشي', source: 'city', country: 'PK' },
  london: { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London', name: 'لندن', source: 'city', country: 'GB' },
} as const
type Where = keyof typeof PLACES
const FILE = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8')) as { occasions: Record<string, object> }
/** The server's file, with what was announced. */
const file = (o: { months?: Record<string, number>; fitr?: string } = {}) => JSON.stringify({ ...FILE, months: o.months ?? {}, occasions: { ...FILE.occasions, ...(o.fitr ? { eidFitr: { on: true, date: o.fitr, zones: ['Asia/Riyadh'] } } : {}) } })
/** What the server answers from each moment on; null: no network. */
let said: [string, string | null][] = []
const kept = new Map<string, string>()
beforeEach(() => {
  vi.stubEnv('VITE_OCC_LANTERNS', 'on')
  kept.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, String(v)), removeItem: (k: string) => void kept.delete(k) })
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('fetch', async (u: unknown) => {
    const now = said.filter(([t]) => Date.parse(t) <= Date.now()).at(-1)?.[1] ?? null
    if (now === null || !String(u).includes('hijri')) throw new Error('offline')
    return new Response(hijriFileAt(now, Date.now()), { headers: { 'content-type': 'application/json' } })
  })
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  if (ZONE === undefined) delete process.env.TZ
  else process.env.TZ = ZONE
})

async function phone(where: Where) {
  vi.resetModules()
  process.env.TZ = PLACES[where].timeZone
  kept.set('muslim.place.v1', JSON.stringify(PLACES[where]))
  const [store, occasions, prayer, react, dom] = await Promise.all([
    import('../../web/src/v2/daily/store'),
    import('../../web/src/occasions/occasion-store'),
    import('../../web/src/daily/prayer'),
    import('../../web/node_modules/react'),
    import('../../web/node_modules/react-dom/server'),
  ])
  const place = PLACES[where]
  const times = (d: string) => prayer.dayTimes(place, { y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)), d: Number(d.slice(8, 10)) }, store.prayerOptions(store.loadPrayerPrefs(place as never)))
  return { place, store, occasions, times, hook: <T,>(use: () => T): T => {
    let out: T | undefined
    dom.renderToStaticMarkup(react.createElement(() => ((out = use()), null)))
    return out as T
  } }
}
/** When Ramadan's look is wanted between two moments, looked at every ten minutes by a phone that reads the server's file each
 *  time: its spans, by the place's own clock. */
async function spans(where: Where, from: string, to: string): Promise<string[]> {
  const p = await phone(where)
  const clock = (ms: number) => new Date(ms).toLocaleString('sv-SE', { timeZone: p.place.timeZone }).slice(5, 16)
  const out: string[] = []
  let open: string | null = null
  for (let t = Date.parse(from); t <= Date.parse(to); t += 600_000) {
    vi.setSystemTime(t)
    p.store.forgetGlobalOffset()
    const on = p.occasions.wantedOccasions(await p.store.loadServerHijri().catch(() => p.store.lastServerHijri())).includes('ramadan')
    if (on && !open) open = clock(t)
    if (!on && open) {
      out.push(`${open} – ${clock(t - 600_000)}`)
      open = null
    }
  }
  if (open) out.push(`${open} –`)
  return out
}
const ALWAYS = '2026-01-01T00:00:00Z'
const END = ['2027-03-08T12:00:00+03:00', '2027-03-10T23:50:00+03:00'] as const

describe('the end of Ramadan 1448, twenty-nine days by the calendar', () => {
  it('the Eid announced for the morning: the lanterns go with the word, not before it', async () => {
    said = [[ALWAYS, file()], ['2027-03-08T19:30:00+03:00', file({ fitr: '2027-03-09' })]]
    expect(await spans('riyadh', ...END)).toEqual(['03-08 12:00 – 03-08 19:20'])
  }, LONG)
  it('thirty completed: they never went, and go at the thirtieth’s Maghrib', async () => {
    said = [[ALWAYS, file()], ['2027-03-08T19:30:00+03:00', file({ fitr: '2027-03-10' })]]
    expect(await spans('riyadh', ...END)).toEqual(['03-08 12:00 – 03-09 17:50'])
  }, LONG)
  it('nothing said, or no network: from the day’s Fajr the calendar decides', async () => {
    said = [[ALWAYS, file()]]
    expect(await spans('riyadh', ...END)).toEqual(['03-08 12:00 – 03-09 04:50'])
    said = []
    expect(await spans('riyadh', ...END)).toEqual(['03-08 12:00 – 03-09 04:50'])
  }, LONG)
  it('the Kingdom’s word is not another country’s: Karachi and London wait for their own Fajr', async () => {
    said = [[ALWAYS, file()], ['2027-03-08T19:30:00+03:00', file({ fitr: '2027-03-09' })]]
    expect(await spans('karachi', ...END)).toEqual(['03-08 14:00 – 03-09 05:30'])
    expect(await spans('london', ...END)).toEqual([expect.stringMatching(/^03-08 09:00 – 03-09 04:[345]0$/)])
  }, LONG)
  it('a personal «±» moves its own evening, and an Eid announced to them stands over it', async () => {
    said = [[ALWAYS, file()], ['2027-03-08T19:30:00+03:00', file({ fitr: '2027-03-09' })]]
    kept.set('muslim.hijri.offset.v1', '-1')
    expect(await spans('riyadh', ...END)).toEqual(['03-08 12:00 – 03-08 19:20'])
  }, LONG)
})

describe('the beginning', () => {
  it('Ramadan 1448, after thirty days of Sha’ban: at its Maghrib, as on the approved board', async () => {
    said = [[ALWAYS, file()]]
    expect(await spans('riyadh', '2027-02-06T12:00:00+03:00', '2027-02-08T12:00:00+03:00')).toEqual(['02-07 17:50 –'])
  }, LONG)
  it('announced a day before the calendar’s: with the word', async () => {
    said = [[ALWAYS, file()], ['2027-02-06T19:30:00+03:00', file({ months: { '1448-09': 1 } })]]
    expect(await spans('riyadh', '2027-02-06T12:00:00+03:00', '2027-02-08T12:00:00+03:00')).toEqual(['02-06 19:30 –'])
  }, LONG)
  it('after a Sha’ban of twenty-nine (1451): with the word, or at the day’s Fajr; never at a Maghrib nobody has spoken on', async () => {
    const eve = ['2030-01-04T12:00:00+03:00', '2030-01-06T12:00:00+03:00'] as const
    said = [[ALWAYS, file()]]
    expect(await spans('riyadh', ...eve)).toEqual(['01-05 05:20 –'])
    said = [[ALWAYS, file()], ['2030-01-04T19:30:00+03:00', file({ months: { '1451-09': 0 } })]]
    expect(await spans('riyadh', ...eve)).toEqual(['01-04 19:30 –'])
    // Sha'ban completed to thirty: the next evening, at its Maghrib
    said = [[ALWAYS, file()], ['2030-01-04T19:30:00+03:00', file({ months: { '1451-09': -1 } })]]
    expect(await spans('riyadh', ...eve)).toEqual(['01-05 17:20 –'])
  }, LONG)
})

describe('what names a day on that night names none', () => {
  it('the card and the page wait while the look stays; a reading keeps the last day as it was until it is left', async () => {
    said = [[ALWAYS, file()]]
    const p = await phone('riyadh')
    const look = async (iso: string, trigger: 'launch' | 'resume' | 'screen', atRest: boolean) => {
      vi.setSystemTime(new Date(iso))
      const keys = await p.occasions.refreshOccasions(trigger, atRest)
      return { shown: keys.includes('ramadan'), days: p.hook(p.occasions.useRamadanDays) }
    }
    expect(await look('2027-03-08T17:30:00+03:00', 'launch', true)).toEqual({ shown: true, days: true })
    // (outside the prayers' quiet windows: after Maghrib's and before Isha's)
    expect(await look('2027-03-08T18:50:00+03:00', 'resume', false)).toEqual({ shown: true, days: true })
    expect(await look('2027-03-08T18:51:00+03:00', 'screen', false)).toEqual({ shown: true, days: false })
    expect(await look('2027-03-09T08:00:00+03:00', 'resume', true)).toEqual({ shown: false, days: false })
    const { ramadanShownState } = await import('../../web/src/v2/daily/ramadan/ramadan-model')
    const now = new Date('2027-03-08T18:51:00+03:00')
    const by = p.occasions.timesAt(p.place, p.store.prayerOptions(p.store.loadPrayerPrefs(p.place as never)))
    expect(ramadanShownState(now, 'Asia/Riyadh', 0, false, by)).toMatchObject({ phase: 'off', dayN: undefined, ramadan: { year: 1448 } })
  }, LONG)
  it('the home’s count: none on the thirtieth nobody has said, by night or by day; the next prayer’s card then, as on any day', async () => {
    const p = await phone('riyadh')
    const { useHomeOccasion } = await import('../../web/src/v2/occasions-art/home-occasion')
    const title = async (iso: string, what: string) => {
      said = [[ALWAYS, what]]
      vi.setSystemTime(new Date(iso))
      p.store.forgetGlobalOffset()
      await p.store.loadServerHijri()
      p.occasions.resetOccasions()
      return p.hook(() => useHomeOccasion({ set: 'ramadan', lastTen: true } as never, 'ar', p.place as never, p.store.loadPrayerPrefs(p.place as never), new Date(iso)))?.title ?? null
    }
    // twenty-nine days by the calendar
    expect(await title('2027-03-08T16:00:00+03:00', file())).toBe('يبقى على الإفطار')
    expect(await title('2027-03-08T18:51:00+03:00', file())).toBeNull()
    // begun a day before the calendar's (7 February): 8 March is its thirtieth, or the Eid
    const early = { '1448-09': 1 }
    expect(await title('2027-03-07T16:00:00+03:00', file({ months: early }))).toBe('يبقى على الإفطار')
    for (const t of ['2027-03-07T18:51:00+03:00', '2027-03-08T04:00:00+03:00', '2027-03-08T16:00:00+03:00']) expect(await title(t, file({ months: early })), t).toBeNull()
    // and once it is said to be the thirtieth
    const told = file({ months: { ...early, '1448-10': 0 } })
    expect(await title('2027-03-07T20:51:00+03:00', told)).toBe('يبقى على أذان الفجر')
    expect(await title('2027-03-08T16:00:00+03:00', told)).toBe('يبقى على الإفطار')
  }, LONG)
  it('the page’s two lanterns stay with the home’s', () => {
    const page = fs.readFileSync(path.join(ROOT, 'web/src/v2/occasions-art/RamadanMihrab.tsx'), 'utf8')
    expect(page).toContain("const lamps = (state.phase === 'ramadan' || state.phase === 'off') && art?.set === 'ramadan'")
    for (const f of ['RamadanCard', 'RamadanPage']) expect(fs.readFileSync(path.join(ROOT, `web/src/v2/daily/ramadan/${f}.tsx`), 'utf8'), f).toContain('const shown = useRamadanDays()')
  })
})
