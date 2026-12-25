// prayers-first-1225 (DELIVERY-1.4 row 1.18; the fake clock's scenario 3, note N3): the 64 alerts iOS keeps are chosen
// with the prayers of the next seven days first, then the nearest of everything else (web/src/native/bells.ts planAlerts).
// Before, they were the nearest 64 of everything: with every reminder on (up to twenty a day) the adhan was planned for
// little more than three days, so a phone not opened for four lost its adhan with the reminders.
import { describe, expect, it, vi } from 'vitest'

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })

const { planAlerts, isBell, IOS_PENDING_LIMIT, PRAYER_FLOOR_DAYS } = await import('../../web/src/native/bells')
const { budgetPlan } = await import('../../web/src/native/goal-budget')
const { dayTimes, ymdIn } = await import('../../web/src/daily/prayer')
const { addDays } = await import('../../web/src/native/add-days')
type Input = Parameters<typeof planAlerts>[0]
type Alert = ReturnType<typeof planAlerts>[number]

const DAY = 86_400_000
const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const CITIES = {
  riyadh: { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' },
  oslo: { lat: 59.9127, lng: 10.7461, timeZone: 'Europe/Oslo' },
  jakarta: { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta' },
  newYork: { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York' },
} as const
// a winter night, the day before the clocks change in New York and in Oslo, a summer noon, the last evening of Ramadan
const MOMENTS = ['2026-12-25T00:33:00Z', '2027-03-13T17:00:00Z', '2027-03-27T21:59:30Z', '2027-06-21T10:00:00Z', '2027-03-08T15:30:00Z']
const REST = {
  ward: true,
  adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 },
  adhkarTexts: { title: 'مسلم', morning: 'm', evening: 'e', morningUrl: '/m', eveningUrl: '/e' },
  pre: { on: true, min: 15 },
  iqama: { on: true, min: { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } },
  wird: { on: true, prayer: 'isha', min: 15 },
} as unknown as Partial<Input>
const input = (city: keyof typeof CITIES, now: string, bells: readonly string[], rest: Partial<Input> = {}): Input =>
  ({ place: CITIES[city], method: 'MuslimWorldLeague', asr: 'shafi', lang: 'ar', bells, ward: false, now: new Date(now), ...rest }) as Input

/** The nearest `n` of everything, as they were chosen before: each kind planned by itself, together in time order. */
function nearest(i: Input, n = IOS_PENDING_LIMIT): Alert[] {
  const none = { ...i, bells: [], ward: false, adhkar: undefined, pre: undefined, iqama: undefined, wird: undefined, limit: undefined }
  const parts: Input[] = [
    ...i.bells.map((k) => ({ ...none, bells: [k] })),
    { ...none, ward: i.ward },
    { ...none, adhkar: i.adhkar },
    { ...none, pre: i.pre },
    { ...none, iqama: i.iqama },
    { ...none, wird: i.wird },
  ]
  return parts.flatMap((p) => planAlerts(p)).sort((a, b) => a.at - b.at || a.id - b.id).slice(0, n)
}
/** Every bell of the seven days, from the prayer engine itself. */
function week(i: Input): string[] {
  const now = i.now.getTime()
  const out: string[] = []
  for (let k = -1; k <= PRAYER_FLOOR_DAYS + 1; k++) {
    const t = dayTimes(i.place, addDays(ymdIn(i.now, i.place.timeZone), k), { method: i.method, asr: i.asr }) as unknown as Record<string, Date>
    for (const b of i.bells) if (t[b].getTime() > now && t[b].getTime() <= now + PRAYER_FLOOR_DAYS * DAY) out.push(`${b} ${t[b].getTime()}`)
  }
  return out.sort()
}
const bellsOf = (p: readonly Alert[], i: Input) => p.filter((a) => isBell(a.kind) && a.at <= i.now.getTime() + PRAYER_FLOOR_DAYS * DAY).map((a) => `${a.kind} ${a.at}`).sort()
const ids = (p: readonly { id: number }[]) => p.map((a) => a.id)

const cases = (Object.keys(CITIES) as (keyof typeof CITIES)[]).flatMap((c) => MOMENTS.map((m) => [c, m] as const))

describe('the prayers of seven days first', () => {
  it.each(cases)('%s, %s: every reminder on, every bell of the seven days is in the 64; the rest is the nearest of the others', (city, now) => {
    for (const bells of [FIVE, SIX]) {
      const i = input(city, now, bells, REST)
      const p = planAlerts(i)
      expect(p).toHaveLength(IOS_PENDING_LIMIT)
      expect(new Set(ids(p)).size).toBe(p.length)
      for (let k = 1; k < p.length; k++) expect(p[k].at).toBeGreaterThanOrEqual(p[k - 1].at)
      expect(p.every((a) => a.at > i.now.getTime())).toBe(true)
      expect(week(i).length).toBeGreaterThanOrEqual(bells.length * 7 - bells.length)
      expect(bellsOf(p, i)).toEqual(week(i))
      // the reason of the change: the nearest 64 of everything left some of them out
      expect(bellsOf(nearest(i), i).length).toBeLessThan(week(i).length)
      // the others: none left out that is nearer than one taken
      const others = p.filter((a) => !isBell(a.kind))
      const all = nearest({ ...i, bells: [] }, 1000)
      expect(ids(others)).toEqual(ids(all.slice(0, others.length)))
      expect(others.length).toBe(IOS_PENDING_LIMIT - week(i).length)
    }
  })

  it.each(cases)('%s, %s: up to nine alerts a day, the same 64 as before', (city, now) => {
    const { pre: _p, iqama: _i, ...light } = REST
    for (const [bells, rest] of [
      [SIX, {}],
      [FIVE, { ward: true }],
      [SIX, { ward: true, adhkar: REST.adhkar, adhkarTexts: REST.adhkarTexts }],
      [FIVE, { ...light, ward: true }],
      [['fajr'], light],
      [[], REST],
    ] as [readonly string[], Partial<Input>][]) {
      const i = input(city, now, bells, rest)
      expect(ids(planAlerts(i))).toEqual(ids(nearest(i)))
    }
  })

  it('fewer places than the prayers (a limit): the nearest prayers, never more than the limit', () => {
    for (const limit of [0, 1, 7, 20, 35, 40]) {
      const i = input('riyadh', MOMENTS[0], FIVE, { ...REST, limit })
      const p = planAlerts(i)
      expect(p).toHaveLength(limit)
      const w = planAlerts(input('riyadh', MOMENTS[0], FIVE))
      expect(ids(p.filter((a) => isBell(a.kind)))).toEqual(ids(w.slice(0, Math.min(limit, 35))))
    }
  })

  it('fewer days than seven asked for: the days asked for', () => {
    const i = input('riyadh', MOMENTS[0], FIVE, { ...REST, days: 2 })
    const p = planAlerts(i)
    expect(p.length).toBeLessThan(IOS_PENDING_LIMIT)
    expect(ids(p)).toEqual(ids(nearest(i, 1000)))
  })

  it.each(cases)('%s, %s: with the goals’ reminders in the same 64, every prayer of the seven days still there, and neither the goals nor the other reminders are left out whole', (city, m) => {
    const i = input(city, m, SIX, REST)
    const now = i.now.getTime()
    // one an hour (more than any person's), and one a day at an hour of its own
    for (const goals of [Array.from({ length: 60 }, (_, k) => ({ id: 900_000 + k, at: now + (k + 1) * 3_600_000, kind: 'goal' })), Array.from({ length: 14 }, (_, k) => ({ id: 900_000 + k, at: now + 5_400_000 + k * DAY, kind: 'goal' }))]) {
      const b = budgetPlan(planAlerts(i), goals as never, now)
      expect(b.alerts).toHaveLength(IOS_PENDING_LIMIT)
      expect(bellsOf(b.base, i)).toEqual(week(i))
      // one horizon for both: none left out, a goal or another reminder, that is nearer than one taken
      const other = (a: { kind: string }) => !isBell(a.kind) && !a.kind.startsWith('adhkar')
      const taken = [...b.goals, ...b.base.filter(other)]
      const last = Math.max(...taken.map((a) => a.at))
      expect(last - now).toBeGreaterThan(DAY / 3)
      expect(ids(b.goals)).toEqual(goals.filter((g) => g.at <= last).map((g) => g.id))
      expect(ids(b.base.filter(other))).toEqual(ids(planAlerts(i).filter((a) => other(a) && a.at <= last)))
      expect(b.goals.length).toBeGreaterThan(0)
    }
  })
})
