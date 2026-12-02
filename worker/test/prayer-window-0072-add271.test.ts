// Add-on 0072-add271 §5: the one source of the prayer state (web/src/daily/prayer-window.ts) through prayerState, the
// page's, the home's and the widgets' (widget-data.ts windowsOfDay), with an injected clock: before Fajr, after Fajr and
// before sunrise, at sunrise and after it, between prayers, the moment each prayer enters, after Isha, at midnight and
// when the date changes, a change of place and of time zone, and the return from the background (a new instant read
// again). Cities from GeoNames (data/processed/cities.json): Taif, Makkah, Riyadh, and London in summer. No time is
// written here: every expected time is dayTimes's own (web/src/daily/prayer.ts), whose calculation is not changed.
import { describe, expect, it } from 'vitest'
import { dayTimes, nextPrayer, ymdIn, type DayTimes, type Ymd } from '../../web/src/daily/prayer'
import { prayerNow, prayerWindows } from '../../web/src/daily/prayer-window'
import { prayerState } from '../../web/src/v2/daily/prayer-state'
import { prayerOptions, resolvePrayer, type PrayerChoices } from '../../web/src/v2/daily/store'
import type { Place } from '../../web/src/daily/location'
import { windowsOfDay } from '../../web/src/native/widget-data'
import { nowShortText } from '../../web/src/v2/daily/prayer-now-text'

const MIN = 60_000
const DAY = 86_400_000
const AUTO: PrayerChoices = { choice: 'auto', asrChoice: 'auto' }
const place = (lat: number, lng: number, timeZone: string, country: string): Place => ({ lat, lng, timeZone, source: 'city', country })
const TAIF = place(21.2703, 40.4158, 'Asia/Riyadh', 'SA')
const MAKKAH = place(21.4266, 39.8256, 'Asia/Riyadh', 'SA')
const RIYADH = place(24.6877, 46.7219, 'Asia/Riyadh', 'SA')
const LONDON = place(51.5085, -0.1257, 'Europe/London', 'GB')
const CITIES: [string, Place, Ymd][] = [
  ['Taif', TAIF, { y: 2026, m: 12, d: 2 }],
  ['Makkah', MAKKAH, { y: 2026, m: 12, d: 2 }],
  ['Riyadh', RIYADH, { y: 2027, m: 6, d: 21 }],
  ['London (summer)', LONDON, { y: 2027, m: 6, d: 21 }],
]

const opts = (p: Place) => prayerOptions(resolvePrayer(AUTO, p))
const times = (p: Place, d: Ymd) => dayTimes(p, d, opts(p))
const shift = (d: Ymd, k: number): Ymd => {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d) + k * DAY)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
const at = (d: Date, ms = 0) => new Date(d.getTime() + ms)
/** The place's local midnight that starts a civil day (the first instant whose date there is `d`). */
const localMidnight = (p: Place, d: Ymd) => {
  let t = Date.UTC(d.y, d.m - 1, d.d) - 14 * 3600_000
  while (ymdIn(new Date(t), p.timeZone).d !== d.d) t += MIN
  return new Date(t)
}
const state = (p: Place, now: Date) => prayerState(p, now, AUTO)

describe.each(CITIES)('%s: the state through the day', (_name, p, d) => {
  const t = times(p, d)
  const y = times(p, shift(d, -1))
  const tm = times(p, shift(d, 1))

  it('the times are in order and the middle of the night falls after Isha and before the next Fajr', () => {
    expect(t.fajr < t.sunrise && t.sunrise < t.dhuhr && t.dhuhr < t.asr && t.asr < t.maghrib && t.maghrib < t.isha).toBe(true)
    expect(t.midnight > t.isha && t.midnight < tm.fajr).toBe(true)
  })

  it('before Fajr: no prayer is current (midnight has passed), Fajr is next, the bar the wait from midnight', () => {
    const s = state(p, at(t.fajr, -MIN))
    expect(s.now.current).toBeNull()
    expect(s.now.period).toBe('after_midnight')
    expect(s.next).toEqual({ name: 'fajr', at: t.fajr })
    expect(s.now.bar).toEqual({ from: y.midnight, to: t.fajr, kind: 'wait' })
    expect(s.now.done).toBeGreaterThan(0.9)
  })

  it('after Fajr and before sunrise: Fajr is current until sunrise, Dhuhr next, the bar Fajr → sunrise', () => {
    const now = at(t.fajr, 10 * MIN)
    const s = state(p, now)
    expect(s.now.current).toBe('fajr')
    expect(s.now.currentEndsAt).toEqual(t.sunrise)
    expect(s.now.endReason).toBe('sunrise')
    expect(s.next).toEqual({ name: 'dhuhr', at: t.dhuhr })
    expect(s.now.bar).toEqual({ from: t.fajr, to: t.sunrise, kind: 'prayer' })
    expect(s.now.done).toBeCloseTo((10 * MIN) / (t.sunrise.getTime() - t.fajr.getTime()), 6)
  })

  it('at sunrise and after it: no obligatory prayer, a wait until Dhuhr, never Fajr until Dhuhr', () => {
    for (const ms of [0, 1, 30 * MIN, t.dhuhr.getTime() - t.sunrise.getTime() - 1]) {
      const s = state(p, at(t.sunrise, ms))
      expect(s.now.current).toBeNull()
      expect(s.now.period).toBe('after_sunrise')
      expect(s.now.bar).toEqual({ from: t.sunrise, to: t.dhuhr, kind: 'wait' })
      expect(s.next).toEqual({ name: 'dhuhr', at: t.dhuhr })
    }
    expect(state(p, t.sunrise).now.done).toBe(0)
    expect(state(p, at(t.sunrise, -1)).now.current).toBe('fajr')
  })

  it('between prayers: Asr is current until Maghrib, Maghrib until Isha, Dhuhr until Asr', () => {
    const mid = (a: Date, b: Date) => new Date((a.getTime() + b.getTime()) / 2)
    expect(state(p, mid(t.dhuhr, t.asr)).now).toMatchObject({ current: 'dhuhr', currentEndsAt: t.asr, endReason: 'asr', next: 'asr' })
    expect(state(p, mid(t.asr, t.maghrib)).now).toMatchObject({ current: 'asr', currentEndsAt: t.maghrib, endReason: 'maghrib', next: 'maghrib' })
    expect(state(p, mid(t.maghrib, t.isha)).now).toMatchObject({ current: 'maghrib', currentEndsAt: t.isha, endReason: 'isha', next: 'isha' })
  })

  it('the moment each prayer enters: it is current from that instant, the one before until the instant before', () => {
    const five = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
    const before = [null, null, 'dhuhr', 'asr', 'maghrib'] as const
    five.forEach((n, i) => {
      expect(state(p, t[n]).now.current).toBe(n)
      expect(state(p, t[n]).now.done).toBe(0)
      expect(state(p, at(t[n], -1)).now.current).toBe(before[i])
      expect(state(p, at(t[n], -1)).next).toEqual({ name: n, at: t[n] })
    })
  })

  it('after Isha: Isha is current until the middle of the night, then Fajr of the next day is next', () => {
    const s = state(p, at(t.isha, MIN))
    expect(s.now).toMatchObject({ current: 'isha', currentEndsAt: t.midnight, endReason: 'midnight', next: 'fajr', nextAt: tm.fajr })
    expect(s.next).toEqual({ name: 'fajr', at: tm.fajr })
    expect(s.prev).toEqual({ name: 'isha', at: t.isha })
  })

  it('at the middle of the night: the chosen time of Isha has ended, a wait until Fajr', () => {
    const s = state(p, t.midnight)
    expect(s.now.current).toBeNull()
    expect(s.now.period).toBe('after_midnight')
    expect(s.now.bar).toEqual({ from: t.midnight, to: tm.fajr, kind: 'wait' })
    expect(state(p, at(t.midnight, -1)).now.current).toBe('isha')
  })

  it('when the date changes at the place: the same state on both sides of local midnight', () => {
    const m = localMidnight(p, shift(d, 1))
    const a = state(p, at(m, -1))
    const b = state(p, m)
    expect(b.now.current).toBe(a.now.current)
    expect(b.now.period).toBe(a.now.period)
    expect(b.now.bar).toEqual(a.now.bar)
    expect(b.next).toEqual(a.next)
    expect(b.next).toEqual({ name: 'fajr', at: tm.fajr })
  })

  it('the old line agrees: the next prayer is nextPrayer from the same source every quarter hour of the day', () => {
    const start = localMidnight(p, d).getTime()
    for (let k = 0; k < 96; k++) {
      const now = new Date(start + k * 15 * MIN)
      expect(state(p, now).next).toEqual(nextPrayer(p, now, p.timeZone, opts(p)))
    }
  })

  it('the widgets read the same windows: the day covered without gap, each line as the home writes it', () => {
    const start = localMidnight(p, d).getTime()
    const end = localMidnight(p, shift(d, 1)).getTime()
    const ws = windowsOfDay(start, end, y, t, tm, 'ar', p.timeZone)
    expect(ws[0].from).toBe(start)
    expect(ws[ws.length - 1].to).toBe(end)
    for (let i = 1; i < ws.length; i++) expect(ws[i].from).toBe(ws[i - 1].to)
    for (let k = 0; k < 96; k++) {
      const now = new Date(start + k * 15 * MIN)
      const w = ws.find((x) => x.from <= now.getTime() && now.getTime() < x.to)!
      const s = state(p, now)
      expect(w.current ?? null).toBe(s.now.current)
      expect(w.line).toBe(nowShortText(s.now, 'ar', p.timeZone))
      expect([w.barFrom, w.barTo, w.wait]).toEqual([s.now.bar.from.getTime(), s.now.bar.to.getTime(), s.now.bar.kind === 'wait'])
    }
  })
})

describe('London in summer: the night is short (twilight)', () => {
  const d = { y: 2027, m: 6, d: 21 }
  const t = times(LONDON, d)
  it('the middle of the night comes after local midnight, so just after midnight yesterday’s Isha is still current', () => {
    const m = localMidnight(LONDON, d)
    const y = times(LONDON, shift(d, -1))
    expect(y.midnight.getTime()).toBeGreaterThan(m.getTime())
    const s = state(LONDON, at(m, MIN))
    expect(s.now).toMatchObject({ current: 'isha', currentStart: y.isha, currentEndsAt: y.midnight, endReason: 'midnight' })
    expect(s.next).toEqual({ name: 'fajr', at: t.fajr })
  })
  it('every window from Isha to Fajr is non-empty for sixty days around the solstice', () => {
    for (let k = -30; k < 30; k++) {
      const day = shift(d, k)
      const ws = prayerWindows(times(LONDON, shift(day, -1)), times(LONDON, day), times(LONDON, shift(day, 1)))
      for (let i = 0; i < ws.length; i++) {
        expect(ws[i].to.getTime()).toBeGreaterThan(ws[i].from.getTime())
        if (i) expect(ws[i].from).toEqual(ws[i - 1].to)
      }
    }
  })
})

describe('a change of place and of time zone', () => {
  it('the same instant in Taif and in London gives each place its own state', () => {
    const d = { y: 2026, m: 12, d: 2 }
    const taif = times(TAIF, d)
    const now = at(taif.fajr, 20 * MIN)
    expect(state(TAIF, now).now.current).toBe('fajr')
    // 05:39 in Taif is 02:39 in London on a December night: midnight has passed there, Fajr is next.
    const l = state(LONDON, now)
    expect(l.now.current).toBeNull()
    expect(l.now.period).toBe('after_midnight')
    expect(l.next.name).toBe('fajr')
  })
  it('the same coordinates read in another time zone move the civil day, never the instants', () => {
    const now = at(times(RIYADH, { y: 2026, m: 12, d: 2 }).isha, 30 * MIN)
    const a = state(RIYADH, now)
    const b = state({ ...RIYADH, timeZone: 'Pacific/Auckland' }, now)
    expect(b.now.current).toBe(a.now.current)
    expect(b.now.currentEndsAt).toEqual(a.now.currentEndsAt)
    expect(b.next).toEqual(a.next)
  })
  it('London across the change to summer time (28 March 2027): every window contiguous', () => {
    const d = { y: 2027, m: 3, d: 28 }
    const ws = prayerWindows(times(LONDON, shift(d, -1)), times(LONDON, d), times(LONDON, shift(d, 1)))
    for (let i = 1; i < ws.length; i++) expect(ws[i].from).toEqual(ws[i - 1].to)
    const m = localMidnight(LONDON, shift(d, 1))
    expect(state(LONDON, at(m, -1)).next).toEqual(state(LONDON, m).next)
  })
})

describe('the return from the background', () => {
  it('the state is a function of the instant alone: hours later it is read again, not carried over', () => {
    const d = { y: 2026, m: 12, d: 2 }
    const t = times(TAIF, d)
    const before = state(TAIF, at(t.fajr, 5 * MIN))
    const after = state(TAIF, at(t.sunrise, 2 * 3600_000))
    expect(before.now.current).toBe('fajr')
    expect(after.now.current).toBeNull()
    expect(after.now.period).toBe('after_sunrise')
  })
})

describe('prayerNow guards', () => {
  it('where the middle of the night comes at or before Isha, Isha ends at Fajr and no empty window is made', () => {
    const y = times(TAIF, { y: 2026, m: 12, d: 1 })
    const base = times(TAIF, { y: 2026, m: 12, d: 2 })
    const tm = times(TAIF, { y: 2026, m: 12, d: 3 })
    const odd: DayTimes = { ...base, midnight: new Date(base.isha.getTime() - MIN) }
    const ws = prayerWindows(y, odd, tm)
    const isha = ws.filter((w) => w.current === 'isha')
    expect(isha[1]).toMatchObject({ from: odd.isha, to: tm.fajr, endReason: 'fajr' })
    expect(ws.some((w) => w.period === 'after_midnight' && w.from.getTime() >= odd.isha.getTime())).toBe(false)
    for (const w of ws) expect(w.to.getTime()).toBeGreaterThan(w.from.getTime())
    expect(prayerNow(y, odd, tm, at(odd.isha, 5 * MIN)).current).toBe('isha')
  })
})

describe('the words of the ends (go.md §1): Asr and Isha never «end»', () => {
  const d = { y: 2026, m: 12, d: 2 }
  const t = times(TAIF, d)
  it('Asr: the chosen time until the yellowing, in words with no clock time, and necessity until Maghrib with its time', async () => {
    const { TODAY } = await import('../../web/src/v2/daily/strings-today')
    const { PRAYER_NOW } = await import('../../web/src/v2/daily/strings-prayer-now')
    const s = state(TAIF, at(t.asr, 30 * MIN))
    const ar = nowShortText(s.now, 'ar', TAIF.timeZone)
    expect(ar).toContain('اصفرار الشمس')
    expect(ar).toContain('الضرورة')
    expect(ar).not.toContain('ينتهي')
    expect(nowShortText(s.now, 'en', TAIF.timeZone)).not.toMatch(/\bends?\b/)
    for (const k of ['asrShort', 'ishaShort'] as const) {
      expect(TODAY.ar[k]).not.toContain('ينتهي')
      expect(TODAY.en[k]).not.toMatch(/\bends?\b/)
    }
    for (const k of ['asrLine', 'ishaLine'] as const) {
      expect(PRAYER_NOW.ar[k]).not.toContain('ينتهي')
      expect(PRAYER_NOW.en[k]).not.toMatch(/\bends?\b/)
    }
    expect(PRAYER_NOW.ar.asrLine).toContain('آخر الوقت المختار: اصفرار الشمس، ووقت الضرورة إلى {m} {t}')
  })
  it('Isha: the chosen time until the middle of the night, with its time', () => {
    const s = state(TAIF, at(t.isha, 30 * MIN))
    const ar = nowShortText(s.now, 'ar', TAIF.timeZone)
    expect(ar).toContain('المختار')
    expect(ar).not.toContain('ينتهي')
  })
  it('after midnight: both sayings, Ibn Baz then Ibn Uthaymeen, each with its link, no choice of ours', async () => {
    const disputed = (await import('../../data/disputed-views.json')).default as unknown as { places: { where: string[]; views: { by_en: string; url: string; quote: string }[] }[] }
    const p = disputed.places.find((x) => x.where.includes('times:isha-after-midnight'))!
    expect(p.views.map((v) => v.by_en)).toEqual(['Ibn Baz', 'Ibn Uthaymeen'])
    expect(p.views[0].url).toMatch(/^https:\/\/binbaz\.org\.sa\/fatwas\/31571\//)
    expect(p.views[1].url).toMatch(/^https:\/\/binothaimeen\.net\/ar\/voice_library\/lessonDetails\/.+\/36716d0b-/)
  })
})
