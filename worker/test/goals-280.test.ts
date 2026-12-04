// Add-on 0072-add280: reminders of «أهدافي».
//   - every kind of repeat (every day, every other day, chosen weekdays) and of span (no end, from–to, a number of days);
//   - midnight crossing, a time-zone change and a clock change (DST);
//   - 1.3.3's data read as it was (no reminder), and a reminder kept through a tick, a merge and «تم»;
//   - a goal turned off or removed leaves no alert behind (the system's pending set, as the plugin keeps it);
//   - one budget with the prayers: never more than 64 pending, never a prayer of the next week given up for a goal;
//   - the adhkar as goals: linked to the legal time (the settings' own reminder) or at the person's time, never both;
//   - the words in every language of the app, calm, no exclamation, no Latin in the Arabic;
//   - the iPhone's rules (App/GoalActionsCore.swift) compiled and run on the Mac, and the native wiring (iOS, Android).
import { execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())

const ROOT = path.resolve(import.meta.dirname, '../..')
const IOS = path.join(ROOT, 'web/ios/App')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const { LANG_REGISTRY } = await import('../../shared/langs')
const G = await import('../../web/src/daily/goal-reminders')
const { loadGoals, saveGoals, setDone, mergeGoalMarks } = await import('../../web/src/daily/goals')
const { planAlerts, alertId, IOS_PENDING_LIMIT, ALL_KINDS } = await import('../../web/src/native/bells')
const { budgetPlan, GOAL_DAYS, PRAYER_FLOOR_DAYS, isBell } = await import('../../web/src/native/goal-budget')
const { reschedule, toGoalNotification, GOAL_CATEGORY } = await import('../../web/src/native/notify')
const { GOAL_ACTION_TEXT, goalActionWords } = await import('../../web/src/native/goal-actions-strings')
const { GOAL_REMINDER_TEXT } = await import('../../web/src/v2/daily/goal-reminder-strings')
type Goal = import('../../web/src/daily/goals').Goal
type GoalReminder = import('../../web/src/daily/goal-reminders').GoalReminder
type NotifyApi = import('../../web/src/native/notify').NotifyApi

afterAll(() => vi.unstubAllGlobals())

const DAY = 86_400_000
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const ALL = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const rem = (p: Partial<GoalReminder> = {}): GoalReminder => ({ ...G.newReminder('2026-12-01', 0, '10:00'), ...p })
const goal = (id: string, r?: GoalReminder, extra: Partial<Goal> = {}): Goal => ({ id, title: `goal ${id}`, createdAt: '2026-12-01', doneDays: [], ...(r ? { reminder: r } : {}), ...extra })
const plan = (goals: Goal[], now: string, tz = 'Asia/Riyadh', days = 14, linked = { morning: false, evening: false }) =>
  G.planGoalAlerts({ goals, now: new Date(now), timeZone: tz, days, label: 'أهدافي', linked })
const daysOf = (a: { day: string }[]) => a.map((x) => x.day)
const local = (at: number, tz: string) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).format(new Date(at))

describe('every kind of repeat and span', () => {
  const now = '2026-12-01T03:00:00Z' // 06:00 in Riyadh, a Tuesday
  it('every day: each day at its time, today included', () => {
    const a = plan([goal('a', rem())], now, 'Asia/Riyadh', 5)
    expect(daysOf(a)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    for (const x of a) expect(local(x.at, 'Asia/Riyadh')).toBe('10:00')
  })
  it('every other day, counted from the day it was set, whatever the plan’s first day', () => {
    const r = rem({ repeat: 'alternate', start: '2026-11-30' })
    expect(daysOf(plan([goal('a', r)], now, 'Asia/Riyadh', 6))).toEqual(['2026-12-02', '2026-12-04', '2026-12-06'])
    expect(daysOf(plan([goal('a', r)], '2026-12-02T03:00:00Z', 'Asia/Riyadh', 4))).toEqual(['2026-12-02', '2026-12-04'])
  })
  it('the weekdays chosen (0 Sunday … 6 Saturday)', () => {
    const r = rem({ repeat: 'weekdays', weekdays: [1, 4] }) // Monday, Thursday
    expect(daysOf(plan([goal('a', r)], now, 'Asia/Riyadh', 14))).toEqual(['2026-12-03', '2026-12-07', '2026-12-10', '2026-12-14'])
  })
  it('from one date to another, both included; «يوم ويوم» counted from the span’s first day', () => {
    expect(daysOf(plan([goal('a', rem({ span: { kind: 'range', from: '2026-12-03', to: '2026-12-05' } }))], now))).toEqual(['2026-12-03', '2026-12-04', '2026-12-05'])
    expect(daysOf(plan([goal('a', rem({ repeat: 'alternate', span: { kind: 'range', from: '2026-12-03', to: '2026-12-09' } }))], now))).toEqual(['2026-12-03', '2026-12-05', '2026-12-07', '2026-12-09'])
  })
  it('a number of days from its start, then nothing (and «ended» says so)', () => {
    const r = rem({ start: '2026-11-29', span: { kind: 'days', n: 5 } })
    expect(daysOf(plan([goal('a', r)], now))).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
    expect(G.ended(r, { y: 2026, m: 12, d: 3 })).toBe(false)
    expect(G.ended(r, { y: 2026, m: 12, d: 4 })).toBe(true)
  })
  it('a time already past today starts tomorrow; a day marked done is not reminded', () => {
    expect(daysOf(plan([goal('a', rem())], '2026-12-01T08:00:00Z', 'Asia/Riyadh', 2))).toEqual(['2026-12-02'])
    expect(daysOf(plan([goal('a', rem(), { doneDays: ['2026-12-02'] })], now, 'Asia/Riyadh', 3))).toEqual(['2026-12-01', '2026-12-03'])
  })
  it('off, or with no reminder, nothing; the words are the person’s, else the goal’s name', () => {
    expect(plan([goal('a', rem({ on: false })), goal('b')], now)).toEqual([])
    const [x] = plan([goal('a', rem({ message: 'صفحة قبل النوم' }))], now, 'Asia/Riyadh', 1)
    expect(x.title).toBe('صفحة قبل النوم')
    expect(x.body).toBe('أهدافي')
    expect(plan([goal('a', rem())], now, 'Asia/Riyadh', 1)[0].title).toBe('goal a')
  })
})

describe('midnight, the time zone, the clock', () => {
  it('a reminder just after midnight belongs to the new day, planned before midnight', () => {
    const a = plan([goal('a', rem({ time: '00:05' }))], '2026-12-01T20:58:00Z', 'Asia/Riyadh', 2) // 23:58 in Riyadh
    expect(a[0].day).toBe('2026-12-02')
    expect(a[0].at).toBe(Date.parse('2026-12-01T21:05:00Z'))
  })
  it('a reminder at 23:59 tonight still comes, its day today; «تم» on it marks that day even after midnight', () => {
    const [x] = plan([goal('a', rem({ time: '23:59' }))], '2026-12-01T20:50:00Z', 'Asia/Riyadh', 1)
    expect(x.day).toBe('2026-12-01')
    const g = mergeGoalMarks([goal('a', rem())], [{ goal: 'a', day: x.day }])
    expect(g[0].doneDays).toEqual(['2026-12-01'])
  })
  it('a new time zone: the same 10:00 on the phone’s clock where it is now', () => {
    const now = '2026-12-01T00:00:00Z'
    const ry = plan([goal('a', rem())], now, 'Asia/Riyadh', 2)
    const ld = plan([goal('a', rem())], now, 'Europe/London', 2)
    const jk = plan([goal('a', rem())], now, 'Asia/Jakarta', 2)
    for (const [a, tz] of [[ry, 'Asia/Riyadh'], [ld, 'Europe/London'], [jk, 'Asia/Jakarta']] as const) for (const x of a) expect(local(x.at, tz)).toBe('10:00')
    expect(ld[0].at - ry[0].at).toBe(3 * 3600_000)
    // the ids are the day's and the slot's: the same day keeps its id after a flight (the plan replaces it in place)
    expect(ry[0].id).toBe(ld[0].id)
  })
  it('a clock change: the hour stays the wall-clock hour; a time the clock skips rings the hour after; «يوم ويوم» keeps its rhythm', () => {
    const r = rem({ time: '09:00', repeat: 'alternate', start: '2027-03-26' })
    const a = plan([goal('a', r)], '2027-03-26T00:00:00Z', 'Europe/London', 6)
    expect(daysOf(a)).toEqual(['2027-03-26', '2027-03-28', '2027-03-30'])
    for (const x of a) expect(local(x.at, 'Europe/London')).toBe('09:00')
    const gap = plan([goal('a', rem({ time: '01:30', start: '2027-03-28' }))], '2027-03-27T12:00:00Z', 'Europe/London', 2)
    expect(gap[0].day).toBe('2027-03-28')
    expect(local(gap[0].at, 'Europe/London')).toBe('02:30')
  })
})

describe('1.3.3’s data, and the reminder kept', () => {
  const OLD = JSON.stringify([
    { id: 'gmq1', title: 'صلاة الفجر في المسجد', createdAt: '2026-11-20', doneDays: ['2026-11-21', '2026-11-22'], target: 40 },
    { id: 'gmq2', title: 'صفحة من القرآن', createdAt: '2026-11-25', doneDays: [] },
  ])
  it('read as it was: the same goals, the same counts, no reminder, nothing planned', () => {
    const s = new MemStorage()
    s.setItem('muslim.goals.v1', OLD)
    const goals = loadGoals(s)
    expect(goals).toEqual(JSON.parse(OLD))
    expect(goals.map(G.reminderOf)).toEqual([undefined, undefined])
    expect(plan(goals, '2026-12-01T03:00:00Z')).toEqual([])
    // written back unchanged
    saveGoals(goals, s)
    expect(JSON.parse(s.getItem('muslim.goals.v1')!)).toEqual(JSON.parse(OLD))
  })
  it('a reminder rides with its goal: a tick, «تم» and a malformed copy keep it or mend it', () => {
    const g = goal('a', rem({ repeat: 'weekdays', weekdays: [5] }))
    expect(setDone(g, '2026-12-04', true).reminder).toEqual(g.reminder)
    expect(mergeGoalMarks([g], [{ goal: 'a', day: '2026-12-04' }])[0].reminder).toEqual(g.reminder)
    // unknown goals and malformed days are left; nothing changed → the same array
    const same = [g]
    expect(mergeGoalMarks(same, [{ goal: 'zz', day: '2026-12-04' }, { goal: 'a', day: '4-12-2026' }])).toBe(same)
    expect(G.readReminder({ time: '25:00', start: '2026-12-01' })).toBeUndefined()
    expect(G.readReminder({ on: true, time: '07:30', start: '2026-12-01', repeat: 'x', sound: 'adhan', style: 'loud', span: { kind: 'range', from: '2026-12-09', to: '2026-12-01' }, slot: 99 })).toEqual({
      on: true, time: '07:30', repeat: 'daily', weekdays: [], start: '2026-12-01', span: { kind: 'none' }, style: 'notification', sound: 'calm', message: '', slot: 0,
    })
  })
  it('two goals with one slot (two phones before iCloud met): each still its own ids', () => {
    const goals = [goal('a', rem({ slot: 3 })), goal('b', rem({ slot: 3 }))]
    const s = G.slotsOf(goals)
    expect(s.get('a')).toBe(3)
    expect(s.get('b')).not.toBe(3)
    const ids = plan(goals, '2026-12-01T03:00:00Z').map((x) => x.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('the goals’ ids never meet the prayers’ and fit Android’s 32-bit ids', () => {
    const p = planAlerts({ place: RIYADH, bells: ALL, ward: true, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: new Date('2026-12-01T03:00:00Z') })
    const maxPrayer = Math.max(...p.map((x) => x.id), alertId({ y: 2100, m: 12, d: 31 }, ALL_KINDS[ALL_KINDS.length - 1]))
    expect(maxPrayer).toBeLessThan(G.GOAL_ID_BASE)
    expect(G.goalAlertId({ y: 2100, m: 12, d: 31 }, G.GOAL_SLOTS - 1)).toBeLessThan(2 ** 31)
  })
})

/** The system's pending notifications, as the plugin keeps them (iOS keeps 64). */
function fakeSystem() {
  const state = { pending: [] as { id: number; at: number; extra: Record<string, unknown> }[] }
  const api = {
    checkPermissions: async () => ({ display: 'granted' }),
    requestPermissions: async () => ({ display: 'granted' }),
    getPending: async () => ({ notifications: state.pending.map((p) => ({ id: p.id, title: '', body: '' })) }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
      const ids = new Set(notifications.map((n) => n.id))
      state.pending = state.pending.filter((p) => !ids.has(p.id))
    },
    schedule: async ({ notifications }: { notifications: { id: number; schedule: { at: Date }; extra: Record<string, unknown> }[] }) => {
      for (const n of notifications) {
        if (state.pending.some((p) => p.id === n.id)) throw new Error(`duplicate id ${n.id}`)
        state.pending.push({ id: n.id, at: n.schedule.at.getTime(), extra: n.extra })
      }
      if (state.pending.length > IOS_PENDING_LIMIT) throw new Error(`${state.pending.length} pending: iOS would drop some`)
      return { notifications: notifications.map((n) => ({ id: n.id })) }
    },
    checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
  }
  return { state, api: api as unknown as NotifyApi }
}

const NOW = new Date('2026-12-01T03:00:00Z')
const everything = {
  bells: ALL,
  ward: true,
  adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 },
  extra: { friday: true, fastBid: true, fastMonThu: true, nameDay: true, fridayMin: 60, fastBidMin: 30, fastMonThuMin: 30, nameDayMin: 30 },
  pre: { on: true, min: 15 },
  iqama: { on: true, min: { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } },
  wird: { on: true, prayer: 'asr' as const, min: 10 },
}
const ctx = (platform: 'ios' | 'android' = 'ios') => ({ place: { ...RIYADH, name: 'Riyadh' } as never, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', platform, adhkarTexts: { title: 'مسلم', morning: 'أذكار الصباح', evening: 'أذكار المساء', morningUrl: '/a', eveningUrl: '/b' } })
const manyGoals = (n: number) => Array.from({ length: n }, (_, i) => goal(`g${String(i).padStart(2, '0')}`, rem({ slot: i, time: `${String(5 + (i % 18)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}` })))

describe('one budget with the prayers (64 on the iPhone)', () => {
  const basePlan = (p: Partial<typeof everything> = everything) =>
    planAlerts({ place: RIYADH, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, adhkarTexts: ctx().adhkarTexts, bells: [], ward: false, ...p })
  for (const [name, prefs] of [
    ['everything on', everything],
    ['the five and sunrise only', { bells: ALL }],
    ['Fajr only', { bells: ['fajr'] }],
    ['nothing in the settings', { bells: [] }],
  ] as const) {
    for (const n of [1, 5, 20, 64]) {
      it(`${name}, ${n} goals daily: ≤ 64, no prayer of the next ${PRAYER_FLOOR_DAYS} days given up, goals within ${GOAL_DAYS} days`, () => {
        const base = basePlan(prefs as Partial<typeof everything>)
        const goals = plan(manyGoals(n), NOW.toISOString(), 'Asia/Riyadh', 14)
        const b = budgetPlan(base, goals, NOW.getTime())
        expect(b.alerts.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
        const kept = new Set(b.alerts.map((a) => a.id))
        const floor = NOW.getTime() + PRAYER_FLOOR_DAYS * DAY
        for (const p of base.filter((a) => isBell(a.kind) && a.at <= floor)) expect(kept.has(p.id), `${p.kind} ${new Date(p.at).toISOString()}`).toBe(true)
        // the settings' adhkar of the same days come before the goals too
        for (const p of base.filter((a) => (a.kind === 'adhkarMorning' || a.kind === 'adhkarEvening') && a.at <= floor)) {
          if (b.alerts.length < IOS_PENDING_LIMIT || b.goals.length === 0) expect(kept.has(p.id)).toBe(true)
        }
        for (const g of b.goals) expect(g.at).toBeLessThanOrEqual(NOW.getTime() + GOAL_DAYS * DAY)
        // when there is room after what comes first (the week's bells and linked adhkar, the settings' other alerts of
        // the goals' days), the goals get all of it
        const gEnd = NOW.getTime() + GOAL_DAYS * DAY
        const first = base.filter((a) => ((isBell(a.kind) || a.kind === 'adhkarMorning' || a.kind === 'adhkarEvening') && a.at <= floor) || a.at <= gEnd).length
        const near = goals.filter((g) => g.at <= gEnd).length
        expect(b.goals.length).toBe(Math.min(near, Math.max(0, IOS_PENDING_LIMIT - first)))
        expect(b.alerts.map((a) => a.at)).toEqual([...b.alerts.map((a) => a.at)].sort((x, y) => x - y))
      })
    }
  }
  it('with no goal reminder the plan is exactly the settings’ plan, as in 1.3.3', () => {
    const base = basePlan()
    expect(budgetPlan(base, [], NOW.getTime()).alerts).toEqual(base)
    expect(budgetPlan(base, plan([goal('a', rem({ on: false }))], NOW.toISOString()), NOW.getTime()).alerts).toEqual(base)
  })
  it('through the system: everything on and 64 goals → 64 pending at most, every prayer of the week there', async () => {
    const { state, api } = fakeSystem()
    const goals = plan(manyGoals(64), NOW.toISOString(), 'Asia/Riyadh', 14)
    await reschedule(api, everything, ctx(), NOW, undefined, { alerts: goals })
    expect(state.pending.length).toBeLessThanOrEqual(64)
    const bells = basePlan().filter((a) => isBell(a.kind) && a.at <= NOW.getTime() + PRAYER_FLOOR_DAYS * DAY)
    const ids = new Set(state.pending.map((p) => p.id))
    for (const b of bells) expect(ids.has(b.id)).toBe(true)
  })
})

describe('turning a goal’s reminder off, or removing the goal, leaves no alert', () => {
  const prefs = { bells: ALL, ward: false }
  const goalIds = (s: { pending: { id: number }[] }) => s.pending.filter((p) => G.isGoalAlertId(p.id)).map((p) => p.id)
  it('on → its days pending; off → none; removed → none; the prayers untouched', async () => {
    const { state, api } = fakeSystem()
    const g = [goal('a', rem()), goal('b', rem({ slot: 1, time: '21:00' }))]
    await reschedule(api, prefs, ctx(), NOW, undefined, { alerts: plan(g, NOW.toISOString()) })
    // the prayers as they are with no goal: the goals' days took only the far end of them (and the week stays)
    const alone = fakeSystem()
    await reschedule(alone.api, prefs, ctx(), NOW)
    const prayers = alone.state.pending.map((p) => p.id)
    const week = alone.state.pending.filter((p) => p.at <= NOW.getTime() + PRAYER_FLOOR_DAYS * DAY).map((p) => p.id)
    for (const id of week) expect(state.pending.some((p) => p.id === id)).toBe(true)
    expect(goalIds(state).length).toBe(2 * GOAL_DAYS)
    await reschedule(api, prefs, ctx(), NOW, undefined, { alerts: plan([{ ...g[0], reminder: { ...g[0].reminder!, on: false } }, g[1]], NOW.toISOString()) })
    expect(state.pending.filter((p) => (p.extra as { goal?: string }).goal === 'a')).toEqual([])
    expect(goalIds(state).length).toBe(GOAL_DAYS)
    await reschedule(api, prefs, ctx(), NOW, undefined, { alerts: plan([g[0]].filter(() => false), NOW.toISOString()) })
    expect(goalIds(state)).toEqual([])
    expect(state.pending.filter((p) => !G.isGoalAlertId(p.id)).map((p) => p.id)).toEqual(prayers)
  })
  it('a goal reminder needs no place: with nothing in the settings and no city, it is still planned', async () => {
    const { state, api } = fakeSystem()
    await reschedule(api, { bells: [], ward: false }, { ...ctx(), place: null }, NOW, undefined, { alerts: plan([goal('a', rem())], NOW.toISOString()) })
    expect(goalIds(state).length).toBe(GOAL_DAYS)
    await reschedule(api, { bells: [], ward: false }, { ...ctx(), place: null }, NOW, undefined, { alerts: [] })
    expect(state.pending).toEqual([])
  })
  it('the iPhone’s notification: «تم» and «ذكّرني» (its category), the goal and day it marks, the sound chosen, Time Sensitive for «منبّه»', () => {
    const [a] = plan([goal('a', rem({ style: 'alarm', sound: 'vibrate' }))], NOW.toISOString(), 'Asia/Riyadh', 1)
    const n = toGoalNotification(a, false, 'ios')
    expect(n).toMatchObject({ id: a.id, actionTypeId: GOAL_CATEGORY, sound: 'muslim-silence.caf', interruptionLevel: 'timeSensitive', extra: { url: '/today/goals', kind: 'goal', goal: 'a', day: '2026-12-01' } })
    expect(toGoalNotification({ ...a, style: 'notification', sound: 'calm' }, false, 'ios')).not.toHaveProperty('interruptionLevel')
    expect(toGoalNotification({ ...a, sound: 'calm' }, false, 'ios').sound).toBe('muslim-calm.caf')
    expect(toGoalNotification({ ...a, sound: 'system' }, false, 'ios').sound).toBe('default')
    expect(toGoalNotification(a, false, 'android')).not.toHaveProperty('actionTypeId')
  })
})

describe('the morning and evening adhkar as goals', () => {
  const morning = (r: GoalReminder) => goal('m', r, { adhkar: 'morning', title: 'أذكار الصباح' })
  it('linked to the legal time: the settings’ own reminder rings, the goal plans nothing of its own', () => {
    expect(plan([morning(rem({ link: 'shari' }))], NOW.toISOString(), 'Asia/Riyadh', 3, { morning: true, evening: false })).toEqual([])
  })
  it('at a time of my own: rings then; with the settings’ reminder of the same dhikr on, it gives way (never two) and the page asks', () => {
    const g = morning(rem({ link: 'own', time: '10:00' }))
    expect(plan([g], NOW.toISOString(), 'Asia/Riyadh', 3, { morning: false, evening: true }).length).toBe(3)
    expect(plan([g], NOW.toISOString(), 'Asia/Riyadh', 3, { morning: true, evening: false })).toEqual([])
    expect(G.goalConflicts([g], { morning: true, evening: false }).map((x) => x.id)).toEqual(['m'])
    expect(G.goalConflicts([g], { morning: false, evening: true })).toEqual([])
    expect(G.reminderOf(G.keepLinked(g))?.link).toBe('shari')
    expect(G.goalConflicts([G.keepLinked(g)], { morning: true, evening: false })).toEqual([])
  })
  it('the settings’ adhkar reminders are read, never copied: the goal keeps only its link', () => {
    const src = read('web/src/v2/daily/GoalReminderSheet.tsx')
    expect(src).toContain('loadAdhkarReminders')
    expect(src).toContain('applyAdhkarReminders')
    expect(Object.keys(rem({ link: 'shari' })).sort()).toEqual(['link', 'message', 'on', 'repeat', 'slot', 'sound', 'span', 'start', 'style', 'time', 'weekdays'])
  })
})

describe('the words', () => {
  it('«تم» and Android’s channels in every language of the app, short, calm', () => {
    expect(Object.keys(GOAL_ACTION_TEXT).sort()).toEqual(LANG_REGISTRY.map((l) => l.code).sort())
    for (const l of LANG_REGISTRY) {
      const w = goalActionWords(l.code)
      for (const v of Object.values(w)) {
        expect(v.trim().length, l.code).toBeGreaterThan(0)
        expect(v, l.code).not.toMatch(/[!！¡]/)
      }
      expect(GOAL_ACTION_TEXT[l.code].done.length, l.code).toBeLessThanOrEqual(20)
    }
    expect(goalActionWords('ar')).toEqual({ done: 'تم', channel: 'تذكيرات الأهداف', channelAlarm: 'منبّهات الأهداف', snooze: 'ذكّرني بعد ١٠ دقائق' })
  })
  it('the sheet’s words: the ten here, the others in their packs, every key, no exclamation, no Latin inside the Arabic', () => {
    const keys = Object.keys(GOAL_REMINDER_TEXT.ar)
    for (const l of LANG_REGISTRY.filter((x) => x.strings === 'inline')) {
      const t = GOAL_REMINDER_TEXT[l.code as 'ar']
      expect(Object.keys(t), l.code).toEqual(keys)
      for (const v of Object.values(t)) expect(v, l.code).not.toMatch(/[!！¡]/)
      expect(t.remindOf, l.code).toContain('{g}')
      expect(t.conflictBody, l.code).toContain('{g}')
    }
    for (const v of Object.values(GOAL_REMINDER_TEXT.ar)) expect(v.replace(/\{[a-z]\}/g, '')).not.toMatch(/[A-Za-z]/)
    for (const l of LANG_REGISTRY.filter((x) => x.strings === 'pack')) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${l.code}.json`))
      const t = pack['web/src/v2/daily/goal-reminder-strings.ts#GOAL_REMINDER_TEXT']
      expect(t, l.code).toBeDefined()
      expect(Object.keys(t).sort(), l.code).toEqual([...keys].sort())
      for (const v of Object.values(t) as string[]) {
        expect(v.trim().length, l.code).toBeGreaterThan(0)
        expect(v, l.code).not.toMatch(/[!！¡]/)
      }
      expect(t.summary, l.code).toMatch(/\{t\}.*\{r\}/)
    }
  })
})

// ------------------------------------------------------------------------------------------------- the native sides

describe('the native wiring', () => {
  it('iPhone: the two files in the app target; the goals’ category with the prayers’; «تم» handled before the launch ends; the goals after the Fajr alarm in the refresh', () => {
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    for (const f of ['GoalReminders.swift', 'GoalActionsCore.swift']) expect(pbx.match(new RegExp(`/\\* ${f.replace('.', '\\.')}`, 'g'))?.length, f).toBe(5)
    const pa = read('web/ios/App/App/PrayerActions.swift')
    expect(pa).toContain('GoalActions.categories()')
    expect(pa.indexOf('GoalActions.handles(action)')).toBeLessThan(pa.indexOf('guard action == PrayerActionsCore.prayedAction'))
    const bg = read('web/ios/App/App/MuslimBackground.swift')
    expect(bg.indexOf('FajrAlarmScheduler.renew()')).toBeLessThan(bg.indexOf('GoalAlarmScheduler.renew()'))
    expect(bg.indexOf('AdhanAlarmScheduler.renew()')).toBeLessThan(bg.indexOf('GoalAlarmScheduler.renew()'))
    expect(bg).toContain('GoalActions.topUp()')
    expect(read('web/ios/App/App/AppViewController.swift')).toContain('registerPluginInstance(GoalRemindersPlugin())')
    expect(read('web/src/native/notify.ts')).toContain("GOAL_CATEGORY = 'muslim-goal'")
    expect(read('web/ios/App/App/GoalActionsCore.swift')).toContain('static let category = "muslim-goal"')
  })
  it('Android: its own receiver and plugin under web/android only, set again after a restart and a clock or zone change', () => {
    const m = read('web/android/app/src/main/AndroidManifest.xml')
    const r = m.slice(m.indexOf('.goals.GoalReceiver'), m.indexOf('</receiver>', m.indexOf('.goals.GoalReceiver')))
    for (const a of ['BOOT_COMPLETED', 'MY_PACKAGE_REPLACED', 'SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED', 'TIME_SET', 'TIMEZONE_CHANGED']) expect(r).toContain(a)
    expect(read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/MainActivity.java')).toContain('goals.GoalRemindersPlugin.class')
    const plugin = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/goals/GoalRemindersPlugin.java')
    expect(plugin).toContain('@CapacitorPlugin(name = "GoalReminders")')
    expect(read('web/src/native/goal-device.ts')).toContain("registerPlugin<Plugin>('GoalReminders')")
  })
  it('privacy: nothing of the goals’ reminders is sent anywhere (no fetch in their code)', () => {
    for (const f of ['web/src/daily/goal-reminders.ts', 'web/src/native/goal-budget.ts', 'web/src/native/goal-device.ts', 'web/src/v2/daily/GoalReminderSheet.tsx']) expect(read(f), f).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon/)
  })
})

let swiftc = true
try {
  execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'ignore' })
} catch {
  swiftc = false
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'goals-280-'))
const bin = path.join(dir, 'goals')
let n = 0
const put = (v: unknown) => {
  const f = path.join(dir, `f${n++}.json`)
  fs.writeFileSync(f, JSON.stringify(v))
  return f
}
const run = (...a: (string | number)[]) => JSON.parse(execFileSync(bin, a.map(String), { encoding: 'utf8' }))

beforeAll(async () => {
  if (!swiftc) return
  fs.mkdirSync(path.join(dir, 'main'))
  fs.copyFileSync(path.join(import.meta.dirname, 'swift/goals-280-main.swift'), path.join(dir, 'main/main.swift'))
  await promisify(execFile)('xcrun', ['swiftc', '-o', bin, path.join(IOS, 'App/GoalActionsCore.swift'), path.join(dir, 'main/main.swift')], { maxBuffer: 16 * 1024 * 1024 })
}, 300_000)

describe.skipIf(!swiftc)('GoalActionsCore.swift, as the iPhone runs it', () => {
  const items = plan(manyGoals(4), NOW.toISOString(), 'Asia/Riyadh', 14).map(({ id, at, title, body, goal: g, day, style, sound }) => ({ id, at, title, body, goal: g, day, style, sound }))
  it('the goal and day a notification carries; a prayer’s is not a goal’s', () => {
    expect(run('mark', put({ cap_extra: { url: '/today/goals', kind: 'goal', goal: 'gabc', day: '2026-12-05' } }))).toEqual({ goal: 'gabc', day: '2026-12-05' })
    expect(run('mark', put({ cap_extra: { kind: 'asr', prayer: 'asr', day: '2026-12-05' } }))).toBeNull()
    expect(run('mark', put({ cap_extra: { kind: 'goal', goal: 'g', day: '5-12-2026' } }))).toBeNull()
  })
  it('the box: a repeat kept once, emptied when taken, the newest 120 kept', () => {
    const suite = `muslim.test.goals280.${process.pid}.${Date.now()}`
    try {
      expect(run('box', suite, 3)).toEqual({ count: 3, after: 0, first: 'g0' })
      expect(run('box', suite, 150).count).toBe(120)
    } finally {
      try {
        execFileSync('defaults', ['delete', suite], { stdio: 'ignore' })
      } catch {
        // already gone
      }
    }
  })
  it('the background refresh adds only into the room left, within the horizon, never a pending one or a day done', () => {
    const now = NOW.getTime()
    const near = items.filter((x) => x.at > now + 1000 && x.at <= now + GOAL_DAYS * DAY)
    expect(run('topup', put(items), put([]), 0, put([]), now)).toEqual(near.map((x) => x.id))
    // 60 pending (the prayers): room for 4
    expect(run('topup', put(items), put([]), 60, put([]), now)).toEqual(near.slice(0, 4).map((x) => x.id))
    expect(run('topup', put(items), put([]), 64, put([]), now)).toEqual([])
    expect(run('topup', put(items), put([]), 70, put([]), now)).toEqual([])
    // already pending, or marked done with the app closed
    const first = near[0]
    expect(run('topup', put(items), put([String(first.id)]), 10, put([]), now)).not.toContain(first.id)
    expect(run('topup', put(items), put([]), 10, put([{ goal: first.goal, day: first.day }]), now)).not.toContain(first.id)
    // two days later the window has moved on
    const later = now + 2 * DAY
    for (const id of run('topup', put(items), put([]), 0, put([]), later) as number[]) expect(items.find((x) => x.id === id)!.at).toBeGreaterThan(later)
  })
  it('the alarms wanted: within the horizon, not done; each its own id apart from the Fajr alarm’s and the adhan’s', () => {
    const now = NOW.getTime()
    const wanted = run('wanted', put(items), put([{ goal: items[0].goal, day: items[0].day }]), now) as number[]
    expect(wanted).not.toContain(items[0].id)
    for (const id of wanted) expect(items.find((x) => x.id === id)!.at).toBeLessThanOrEqual(now + GOAL_DAYS * DAY)
    const uuids = run('alarmid', put(items)) as string[]
    expect(new Set(uuids).size).toBe(items.length)
    for (const u of uuids) {
      expect(u).toMatch(/^4D55534C-474F-414C-8A52-\d{12}$/)
      expect(u.startsWith('4D55534C-494D-4641-8A52-')).toBe(false)
    }
    const slot0 = items.find((x) => x.goal === 'g00' && x.day === '2026-12-05')!
    expect(uuids[items.indexOf(slot0)]).toBe('4D55534C-474F-414C-8A52-202612050000')
  })
})
