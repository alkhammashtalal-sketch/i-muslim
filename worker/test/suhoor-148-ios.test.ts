// «منبّه السحور» on the iPhone (Ramadan 1.4.0; web/ios/App/App/SuhoorPlanCore.swift, SuhoorAlarm.swift): the app's own
// Swift rules compiled on the Mac and run on a fake clock and a fake AlarmKit (worker/test/swift/suhoor-148-main.swift):
// ids apart from the Fajr alarm's and the adhan's, the days ahead, idempotent renewals, the snooze never past Fajr, off
// takes every one away and nothing else, a ringing alarm kept, the limit's order (goals, then suhoor, never a prayer),
// and 72 hours across the eve of Ramadan. Then the chain's order in the source, the project, the plugin, the sound.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { alertId, DAY_SLOTS } from '../../web/src/native/bells'

const ROOT = path.resolve(import.meta.dirname, '../..')
const APP = 'web/ios/App/App'
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
/** The code without its comments. */
const code = (f: string) =>
  read(f)
    .split('\n')
    .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('///'))
    .join('\n')

let swiftc = true
try {
  execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'ignore' })
} catch {
  swiftc = false
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'suhoor-148-'))
const bin = path.join(dir, 'suhoor')
const run = (s: string) => JSON.parse(execFileSync(bin, [s], { encoding: 'utf8' }))

describe('the suhoor’s Swift on a fake clock', () => {
  beforeAll(() => {
    if (!swiftc) return
    fs.mkdirSync(path.join(dir, 'main'))
    fs.copyFileSync(path.join(import.meta.dirname, 'swift/suhoor-148-main.swift'), path.join(dir, 'main/main.swift'))
    execFileSync('xcrun', ['swiftc', '-o', bin, path.join(ROOT, APP, 'SuhoorPlanCore.swift'), path.join(dir, 'main/main.swift')], { stdio: 'pipe' })
  }, 300_000)

  it.skipIf(!swiftc)('ids: «MUSLIM SU», the date, 0000 (its snooze 0001); never the Fajr alarm’s or the adhan’s', () => {
    expect(run('ids')).toEqual({ id: '4D55534C-494D-5355-8A52-202702080000', snooze: '4D55534C-494D-5355-8A52-202702080001', ours: true, snoozeIsSnooze: true, mainIsSnooze: false, fajrOurs: false, adhanOurs: false })
  })
  it.skipIf(!swiftc)('the days ahead: at most 14, all ahead of the lead, in order, one a day; none when off', () => {
    const r = run('wanted') as { rows: { n: number; allAhead: boolean; sorted: boolean; unique: boolean }[]; off: number; nilSaved: number }
    for (const x of r.rows) {
      expect(x.n).toBeLessThanOrEqual(14)
      expect(x).toMatchObject({ allAhead: true, sorted: true, unique: true })
    }
    expect(r.rows[0].n).toBe(14)
    expect(r.rows.at(-1)!.n).toBe(0)
    expect(r.off).toBe(0)
    expect(r.nilSaved).toBe(0)
  })
  it.skipIf(!swiftc)('idempotent: ten renewals change nothing; new words make them again at the same times', () => {
    expect(run('idempotent')).toEqual({ count: 14, changes: 0, sameAfterWords: true })
  })
  it.skipIf(!swiftc)('the snooze: ten minutes, never within a minute of Fajr, from every minute choice', () => {
    const r = run('snooze') as { chains: { minutes: number; rings: number; last: number; firstCanSnooze: boolean }[]; refusedAt: boolean; edge: number }
    for (const c of r.chains) {
      expect(c.firstCanSnooze).toBe(true)
      expect(c.last).toBeGreaterThanOrEqual(60_000)
    }
    expect(r.refusedAt).toBe(true)
  })
  it.skipIf(!swiftc)('«غفوة» pressed late in the ring, ten minutes no longer fitting: it rings once more two minutes before Fajr; within three minutes of it, none', () => {
    expect(run('pressed')).toEqual({ before: [5, 1, 2, 2, 2, 2, -1, -1, -1, -1], again: 2, rung: 2, beforeFajr: true, furtherSnooze: false })
  })
  it('the press goes by that rule, the button by the ten minutes as before', () => {
    const c = code(`${APP}/SuhoorAlarm.swift`)
    expect(c.split('static func snooze(')[1].split('struct SuhoorAlarmSnoozeIntent')[0]).toContain('guard let at = SuhoorPlanCore.pressedAt(now: nowMs, fajr: fajr)')
    expect(c).toContain('let withSnooze = SuhoorPlanCore.canSnooze(at: ringAt, fajr: slot.fajr)')
  })
  it.skipIf(!swiftc)('turned off: every suhoor alarm and its snooze go, another’s alarm stays', () => {
    expect(run('off')).toEqual({ had: 15, left: 1, otherKept: true })
  })
  it.skipIf(!swiftc)('a ringing alarm is never cancelled by a renewal', () => {
    expect(run('ringing')).toEqual({ kept: true })
  })
  it.skipIf(!swiftc)('AlarmKit’s limit: the goals go first, then the suhoor, never a prayer', () => {
    expect(run('limit')).toEqual({ both: 'goals', suhoorOnly: 'suhoor', none: 'nil' })
  })
  it.skipIf(!swiftc)('72 hours from the eve of Ramadan: each day rings once at its minute, two snoozes, nothing at or after Fajr, nothing before Ramadan', () => {
    expect(run('run72')).toEqual({ problems: [], mainRings: 2, daysRung: 2, twice: 0, snoozeRings: 2, pendingMax: 14, beforeRamadan: 0 })
  })
})

describe('the server’s offset and the alarm stopped', () => {
  it.skipIf(!swiftc)('the days of the server offset in force: 0 → 8 Feb … 9 Mar; +1 read in the background → 7 Feb … 8 Mar; a failed read keeps +1; an older page’s untagged days all stand', () => {
    expect(run('globals')).toEqual({ zeroFirst: '2027-02-08', zeroLast: '2027-03-09', zeroN: 30, oneFirst: '2027-02-07', oneLast: '2027-03-08', oneN: 30, kept: 1, untagged: 31, pageOnly: 30 })
  })
  it.skipIf(!swiftc)('/api/config/hijri read strictly: an integer within −2…2 (clamped), anything else changes nothing', () => {
    expect(run('parse')).toEqual({ values: ['1', '-1', '0', '2', 'nil', 'nil', 'nil', 'nil'] })
  })
  it.skipIf(!swiftc)('occasions-148 review: the server’s «ramadan» off drops the Ramadan days natively, by the fresher read; before iOS 26 the pending Ramadan suhoor notifications go', () => {
    const r = run('ramadanOff') as Record<string, unknown>
    expect(r.onCount).toBe(3)
    expect(r.parsed).toEqual(['off', 'on', 'on', 'nil'])
    expect(r.offDays).toEqual([r.third])
    expect([r.afterOlder, r.afterUntimed, r.afterNewer]).toEqual([false, false, true])
    expect(r.pageOff).toBe(1)
    expect(r.drop).toEqual(['a'])
    expect(r.keep).toEqual([])
  })

  it.skipIf(!swiftc)('before iOS 26: the suhoor’s notification of a day announced as an Eid goes, with the app closed; the thirtieth completed, and with no announcement, it stays', () => {
    expect(run('eidItem')).toEqual({
      announced: 0,
      completed: 1,
      none: 1,
      honolulu: 1,
      honoluluEid: 0,
      // the second of Shawwal: the person's own fast stays, a day the calendar still counts in Ramadan goes
      ownFast: 1,
      stillRamadan: 0,
      // 15 May, the four days of the Adha and Tashreeq, 20 May
      adha: [1, 0, 0, 0, 0, 1],
      other: 1,
      plan: ['29', '30'],
      planFull: ['30'],
      planNone: [],
    })
  })
  it.skipIf(!swiftc)('a suhoor that rings before midnight is of the next day’s fast: the Eid’s own goes, the first after Tashreeq stays', () => {
    const ids = [15, 16, 17, 18, 19, 20].map((d) => alertId({ y: 2027, m: 5, d }, 'suhoor'))
    expect(JSON.parse(execFileSync(bin, ['eidMidnight', ids.join()], { encoding: 'utf8' }))).toEqual({
      // the fasts of 15 May, the Adha and Tashreeq (16 to 19), and 20 May
      left: [1, 0, 0, 0, 0, 1],
      // one that rings on its own day, and one whose id is no number: the moment's day
      sameDay: 0,
      noNumber: 0,
    })
    expect(DAY_SLOTS).toBe(32)
    expect(read(`${APP}/SuhoorPlanCore.swift`)).toContain('(n - 1) / 32)')
  })
  it('the background’s step asks it for every notification it holds', () => {
    const now = code(`${APP}/AlertPlan.swift`).split('static func moonNow(')[1].split('static func moon(')[0]
    expect(now).toContain('let eids = SuhoorPlanCore.currentEids()')
    expect(now).toContain('moon.items = moon.items.map { SuhoorPlanCore.moonItem($0, eids, zone: saved?.zone) }')
    expect(now.indexOf('moonItem(')).toBeLessThan(now.indexOf('moonPlan(moon'))
  })

  it.skipIf(!swiftc)('the app not opened for sixty days (closed-phone-1227.test.ts): the days after the plan come in by themselves, each prayer and suhoor once, never past 64', () => {
    // (948: the thirtieth suhoor, right under a number no longer in force)
    expect(run('closed')).toEqual({ kept: true, gone: true, planned: 56, missed: ['948'], twice: 0, most: 56, over: 0 })
  })
  it.skipIf(!swiftc)('occasions-148 (fake-clock run 2, inv 7): a suhoor that rang under two minutes ago keeps a goal alarm away', () => {
    expect(run('justRang')).toEqual({ before: 0, at: 1, after30: 1, after120: 0, off: 0 })
  })

  it.skipIf(!swiftc)('occasions-148 (fake-clock F2): the fresher of the page’s read and the background’s is kept, never an older one', () => {
    expect(run('fresher')).toEqual({ first: 0, afterOlder: -1, afterUntimed: -1, afterNewer: 1 })
  })
  it.skipIf(!swiftc)('a phone whose clock was once set ahead takes the announcement again: the offset, the «ramadan» switch and the Eids; as Android', () => {
    expect(run('clock')).toEqual({ readAt: true, taken: [1, false, '2027-03-09', 9000], stands: [1, '2027-03-09'], rule: [true, false, true, true, false, false] })
  })
  it('each value kept goes by that one rule, and the call to fast’s wait too', () => {
    const c = code(`${APP}/SuhoorPlanCore.swift`)
    expect(c).toContain('at.flatMap { $0 > now + 300_000 ? nil : $0 }')
    for (const k of ['globalAtKey', 'ramadanOnAtKey', 'eidsAtKey']) expect(c, k).toContain(`fresher(at, than: d.object(forKey: ${k}) as? Double, now: now) else { return }`)
    expect(c).toContain('dated(d.object(forKey: globalAtKey) as? Double, now: now)')
    // read nowhere past the rule
    expect(c.match(/AtKey\) as\? Double/g)).toHaveLength(4)
  })
  it.skipIf(!swiftc)('the last alarm stopped is kept, never moved back', () => {
    expect(run('stop')).toEqual({ none: true, last: 2000 })
  })
  it('every stop intent notes the stop (the suhoor’s, the Fajr alarm’s, the adhan’s, a goal’s); the plugin hands it to the page', () => {
    for (const f of ['SuhoorAlarm.swift', 'FajrAlarm.swift', 'AdhanAlarm.swift', 'GoalReminders.swift']) expect(code(`${APP}/${f}`), f).toContain('SuhoorPlanCore.noteStop()')
    const c = code(`${APP}/SuhoorAlarm.swift`)
    expect(c).toContain('CAPPluginMethod(name: "lastStop", returnType: CAPPluginReturnPromise)')
    // occasions-148 (fake-clock F2): the page's value with its read time, the fresher kept
    expect(c).toContain('SuhoorPlanCore.keepGlobal(s.global, at: call.getDouble("globalAt"))')
    expect(c).toContain('SuhoorPlanCore.keepGlobal(n, at: now)')
    expect(c).toContain('SuhoorPlanCore.keepRamadanOn(SuhoorPlanCore.parseRamadanOn(data), at: now)')
    expect(c).toContain('SuhoorPlanCore.keepRamadanOn(s.ramadanOn, at: call.getDouble("globalAt"))')
  })
  it.skipIf(!swiftc)('an Eid announced in the evening: the read comes three hours before the suhoor a number moves, not twelve hours after the last; the other nights ask nothing of their own', () => {
    expect(run('refreshAt')).toEqual({ eve: 7, near: 0.5, month: true, eveOfEid: 7, after: -1, plain: -1, off: -1, none: -1 })
  })
  it('the background refresh is asked for at that time (iOS 26’s alarms), beside the fasting alerts’', () => {
    const c = code(`${APP}/MuslimBackground.swift`)
    expect(c).toContain('SuhoorPlanCore.suhoorRefreshAt(SuhoorPlanCore.load(), now: nowMs)].compactMap({ $0 }).min()')
    // of the slots of every number, not of the one in force: an offset on the way would hide the very night it moves
    const f = code(`${APP}/SuhoorPlanCore.swift`).split('static func suhoorRefreshAt(')[1].split('static func ')[0]
    expect(f).toContain('$0.globals.map { Set($0).count < 5 } ?? false')
    expect(f).not.toContain('wanted(')
  })
  it('the background refresh reads the offset before the alarms are set again, and only in the background', () => {
    const bg = code(`${APP}/MuslimBackground.swift`)
    const read = bg.indexOf('if reason == "background" { await SuhoorGlobalOffset.refresh() }')
    expect(read).toBeGreaterThan(0)
    expect(read).toBeLessThan(bg.indexOf('await AdhanAlarmScheduler.renew()'))
    const c = code(`${APP}/SuhoorAlarm.swift`)
    expect(c).toContain('timeoutInterval: 10')
    // an answer whose offset is spoilt leaves the offset as it was, and its Eids still stand (24 December 2026)
    expect(c).toContain('let n = SuhoorPlanCore.parseGlobal(data)')
    expect(c).toContain('if n == nil { AlertLogStore.event("suhoor hijri offset: not well formed, kept") }')
    expect(c).toContain('SuhoorPlanCore.keepGlobal(n, at: now)')
  })
})

describe('the chain, the project and the guards', () => {
  it('the renewal: adhan, then the goals out at the limit, then the suhoor out, then the suhoor set, then the goals set', () => {
    const c = code(`${APP}/AdhanAlarm.swift`)
    const i = (s: string) => c.indexOf(s)
    const goalsOut = i('if r.limit && GoalAlarmScheduler.cancelAll()')
    const suhoorOut = i('if r.limit && SuhoorAlarmScheduler.cancelAll()')
    const suhoorSet = i('await SuhoorAlarmScheduler.renewNow(now: now, prayersFull: r.limit)')
    const goalsSet = i('await GoalAlarmScheduler.renewNow(now: now, prayersFull: r.limit || s.limit)')
    expect(goalsOut).toBeGreaterThan(0)
    expect(suhoorOut).toBeGreaterThan(goalsOut)
    expect(suhoorSet).toBeGreaterThan(suhoorOut)
    expect(goalsSet).toBeGreaterThan(suhoorSet)
  })
  it('no goal alarm within two minutes of a suhoor alarm (the goals’ busy times take it)', () => {
    expect(code(`${APP}/GoalReminders.swift`)).toContain('SuhoorPlanCore.isOurs($0.id)')
  })
  it('both files in the app’s sources, the plugin registered, the background refresh kept while it is on', () => {
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    for (const f of ['SuhoorPlanCore.swift', 'SuhoorAlarm.swift']) expect(pbx.match(new RegExp(`/\\* ${f.replace('.', '\\.')}`, 'g'))?.length, f).toBe(5)
    expect(code(`${APP}/AppViewController.swift`)).toContain('registerPluginInstance(SuhoorAlarmPlugin())')
    expect(code(`${APP}/MuslimBackground.swift`)).toContain('SuhoorPlanCore.load()?.on == true')
    // the background's Fajr alarm at the limit: the goals out, then the suhoor, never a prayer
    const bg = code(`${APP}/MuslimBackground.swift`)
    expect(bg.indexOf('SuhoorAlarmScheduler.cancelAll()')).toBeGreaterThan(bg.indexOf('if await FajrAlarmScheduler.renew().limit, GoalAlarmScheduler.cancelAll()'))
    expect(code(`${APP}/SuhoorAlarm.swift`)).toContain('public let jsName = "SuhoorAlarm"')
  })
  it('the sound: the system’s alarm or the calm tone, never an adhan file', () => {
    const c = code(`${APP}/SuhoorAlarm.swift`)
    expect(c).toContain('s.sound == "gentle" ? .named(GoalActionsCore.calmSound) : .default')
    expect(c).not.toMatch(/adhan-/)
  })
  it('the permission only from the tap: requestAuthorization in `enable` alone', () => {
    // The DEBUG ring probe (simulator shots only, never in a release build) asks on its own; outside it, `enable` alone.
    const c = code(`${APP}/SuhoorAlarm.swift`).replace(/#if DEBUG && canImport\(AlarmKit\)[\s\S]*?#endif/, '')
    expect(c.match(/requestAuthorization/g)?.length).toBe(1)
    expect(c.indexOf('requestAuthorization')).toBeGreaterThan(c.indexOf('@objc func enable'))
  })
  it('no relative time anywhere (release-safety (ج)3): no interval trigger, no nextTriggerDate', () => {
    for (const f of ['SuhoorPlanCore.swift', 'SuhoorAlarm.swift']) {
      expect(code(`${APP}/${f}`)).not.toMatch(/UNTimeIntervalNotificationTrigger|nextTriggerDate/)
    }
    expect(code(`${APP}/SuhoorAlarm.swift`)).toContain('schedule: .fixed(')
  })
  it('never used: AlarmKit is not touched (renewNow and cancelAll return before any list)', () => {
    const c = code(`${APP}/SuhoorAlarm.swift`)
    const renew = c.slice(c.indexOf('static func renewNow'))
    expect(renew.indexOf('SuhoorPlanCore.untouched()')).toBeLessThan(renew.indexOf('ours()'))
    const cancel = c.slice(c.indexOf('static func cancelAll'))
    expect(cancel.indexOf('SuhoorPlanCore.untouched()')).toBeLessThan(cancel.indexOf('ours()'))
  })
})
