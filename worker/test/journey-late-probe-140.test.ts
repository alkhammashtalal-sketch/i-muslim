// C-c of the independent review of defaults-cond-140 (relay/w1/0072-review-queue/defaults140/c3c5-independent-review.md):
// when the journey's question to AlarmKit is not answered within PROBE_MS, the screen is drawn for a phone without it
// (no «منبّه الفجر» switch, no AlarmKit line). An answer that came after the screen was drawn must add nothing the person
// never saw: no AlarmKit prompt, no Fajr alarm set, and no «off» saved for a switch that was not there. The journey's
// steps and its Fajr alarm follow the phone the screen was drawn for (JourneyChoice.device), and the page passes the
// Fajr switch only when it showed it (`fajr: view.fajr && fajr`).
//
// The phone here is the real @capacitor/core with an iPhone bridge and a fake native side behind `nativePromise`
// (as in android-notify-140.test.ts), so the journey's own checkPerm and requestPerm run unchanged.
import fs from 'node:fs'
import path from 'node:path'
import { createElement as h } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Answer = { supported: boolean; auth: 'notDetermined' | 'denied' | 'authorized'; scheduled: number }
const phone = vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size
      },
    },
  })
  const state = {
    store,
    calls: [] as string[],
    planned: 0,
    /** DEFAULTS_LIVE as this test says (the committed value is never read, review of defaults-140 C5): off but in the
     *  gentle card's test (condition 1 of the review of defaults-int-140). */
    live: false,
    /** What the notifications' plugin and the location's answer. */
    display: 'granted',
    place: 'granted',
    /** AlarmKit's answer once given; until then AdhanAlarm.available waits (`answer` gives it). */
    late: null as Answer | null,
    answer: (_: Answer) => undefined as void,
  }
  type O = Record<string, unknown>
  const native: Record<string, Record<string, (o: O) => unknown>> = {
    AdhanAlarm: {
      available: () =>
        state.late ??
        new Promise<Answer>((r) => {
          state.answer = (v) => {
            state.late = v
            r(v)
          }
        }),
      // (allowed, the phone says so from then on, as the system does)
      authorize: () => {
        state.late = { supported: true, auth: 'authorized', scheduled: 0 }
        return { auth: 'authorized' }
      },
    },
    FajrAlarm: { enable: () => ({ ok: true, scheduled: 7 }) },
    LocalNotifications: { checkPermissions: () => ({ display: state.display }) },
    Geolocation: { checkPermissions: () => ({ location: state.place, coarseLocation: state.place }) },
  }
  const g = globalThis as Record<string, unknown>
  g.webkit = { messageHandlers: { bridge: { postMessage() {} } } }
  g.Capacitor = {
    PluginHeaders: Object.entries(native).map(([name, m]) => ({ name, methods: Object.keys(m).map((n) => ({ name: n, rtype: 'promise' })) })),
    nativePromise: async (plugin: string, method: string, options?: O) => {
      state.calls.push(`${plugin}.${method}`)
      const f = native[plugin]?.[method]
      if (!f) throw Object.assign(new Error(`${plugin}.${method}: not answered by this test's phone`), { code: 'UNIMPLEMENTED' })
      return f(options ?? {})
    },
  }
  return { state }
})
// The flag and the loaders' defaults as this test says (android-notify-140.test.ts does the same for the loaders): the
// card reads DEFAULTS_LIVE itself (cardNow), so it is a getter on the test's state, read at each use.
vi.mock('../../web/src/native/first-run-defaults', async (orig) => {
  const m = await orig<typeof import('../../web/src/native/first-run-defaults')>()
  return {
    ...m,
    get DEFAULTS_LIVE() {
      return phone.state.live
    },
    rawWithDefault: (key: string, d: Parameters<typeof m.rawWithDefault>[1]) => m.rawWithDefault(key, { ...d, live: d.live ?? phone.state.live }),
  }
})
// The plan made again after the journey: recorded, not run (android-notify-140.test.ts runs it).
vi.mock('../../web/src/native/device', () => ({
  rescheduleAlerts: async () => {
    phone.state.planned++
    return 0
  },
}))

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const s = phone.state
const FAJR_KEY = 'muslim.fajrAlarm.v1'
const IOS26 = { os: 'ios' as const, iosMajor: 26, appleCriticalEntitlement: false }

beforeEach(() => {
  s.store.clear()
  s.calls = []
  s.planned = 0
  s.live = false
  s.display = s.place = 'granted'
  s.late = null
  s.answer = () => undefined
})
afterEach(() => vi.useRealTimers())

/** The journey's module afresh (it keeps AlarmKit's answer), the probe timed out: the phone the screen is drawn for. */
async function timedOut() {
  vi.resetModules()
  const J = await import('../../web/src/native/permission-journey-device')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const p = J.probeDevice()
  await asked()
  await vi.advanceTimersByTimeAsync(J.PROBE_MS)
  const shown = await p
  vi.useRealTimers()
  return { J, shown }
}
/** The native side has the question (the module's import of adhan-alarm-ios takes real time, not the fake clock's). */
const asked = () => vi.waitFor(() => expect(s.calls).toContain('AdhanAlarm.available'), { timeout: 5000, interval: 5 })
/** AlarmKit answers after the screen was drawn (and before the person's tap). */
async function lateAnswer(auth: Answer['auth']) {
  s.answer({ supported: true, auth, scheduled: 0 })
  await new Promise((r) => setTimeout(r, 0))
}
/** What the page hands the module: the Fajr switch only as it showed it, and the phone it was drawn for. */
const pageChoice = (view: { fajr: boolean }, shown: unknown, fajrSwitch = true) => ({ off: [], fajr: view.fajr && fajrSwitch, device: shown as typeof IOS26 })

describe('C-c: a late answer from AlarmKit adds nothing the journey\'s screen did not show', () => {
  it('nothing else on: the screen drew no Fajr switch; «موافق، ابدأ» after the late answer sets no Fajr alarm, asks no AlarmKit, saves no «off»', async () => {
    const { J, shown } = await timedOut()
    expect(shown.iosMajor ?? 0).toBeLessThan(26)
    const view = J.journeyView(shown)
    expect(view.fajr).toBe(false)
    await lateAnswer('notDetermined')
    // the late answer is kept for later (the gentle card), as before
    expect(J.thisDevice().iosMajor).toBe(26)
    const steps: number[] = []
    await J.startJourney('ar', pageChoice(view, shown), (_, total) => steps.push(total))
    expect(s.calls).not.toContain('AdhanAlarm.authorize')
    expect(s.calls).not.toContain('FajrAlarm.enable')
    expect(s.store.get(FAJR_KEY)).toBeUndefined()
    // the steps are the screen's: location only (nothing on needs notifications)
    expect(steps.every((t) => t === 1)).toBe(true)
    expect(s.planned).toBe(1)
  })

  it('the bells on with the adhan always heard: no AlarmKit step the screen did not list (iOS 26\'s adhan alarms wait for the card)', async () => {
    s.store.set('muslim.push.v1', JSON.stringify({ bells: ['fajr'], ward: false }))
    const { J, shown } = await timedOut()
    const view = J.journeyView(shown)
    await lateAnswer('notDetermined')
    const totals: number[] = []
    await J.startJourney('en', pageChoice(view, shown), (_, total) => totals.push(total))
    expect(s.calls).not.toContain('AdhanAlarm.authorize')
    expect(s.calls).not.toContain('FajrAlarm.enable')
    // location and notifications: the two lines the screen listed for this phone
    expect(new Set(totals)).toEqual(new Set([2]))
    const { stepsFor } = await import('../../web/src/native/permission-journey')
    expect(stepsFor(shown, J.featuresNow())).toEqual(['location', 'notifications'])
  })

  it('condition 1: the card a day later, with DEFAULTS_LIVE on in this test: «alarms» with the system\'s prompt, and its tap asks AlarmKit once', async () => {
    // a fresh install of 1.4.0 with the new defaults live: the five bells and «الأذان يُسمع دائمًا» on, nothing stored
    s.live = true
    s.store.set('muslim.firstRun.v1', JSON.stringify({ v: 140, kind: 'fresh', at: new Date().toISOString() }))
    const { J, shown } = await timedOut()
    const view = J.journeyView(shown)
    expect(view.fajr).toBe(false)
    await lateAnswer('notDetermined')
    expect(J.featuresNow()).toMatchObject({ alerts: true, adhanAlways: true })
    const totals: number[] = []
    await J.startJourney('ar', pageChoice(view, shown), (_, total) => totals.push(total))
    // the journey asked what its screen listed (location, notifications), not AlarmKit
    expect(new Set(totals)).toEqual(new Set([2]))
    expect(s.calls).not.toContain('AdhanAlarm.authorize')
    expect(J.loadLedger().asked.alarms).toBeUndefined()
    // the journey's own day: no card
    expect(await J.cardNow(new Date(Date.now() + 60_000))).toBeNull()
    // a day later: the late answer was kept, so the phone is iOS 26 and the adhan's alarms need AlarmKit, never asked
    const dayLater = new Date(Date.now() + 86_400_000 + 60_000)
    expect(J.neededNow()).toContain('alarms')
    const card = await J.cardNow(dayLater)
    expect(card).toEqual({ perm: 'alarms', action: 'ask' })
    expect(s.calls).not.toContain('AdhanAlarm.authorize')
    // the person's tap on it: AlarmKit's own prompt, once; the answer recorded; the plan made again
    const planned = s.planned
    expect(await J.openCard(card!.perm, card!.action, 'ar')).toBe('granted')
    expect(s.calls.filter((c) => c === 'AdhanAlarm.authorize')).toHaveLength(1)
    expect(J.loadLedger().asked.alarms).toMatchObject({ state: 'granted' })
    expect(s.planned).toBe(planned + 1)
    // asked once: the card does not come back
    expect(await J.cardNow(new Date(dayLater.getTime() + 2 * 86_400_000))).toBeNull()
    // the same ledger on another phone, which was never asked: the card asks there too
    s.late = { supported: true, auth: 'notDetermined', scheduled: 0 }
    expect(await J.cardNow(new Date(dayLater.getTime() + 4 * 86_400_000))).toEqual({ perm: 'alarms', action: 'ask' })
  })

  // the second reading of long-1227, 27 December 2026: Capacitor keeps one refusal on Android 13 and later as 'prompt-with-rationale'
  // (LocalNotificationsPlugin.kt, Bridge.java), read as «not asked yet»: no card came, and the adhan stood on in the app, silent
  it('refused once on Android: the card opens the settings; the journey itself may still ask; no answer at all: the card asks', async () => {
    s.live = true
    s.late = { supported: false, auth: 'unsupported', scheduled: 0 } as unknown as Answer
    s.store.set('muslim.firstRun.v1', JSON.stringify({ v: 140, kind: 'fresh', at: new Date().toISOString() }))
    vi.resetModules()
    const J = await import('../../web/src/native/permission-journey-device')
    const day = 86_400_000
    J.saveLedger({ v: 1, asked: { notifications: { at: new Date().toISOString(), state: 'denied' } }, dismissed: {}, done: { at: new Date().toISOString(), how: 'start', kind: 'fresh' } })
    const card = (days: number) => J.cardNow(new Date(Date.now() + days * day + 60_000))
    s.display = 'prompt-with-rationale'
    expect(await card(1)).toEqual({ perm: 'notifications', action: 'settings' })
    expect(await J.checkPerm('notifications')).toBe('prompt')
    s.display = 'denied'
    expect(await card(2)).toEqual({ perm: 'notifications', action: 'settings' })
    s.display = 'prompt'
    expect(await card(3)).toEqual({ perm: 'notifications', action: 'ask' })
    s.display = 'granted'
    s.place = 'prompt-with-rationale'
    expect(await card(5)).toEqual({ perm: 'location', action: 'settings' })
    s.place = 'granted'
    expect(await card(7)).toBeNull()
  })

  it('«لاحقًا» after a late «authorized»: no Fajr alarm set, nothing saved for it', async () => {
    const { J, shown } = await timedOut()
    const view = J.journeyView(shown)
    await lateAnswer('authorized')
    await J.laterJourney('ar', pageChoice(view, shown))
    expect(s.calls).not.toContain('FajrAlarm.enable')
    expect(s.store.get(FAJR_KEY)).toBeUndefined()
  })

  it('an answer in time: the switch is shown and kept as before (on: AlarmKit asked and the alarm set; off: saved off)', async () => {
    vi.resetModules()
    const J = await import('../../web/src/native/permission-journey-device')
    const shown = J.probeDevice()
    await asked()
    s.answer({ supported: true, auth: 'notDetermined', scheduled: 0 })
    const d = await shown
    expect(d.iosMajor).toBe(26)
    const view = J.journeyView(d)
    expect(view.fajr).toBe(true)
    await J.startJourney('ar', pageChoice(view, d))
    expect(s.calls).toContain('AdhanAlarm.authorize')
    expect(s.calls).toContain('FajrAlarm.enable')
    expect(JSON.parse(s.store.get(FAJR_KEY)!)).toMatchObject({ on: true })
    // the switch turned off on the screen: saved off, AlarmKit not asked for it
    s.store.clear()
    s.calls = []
    await J.startJourney('ar', pageChoice(J.journeyView(d), d, false))
    expect(s.calls).not.toContain('FajrAlarm.enable')
    expect(JSON.parse(s.store.get(FAJR_KEY)!)).toMatchObject({ on: false })
  })

  it('the page: its view and its choice come from the phone it was drawn for; no Fajr switch drawn for a phone without AlarmKit', async () => {
    const code = read('web/src/v2/journey/Journey.tsx')
    expect(code).toContain('const view = useMemo(() => journeyView(device), [device])')
    expect(code).toContain('const choice = (): JourneyChoice => ({ off, fajr: view.fajr && fajr, device })')
    vi.resetModules()
    const { JourneyPage } = await import('../../web/src/v2/journey/Journey')
    const draw = (device: { os: 'ios'; iosMajor: number; appleCriticalEntitlement: boolean }) => renderToStaticMarkup(h(JourneyPage, { lang: 'ar', onDone: () => undefined, device }))
    expect(draw({ ...IOS26, iosMajor: 18 })).not.toContain('journey-fajr')
    expect(draw(IOS26)).toContain('data-testid="journey-fajr-switch"')
  })
})
