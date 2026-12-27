// «منبّه السحور» (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §2; web/src/native/suhoor.ts,
// suhoor-device.ts): the days of Ramadan with both Hijri offsets (−2…+2), its first and last day, the optional days
// without a day «لا يُصام», the minutes and their default, the snooze never past the Fajr adhan, the 64's order (no
// prayer leaves for a suhoor, no suhoor for a goal), no goal within two minutes, the sound never the adhan, which way it
// rings on each phone, and the words in the 32 languages. With a fake clock throughout (r140/fake-clock-plan.md).
import fs from 'node:fs'
import { afterAll, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())
afterAll(() => vi.unstubAllGlobals())

const S = await import('../../web/src/native/suhoor')
const { suhoorSide } = await import('../../web/src/native/suhoor-device')
const { SUHOOR_TEXT } = await import('../../web/src/native/suhoor-strings')
const { RAMADAN_PARTS } = await import('../../web/src/v2/daily/ramadan/parts/strings')
const { planAlerts, alertId, IOS_PENDING_LIMIT, ALL_KINDS } = await import('../../web/src/native/bells')
const { budgetPlan, PRAYER_FLOOR_DAYS, isBell } = await import('../../web/src/native/goal-budget')
const { reschedule } = await import('../../web/src/native/notify')
const { dayTimes } = await import('../../web/src/daily/prayer')
const { hijriParts } = await import('../../web/src/daily/hijri')
const { fastDayYmd } = await import('../../web/src/v2/daily/fasting-model')
const { LANG_REGISTRY } = await import('../../shared/langs')
const G = await import('../../web/src/daily/goal-reminders')
type NotifyApi = import('../../web/src/native/notify').NotifyApi
type SuhoorPrefs = import('../../web/src/native/suhoor').SuhoorPrefs

const DAY = 86_400_000
const MIN = 60_000
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const ON: SuhoorPrefs = { ...S.SUHOOR_DEFAULTS, on: true }
const ymd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d }
}
const slots = (now: string, prefs: Partial<SuhoorPrefs> = {}, offset = 0, place = RIYADH, days?: number) =>
  S.suhoorSlots({ place, method: 'UmmAlQura', asr: 'shafi', offset, prefs: { ...ON, ...prefs }, now: new Date(now), days })
const fajrOf = (day: string, place = RIYADH) => dayTimes(place, ymd(day), { method: 'UmmAlQura', asr: 'shafi' }).fajr.getTime()
const hijri = (day: string, offset = 0) => hijriParts(new Date(`${day}T12:00:00Z`), offset, 'UTC')!

describe('the days: Ramadan 1448 by Umm al-Qura with the offsets', () => {
  it('off by default, and off plans nothing', () => {
    expect(S.SUHOOR_DEFAULTS.on).toBe(false)
    expect(S.loadSuhoorPrefs()).toEqual(S.SUHOOR_DEFAULTS)
    expect(slots('2027-02-01T00:00:00Z', { on: false })).toEqual([])
  })
  it('on: every day of Ramadan and no other, first 8 February 2027, last 8 March (29 days)', () => {
    const s = slots('2027-01-25T00:00:00Z')
    expect(s.map((x) => x.reason).every((r) => r === 'ramadan')).toBe(true)
    expect(s[0].day).toBe('2027-02-08')
    expect(s.at(-1)!.day).toBe('2027-03-08')
    expect(s).toHaveLength(29)
    for (const x of s) expect(hijri(x.day).month).toBe(9)
  })
  for (const offset of [-2, -1, 0, 1, 2])
    it(`offset ${offset}: the first day moves by it, every day is Ramadan after the offset, and 29 or 30 days`, () => {
      const s = slots('2027-01-25T00:00:00Z', {}, offset)
      const first = new Date(Date.UTC(2027, 1, 8) - offset * DAY).toISOString().slice(0, 10)
      expect(s[0].day).toBe(first)
      for (const x of s) expect(hijri(x.day, offset).month).toBe(9)
      expect([29, 30]).toContain(s.length)
      // the day before the first and the day after the last are not Ramadan
      const before = new Date(Date.parse(`${s[0].day}T12:00:00Z`) - DAY).toISOString().slice(0, 10)
      const after = new Date(Date.parse(`${s.at(-1)!.day}T12:00:00Z`) + DAY).toISOString().slice(0, 10)
      expect(hijri(before, offset).month).toBe(8)
      expect(hijri(after, offset).month).toBe(10)
    })
  it('each alarm is its day’s Fajr minus the minutes, before the Fajr adhan', () => {
    for (const minutes of S.SUHOOR_MINUTES) {
      const s = slots('2027-01-25T00:00:00Z', { minutes })
      for (const x of s) {
        expect(x.fajr).toBe(fajrOf(x.day))
        expect(x.at).toBe(x.fajr - minutes * MIN)
      }
    }
  })
  it('the minutes offered and the default (spec Q2, pending): 15 30 45 60 90, 45; anything else reads as 45', () => {
    expect([...S.SUHOOR_MINUTES]).toEqual([15, 30, 45, 60, 90])
    expect(S.SUHOOR_DEFAULT_MINUTES).toBe(45)
    expect(S.normalizeSuhoor({ minutes: 20 as never }).minutes).toBe(45)
    expect(S.normalizeSuhoor({ on: 'yes' as never, sound: 'adhan' as never })).toEqual(S.SUHOOR_DEFAULTS)
  })
  it('in the middle of the night of a fast: tonight’s alarm still ahead stays, one passed is not set', () => {
    const s = slots('2027-02-15T23:00:00Z') // 02:00 in Riyadh, 16 Feb: tonight's suhoor ~04:13
    expect(s[0].day).toBe('2027-02-16')
    const late = slots(new Date(fajrOf('2027-02-16') - 44 * MIN).toISOString())
    expect(late[0].day).toBe('2027-02-17')
  })
  it('the lead: an alarm less than a minute ahead is not set (a renewal never races it)', () => {
    const at = fajrOf('2027-02-16') - 45 * MIN
    expect(slots(new Date(at - 61_000).toISOString())[0].day).toBe('2027-02-16')
    expect(slots(new Date(at - 59_000).toISOString())[0].day).toBe('2027-02-17')
  })
})

describe('the other fasting days (the person’s choice)', () => {
  it('Monday and Thursday: those weekdays alone, besides Ramadan', () => {
    const s = slots('2026-12-10T00:00:00Z', { monThu: true }).filter((x) => x.reason !== 'ramadan')
    expect(s.length).toBeGreaterThan(10)
    for (const x of s) expect([1, 4]).toContain(new Date(`${x.day}T12:00:00Z`).getUTCDay())
  })
  it('the white days: the 13th, 14th and 15th', () => {
    const s = slots('2026-12-10T00:00:00Z', { white: true }).filter((x) => x.reason !== 'ramadan')
    expect(s.length).toBeGreaterThanOrEqual(3)
    for (const x of s) expect([13, 14, 15]).toContain(hijri(x.day).day)
  })
  it('never Eid al-Fitr nor the days of Tashreeq (13 Dhul-Hijjah though white); the days before Ramadan keep a fast of habit: eid-doubt-1224, 2c', () => {
    for (const from of ['2027-01-20T00:00:00Z', '2027-03-01T00:00:00Z', '2027-05-01T00:00:00Z']) {
      const s = slots(from, { monThu: true, white: true })
      for (const x of s.filter((y) => y.reason !== 'ramadan')) expect(fastDayYmd(ymd(x.day), 0)?.kind, x.day).not.toBe('not')
    }
    const may = slots('2027-05-01T00:00:00Z', { white: true }).filter((x) => hijri(x.day).month === 12)
    expect(may.map((x) => hijri(x.day).day)).toEqual([14, 15])
    const eid = slots('2027-03-01T00:00:00Z', { monThu: true, white: true })
    expect(eid.some((x) => hijri(x.day).month === 10 && hijri(x.day).day === 1)).toBe(false)
    // and that is what the settings say of the days it leaves out, no more
    expect(RAMADAN_PARTS.ar.otherNote).toBe('لا يرنّ في العيدين ولا أيام التشريق.')
  })
  it('off: none of them', () => {
    expect(slots('2026-12-10T00:00:00Z').filter((x) => x.reason !== 'ramadan')).toEqual([])
  })
})

describe('the snooze never passes the Fajr adhan', () => {
  it('ten minutes, offered while it rings at least a minute before Fajr', () => {
    const fajr = Date.parse('2027-02-16T01:13:00Z')
    expect(S.snoozeUntil(fajr - 15 * MIN, fajr)).toBe(fajr - 5 * MIN)
    expect(S.snoozeUntil(fajr - 11 * MIN, fajr)).toBe(fajr - MIN)
    expect(S.snoozeUntil(fajr - 10.5 * MIN, fajr)).toBeNull()
    expect(S.snoozeUntil(fajr + MIN, fajr)).toBeNull()
  })
  it('snoozed again and again from every minute choice: never at or after Fajr', () => {
    for (const minutes of S.SUHOOR_MINUTES) {
      const fajr = fajrOf('2027-02-20')
      let t: number | null = fajr - minutes * MIN
      let n = 0
      while (t !== null) {
        expect(t).toBeLessThan(fajr)
        t = S.snoozeUntil(t, fajr)
        n++
      }
      expect(n).toBe(Math.floor((minutes * MIN - S.SUHOOR_SNOOZE_MARGIN_MS) / S.SUHOOR_SNOOZE_MS) + 1)
    }
  })
})

describe('the far north: a day without a Fajr has no alarm', () => {
  it('Longyearbyen in June (the midnight sun): every slot is still before its own Fajr, and a NaN Fajr is skipped', () => {
    const north = { lat: 78.22, lng: 15.65, timeZone: 'Arctic/Longyearbyen' }
    const s = slots('2027-06-01T00:00:00Z', { monThu: true }, 0, north)
    for (const x of s) {
      expect(Number.isFinite(x.fajr)).toBe(true)
      expect(x.at).toBeLessThan(x.fajr)
    }
  })
})

describe('the 64: the prayers first, then the suhoor, then the rest, then the goals', () => {
  const NOW = new Date('2027-02-10T12:00:00Z')
  const everything = { bells: ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: true, adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 }, pre: { on: true, min: 10 }, iqama: { on: true, min: { fajr: 20, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } } }
  const base = () =>
    planAlerts({ place: RIYADH, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, adhkarTexts: { title: 'مسلم', morning: 'a', evening: 'b', morningUrl: '/a', eveningUrl: '/b' }, ...(everything as object) } as never)
  const suhoor = () => S.suhoorAlerts(slots(NOW.toISOString()), ON, 'ar', RIYADH.timeZone, (d) => alertId(d, 'suhoor'))
  it('«suhoor» the last id slot of its day, then only the seasons’ (B16): no earlier kind’s id moves', () => {
    // then the seasons' fasting reminder (B16), appended after it: the suhoor's slot and every earlier one unchanged
    expect(ALL_KINDS.slice(-2)).toEqual(['suhoor', 'fastSeason'])
    expect(ALL_KINDS.indexOf('story')).toBe(ALL_KINDS.length - 3)
  })
  it('with everything on: no prayer of the floor days leaves for a suhoor, every suhoor of the floor days is in, at most 64', () => {
    const b = base()
    const s = suhoor()
    const r = budgetPlan([...b, ...s], [], NOW.getTime())
    expect(r.alerts.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
    const floor = NOW.getTime() + PRAYER_FLOOR_DAYS * DAY
    for (const a of b.filter((x) => isBell(x.kind) && x.at <= floor)) expect(r.alerts).toContain(a)
    for (const a of s.filter((x) => x.at <= floor)) expect(r.alerts).toContain(a)
  })
  it('a goal never takes a suhoor’s place', () => {
    const b = base()
    const s = suhoor()
    const goals = G.planGoalAlerts({ occasions: {}, goals: [{ id: 'g', title: 'g', createdAt: '2027-02-10', doneDays: [], reminder: { ...G.newReminder('2027-02-10', 0, '10:00'), times: ['03:00', '10:00', '21:00'] } }], now: NOW, timeZone: RIYADH.timeZone, days: 3, label: 'أهدافي', linked: { morning: false, evening: false } })
    const r = budgetPlan([...b, ...s], goals, NOW.getTime())
    const floor = NOW.getTime() + PRAYER_FLOOR_DAYS * DAY
    for (const a of s.filter((x) => x.at <= floor)) expect(r.alerts).toContain(a)
  })
  it('without a suhoor and a goal the plan is exactly the settings’ as before', () => {
    const b = base()
    expect(budgetPlan(b, [], NOW.getTime()).alerts).toEqual(b)
  })
  it('no goal within two minutes of a suhoor alarm', () => {
    const s = slots(NOW.toISOString())
    expect(S.clearOfSuhoor(s[0].at + 119_000, s)).toBe(false)
    expect(S.clearOfSuhoor(s[0].at - 119_000, s)).toBe(false)
    expect(S.clearOfSuhoor(s[0].at + 120_000, s)).toBe(true)
  })
})

function fakeSystem() {
  const state = { pending: [] as { id: number; at: number; sound?: string; extra: Record<string, unknown>; title: string; body: string; level?: string }[] }
  const api = {
    checkPermissions: async () => ({ display: 'granted' }),
    requestPermissions: async () => ({ display: 'granted' }),
    getPending: async () => ({ notifications: state.pending.map((p) => ({ id: p.id, title: '', body: '' })) }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
      const ids = new Set(notifications.map((n) => n.id))
      state.pending = state.pending.filter((p) => !ids.has(p.id))
    },
    schedule: async ({ notifications }: { notifications: { id: number; title: string; body: string; sound?: string; interruptionLevel?: string; schedule: { at: Date }; extra: Record<string, unknown> }[] }) => {
      for (const n of notifications) {
        if (state.pending.some((p) => p.id === n.id)) throw new Error(`duplicate id ${n.id}`)
        state.pending.push({ id: n.id, at: n.schedule.at.getTime(), sound: n.sound, extra: n.extra, title: n.title, body: n.body, level: n.interruptionLevel })
      }
      if (state.pending.length > IOS_PENDING_LIMIT) throw new Error(`${state.pending.length} pending`)
      return { notifications: notifications.map((n) => ({ id: n.id })) }
    },
    checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
  }
  return { state, api: api as unknown as NotifyApi }
}

describe('the notification where it is not an alarm (before iOS 26)', () => {
  const NOW = new Date('2027-02-10T12:00:00Z')
  const ctx = (suhoor: ReturnType<typeof S.suhoorAlerts>, choice: 'adhan' | 'system' = 'adhan') =>
    ({ place: { ...RIYADH, name: 'Riyadh' } as never, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', platform: 'ios' as const, sound: { choice, ready: { 'adhan-short': 'muslim-adhan-short.caf', 'adhan-fajr-short': 'muslim-adhan-fajr.caf' } }, timeSensitive: { on: true, setting: 'enabled' as const }, suhoor })
  it('planned with no bell on: its own day ids, the Ramadan page, the Fajr time in its words, never the adhan’s sound', async () => {
    const { state, api } = fakeSystem()
    const s = S.suhoorAlerts(slots(NOW.toISOString()), ON, 'ar', RIYADH.timeZone, (d) => alertId(d, 'suhoor'))
    let planned: unknown[] = []
    await reschedule(api, { bells: [], ward: false }, ctx(s), NOW, async (p) => void (planned = p))
    expect(state.pending.length).toBe(Math.min(s.length, IOS_PENDING_LIMIT))
    for (const p of state.pending) {
      expect(p.sound).toBe('default')
      expect(p.extra.url).toBe('/today/ramadan')
      expect(p.title).toBe('السحور')
      expect(p.body).toMatch(/^أذان الفجر .+، بعد ٤٥ دقيقة\.$/)
      expect(p.level).toBe('timeSensitive')
    }
    // the adhan's alarms are set from the settings' plan alone
    expect(planned).toEqual([])
  })
  it('«صوت هادئ»: the calm tone', async () => {
    const { state, api } = fakeSystem()
    const s = S.suhoorAlerts(slots(NOW.toISOString()), { ...ON, sound: 'gentle' }, 'ar', RIYADH.timeZone, (d) => alertId(d, 'suhoor'))
    await reschedule(api, { bells: ['fajr'], ward: false }, ctx(s, 'adhan'), NOW)
    const su = state.pending.filter((p) => p.extra.kind === 'suhoor')
    expect(su.length).toBeGreaterThan(0)
    for (const p of su) expect(p.sound).toBe('muslim-calm.caf')
    // the Fajr entry keeps its own adhan
    expect(state.pending.find((p) => p.extra.kind === 'fajr')?.sound).toBe('muslim-adhan-fajr.caf')
  })
  it('replanning ten times leaves the pending set the same (idempotent)', async () => {
    const { state, api } = fakeSystem()
    const s = S.suhoorAlerts(slots(NOW.toISOString()), ON, 'ar', RIYADH.timeZone, (d) => alertId(d, 'suhoor'))
    await reschedule(api, { bells: ['fajr', 'maghrib'], ward: false }, ctx(s), NOW)
    const first = JSON.stringify(state.pending.map((p) => [p.id, p.at]).sort())
    for (let i = 0; i < 10; i++) await reschedule(api, { bells: ['fajr', 'maghrib'], ward: false }, ctx(s), NOW)
    expect(JSON.stringify(state.pending.map((p) => [p.id, p.at]).sort())).toBe(first)
  })
})

describe('which way it rings, and the native side told (suhoorSide)', () => {
  const base = { place: RIYADH, method: 'UmmAlQura' as const, asr: 'shafi' as const, offset: 0, lang: 'ar', stop: 'إيقاف', idOf: (d: { y: number; m: number; d: number }) => alertId(d, 'suhoor') }
  const deps = (prefs: SuhoorPrefs, alarm: { supported: boolean; auth: string } | null, used = false) => {
    const told: unknown[] = []
    let marked = used
    return {
      told,
      d: { load: () => prefs, available: async () => alarm, configure: async (o: unknown) => void told.push(o), now: () => new Date('2027-02-01T00:00:00Z'), used: () => marked, markUsed: () => void (marked = true) },
    }
  }
  it('the path: Android an alarm; iOS 26 allowed an alarm; older iOS or refused a notification; the web none', () => {
    expect(S.suhoorPath('android', null)).toBe('alarm')
    expect(S.suhoorPath('ios', { supported: true, auth: 'authorized' })).toBe('alarm')
    expect(S.suhoorPath('ios', { supported: true, auth: 'denied' })).toBe('notification')
    expect(S.suhoorPath('ios', { supported: false, auth: 'denied' })).toBe('notification')
    expect(S.suhoorPath('web', null)).toBe('none')
  })
  it('never used and off: the native side is not told (AlarmKit untouched)', async () => {
    const x = deps(S.SUHOOR_DEFAULTS, { supported: true, auth: 'notDetermined' })
    await suhoorSide({ ...base, platform: 'ios' }, x.d)
    expect(x.told).toEqual([])
  })
  it('iOS 26 allowed: the 29 days with their lines go to AlarmKit, no notification', async () => {
    const x = deps(ON, { supported: true, auth: 'authorized' })
    const r = await suhoorSide({ ...base, platform: 'ios' }, x.d)
    expect(r.alerts).toEqual([])
    const n = x.told[0] as { slots: { day: string; sub: string }[]; title: string; snooze: string; on: boolean; sound: string }
    expect(n.on).toBe(true)
    expect(n.slots).toHaveLength(29)
    expect(n.slots[0].sub).toMatch(/^أذان الفجر /)
    expect(n).toMatchObject({ title: 'السحور', snooze: 'غفوة', sound: 'default' })
  })
  it('older iOS: notifications, and the native side told none (nothing to ring twice)', async () => {
    const x = deps(ON, { supported: false, auth: 'denied' })
    const r = await suhoorSide({ ...base, platform: 'ios' }, x.d)
    expect(r.alerts).toHaveLength(29)
    expect((x.told[0] as { slots: unknown[] }).slots).toEqual([])
  })
  it('Android: the alarm path with the days', async () => {
    const x = deps(ON, { supported: true, auth: 'inexact' })
    const r = await suhoorSide({ ...base, platform: 'android' }, x.d)
    expect(r.alerts).toEqual([])
    expect((x.told[0] as { slots: unknown[] }).slots).toHaveLength(29)
  })
  it('the app opened in the suhoor’s last minute: Android’s side is given that day still, or its alarm would go as a day taken off (SuhoorRules.java due; the review of 27 Dec); once it has rung no more, and the iPhone’s list is as it was', async () => {
    const server = { user: 0, global: 0 }
    const first = async (platform: 'ios' | 'android', before: number) => {
      const x = deps(ON, { supported: true, auth: 'authorized' })
      const at = suhoorAt()
      await suhoorSide({ ...base, server, platform }, { ...x.d, now: () => new Date(at - before) })
      return (x.told[0] as { slots: { day: string; at: number; globals?: number[] }[] }).slots.filter((s) => s.at <= at)
    }
    /** The first suhoor of Ramadan 1448. */
    const suhoorAt = () => S.suhoorSlots({ place: RIYADH, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs: ON, now: new Date('2027-02-07T12:00:00Z') })[0].at
    for (const before of [59_000, 30_000, 1_000]) {
      expect((await first('android', before)).map((s) => s.at), `${before}`).toEqual([suhoorAt()])
      expect(await first('ios', before), `${before}`).toEqual([])
    }
    expect(await first('android', 0)).toEqual([])
  })
  it('turned off after use: the native side is told an empty list, so its alarms go', async () => {
    const x = deps(S.SUHOOR_DEFAULTS, { supported: true, auth: 'authorized' }, true)
    await suhoorSide({ ...base, platform: 'ios' }, x.d)
    expect(x.told).toEqual([expect.objectContaining({ on: false, slots: [] })])
  })
  it('no city: nothing to ring', async () => {
    const x = deps(ON, { supported: true, auth: 'authorized' })
    const r = await suhoorSide({ ...base, place: null, platform: 'ios' }, x.d)
    expect(r.alerts).toEqual([])
    expect((x.told[0] as { slots: unknown[] }).slots).toEqual([])
  })
  it('the web: nothing', async () => {
    const x = deps(ON, null)
    expect((await suhoorSide({ ...base, platform: 'web' }, x.d)).path).toBe('none')
    expect(x.told).toEqual([])
  })
})

describe('a fake clock across the month: what is set never moves and never lies behind', () => {
  it('replanned every 3 hours for 72 hours from 2 days before Ramadan: each day keeps its time, nothing past is handed over', () => {
    const start = Date.parse('2027-02-06T00:00:00Z')
    const byDay = new Map<string, number>()
    for (let t = start; t <= start + 72 * 3600_000; t += 3 * 3600_000) {
      const s = slots(new Date(t).toISOString())
      for (const x of s) {
        expect(x.at).toBeGreaterThan(t + S.SUHOOR_LEAD_MS)
        if (byDay.has(x.day)) expect(x.at).toBe(byDay.get(x.day))
        byDay.set(x.day, x.at)
      }
    }
    expect([...byDay.keys()].sort()[0]).toBe('2027-02-08')
  })
})

describe('the words in every language', () => {
  const langs = LANG_REGISTRY.filter((l) => l.status === 'built').map((l) => l.code)
  it('the 32 built languages, each with the five words and their placeholders', async () => {
    expect(langs.length).toBe(32)
    const { registerPack } = await import('../../web/src/i18n/pack-core')
    const fs = await import('node:fs')
    for (const l of LANG_REGISTRY.filter((x) => x.strings === 'pack')) registerPack(l.code, JSON.parse(fs.readFileSync(new URL(`../../web/src/i18n/packs/${l.code}.json`, import.meta.url), 'utf8')))
    for (const l of langs) {
      const t = SUHOOR_TEXT[l]
      expect(t, l).toBeTruthy()
      for (const k of ['name', 'alarmTitle', 'alarmSub', 'notifBody', 'snooze'] as const) expect(t[k], `${l}.${k}`).toBeTruthy()
      expect(t.alarmSub, l).toContain('{time}')
      expect(t.notifBody, l).toContain('{time}')
      expect(t.notifBody, l).toContain('{d}')
      // a pack language has its own words, never English standing in
      if (l !== 'en') expect(t.alarmSub, l).not.toBe(SUHOOR_TEXT.en.alarmSub)
    }
  })
  it('Arabic: no Latin letter, no exclamation, the minutes in Arabic digits', () => {
    for (const v of Object.values(SUHOOR_TEXT.ar)) expect(v.replace(/\{[a-z]+\}/g, '')).not.toMatch(/[A-Za-z!]/)
    expect(S.minutesText(45, 'ar')).toBe('٤٥ دقيقة')
    expect(S.minutesText(60, 'en')).toBe('1 hour')
  })
  // DELIVERY-1.4 1.24 (U4): ICU has no time units for Central Kurdish («٤٥ min», «١ h») and not all of Pashto's («۲ h»)
  const MINUTES = [1, 5, 15, 30, 45, 60, 90, 120, 180]
  const foreign = (s: string) => /(^|[^\p{L}])(h|hrs?|mins?|hours?|minutes?)([^\p{L}]|$)/u.test(s)
  it('«{d}» in each of the 32 languages: the language’s own words and digits, never «h» or «min»', async () => {
    const { langEntry } = await import('../../shared/langs')
    const { DIGITS } = await import('../../web/src/i18n/digits')
    for (const l of langs) for (const m of MINUTES) {
      const s = S.minutesText(m, l)
      const at = `${l} ${m}: ${s}`
      expect(s.replace(/[\p{Nd}\s]/gu, '').length, at).toBeGreaterThan(0)
      // «minute» and «minutes» are French words too
      if (l !== 'en' && !(l === 'fr' && /\d minutes?$/.test(s))) expect(foreign(s), at).toBe(false)
      if (langEntry(l)!.dir === 'rtl') expect(s, at).not.toMatch(/[A-Za-z]/)
      for (const d of s.match(/\p{Nd}/gu) ?? []) expect(DIGITS[langEntry(l)!.numbering as keyof typeof DIGITS] ?? DIGITS.latn, at).toContain(d)
    }
    expect(S.minutesText(45, 'ku')).toBe('٤٥ خولەک')
    expect(S.minutesText(60, 'ku')).toBe('١ کاتژمێر')
    expect(S.minutesText(120, 'ps')).toBe('۲ ساعته')
  })
  it('an engine without the language’s units (it answers in English, or in another language): the app’s own words', async () => {
    const { TODAY } = await import('../../web/src/v2/daily/strings-today')
    const { plural } = await import('../../web/src/v2/daily/format')
    const real = Intl.NumberFormat
    try {
      for (const tag of ['en', 'ar-IQ']) {
        Intl.NumberFormat = function (loc: string, o?: Intl.NumberFormatOptions) { return new real(o?.style === 'unit' ? tag : loc, o) } as unknown as typeof Intl.NumberFormat
        for (const l of langs) for (const m of MINUTES) {
          if (l === 'en' || l === tag.slice(0, 2)) continue
          expect(S.minutesText(m, l), `${tag} for ${l} ${m}`).toBe(m % 60 ? plural(TODAY[l].minutes, m, l) : plural(TODAY[l].hours, m / 60, l))
        }
      }
    } finally { Intl.NumberFormat = real }
  })
})

// ————————————————————————— the server's offset on a closed night, and the alarm stopped (coordinator 10 Dec, risks 1–2)
describe('the server’s offset and the alarm stopped', () => {
  const place = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
  const base = { place, method: 'UmmAlQura' as const, asr: 'shafi' as const, prefs: { ...S.SUHOOR_DEFAULTS, on: true }, now: new Date('2027-02-01T00:00:00Z') }
  it('every server offset’s days, each tagged with the offsets it fasts under; the month’s edges move with it', () => {
    const t = S.suhoorSlotsByGlobal({ ...base, user: 0 })
    const of = (g: number) => t.filter((x) => x.globals.includes(g)).map((x) => x.day)
    for (const g of S.GLOBAL_OFFSETS) expect(of(g)).toEqual(S.suhoorSlots({ ...base, offset: g }).map((x) => x.day))
    expect(of(1)[0]).toBe('2027-02-07')
    expect(of(0)[0]).toBe('2027-02-08')
    // one slot a day, in time order, its time the same whatever the offset
    expect(new Set(t.map((x) => x.day)).size).toBe(t.length)
    expect(t.map((x) => x.at)).toEqual([...t.map((x) => x.at)].sort((a, b) => a - b))
    // the person's own offset taken with each
    expect(S.suhoorSlotsByGlobal({ ...base, user: -1 }).filter((x) => x.globals.includes(1)).map((x) => x.day)[0]).toBe('2027-02-08')
  })
  it('the native side gets the tags, the page’s offset and an absolute address only', () => {
    const t = S.suhoorSlotsByGlobal({ ...base, user: 0 })
    const n = S.suhoorNative(t, base.prefs, 'ar', 'Asia/Riyadh', 'إيقاف', { global: 1, hijriUrl: 'https://example.test/api/config/hijri' })
    expect(n).toMatchObject({ global: 1, hijriUrl: 'https://example.test/api/config/hijri' })
    expect(n.slots[0].globals).toEqual(t[0].globals)
    expect(S.suhoorNative(t, base.prefs, 'ar', 'Asia/Riyadh', 'إيقاف', { global: 0, hijriUrl: '/config/hijri.json' }).hijriUrl).toBeUndefined()
    expect(S.suhoorNative(S.suhoorSlots({ ...base, offset: 0 }), base.prefs, 'ar', 'Asia/Riyadh', 'إيقاف').global).toBeUndefined()
  })
  it('suhoorSide: the alarm path hands the tagged days; the notification path keeps the offset in force', async () => {
    const got: { slots: { day: string; globals?: number[] }[]; global?: number }[] = []
    const deps = { load: () => ({ ...S.SUHOOR_DEFAULTS, on: true }), available: async () => ({ supported: true, auth: 'authorized' }), configure: async (o: never) => void got.push(o), now: () => base.now, used: () => true, markUsed: () => undefined }
    const input = { place, method: 'UmmAlQura' as const, asr: 'shafi' as const, offset: 0, server: { user: 0, global: 0, hijriUrl: 'https://example.test/api/config/hijri' }, lang: 'ar', stop: 'إيقاف', idOf: () => 1 }
    await suhoorSide({ ...input, platform: 'ios' }, deps as never)
    expect(got[0].global).toBe(0)
    expect(got[0].slots.some((x) => x.day === '2027-02-07' && x.globals?.includes(1) && !x.globals.includes(0))).toBe(true)
    const r = await suhoorSide({ ...input, platform: 'ios' }, { ...deps, available: async () => ({ supported: false, auth: 'notDetermined' }) } as never)
    expect(r.alerts).toHaveLength(S.suhoorSlots({ ...base, offset: 0 }).length)
  })
  it('the web’s offset: a failed read gives the last good one, never 0 over it', () => {
    const read = (f: string) => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')
    const src = read('web/src/v2/daily/store.ts')
    // occasions-148: one read gives the offset, its time and the occasions; a failed read gives the last good ones
    expect(src).toContain('.catch(() => lastServerHijri())')
    // …and a file whose offset is spoilt leaves the offset as it was while its `occasions` still stand: a switch turned
    // off always arrives (the review of 24 December; worker/test/eid-gate-1224.test.ts reads such files)
    expect(src).toContain('if (!good && !said) return last')
    expect(src).toContain('Math.max(-2, Math.min(2, Number(o))) : last.offset')
    expect(src).toContain('offset: lastGlobalOffset()')
    expect(read('web/src/native/device.ts')).toContain('server: { user: userOffset, global: globalOffset, hijriUrl: hijriHref(), globalAt: server.at, occasions: server.occasions }')
  })
})
