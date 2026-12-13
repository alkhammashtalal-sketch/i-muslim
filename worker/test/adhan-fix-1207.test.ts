// The Fajr adhan 67 minutes late and twice (Talal 7 Dec, build 41: «حان وقت صلاة الفجر ٥:٢٢ ص» arrived at 6:29, and the
// alerts repeated). Root cause and review: relay/w1/topics/adhan.md (د) and «مراجعة المنسّق للسبب الجذري (7 ديس 11:10)»;
// the platform experiments: relay/w1/0072-review-queue/adhan-late-1207/. Build 41's AdhanAlarmScheduler.syncNotifications
// read a request's time from UNTimeIntervalNotificationTrigger.nextTriggerDate() («now + interval») and re-added it with
// that wait. The eight points of the review, each guarded here:
//   1 no relative time: absolute dates (the plugin cannot: its `at` is an interval, its `on` repeats), `extra.at` the one
//     time read back (sync, «فحص الأذان», the log);       2 idempotent: stable ids, the whole set compared;
//   3 one serial line;  4 nothing at or before now + 5 s;  5 silent beside an alarm, no exception;
//   6 the update from 41;  7 the local log;  8 the watch schedules nothing.
// The Swift is the app's own (AlertPlanCore.swift, PrayerPlan.swift) compiled on the Mac with swift/adhan-fix-1207-main.swift,
// against a fake notification centre and a fake AlarmKit on a fake clock, with a 72-hour run in three set-ups.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ALL_LANGS } from '../../shared/langs'
import { planAlerts } from '../../web/src/native/bells'
import { PAST_MARGIN_MS, reschedule, toGoalNotification, toNotification, type AlertContext, type NotifyApi } from '../../web/src/native/notify'
import { ADHAN_DEFAULTS, saveAdhanPrefs } from '../../web/src/native/adhan-prefs'
import { BUNDLED_SOUNDS, withBundled, type Ready } from '../../web/src/native/alert-sounds'
import { ADHAN_CHECK_TEXT } from '../../web/src/native/adhan-check-strings'
import type { GoalAlert } from '../../web/src/daily/goal-reminders'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const APP = 'web/ios/App/App'
/** A Swift file without its comments: the guards read the code, not its history. */
const code = (p: string) =>
  read(p)
    .split('\n')
    .map((l) => l.replace(/\/\/.*$/, ''))
    .join('\n')
const appSwift = () => fs.readdirSync(path.join(ROOT, APP)).filter((f) => f.endsWith('.swift'))

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض' }
const NOW = new Date('2026-12-07T12:00:00Z')
const BUNDLE_ONLY: Ready = withBundled({}, BUNDLED_SOUNDS.ios as Record<string, string>)
const BELLS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const ctxFor = (os: 'ios' | 'android'): AlertContext => ({
  place: RIYADH as never,
  method: 'UmmAlQura',
  asr: 'shafi',
  lang: 'ar',
  platform: os,
  sound: { choice: 'system', ready: BUNDLE_ONLY, adhan: { prefs: ADHAN_DEFAULTS, caps: { alarm: {} } } },
  timeSensitive: { on: true, setting: 'enabled' },
})

/** The plugin as the system would hold it, and (iOS) the native plan's one call. */
function fakeSystem(withApply: boolean) {
  const pending = new Map<number, Record<string, unknown>>()
  const calls: string[] = []
  const applied: Record<string, unknown>[][] = []
  const api: NotifyApi = {
    checkPermissions: async () => ({ display: 'granted' }) as never,
    requestPermissions: async () => ({ display: 'granted' }) as never,
    getPending: async () => ({ notifications: [...pending.values()].map((n) => ({ id: n.id as number, title: '', body: '', extra: n.extra })) }) as never,
    cancel: async (o) => {
      calls.push('cancel')
      o.notifications.forEach((n) => pending.delete(Number(n.id)))
    },
    schedule: async (o) => {
      calls.push('schedule')
      for (const n of o.notifications) pending.set(n.id, n as never)
      return { notifications: [] }
    },
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }) as never,
    ...(withApply
      ? {
          apply: async (o: { notifications: Record<string, unknown>[] }) => {
            calls.push('apply')
            applied.push(o.notifications)
          },
        }
      : {}),
  }
  return { api, pending, calls, applied }
}

const goal = (at: number, id = 777): GoalAlert => ({ id, at, kind: 'goal', goal: 'g1', day: '2026-12-07', title: 'ورد', body: 'أهدافي', url: '/today/goals', style: 'notify', sound: 'calm' } as GoalAlert)

describe('point 1: every iPhone alert carries its own time as `extra.at` (the one time read back)', () => {
  it('extra.at === a.at for every planned alert, the five prayers and every other kind, and for a goal', () => {
    saveAdhanPrefs(ADHAN_DEFAULTS)
    const plan = planAlerts({ place: RIYADH, bells: BELLS, ward: true, iqama: { on: true, min: { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } }, pre: { on: true, min: 15 }, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW })
    expect(plan.length).toBe(64)
    for (const a of plan) {
      const n = toNotification(a, false, 'ios', ctxFor('ios').sound, ctxFor('ios').timeSensitive, 'ar', RIYADH.timeZone)
      expect(n.extra.at, `${a.kind} ${a.id}`).toBe(a.at)
      expect(n.schedule.at.getTime()).toBe(a.at)
    }
    const g = goal(NOW.getTime() + 3_600_000)
    expect(toGoalNotification(g, false, 'ios').extra.at).toBe(g.at)
    expect(toGoalNotification(g, false, 'ios', true).extra).toMatchObject({ at: g.at, alarm: true })
  })

  it('Android is left exactly as it was (no new field in its extra)', () => {
    const plan = planAlerts({ place: RIYADH, bells: ['dhuhr'], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW })
    expect(toNotification(plan[0], false, 'android', ctxFor('android').sound).extra).toEqual({ url: plan[0].url, kind: 'dhuhr' })
    expect(toGoalNotification(goal(NOW.getTime() + 3_600_000), false, 'android').extra).not.toHaveProperty('at')
  })

  it('the plugin cannot schedule an absolute date on iOS: `at` becomes an interval from now, `on` repeats', () => {
    const plugin = read('web/node_modules/@capacitor/local-notifications/ios/Sources/LocalNotificationsPlugin/LocalNotificationsPlugin.swift')
    expect(plugin).toContain('return UNTimeIntervalNotificationTrigger(timeInterval: dateInterval.duration, repeats: repeats)')
    expect(plugin).toContain('return UNCalendarNotificationTrigger(dateMatching: dateComponents, repeats: true)')
    // a past `at` is delivered at once (the weak point of point 4)
    expect(plugin).toMatch(/if dateInfo\.date! < Date\(\) \{[\s\S]{0,800}?return nil/)
  })

  it('no Swift of the app reads a trigger’s next date, nor makes an interval trigger: absolute dates only', () => {
    for (const f of appSwift()) {
      const c = code(`${APP}/${f}`)
      expect(c, f).not.toContain('nextTriggerDate')
      expect(c, f).not.toContain('UNTimeIntervalNotificationTrigger')
    }
    expect(code(`${APP}/AlertPlan.swift`)).toContain('UNCalendarNotificationTrigger(dateMatching: AlertPlanCore.components(at), repeats: false)')
    for (const f of ['PrayerActions.swift', 'GoalReminders.swift', 'AlertSoundsPlugin.swift']) expect(code(`${APP}/${f}`), f).toContain('AlertPlanCore.components(')
    // «فحص الأذان» reads `extra.at`
    expect(code(`${APP}/AlertSoundsPlugin.swift`)).toMatch(/AlertPlanner\.number\(extra\?\["at"\]\)/)
    // the sound names: no file at the web assets' root, so the plugin's www/public search found nothing to copy
    expect(fs.readdirSync(path.join(ROOT, 'web/public')).filter((f) => /\.(caf|wav|aiff?|mp3|m4a)$/.test(f))).toEqual([])
  })

  it('on the iPhone the page hands the whole plan to the native side; the plugin schedules nothing there', async () => {
    saveAdhanPrefs(ADHAN_DEFAULTS)
    const sys = fakeSystem(true)
    const n = await reschedule(sys.api, { bells: BELLS, ward: true }, ctxFor('ios'), NOW, async () => void sys.calls.push('alarms'))
    expect(sys.calls).toEqual(['alarms', 'apply'])
    expect(sys.applied[0]).toHaveLength(n)
    for (const x of sys.applied[0]) expect((x.extra as { at: number }).at).toBe((x.schedule as { at: Date }).at.getTime())
    const device = read('web/src/native/device.ts')
    // Android: the plugin's methods in a plain object, never the raw plugin, whose Proxy «has» `apply` (C1 of the
    // review of defaults-140, 13 Dec; android-notify-140.test.ts runs it on Capacitor's own proxy).
    expect(device).toContain("platform() === 'ios' ? iosNotifyApi(LocalNotifications) : androidNotifyApi(LocalNotifications)")
    expect(device).not.toMatch(/(reschedule|applyLocal)\(LocalNotifications,/)
    // Android: the plugin's own path, as before (what is pending cancelled, the plan scheduled, then its adhan service)
    const and = fakeSystem(false)
    await reschedule(and.api, { bells: BELLS, ward: true }, ctxFor('android'), NOW, async () => void and.calls.push('alarms'))
    await reschedule(and.api, { bells: BELLS, ward: true }, ctxFor('android'), NOW, async () => void and.calls.push('alarms'))
    expect(and.calls).toEqual(['schedule', 'alarms', 'cancel', 'schedule', 'alarms'])
  })
})

describe('point 2: idempotent', () => {
  it('two plans at the same moment hand over exactly the same set (ids, times, contents)', async () => {
    saveAdhanPrefs(ADHAN_DEFAULTS)
    const sys = fakeSystem(true)
    await reschedule(sys.api, { bells: BELLS, ward: true }, ctxFor('ios'), NOW)
    await reschedule(sys.api, { bells: BELLS, ward: true }, ctxFor('ios'), NOW)
    expect(JSON.stringify(sys.applied[1])).toBe(JSON.stringify(sys.applied[0]))
    // the id is the (day, kind): unique in the set, and the same alert keeps it a day later
    const ids = sys.applied[0].map((x) => x.id)
    expect(new Set(ids).size).toBe(ids.length)
    await reschedule(sys.api, { bells: BELLS, ward: true }, ctxFor('ios'), new Date(NOW.getTime() + 86_400_000))
    const later = new Map(sys.applied[2].map((x) => [x.id, x]))
    const same = sys.applied[0].filter((x) => later.has(x.id))
    expect(same.length).toBeGreaterThan(30)
    for (const x of same) expect((later.get(x.id)!.extra as { at: number }).at).toBe((x.extra as { at: number }).at)
  })

  it('the native side compares the whole wanted set with what is pending, by id and fingerprint', () => {
    const c = code(`${APP}/AlertPlanCore.swift`)
    expect(c).toContain('static func apply(wanted: [Item], pending: [Item], alarms: [Double]?, keep: Bool, now: Double) -> Change')
    expect(c).toMatch(/p\.version == version, p\.at == at, p\.fp == w\.fp, p\.audible == want/)
    expect(code(`${APP}/AlertPlan.swift`)).toContain('"muslim_fp": fp')
  })
})

describe('point 3: one serial line', () => {
  it('the page’s plan, both alarms’ renewals, the stop intents, the background refresh, «جرّب الآن» and the reminders all take AlertSerial', () => {
    expect(code(`${APP}/AlertPlan.swift`)).toMatch(/enum AlertSerial \{[\s\S]*static func run<T: Sendable>/)
    expect(code(`${APP}/AlertPlan.swift`)).toContain('await AlertSerial.run { await AlertPlanner.applyNow(list) }')
    expect(code(`${APP}/AdhanAlarm.swift`)).toMatch(/static func renew\(now: Date = Date\(\), sync: Bool = true\) async -> Result \{\s*await AlertSerial\.run \{/)
    expect(code(`${APP}/FajrAlarm.swift`)).toMatch(/static func renew\(now: Date = Date\(\)\) async -> Result \{\s*await AlertSerial\.run \{/)
    expect(code(`${APP}/AdhanAlarm.swift`)).toMatch(/struct AdhanAlarmStoppedIntent[\s\S]*await AdhanAlarmScheduler\.renew\(\)/)
    expect(code(`${APP}/GoalReminders.swift`)).toMatch(/await GoalAlarmScheduler\.renew\(\)/) // its stop: through the adhan's renewal
    expect(code(`${APP}/MuslimBackground.swift`)).toContain('await AlertSerial.run { await GoalActions.topUp() }')
    expect(code(`${APP}/AdhanAlarmPlugin.swift`)).toContain('await AlertSerial.run { await AdhanAlarmTest.run(')
    expect(code(`${APP}/AlertSoundsPlugin.swift`)).toContain('await AlertSerial.run {')
    expect(code(`${APP}/PrayerActions.swift`)).toContain('await AlertSerial.run { (try? await center.add(reminder)) != nil }')
    expect(code(`${APP}/GoalReminders.swift`)).toContain('await AlertSerial.run { (try? await center.add(r)) != nil }')
    // the only `center.add` / removal of the plan's requests are in AlertPlan.swift (and the ones above, on the line)
    for (const f of appSwift().filter((x) => !['AlertPlan.swift', 'PrayerActions.swift', 'GoalReminders.swift', 'AlertSoundsPlugin.swift'].includes(x))) {
      expect(code(`${APP}/${f}`), f).not.toMatch(/center\.add\(|\.add\(UNNotificationRequest/)
    }
    // the old private chains are gone (no second line beside AlertSerial)
    expect(code(`${APP}/AdhanAlarm.swift`)).not.toContain('private static var tail')
    expect(code(`${APP}/FajrAlarm.swift`)).not.toContain('private static var tail')
  })

  it('every renewal ends with the sync, the open and the launch included (safe now: a sync never moves a time)', () => {
    expect(code(`${APP}/AdhanAlarm.swift`)).toContain('await AlertPlanner.syncNow("adhan renew")')
    expect(code(`${APP}/FajrAlarm.swift`)).toContain('await AlertPlanner.syncNow("fajr alarm renew")')
    const bg = code(`${APP}/MuslimBackground.swift`)
    expect(bg).toContain('await refresh("background")')
    expect(bg).toContain('Task { await refresh("open") }')
    expect(bg).toContain('await AlertPlanner.sync("launch")')
    expect(bg).toContain('if !renewed { await AlertPlanner.sync(reason) }')
  })
})

describe('point 4: nothing at or before now + 5 s', () => {
  it('a plan a few seconds before a prayer never hands it over (iOS and Android), with the clock moving while it plans', async () => {
    saveAdhanPrefs(ADHAN_DEFAULTS)
    const day = planAlerts({ place: RIYADH, bells: BELLS, ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW })
    const asr = day.find((a) => a.kind === 'asr')!
    for (const os of ['ios', 'android'] as const) {
      for (const before of [60_000, 6_000, 5_000, 3_000, 500]) {
        const now = new Date(asr.at - before)
        const sys = fakeSystem(os === 'ios')
        await reschedule(sys.api, { bells: BELLS, ward: false }, ctxFor(os), now)
        const handed = os === 'ios' ? sys.applied[0] : [...sys.pending.values()]
        const times = handed.map((x) => (x.schedule as { at: Date }).at.getTime())
        expect(times.every((t) => t > now.getTime() + PAST_MARGIN_MS), `${os} ${before}`).toBe(true)
        expect(handed.some((x) => x.id === asr.id), `${os} ${before}`).toBe(before > PAST_MARGIN_MS)
      }
    }
    // the fake clock moves 8 s while the alarms are set: Asr, 10 s away when planned, is 2 s away at the hand-over
    let t = asr.at - 10_000
    vi.spyOn(Date, 'now').mockImplementation(() => t)
    const sys = fakeSystem(true)
    await reschedule(sys.api, { bells: BELLS, ward: false }, ctxFor('ios'), new Date(t), async () => void (t += 8_000))
    expect(sys.applied[0].some((x) => x.id === asr.id)).toBe(false)
    expect(sys.applied[0].every((x) => (x.schedule as { at: Date }).at.getTime() > t + PAST_MARGIN_MS)).toBe(true)
  })

  it('a goal reminder too, and the native side drops it as well (AlertPlanCore.marginMs, GoalActionsCore.topUp)', async () => {
    const sys = fakeSystem(true)
    const now = NOW.getTime()
    await reschedule(sys.api, { bells: [], ward: false }, ctxFor('ios'), NOW, undefined, { alerts: [goal(now + 3_000, 1), goal(now + 60_000, 2)] })
    expect(sys.applied[0].map((x) => x.id)).toEqual([2])
    expect(code(`${APP}/AlertPlanCore.swift`)).toContain('static let marginMs: Double = 5_000')
    expect(code(`${APP}/GoalActionsCore.swift`)).toContain('$0.at > now + 5000')
  })
})

describe('point 5 and 6, and the 72 hours: the app’s own Swift on a fake clock', () => {
  let swiftc = true
  try {
    execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'ignore' })
  } catch {
    swiftc = false
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adhan-fix-1207-'))
  const bin = path.join(dir, 'fix')
  const run = (...a: string[]) => JSON.parse(execFileSync(bin, a, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }))
  beforeAll(() => {
    if (!swiftc) return
    fs.mkdirSync(path.join(dir, 'main'))
    fs.copyFileSync(path.join(import.meta.dirname, 'swift/adhan-fix-1207-main.swift'), path.join(dir, 'main/main.swift'))
    execFileSync('xcrun', ['swiftc', '-o', bin, path.join(ROOT, 'web/ios/App/Shared/PrayerPlan.swift'), path.join(ROOT, APP, 'AlertPlanCore.swift'), path.join(dir, 'main/main.swift')], { stdio: 'pipe' })
  }, 300_000)

  it.skipIf(!swiftc)('syncs at +67 min, +6 h and +24 h move no time by more than 1 s; beside an alarm the entry stays silent, without one it rings', () => {
    const rows = run('drift') as { alarmKit: boolean; maxDriftMs: number; audibleBesideAlarm: number; silentWithoutAlarm: number; silentNow: number; violations: string[] }[]
    expect(rows).toHaveLength(2)
    for (const r of rows) {
      expect(r.maxDriftMs).toBeLessThanOrEqual(1000)
      expect(r.audibleBesideAlarm).toBe(0)
      expect(r.silentWithoutAlarm).toBe(0)
      expect(r.violations).toEqual([])
    }
    expect(rows[0].silentNow).toBeGreaterThan(20) // iOS 26: the prayers with an alarm are silent
    expect(rows[1].silentNow).toBe(0) // before iOS 26: no alarm, every entry rings
  })

  it.skipIf(!swiftc)('the update from build 41: each old request at the time the page gave it, or gone; the reminders and the test untouched', () => {
    const r = run('legacy')
    // 100 (2 h ahead) rebuilt with its sound, 101 beside an alarm rebuilt silent, 104 (an iqama) rebuilt;
    // 102 (past), 103 (no time), 105 (3 s ahead: within 5 s) removed; the snooze and «جرّب الآن» not touched
    expect(r.sync.add).toEqual([
      { id: '100', at: 7_200_000, audible: true },
      { id: '101', at: 10_800_000, audible: false },
      { id: '104', at: 14_400_000, audible: true },
    ])
    expect(r.sync.remove).toEqual(['102', '103', '105'])
    expect(r.sync.migrated).toBe(6)
    // the page's first plan after it: what it does not want goes, the old version included
    expect(r.apply.remove).toEqual(['100', '102', '103', '104', '105'])
    expect(r.apply.add).toEqual([{ id: '101', audible: false }])
  })

  it.skipIf(!swiftc)('idempotent: the same plan again changes nothing (five opens a minute apart), a new city replaces each under the same id; the 5 s margin', () => {
    const r = run('idempotent')
    expect(r.first).toBe(64)
    expect(r.again).toEqual({ add: 0, remove: 0, kept: 64 })
    expect(r.changes).toBe(0)
    expect(r.moved).toEqual({ add: 64, remove: 0, kept: 0, wanted: 64 })
    expect(r.margin).toEqual({ added: ['2'], dropped: ['1', '3'] })
    expect(r.dup).toEqual([{ id: '7', at: 3_600_000 }])
    expect(r.violations).toEqual([])
  })

  it.skipIf(!swiftc)('AlarmKit unreadable: no sound changes; readable and the alarms really gone: the sounds come back; «keepSound» keeps the muezzin', () => {
    const r = run('unreadable')
    expect(r.silentBefore).toBeGreaterThan(20)
    expect(r.syncChanges).toBe(0)
    expect(r.applyChangedSound).toBe(0)
    expect(r.restoredAfter).toBe(r.silentBefore)
    expect(r.keepSoundAudible).toBe(true)
  })

  it.skipIf(!swiftc)('the absolute date components are UTC and give back the time to the second', () => {
    expect(run('components')).toEqual({ bad: [] })
  })

  it.skipIf(!swiftc)('72 hours (the update from 41, open, alarms stopped, background refresh, a city change, AlarmKit unreadable once): exactly one sounding alert per prayer at its time ±1 s', () => {
    for (const v of ['alarms', 'ios25', 'fajrAlarm']) {
      const r = run('sim', v)
      expect(r.prayers, v).toBe(15)
      expect(r.counts, v).toEqual([{ audible: 1, prayers: 15 }])
      expect(r.failures, v).toEqual([])
      expect(r.late, v).toBe(0)
      expect(r.stale, v).toBe(0)
      expect(r.violations, v).toEqual([])
      expect(r.events, v).toBeGreaterThan(30)
      // build 41 had left requests at the wrong time on the phone; the update put them right
      if (v !== 'ios25') expect(r.legacyLateBeforeUpdate, v).toBeGreaterThan(10)
    }
  })

  it.skipIf(!swiftc)('the harness sees build 41’s fault: the same 72 hours with its sync give late and doubled adhans', () => {
    const r = run('sim', 'alarms', '1')
    expect(r.failures.length).toBeGreaterThan(5)
    expect(r.counts.find((c: { audible: number }) => c.audible === 2)?.prayers).toBeGreaterThan(5)
    expect(r.late).toBeGreaterThan(5)
    expect(r.failures.join('\n')).toMatch(/notification at \d{3,4}s from its time/)
  })

  // Release safety (ج)2 (Talal 7 Dec 11:29: «تاكد هذا الإخفاق وغيره لن يتكرر»; relay/w1/topics/release-safety.md,
  // CLAUDE.md «سلامة الإصدارات», docs/incidents/2026-12-07-adhan-late.md): four invariants run on every build and never
  // deleted. scripts/release-gate.mjs fails when any of these four titles is missing from this file, and its --submit
  // mode runs this file and fails on any failed or skipped test.
  describe('release safety invariants (kept forever)', () => {
    it.skipIf(!swiftc)('invariant: no alert delivered more than 2 minutes after its time', () => {
      for (const v of ['alarms', 'ios25', 'fajrAlarm']) {
        const r = run('sim', v)
        expect(r.events, v).toBeGreaterThan(30)
        expect(r.maxLateMs, v).toBeLessThanOrEqual(120_000)
        expect(r.maxLateMs, v).toBeLessThanOrEqual(1_000) // in fact on the second
      }
      // the harness sees it: build 41 over the same 72 hours delivers far past two minutes
      expect(run('sim', 'alarms', '1').maxLateMs).toBeGreaterThan(120_000)
    })

    it.skipIf(!swiftc)('invariant: one sound per prayer', () => {
      for (const v of ['alarms', 'ios25', 'fajrAlarm']) {
        const r = run('sim', v)
        expect(r.prayers, v).toBe(15)
        expect(r.counts, v).toEqual([{ audible: 1, prayers: 15 }])
      }
      expect(run('sim', 'alarms', '1').counts.some((c: { audible: number }) => c.audible > 1)).toBe(true)
    })

    it.skipIf(!swiftc)('invariant: no alert for a past time', () => {
      for (const v of ['alarms', 'ios25', 'fajrAlarm']) {
        const r = run('sim', v)
        expect(r.stale, v).toBe(0)
        expect(r.violations, v).toEqual([]) // the fake centre records any add at or before now + 5 s
      }
      // the native rule: at now + 5 s exactly and before it, dropped
      expect(run('idempotent').margin).toEqual({ added: ['2'], dropped: ['1', '3'] })
    })

    it.skipIf(!swiftc)('invariant: re-open or sync 10 times leaves the pending set unchanged', () => {
      const rows = run('reopen10') as { variant: string; pending: number; alarms: number; changed: string[]; fired: number; violations: string[] }[]
      expect(rows.map((r) => r.variant)).toEqual(['alarms', 'ios25', 'fajrAlarm'])
      for (const r of rows) {
        expect(r.pending, r.variant).toBe(64)
        expect(r.fired, r.variant).toBe(0)
        expect(r.changed, r.variant).toEqual([])
        expect(r.violations, r.variant).toEqual([])
      }
      expect(rows[0].alarms).toBeGreaterThan(20)
      // build 41 re-added everything at each open: the harness sees the churn
      for (const r of run('reopen10', '1') as { changed: string[] }[]) expect(r.changed.length).toBeGreaterThan(0)
    })
  })

  it.skipIf(!swiftc)('release safety (ج)4: the log counts the alerts delivered more than two minutes late (two minutes exactly is on time; an alarm seen late by the app is not a delivery)', () => {
    expect(run('late')).toEqual({ count: 1, maxMs: 121_000, empty: { count: 0, maxMs: 0 }, lateMs: 120_000 })
  })

  it.skipIf(!swiftc)('point 7: the log keeps each alert’s time, its scheduling, its delivery; «غير قابل للتحقق» for what the system cannot prove', () => {
    const r = run('log')
    expect(r.records).toBe(4)
    expect(r.first).toEqual({ scheduledAt: 0, deliveredAt: 3_600_400, via: 'willPresent' })
    expect(r.pruned).toBe(4) // older than seven days: gone
    const text: string = r.text
    expect(text).toContain('fajr | 2026-12-08 | notification silent (beside alarm) | 2026-12-07T16:00:00+03:00 | 2026-12-07T15:00:00+03:00 | id 11 | 2026-12-07T16:00:00+03:00 (willPresent, +0s) | غير قابل للتحقق')
    expect(text).toContain('fajr | 2026-12-08 | alarm | 2026-12-07T16:00:00+03:00 | 2026-12-07T15:00:00+03:00 | id UUID-1 | gone from AlarmKit by 2026-12-07T16:00:30+03:00; ring time غير قابل للتحقق | 2026-12-07T16:00:02+03:00 (alarmkit-alerting)')
    // a past alert the system never said it delivered: not invented
    expect(text).toMatch(/dhuhr \| 2026-12-08 \| notification with sound \| 2026-12-07T17:00:00\+03:00 .*\| غير قابل للتحقق \| غير قابل للتحقق/)
    expect(text).toMatch(/asr \| .*\| pending \| -/)
    expect(text).toContain('apply wanted=3')
  })
})

describe('release safety (ج)3: the source guard', () => {
  it('source guard: no UNTimeIntervalNotificationTrigger and no nextTriggerDate() in the prayer or goal alert code (comments may tell the history)', () => {
    const shared = fs.readdirSync(path.join(ROOT, 'web/ios/App/Shared')).filter((f) => f.endsWith('.swift'))
    const files = [...appSwift().map((f) => `${APP}/${f}`), ...shared.map((f) => `web/ios/App/Shared/${f}`)]
    // the guard covers the prayer alerts and the goals: these files exist and are read
    for (const f of ['AlertPlan.swift', 'AlertPlanCore.swift', 'AdhanAlarm.swift', 'FajrAlarm.swift', 'PrayerActions.swift', 'MuslimBackground.swift', 'AlertSoundsPlugin.swift', 'GoalReminders.swift', 'GoalActionsCore.swift'])
      expect(files, f).toContain(`${APP}/${f}`)
    expect(files).toContain('web/ios/App/Shared/PrayerPlan.swift')
    for (const f of files) {
      const c = code(f)
      expect(c, f).not.toContain('nextTriggerDate')
      expect(c, f).not.toContain('UNTimeIntervalNotificationTrigger')
    }
  })
})

describe('release safety (ج)4: «فحص الأذان» warns of a late alert', () => {
  it('the page reads the count from the phone’s log and shows a warning row when it is above zero; its words in all 32 languages', () => {
    const check = read('web/src/native/AdhanCheck.tsx')
    expect(check).toContain("{os === 'ios' && late > 0 && (")
    expect(check).toContain('data-testid="adhan-check-late"')
    expect(check).toContain("c.late.replace('{n}', num(late, lang))")
    expect(read('web/src/native/alert-plan-ios.ts')).toContain('AlertPlan.late()')
    const plan = code(`${APP}/AlertPlan.swift`)
    expect(plan).toContain('CAPPluginMethod(name: "late", returnType: CAPPluginReturnPromise)')
    expect(plan).toContain('AlertPlanCore.late(load())')
    expect(code(`${APP}/AlertPlanCore.swift`)).toContain('static let lateMs: Double = 120_000')
    for (const l of ALL_LANGS) {
      const t = ADHAN_CHECK_TEXT[l] as unknown as Record<string, string>
      for (const k of ['late', 'lateHint']) {
        expect(t[k]?.trim().length, `${l}.${k}`).toBeGreaterThan(0)
        expect(t[k], `${l}.${k}`).not.toMatch(/!/)
      }
      expect(t.late, l).toContain('{n}')
    }
    for (const k of ['late', 'lateHint']) expect((ADHAN_CHECK_TEXT.ar as unknown as Record<string, string>)[k].replace('{n}', ''), k).not.toMatch(/[A-Za-z]/)
    expect(new Set(ALL_LANGS.map((l) => ADHAN_CHECK_TEXT[l].late)).size).toBe(ALL_LANGS.length)
  })
})

describe('point 5: no exception, in the code', () => {
  it('the alarms read are the adhan’s and «منبّه الفجر»; unreadable means no sound change; the sound is set only from that answer', () => {
    const plan = code(`${APP}/AlertPlan.swift`)
    expect(plan).toContain('PrayerPlan.isAdhan($0.id) || PrayerPlan.isOurs($0.id)')
    expect(plan).toContain('guard let all = try? AlarmManager.shared.alarms else { return (nil, [], []) }')
    expect(code(`${APP}/AlertPlanCore.swift`)).toContain('guard let a = alarms else { return current ?? i.audible }')
    expect(plan).toContain('c.sound = audible ? clip.map { UNNotificationSound(named: UNNotificationSoundName($0)) } : nil')
  })
})

describe('point 7: the log on the device, copied by the person', () => {
  it('delivery recorded from willPresent, didReceive and the delivered list; the alarms set, alerting and gone; a file in Application Support', () => {
    expect(code(`${APP}/PrayerActions.swift`)).toContain('AlertLogStore.delivered(notification, via: "willPresent")')
    expect(code(`${APP}/PrayerActions.swift`)).toContain('AlertLogStore.delivered(response.notification, via: "didReceive")')
    const plan = code(`${APP}/AlertPlan.swift`)
    expect(plan).toContain('via: "delivered-list"')
    expect(plan).toContain('.applicationSupportDirectory')
    expect(code(`${APP}/AdhanAlarm.swift`)).toContain('type: "alarm", at: slot.at')
    // nothing is sent: no network in the log's files
    for (const f of ['AlertPlan.swift', 'AlertPlanCore.swift']) expect(code(`${APP}/${f}`), f).not.toMatch(/URLSession|URLRequest|http/)
  })

  it('«فحص الأذان» on the iPhone has the log’s row and «انسخ السجل», in all 32 languages', () => {
    const check = read('web/src/native/AdhanCheck.tsx')
    expect(check).toContain("{os === 'ios' && (")
    expect(check).toContain('data-testid="adhan-check-log-copy"')
    expect(read('web/src/native/alert-plan-ios.ts')).toContain('navigator.clipboard.writeText(r.text)')
    for (const l of ALL_LANGS) {
      const t = ADHAN_CHECK_TEXT[l] as unknown as Record<string, string>
      for (const k of ['logRow', 'copyLog', 'copied', 'copyFailed']) {
        expect(t[k]?.trim().length, `${l}.${k}`).toBeGreaterThan(0)
        expect(t[k], `${l}.${k}`).not.toMatch(/!/)
      }
    }
    for (const k of ['logRow', 'copyLog', 'copied', 'copyFailed']) expect((ADHAN_CHECK_TEXT.ar as unknown as Record<string, string>)[k], k).not.toMatch(/[A-Za-z]/)
  })
})

describe('point 8: the Apple Watch schedules nothing of its own', () => {
  it('its release code adds no notification and sets no alarm (the iPhone’s notification is forwarded, the same one)', () => {
    for (const d of ['web/ios/App/MuslimWatch', 'web/ios/App/MuslimWatchWidgets']) {
      for (const f of fs.readdirSync(path.join(ROOT, d)).filter((x) => x.endsWith('.swift'))) {
        // the release build: what is outside `#if DEBUG … #endif`
        const release = code(`${d}/${f}`).replace(/#if DEBUG[\s\S]*?#endif/g, '')
        expect(release, f).not.toMatch(/UNNotificationRequest|\.add\(|AlarmManager|UNUserNotificationCenter|WKExtendedRuntimeSession/)
      }
    }
  })
})

describe('the Xcode project and the build', () => {
  it('both new files in the app’s sources, the plugin registered, one build of 1.3.4 from 42 on', () => {
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    for (const f of ['AlertPlanCore.swift', 'AlertPlan.swift']) {
      expect(pbx).toContain(`/* ${f} in Sources */ = {isa = PBXBuildFile;`)
      expect(pbx.match(new RegExp(`/\\* ${f.replace('.', '\\.')} in Sources \\*/,`, 'g'))).toHaveLength(1)
    }
    expect(read(`${APP}/AppViewController.swift`)).toContain('bridge?.registerPluginInstance(AlertPlanPlugin())')
    // the build number read from the project itself, so the test does not go stale with each build (build 44, U7): one
    // number in the four targets' eight configurations, and no older than 42, the build that brought these files
    const build = Number(/CURRENT_PROJECT_VERSION = (\d+);/.exec(pbx)?.[1])
    expect(build).toBeGreaterThanOrEqual(42)
    expect(pbx.match(/CURRENT_PROJECT_VERSION = [^;]+;/g)).toEqual(Array(8).fill(`CURRENT_PROJECT_VERSION = ${build};`))
    expect(pbx.match(/MARKETING_VERSION = [^;]+;/g)).toEqual(Array(8).fill('MARKETING_VERSION = 1.3.5;'))
  })
})
