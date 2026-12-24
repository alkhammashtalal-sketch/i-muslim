// The conditions of the independent review of defaults-140 (relay/w1/0072-review-queue/defaults140/independent-review-1213.md)
// that are not the gate's (release-gate-safety.test.ts, C4) or the flag's (defaults-140.test.ts, journey-ui-140.test.ts, C5):
// - C3, D4 (Talal 12 Dec 18:00; relay/w1/topics/recs-1212.md §9: «نعم، يعمل عند إنشاء الختمة، ويُطفأ من الإعدادات»): the
//   khatma's reminder comes on when a khatma begins, once, in the app, while the new defaults apply; never over the
//   person's choice; its switch turns it off; nothing with the flag off or on the web. Through the module's own `live`
//   parameter, never the flag's committed value.
// - L1: the journey's question to the native side (AlarmKit) never holds the screen longer than PROBE_MS.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  constructor(o: Record<string, string> = {}) {
    for (const [k, v] of Object.entries(o)) this.m.set(k, v)
  }
  get length() {
    return this.m.size
  }
  key = (i: number) => [...this.m.keys()][i] ?? null
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
const LS = new MemStorage()
vi.stubGlobal('localStorage', LS)
afterAll(() => vi.unstubAllGlobals())

// The platform, as each test sets it; the plan made again (device.ts) recorded, never run.
const env = vi.hoisted(() => ({ native: true, os: 'ios' as 'ios' | 'android' | 'web', planned: [] as string[], alarmKit: null as null | (() => Promise<{ supported: boolean; auth: string }>) }))
vi.mock('../../web/src/native/platform', () => ({
  isNative: () => env.native,
  platform: () => (env.native ? env.os : 'web'),
  isAndroid: () => env.native && env.os === 'android',
}))
vi.mock('../../web/src/native/device', () => ({
  rescheduleAlerts: async (lang: string) => {
    env.planned.push(lang)
    return 0
  },
}))
vi.mock('../../web/src/native/adhan-alarm-ios', () => ({
  AdhanAlarm: { available: () => (env.alarmKit ? env.alarmKit() : Promise.resolve({ supported: false, auth: 'notDetermined' })) },
}))

const NOW = new Date('2026-12-13T06:00:00+03:00')
const READING = 'muslim.reading.v1'
const PUSH = 'muslim.push.v1'
const ward = () => (JSON.parse(LS.getItem(READING) ?? 'null') as { ward?: { reminder: boolean; days: number; done: number; since?: string } } | null)?.ward

/** A device with these keys, the modules read afresh (the reading store reads its key when first evaluated). */
async function device(keys: Record<string, string> = {}, kind?: 'fresh' | 'upgrade' | 'accepted') {
  LS.clear()
  for (const [k, v] of Object.entries(keys)) LS.setItem(k, v)
  vi.resetModules()
  const D = await import('../../web/src/native/first-run-defaults')
  if (kind) {
    D.classifyInstall(LS, [...LS.m.keys()], NOW)
    D.noteTouched(LS)
    if (kind === 'accepted') D.acceptDefaults(LS, NOW)
  }
  const S = await import('../../web/src/v2/reading/store')
  const W = await import('../../web/src/native/ward-default')
  const live = { storage: LS, native: true, live: true }
  /** The adhan key as the app's loaders read it with the flag on (the khatma's reminder is its `ward`). */
  const push = () => JSON.parse(D.rawWithDefault(PUSH, live) ?? '{"bells":[],"ward":false}') as { bells: string[]; ward: boolean }
  return { D, S, W, push }
}

beforeEach(() => {
  env.native = true
  env.os = 'ios'
  env.planned = []
  env.alarmKit = null
})

describe('C3, D4: «تذكير بالورد» on when a khatma begins', () => {
  it('when a khatma begins: a new length, «ابدأ من جديد», or the first portion of an unstarted khatma read; not a reminder tap or a later portion', async () => {
    const { S } = await device()
    const base = { days: 30, done: 0, reminder: false }
    expect(S.khatmaBegins(base, { days: 7, done: 0 })).toBe(true)
    expect(S.khatmaBegins(base, { done: 1 })).toBe(true)
    expect(S.khatmaBegins({ ...base, done: 30, since: 'a' }, { done: 0 })).toBe(true)
    expect(S.khatmaBegins({ ...base, done: 3, since: 'a' }, { done: 4 })).toBe(false)
    expect(S.khatmaBegins({ ...base, done: 3, since: 'a' }, { days: 30, done: 3 })).toBe(false)
    expect(S.khatmaBegins(base, { reminder: true })).toBe(false)
    expect(S.khatmaBegins({ ...base, done: 2 }, { done: 3 })).toBe(false)
    // setWard says so, from the store's own writes
    expect(S.setWard({ reminder: false })).toBe(false)
    expect(S.setWard({ days: 7, done: 0 })).toBe(true)
    expect(S.setWard({ done: 1 })).toBe(false)
    expect(S.setWard({ days: 7 })).toBe(false)
  })

  it('a fresh install, the flag on: the khatma begun turns its reminder on, its switch and its notification, once; the plan is made again; the bells are not written', async () => {
    const { S, W, D, push } = await device({}, 'fresh')
    expect(push()).toEqual({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false })
    expect(S.setWard({ days: 7, done: 0 })).toBe(true)
    expect(await W.khatmaBegun('ar', true)).toBe(true)
    expect(ward()?.reminder).toBe(true)
    // the adhan key stays a default: its `ward` reads the khatma's switch, nothing written as the person's choice
    expect(LS.getItem(PUSH)).toBeNull()
    expect(push()).toEqual({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: true })
    expect(env.planned).toEqual(['ar'])
    expect(D.wardIsTheirs(LS)).toBe(true)
    // a second khatma never turns it on again by itself
    S.setWard({ reminder: false })
    expect(S.setWard({ days: 15 })).toBe(true)
    expect(await W.khatmaBegun('ar', true)).toBe(false)
    expect(ward()?.reminder).toBe(false)
    expect(push().ward).toBe(false)
    expect(env.planned).toEqual(['ar'])
  })

  it('«ويُطفأ من الإعدادات»: its switch turned off after it came on stays off, through the next khatma; a tap before any khatma makes it theirs', async () => {
    const a = await device({}, 'fresh')
    a.S.setWard({ done: 1 })
    expect(await a.W.khatmaBegun('en', true)).toBe(true)
    // the switch's tap (Ward.tsx toggleReminder): the person's from now on, then off
    a.W.wardTapped(true)
    a.S.setWard({ reminder: false })
    expect(a.push().ward).toBe(false)
    expect(a.S.setWard({ done: 0 })).toBe(true)
    expect(await a.W.khatmaBegun('en', true)).toBe(false)
    expect(a.S.setWard({ days: 10 })).toBe(true)
    expect(await a.W.khatmaBegun('en', true)).toBe(false)
    expect(ward()?.reminder).toBe(false)

    // a tap on the switch before any khatma (on, then off): never on by itself afterwards
    const b = await device({}, 'fresh')
    b.W.wardTapped(true)
    b.S.setWard({ reminder: true })
    b.W.wardTapped(true)
    b.S.setWard({ reminder: false })
    expect(b.S.setWard({ days: 7 })).toBe(true)
    expect(await b.W.khatmaBegun('ar', true)).toBe(false)
    expect(ward()?.reminder).toBe(false)
  })

  it('a reminder already on is left as it is (nothing noted, nothing planned)', async () => {
    const { S, W, D } = await device({}, 'fresh')
    S.setWard({ reminder: true })
    expect(S.setWard({ days: 7 })).toBe(true)
    expect(await W.khatmaBegun('ar', true)).toBe(false)
    expect(D.wardIsTheirs(LS)).toBe(false)
    expect(env.planned).toEqual([])
  })

  it('the adhan key stored (the person chose bells): only its `ward` is turned on, the bells as they were', async () => {
    const { S, W, push } = await device({}, 'fresh')
    LS.setItem(PUSH, JSON.stringify({ bells: ['fajr', 'maghrib'], ward: false }))
    S.setWard({ done: 1 })
    expect(await W.khatmaBegun('ar', true)).toBe(true)
    expect(JSON.parse(LS.getItem(PUSH)!)).toEqual({ bells: ['fajr', 'maghrib'], ward: true })
    expect(push()).toEqual({ bells: ['fajr', 'maghrib'], ward: true })
  })

  it('an update: nothing before its notice is accepted; after it, on; 1.3.x\'s reading data makes the reminder theirs (never on by itself)', async () => {
    const before = { 'muslim.welcome.v1': '1' }
    const a = await device(before, 'upgrade')
    a.S.setWard({ days: 7 })
    expect(await a.W.khatmaBegun('ar', true)).toBe(false)
    expect(a.D.wardIsTheirs(LS)).toBe(false)
    a.D.acceptDefaults(LS, NOW)
    a.S.setWard({ days: 15 })
    expect(await a.W.khatmaBegun('ar', true)).toBe(true)
    expect(ward()?.reminder).toBe(true)

    // bookmarks and a khatma from 1.3.x: its switch may have been turned on and off, so it is theirs
    const reading = JSON.stringify({ bookmarks: [{ sura: 2, aya: 255, first: 'x', more: false, at: '2026-11-01T00:00:00Z' }], notes: [], ward: { days: 30, done: 0, reminder: false }, favReciters: [] })
    const b = await device({ ...before, [READING]: reading }, 'accepted')
    expect(b.D.wardIsTheirs(LS)).toBe(true)
    expect(b.S.setWard({ days: 7 })).toBe(true)
    expect(await b.W.khatmaBegun('ar', true)).toBe(false)
    expect(ward()?.reminder).toBe(false)
    // a fresh install never has it noted at first launch
    const c = await device({}, 'fresh')
    expect(c.D.wardIsTheirs(LS)).toBe(false)
  })

  it('the flag off (its parameter): nothing at all, in the app; on the web: nothing either', async () => {
    const a = await device({}, 'fresh')
    a.S.setWard({ days: 7 })
    const snapshot = [...LS.m.entries()]
    expect(await a.W.khatmaBegun('ar', false)).toBe(false)
    a.W.wardTapped(false)
    expect([...LS.m.entries()]).toEqual(snapshot)
    expect(env.planned).toEqual([])
    // the pure rule with live off
    expect(a.D.wardOnKhatma({ storage: LS, native: true, live: false }, false)).toBe(false)
    a.D.markWard(LS, { native: true, live: false })
    expect(a.D.wardIsTheirs(LS)).toBe(false)

    env.native = false
    const b = await device({}, 'fresh')
    b.S.setWard({ days: 7 })
    const web = [...LS.m.entries()]
    expect(await b.W.khatmaBegun('ar', true)).toBe(false)
    b.W.wardTapped(true)
    expect([...LS.m.entries()]).toEqual(web)
  })

  it('the update\'s notice with the adhan off keeps the khatma\'s reminder as its switch says', async () => {
    const reading = JSON.stringify({ bookmarks: [], notes: [], ward: { days: 30, done: 2, reminder: true }, favReciters: [] })
    const { D } = await device({ 'muslim.welcome.v1': '1', [READING]: reading }, 'accepted')
    expect(D.declineRows(LS, ['adhan'])).toEqual([PUSH])
    expect(JSON.parse(LS.getItem(PUSH)!)).toEqual({ bells: [], ward: true })
  })

  // Measured (13 Dec): the default set alone keeps seven whole days of the five prayers every day of the year; with the
  // khatma's reminder on as well (one more a day, after Isha) the 64 hold six on 277 days of 366 and seven on 89. Not a
  // planner change here (bells.ts orders the 64 by time): the coordinator's to weigh before the flag is turned on
  // (relay/w1/0072-review-queue/defaults140/c3c5-report.md). This test keeps it from getting worse unnoticed.
  it('the khatma\'s reminder on with the default set: the 64 hold six whole days of the five prayers at the least (seven without it)', async () => {
    const { D } = await device({}, 'fresh')
    // the default set as stored values, so the app's loaders read them whatever the flag's committed value
    const raws = D.MANAGED_KEYS.map((k) => [k, D.rawWithDefault(k, { storage: LS, native: true, live: true })!] as const)
    LS.clear()
    for (const [k, v] of raws) LS.setItem(k, v)
    const { planAlerts, IOS_PENDING_LIMIT } = await import('../../web/src/native/bells')
    const P = await import('../../web/src/native/alert-prefs')
    const adhkar = P.loadAdhkarReminders()
    const extra = P.loadExtraReminders()
    const occasions = P.loadOccasions()
    expect(adhkar.morning && extra.friday && occasions.on).toBe(true)
    const FIVE = new Set(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
    const floors: Record<string, Record<number, number>> = { off: {}, on: {} }
    const worst: string[] = []
    for (let d = 0; d < 366; d++) {
      const now = new Date(NOW.getTime() + d * 86_400_000)
      for (const w of [false, true]) {
        const plan = planAlerts({ place: { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }, bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: w, adhkar, adhkarTexts: { title: 'مسلم', morning: 'm', evening: 'e', morningUrl: '/m', eveningUrl: '/e' }, extra, occasions, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now })
        expect(plan.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
        expect(plan.some((a) => a.kind === 'ward')).toBe(w)
        const days = Math.floor(plan.filter((a) => FIVE.has(a.kind) && a.at > now.getTime()).length / 5)
        const f = floors[w ? 'on' : 'off']
        f[days] = (f[days] ?? 0) + 1
        if (w && days < 7) worst.push(now.toISOString().slice(0, 10))
      }
    }
    console.log(`defaults-cond-140: whole days of the five prayers over a year, reminder off ${JSON.stringify(floors.off)}, on ${JSON.stringify(floors.on)}; under seven on ${worst.length} days (${worst.slice(0, 6).join(' ')}…)`)
    expect(Math.min(...Object.keys(floors.off).map(Number))).toBeGreaterThanOrEqual(7)
    expect(Math.min(...Object.keys(floors.on).map(Number))).toBeGreaterThanOrEqual(6)
  })
})

describe('L1: the journey never waits on the native side longer than PROBE_MS', () => {
  it('no answer from AlarmKit: the phone as its user agent tells, within PROBE_MS; a late answer is kept for the next call', async () => {
    let answer: (v: { supported: boolean; auth: string }) => void = () => undefined
    let asked = 0
    env.alarmKit = () => {
      asked++
      return new Promise((r) => (answer = r))
    }
    vi.resetModules()
    const J = await import('../../web/src/native/permission-journey-device')
    vi.useFakeTimers()
    try {
      let done = false
      const p = J.probeDevice().then((d) => ((done = true), d))
      await vi.advanceTimersByTimeAsync(J.PROBE_MS - 1)
      expect(done).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      const d = await p
      expect(d.os).toBe('ios')
      expect(d.iosMajor ?? 0).toBeLessThan(26)
      // the native side answers late: kept, and asked only once
      answer({ supported: true, auth: 'authorized' })
      await vi.advanceTimersByTimeAsync(0)
      expect((await J.probeDevice()).iosMajor).toBe(26)
      expect(asked).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('an answer in time is used at once; Android asks nothing', async () => {
    env.alarmKit = () => Promise.resolve({ supported: true, auth: 'notDetermined' })
    vi.resetModules()
    const J = await import('../../web/src/native/permission-journey-device')
    expect((await J.probeDevice()).iosMajor).toBe(26)
    env.os = 'android'
    env.alarmKit = () => {
      throw new Error('never asked on Android')
    }
    vi.resetModules()
    const A = await import('../../web/src/native/permission-journey-device')
    expect((await A.probeDevice()).os).toBe('android')
  })
})

describe('the wiring of D4 on the khatma\'s page', () => {
  it('every change that can begin a khatma goes through khatmaBegun; the switch\'s tap is noted first', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const root = path.resolve(import.meta.dirname, '../..')
    const page = fs.readFileSync(path.join(root, 'web/src/v2/reading/Ward.tsx'), 'utf8')
    expect(page).toContain('if (setWard(patch)) void khatmaBegun(lang)')
    // the only direct setWard left is the reminder's own switch
    expect(page.match(/setWard\(/g)).toHaveLength(2)
    expect(page).toContain('setWard({ reminder: on })')
    for (const c of ['change({ days: d,', 'change({ done: done + 1 })', 'change({ done: 0 })']) expect(page, c).toContain(c)
    const toggle = page.slice(page.indexOf('const toggleReminder'), page.indexOf('setWard({ reminder: on })'))
    expect(toggle).toContain('wardTapped()')
    // no other file writes the khatma (a new one must call khatmaBegun as the page does)
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []))
    const writers = walk(path.join(root, 'web/src'))
      .filter((f) => /\bsetWard\(/.test(fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')))
      .map((f) => path.relative(root, f))
      .sort()
    // «ختمة رمضان» (Ramadan 1.4.0, r140/spec.md §4) writes it too and does not call khatmaBegun: its own sheet asks
    // «ذكّرني كل يوم» for the plan's goal, so D4's reminder over it would call the same reading twice a night
    const ramadan = ['web/src/v2/daily/ramadan/parts/KhatmaSheet.tsx', 'web/src/v2/daily/ramadan/parts/RamadanParts.tsx']
    expect(writers).toEqual(['web/src/native/ward-default.ts', ...ramadan, 'web/src/v2/reading/Ward.tsx'])
    const sheet = fs.readFileSync(path.join(root, ramadan[0]), 'utf8')
    expect(sheet).toContain('const wardRings = native && ward.reminder')
    // what the sheet saves is khatmaSaved's (parts/model.ts): the plan's goal with its own reminder, silent where «وردي»'s rings
    expect(sheet).toContain('const rings = native && remind && !wardRings')
    expect(sheet).toMatch(/const saved = khatmaSaved\(\{ [^\n]*\brings \}\)/)
    const model = fs.readFileSync(path.join(root, 'web/src/v2/daily/ramadan/parts/model.ts'), 'utf8')
    expect(model).toContain('const next = withKhatmaGoal(i.goals, ')
    expect(model).toContain('goals: i.rings ? next : quietKhatmaGoal(next, i.span.year),')
  })
})
