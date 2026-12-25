// The occasions' look by the announcement and not by a calculation, and on the welcome page (relay islamic-art-1224.md, its table and «الدخول
// والخروج: بإعلان الخادم لا بالحساب»; the independent reviews of 25 December: review-occasions-art-1225.md finding 7, review-moon-1225.md
// findings 3 and 4):
//   - Ramadan's first night waits for its name in the server's file, wherever the person is; with no word its first day comes by the calendar;
//   - the lanterns stay through the thirtieth nobody has called, and go with the Eid's word; what is counted on it waits;
//   - the count to an Eid nobody announced has its line on its last two days, an Eid announced has none;
//   - the welcome's lanterns and stars hang from the ayah's cloud, clear of «مسلم»'s medallion and of the roses; the crescent and the sun lit
//     lie over the painting's own;
//   - the date card takes its date again when the day turns; a translation's footnote marks go where its footnotes do not stand.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayTimes, type Ymd } from '../../web/src/daily/prayer'
import { eidsOf, NO_EIDS, ramadanAwaited } from '../../web/src/occasions/eid-rule'
import { withoutMarks } from '../../web/src/quran/footnote-marks'
import { byCalendar, cardHijri } from '../../web/src/v2/home/occasions'
import { artOf } from '../../web/src/v2/occasions-art/model'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const OPTS = { method: 'UmmAlQura' as const, asr: 'shafi' as const }
const ymd = (s: string): Ymd => {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d }
}
const CITIES = {
  riyadh: { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' },
  karachi: { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', name: 'كراتشي', source: 'city', country: 'PK' },
  jakarta: { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta', name: 'جاكرتا', source: 'city', country: 'ID' },
  london: { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London', name: 'لندن', source: 'city', country: 'GB' },
} as const
type City = keyof typeof CITIES
const at = (c: City, day: string) => dayTimes(CITIES[c], ymd(day), OPTS)
const MIN = 60_000

beforeEach(() => {
  vi.stubEnv('VITE_OCC_LANTERNS', 'on')
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.doUnmock('../../web/src/daily/location')
  vi.resetModules()
})
/** The store on a phone in a city, with the server's file as it was last read: `file`, read at `read` (ms). */
async function phone(city: City, file: { months?: Record<string, number>; occasions?: object } | null, readAt?: number, own = 0) {
  const m = new Map<string, string>([['muslim.place.v1', JSON.stringify(CITIES[city])]])
  if (file) m.set('muslim.hijri.server.v1', JSON.stringify({ at: readAt ?? 0, months: file.months ?? {}, occasions: file.occasions ?? {} }))
  if (own) m.set('muslim.hijri.offset.v1', String(own))
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: () => null, length: 0 })
  vi.resetModules()
  vi.doMock('../../web/src/daily/location', async (orig) => ({ ...(await orig<typeof import('../../web/src/daily/location')>()), deviceZone: () => CITIES[city].timeZone }))
  const occ = await import('../../web/src/occasions/occasion-store')
  const { lastServerHijri, refreshHijriCalendar } = await import('../../web/src/v2/daily/store')
  refreshHijriCalendar()
  return (now: number) => {
    vi.setSystemTime(now)
    const s = lastServerHijri()
    const keys = occ.wantedOccasions(s, new Date(now))
    return { keys, lingers: occ.ramadanLingers(s, new Date(now)), art: artOf(keys, true, occ.ramadanLingers(s, new Date(now)))?.set ?? null }
  }
}
const EVE = '2027-02-07' // 30 Sha'ban 1448 by Umm al-Qura
const FIRST = '2027-02-08' // 1 Ramadan 1448 by it
const LAST = '2027-03-08' // 29 Ramadan
const NEXT = '2027-03-09' // 1 Shawwal by it, or Ramadan's thirtieth

describe('Ramadan’s first night is the announcement’s', () => {
  it('no word yet: nothing at its Maghrib, nor in the night; its first day with its Fajr, by the calendar', async () => {
    for (const city of Object.keys(CITIES) as City[]) {
      const before = at(city, EVE).maghrib.getTime() - 3 * 3_600_000
      const look = await phone(city, {}, before)
      expect(look(at(city, EVE).maghrib.getTime() + 5 * MIN).keys, city).toEqual([])
      expect(look(at(city, FIRST).fajr.getTime() - 5 * MIN).keys, city).toEqual([])
      // (the app's own Fajr of the city, by its country's method, an hour from this one at most)
      expect(look(at(city, FIRST).sunrise.getTime()).keys, city).toEqual(['ramadan'])
      expect(look(at(city, FIRST).maghrib.getTime() + 5 * MIN).keys, city).toEqual(['ramadan'])
    }
  })
  it('the month named that evening: at once, in every city', async () => {
    for (const city of Object.keys(CITIES) as City[]) {
      const now = at(city, EVE).maghrib.getTime() + 5 * MIN
      expect((await phone(city, { months: { '1448-09': 0 } }, now))(now).art, city).toBe('ramadan')
    }
  })
  it('named a day later than the calendar: not that night, nor the day after it; the next night', async () => {
    const now = at('riyadh', EVE).maghrib.getTime() + 90 * MIN
    const look = await phone('riyadh', { months: { '1448-09': -1 } }, now)
    expect(look(now).keys).toEqual([])
    expect(look(at('riyadh', FIRST).dhuhr.getTime()).keys).toEqual([])
    expect(look(at('riyadh', FIRST).maghrib.getTime() + 5 * MIN).keys).toEqual(['ramadan'])
  })
  it('a file read after the month’s first midnight that says nothing of it leaves it to the calendar: no wait', () => {
    const day = ymd(FIRST)
    const midnight = Date.parse('2027-02-08T00:00:00+03:00')
    const eids = (at: number | null, months = {}) => eidsOf({ offset: 0, occasions: {}, at, months }, ['Asia/Riyadh'])
    expect(ramadanAwaited(day, 0, eids(null))).toBe(true)
    expect(ramadanAwaited(day, 0, eids(midnight - 1))).toBe(true)
    expect(ramadanAwaited(day, 0, eids(midnight))).toBe(false)
    expect(ramadanAwaited(day, 0, eids(midnight - 1, { '1448-09': 0 }))).toBe(false)
    expect(ramadanAwaited(day, 0, NO_EIDS)).toBe(false) // nothing given: not judged
    expect(ramadanAwaited(ymd('2027-02-09'), 0, eids(null))).toBe(false) // the second day waits for no one
  })
})

describe('the thirtieth nobody has called: the lanterns stay', () => {
  const evening = (c: City) => at(c, LAST).maghrib.getTime() + 20 * MIN
  it('from the Maghrib of the twenty-ninth to that of the day after, with nothing said or counted of it', async () => {
    for (const city of Object.keys(CITIES) as City[]) {
      const look = await phone(city, { months: { '1448-09': 0 } }, at(city, LAST).dhuhr.getTime())
      for (const now of [evening(city), at(city, NEXT).fajr.getTime() + MIN, at(city, NEXT).dhuhr.getTime()]) {
        const s = look(now)
        expect(s.keys, city).toEqual([])
        expect([s.lingers, s.art], city).toEqual([true, 'ramadan'])
      }
      const after = look(at(city, NEXT).maghrib.getTime() + 5 * MIN)
      expect([after.lingers, after.art], city).toEqual([false, null])
    }
  })
  it('the Eid announced: they go with the word, and its stars come at its Fajr', async () => {
    const look = await phone('riyadh', { months: { '1448-09': 0 }, occasions: { eidFitr: { on: true, date: NEXT, zones: ['Asia/Riyadh'] } } }, evening('riyadh'))
    expect(look(evening('riyadh'))).toEqual({ keys: [], lingers: false, art: null })
    expect(look(at('riyadh', NEXT).fajr.getTime() + 5 * MIN).art).toBe('eidFitr')
  })
  it('the month completed: Ramadan itself, and no doubt left', async () => {
    const look = await phone('riyadh', { months: { '1448-09': 0, '1448-10': -1 }, occasions: { eidFitr: { on: true, date: '2027-03-10', zones: ['Asia/Riyadh'] } } }, evening('riyadh'))
    const s = look(evening('riyadh'))
    expect(s.keys).toEqual(['ramadan', 'lastTen'])
    expect([s.lingers, s.art]).toEqual([false, 'ramadan'])
  })
  it('turned off by the server, nothing stays; and by «مظهر المناسبات»', async () => {
    const look = await phone('riyadh', { occasions: { ramadan: { on: false } } }, at('riyadh', LAST).dhuhr.getTime())
    expect(look(evening('riyadh'))).toEqual({ keys: [], lingers: false, art: null })
    expect(artOf([], false, true)).toBeNull()
    expect(artOf([], true, true)).toEqual({ set: 'ramadan', lastTen: true })
    // an Eid is never behind it
    expect(artOf(['eidFitr'], true, true)?.set).toBe('eidFitr')
  })
  it('the home counts to no iftar and no suhoor of it: the band is the next prayer’s', () => {
    expect(read('web/src/v2/occasions-art/home-occasion.ts')).toContain("thirtieth(ymdIn(c.at, place.timeZone), offset, eids) === 'doubt') return null")
  })
})

describe('the count that goes by the calendar says so (home/occasions.ts byCalendar)', () => {
  const eids = (o: object = {}) => eidsOf({ offset: 0, occasions: o as never, at: Date.parse('2027-03-01T10:00:00+03:00'), months: { '1448-09': 0 } }, ['Asia/Riyadh'])
  const line = (day: string, e = eids()) => {
    const c = cardHijri('ar', new Date(`${day}T12:00:00+03:00`), 0, e)
    return { key: c.occasion?.occasion.key, days: c.occasion?.days, note: byCalendar(c.occasion, e) }
  }
  it('an Eid nobody announced: on its last two days, not before', () => {
    expect(line('2027-03-05')).toEqual({ key: 'eid_fitr', days: 4, note: false })
    expect(line('2027-03-06')).toEqual({ key: 'eid_fitr', days: 3, note: true })
    expect(line('2027-03-07')).toEqual({ key: 'eid_fitr', days: 2, note: true })
  })
  it('announced, it is the announcement: no line', () => {
    const told = eids({ eidFitr: { on: true, date: '2027-03-10', zones: ['Asia/Riyadh'] } })
    expect(line('2027-03-08', told)).toEqual({ key: 'eid_fitr', days: 2, note: false })
    expect(line('2027-03-09', told)).toEqual({ key: 'eid_fitr', days: 1, note: false })
  })
  it('Ramadan and Arafah as before: the day before and the day itself; Ramadan no more once the server has named it', () => {
    const o = (key: string, days: number) => ({ occasion: { key } as never, days })
    for (const k of ['ramadan', 'arafah']) expect([0, 1, 2].map((d) => byCalendar(o(k, d)))).toEqual([true, true, false])
    for (const k of ['ashura', 'white_days', 'sacred_rajab', 'dhul_hijjah_ten']) expect([0, 1, 2].some((d) => byCalendar(o(k, d))), k).toBe(false)
    expect(byCalendar(null)).toBe(false)
    expect(line('2027-02-07', eidsOf({ offset: 0, occasions: {}, at: 1, months: {} }, ['Asia/Riyadh']))).toEqual({ key: 'ramadan', days: 1, note: true })
    expect(line('2027-02-07')).toEqual({ key: 'ramadan', days: 1, note: false }) // (named: eids() above)
  })
  it('the home’s hero writes it, and the date card’s line does not say it twice', () => {
    expect(read('web/src/v2/home/mihrab/MihrabHome.tsx')).toContain('{byCalendar(occ, eids) && (')
    expect(read('web/src/v2/home/mihrab/mihrab.css')).toMatch(/:root\[data-home-look='mihrab'\] \.dc-occ-note\[data-near\] \{\s*display: none;/)
    // the rest of the days it stands under the belt, clear of it (its -6 px of the date card's put the belt over its letters)
    expect(read('web/src/v2/home/mihrab/mihrab.css')).toMatch(/:root\[data-home-look='mihrab'\] \.dc-occ-note \{\s*margin-top: 24px;/)
  })
  it('the date card takes its date again when the day turns', () => {
    const s = read('web/src/v2/home/DayCard.tsx')
    expect(s).toContain('return useMemo(() => clock, [clock.toDateString()])')
    // and «آية اليوم» with it
    expect(s.match(/const now = useToday\(\)/g)).toHaveLength(2)
    expect(s).not.toMatch(/const \[now\] = useState/)
  })
})

describe('the welcome page (WelcomeOccasion.tsx)', () => {
  const png = (f: string) => {
    const b = fs.readFileSync(path.join(ROOT, 'web/src/v2/occasions-art/art', f))
    expect(b.toString('ascii', 12, 16)).toBe('VP8X')
    return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]
  }
  it('two ornaments under the cloud’s gold rim, level, clear of the medallion and the roses', async () => {
    const W = await import('../../web/src/v2/occasions-art/WelcomeOccasion')
    const { ART, SWAY_DEG } = await import('../../web/src/v2/occasions-art/model')
    // the ring of «مسلم»: its centre (660.5, 1145.4) of the painting and its gold's outer radius, 225; the roses beside it come in to 49 of 440
    const ring = { x: 660.5 / 3, y: 1145.4 / 3, r: 225 / 3 }
    for (const set of ['ramadan', 'eidFitr', 'eidAdha'] as const) {
      const { inner, outer } = W.welcomePairs(set)
      expect(outer).toBeNull()
      const p = inner!
      expect(p.x[0] + p.x[1]).toBe(440)
      expect(Math.abs(p.top[0] - p.top[1]), set).toBeLessThan(1)
      for (const i of [0, 1] as const) {
        // its ring's top just under the rim: it hangs from it, and none of it is hidden
        expect(p.top[i] - W.rimAt(p.x[i])).toBe(-1)
        const h = p.bottom - p.top[i]
        const half = (ART[p.art].w * h) / ART[p.art].h / 2 + Math.sin((SWAY_DEG * Math.PI) / 180) * h
        const away = Math.abs(p.x[i] - ring.x) - half
        expect(away, set).toBeGreaterThan(ring.r + 8)
        if (set !== 'ramadan') expect(i ? 440 - (p.x[i] + half) : p.x[i] - half, set).toBeGreaterThan(44)
      }
    }
  })
  it('each light lies over the painting’s own drawing, at its scale', async () => {
    const { LIGHTS } = await import('../../web/src/v2/occasions-art/WelcomeOccasion')
    expect(png('wl-moon.webp')).toEqual([LIGHTS.moon.size, LIGHTS.moon.size])
    expect(png('wl-sun.webp')).toEqual([LIGHTS.sun.size, LIGHTS.sun.size])
    // the crescent (316–450 by 434–582 of the painting) and the sun (823–1043 by 401–617) inside them, 60 and more from every side
    for (const [l, x0, y0, x1, y1] of [[LIGHTS.moon, 316, 434, 450, 582], [LIGHTS.sun, 823, 401, 1043, 617]] as const)
      for (const room of [x0 - l.x, y0 - l.y, l.x + l.size - x1, l.y + l.size - y1]) expect(room).toBeGreaterThanOrEqual(60)
  })
  it('seen once the page is drawn, not in the launch screen; decoration alone; at rest with reduced motion', () => {
    const css = read('web/src/v2/occasions-art/occ-art.css')
    expect(css).toMatch(/\.wl-occ \{[^}]*opacity: 0;/)
    expect(css).toMatch(/\.wl-drawn \.wl-occ \{\s*opacity: 1;/)
    expect(css).toMatch(/\.wl:not\(\.wl-drawn\) \.wl-occ \* \{\s*animation-play-state: paused;/)
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.wl-occ \{\s*transition: none;\s*\}\s*\.oa-lit \{\s*animation: none;/)
    expect(read('web/src/v2/occasions-art/WelcomeOccasion.tsx')).toContain('data-testid="welcome-occasion" aria-hidden="true"')
    // under the cloud and the pill: drawn before them
    const w = read('web/src/v2/welcome/Welcome.tsx')
    expect(w.indexOf('<WelcomeOccasion ')).toBeGreaterThan(w.indexOf('className="wl-paint"'))
    expect(w.indexOf('<WelcomeOccasion ')).toBeLessThan(w.indexOf('className="wl-lang"'))
    expect(w.indexOf('<WelcomeOccasion ')).toBeLessThan(w.indexOf('<AyahCloud '))
  })
})

describe('a translation’s footnote marks', () => {
  it('go with the space before them, and nothing else of the text', () => {
    expect(withoutMarks('اللہ تعالیٰ بے نیاز ہے.[1]')).toBe('اللہ تعالیٰ بے نیاز ہے.')
    expect(withoutMarks('لوگوں کے مالک کی[1] (اور).')).toBe('لوگوں کے مالک کی (اور).')
    expect(withoutMarks('چاہے[1] ،')).toBe('چاہے،')
    expect(withoutMarks('Say [12], «He is Allah».')).toBe('Say, «He is Allah».')
    expect(withoutMarks('no mark [here], 1448')).toBe('no mark [here], 1448')
  })
  it('the suras of the adhkar are written without them', () => {
    expect(read('web/src/v2/daily/adhkar/QuranBox.tsx')).toContain('{withoutMarks(r.meaning)}')
  })
})
