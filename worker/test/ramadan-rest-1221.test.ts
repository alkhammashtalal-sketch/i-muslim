// Ramadan 1.4.0, the rest (ramadan-rest-1221; relay/w1/0072-review-queue/r140/remaining-1221.md): the Ramadan pieces
// with no screen of their own read the occasions engine (web/src/occasions/engine.ts), never a fixed date:
//   - «ختمة رمضان»'s month (v2/ramadan/khatma.ts ramadanSpan) is the engine's Ramadan days, and the server's kill switch
//     takes the plan away;
//   - «أفطرت اليوم؟» and «قضاء الصيام» in «أهدافي» (v2/wird/Qada.tsx ramadanToday) show in Ramadan only while the engine
//     has it on;
//   - the defaults Talal settled on 12 Dec 18:00 (recs-1212 nos. 11–13) stay one constant each.
import { afterEach, describe, expect, it, vi } from 'vitest'

const server = vi.hoisted(() => ({ occasions: {} as Record<string, { on?: boolean }> }))
const RIYADH = vi.hoisted(() => ({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }))
const slotsCalls = vi.hoisted(() => [] as { occasions?: unknown }[])
vi.mock('../../web/src/v2/daily/store', async (orig) => {
  const real = await orig<typeof import('../../web/src/v2/daily/store')>()
  return {
    ...real,
    lastServerHijri: () => ({ offset: 0, occasions: server.occasions, at: null }),
    loadServerHijri: async () => ({ offset: 0, occasions: server.occasions, at: null }),
  }
})
vi.mock('../../web/src/daily/location', async (orig) => ({ ...(await orig<object>()), savedPlace: () => RIYADH }))
vi.mock('../../web/src/native/suhoor', async (orig) => {
  const real = await orig<typeof import('../../web/src/native/suhoor')>()
  return {
    ...real,
    loadSuhoorPrefs: () => ({ ...real.SUHOOR_DEFAULTS, on: true }),
    suhoorSlots: (i: Parameters<typeof real.suhoorSlots>[0]) => {
      slotsCalls.push(i)
      return real.suhoorSlots(i)
    },
  }
})

import * as K from '../../web/src/v2/ramadan/khatma'
import { occasionOnDay } from '../../web/src/occasions/engine'
import { ramadanToday } from '../../web/src/v2/wird/Qada'
import * as G from '../../web/src/daily/goal-reminders'
import { decideNow } from '../../web/src/native/review'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { GOALS_ROW } from '../../web/src/v2/daily/shortcuts/model'
import { REVIEW_CAP_DAYS } from '../../web/src/native/review-rules'
import { HIJRI_RANGE } from '../../web/src/v2/daily/hijri-adjust'
import { SUHOOR_DEFAULTS, SUHOOR_DEFAULT_MINUTES } from '../../web/src/native/suhoor'

const ymd = (s: string) => ({ y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) })
const next = (s: string, n = 1) => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) + n)).toISOString().slice(0, 10)

afterEach(() => {
  server.occasions = {}
})

describe('«ختمة رمضان» reads the occasions engine', () => {
  it('its month is the engine’s Ramadan days, under every offset the server and the person may give', () => {
    for (const offset of [-2, -1, 0, 1, 2]) {
      const s = K.ramadanSpan('2027-01-20', offset, {})!
      expect(s.year).toBe(1448)
      // every day of the span is Ramadan to the engine, and the day before and after are not
      for (let d = s.first; d <= s.last; d = next(d)) expect(occasionOnDay('ramadan', ymd(d), offset)).toBe(true)
      expect(occasionOnDay('ramadan', ymd(next(s.first, -1)), offset)).toBe(false)
      expect(occasionOnDay('ramadan', ymd(next(s.last)), offset)).toBe(false)
    }
  })
  it('the switch is required: a caller that passes none gets no plan; a server file that says nothing is on', () => {
    expect(K.ramadanSpan('2027-01-20', 0, undefined)).toBeNull()
    expect(K.ramadanSpan('2027-02-22', 0, undefined)).toBeNull()
    expect(K.ramadanSpan('2027-01-20', 0, {})).not.toBeNull()
  })
  it('the same month as before when the server says nothing (no change outside the kill switch)', () => {
    expect(K.ramadanSpan('2027-02-22', 0, { ramadan: { on: true } })).toEqual(K.ramadanSpan('2027-02-22', 0, {}))
  })
  it('the server’s kill switch for «ramadan» takes the plan away, before and inside the month', () => {
    expect(K.ramadanSpan('2027-01-20', 0, { ramadan: { on: false } })).toBeNull()
    expect(K.ramadanSpan('2027-02-22', 0, { ramadan: { on: false } })).toBeNull()
  })
  it('turning off the last ten alone leaves the whole month to the plan', () => {
    expect(K.ramadanSpan('2027-02-22', 0, { lastTen: { on: false } })).toEqual(K.ramadanSpan('2027-02-22', 0, {}))
  })
})

describe('«أفطرت اليوم؟» and «قضاء الصيام» read the occasions engine', () => {
  it('a Ramadan date shows them while the engine has Ramadan on', () => {
    expect(ramadanToday({ month: 9 })).toBe(true)
  })
  it('the server’s kill switch hides them', () => {
    server.occasions = { ramadan: { on: false } }
    expect(ramadanToday({ month: 9 })).toBe(false)
  })
  it('outside Ramadan nothing changes: never shown by the engine', () => {
    for (const month of [1, 8, 10, 12]) expect(ramadanToday({ month })).toBe(false)
    expect(ramadanToday(null)).toBe(false)
  })
})

describe('the defaults, one constant each (remaining-1221.md)', () => {
  it('Q1 «أهدافي» first, Q4 120 days, Q8 ±2: Talal approved recs-1212 nos. 11–13 on 12 Dec 18:00', () => {
    expect(GOALS_ROW).toBe('first')
    expect(REVIEW_CAP_DAYS).toBe(120)
    expect(HIJRI_RANGE).toBe(2)
  })
  it('Q2 45 minutes and Q3 off: the spec’s defaults, still waiting for Talal', () => {
    expect(SUHOOR_DEFAULT_MINUTES).toBe(45)
    expect(SUHOOR_DEFAULTS.on).toBe(false)
  })
})

describe('«ختمة رمضان»’s reminder reads the same switch (web plan)', () => {
  const NOW = new Date('2027-02-10T12:00:00+03:00')
  const span = () => K.ramadanSpan('2027-02-10', 0, {})!
  const goals = () => {
    const withKhatma = K.withKhatmaGoal([], span(), 'ختمة رمضان', '2027-02-10', '21:00', NOW)
    const other = { id: 'g1', title: 'g', createdAt: '2027-02-10', doneDays: [], reminder: { ...G.newReminder('2027-02-10', 1, '10:00') } }
    return [...withKhatma, other]
  }
  const plan = (occasions: Parameters<typeof G.planGoalAlerts>[0]['occasions']) =>
    G.planGoalAlerts({ goals: goals(), now: NOW, timeZone: 'Asia/Riyadh', days: 5, label: 'أهدافي', occasions })
  const ofGoal = (a: G.GoalAlert[], id: string) => a.filter((x) => x.goal === id).length
  it('the khatma goal’s id carries the prefix the native sides keep', () => {
    expect(K.khatmaGoalId(1448)).toBe(`${G.RAMADAN_GOAL_PREFIX}1448`)
  })
  it('on (or a server file that says nothing): the khatma reminder rings each day', () => {
    expect(ofGoal(plan({}), K.khatmaGoalId(1448))).toBeGreaterThan(0)
    expect(ofGoal(plan({ ramadan: { on: true } }), K.khatmaGoalId(1448))).toBe(ofGoal(plan({}), K.khatmaGoalId(1448)))
  })
  it('off, or the switch not passed: no khatma reminder, and every other goal as it was', () => {
    for (const occ of [{ ramadan: { on: false } }, undefined]) {
      const a = plan(occ)
      expect(ofGoal(a, K.khatmaGoalId(1448))).toBe(0)
      expect(ofGoal(a, 'g1')).toBe(ofGoal(plan({}), 'g1'))
      expect(ofGoal(a, 'g1')).toBeGreaterThan(0)
    }
  })
  it('the phone’s plan passes the server file the device kept (goal-device.ts)', () => {
    const src = fs.readFileSync(path.resolve(import.meta.dirname, '../../web/src/native/goal-device.ts'), 'utf8')
    expect(src).toMatch(/planGoalAlerts\(\{[^}]*occasions: lastServerHijri\(\)\.occasions/)
  })
})

describe('the rating’s suhoor quiet passes the occasions (review.ts)', () => {
  it('decideNow hands the server’s occasions to suhoorSlots, kill switch and all', async () => {
    for (const occ of [{ ramadan: { on: false } }, {}]) {
      server.occasions = occ
      slotsCalls.length = 0
      await decideNow('goal', new Date('2027-02-10T12:00:00+03:00'))
      expect(slotsCalls.length).toBe(1)
      expect(slotsCalls[0].occasions).toEqual(occ)
    }
  })
})

// The native sides: the same prefix, and the same rule with the app closed (ramadan-rest-1221).
const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const IOS = 'web/ios/App/App'
const AND = 'web/android/app/src/main/java/com/alkhammashtalal/imuslim'
describe('natively, «ختمة رمضان» reads the switch the suhoor keeps', () => {
  it('one prefix in the three languages', () => {
    expect(read(`${IOS}/GoalActionsCore.swift`)).toContain(`static let ramadanGoalPrefix = "${G.RAMADAN_GOAL_PREFIX}"`)
    expect(read(`${AND}/suhoor/SuhoorRules.java`)).toContain(`RAMADAN_GOAL_PREFIX = "${G.RAMADAN_GOAL_PREFIX}"`)
  })
  it('iPhone: the background top-up and the alarms’ renewal both drop them while off, and the pending ones go', () => {
    const src = read(`${IOS}/GoalReminders.swift`)
    expect(src.match(/GoalActionsCore\.withoutOffOccasions\(/g)?.length).toBe(2)
    expect(src.match(/SuhoorPlanCore\.currentRamadanOn\(nil\)/g)?.length).toBe(2)
    expect(src).toContain('removePendingNotificationRequests(withIdentifiers: gone)')
  })
  it('Android: not set while off, and not shown if it turned off after it was set', () => {
    expect(read(`${AND}/goals/GoalStore.java`)).toMatch(/SuhoorRules\.occasionGoalOff\(o\.optString\("goal"\), ramadanOn\)/)
    expect(read(`${AND}/goals/GoalReceiver.java`)).toMatch(/SuhoorRules\.occasionGoalOff\(in\.getStringExtra\("goal"\), SuhoorStore\.ramadanOn\(ctx\)\)\) return;/)
  })
  it.skipIf(!has('xcrun', ['--find', 'swiftc']))('GoalActionsCore.swift as the iPhone runs it', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rr1221-swift-'))
    fs.mkdirSync(path.join(dir, 'main'))
    fs.writeFileSync(
      path.join(dir, 'main/main.swift'),
      `import Foundation
let mk = { (id: Int, goal: String) in GoalActionsCore.Item(id: id, at: 0, title: "", body: "", goal: goal, day: "2027-02-10", style: "notification", sound: "calm") }
let items = [mk(1, "ramadan-khatma-1448"), mk(2, "g1")]
let on = GoalActionsCore.withoutOffOccasions(items, ramadanOn: true).map(\\.id)
let off = GoalActionsCore.withoutOffOccasions(items, ramadanOn: false).map(\\.id)
print("\\(on)|\\(off)|\\(GoalActionsCore.offOccasionIds(items, ramadanOn: false))|\\(GoalActionsCore.offOccasionIds(items, ramadanOn: true))")
`,
    )
    const bin = path.join(dir, 'run')
    execFileSync('xcrun', ['swiftc', '-o', bin, path.join(ROOT, IOS, 'GoalActionsCore.swift'), path.join(dir, 'main/main.swift')], { stdio: 'pipe' })
    expect(execFileSync(bin, { encoding: 'utf8' }).trim()).toBe('[1, 2]|[2]|["1"]|[]')
  }, 240_000)
  it.skipIf(!has('javac', ['-version']))('SuhoorRules.java as Android runs it', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rr1221-java-'))
    fs.writeFileSync(
      path.join(dir, 'GoalOffMain.java'),
      `import com.alkhammashtalal.imuslim.suhoor.SuhoorRules;
public class GoalOffMain { public static void main(String[] a) {
  System.out.println(SuhoorRules.occasionGoalOff("ramadan-khatma-1448", false) + "|" + SuhoorRules.occasionGoalOff("ramadan-khatma-1448", true) + "|" + SuhoorRules.occasionGoalOff("g1", false) + "|" + SuhoorRules.occasionGoalOff(null, false));
} }
`,
    )
    execFileSync('javac', ['-d', dir, path.join(ROOT, AND, 'suhoor/SuhoorRules.java'), path.join(dir, 'GoalOffMain.java')], { stdio: 'pipe' })
    expect(execFileSync('java', ['-cp', dir, 'GoalOffMain'], { encoding: 'utf8' }).trim()).toBe('true|false|false|false')
  }, 120_000)
})
