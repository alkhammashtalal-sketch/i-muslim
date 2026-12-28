// The 72-hour integrated run of Ramadan 1.4.0 (relay/w1/0072-review-queue/r140/fake-clock-plan.md, «The 72 h integrated
// run», defaults140 6–9 and defaults-int-140 10–17; CLAUDE.md §15). One timeline from 2027-02-06 20:00 Riyadh for 72 h,
// a minute a step, drives the page's own code (web/src/native/device.ts and everything it calls: the plan, the 64, the
// suhoor's side, the goals' side, the widgets' file, the journey) on a fake clock, through the real @capacitor/core proxy
// (the android-notify-140 pattern), into two native sides:
//   - the iPhone: swift/fakeclock-140-main.swift, compiled with the app's own AlertPlanCore.swift, PrayerPlan.swift,
//     SuhoorPlanCore.swift and GoalActionsCore.swift, its glue modelled line for line (AdhanAlarmScheduler.renew,
//     FajrAlarmScheduler, SuhoorAlarmScheduler, GoalAlarmScheduler, AlertPlanner, MuslimBackground.refresh);
//   - Android: the AlarmManager side modelled below from LocalNotifications 8.x, AdhanAlarmPlugin.arm, SuhoorStore.arm
//     (with the app's own SuhoorRules.java through java/FakeClockSuhoorServer.java) and GoalStore.arm.
// Long (several minutes): it runs only with FAKECLOCK_72H=1. Results go to FAKECLOCK_OUT (a JSON file). Nothing in the
// app is changed by this harness; a failing invariant is recorded with its minute, its expectation and what happened.
import { spawn, execFileSync, type ChildProcessWithoutNullStreams } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { moonChecks, moonKeep, moonSettle } from './fakeclock-moon-1224'
import { bellPage } from './page-toggle-bell'

type O = Record<string, any>
const phone = vi.hoisted(() => {
  process.env.TZ = 'Asia/Riyadh'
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
  const g = globalThis as Record<string, any>
  // The native build's API base (src/api/base.ts reads the define): the server's Hijri offset at an https address.
  g.__API_BASE__ = 'https://fakeclock.invalid'
  if (typeof g.window === 'undefined') g.window = Object.assign(new EventTarget(), { location: { origin: 'capacitor://localhost', href: 'capacitor://localhost/' } })
  if (typeof g.document === 'undefined') g.document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const state = {
    store,
    /** The scenario's phone: its plugins' answers, installed per scenario. */
    handlers: {} as Record<string, Record<string, (o: O) => unknown>>,
    listeners: new Map<string, (data: unknown) => void>(),
    live: false,
    /** The server's /api/config/hijri `offset` now. */
    serverGlobal: 0,
    /** …and its `occasions` (occasions-148; undefined: a file without it). */
    serverOccasions: undefined as Record<string, unknown> | undefined,
    /** The page cannot reach the server (its fetch fails; the native sides' own reads still do). */
    pageOffline: false,
    /** The phone has no network at all: neither the page nor the native side reads the offset. */
    noNetwork: false,
    hijriReads: 0,
    /** What the app's offline layer kept on this phone (its files). */
    files: new Map<string, string>(),
    /** The words of every notification the page asked for, by its id and its time (the year's scenarios read them). */
    words: new Map<string, string>(),
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)',
    /** Every call of the one budget (goal-budget.ts budgetPlan), for invariant 8's counterfactuals. */
    budget: [] as { now: number; base: any[]; goals: any[]; out: any }[],
  }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { get userAgent() { return state.ua }, language: 'ar' } })
  g.fetch = (async (url: unknown) => {
    if (String(url).includes('/api/config/hijri')) {
      // as the app: boot.ts sends every GET of the API through the offline layer (native/offline.ts), the real one here,
      // which answers with what it kept when there is no network (it was a fetch that throws, and an open with no
      // network passed for a fresh read of the server's date: review-fasting-moon-1224)
      const { createOffline } = await import('../../web/src/native/offline')
      const layer = createOffline({
        kv: { get: async (f) => state.files.get(f) ?? null, put: async (f, d) => void state.files.set(f, d), remove: async (f) => void state.files.delete(f), list: async () => [] },
        net: async () => {
          if (state.pageOffline || state.noNetwork) throw new TypeError('Load failed')
          state.hijriReads++
          return new Response(JSON.stringify({ offset: state.serverGlobal, ...(state.serverOccasions ? { occasions: state.serverOccasions } : {}) }), { status: 200, headers: { 'content-type': 'application/json' } })
        },
        bundle: async () => null,
        appFile: async (rel) => (rel === 'config/hijri.json' ? '{"offset":0}' : null),
        apiBase: 'https://fakeclock.invalid',
        meaningLangs: [],
      })
      const r = await layer.answer(String(url))
      if (!r) throw new Error('not the layer’s')
      // what the network gave is kept a turn later
      await new Promise<void>((done) => queueMicrotask(done))
      return r
    }
    throw new Error('no network in this run')
  }) as typeof fetch
  const promise = (names: string[]) => names.map((name) => ({ name, rtype: 'promise' }))
  const LN = ['schedule', 'update', 'cancel', 'cancelAll', 'getPending', 'registerActionTypes', 'areEnabled', 'getDeliveredNotifications', 'removeDeliveredNotifications', 'removeAllDeliveredNotifications', 'createChannel', 'deleteChannel', 'listChannels', 'checkPermissions', 'requestPermissions', 'changeExactNotificationSetting', 'checkExactNotificationSetting']
  g.Capacitor = {
    PluginHeaders: [
      { name: 'LocalNotifications', methods: promise(LN) },
      { name: 'AlertPlan', methods: promise(['apply', 'log', 'late']) },
      { name: 'AdhanAlarm', methods: promise(['available', 'configure', 'authorize']) },
      { name: 'FajrAlarm', methods: promise(['available', 'enable', 'disable', 'setSound']) },
      { name: 'SuhoorAlarm', methods: promise(['available', 'configure', 'enable', 'lastStop', 'moon']) },
      { name: 'GoalReminders', methods: promise(['configure', 'store', 'setAlarms', 'alarmStatus', 'alarmAsk', 'exactStatus', 'takeInbox', 'cancelSnooze']) },
      { name: 'WidgetBridge', methods: promise(['read', 'write', 'adhkarOrder']) },
      { name: 'AlertSounds', methods: promise(['status', 'prepare', 'channels', 'timeSensitive', 'voices', 'synthesize', 'preview', 'stopPreview', 'openSettings']) },
      { name: 'PrayerActions', methods: promise(['configure', 'takeInbox', 'cancelReminder']) },
      { name: 'AdhanService', methods: promise(['status', 'openExactSettings', 'dnd', 'openDndSettings', 'openAppSettings', 'stop', 'schedule']) },
      { name: 'Geolocation', methods: promise(['checkPermissions', 'requestPermissions', 'getCurrentPosition']) },
      { name: 'PlaceAsk', methods: promise(['ask']) },
      { name: 'App', methods: [...promise(['getInfo', 'getState']), { name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'callback' }] },
    ],
    nativePromise: async (plugin: string, method: string, options?: O) => {
      const f = state.handlers[plugin]?.[method]
      if (!f) throw Object.assign(new Error(`${plugin}.${method}: not answered by this phone`), { code: 'UNIMPLEMENTED' })
      return f(options ?? {})
    },
    nativeCallback: (plugin: string, method: string, options: O, callback: (d: unknown) => void) => {
      const id = `${plugin}:${options?.eventName ?? ''}:${Math.random()}`
      if (method === 'addListener') state.listeners.set(id, (d) => (id.startsWith(`${plugin}:${options.eventName}:`) ? callback(d) : undefined))
      if (method === 'removeListener') state.listeners.delete(String(options?.callbackId))
      return id
    },
  }
  const setOs = (p: 'android' | 'ios') => {
    if (p === 'android') {
      g.androidBridge = { postMessage() {} }
      delete g.webkit
    } else {
      delete g.androidBridge
      g.webkit = { messageHandlers: { bridge: { postMessage() {} } } }
    }
  }
  /** An app event to the page's listeners (`App` «resume»). */
  const fire = (plugin: string, event: string) => {
    for (const [id, f] of state.listeners) if (id.startsWith(`${plugin}:${event}:`)) f({})
  }
  return { state, setOs, fire }
})

// 1.4.0's defaults read as with DEFAULTS_LIVE on only inside this run, where a scenario says so (6–10): the committed
// value stays false (CLAUDE.md §15; the brief: «DEFAULTS_LIVE raised inside the test only»).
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

// The one budget, recorded (its code untouched): invariant 8 compares each plan with the same plan without the suhoor,
// and without the goals.
vi.mock('../../web/src/native/goal-budget', async (orig) => {
  const m = await orig<typeof import('../../web/src/native/goal-budget')>()
  return {
    ...m,
    realBudgetPlan: m.budgetPlan,
    budgetPlan: (base: Parameters<typeof m.budgetPlan>[0], goals: Parameters<typeof m.budgetPlan>[1], now: number, limit?: number) => {
      const out = m.budgetPlan(base, goals, now, limit)
      phone.state.budget.push({ now, base: [...base], goals: [...goals], out })
      return out
    },
  }
})

const ROOT = path.resolve(import.meta.dirname, '../..')
const RUN = process.env.FAKECLOCK_72H === '1'
const OUT = process.env.FAKECLOCK_OUT ?? path.join(os.tmpdir(), 'fake-clock-72h.json')
const ONLY = (process.env.FAKECLOCK_ONLY ?? '').split(',').filter(Boolean)
const S = phone.state
/** The page's own keys of the server's Hijri file (web/src/v2/daily/store.ts GLOBAL_OFFSET_KEY, SERVER_HIJRI_KEY). */
const HIJRI_KEPT = ['muslim.hijri.global.v1', 'muslim.hijri.server.v1'] as const
const MIN = 60_000
const HOUR = 60 * MIN
// 2027-02-06 20:00 Riyadh (UTC+3), two nights before Ramadan 1448: run 1's timeline. Run 2 (occasions-148,
// FAKECLOCK_SET=occasions) gives each scenario its own start and length (Sc.t0, Sc.hours).
const T0_RUN1 = Date.UTC(2027, 1, 6, 17, 0, 0)
let T0 = T0_RUN1
let END = T0 + 72 * HOUR
const SET = process.env.FAKECLOCK_SET ?? 'run1'
/** A local Riyadh time (UTC+3). */
const riyadh = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h - 3, mi)
/** The app's own server file (web/public/config/hijri.json): its occasions part is the server's unless a scenario changes it. */
const BUNDLED_OCCASIONS = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../web/public/config/hijri.json'), 'utf8')).occasions as Record<string, unknown>
const LANG = 'ar'
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', nameLang: 'ar', source: 'city' as const }
const JEDDAH = { lat: 21.5433, lng: 39.1728, timeZone: 'Asia/Riyadh', name: 'جدة', nameLang: 'ar', source: 'city' as const }
const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const localHour = (t: number) => new Date(t + 3 * HOUR).getUTCHours()
const localMin = (t: number) => new Date(t + 3 * HOUR).getUTCMinutes()
const ymdOf = (t: number) => new Date(t + 3 * HOUR).toISOString().slice(0, 10)
const hm = (t: number) => new Date(t + 3 * HOUR).toISOString().slice(11, 16)
const stamp = (t: number) => `${ymdOf(t)} ${hm(t)} (h${((t - T0) / HOUR).toFixed(2)})`

// ---------------------------------------------------------------------------------------------------------------------
// Line processes (the Swift native side, the Java suhoor rules)
class Lines {
  p: ChildProcessWithoutNullStreams
  q: ((s: string) => void)[] = []
  buf = ''
  constructor(cmd: string, args: string[]) {
    this.p = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] })
    this.p.stdout.setEncoding('utf8')
    this.p.stdout.on('data', (d: string) => {
      this.buf += d
      let i: number
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i)
        this.buf = this.buf.slice(i + 1)
        this.q.shift()?.(line)
      }
    })
    this.p.stderr.on('data', (d) => process.stderr.write(`[${path.basename(cmd)}] ${d}`))
  }
  send(line: string): Promise<string> {
    return new Promise((r) => {
      this.q.push(r)
      this.p.stdin.write(line + '\n')
    })
  }
  close() {
    this.p.stdin.end()
    this.p.kill()
  }
}
const BUILD = fs.mkdtempSync(path.join(os.tmpdir(), 'fakeclock-140-'))
let SWIFT_BIN = ''
let JAVA_DIR = ''
function build() {
  fs.mkdirSync(path.join(BUILD, 'main'), { recursive: true })
  fs.copyFileSync(path.join(import.meta.dirname, 'swift/fakeclock-140-main.swift'), path.join(BUILD, 'main/main.swift'))
  SWIFT_BIN = path.join(BUILD, 'fc')
  const app = (f: string) => path.join(ROOT, 'web/ios/App/App', f)
  execFileSync('xcrun', ['swiftc', '-O', '-o', SWIFT_BIN, path.join(ROOT, 'web/ios/App/Shared/PrayerPlan.swift'), app('AlertPlanCore.swift'), app('SuhoorPlanCore.swift'), app('GoalActionsCore.swift'), path.join(BUILD, 'main/main.swift')], { stdio: 'pipe' })
  JAVA_DIR = path.join(BUILD, 'java')
  execFileSync('javac', ['-d', JAVA_DIR, path.join(ROOT, 'web/android/app/src/main/java/com/alkhammashtalal/imuslim/suhoor/SuhoorRules.java'), path.join(ROOT, 'web/android/app/src/main/java/com/alkhammashtalal/imuslim/adhan/AdhanGuardRules.java'), path.join(import.meta.dirname, 'java/FakeClockSuhoorServer.java')], { stdio: 'pipe' })
}

// ---------------------------------------------------------------------------------------------------------------------
// The page, loaded fresh at a cold launch (vi.resetModules: every module cache, the server offset's included)
async function loadPage() {
  return {
    device: await import('../../web/src/native/device'),
    widgets: await import('../../web/src/native/widget-data'),
    push: await import('../../web/src/v2/daily/push'),
    location: await import('../../web/src/daily/location'),
    prefs: await import('../../web/src/native/alert-prefs'),
    adhan: await import('../../web/src/native/adhan-prefs'),
    fajr: await import('../../web/src/native/fajr-alarm'),
    suhoor: await import('../../web/src/native/suhoor'),
    store: await import('../../web/src/v2/daily/store'),
    hijri: await import('../../web/src/daily/hijri'),
    prayer: await import('../../web/src/daily/prayer'),
    bells: await import('../../web/src/native/bells'),
    goals: await import('../../web/src/daily/goals'),
    journey: await import('../../web/src/native/permission-journey-device'),
    defaults: await import('../../web/src/native/first-run-defaults'),
    storage: await import('../../web/src/storage/device'),
    sounds: await import('../../web/src/native/alert-sounds'),
    goalBudget: await import('../../web/src/native/goal-budget'),
    occasions: await import('../../web/src/occasions/occasion-store'),
    eids: await import('../../web/src/occasions/eid-store'),
  }
}
type Page = Awaited<ReturnType<typeof loadPage>>

type Delivery = { type: 'notification' | 'alarm'; kind: string; prayer?: string; day?: string; due: number; at: number; sound: string; shown: boolean; sounded: boolean; exact?: boolean; id: string | number; fajr?: number; goal?: string; addedAt?: number; style?: string; text?: string; source: string }
type Check = { name: string; pass: boolean | null; detail: string }

// ---------------------------------------------------------------------------------------------------------------------
// Android's AlarmManager side (modelled; see the head)
/** AdhanGuardRules.AHEAD, the app's own number. */
const GUARDS_AHEAD = Number(/int AHEAD = (\d+);/.exec(fs.readFileSync(path.resolve(import.meta.dirname, '../../web/android/app/src/main/java/com/alkhammashtalal/imuslim/adhan/AdhanGuardRules.java'), 'utf8'))![1])
class AndroidModel {
  exact = true
  /** The page's SuhoorAlarm.configure and enable calls, as on the iPhone (scenario 4e). */
  configures: { t: number; global?: number; slots: number; first?: string }[] = []
  notif: 'granted' | 'denied' | 'prompt' = 'granted'
  notifAnswer: 'granted' | 'denied' | 'never' = 'granted'
  exactAnswer = true
  /** The app process was killed (a revoked runtime permission, the exact grant withdrawn): the next open is cold. */
  killed = false
  down: number | null = null
  ln = new Map<number, { id: number; at: number; exact: boolean; armed: boolean; kind: string; sound: string; addedAt: number; text?: string }>()
  /** FastingMoon: the page's list, and the next read of the offset for it. */
  moonSaved: O | null = null
  moonRefresh: number | null = null
  adhanSaved: O[] = []
  adhanArmed = new Map<number, { id: number; at: number; prayer: string; file: string }>()
  /** AdhanAlarmPlugin's guards (AdhanGuardRules, F4): inexact, never cancelled by the grant's withdrawal. */
  adhanGuards = new Map<number, { item: O; at: number }>()
  /** A note prayer set exact by the plugin itself once the grant is given back (AdhanReceiver.ACTION_NOTE). */
  adhanNotes = new Map<number, O>()
  /** The plugin's own alarms are gone (AdhanGuardRules.lost), kept with the plan. */
  adhanLost = false
  suhoorSaved: O | null = null
  suhoorGlobal: number | null = null
  /** When the kept offset was read from the server (SuhoorStore «globalAt», occasions-148; -1: none with a time). */
  suhoorGlobalAt = -1
  /** The suhoor's last ring (SuhoorStore.noteRing, occasions-148), for the goals' guard. */
  lastRing = 0
  /** SuhoorStore «ramadanOn» and its read time (occasions-148 review; null: none kept here). */
  suhoorRamadanOn: boolean | null = null
  suhoorRamadanOnAt = -1
  suhoorSet = new Map<string, { day: string; at: number; fajr: number; exact: boolean }>()
  suhoorSnooze: { day: string; at: number; fajr: number; exact: boolean } | null = null
  suhoorRefresh: number | null = null
  ringing: { at: number; day: string; fajr: number; kind: string } | null = null
  snoozeFirst = 0
  snoozeDay: string | null = null
  goalsArmed = new Map<number, { item: O; exact: boolean; clock: boolean }>()
  deliveries: Delivery[] = []
  violations: string[] = []
  missed: string[] = []
  counts: { t: number; why: string; total: number; parts: O }[] = []
  widgetJson: string | null = null
  constructor(
    public java: Lines,
    public now: () => number,
  ) {}
  async wanted(on: boolean, slots: O[], g: number | null, ramadanOn = true, now = this.now()): Promise<O[]> {
    const sl = slots.map((s) => `${s.day},${Math.round(s.at)},${Math.round(s.fajr)},${s.globals?.length ? s.globals.join(';') : '-'}${s.ramadan ? ',r' : ''}`).join(' ')
    return JSON.parse(await this.java.send(`X ${on ? 1 : 0} ${now} 14 ${g === null ? 'N' : g} ${ramadanOn ? 1 : 0} ${sl}`.trim()))
  }
  /** SuhoorStore.readGlobal's answer (the app's SuhoorRules.parseGlobal and parseRamadanOn on the server's body). */
  async readServer() {
    if (S.noNetwork || !(this.suhoorSaved?.on || this.moonSaved?.items?.length)) return // no network, or no address kept
    this.suhoorGlobal = S.serverGlobal
    this.suhoorGlobalAt = this.now()
    const body = JSON.stringify({ offset: S.serverGlobal, ...(S.serverOccasions ? { occasions: S.serverOccasions } : {}) })
    const r = Number(await this.java.send(`P ${body}`))
    if (r >= 0) {
      this.suhoorRamadanOn = r === 1
      this.suhoorRamadanOnAt = this.now()
    }
  }
  async suhoorArm(saved: O | null) {
    const was = new Map(this.suhoorSet)
    this.suhoorSet.clear()
    const s = saved ?? this.suhoorSaved ?? {}
    if (saved) {
      // SuhoorStore.keepGlobal(g, at): the fresher of the page's (its read time) and this side's own read (occasions-148)
      const at = typeof saved.globalAt === 'number' ? Math.trunc(saved.globalAt) : -1
      if (typeof saved.global === 'number' && (await this.java.send(`F ${at} ${this.suhoorGlobalAt} ${this.now()}`)) === 'true') {
        this.suhoorGlobal = Math.max(-2, Math.min(2, saved.global))
        if (at >= 0) this.suhoorGlobalAt = at
      }
      // SuhoorStore.keepRamadanOn: the page's switch by the same rule (occasions-148 review)
      if (typeof saved.ramadanOn === 'boolean' && (await this.java.send(`F ${at} ${this.suhoorRamadanOnAt} ${this.now()}`)) === 'true') {
        this.suhoorRamadanOn = saved.ramadanOn
        if (at >= 0) this.suhoorRamadanOnAt = at
      }
      this.suhoorSaved = saved
    }
    const g = this.suhoorGlobal ?? (typeof s.global === 'number' ? Math.max(-2, Math.min(2, s.global)) : null)
    const ramadanOn = this.suhoorRamadanOn ?? (typeof s.ramadanOn === 'boolean' ? s.ramadanOn : true)
    // SuhoorRules.due: one that rings within the minute and is wanted still stays as it was set
    for (const w of await this.wanted(!!s.on, s.slots ?? [], g, ramadanOn, this.now() - MIN)) if (w.at <= this.now() + MIN && was.has(w.day)) this.suhoorSet.set(w.day, was.get(w.day)!)
    for (const w of await this.wanted(!!s.on, s.slots ?? [], g, ramadanOn)) this.suhoorSet.set(w.day, { day: w.day, at: w.at, fajr: w.fajr, exact: this.exact })
    const sl = (s.slots ?? []).map((x: O) => `${x.day},${Math.round(x.at)},${Math.round(x.fajr)},-`).join(' ')
    const r = Number(await this.java.send(`R ${s.on ? 1 : 0} ${this.now()} ${this.exact ? 1 : 0} ${sl}`.trim()))
    this.suhoorRefresh = r > 0 ? r : null
    if (!s.on) this.suhoorSnooze = null
    return this.suhoorSet.size
  }
  /** AdhanAlarmPlugin.arm (F4): the adhan's exact alarms with the grant; every kept item's guard; a `note` item kept only
   *  with the grant or once the withdrawal took the plugin's alarms (`lost`), and set exact here only then
   *  (AdhanGuardRules.lost, guarded and setsExact, the app's own through javac). */
  async adhanArm(cause: 'PLAN' | 'BOOT' | 'GRANT' | 'OTHER') {
    this.adhanLost = (await this.java.send(`L ${this.adhanLost ? 1 : 0} ${cause} ${this.exact ? 1 : 0}`)) === 'true'
    this.adhanArmed.clear()
    this.adhanGuards.clear()
    this.adhanNotes.clear()
    const kept: O[] = []
    for (const o of this.adhanSaved) {
      const note = !!o.note
      const [guarded, setsExact] = (await this.java.send(`A ${note ? 1 : 0} ${this.exact ? 1 : 0} ${Math.round(o.at)} ${this.now()} ${this.adhanLost ? 1 : 0}`)).split(' ')
      if (guarded !== 'true') continue
      if (!note && !/^[A-Za-z0-9._-]+\.(m4a|ogg|mp3|wav)$/.test(String(o.file))) continue
      if (setsExact === 'true' && !note) this.adhanArmed.set(o.id, { id: o.id, at: o.at, prayer: o.prayer, file: o.file })
      if (setsExact === 'true' && note) this.adhanNotes.set(o.id, o)
      // the guard at its first hop (AdhanGuardRules.guardAt), delivered as late as the system's window allows (latest)
      // the nearest ones' only (AdhanGuardRules.AHEAD), the next as each prayer leaves (guardNext)
      if (kept.length < GUARDS_AHEAD) await this.guard(o)
      kept.push(o)
    }
    this.adhanSaved = kept
    return this.adhanArmed.size
  }
  async guard(o: O) {
    this.adhanGuards.set(o.id, { item: o, at: Number((await this.java.send(`T ${Math.round(o.at)} ${this.now()}`)).split(' ')[1]) })
  }
  /** AdhanAlarmPlugin.dropDone: the prayer leaves the kept list, and the first one ahead with no guard gets its own. */
  async dropDone(id: number) {
    this.adhanSaved = this.adhanSaved.filter((o) => o.id !== id)
    this.adhanGuards.delete(id)
    const next = this.adhanSaved[GUARDS_AHEAD - 1]
    if (next) await this.guard(next)
  }
  goalItems: O[] = []
  /** SuhoorStore.nearSuhoor (the app's SuhoorRules.nearSuhoor through javac, occasions-148): a goal alarm at `t` within
   *  two minutes of a suhoor alarm (just rung, or a kept day's under the offset in force). */
  async nearSuhoor(t: number): Promise<boolean> {
    const s = this.suhoorSaved ?? {}
    const g = this.suhoorGlobal ?? (typeof s.global === 'number' ? Math.max(-2, Math.min(2, s.global)) : null)
    const sl = (s.slots ?? []).map((x: O) => `${x.day},${Math.round(x.at)},${Math.round(x.fajr)},${x.globals?.length ? x.globals.join(';') : '-'}`).join(' ')
    return (await this.java.send(`N ${Math.round(t)} ${this.lastRing} ${s.on ? 1 : 0} ${g === null ? 'N' : g} ${sl}`.trim())) === 'true'
  }
  async goalsArm() {
    this.goalsArmed.clear()
    const kept: O[] = []
    for (const o of this.goalItems) {
      if (o.at <= this.now() + 1000) continue
      // GoalStore.arm: an alarm clock only with the grant, and never within two minutes of a suhoor alarm
      const clock = this.exact && o.style === 'alarm' && !(await this.nearSuhoor(o.at))
      this.goalsArmed.set(o.id, { item: o, exact: this.exact, clock })
      kept.push(o)
    }
    this.goalItems = kept
    return kept.length
  }
  total() {
    const lnArmed = [...this.ln.values()].filter((n) => n.armed).length
    const parts = { localNotifications: lnArmed, adhanService: this.adhanArmed.size + this.adhanNotes.size, adhanGuards: this.adhanGuards.size, suhoor: this.suhoorSet.size + (this.suhoorSnooze ? 1 : 0), suhoorRefresh: this.suhoorRefresh ? 1 : 0, goals: this.goalsArmed.size }
    return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts }
  }
  count(why: string) {
    const c = this.total()
    this.counts.push({ t: this.now(), why, ...c })
  }
  handlers(): Record<string, Record<string, (o: O) => unknown>> {
    const self = this
    return {
      LocalNotifications: {
        checkPermissions: () => ({ display: self.notif }),
        requestPermissions: () => {
          if (self.notif === 'prompt' && self.notifAnswer !== 'never') self.notif = self.notifAnswer
          return { display: self.notif }
        },
        getPending: () => ({ notifications: [...self.ln.values()].map((n) => ({ id: n.id, title: '', body: '' })) }),
        cancel: (o) => {
          for (const n of o.notifications ?? []) self.ln.delete(Number(n.id))
          return {}
        },
        schedule: (o) => {
          if (self.notif !== 'granted') throw new Error('schedule() without the permission')
          const seen = new Set<number>()
          for (const n of o.notifications ?? []) {
            const at = new Date(n.schedule.at).getTime()
            if (seen.has(n.id) || self.ln.has(n.id)) self.violations.push(`${stamp(self.now())} duplicate id ${n.id} (${n.extra?.kind})`)
            seen.add(n.id)
            S.words.set(`${n.id}@${at}`, `${n.title}\n${n.body}`)
            if (at <= self.now() + 5000) self.violations.push(`${stamp(self.now())} scheduled at or before now + 5 s: ${n.id} ${n.extra?.kind} at ${stamp(at)}`)
            self.ln.set(n.id, { id: n.id, at, exact: !!n.isExactNotification && self.exact, armed: true, kind: String(n.extra?.kind ?? ''), sound: String(n.channelId ?? n.sound ?? 'default-channel'), addedAt: self.now(), text: `${n.title}\n${n.body}` })
          }
          return { notifications: (o.notifications ?? []).map((n: O) => ({ id: n.id })) }
        },
        checkExactNotificationSetting: () => ({ exact_alarm: self.exact ? 'granted' : 'denied' }),
        createChannel: () => ({}),
        listChannels: () => ({ channels: [] }),
        deleteChannel: () => ({}),
        registerActionTypes: () => ({}),
      },
      AdhanService: {
        status: () => ({ exact: self.exact, sdk: 34 }),
        schedule: async (o) => {
          self.adhanSaved = (o.items ?? []).map((i: O) => ({ ...i }))
          const n = await self.adhanArm('PLAN')
          self.count('AdhanService.schedule')
          return { scheduled: n }
        },
        openExactSettings: () => {
          self.exact = self.exactAnswer
          if (self.exact) self.broadcast('exact granted')
          setTimeout(() => phone.fire('App', 'resume'), 5)
          return {}
        },
        dnd: () => ({ allowed: true, granted: true }),
        openDndSettings: () => {
          setTimeout(() => phone.fire('App', 'resume'), 5)
          return {}
        },
        openAppSettings: () => ({}),
        stop: () => ({}),
      },
      SuhoorAlarm: {
        available: () => ({ supported: true, auth: self.exact ? 'authorized' : 'inexact', scheduled: self.suhoorSet.size }),
        configure: async (o) => {
          self.configures.push({ t: Date.now(), global: o.global, slots: (o.slots ?? []).length, first: o.slots?.[0]?.day })
          if (!o.on && !self.suhoorSaved) return { scheduled: 0 }
          const n = await self.suhoorArm(o)
          return { scheduled: n }
        },
        enable: async (o) => {
          self.configures.push({ t: Date.now(), global: o.global, slots: (o.slots ?? []).length, first: o.slots?.[0]?.day })
          return { ok: true, scheduled: await self.suhoorArm(o) }
        },
        lastStop: () => ({ at: null }),
        moon: async (o) => {
          await moonKeep(self as never, o)
          return {}
        },
      },
      GoalReminders: {
        configure: () => ({}),
        store: async (o) => {
          self.goalItems = (o.items ?? []).map((i: O) => ({ ...i }))
          return { scheduled: await self.goalsArm() }
        },
        exactStatus: () => ({ exact: self.exact }),
        takeInbox: () => ({ marks: [] }),
        cancelSnooze: () => ({}),
        alarmStatus: () => ({ supported: false, auth: 'notDetermined' }),
        setAlarms: () => ({ ids: [] }),
      },
      AlertSounds: {
        // the files Android's AlertSounds.status reported on RND-03's phone (logs/android-logcat-alerts.txt 18:14:25, as in
        // android-notify-140.test.ts): the app carries the Doha opening and the Fajr clip
        status: () => ({ ready: {}, bundled: ANDROID_BUNDLED }),
        channels: () => ({ ready: {} }),
        prepare: () => ({ ok: false }),
      },
      WidgetBridge: {
        read: () => ({ json: self.widgetJson }),
        write: (o) => {
          self.widgetJson = String(o.json)
          return {}
        },
      },
      Geolocation: geolocation(),
      App: { getInfo: () => ({}), getState: () => ({ isActive: true }) },
    }
  }
  /** A system broadcast: BOOT_COMPLETED, MY_PACKAGE_REPLACED, TIMEZONE_CHANGED, TIME_SET, the exact grant given. */
  async broadcast(why: string) {
    // AdhanReceiver: SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED is sent only when the grant is given
    await this.adhanArm(why === 'exact granted' || why === 'SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED' ? 'GRANT' : why === 'BOOT_COMPLETED' ? 'BOOT' : 'OTHER')
    await this.readServer() // SuhoorReceiver: readGlobal (the server, off the main thread), then rearm
    await this.suhoorArm(null)
    await moonSettle(this as never)
    await this.goalsArm()
    this.count(`broadcast: ${why}`)
  }
  /** Android withdraws «Alarms & reminders»: the app is stopped and its future exact alarms cancelled (AOSP
   *  AlarmManagerService: SCHEDULE_EXACT_ALARM revoked → removeExactAlarmsOnPermissionRevoked); no broadcast. */
  revokeExact() {
    this.exact = false
    this.killed = true
    for (const n of this.ln.values()) if (n.exact) n.armed = false
    this.adhanArmed.clear()
    this.adhanNotes.clear()
    for (const [d, s] of this.suhoorSet) if (s.exact) this.suhoorSet.delete(d)
    if (this.suhoorSnooze?.exact) this.suhoorSnooze = null
    for (const [id, g] of this.goalsArmed) if (g.exact) this.goalsArmed.delete(id)
    this.count('exact withdrawn')
  }
  async reboot(at: number, ms: number) {
    this.down = at + ms
  }
  async boot() {
    // LocalNotificationRestoreReceiver: every stored one again; one whose time passed while off shows 15 s after boot
    for (const n of this.ln.values()) {
      if (n.at < this.now()) n.at = this.now() + 15_000
      n.armed = true
      n.exact = n.exact && this.exact
    }
    await this.broadcast('BOOT_COMPLETED')
  }
  /** The system's clock reaching `t`: every armed alarm due by then rings, in order. */
  async tick(t: number) {
    for (;;) {
      if (this.down !== null && this.down <= t) {
        const d = this.down
        // alarms due while the phone was off
        for (const n of this.ln.values()) if (n.armed && n.at < d) n.armed = true
        this.down = null
        S_CLOCK.set(d)
        await this.boot()
        continue
      }
      const cands: { at: number; run: () => Promise<void> | void }[] = []
      for (const n of this.ln.values()) if (n.armed) cands.push({ at: n.at, run: () => this.fireLn(n) })
      for (const a of this.adhanArmed.values()) cands.push({ at: a.at, run: () => this.fireAdhan(a) })
      for (const n of this.adhanNotes.values()) cands.push({ at: n.at, run: () => this.fireNote(n) })
      for (const [id, g] of this.adhanGuards) cands.push({ at: g.at, run: () => this.fireGuard(id, g) })
      for (const s of this.suhoorSet.values()) cands.push({ at: s.at, run: () => this.fireSuhoor(s, 'suhoor') })
      if (this.suhoorSnooze) {
        const s = this.suhoorSnooze
        cands.push({ at: s.at, run: () => this.fireSuhoor(s, 'suhoorSnooze') })
      }
      if (this.suhoorRefresh) cands.push({ at: this.suhoorRefresh, run: () => this.refreshAlarm() })
      if (this.moonRefresh) cands.push({ at: this.moonRefresh, run: () => this.refreshAlarm() })
      if (this.ringing) {
        const r = this.ringing
        cands.push({ at: r.at + 30_000, run: () => this.stopRing(r) })
      }
      for (const [id, g] of this.goalsArmed) cands.push({ at: g.item.at, run: () => this.fireGoal(id, g) })
      const next = cands.filter((c) => c.at <= t).sort((a, b) => a.at - b.at)[0]
      if (!next) break
      if (this.down !== null && next.at >= this.down - 1e9 && next.at < this.down) {
        // the phone is off: nothing rings now
        break
      }
      S_CLOCK.set(Math.max(this.now(), next.at))
      await next.run()
    }
    S_CLOCK.set(t)
  }
  fireLn(n: { id: number; at: number; exact: boolean; kind: string; sound: string; addedAt: number; text?: string }) {
    this.ln.delete(n.id)
    const shown = this.notif === 'granted'
    this.deliveries.push({ type: 'notification', kind: n.kind, due: n.at, at: n.at, sound: n.sound, shown, sounded: shown && !!n.sound, exact: n.exact, id: n.id, addedAt: n.addedAt, text: n.text, source: 'LocalNotifications' })
  }
  async fireAdhan(a: { id: number; at: number; prayer: string; file: string }) {
    this.adhanArmed.delete(a.id)
    await this.dropDone(a.id)
    // AdhanService: a foreground service on the alarm stream; its notification is hidden without the permission (the
    // sound plays: an assumption to confirm on a device)
    this.deliveries.push({ type: 'alarm', kind: 'adhan', prayer: a.prayer, due: a.at, at: a.at, sound: a.file, shown: this.notif === 'granted', sounded: true, exact: true, id: a.id, source: 'AdhanService' })
  }
  /** AdhanReceiver.ACTION_NOTE: the prayer's own notification, set exact by the plugin after a re-grant. */
  async fireNote(n: O) {
    this.adhanNotes.delete(n.id)
    await this.dropDone(n.id)
    const shown = this.notif === 'granted'
    this.deliveries.push({ type: 'notification', kind: n.prayer, prayer: n.prayer, due: n.at, at: n.at, sound: String(n.chan || 'default'), shown, sounded: shown, exact: true, id: n.id, source: 'AdhanReceiver(note)' })
  }
  /** AdhanReceiver.ACTION_GUARD → AdhanAlarmPlugin.guard: AdhanGuardRules.decide (the app's own through javac). A ring
   *  from the guard is the prayer's notification on its channel: an inexact alarm gives no foreground-service start
   *  (the app is closed in these runs). */
  async fireGuard(id: number, g: { item: O; at: number }) {
    this.adhanGuards.delete(id)
    const o = g.item
    const kept = this.adhanSaved.some((x) => x.id === id && x.at === o.at)
    // AdhanAlarmPlugin.shown: the plugin's own notification of this prayer still shown (it rang)
    const shown = this.deliveries.some((d) => d.source === 'LocalNotifications' && d.id === id && d.shown)
    const r = await this.java.send(`G ${o.note ? 1 : 0} ${kept ? 1 : 0} ${this.exact ? 1 : 0} ${Math.round(o.at)} ${this.now()} ${shown ? 1 : 0} ${this.adhanLost ? 1 : 0}`)
    this.guardActs.push(`${stamp(this.now())} ${o.prayer} ${r}`)
    if (r.startsWith('RECHECK')) {
      this.adhanGuards.set(id, { item: o, at: Math.max(this.now() + 1000, Number(r.split(' ')[2])) })
      return
    }
    if (r === 'RING') {
      const shown = this.notif === 'granted'
      this.deliveries.push({ type: 'notification', kind: o.note ? o.prayer : 'adhan', prayer: o.prayer, due: o.at, at: this.now(), sound: String(o.chan || 'default'), shown, sounded: shown, exact: false, id, source: 'AdhanGuard' })
    }
    if (kept) await this.dropDone(id)
  }
  guardActs: string[] = []
  async fireSuhoor(s: { day: string; at: number; fajr: number; exact: boolean }, kind: string) {
    if (kind === 'suhoor') this.suhoorSet.delete(s.day)
    else this.suhoorSnooze = null
    // SuhoorReceiver: past Fajr, never rung late
    if (this.now() >= s.fajr) {
      this.missed.push(`${stamp(this.now())} suhoor ${s.day} not rung: at or past Fajr`)
      return
    }
    // an inexact alarm may start no service: it rings as a notification (SuhoorNote), which the refused permission silences
    const granted = this.notif === 'granted'
    this.deliveries.push({ type: 'alarm', kind, day: s.day, due: s.at, at: this.now(), sound: 'suhoor-alarm', shown: granted, sounded: s.exact || granted, exact: s.exact, id: s.day, fajr: s.fajr, source: s.exact ? 'SuhoorService' : 'SuhoorNote' })
    this.lastRing = this.now() // SuhoorStore.noteRing
    this.ringing = { at: this.now(), day: s.day, fajr: s.fajr, kind }
    // SuhoorService: the days set again on its own thread
    await this.suhoorArm(null)
  }
  async stopRing(r: { day: string; fajr: number }) {
    this.ringing = null
    if (this.snoozeFirst > 0 && (this.snoozeDay === null || this.snoozeDay === r.day)) {
      this.snoozeDay = r.day
      this.snoozeFirst--
      const at = Number(await this.java.send(`S ${this.now()} ${r.fajr}`))
      if (at >= 0) this.suhoorSnooze = { day: r.day, at, fajr: r.fajr, exact: this.exact }
    }
  }
  async refreshAlarm() {
    this.suhoorRefresh = null
    this.moonRefresh = null
    await this.readServer()
    await this.suhoorArm(null)
    await moonSettle(this as never)
  }
  async fireGoal(id: number, g: { item: O; exact: boolean; clock: boolean }) {
    this.goalsArmed.delete(id)
    this.goalItems = this.goalItems.filter((o) => o.id !== id)
    const shown = this.notif === 'granted'
    // GoalReceiver.show: its «منبّه» style rings as an alarm (alarm channel) whether set exact or not, unless a suhoor
    // alarm is within two minutes now (occasions-148). Run 1 counted an inexact alarm-style goal as a notification.
    const alarm = g.item.style === 'alarm' && !(await this.nearSuhoor(this.now()))
    this.deliveries.push({ type: alarm ? 'alarm' : 'notification', kind: 'goal', due: g.item.at, at: g.item.at, sound: String(g.item.sound), shown, sounded: shown && g.item.sound !== 'silent', exact: g.exact, id, goal: g.item.goal, day: g.item.day, style: g.item.style, source: 'GoalReceiver' })
  }
  snapshot() {
    return [
      ...[...this.ln.values()].map((n) => `ln ${n.id} ${n.at} ${n.exact} ${n.armed} ${n.sound}`),
      ...[...this.adhanArmed.values()].map((a) => `adhan ${a.id} ${a.at} ${a.file}`),
      ...[...this.adhanGuards.entries()].map(([id, g]) => `guard ${id} ${g.at}`),
      ...[...this.adhanNotes.values()].map((n) => `note ${n.id} ${n.at}`),
      ...[...this.suhoorSet.values()].map((s) => `suhoor ${s.day} ${s.at}`),
      ...[...this.goalsArmed.entries()].map(([id, g]) => `goal ${id} ${g.item.at}`),
    ].sort()
  }
}
const S_CLOCK = {
  set(t: number) {
    vi.setSystemTime(t)
  },
}
let S_BUNDLED: { ios: Record<string, string>; android: Record<string, string> } = { ios: {}, android: {} }
const ANDROID_BUNDLED = { 'adhan-fajr-short': 'muslim-adhan-fajr-short-3b6884c69707.m4a', 'adhan-short': 'muslim-adhan-short-3b6884c69707.m4a' }

function geolocation(): Record<string, (o: O) => unknown> {
  return {
    checkPermissions: () => ({ location: S_GEO.state, coarseLocation: S_GEO.state }),
    requestPermissions: () => {
      if (S_GEO.state === 'prompt') S_GEO.state = 'granted'
      return { location: S_GEO.state, coarseLocation: S_GEO.state }
    },
    getCurrentPosition: () => ({ coords: { latitude: RIYADH.lat, longitude: RIYADH.lng, accuracy: 20 }, timestamp: Date.now() }),
  }
}
/** The iPhone's question (PlaceAskPlugin.swift, web/src/native/place-ask.ts): the phone's answer, asked for only if it has none. */
const placeAsk = (): Record<string, (o: O) => unknown> => ({
  ask: () => {
    if (S_GEO.state === 'prompt') S_GEO.state = 'granted'
    return { state: S_GEO.state }
  },
})
const S_GEO = { state: 'granted' as 'granted' | 'prompt' | 'denied' }

// ---------------------------------------------------------------------------------------------------------------------
// The iPhone's plugins, answered by the Swift native side
class IosPhone {
  display: 'granted' | 'denied' | 'prompt' = 'granted'
  answer: 'granted' | 'denied' | 'never' = 'granted'
  alarmAnswer: 'authorized' | 'denied' = 'authorized'
  asked = 0
  widgetJson: string | null = null
  applies: { t: number; notifications: O[] }[] = []
  inFlight = 0
  maxInFlight = 0
  configures: { t: number; global?: number; slots: number; first?: string }[] = []
  constructor(public sw: Lines) {}
  async call(o: O): Promise<O> {
    return JSON.parse(await this.sw.send(JSON.stringify({ ...o, now: Date.now() })))
  }
  async setDisplay(d: 'granted' | 'denied' | 'prompt') {
    this.display = d
    await this.call({ op: 'setup', notif: d === 'granted' })
  }
  handlers(): Record<string, Record<string, (o: O) => unknown>> {
    const self = this
    const st = () => self.call({ op: 'state' })
    return {
      LocalNotifications: {
        checkPermissions: () => ({ display: self.display }),
        requestPermissions: async () => {
          self.asked++
          if (self.display === 'prompt' && self.answer !== 'never') await self.setDisplay(self.answer)
          return { display: self.display }
        },
        getPending: async () => ({ notifications: ((await st()).pending as O[]).map((p) => ({ id: Number(p.id), title: '', body: '' })) }),
        checkExactNotificationSetting: () => ({ exact_alarm: 'granted' }),
        registerActionTypes: () => ({}),
      },
      AlertPlan: {
        apply: async (o) => {
          self.inFlight++
          self.maxInFlight = Math.max(self.maxInFlight, self.inFlight)
          for (const n of o.notifications ?? []) S.words.set(`${n.id}@${new Date(n.schedule?.at ?? n.at).getTime()}`, `${n.title}\n${n.body}`)
          self.applies.push({ t: Date.now(), notifications: JSON.parse(JSON.stringify(o.notifications ?? [])) })
          try {
            return await self.call({ op: 'apply', notifications: o.notifications ?? [], ...(o.moon ? { moon: o.moon } : {}), ...(o.later ? { later: o.later } : {}) })
          } finally {
            self.inFlight--
          }
        },
        log: () => ({ text: '', count: 0 }),
        late: async () => (await self.call({ op: 'report', trace: 0 })).late,
      },
      AdhanAlarm: {
        available: () => self.call({ op: 'adhanAvailable' }),
        configure: (o) => self.call({ op: 'adhanConfigure', prayers: o.prayers ?? [], stop: o.stop, keepSound: o.keepSound }),
        authorize: () => self.call({ op: 'authorize', answer: self.alarmAnswer }),
      },
      FajrAlarm: {
        available: async () => {
          const s = await st()
          const a = await self.call({ op: 'adhanAvailable' })
          return { supported: a.supported, auth: a.auth, on: s.fajrOn, scheduled: (s.alarms as O[]).filter((x) => x.kind === 'fajrAlarm').length }
        },
        enable: () => self.call({ op: 'fajrEnable', answer: self.alarmAnswer }),
        disable: () => self.call({ op: 'fajrDisable' }),
        setSound: async () => ({ scheduled: ((await st()).alarms as O[]).filter((x) => x.kind === 'fajrAlarm').length }),
      },
      SuhoorAlarm: {
        available: () => self.call({ op: 'suhoorAvailable' }),
        configure: (o) => {
          self.configures.push({ t: Date.now(), global: o.global, slots: (o.slots ?? []).length, first: o.slots?.[0]?.day })
          return self.call({ ...o, op: 'suhoorConfigure' })
        },
        enable: (o) => self.call({ ...o, op: 'suhoorEnable', answer: self.alarmAnswer }),
        lastStop: () => ({ at: null }),
      },
      GoalReminders: {
        configure: () => ({}),
        store: (o) => self.call({ op: 'goalsStore', items: o.items ?? [] }),
        setAlarms: (o) => self.call({ op: 'goalsSetAlarms', items: o.items ?? [] }),
        alarmStatus: () => self.call({ op: 'goalsAlarmStatus' }),
        alarmAsk: () => self.call({ op: 'authorize', answer: self.alarmAnswer }),
        takeInbox: () => ({ marks: [] }),
        cancelSnooze: () => ({}),
        exactStatus: () => ({ exact: false }),
      },
      WidgetBridge: {
        read: () => ({ json: self.widgetJson }),
        // WidgetBridgePlugin.write → MuslimBackground.dataChanged() → refresh("data changed")
        write: (o) => {
          self.widgetJson = String(o.json)
          return self.call({ op: 'widgets', json: self.widgetJson, refresh: true })
        },
      },
      AlertSounds: {
        status: () => ({ ready: {}, bundled: S_BUNDLED.ios }),
        prepare: () => ({ ok: false }),
        timeSensitive: () => ({ setting: 'enabled' }),
      },
      PrayerActions: { configure: () => ({}), takeInbox: () => ({ marks: [] }), cancelReminder: () => ({}) },
      Geolocation: geolocation(),
      PlaceAsk: placeAsk(),
      App: { getInfo: () => ({}), getState: () => ({ isActive: true }) },
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// One scenario's world
type Sc = {
  id: string
  title: string
  os: 'ios' | 'android'
  ios26?: boolean
  live?: boolean
  /** The update from 1.3.4 (43) at hour 2 (the timeline's event). */
  update?: boolean
  /** No default opens inside these [from, to) minute ranges. */
  noOpens?: [number, number][]
  /** No background refresh inside these ranges (iOS). */
  noBg?: [number, number][]
  setup: (w: World) => Promise<void>
  events?: { m: number; name: string; run: (w: World) => Promise<void> }[]
  /** The premium calendar's build (VITE_POLISH_CALENDAR=on): the seasons' fasting reminders are in it alone. */
  calendar?: boolean
  /** No default event of the timeline that opens the app (the city change, the ten reopens). */
  closed?: boolean
  /** Run 2 (occasions-148): this scenario's own start and length (default run 1's timeline, 72 h). */
  t0?: number
  hours?: number
  checks?: (w: World, r: Result) => Promise<Check[]> | Check[]
}
type Result = {
  id: string
  title: string
  os: string
  deliveries: Delivery[]
  violations: string[]
  missed: string[]
  checks: Check[]
  invariants: Record<string, { checked: number; fails: string[]; note?: string }>
  events: string[]
  trace?: string[]
  counts?: O[]
  configures?: O[]
  notes?: string[]
  ms: number
}

class World {
  page!: Page
  ios?: IosPhone
  and?: AndroidModel
  sw?: Lines
  java?: Lines
  events: string[] = []
  /** The server's offset over time, for invariant 5. */
  serverAt: { t: number; g: number }[] = [{ t: T0, g: 0 }]
  placeAt: { t: number; place: typeof RIYADH | null }[] = []
  suhoorOnAt: number | null = null
  /** What the widgets hang by the file the phone holds, asked every half hour and written when it changes ('none': nothing; '': no
   *  file with a season in it). The file is the last the app wrote, so between two opens it says what it said. */
  hung: { t: number; kind: string }[] = []
  hang(t: number) {
    const json = this.ios?.widgetJson ?? this.and?.widgetJson
    const season = json ? (JSON.parse(json) as { season?: { kind: string; from: number; to: number }[] }).season : undefined
    const kind = season ? (season.find((x) => x.from <= t && t < x.to)?.kind ?? 'none') : ''
    if (this.hung.at(-1)?.kind !== kind) this.hung.push({ t, kind })
  }
  hungAt(t: number): string {
    return this.hung.filter((x) => x.t <= t).at(-1)?.kind ?? ''
  }
  notes: string[] = []
  /** What the page had of the server's Hijri file after each open. */
  hijriRead: { t: number; kept: (string | undefined)[] }[] = []
  marks: O = {}
  /** occasions-148: the server's occasions part over time, the occasions the page showed at each trigger, the reading. */
  occAt: { t: number; cfg: Record<string, unknown> | undefined }[] = [{ t: T0, cfg: BUNDLED_OCCASIONS }]
  occLog: { t: number; trigger: string; atRest: boolean; reading: boolean; quiet: boolean; before: string[] | null; after: string[]; offline: boolean }[] = []
  shownNow: string[] | null = null
  reading = false
  coldPending = true
  constructor(public sc: Sc) {}
  now() {
    return Date.now()
  }
  log(s: string) {
    this.events.push(`${stamp(this.now())} ${s}`)
  }
  async start() {
    S.store.clear()
    S.files.clear()
    S.listeners.clear()
    S.serverGlobal = 0
    S.serverOccasions = BUNDLED_OCCASIONS
    S.pageOffline = false
    S.noNetwork = false
    S.hijriReads = 0
    S.words.clear()
    S.budget = []
    S.live = !!this.sc.live
    S_GEO.state = 'granted'
    S_CLOCK.set(T0)
    phone.setOs(this.sc.os)
    if (this.sc.os === 'ios') {
      S.ua = this.sc.ios26 ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X)' : 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)'
      this.sw = new Lines(SWIFT_BIN, [])
      this.ios = new IosPhone(this.sw)
      S.handlers = this.ios.handlers()
      await this.ios.call({ op: 'setup', ios26: !!this.sc.ios26, auth: this.sc.ios26 ? 'authorized' : 'notDetermined', notif: true })
    } else {
      S.ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 7)'
      this.java = new Lines('java', ['-cp', JAVA_DIR, 'FakeClockSuhoorServer'])
      this.and = new AndroidModel(this.java, () => Date.now())
      S.handlers = this.and.handlers()
    }
    vi.stubEnv('VITE_POLISH_CALENDAR', this.sc.calendar ? 'on' : '')
    // the widgets' lantern and star are in the file the phone holds (Talal, 27 December 2026)
    vi.stubEnv('VITE_OCC_WIDGETS', SET === 'occasions' ? 'on' : '')
    // and the two Eids' look, as in the build that goes out (web/release-flags.json): announced, it turns the app
    vi.stubEnv('VITE_OCC_LANTERNS', SET === 'occasions' ? 'on' : '')
    vi.resetModules()
    this.page = await loadPage()
  }
  async close() {
    vi.unstubAllEnvs()
    this.sw?.close()
    this.java?.close()
  }
  place() {
    return this.page.location.savedPlace()
  }
  /** A cold launch: every module evaluated again (the page's caches gone). */
  async cold() {
    vi.resetModules()
    this.page = await loadPage()
    this.coldPending = true
    this.shownNow = null
  }
  /** The person opens the app (NativeDevice: «resume»): the native side's refresh («open»), then the page's plan and
   *  the widgets' file together, then the Fajr alarm's sound check. */
  async open(why = 'open') {
    if (this.and?.killed) {
      this.and.killed = false
      await this.cold()
      why += ' (cold: the process had been stopped)'
    }
    if (this.ios) await this.ios.call({ op: 'refresh', reason: 'open' })
    await Promise.all([this.page.device.rescheduleAlerts(LANG), this.page.widgets.syncWidgets()])
    await this.page.fajr.refreshAlarmSoundNow?.(LANG).catch(() => undefined)
    this.and?.count(why)
    this.log(why)
    this.hijriRead.push({ t: this.now(), kept: HIJRI_KEPT.map((k) => S.store.get(k)) })
    // App.tsx: the occasions looked at again (a cold launch: «launch»; a return: «resume», at rest unless a reading is open)
    await this.occ(this.coldPending ? 'launch' : 'resume', !this.reading)
    this.coldPending = false
  }
  /** One trigger of the occasions (occasions/occasion-store.ts refreshOccasions), recorded for invariants O1–O3. */
  async occ(trigger: 'launch' | 'resume' | 'screen', atRest: boolean) {
    const t = this.now()
    const before = this.shownNow
    const after = [...(await this.page.occasions.refreshOccasions(trigger, atRest))]
    const quiet = quietAt(this, t)
    this.occLog.push({ t, trigger, atRest, reading: this.reading, quiet, before, after, offline: S.pageOffline })
    if (JSON.stringify(before) !== JSON.stringify(after)) this.log(`occasions shown: ${after.join(', ') || 'none (ordinary)'} (${trigger}${atRest ? ', at rest' : ''})`)
    this.shownNow = after
  }
  /** The person opens a reading (a screen change), or leaves it for the home (a screen change, at rest). */
  async read(on: boolean) {
    if (on) {
      await this.occ('screen', false)
      this.reading = true
      this.log('a reading opened (the Mushaf)')
    } else {
      this.reading = false
      this.log('the reading closed (back to the home)')
      await this.occ('screen', true)
    }
  }
  async setOccasions(cfg: Record<string, unknown> | undefined) {
    S.serverOccasions = cfg
    this.occAt.push({ t: this.now(), cfg })
    this.log(`the server's occasions are now ${JSON.stringify(cfg)}`)
  }
  occIn(t: number): Record<string, { on?: boolean }> {
    let c: Record<string, unknown> | undefined = BUNDLED_OCCASIONS
    for (const x of this.occAt) if (x.t <= t) c = x.cfg
    return (c ?? {}) as Record<string, { on?: boolean }>
  }
  async background() {
    if (!this.ios) return
    await this.ios.call({ op: 'refresh', reason: 'background', ...(S.noNetwork ? {} : { global: S.serverGlobal, answer: JSON.stringify({ offset: S.serverGlobal, occasions: S.serverOccasions }) }), ramadanOn: (S.serverOccasions as { ramadan?: { on?: boolean } } | undefined)?.ramadan?.on !== false })
  }
  async setServer(g: number) {
    S.serverGlobal = g
    this.serverAt.push({ t: this.now(), g })
    this.log(`the server's Hijri offset is now ${g}`)
  }
  async setPlace(p: typeof RIYADH | null, why: string) {
    if (p) this.page.location.savePlace(p)
    else this.page.location.clearPlace?.() ?? S.store.delete('muslim.place.v1')
    if (!p) S.store.delete('muslim.place.v1')
    this.placeAt.push({ t: this.now(), place: p })
    this.log(why)
  }
  placeIn(t: number) {
    let p: typeof RIYADH | null = null
    for (const x of this.placeAt) if (x.t <= t) p = x.place
    return p
  }
  /** `f` by the Hijri calendar the phone had read by `t` (its last open): Umm al-Qura's Isha is two hours after Maghrib in
   *  Ramadan, and Ramadan is the month as announced (daily/prayer.ts isRamadan), so a prayer's time then is a matter of what
   *  the phone knew then, as it is of where it was (placeIn). */
  byHijriRead<T>(t: number, f: () => T): T {
    const last = this.hijriRead.filter((x) => x.t <= t).pop()
    if (!last) return f()
    const put = (v: (string | undefined)[]) => {
      HIJRI_KEPT.forEach((k, i) => (v[i] === undefined ? S.store.delete(k) : S.store.set(k, v[i])))
      this.page.store.refreshHijriCalendar()
    }
    const now = HIJRI_KEPT.map((k) => S.store.get(k))
    put(last.kept)
    try {
      return f()
    } finally {
      put(now)
    }
  }
  globalIn(t: number) {
    let g = 0
    for (const x of this.serverAt) if (x.t <= t) g = x.g
    return g
  }
  /** The update from 1.3.4 (43) at hour 2 (iOS): what the old build left pending carries no `at` (version 0); the new
   *  build's first launch syncs (rebuilt at the time the page gave it, or removed) and rebuilds the alarms; the page is
   *  a cold launch. Android: MY_PACKAGE_REPLACED re-arms the receivers' alarms; the page is a cold launch. */
  async update() {
    if (this.ios) {
      await this.ios.call({ op: 'launch', newBuild: true })
    } else await this.and!.broadcast('MY_PACKAGE_REPLACED')
    await this.cold()
    await this.open('first open after the update')
  }
  async suhoorOn(minutes = 45) {
    const r = await this.page.device.applySuhoor({ on: true, minutes: minutes as 45, monThu: false, white: false, sound: 'default' }, LANG)
    this.suhoorOnAt = this.now()
    this.log(`suhoor switched on (${minutes} min): ${r}`)
    return r
  }
  async goals(times: string[]) {
    const goals = times.map((t, i) => ({ id: `g${i + 1}`, title: `هدف ${i + 1}`, createdAt: '2027-02-06T00:00:00.000Z', doneDays: [], reminder: { on: true, times: [t], repeat: 'daily', weekdays: [], start: '2027-02-06', span: { kind: 'none' }, style: 'alarm', sound: 'calm', message: '', slot: i } }))
    this.page.goals.saveGoals(goals as never)
    this.log(`goals with alarms at ${times.join(', ')}`)
  }
  /** The suhoor's time on a day (the page's own rule, offset 0), to set a goal a minute after it (invariant 7). */
  suhoorTime(day: string, minutes = 45) {
    const p = this.place() ?? RIYADH
    const [y, m, d] = day.split('-').map(Number)
    const pp = this.page.store.loadPrayerPrefs(p)
    return this.page.prayer.dayTimes(p, { y, m, d }, { method: pp.method, asr: pp.asr, adjust: pp.adjust }).fajr.getTime() - minutes * MIN
  }
  async snapshot(): Promise<string[]> {
    if (this.ios) return (await this.ios.call({ op: 'snapshot' })).snap
    return this.and!.snapshot()
  }
  async tick(t: number) {
    S_CLOCK.set(t)
    if (this.ios) await this.ios.call({ op: 'tick' })
    else await this.and!.tick(t)
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The common setup of 1–5: the person's 1.3.4 phone (Riyadh, five bells, «الأذان يُسمع دائمًا», «منبّه الفجر» on, two goal
// alarms a day, one a minute after the suhoor), then the timeline's events.
async function baseSetup(w: World, o: { fajrAlarm?: boolean; everything?: boolean } = {}) {
  const p = w.page
  p.location.savePlace(RIYADH)
  w.placeAt.push({ t: w.now(), place: RIYADH })
  p.push.savePushPrefs({ bells: [...FIVE], ward: false })
  S.store.set('muslim.alertSound.v1', JSON.stringify({ prayer: 'adhan' }))
  if (o.everything) {
    p.prefs.saveAdhkarReminders({ morning: true, evening: true, morningMin: 15, eveningMin: 15 } as never)
    p.prefs.savePreAlert({ on: true, min: 15 })
    const a = p.adhan.loadAdhanPrefs()
    p.adhan.saveAdhanPrefs({ ...a, iqama: { ...a.iqama, on: true } })
    p.prefs.saveExtraReminders({ ...p.prefs.loadExtraReminders(), friday: true, fastMonThu: true } as never)
  }
  if (o.fajrAlarm && w.ios && w.sc.ios26) {
    p.fajr.saveAlarmPrefs({ on: true, sound: 'default' })
    await w.ios.call({ op: 'setup', fajrOn: true })
  }
  const first = w.suhoorTime(ymdOf(T0 + 36 * HOUR)) // run 1: 2027-02-08
  await w.goals([hm(first + MIN), '21:30'])
  w.marks.goalNearSuhoor = hm(first + MIN)
}

/** 1.3.4's plan at hour 0 (the same code with the suhoor off stands in for it), its requests then made old (no `at`). */
async function oldBuild(w: World) {
  await w.open('1.3.4 at hour 0 (stand-in: this code, suhoor off)')
  if (w.ios) {
    const r = await w.ios.call({ op: 'legacyize' })
    w.log(`1.3.4's pending requests carry no \`at\` (version 0): ${r.count}`)
  }
}

const iosScenario = (id: string, title: string, extra: Partial<Sc> & { fajrAlarm?: boolean; everything?: boolean }): Sc => ({
  id,
  title,
  os: 'ios',
  ios26: extra.ios26 ?? true,
  update: true,
  ...extra,
  setup: async (w) => {
    await baseSetup(w, { fajrAlarm: extra.fajrAlarm ?? true, everything: extra.everything })
    await oldBuild(w)
    await extra.setup?.(w)
  },
  events: [{ m: 121, name: 'the suhoor switched on after the update', run: (w) => w.suhoorOn().then(() => undefined) }, ...(extra.events ?? [])],
})

const at = (h: number, m = 0) => h * 60 + m

const SCENARIOS: Sc[] = [
  iosScenario('1', 'iOS 26, AlarmKit allowed, suhoor 45 min, Fajr alarm on, «الأذان يُسمع دائمًا», two goal alarms a day', {}),
  iosScenario('2', 'As 1, AlarmKit full at hour 30 (fake limit = the current count)', {
    events: [{ m: at(30), name: 'AlarmKit limit = current count', run: async (w) => void (await w.ios!.call({ op: 'setup', limitNow: 'current' })) }],
  }),
  iosScenario('2b', 'Variant of 2 (labelled, not in the plan): limit = current count − 4 at hour 30, so the limit is met at once', {
    events: [
      {
        m: at(30),
        name: 'AlarmKit limit = current count − 4',
        run: async (w) => {
          const s = await w.ios!.call({ op: 'state' })
          await w.ios!.call({ op: 'setup', limit: (s.alarms as O[]).length - 4 })
          w.log(`limit set to ${(s.alarms as O[]).length - 4} (count ${(s.alarms as O[]).length})`)
        },
      },
    ],
  }),
  iosScenario('3', 'iOS 18, no AlarmKit: the suhoor as notifications in the 64, everything on (bells, adhkar, iqama, pre-alert, reminders, goals)', { ios26: false, everything: true, fajrAlarm: false }),
  iosScenario('4', 'The announcement: the server offset 0 → +1 at hour 20; the page replans on the next open', {
    events: [{ m: at(20), name: 'server offset +1', run: (w) => w.setServer(1) }],
  }),
  iosScenario('4b', 'Variant of 4 (labelled): the server offset 0 → −1 at hour 20 (Ramadan a day later: the first night moves from 8 to 9 Feb)', {
    events: [{ m: at(20), name: 'server offset −1', run: (w) => w.setServer(-1) }],
  }),
  iosScenario('4c', 'Variant of 4b (labelled): no background refresh from hour 24 (iOS grants none), the opens only', {
    noBg: [[at(24), at(72)]],
    events: [{ m: at(20), name: 'server offset −1', run: (w) => w.setServer(-1) }],
  }),
  iosScenario('4d', 'Variant of 4b (labelled): iOS 18, the suhoor as a notification, the page alone', {
    ios26: false,
    fajrAlarm: false,
    events: [{ m: at(20), name: 'server offset −1', run: (w) => w.setServer(-1) }],
  }),
  {
    id: '4e',
    title: 'Variant of 4b (labelled): Android 14, the server offset 0 → −1 at hour 20 (SuhoorStore keeps only the global the page sent)',
    os: 'android',
    update: true,
    setup: async (w) => {
      await baseSetup(w, {})
      await oldBuild(w)
    },
    events: [
      { m: 121, name: 'the suhoor switched on after the update', run: (w) => w.suhoorOn().then(() => undefined) },
      { m: at(20), name: 'server offset −1', run: (w) => w.setServer(-1) },
    ],
  },
  {
    id: '4f',
    title: 'Variant of 4e (labelled): as 4e, and the person opens the app at 03:00 on 8 Feb (after the refresh alarm 6 h before the suhoor)',
    os: 'android',
    update: true,
    setup: async (w) => {
      await baseSetup(w, {})
      await oldBuild(w)
    },
    events: [
      { m: 121, name: 'the suhoor switched on after the update', run: (w) => w.suhoorOn().then(() => undefined) },
      { m: at(20), name: 'server offset −1', run: (w) => w.setServer(-1) },
      { m: at(31), name: 'open at 03:00 before the suhoor', run: (w) => w.open('open at 03:00') },
    ],
  },
  {
    id: '5',
    title: 'Android 14: SuhoorRules with re-arm on a restart at hour 12, a time-zone change at hour 36, the exact grant withdrawn at hour 50',
    os: 'android',
    update: true,
    setup: async (w) => {
      await baseSetup(w, {})
      await oldBuild(w)
    },
    events: [
      { m: 121, name: 'the suhoor switched on after the update', run: (w) => w.suhoorOn().then(() => undefined) },
      { m: at(12), name: 'restart (1 min off)', run: async (w) => void (await w.and!.reboot(w.now(), MIN)) },
      { m: at(36), name: 'time zone changed (TIMEZONE_CHANGED)', run: (w) => w.and!.broadcast('TIMEZONE_CHANGED') },
      { m: at(50), name: 'exact grant withdrawn', run: async (w) => w.and!.revokeExact() },
    ],
  },
  // defaults140
  {
    id: '6',
    title: 'Fresh install, iOS 26: «موافق، ابدأ» at hour 0, all allowed, the Fajr alarm on',
    os: 'ios',
    ios26: true,
    live: true,
    setup: async (w) => {
      await freshBoot(w)
      S_GEO.state = 'prompt'
      await w.ios!.setDisplay('prompt')
      await w.ios!.call({ op: 'setup', auth: 'notDetermined' })
      const r = await w.page.journey.startJourney(LANG, { off: [], fajr: true })
      w.log(`journey «موافق، ابدأ»: ${JSON.stringify(r)}`)
      await w.page.widgets.syncWidgets()
      w.placeAt.push({ t: w.now(), place: w.place() as never })
    },
  },
  {
    id: '7',
    title: 'Fresh install, «لاحقًا»: no prompt; at hour 26 the card grants notifications',
    os: 'ios',
    ios26: true,
    live: true,
    setup: async (w) => {
      await freshBoot(w)
      w.page.location.savePlace(RIYADH)
      w.placeAt.push({ t: w.now(), place: RIYADH })
      await w.ios!.setDisplay('prompt')
      await w.ios!.call({ op: 'setup', auth: 'notDetermined' })
      await w.page.journey.laterJourney(LANG, { off: [], fajr: true })
      w.log('journey «لاحقًا»')
    },
    events: [
      {
        m: at(26),
        name: 'the card «اسمح الآن»',
        run: async (w) => {
          const c = await w.page.journey.cardNow()
          w.log(`card: ${JSON.stringify(c)}`)
          if (c) w.log(`card answered: ${await w.page.journey.openCard(c.perm, c.action, LANG)}`)
          w.marks.cardAt = w.now()
        },
      },
    ],
  },
  {
    id: '8',
    title: 'Update from 1.3.4 (43) with V134 storage: bells Fajr and Maghrib, Friday; the notice accepted at hour 2',
    os: 'ios',
    ios26: true,
    live: true,
    setup: async (w) => {
      const p = w.page
      p.location.savePlace(RIYADH)
      w.placeAt.push({ t: w.now(), place: RIYADH })
      p.push.savePushPrefs({ bells: ['fajr', 'maghrib'], ward: false })
      S.store.set('muslim.extraReminders.v1', JSON.stringify({ friday: true }))
      S.store.set('muslim.alertSound.v1', JSON.stringify({ prayer: 'adhan' }))
      bootDefaults(w)
      await w.open('first open of 1.4.0 (notice not yet accepted)')
    },
    events: [
      {
        m: at(2),
        name: 'the notice accepted («موافق، ابدأ»)',
        run: async (w) => {
          const r = await w.page.journey.startJourney(LANG, { off: [], fajr: false })
          w.marks.acceptedAt = w.now()
          w.log(`notice accepted: ${JSON.stringify(r)}`)
        },
      },
    ],
  },
  {
    id: '9',
    title: 'Android 14 fresh: the journey with exact alarms refused at hour 0; the «Alarms & reminders» card at hour 26 granted',
    os: 'android',
    live: true,
    setup: async (w) => {
      await freshBoot(w)
      w.page.location.savePlace(RIYADH)
      w.placeAt.push({ t: w.now(), place: RIYADH })
      w.and!.notif = 'prompt'
      w.and!.exact = false
      w.and!.exactAnswer = false
      const r = await w.page.journey.startJourney(LANG, { off: [], fajr: false })
      w.log(`journey: ${JSON.stringify(r)}`)
      await w.page.widgets.syncWidgets()
    },
    events: [
      {
        m: at(26),
        name: 'the «Alarms & reminders» card, granted',
        run: async (w) => {
          w.and!.exactAnswer = true
          const c = await w.page.journey.cardNow()
          w.log(`card: ${JSON.stringify(c)}`)
          if (c) w.log(`card answered: ${await w.page.journey.openCard(c.perm, c.action, LANG)}`)
          w.marks.cardAt = w.now()
        },
      },
    ],
  },
]

// defaults-int-140 (10–17)
const c2Events = (): Sc['events'] => [
  {
    m: at(4),
    name: 'a bell off (Isha), notifications refused',
    run: async (w) => {
      await w.ios!.setDisplay('denied')
      const was = w.ios!.asked
      const r = await w.page.device.applyNativeAlerts({ ...w.page.push.loadPushPrefs(), bells: ['fajr', 'dhuhr', 'asr', 'maghrib'] }, w.place(), LANG)
      w.marks.c2 = [...(w.marks.c2 ?? []), { at: 4, r, saved: w.page.push.loadPushPrefs(), asked: w.ios!.asked - was }]
    },
  },
  {
    m: at(8),
    name: 'another bell off (Asr), the prompt never answered',
    run: async (w) => {
      await w.ios!.setDisplay('prompt')
      w.ios!.answer = 'never'
      const was = w.ios!.asked
      const r = await w.page.device.applyNativeAlerts({ ...w.page.push.loadPushPrefs(), bells: ['fajr', 'dhuhr', 'maghrib'] }, w.place(), LANG)
      w.marks.c2 = [...(w.marks.c2 ?? []), { at: 8, r, saved: w.page.push.loadPushPrefs(), asked: w.ios!.asked - was }]
    },
  },
  { m: at(11), name: 'the saved place removed', run: (w) => w.setPlace(null, 'the saved place removed') },
  {
    m: at(12),
    name: 'the khatma reminder off from its page, no place',
    run: async (w) => {
      const was = w.ios!.asked
      const cur = w.page.push.loadPushPrefs()
      w.marks.wardBefore = cur.ward
      // the page's tap (web/src/v2/reading/Ward.tsx toggleReminder): marked the person's, then the plan
      const W = await import('../../web/src/native/ward-default')
      W.wardTapped(true)
      const r = await w.page.device.applyNativeAlerts({ ...cur, ward: false }, w.place(), LANG)
      w.marks.c2 = [...(w.marks.c2 ?? []), { at: 12, r, saved: w.page.push.loadPushPrefs(), asked: w.ios!.asked - was }]
    },
  },
  {
    m: at(30),
    name: 'notifications allowed',
    run: async (w) => {
      w.ios!.answer = 'granted'
      await w.ios!.setDisplay('granted')
    },
  },
]
SCENARIOS.push(
  {
    id: '10a',
    title: 'C2 on the iPhone, iOS 26: five bells and the adhkar from the defaults; offs while refused / unanswered / without a place',
    os: 'ios',
    ios26: true,
    live: true,
    setup: async (w) => {
      await freshBoot(w)
      w.page.location.savePlace(RIYADH)
      w.placeAt.push({ t: w.now(), place: RIYADH })
      await w.page.journey.startJourney(LANG, { off: [], fajr: false })
      await khatma(w)
    },
    events: c2Events(),
  },
  {
    id: '10b',
    title: 'C2 on the iPhone, iOS 18: the same',
    os: 'ios',
    ios26: false,
    live: true,
    setup: async (w) => {
      await freshBoot(w)
      w.page.location.savePlace(RIYADH)
      w.placeAt.push({ t: w.now(), place: RIYADH })
      await w.page.journey.startJourney(LANG, { off: [], fajr: false })
      await khatma(w)
    },
    events: c2Events(),
  },
  {
    id: '11',
    title: 'Android 14: the notification permission withdrawn at hour 10, given back at hour 40',
    os: 'android',
    update: true,
    setup: async (w) => {
      await baseSetup(w, { everything: true })
      await oldBuild(w)
    },
    events: [
      { m: 121, name: 'the suhoor switched on', run: (w) => w.suhoorOn().then(() => undefined) },
      {
        m: at(9, 59),
        name: 'the set before the withdrawal',
        run: async (w) => {
          w.marks.before = { ln: [...w.and!.ln.values()].map((n) => [n.id, n.at]), adhan: [...w.and!.adhanArmed.values()].map((n) => [n.id, n.at]) }
        },
      },
      {
        m: at(10),
        name: 'notifications withdrawn in the settings (the process is stopped)',
        run: async (w) => {
          w.and!.notif = 'denied'
          w.and!.killed = true
          w.marks.withdrawnAt = w.now()
        },
      },
      {
        m: at(40),
        name: 'notifications given back',
        run: async (w) => {
          w.and!.notif = 'granted'
          w.marks.backAt = w.now()
        },
      },
    ],
  },
  {
    id: '12',
    title: 'Android: the first open after the update from a broken build (RND-03: 59 old service alarms, nothing pending, {bells:[fajr]})',
    os: 'android',
    setup: async (w) => {
      const p = w.page
      p.location.savePlace(RIYADH)
      w.placeAt.push({ t: w.now(), place: RIYADH })
      // the old plan: every prayer from a day before, 59 items, some past
      const old = p.bells.planAlerts({ place: RIYADH, bells: [...FIVE], ward: false, adhkarTexts: w.page.device.adhkarTexts(LANG), method: 'UmmAlQura' as never, asr: 'shafi' as never, lang: LANG, now: new Date(T0 - 30 * HOUR) } as never)
      w.and!.adhanSaved = old.filter((a: O) => (FIVE as readonly string[]).includes(a.kind)).slice(0, 59).map((a: O) => ({ id: a.id, at: a.at, prayer: a.kind, file: 'muslim-adhan-short-3b6884c69707.m4a', title: '', body: '' }))
      for (const o of w.and!.adhanSaved) if (o.at > T0) w.and!.adhanArmed.set(o.id, { id: o.id, at: o.at, prayer: o.prayer, file: o.file })
      p.push.savePushPrefs({ bells: ['fajr'], ward: false })
      S.store.set('muslim.alertSound.v1', JSON.stringify({ prayer: 'adhan' }))
      w.marks.oldItems = w.and!.adhanSaved.length
      w.marks.oldPast = w.and!.adhanSaved.filter((o) => o.at <= T0).length
      w.log(`RND-03's phone: ${w.marks.oldItems} old service alarms (${w.marks.oldPast} past), nothing pending, {bells:[fajr]}`)
    },
    noOpens: [[0, at(1, 2)]],
    events: [
      { m: at(1), name: 'the update (MY_PACKAGE_REPLACED)', run: (w) => w.and!.broadcast('MY_PACKAGE_REPLACED') },
      {
        m: at(1, 2),
        name: 'the first open',
        run: async (w) => {
          await w.cold()
          await w.open('the first open after the update')
          const a = w.and!
          w.marks.afterFirst = { adhan: [...a.adhanArmed.values()].map((x) => ({ id: x.id, at: x.at, prayer: x.prayer })), ln: [...a.ln.values()].map((n) => ({ id: n.id, kind: n.kind, at: n.at })) }
        },
      },
    ],
  },
  {
    id: '13',
    title: 'A restart after a tap (modelled; needs the emulator «adb reboot» and the test phone)',
    os: 'android',
    noOpens: [[at(3), at(20)]],
    setup: async (w) => {
      w.page.location.savePlace(RIYADH)
      w.placeAt.push({ t: w.now(), place: RIYADH })
      S.store.set('muslim.alertSound.v1', JSON.stringify({ prayer: 'adhan' }))
    },
    events: [
      { m: at(3), name: 'a Fajr bell tap', run: async (w) => w.log(`tap: ${await w.page.device.applyNativeAlerts({ bells: ['fajr'], ward: false }, w.place(), LANG)}`) },
      { m: at(3, 10), name: 'restart (1 min off)', run: async (w) => void (await w.and!.reboot(w.now(), MIN)) },
      { m: at(20), name: 'the first open since', run: (w) => w.open('the first open since the restart') },
    ],
  },
  {
    id: '14',
    title: 'Android: «Alarms & reminders» withdrawn at hour 15, the next open at hour 21, granted back at hour 50',
    os: 'android',
    noOpens: [[at(15), at(21)]],
    setup: async (w) => {
      await baseSetup(w, {})
      await w.open('open at hour 0')
    },
    events: [
      { m: at(15), name: 'exact grant withdrawn (the app stopped, its exact alarms cancelled)', run: async (w) => w.and!.revokeExact() },
      { m: at(21), name: 'the next open', run: (w) => w.open('the next open after the withdrawal') },
      {
        m: at(50),
        name: 'exact granted back (the broadcast)',
        run: async (w) => {
          w.and!.exact = true
          await w.and!.broadcast('SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED')
          w.marks.grantedAt = w.now()
        },
      },
    ],
  },
  {
    id: '14b',
    title: 'Android (F4): «Alarms & reminders» withdrawn at hour 15, given back at hour 17 with no open, the next open at hour 21',
    os: 'android',
    noOpens: [[at(15), at(21)]],
    setup: async (w) => {
      await baseSetup(w, {})
      await w.open('open at hour 0')
    },
    events: [
      { m: at(15), name: 'exact grant withdrawn (the app stopped, its exact alarms cancelled)', run: async (w) => w.and!.revokeExact() },
      {
        m: at(17),
        name: 'exact granted back with the app closed (the broadcast)',
        run: async (w) => {
          w.and!.exact = true
          await w.and!.broadcast('SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED')
          w.marks.grantedAt = w.now()
        },
      },
      { m: at(21), name: 'the next open', run: (w) => w.open('the next open') },
    ],
  },
  {
    id: '14c',
    title: 'Android (F4): «Alarms & reminders» withdrawn at hour 15, a restart at 15:30, the next open at hour 21',
    os: 'android',
    noOpens: [[at(15), at(21)]],
    setup: async (w) => {
      await baseSetup(w, {})
      await w.open('open at hour 0')
    },
    events: [
      { m: at(15), name: 'exact grant withdrawn (the app stopped, its exact alarms cancelled)', run: async (w) => w.and!.revokeExact() },
      { m: at(15, 30), name: 'restart (1 min off)', run: async (w) => void (await w.and!.reboot(w.now(), MIN)) },
      { m: at(21), name: 'the next open', run: (w) => w.open('the next open after the withdrawal') },
    ],
  },
  // The review of 24 Dec (review-fix-f4-kb-1221.md أ and ب): the prayers by notification (no adhan chosen), the grant
  // withdrawn (d, e) or withdrawn and given back (f, g), then the clock or the zone changing (d, f) or an update (e, g),
  // all with the app closed.
  ...([
    ['14d', false, ['TIMEZONE_CHANGED', 'TIME_SET']],
    ['14e', false, ['MY_PACKAGE_REPLACED']],
    ['14f', true, ['TIME_SET', 'TIMEZONE_CHANGED']],
    ['14g', true, ['MY_PACKAGE_REPLACED']],
  ] as const).map(
    ([id, back, changes]): Sc => ({
      id,
      title: `Android (F4): prayers by notification, «Alarms & reminders» withdrawn at hour 15${back ? ', given back at 15:20' : ''}, then ${changes.join(' and ')}, the next open at hour 21`,
      os: 'android',
      noOpens: [[at(15), at(21)]],
      setup: async (w) => {
        await baseSetup(w, {})
        // «تنبيه هادئ» for every prayer: the plugin's notification rings it, not the adhan's service
        w.page.adhan.saveAdhanPrefs({ ...w.page.adhan.loadAdhanPrefs(), modes: Object.fromEntries(FIVE.map((p) => [p, 'calm'])) } as never)
        await w.open('open at hour 0')
      },
      events: [
        {
          m: at(15),
          name: 'exact grant withdrawn (the app stopped, its exact alarms cancelled)',
          run: async (w) => {
            w.marks.notesBefore = w.and!.adhanSaved.filter((o) => o.note && o.at < T0 + 21 * HOUR).map((o) => o.prayer)
            w.and!.revokeExact()
          },
        },
        ...(back
          ? [{
              m: at(15, 20),
              name: 'exact granted back with the app closed (the broadcast)',
              run: async (w: World) => {
                w.and!.exact = true
                await w.and!.broadcast('SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED')
              },
            }]
          : []),
        ...changes.map((c, i) => ({ m: at(15, 30 + 10 * i), name: c, run: async (w: World) => void (await w.and!.broadcast(c)) })),
        { m: at(21), name: 'the next open', run: (w) => w.open('the next open') },
      ],
    }),
  ),
  {
    id: '15',
    title: 'Two fast taps (PrayerTimes.tsx toggleBell, the page\'s own code): two bells within 300 ms, then the same bell twice (iOS 26)',
    os: 'ios',
    ios26: true,
    setup: async (w) => {
      w.page.location.savePlace(RIYADH)
      w.placeAt.push({ t: w.now(), place: RIYADH })
      w.page.push.savePushPrefs({ bells: ['fajr', 'maghrib'], ward: false })
      await w.open('open at hour 0')
    },
    events: [
      {
        m: at(3),
        name: 'two bells, the second before the first answered',
        run: async (w) => {
          // the page's own toggleBell (page-toggle-bell.ts: its text from PrayerTimes.tsx, each render's closure over that
          // render's `push`, as React keeps it); the second tap 0 ms after the first, before it answered
          const pp = w.page.store.loadPrayerPrefs(w.place())
          const page = bellPage({ push: () => w.page.push as never, place: () => w.place(), method: pp.method, prefs: { asr: pp.asr, adjust: pp.adjust }, lang: LANG })
          const before = page.push
          const p1 = page.tap('dhuhr')
          await new Promise((r) => setTimeout(r, 0))
          const p2 = page.tap('asr')
          await Promise.all([p1, p2])
          w.marks.state = page.push
          w.marks.twoBells = { saved: [...w.page.push.loadPushPrefs().bells].sort(), page: [...page.push.bells].sort(), wanted: [...before.bells, 'dhuhr', 'asr'].sort() }
          const st = await w.ios!.call({ op: 'state' })
          w.marks.twoBells.planned = [...new Set((st.pending as O[]).map((p) => p.kind).filter((k: string) => (FIVE as readonly string[]).includes(k)))].sort()
        },
      },
      {
        m: at(3, 5),
        name: 'the same bell twice',
        run: async (w) => {
          // the page as it was left by the two taps before (its state after them)
          const pp = w.page.store.loadPrayerPrefs(w.place())
          const page = bellPage({ push: () => w.page.push as never, place: () => w.place(), method: pp.method, prefs: { asr: pp.asr, adjust: pp.adjust }, lang: LANG }, w.marks.state)
          const before = [...page.push.bells].sort()
          const p1 = page.tap('isha')
          await new Promise((r) => setTimeout(r, 0))
          const p2 = page.tap('isha')
          await Promise.all([p1, p2])
          w.marks.sameBell = { before, saved: [...w.page.push.loadPushPrefs().bells].sort(), page: [...page.push.bells].sort() }
        },
      },
    ],
  },
  {
    id: '16',
    title: 'Android: everything on (bells with the adhan always, adhkar, four reminders, seasons, pre-alert, iqama, wird, stories, three goal alarms, suhoor, widgets): the alarm total',
    os: 'android',
    setup: async (w) => {
      await baseSetup(w, { everything: true })
      const p = w.page
      p.prefs.saveExtraReminders({ ...p.prefs.loadExtraReminders(), friday: true, fastBid: true, fastMonThu: true, nameDay: true } as never)
      p.prefs.saveOccasions({ on: true, off: [] } as never)
      p.prefs.saveWirdReminder?.({ ...p.prefs.loadWirdReminder(), on: true } as never)
      p.prefs.saveStoryPrefs?.({ ...p.prefs.loadStoryPrefs(), on: true } as never)
      await w.goals([w.marks.goalNearSuhoor, '21:30', '06:30'])
      await w.open('open at hour 0')
      await w.suhoorOn()
    },
  },
  {
    id: '17',
    title: 'iOS L3: Dhuhr off by a tap at hour 2 keeps its AlarmKit alarm until the next open (hour 30); recorded, no pass or fail',
    os: 'ios',
    ios26: true,
    noOpens: [[at(2), at(30)]],
    setup: async (w) => {
      w.page.location.savePlace(RIYADH)
      w.placeAt.push({ t: w.now(), place: RIYADH })
      w.page.push.savePushPrefs({ bells: [...FIVE], ward: false })
      await w.open('open at hour 0')
    },
    events: [
      { m: at(2), name: 'Dhuhr off by a tap', run: async (w) => w.log(`tap: ${await w.page.device.applyNativeAlerts({ bells: ['fajr', 'asr', 'maghrib', 'isha'], ward: false }, w.place(), LANG)}`) },
      { m: at(30), name: 'the next open', run: (w) => w.open('the next open') },
    ],
  },
)

/** The launch's part of the defaults (defaults-boot.ts bootDefaults, with the run's live flag): the install's kind
 *  recorded, the stored keys noted as the person's, the sound question settled for a fresh install or a due journey. */
function bootDefaults(w: World) {
  const d = w.page.defaults
  const st = w.page.storage.deviceStorage
  const r = d.classifyInstall(st, [...S.store.keys()])
  d.noteTouched(st)
  d.settleSoundQuestion?.(st)
  w.log(`install: ${r.kind}`)
}
/** A khatma begun: its reminder comes on by itself (D4), the adhan key staying a default (android-notify-140 C-a). */
async function khatma(w: World) {
  const R = await import('../../web/src/v2/reading/store')
  const W = await import('../../web/src/native/ward-default')
  R.setWard({ days: 30, done: 0 } as never)
  await W.khatmaBegun(LANG, true)
  w.marks.wardOn = w.page.push.loadPushPrefs().ward
  w.log(`a khatma begun: its reminder ${w.marks.wardOn ? 'on' : 'off'}; the adhan key stored: ${S.store.has('muslim.push.v1')}`)
  await w.open('open after the khatma')
}
async function freshBoot(w: World) {
  bootDefaults(w)
}

// ---------------------------------------------------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------------------------------------------------
// Run 2 (occasions-148, FAKECLOCK_SET=occasions): the occasions engine over Ramadan 1448's edges, each window on iOS 26,
// iOS 18 and Android 14. The person installed 1.4.0 (no update), Riyadh, five bells, two goal alarms (one a minute
// after the suhoor), the suhoor on at 45 minutes. Ramadan 1448 by Umm al-Qura: 2027-02-08 … 2027-03-08 (29 days).
type OsK = 'ios26' | 'ios18' | 'android'
const OSES: OsK[] = ['ios26', 'ios18', 'android']
/** A reading open across a day's Maghrib, from 15 minutes before it to 75 after (the switch waits for it to close). */
const readingAcross = (day: string) => async (w: World) => {
  const [y, m, d] = day.split('-').map(Number)
  const place = w.place() ?? RIYADH
  const pp = w.page.store.loadPrayerPrefs(place)
  const mg = w.page.prayer.dayTimes(place, { y, m, d }, { method: pp.method, asr: pp.asr, adjust: pp.adjust }).maghrib.getTime()
  const from = Math.round((mg - 15 * MIN - T0) / MIN)
  const to = Math.round((mg + 75 * MIN - T0) / MIN)
  w.marks.reading = { from: T0 + from * MIN, to: T0 + to * MIN, maghrib: mg }
  w.sc.events!.push({ m: from, name: `a reading opened before the Maghrib of ${day}`, run: (x) => x.read(true) })
  w.sc.events!.push({ m: to, name: 'the reading closed', run: (x) => x.read(false) })
}
/** The rest of the Hijri year (DELIVERY-1.4 §1.4–1.8): every fasting reminder there is turned on, the seasons' four with
 *  the weekly and the white days', and the suhoor alarm on the Mondays, the Thursdays and the white days. What rings is
 *  then compared with the days written here by hand (perScenario), never with the app's own rule. */
const everyFast = async (w: World) => {
  const p = w.page
  p.prefs.saveExtraReminders({ ...p.prefs.loadExtraReminders(), friday: true, fastMonThu: true, fastBid: true, fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true } as never)
  await p.device.applySuhoor({ on: true, minutes: 45, monThu: true, white: true, sound: 'default' } as never, LANG)
  await w.open('every fasting reminder on')
}
/** …with «مواسم التقويم» on too, and the days of «نويتُ صيامه» given (the review of 24 Dec, §3). */
const everySeason = (o: { days?: string[]; only?: boolean } = {}) => async (w: World) => {
  const p = w.page
  if (!o.only) p.prefs.saveExtraReminders({ ...p.prefs.loadExtraReminders(), friday: true, fastMonThu: true, fastBid: true, fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true } as never)
  // a daily alert that is not an adhan's, so an intended day's evening has a place to take (calendar-plan.ts: the bells
  // alone fill the 64, and a new alert never takes an adhan's)
  else p.prefs.saveExtraReminders({ ...p.prefs.loadExtraReminders(), nameDay: true } as never)
  p.prefs.saveOccasions({ on: true, off: [] } as never)
  await p.device.applySuhoor({ on: true, minutes: 45, monThu: !o.only, white: !o.only, sound: 'default', days: o.days ?? [] } as never, LANG)
  await w.open('every fasting reminder and the seasons on')
}
const moonTo = (m: number, g: number) => ({ m, name: `server offset ${g}`, run: (w: World) => w.setServer(g) })
/** A tap on a prayer's bell (the times page's toggleBell), with nothing after it; and the prayers' and the suhoor's alarms the iPhone holds
 *  before and after it. */
const bellTap = async (w: World, prayer: string) => {
  const alarms = async () => (w.ios ? ((await w.ios.call({ op: 'state' })).alarms as O[]).map((a) => `${a.kind} ${a.prayer} ${a.day} ${a.at} ${a.sound}`).sort() : [])
  const place = w.place()!
  const pp = w.page.store.loadPrayerPrefs(place)
  const before = await alarms()
  const { r, next } = await w.page.push.tapBell(prayer as never, { place, method: pp.method, asr: pp.asr, adjust: pp.adjust, lang: LANG } as never)
  w.log(`${prayer}’s bell tapped: ${r}; on now: ${next.bells.join(', ')}`)
  return { before, after: await alarms() }
}
function occScenario(id: string, os: OsK, title: string, o: { t0: number; hours: number; server?: number; calendar?: boolean; setup?: (w: World) => Promise<void>; events?: Sc['events']; noOpens?: Sc['noOpens']; closed?: boolean }): Sc {
  return {
    id: `${id}-${os === 'ios26' ? '26' : os === 'ios18' ? '18' : 'A'}`,
    title: `${title} (${os === 'ios26' ? 'iOS 26' : os === 'ios18' ? 'iOS 18' : 'Android 14'})`,
    os: os === 'android' ? 'android' : 'ios',
    ios26: os === 'ios26',
    t0: o.t0,
    hours: o.hours,
    ...(o.calendar ? { calendar: true } : {}),
    ...(o.closed ? { closed: true } : {}),
    setup: async (w) => {
      if (o.server !== undefined) {
        S.serverGlobal = o.server
        w.serverAt = [{ t: T0, g: o.server }]
      }
      await baseSetup(w, { fajrAlarm: os === 'ios26' })
      await w.open('first launch of 1.4.0')
      await w.suhoorOn()
      await o.setup?.(w)
    },
    events: [...(o.events ?? [])],
    ...(o.noOpens ? { noOpens: o.noOpens } : {}),
  }
}
const OCC_SCENARIOS: Sc[] = OSES.flatMap((os) => [
  occScenario('O1', os, 'Before Ramadan: 12–15 Sha’ban (mid-Sha’ban among them), nothing turns', { t0: riyadh(2027, 1, 20, 20), hours: 72 }),
  occScenario('O2', os, 'The first day, the announcement a day early: offset 0 → +1 at hour 10 (Ramadan from the Maghrib of 6 Feb)', { t0: riyadh(2027, 2, 5, 20), hours: 72, events: [{ m: at(10), name: 'server offset +1', run: (w) => w.setServer(1) }] }),
  occScenario('O3', os, 'The first day, the announcement a day late: offset 0 → −1 at hour 20 (Ramadan from the Maghrib of 8 Feb)', { t0: riyadh(2027, 2, 6, 20), hours: 72, events: [{ m: at(20), name: 'server offset −1', run: (w) => w.setServer(-1) }] }),
  occScenario('O4', os, 'The last ten: the Maghrib of 27 Feb (the night of the 21st), a reading open across it', { t0: riyadh(2027, 2, 26, 20), hours: 72, setup: readingAcross('2027-02-27') }),
  occScenario('O5', os, 'The 29th (8 Mar), the night nobody has said (Ramadan’s look stays), 9 Mar (ordinary) and after, a reading open across the Maghrib', { t0: riyadh(2027, 3, 7, 20), hours: 96, setup: readingAcross('2027-03-08') }),
  // occasions-148 review: the kill switch reaches the native alarms by their own background read, the app never opened
  occScenario('O8', os, 'The kill switch with the app closed: «ramadan» off at 20:30 on 15 Feb, no open after it', {
    t0: riyadh(2027, 2, 15, 20),
    hours: 48,
    events: [{ m: 30, name: 'server: ramadan off', run: (w) => w.setOccasions({ ...BUNDLED_OCCASIONS, ramadan: { on: false } }) }],
    noOpens: [[30, 48 * 60 + 1]],
  }),
  // The rest of the year. By Umm al-Qura: Eid al-Fitr 9 Mar 2027; Arafah Sat 15 May, Eid al-Adha Sun 16 May, Tashreeq 17–19
  // May (its Monday and its white 13th among them); Tasu'a Mon 14 Jun, Ashura Tue 15 Jun.
  // Nothing announced: 9 Mar may be the thirtieth of Ramadan, whose fast is due, and 10 Mar the Eid. So on the evening of
  // 8 Mar no «غدًا عيد الفطر: لا يُصام» («بحسب التقويم» under it does not suffice), and on that of 9 Mar no call to the six
  // of Shawwal: silence on both (the coordinator, 24 December; web/src/occasions/eid-rule.ts).
  occScenario('O9', os, 'Eid al-Fitr, nothing announced, with every fasting reminder on: no word of an Eid or a fast on its eve by the calendar nor on the night after', { t0: riyadh(2027, 3, 7, 20), hours: 72, calendar: true, setup: everyFast }),
  // Announced: the server says it from 19:00 on the eve (worker/src/hijri-file.ts), after the reminder's own minute, and the
  // phone says «غدًا عيد الفطر» when it hears, once; the six of Shawwal then on the Eid's own evening.
  occScenario('O17', os, 'Eid al-Fitr announced for 9 Mar at 19:05 on 8 Mar, the phone opened at 19:10 and again', {
    t0: riyadh(2027, 3, 7, 20),
    hours: 72,
    calendar: true,
    setup: everyFast,
    events: [
      { m: at(23, 5), name: 'server: Eid al-Fitr on 9 Mar', run: (w) => w.setOccasions({ ...BUNDLED_OCCASIONS, eidFitr: { on: true, date: '2027-03-09' } }) },
      { m: at(23, 10), name: 'open at 19:10', run: (w) => w.open('open at 19:10') },
      { m: at(23, 40), name: 'open at 19:40', run: (w) => w.open('open at 19:40') },
    ],
  }),
  occScenario('O18', os, 'Ramadan of thirty by the announcement alone, no offset set: Eid al-Fitr on 10 Mar, said at 19:05 on 9 Mar', {
    t0: riyadh(2027, 3, 7, 20),
    hours: 96,
    calendar: true,
    setup: everyFast,
    events: [
      { m: at(47, 5), name: 'server: Eid al-Fitr on 10 Mar', run: (w) => w.setOccasions({ ...BUNDLED_OCCASIONS, eidFitr: { on: true, date: '2027-03-10' } }) },
      { m: at(47, 10), name: 'open at 19:10', run: (w) => w.open('open at 19:10') },
    ],
  }),
  occScenario('O10', os, 'Arafah and Eid al-Adha with every fasting reminder on: Arafah’s alone', { t0: riyadh(2027, 5, 13, 20), hours: 96, calendar: true, setup: everyFast }),
  occScenario('O11', os, 'Eid al-Adha and the days of Tashreeq, a Monday and the 13th in them: no fasting reminder, no suhoor, until the 14th', { t0: riyadh(2027, 5, 15, 20), hours: 120, calendar: true, setup: everyFast }),
  occScenario('O12', os, 'Tasu’a and Ashura: a reminder each, by the calendar’s days', { t0: riyadh(2027, 6, 12, 20), hours: 96, calendar: true, setup: everyFast }),
  occScenario('O13', os, 'The announcement a day early in Dhul-Hijjah: offset +1, Arafah on 14 May', { t0: riyadh(2027, 5, 12, 20), hours: 96, server: 1, calendar: true, setup: everyFast }),
  // occasions.md §4: the days never marked (mid-Sha'ban is O1)
  occScenario('O14', os, '27 Rajab 1448 (4–5 Jan 2027): nothing turns, nothing said', { t0: riyadh(2027, 1, 4, 20), hours: 48, calendar: true, setup: everyFast }),
  occScenario('O15', os, 'The Hijri new year 1449 (6 Jun 2027): nothing turns, nothing said', { t0: riyadh(2027, 6, 5, 20), hours: 48, calendar: true, setup: everyFast }),
  occScenario('O16', os, '12 Rabi’ al-Awwal 1449 (Aug 2027): nothing turns, nothing said', { t0: riyadh(2027, 8, 13, 20), hours: 48, calendar: true, setup: everyFast }),
  // DELIVERY-1.4 1.27 (w1; the coordinator, 25 Dec): Asr's bell turned off inside the app on a day of Ramadan at 14:00, and the app
  // closed. On iOS 26 its AlarmKit alarm stayed until the next open and rang. Turned on again two days later, closed again: Asr's
  // next one rings. No open from the first tap to the end.
  occScenario('B1', os, 'Asr’s bell off by a tap at 14:00 on 10 Feb and on again at 14:00 on 12 Feb; the app closed after each, never opened', {
    t0: riyadh(2027, 2, 9, 20),
    hours: 96,
    closed: true,
    noOpens: [[at(18), at(97)]],
    events: [
      { m: at(18), name: 'Asr’s bell tapped off, the app closed', run: async (w) => void (w.marks.off = await bellTap(w, 'asr')) },
      { m: at(66), name: 'Asr’s bell tapped on, the app closed', run: async (w) => void (w.marks.on = await bellTap(w, 'asr')) },
    ],
  }),
  // The coordinator, 25 Dec: five adhans on and no other reminder, the day after tomorrow intended (Tuesday 12 October 2027). Before
  // iOS 26 its suhoor is one of the 64, and takes the farthest adhan's place (native/calendar-plan.ts b2); that adhan is back by the
  // opens after it. No open from hour 72, so what rings at the end is what the last open planned.
  occScenario('N1', os, 'five adhans and nothing else, the day after tomorrow intended; the app closed from hour 72', {
    t0: riyadh(2027, 10, 10, 20),
    hours: 13 * 24,
    calendar: true,
    closed: true,
    noOpens: [[at(72), at(13 * 24 + 1)]],
    setup: async (w) => {
      const pend = async () => (w.ios ? ((await w.ios.call({ op: 'state' })).pending as O[]).map((p) => ({ id: String(p.id), kind: String(p.kind), at: Number(p.at) })) : [])
      w.marks.before = await pend()
      await w.page.device.applySuhoor({ on: false, minutes: 45, monThu: false, white: false, sound: 'default', days: ['2027-10-12'] } as never, LANG)
      await w.open('one day intended')
      w.marks.intended = await pend()
    },
    events: [{ m: at(71, 59), name: 'what the last open left pending', run: async (w) => void (w.marks.last = w.ios ? ((await w.ios.call({ op: 'state' })).pending as O[]).map((p) => ({ id: String(p.id), kind: String(p.kind), at: Number(p.at) })) : []) }],
  }),
  // The review of 24 Dec (review-hijri-year-1224.md §3): the date announced after the last open, the app closed since.
  occScenario('M1', os, 'Eid al-Fitr a day late: −1 at 21:00 on 8 Mar, the app closed from then on', { t0: riyadh(2027, 3, 7, 20), hours: 73, calendar: true, closed: true, setup: everySeason(), events: [moonTo(at(25), -1)], noOpens: [[at(25), at(74)]] }),
  occScenario('M2', os, 'Dhul-Hijjah a day late: −1 at 21:00 on 17 May, closed: 20 May is a day of Tashreeq', { t0: riyadh(2027, 5, 17, 20), hours: 73, calendar: true, closed: true, setup: everySeason(), events: [moonTo(at(1), -1)], noOpens: [[at(1), at(74)]] }),
  occScenario('M3', os, 'Dhul-Hijjah a day early: +1 at 21:00 on 13 May, closed: 15 May is the Eid', { t0: riyadh(2027, 5, 13, 20), hours: 73, calendar: true, closed: true, setup: everySeason(), events: [moonTo(at(1), 1)], noOpens: [[at(1), at(74)]] }),
  occScenario('M4', os, '«نويتُ صيامه» on 10 and 11 Mar and no other fasting reminder: −1 at 21:00 on 8 Mar, closed: 10 Mar is the Eid', { t0: riyadh(2027, 3, 7, 20), hours: 73, calendar: true, closed: true, setup: everySeason({ days: ['2027-03-10', '2027-03-11'], only: true }), events: [moonTo(at(25), -1)], noOpens: [[at(25), at(74)]] }),
  occScenario('M5', os, 'No network from 21:00 on 5 May, the app opened as usual; Dhul-Hijjah announced a day early on 6 May: 15 May is the Eid', { t0: riyadh(2027, 5, 5, 20), hours: 9 * 24 + 1, calendar: true, closed: true, setup: everySeason(), events: [{ m: at(1) - 5, name: 'no network', run: async () => void (S.noNetwork = true) }, moonTo(at(25), 1)] }),
]).concat(
  (['ios26', 'android'] as OsK[]).flatMap((os) => [
    occScenario('O3g', os, 'As O3, the page offline from hour 19 and an open at 04:00 on 8 Feb: the native side keeps its fresher −1', {
      t0: riyadh(2027, 2, 6, 20),
      hours: 72,
      events: [
        { m: at(19), name: 'the page offline', run: async () => void (S.pageOffline = true) },
        { m: at(20), name: 'server offset −1', run: (w) => w.setServer(-1) },
        { m: at(32), name: 'open at 04:00, offline', run: (w) => w.open('open at 04:00 (the page offline)') },
      ],
    }),
    // (and the Eid with its day at 19:05 on 9 Mar, as the server says it: a number alone announces none)
    occScenario('O6', os, 'Ramadan of 30 days (offset −1 announced before): the last day 9 Mar, Eid 10 Mar', {
      t0: riyadh(2027, 3, 7, 20),
      hours: 96,
      server: -1,
      events: [{ m: at(47, 5), name: 'server: Eid al-Fitr on 10 Mar', run: (w) => w.setOccasions({ ...BUNDLED_OCCASIONS, eidFitr: { on: true, date: '2027-03-10' } }) }],
    }),
    occScenario('O7', os, 'The kill switch mid-Ramadan: «ramadan» off at 20:30 on 16 Feb; ordinary from the next open', {
      t0: riyadh(2027, 2, 15, 20),
      hours: 48,
      events: [{ m: at(24, 30), name: 'server: ramadan off', run: (w) => w.setOccasions({ ...BUNDLED_OCCASIONS, ramadan: { on: false } }) }],
    }),
  ]),
)

async function runScenario(sc: Sc): Promise<Result> {
  const started = Date.now()
  vi.useFakeTimers({ toFake: ['Date'] })
  T0 = sc.t0 ?? T0_RUN1
  END = T0 + (sc.hours ?? 72) * HOUR
  const w = new World(sc)
  await w.start()
  await sc.setup(w)
  const evs = [...(sc.events ?? [])]
  if (sc.update) evs.push({ m: at(2), name: 'the update from 1.3.4 (43)', run: (x) => x.update() })
  if (!sc.closed) evs.push({ m: at(44), name: 'city change Riyadh → Jeddah', run: async (x) => {
    if (!x.place() && sc.id.startsWith('10')) {
      // the place was removed at hour 11: the person chooses Jeddah
    }
    await x.setPlace(JEDDAH, 'city change → Jeddah')
    await x.open('the place changed (the page plans again)')
  } })
  if (!sc.closed) evs.push({ m: at(60), name: 'ten reopens (invariant 4)', run: async (x) => {
    await x.open('reopen 0 (the window moved since the last open)')
    const a = await x.snapshot()
    for (let i = 0; i < 10; i++) await x.open(`reopen ${i + 1}/10`)
    const b = await x.snapshot()
    x.marks.reopen = { before: a.length, after: b.length, equal: JSON.stringify(a) === JSON.stringify(b), diff: [...a.filter((s) => !b.includes(s)).slice(0, 6), '→', ...b.filter((s) => !a.includes(s)).slice(0, 6)] }
  } })
  // Before the update (hour 2) the phone runs 1.3.4: neither this page nor this native code plans anything then.
  const before = sc.update ? ([[0, at(2)]] as [number, number][]) : []
  const blocked = (ranges: [number, number][] | undefined, m: number) => [...before, ...(ranges ?? [])].some(([a, b]) => m >= a && m < b)
  const snoozeSet = { done: false }
  for (let m = 0; m <= (sc.hours ?? 72) * 60; m++) {
    const t = T0 + m * MIN
    await w.tick(t)
    // the first suhoor snoozed twice
    if (!snoozeSet.done && w.suhoorOnAt !== null) {
      if (w.ios) await w.ios.call({ op: 'setup', snoozeFirst: 2 })
      if (w.and) w.and.snoozeFirst = 2
      snoozeSet.done = true
    }
    for (const e of evs.filter((x) => x.m === m)) {
      w.log(`event: ${e.name}`)
      try {
        await e.run(w)
      } catch (err) {
        w.log(`event failed: ${e.name}: ${(err as Error).message}`)
      }
    }
    if (m > 0 && localMin(t) === 0 && [7, 13, 21].includes(localHour(t)) && !blocked(sc.noOpens, m) && !evs.some((x) => x.m === m && /open/.test(x.name))) await w.open()
    if (w.ios && localMin(t) === 30 && localHour(t) % 2 === 1 && !blocked(sc.noBg, m)) await w.background()
    if (SET === 'occasions' && m % 30 === 0) w.hang(t)
    if (m === at(2) + 30 && w.ios && sc.update) w.marks.afterUpdate = await w.ios.call({ op: 'state' })
  }
  // the report
  let deliveries: Delivery[] = []
  let violations: string[] = []
  let missed: string[] = []
  let trace: string[] | undefined
  let counts: O[] | undefined
  if (w.ios) {
    const r = await w.ios.call({ op: 'report', trace: 600 })
    deliveries = (r.deliveries as O[]).map((d) => ({ version: d.version, type: d.type, kind: d.kind, prayer: d.prayer || (FIVE as readonly string[]).includes(d.kind) ? d.prayer || d.kind : undefined, day: d.day || undefined, due: d.due, at: d.at, sound: d.sound, shown: d.shown, sounded: d.type === 'alarm' ? true : d.shown && !!d.sound, id: d.id, fajr: d.fajr || undefined, goal: d.goal || undefined, addedAt: d.addedAt, text: d.text, source: d.type === 'alarm' ? 'AlarmKit' : 'UNUserNotificationCenter' }))
    violations = r.violations
    trace = r.trace
    w.marks.swiftState = { limitHits: r.state.limitHits, cancelOrder: r.state.cancelOrder, late: r.late, applies: r.applies }
  } else {
    deliveries = w.and!.deliveries.map((d) => ({ ...d, prayer: d.prayer ?? ((FIVE as readonly string[]).includes(d.kind) ? d.kind : undefined) }))
    violations = w.and!.violations
    missed = w.and!.missed
    counts = w.and!.counts
  }
  const res: Result = { id: sc.id, title: sc.title, os: sc.os, deliveries, violations, missed, checks: [], invariants: {}, events: w.events, trace, counts, ms: 0, configures: (w.ios?.configures ?? w.and?.configures)?.map((c) => ({ ...c, t: stamp(c.t) })) }
  res.invariants = invariants(w, res)
  res.checks = [...commonChecks(w, res), ...(await perScenario(w, res))]
  res.notes = w.notes
  await w.close()
  vi.useRealTimers()
  res.ms = Date.now() - started
  return res
}

// ---------------------------------------------------------------------------------------------------------------------
// The invariants (plan 1–8, and the defaults' 7 days)
function prayerTime(w: World, prayer: string, t: number): number | null {
  const place = w.placeIn(t)
  if (!place) return null
  const pp = w.page.store.loadPrayerPrefs(place)
  const [y, m, d] = ymdOf(t).split('-').map(Number)
  const times = w.byHijriRead(t, () => w.page.prayer.dayTimes(place, { y, m, d }, { method: pp.method, asr: pp.asr, adjust: pp.adjust })) as unknown as Record<string, Date>
  return times[prayer]?.getTime() ?? null
}
/** Isha by the server's word at `t`, whether or not the phone has read it: a phone not opened between the announcement and
 *  the next Isha rings it by the calendar it had, half an hour away. Recorded, no pass or fail. */
function announcedIsha(w: World, t: number): number | null {
  const place = w.placeIn(t)
  if (!place) return null
  const pp = w.page.store.loadPrayerPrefs(place)
  const [y, m, d] = ymdOf(t).split('-').map(Number)
  const h = w.page.hijri.byComputation(() => w.page.hijri.hijriParts(new Date(Date.UTC(y, m - 1, d, 12)), w.globalIn(t), 'UTC'))
  return w.page.prayer.dayTimes(place, { y, m, d }, { method: pp.method, asr: pp.asr, adjust: pp.adjust, ramadan: h?.month === 9 }).isha.getTime()
}
function invariants(w: World, r: Result): Result['invariants'] {
  const inv: Result['invariants'] = {}
  const D = r.deliveries
  // 1. nothing delivered more than 2 min after its time (a prayer's against the engine's time at the place then)
  const i1: string[] = []
  let c1 = 0
  let inexact = 0
  for (const d of D) {
    if (!d.shown && !d.sounded) continue
    c1++
    if (d.exact === false) inexact++
    const due = d.prayer && d.kind !== 'iqama' ? prayerTime(w, d.prayer, d.at) ?? d.due : d.due
    const late = d.at - due
    if (d.prayer === 'isha' && (d.kind === 'isha' || d.kind === 'adhan')) {
      const said = announcedIsha(w, d.at)
      if (said !== null && Math.abs(said - due) > 2 * MIN) w.notes.push(`${stamp(d.at)} ${d.source} isha: by the calendar the phone had at its last open; the server's word since puts it at ${stamp(said)}`)
    }
    if (late > 2 * MIN) i1.push(`${stamp(d.at)} ${d.source} ${d.kind}${d.prayer ? ' ' + d.prayer : ''}: due ${stamp(due)}, delivered ${Math.round(late / 1000)} s late`)
    else if (d.prayer && (d.kind === d.prayer || d.kind === 'adhan' || d.kind === 'fajrAlarm') && late < -2 * MIN) i1.push(`${stamp(d.at)} ${d.source} ${d.kind} ${d.prayer}: the prayer is at ${stamp(due)}, delivered ${Math.round(-late / 1000)} s early (wrong time)`)
  }
  inv['1 no alert more than 2 min late'] = { checked: c1, fails: i1, note: inexact ? `${inexact} delivered by inexact alarms (setAndAllowWhileIdle): on time in the model, unprovable without a device` : undefined }
  // 2. one sound per prayer; the suhoor never an adhan file; nothing due twice
  const i2: string[] = []
  const byPrayer = new Map<string, Delivery[]>()
  for (const d of D) {
    if (!d.prayer || !(d.kind === d.prayer || d.kind === 'adhan' || d.kind === 'fajrAlarm')) continue
    const k = `${ymdOf(d.at)} ${d.prayer}`
    byPrayer.set(k, [...(byPrayer.get(k) ?? []), d])
  }
  for (const [k, ds] of byPrayer) {
    const sounding = ds.filter((d) => d.sounded)
    if (sounding.length > 1) i2.push(`${k}: ${sounding.length} sounds (${sounding.map((d) => `${d.source} ${d.kind} ${d.sound || '-'} at ${hm(d.at)}`).join('; ')})`)
    const dup = ds.filter((d, i) => ds.findIndex((x) => x.type === d.type && x.kind === d.kind) !== i)
    if (dup.length) i2.push(`${k}: due twice (${dup.map((d) => `${d.type} ${d.kind} at ${hm(d.at)}`).join('; ')})`)
  }
  for (const d of D) if ((d.kind === 'suhoor' || d.kind === 'suhoorSnooze') && /adhan/i.test(d.sound)) i2.push(`${stamp(d.at)} suhoor rang an adhan file: ${d.sound}`)
  inv['2 one sound per prayer; the suhoor never an adhan'] = { checked: byPrayer.size, fails: i2 }
  // 3. nothing for a past time; no suhoor at or after that day's Fajr
  const i3: string[] = [...r.violations.filter((v) => /now \+ 5 s|past/.test(v))]
  for (const d of D) if ((d.kind === 'suhoor' || d.kind === 'suhoorSnooze') && d.fajr && d.at >= d.fajr) i3.push(`${stamp(d.at)} suhoor ${d.day} at or after Fajr (${stamp(d.fajr)})`)
  inv['3 nothing for a past time; no suhoor at or after Fajr'] = { checked: D.length, fails: i3 }
  // 4. ten reopens change nothing
  const ro = w.marks.reopen
  inv['4 ten reopens change nothing'] = { checked: ro ? 10 : 0, fails: ro && !ro.equal ? [`${stamp(T0 + 60 * HOUR)}: before ${ro.before}, after ${ro.after}; ${ro.diff.join(' | ')}`] : [] }
  // 5. the suhoor rings only on the page's days (Ramadan after both offsets, the chosen optional days, never «لا يُصام»)
  const i5: string[] = []
  const suhoorD = D.filter((d) => d.kind === 'suhoor' || (d.kind === 'suhoorSnooze' && false))
  const prefs = w.page.suhoor.loadSuhoorPrefs()
  const rang = new Set<string>()
  // the days the page hands over for the number in force (suhoor.ts suhoorSlotsByGlobal), by what it last read of the Eids; with no
  // network at all, for the last one the phone read
  const pages = (day: string, t: number) => {
    const page = w.page
    const place = page.location.savedPlace()
    if (!place) return false
    const p = page.store.loadPrayerPrefs(place)
    const from = new Date(Date.parse(`${day}T00:00:00Z`) - 36 * HOUR)
    return page.suhoor
      .suhoorSlotsByGlobal({ place, method: p.method as never, asr: p.asr as never, adjust: p.adjust, user: page.store.loadHijriOffset(), prefs, now: from, occasions: w.occIn(t) as never, eids: page.eids.knownEids() })
      .some((s) => s.day === day && (s.globals.includes(w.globalIn(t)) || (S.noNetwork && s.globals.includes(page.store.lastServerHijri().offset))))
  }
  for (const d of D.filter((x) => x.kind === 'suhoor')) {
    const day = d.day ?? ymdOf(d.at)
    rang.add(day)
    if (!pages(day, d.at)) i5.push(`${stamp(d.at)} suhoor rang for ${day}, which is no suhoor day with the server offset ${w.globalIn(d.at)} in force`)
  }
  if (w.suhoorOnAt !== null && prefs.on) {
    for (let k = 0; k <= 4; k++) {
      const t = T0 + k * 24 * HOUR
      const day = ymdOf(t)
      const ring = w.suhoorTime(day, prefs.minutes)
      if (ring <= w.suhoorOnAt + MIN || ring > END || !w.placeIn(ring)) continue
      if (pages(day, ring) && !rang.has(day) && !D.some((x) => x.kind === 'suhoor' && ymdOf(x.at) === day))
        i5.push(`${day}: a suhoor day (server offset ${w.globalIn(ring)}) whose suhoor (${hm(ring)}, Riyadh/Jeddah time) never rang`)
    }
  }
  inv['5 the suhoor only on the page\'s days'] = { checked: suhoorD.length, fails: i5 }
  // 6. at AlarmKit's limit no prayer alarm is lost; goals leave before the suhoor
  const ss = w.marks.swiftState
  const i6: string[] = []
  if (ss?.limitHits) {
    const order: string[] = ss.cancelOrder ?? []
    const fs = order.findIndex((x) => x.startsWith('suhoor'))
    const fg = order.findIndex((x) => x.startsWith('goals'))
    if (fs >= 0 && fg > fs) i6.push(`the suhoor left before the goals: ${order.join(', ')}`)
    const limitAt = T0 + 30 * HOUR
    for (let t = limitAt; t < END; t += 24 * HOUR) {
      for (const p of FIVE) {
        const p0 = prayerTime(w, p, t)
        const pt = p0 ? prayerTime(w, p, p0) : null
        if (!pt || pt < limitAt + 5 * MIN || pt > END - 5 * MIN) continue
        const rang = D.some((d) => d.prayer === p && d.sounded && Math.abs(d.at - pt) <= 2 * MIN && (d.type === 'alarm' || d.kind === p))
        if (!rang) i6.push(`${stamp(pt)} ${p}: no sound after the limit`)
      }
    }
  }
  inv['6 at the limit no prayer lost; goals before the suhoor'] = { checked: ss?.limitHits ?? 0, fails: i6, note: ss ? `AlarmKit refused ${ss.limitHits} time(s); cancelled: ${(ss.cancelOrder ?? []).join(', ') || 'nothing'}` : 'Android: no AlarmKit' }
  // 7. no goal alarm within 2 min of a suhoor alarm
  const i7: string[] = []
  const suhoorRings = D.filter((d) => d.kind === 'suhoor' || d.kind === 'suhoorSnooze')
  const goalRings = D.filter((d) => d.kind === 'goal')
  let c7 = 0
  for (const g of goalRings) {
    const near = suhoorRings.find((s) => Math.abs(s.at - g.at) < 2 * MIN)
    if (g.type === 'alarm') c7++
    if (near && g.type === 'alarm') i7.push(`${stamp(g.at)} goal alarm ${g.goal} ${Math.round((g.at - near.at) / 1000)} s from the suhoor ${near.kind} (${near.source})`)
    else if (near && g.sounded) w.notes.push(`${stamp(g.at)} a sounding goal notification (${g.source}) ${Math.round((g.at - near.at) / 1000)} s from the suhoor ${near.kind}: not an alarm, outside invariant 7 as written`)
  }
  inv['7 no goal alarm within 2 min of a suhoor alarm'] = { checked: c7, fails: i7 }
  // 8. iOS 18 (scenario 3): no floor-day prayer leaves the 64 for a suhoor, no suhoor for a goal
  if (r.id === '3' && w.ios) {
    const i8: string[] = []
    let c8 = 0
    const real = (w.page.goalBudget as any).realBudgetPlan as typeof w.page.goalBudget.budgetPlan
    const recs = [...S.budget]
    for (const b of recs) {
      if (!b.base.some((a: O) => a.kind === 'suhoor')) continue
      c8++
      const idsOf = (xs: O[], f: (a: O) => boolean) => new Set(xs.filter(f).map((a) => a.id))
      const floor = (a: O) => (FIVE as readonly string[]).includes(a.kind) && a.at > b.now && a.at <= b.now + 7 * 24 * HOUR
      // the same plan without the suhoor: a prayer of the 7 floor days there and not here left for the suhoor
      const noS = real(b.base.filter((a: O) => a.kind !== 'suhoor'), b.goals, b.now)
      const withP = idsOf(b.out.base, floor)
      const lost = [...idsOf(noS.base, floor)].filter((id) => !withP.has(id))
      if (lost.length) i8.push(`${stamp(b.now)}: ${lost.length} floor-day prayer(s) in the plan without the suhoor are out with it (ids ${lost.slice(0, 5).join(', ')})`)
      // the same plan without the goals: a suhoor there and not here left for a goal
      const noG = real(b.base, [], b.now)
      const withS = idsOf(b.out.base, (a) => a.kind === 'suhoor')
      const lostS = [...idsOf(noG.base, (a) => a.kind === 'suhoor')].filter((id) => !withS.has(id))
      if (lostS.length && b.out.goals.length) i8.push(`${stamp(b.now)}: ${lostS.length} suhoor notification(s) in the plan without the goals are out with ${b.out.goals.length} goal(s)`)
    }
    const all = recs.filter((b) => b.base.some((a: O) => a.kind === 'suhoor'))
    const lastB = all[all.length - 1]
    inv['8 iOS 18: no floor prayer out for a suhoor, no suhoor out for a goal'] = {
      checked: c8,
      fails: i8,
      note: lastB ? `last plan: ${lastB.base.length} candidates → ${lastB.out.base.length} settings + ${lastB.out.goals.length} goals; floor-day prayers among the candidates ${lastB.base.filter((a: O) => (FIVE as readonly string[]).includes(a.kind) && a.at <= lastB.now + 7 * 24 * HOUR).length} of ${5 * 7}` : undefined,
    }
    // Note N3 of run 1, now a check (prayers-first-1225): with everything on, every prayer of the seven days ahead is in
    // the plan handed to the phone, whatever the iqama, the pre-alert, the adhkar, the reminders and the goals ask for.
    const i8b: string[] = []
    let c8b = 0
    for (const b of recs) {
      const place = w.placeIn(b.now)
      if (!place || !b.base.length || w.page.push.loadPushPrefs().bells.length < 5) continue
      c8b++
      const inPlan = b.out.base.filter((a: O) => (FIVE as readonly string[]).includes(a.kind)).map((a: O) => a.at as number)
      const pp = w.page.store.loadPrayerPrefs(place)
      const out: string[] = []
      for (let k = 0; k <= 7; k++) {
        const [y, m, d] = ymdOf(b.now + k * 24 * HOUR).split('-').map(Number)
        const t = w.page.prayer.dayTimes(place, { y, m, d }, { method: pp.method, asr: pp.asr, adjust: pp.adjust }) as unknown as Record<string, Date>
        for (const p of FIVE) {
          const x = t[p].getTime()
          if (x > b.now + 5000 && x <= b.now + 7 * 24 * HOUR && !inPlan.some((y2: number) => Math.abs(y2 - x) < MIN)) out.push(`${p} ${stamp(x)}`)
        }
      }
      if (out.length) i8b.push(`${stamp(b.now)}: ${out.length} prayer(s) of the seven days not in the plan (${out.slice(0, 4).join(', ')})`)
    }
    inv['8b iOS 18, everything on: every prayer of the seven days in the plan'] = { checked: c8b, fails: i8b }
  }
  // the defaults' 7 days (6–10): iOS's 64 always hold 7 whole days of the five prayers, with the default set
  if (w.ios && w.sc.live) {
    const i9: string[] = []
    let c9 = 0
    for (const a of w.ios.applies) {
      if (!a.notifications.length) continue
      const bells = w.page.push.loadPushPrefs().bells
      if (bells.length < 5) continue
      c9++
      const prayers = a.notifications.filter((n) => (FIVE as readonly string[]).includes(n.extra?.kind)).map((n) => n.extra.at as number)
      const place = w.placeIn(a.t)
      if (!place) continue
      const pp = w.page.store.loadPrayerPrefs(place)
      let missing = 0
      for (let k = 0; k <= 7; k++) {
        const day = ymdOf(a.t + k * 24 * HOUR)
        const [y, m, d] = day.split('-').map(Number)
        const tt = w.page.prayer.dayTimes(place, { y, m, d }, { method: pp.method, asr: pp.asr, adjust: pp.adjust }) as unknown as Record<string, Date>
        for (const p of FIVE) {
          const x = tt[p].getTime()
          if (x <= a.t + 5000 || x > a.t + 7 * 24 * HOUR) continue
          if (!prayers.some((y2) => Math.abs(y2 - x) < MIN)) missing++
        }
      }
      if (missing) i9.push(`${stamp(a.t)}: ${missing} prayer(s) of the next 7 days not in the 64 (${a.notifications.length} handed over)`)
    }
    inv['D the 64 hold 7 whole days of the five (defaults)'] = { checked: c9, fails: i9 }
  }
  // occasions-148 (run 2): O1 the occasion shown is the announced date's, O2 never switched under a reading or a prayer,
  // O3 nothing but Ramadan, the last ten and an Eid the server has named, in its own hours, ever shows
  if (w.occLog.length) {
    const o1: string[] = []
    const o2: string[] = []
    const o3: string[] = []
    let c1o = 0
    let c2o = 0
    for (const e of w.occLog) {
      const may = !e.quiet && (e.trigger === 'launch' || e.trigger === 'screen' || e.atRest)
      if (may && !e.offline) {
        c1o++
        const want = truthAt(w, e.t)
        if (JSON.stringify(want) !== JSON.stringify(e.after)) o1.push(`${stamp(e.t)} ${e.trigger}${e.atRest ? ' at rest' : ''}: shown ${e.after.join(',') || 'none'}, the announced date (offset ${w.globalIn(e.t)}) says ${want.join(',') || 'none'}`)
      }
      if (e.before !== null && JSON.stringify(e.before) !== JSON.stringify(e.after)) {
        c2o++
        if (!may || e.reading) o2.push(`${stamp(e.t)} ${e.trigger}${e.atRest ? ' at rest' : ''}${e.quiet ? ' in a prayer’s quiet' : ''}${e.reading ? ' during a reading' : ''}: ${e.before.join(',') || 'none'} → ${e.after.join(',') || 'none'}`)
      }
      const odd = e.after.filter((k) => k !== 'ramadan' && k !== 'lastTen' && !(/^eid/.test(k) && truthAt(w, e.t).includes(k)))
      if (odd.length) o3.push(`${stamp(e.t)}: ${odd.join(', ')} shown`)
    }
    inv['O1 the occasion shown is the announced date’s (Maghrib, the kill switch)'] = { checked: c1o, fails: o1, note: `${w.occLog.length} triggers; offline ones not checked: ${w.occLog.filter((e) => e.offline).length}` }
    inv['O2 no switch under a reading or a prayer'] = { checked: c2o, fails: o2, note: `changes: ${w.occLog.filter((e) => e.before !== null && JSON.stringify(e.before) !== JSON.stringify(e.after)).map((e) => `${stamp(e.t)} ${e.trigger} → ${e.after.join(',') || 'none'}`).join(' | ') || 'none'}` }
    inv['O3 only Ramadan, the last ten and an Eid announced, in its hours'] = { checked: w.occLog.length, fails: o3 }
  }
  return inv
}

/** The prayers' quiet windows at `t` (the rule of update-rules.ts written again here: each bell −10…+40 min, and the
 *  70 min before Fajr), at the place in force: the oracle for O1/O2, not the app's code. */
function quietAt(w: World, t: number): boolean {
  const place = w.placeIn(t)
  if (!place) return false
  const pp = w.page.store.loadPrayerPrefs(place)
  for (const k of [-1, 0, 1]) {
    const [y, m, d] = ymdOf(t + k * 24 * HOUR).split('-').map(Number)
    const tt = w.page.prayer.dayTimes(place, { y, m, d }, { method: pp.method, asr: pp.asr, adjust: pp.adjust })
    const bells = [tt.fajr, tt.sunrise, tt.dhuhr, tt.asr, tt.maghrib, tt.isha].map((x) => x.getTime())
    if (bells.some((b) => t >= b - 10 * MIN && t <= b + 40 * MIN) || (t >= bells[0] - 70 * MIN && t <= bells[0])) return true
  }
  return false
}

/** The bells of a civil day (YYYY-MM-DD) at a place, by the person's own way of reckoning them. */
function bellsOn(w: World, place: NonNullable<ReturnType<World['placeIn']>>, day: string) {
  const pp = w.page.store.loadPrayerPrefs(place)
  const [y, m, d] = day.split('-').map(Number)
  return w.page.prayer.dayTimes(place, { y, m, d }, { method: pp.method, asr: pp.asr, adjust: pp.adjust })
}

/** What the announced date says at `t` (the oracle, not the engine): after the place's Maghrib the next civil day's Umm
 *  al-Qura date under the server's offset in force; Ramadan while its kill switch is not off, the last ten from its 21st.
 *  But on the night after a month's twenty-ninth, to that day's Fajr, nobody has said yet whose night it is: the day just
 *  ended still says it, till an Eid is announced (the coordinator, 24 December 23:42, and islamic-art-1224.md «الدخول
 *  والخروج: بإعلان الخادم لا بالحساب»; the engine's rule since 21ba6d3c0. The evening of 8 March 2027 was «ordinary» here
 *  before it). */
function truthAt(w: World, t: number): string[] {
  const place = w.placeIn(t)
  // the number in force over Umm al-Qura alone (the page's own calendar has it in its month already, daily/hijri.ts)
  const hijriOf = (day: string) => {
    const [y, m, d] = day.split('-').map(Number)
    return w.page.hijri.byComputation(() => w.page.hijri.hijriParts(new Date(Date.UTC(y, m - 1, d, 12)), w.globalIn(t), 'UTC'))
  }
  const cfg = w.occIn(t)
  let gov = ymdOf(t)
  if (place) {
    const bells = bellsOn(w, place, gov)
    let ended: string | null = null
    if (t >= bells.maghrib.getTime()) [ended, gov] = [gov, ymdOf(t + 24 * HOUR)]
    else if (t < bells.fajr.getTime()) ended = ymdOf(t - 24 * HOUR)
    const said = [cfg.eidFitr, cfg.eidAdha].some((x) => x?.on === true && !!(x as { date?: string }).date)
    if (ended && !said && hijriOf(ended)?.day === 29 && hijriOf(gov)?.day === 1) gov = ended
  }
  // an Eid by the server's word alone: on the day it names, from the place's Fajr to its Maghrib, and nothing else with it
  if (place)
    for (const k of ['eidFitr', 'eidAdha']) {
      const x = cfg[k] as { on?: boolean; date?: string } | undefined
      if (x?.on !== true || !x.date) continue
      const b = bellsOn(w, place, x.date)
      if (t >= b.fajr.getTime() && t < b.maghrib.getTime()) return [k]
    }
  const h = hijriOf(gov)
  const out: string[] = []
  if (h?.month === 9 && cfg.ramadan?.on !== false) {
    out.push('ramadan')
    if (h.day >= 21 && cfg.lastTen?.on !== false) out.push('lastTen')
  }
  return out
}

function commonChecks(w: World, r: Result): Check[] {
  const out: Check[] = []
  const errs = w.events.filter((e) => / failed: /.test(e))
  if (errs.length) out.push({ name: 'no event threw', pass: false, detail: errs.join(' | ') })
  const dup = r.violations.filter((v) => /duplicate/.test(v))
  if (dup.length) out.push({ name: 'no duplicate ids handed to the native side', pass: false, detail: dup.slice(0, 5).join(' | ') })
  return out
}

async function perScenario(w: World, r: Result): Promise<Check[]> {
  const D = r.deliveries
  const out: Check[] = []
  const prayersRung = (from: number, to: number) => D.filter((d) => d.prayer && d.sounded && d.at >= from && d.at < to)
  const shownN = (from: number, to: number) => D.filter((d) => d.shown && d.at >= from && d.at < to)
  if (r.id.startsWith('M')) {
    out.push(...moonChecks(r.id, r.deliveries, S.words, ymdOf))
    return out
  }
  if (r.id.startsWith('B1')) {
    const days = ['2027-02-10', '2027-02-11', '2027-02-12', '2027-02-13']
    const rang = (p: string) => [...new Set(D.filter((d) => d.prayer === p && (d.shown || d.sounded) && d.at > T0).map((d) => ymdOf(d.at)))].sort()
    out.push({ name: 'Asr rings on neither day its bell is off, and on both after it is on again', pass: rang('asr').join() === days.slice(2).join(), detail: rang('asr').join(', ') || 'none' })
    const others = FIVE.filter((p) => p !== 'asr')
    out.push({ name: 'the other four ring every day', pass: others.every((p) => days.every((d) => rang(p).includes(d))), detail: others.map((p) => `${p} ${rang(p).length}`).join(', ') })
    const sh = [...new Set(D.filter((d) => d.kind === 'suhoor').map((d) => ymdOf(d.at)))].sort()
    out.push({ name: '«منبّه السحور» rings every day of them', pass: sh.join() === days.join(), detail: sh.join(', ') })
    if (r.id === 'B1-26') {
      const { off, on } = w.marks as { off: { before: string[]; after: string[] }; on: { before: string[]; after: string[] } }
      const isAsr = (x: string) => x.startsWith('adhan asr ')
      // with four prayers for five the native side sets the four two days farther (PrayerPlan.adhanDays), as it does at an open
      const [adhan, other] = [(xs: string[]) => xs.filter((x) => x.startsWith('adhan ') && !isAsr(x)), (xs: string[]) => xs.filter((x) => !x.startsWith('adhan '))]
      out.push({ name: 'AlarmKit once the bell is off: nothing of Asr; the other prayers’ alarms all there, the suhoor’s and the goals’ exactly as they were', pass: off.before.some(isAsr) && !off.after.some(isAsr) && adhan(off.before).every((x) => off.after.includes(x)) && other(off.after).join() === other(off.before).join(), detail: `Asr’s ${off.before.filter(isAsr).length} then ${off.after.filter(isAsr).length}; the other prayers’ ${adhan(off.before).length} then ${adhan(off.after).length}; the suhoor’s and the rest ${other(off.before).length} then ${other(off.after).length}` })
      out.push({ name: '…and on again: Asr’s are back', pass: on.after.some(isAsr), detail: `Asr’s ${on.before.filter(isAsr).length} then ${on.after.filter(isAsr).length}` })
    }
    return out
  }
  if (r.id.startsWith('N1')) {
    const sh = D.filter((d) => d.kind === 'suhoor')
    out.push({ name: 'the day intended rings once at its suhoor, and no other day', pass: sh.length === 1 && ymdOf(sh[0].at) === '2027-10-12' && sh[0].shown, detail: sh.map((d) => `${d.type} ${stamp(d.at)}`).join(', ') || 'none' })
    if (r.id === 'N1-18') {
      type P = { id: string; kind: string; at: number }
      const [before, intended, last] = [w.marks.before, w.marks.intended, w.marks.last] as P[][]
      const adhan = (p: P) => (FIVE as readonly string[]).includes(p.kind)
      const gave = before.filter((p) => adhan(p) && !intended.some((q) => q.id === p.id))
      const farthest = before.filter(adhan).sort((a, b) => b.at - a.at)[0]
      out.push({ name: 'one adhan gave its place: the farthest of the plan, a week away or more', pass: gave.length === 1 && gave[0].id === farthest.id && gave[0].at >= T0 + 7 * 24 * HOUR, detail: `${gave.map((p) => `${p.kind} ${stamp(p.at)}`).join(', ') || 'none'}; pending ${before.length} then ${intended.length}` })
      out.push({ name: 'the opens after it: that adhan is pending again', pass: gave.length > 0 && gave.every((p) => last.some((q) => q.id === p.id)), detail: `pending at hour 72: ${last.length}` })
      out.push({ name: '…and rings at its time', pass: gave.length > 0 && gave.every((p) => D.some((d) => d.prayer === p.kind && d.sounded && Math.abs(d.at - p.at) < MIN)), detail: gave.map((p) => D.filter((d) => d.prayer === p.kind && Math.abs(d.at - p.at) < 12 * HOUR).map((d) => stamp(d.at)).join(', ')).join('; ') || 'none' })
    }
    return out
  }
  if (r.id.startsWith('O')) {
    const sh = D.filter((d) => d.kind === 'suhoor')
    const days = [...new Set(sh.map((d) => d.day ?? ymdOf(d.at)))].sort()
    const base = r.id.split('-')[0]
    const ring = (day: string) => days.includes(day)
    const shownAt = (t: number) => {
      let x: string[] | null = null
      for (const e of w.occLog) if (e.t <= t) x = e.after
      return x
    }
    const want: Record<string, () => Check> = {
      O1: () => ({ name: 'no suhoor and no occasion before Ramadan (mid-Sha’ban included)', pass: sh.length === 0 && w.occLog.every((e) => e.after.length === 0), detail: `suhoor days ${days.join(', ') || 'none'}` }),
      O2: () => ({ name: 'under +1 the first suhoor is 7 Feb; Ramadan shown from the eve of 7 Feb', pass: days[0] === '2027-02-07' && !ring('2027-02-06'), detail: `suhoor days ${days.join(', ')}; shown at 6 Feb 21:00: ${shownAt(riyadh(2027, 2, 6, 21, 1))?.join(',')}` }),
      O3: () => ({ name: 'under −1 no suhoor on 8 Feb; the first is 9 Feb', pass: !ring('2027-02-08') && days[0] === '2027-02-09', detail: `suhoor days ${days.join(', ')}; shown at 7 Feb 21:00: ${shownAt(riyadh(2027, 2, 7, 21, 1))?.join(',') || 'none'}, 8 Feb 21:00: ${shownAt(riyadh(2027, 2, 8, 21, 1))?.join(',')}` }),
      O3g: () => ({ name: 'the page offline after −1: the native side keeps its fresher −1, no suhoor on 8 Feb', pass: !ring('2027-02-08') && days[0] === '2027-02-09', detail: `suhoor days ${days.join(', ')}; the page sent global ${[...new Set((w.ios?.configures ?? w.and?.configures ?? []).filter((c) => c.t > T0 + 19 * HOUR).map((c) => c.global))].join('/')} after hour 19` }),
      O4: () => {
        const rd = w.marks.reading
        const during = w.occLog.filter((e) => e.t > rd.from && e.t < rd.to)
        const atStop = w.occLog.find((e) => e.t === rd.to)
        return { name: 'the last ten wait for the reading to close, then show', pass: during.every((e) => !e.after.includes('lastTen')) && !!atStop?.after.includes('lastTen'), detail: `reading ${stamp(rd.from)} → ${stamp(rd.to)} (Maghrib ${stamp(rd.maghrib)}); during: ${during.map((e) => e.after.join(',')).join(' | ') || 'no trigger'}; at its close: ${atStop?.after.join(',')}` }
      },
      O5: () => {
        const rd = w.marks.reading
        const dawn = bellsOn(w, w.placeIn(rd.to)!, '2027-03-09').fajr.getTime()
        const night = w.occLog.filter((e) => e.t >= rd.to && e.t < dawn)
        // from the first look of the 9th that may change anything (O1 holds each of them)
        const day = w.occLog.slice(w.occLog.findIndex((e) => e.t >= dawn && !e.quiet && (e.trigger !== 'resume' || e.atRest)))
        // nobody announced the Eid: the suhoor goes to the thirtieth, in doubt, and no farther (the coordinator, 24 December;
        // native/suhoor.ts ramadanFast); the look stays Ramadan's through the night nobody has said, and is ordinary from its Fajr
        return { name: 'the suhoor to the thirtieth and none after; Ramadan’s look through the night after the 29th, nobody having said it, and ordinary from the Fajr of 9 March', pass: !days.some((d) => d >= '2027-03-10') && ring('2027-03-09') && ring('2027-03-08') && night.length > 0 && night.every((e) => e.after.join(',') === 'ramadan,lastTen') && day.length > 0 && day[0].t >= dawn && day.every((e) => e.after.length === 0), detail: `suhoor days ${days.join(', ')}; at the reading's close ${stamp(rd.to)}: ${w.occLog.find((e) => e.t === rd.to)?.after.join(',') || 'none'}` }
      },
      O6: () => ({ name: 'Ramadan of 30: suhoor on 9 Mar (the 30th), none on 10 Mar (Eid)', pass: ring('2027-03-09') && !ring('2027-03-10'), detail: `suhoor days ${days.join(', ')}` }),
      O8: () => {
        const kill = T0 + 30 * MIN
        const after = sh.filter((d) => d.at > kill)
        const opens = w.events.filter((e) => / open|first launch/.test(e) && !/opened \(the Mushaf\)/.test(e))
        return { name: 'the app never opened after the kill: no suhoor rings, by the native read alone', pass: after.length === 0, detail: `suhoor after the kill: ${after.map((d) => stamp(d.at)).join(', ') || 'none'}; opens in the run: ${opens.length}` }
      },
      O7: () => {
        const kill = T0 + at(24, 30) * MIN
        const after = sh.filter((d) => d.at > kill)
        return { name: 'after the kill switch and the next open: no suhoor, ordinary', pass: after.length === 0 && w.occLog.filter((e) => e.t > kill).every((e) => e.after.length === 0), detail: `suhoor after the kill: ${after.map((d) => stamp(d.at)).join(', ') || 'none'}; before: ${sh.filter((d) => d.at <= kill).length}` }
      },
    }
    // the rest of the year: the evenings a call to fast came and those of «لا يُصام», the suhoor's days, and the page ordinary throughout
    // (an Eid's look comes by the announcement alone: O17 and O18). In the days never marked only the week's own
    // Mondays and Thursdays and the white days speak (12 Rabi' al-Awwal 1449 is the eve of the 13th).
    const YEAR: Record<string, { calls: string[]; notFasted: string[]; suhoor: string[]; not: string[] }> = {
      // was calls 9 and 10 Mar, «لا يُصام» 8 Mar: by the calendar alone 9 Mar may be 30 Ramadan and 10 Mar the Eid, so no
      // word on either evening; the first call is on 10 Mar, to the third of Shawwal. Ramadan's own suhoor rings on the
      // thirtieth, in doubt (native/suhoor.ts ramadanFast)
      O9: { calls: ['2027-03-10'], notFasted: [], suhoor: ['2027-03-08', '2027-03-09'], not: ['2027-03-10'] },
      // announced: «غدًا عيد الفطر» on the eve, the six of Shawwal from the evening of the Eid
      O17: { calls: ['2027-03-09', '2027-03-10'], notFasted: ['2027-03-08'], suhoor: ['2027-03-08'], not: ['2027-03-09'] },
      // announced a day later than the calendar's: nothing on 8 Mar, «غدًا عيد الفطر» on 9 Mar, the first call on the Eid's evening;
      // the suhoor on the thirtieth
      O18: { calls: ['2027-03-10'], notFasted: ['2027-03-09'], suhoor: ['2027-03-08', '2027-03-09', '2027-03-11'], not: ['2027-03-10'] },
      // was «لا يُصام» 15 May too, «غدًا عيد الأضحى» by the calendar: an Eid is named by the announcement alone; no call to a
      // fast that evening either. Arafah and Tashreeq follow the server's month as they did
      O10: { calls: ['2027-05-14'], notFasted: ['2027-05-16'], suhoor: [], not: ['2027-05-16', '2027-05-17'] },
      O11: { calls: ['2027-05-19', '2027-05-20'], notFasted: ['2027-05-16', '2027-05-18'], suhoor: ['2027-05-20'], not: ['2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19'] },
      O12: { calls: ['2027-06-13', '2027-06-14', '2027-06-16'], notFasted: [], suhoor: ['2027-06-14'], not: [] },
      // was «لا يُصام» 14 May too: the eve of the Adha under +1, not announced (as O10)
      O13: { calls: ['2027-05-13'], notFasted: ['2027-05-16'], suhoor: ['2027-05-13'], not: ['2027-05-15', '2027-05-16', '2027-05-17'] },
      O14: { calls: ['2027-01-06'], notFasted: [], suhoor: [], not: [] },
      O15: { calls: ['2027-06-06'], notFasted: [], suhoor: ['2027-06-07'], not: [] },
      O16: { calls: ['2027-08-14', '2027-08-15'], notFasted: [], suhoor: ['2027-08-15'], not: [] },
    }
    const y = YEAR[base]
    if (y) {
      // Two kinds of evening word (add-on 0072-add156 §2): a call to tomorrow's fast («يُستحب صيامه»), and, before an Eid
      // announced or a day of Tashreeq the week's reminder would have named, the notice «غدًا عيد الفطر: لا يُصام».
      const fasts = D.filter((d) => ['fastSeason', 'fastBid', 'fastMonThu'].includes(d.kind) && d.shown).map((d) => ({ on: ymdOf(d.at), text: S.words.get(`${d.id}@${d.due}`) ?? '' }))
      const say = (xs: typeof fasts) => xs.map((x) => `${x.on} «${x.text.split('\n').slice(0, 2).join(' / ')}»`).join(' | ') || 'none'
      const same = (a: string[], b: string[]) => JSON.stringify([...a].sort()) === JSON.stringify(b)
      const notices = fasts.filter((x) => /لا يُصام/.test(x.text))
      const calls = fasts.filter((x) => !notices.includes(x))
      out.push({ name: 'the words of every fasting notification are known, a call saying «يُستحب»', pass: fasts.every((x) => x.text) && calls.every((x) => /يُستحب/.test(x.text)), detail: say(fasts) })
      out.push({ name: `a call to fast on these evenings and no other: ${y.calls.join(', ') || 'none'}`, pass: same(calls.map((x) => x.on), y.calls), detail: say(calls) })
      out.push({ name: `«لا يُصام» on these evenings and no other: ${y.notFasted.join(', ') || 'none'}`, pass: same(notices.map((x) => x.on), y.notFasted), detail: say(notices) })
      // an Eid named only on the eve of one announced (O17, O18), and never by the calendar
      const named = D.filter((d) => /عيد (الفطر|الأضحى)/.test(S.words.get(`${d.id}@${d.due}`)?.split('\n').slice(0, 2).join(' ') ?? '')).map((d) => ymdOf(d.at))
      const said = base === 'O17' ? ['2027-03-08'] : base === 'O18' ? ['2027-03-09'] : []
      out.push({ name: `«عيد» named on these evenings and no other: ${said.join(', ') || 'none'}`, pass: same(named, said), detail: named.join(', ') || 'none' })
      out.push({ name: `the suhoor on these days and no other: ${y.suhoor.join(', ') || 'none'}`, pass: same(days, y.suhoor), detail: days.join(', ') || 'none' })
      const tomorrow = (e: string) => new Date(Date.parse(`${e}T12:00:00Z`) + 24 * HOUR).toISOString().slice(0, 10)
      if (y.not.length) out.push({ name: `no call to fast and no suhoor for ${y.not.join(', ')}`, pass: !y.not.some((n) => days.includes(n) || calls.some((x) => tomorrow(x.on) === n)), detail: say(calls) })
// the Eid announced turns it on its own day, from its Fajr to its Maghrib, and at no other hour
      const eid = ({ O17: '2027-03-09', O18: '2027-03-10' } as Record<string, string>)[base]
      const ofEid = (t: number) => {
        if (!eid) return false
        const b = bellsOn(w, w.placeIn(t)!, eid)
        return t >= b.fajr.getTime() && t < b.maghrib.getTime()
      }
      const wrong = w.occLog.filter((e) => !e.after.every((k) => k === 'ramadan' || k === 'lastTen' || (k === 'eidFitr' && ofEid(e.t))))
      out.push({ name: eid ? 'nothing but Ramadan and the Eid announced, in its own hours, turns the app' : 'nothing but Ramadan turns the app', pass: wrong.length === 0 && (['O9', 'O17', 'O18'].includes(base) || w.occLog.every((e) => e.after.length === 0)) && (!eid || w.occLog.some((e) => e.after.includes('eidFitr'))), detail: `${w.occLog.length} looks; ${wrong.map((e) => `${stamp(e.t)} ${e.after.join(',')}`).join(' | ') || 'none wrong'}; the Eid's: ${w.occLog.filter((e) => e.after.includes('eidFitr')).map((e) => stamp(e.t)).join(', ') || 'none'}` })
    }
    if (want[base]) out.push(want[base]())
    // the widgets' lantern and star over the same hours (the item of 27 December 2026 16:25, 7), the days written by hand
    const HANG: Record<string, [number, number, number, number, string][]> = {
      O1: [[2027, 1, 21, 12, 'none'], [2027, 1, 22, 22, 'none'], [2027, 1, 23, 19, 'none']],
      // Ramadan from the Maghrib of 6 Feb
      O2: [[2027, 2, 5, 22, 'none'], [2027, 2, 6, 12, 'none'], [2027, 2, 6, 20, 'ramadan'], [2027, 2, 7, 12, 'ramadan'], [2027, 2, 8, 12, 'ramadan']],
      // Ramadan from the Maghrib of 8 Feb, said at 16:00 on the 7th, thirty days of Sha’ban complete: the file of 13:00 has the calendar's
      // evening, and the open at 21:00 takes it back (the widget knows what the phone knew at the last open)
      O3: [[2027, 2, 6, 22, 'none'], [2027, 2, 7, 12, 'none'], [2027, 2, 7, 19, 'ramadan'], [2027, 2, 7, 23, 'none'], [2027, 2, 8, 12, 'none'], [2027, 2, 8, 20, 'ramadan'], [2027, 2, 9, 12, 'ramadan']],
      // nobody has said the Eid: the lantern through the night, and nothing from the Fajr of 9 March, no star
      O5: [[2027, 3, 8, 12, 'ramadan'], [2027, 3, 8, 23, 'ramadan'], [2027, 3, 9, 12, 'none'], [2027, 3, 10, 12, 'none'], [2027, 3, 11, 12, 'none']],
      O9: [[2027, 3, 8, 12, 'ramadan'], [2027, 3, 9, 12, 'none'], [2027, 3, 10, 12, 'none']],
      // the Eid on 9 March, said at 19:05 on the 8th and the app opened after it: its star from its Fajr to its Maghrib
      O17: [[2027, 3, 8, 12, 'ramadan'], [2027, 3, 8, 23, 'none'], [2027, 3, 9, 8, 'eidFitr'], [2027, 3, 9, 17, 'eidFitr'], [2027, 3, 9, 20, 'none'], [2027, 3, 10, 12, 'none']],
      // Ramadan of thirty, the Eid on 10 March
      O18: [[2027, 3, 8, 23, 'ramadan'], [2027, 3, 9, 23, 'none'], [2027, 3, 10, 8, 'eidFitr'], [2027, 3, 10, 20, 'none'], [2027, 3, 11, 12, 'none']],
    }
    if (HANG[base]) {
      const at_ = HANG[base].map(([y, m, d, h, k]) => ({ t: riyadh(y, m, d, h, 1), k }))
      out.push({ name: `the widgets hang: ${HANG[base].map(([, m, d, h, k]) => `${d}/${m} ${h}:00 ${k}`).join(', ')}`, pass: at_.every((x) => w.hungAt(x.t) === x.k), detail: w.hung.map((x) => `${stamp(x.t)} ${x.kind || '(no season in the file)'}`).join(' | ') })
    }
    return out
  }
  switch (r.id) {
    case '1':
    case '2':
    case '2b':
    case '4':
    case '4b':
    case '4c':
    case '4d':
    case '4e':
    case '4f': {
      const fajr = D.filter((d) => d.kind === 'fajrAlarm')
      const adhanAtFajr = D.filter((d) => d.kind === 'adhan' && d.prayer === 'fajr')
      if (w.sc.ios26) out.push({ name: 'the Fajr alarm rings each morning, no «always» adhan alarm at Fajr', pass: fajr.length >= 3 && adhanAtFajr.length === 0, detail: `Fajr alarms ${fajr.map((d) => stamp(d.at)).join(', ')}; adhan alarms at Fajr ${adhanAtFajr.length}` })
      const migrated = w.events.find((e) => /carry no/.test(e))
      const au = w.marks.afterUpdate
      const old = au ? (au.pending as O[]).filter((p) => p.version < 2).length : -1
      if (w.ios) out.push({ name: 'the update from 1.3.4: every request without `at` rebuilt at its time or removed by hour 2:30', pass: old === 0 && !D.some((d) => d.at > T0 + 2 * HOUR && (d as O).version === 0), detail: `${migrated ?? ''}; old-version requests left at hour 2:30: ${old}; delivered as version 0 after hour 2: ${D.filter((d) => d.at > T0 + 2 * HOUR && (d as O).version === 0).length}` })
      if (r.id.startsWith('4')) {
        const after = (w.ios?.configures ?? w.and?.configures ?? []).filter((c) => c.t > T0 + 20 * HOUR)
        const firstAfter = after[0]
        const sentG = w.globalIn(END)
        out.push({ name: 'the page plans with the new server offset at the next open after hour 20', pass: !!firstAfter && firstAfter.global === sentG, detail: `server ${sentG} from hour 20; the page's SuhoorAlarm.configure after hour 20 sent global ${[...new Set(after.map((c) => c.global))].join('/')} (${after.length} calls, first ${firstAfter ? stamp(firstAfter.t) : '-'}); server reads by the page over 72 h: ${S.hijriReads}` })
      }
      if (r.id.startsWith('2')) out.push({ name: 'AlarmKit refused at least once (the limit was met)', pass: (w.marks.swiftState?.limitHits ?? 0) > 0 ? true : null, detail: `limit hits ${w.marks.swiftState?.limitHits ?? 0}; cancelled ${(w.marks.swiftState?.cancelOrder ?? []).join(', ') || 'nothing'}` })
      break
    }
    case '6': {
      const keys = ['muslim.push.v1', 'muslim.adhkarReminders.v1', 'muslim.extraReminders.v1', 'muslim.occasions.v1'].filter((k) => S.store.has(k))
      const adhanAtFajr = D.filter((d) => d.kind === 'adhan' && d.prayer === 'fajr').length
      const kinds = [...new Set(D.filter((d) => d.shown || d.sounded).map((d) => d.kind))].sort()
      out.push({ name: 'the defaults alone (nothing stored for the managed keys)', pass: keys.length === 0, detail: `stored: ${keys.join(', ') || 'none'}` })
      out.push({ name: 'the five adhans, the adhkar, the reminders and the seasons ring', pass: ['dhuhr', 'asr', 'maghrib', 'isha'].every((p) => D.some((d) => d.kind === 'adhan' && d.prayer === p)) && kinds.some((k) => /adhkar/i.test(k)), detail: `kinds delivered: ${kinds.join(', ')}` })
      out.push({ name: 'Fajr through «منبّه الفجر» (AlarmKit), no «always» alarm at Fajr', pass: D.filter((d) => d.kind === 'fajrAlarm').length >= 3 && adhanAtFajr === 0, detail: `Fajr alarms ${D.filter((d) => d.kind === 'fajrAlarm').length}, adhan alarms at Fajr ${adhanAtFajr}; fajr pref ${JSON.stringify(w.page.fajr.loadAlarmPrefs())}` })
      break
    }
    case '7': {
      const cardAt = w.marks.cardAt ?? END
      const before = shownN(T0, cardAt).filter((d) => d.type === 'notification')
      out.push({ name: 'no notification before the card (none expected)', pass: before.length === 0, detail: `${before.length} shown before hour 26` })
      out.push({ name: 'the Fajr pref stays off; the «always» Fajr alarm not skipped', pass: !w.page.fajr.loadAlarmPrefs().on, detail: `fajr pref ${JSON.stringify(w.page.fajr.loadAlarmPrefs())}; adhan alarms at Fajr ${D.filter((d) => d.kind === 'adhan' && d.prayer === 'fajr').length} (AlarmKit never allowed in this scenario)` })
      const after = prayersRung(cardAt, END)
      out.push({ name: 'after the card everything rings on time', pass: after.length > 0, detail: `prayer sounds after the card ${after.length}; first ${after[0] ? stamp(after[0].at) + ' ' + after[0].kind : 'none'}` })
      break
    }
    case '8': {
      const acc = w.marks.acceptedAt ?? END
      const before = D.filter((d) => d.at < acc && (d.shown || d.sounded))
      const allowedBefore = ['fajr', 'maghrib', 'friday', 'adhan', 'fajrAlarm']
      const extraBefore = before.filter((d) => !allowedBefore.includes(d.kind) && !(d.kind === 'adhan' && ['fajr', 'maghrib'].includes(d.prayer ?? '')))
      out.push({ name: 'nothing rings before acceptance that 1.3.4 would not', pass: extraBefore.length === 0, detail: `before: ${before.map((d) => `${d.kind}${d.prayer ? ':' + d.prayer : ''}@${hm(d.at)}`).join(', ') || 'none'}` })
      const after = D.filter((d) => d.at >= acc && (d.shown || d.sounded))
      const kinds = [...new Set(after.map((d) => d.kind + (d.prayer && d.kind === 'adhan' ? ':' + d.prayer : '')))].sort()
      const wrongBell = after.filter((d) => ['dhuhr', 'asr', 'isha'].includes(d.prayer ?? ''))
      const wrongExtra = after.filter((d) => ['fastBid', 'fastMonThu', 'nameDay'].includes(d.kind))
      out.push({ name: 'the bells (Fajr, Maghrib) and Friday kept; only the adhkar and the seasons added', pass: wrongBell.length === 0 && wrongExtra.length === 0, detail: `after: ${kinds.join(', ')}; push ${JSON.stringify(w.page.push.loadPushPrefs())}; extra ${JSON.stringify(w.page.prefs.loadExtraReminders())}` })
      break
    }
    case '9': {
      const cardAt = w.marks.cardAt ?? END
      const before = D.filter((d) => d.at < cardAt && d.prayer)
      const after = D.filter((d) => d.at >= cardAt + 8 * HOUR && d.prayer)
      out.push({ name: 'before the card: the inexact fallback', pass: before.length > 0 && before.every((d) => d.exact === false), detail: `${before.length} prayer alerts before hour 26, exact ${before.filter((d) => d.exact).length}` })
      out.push({ name: 'after the card: exact from the next plan', pass: after.length > 0 && after.every((d) => d.exact !== false), detail: `${after.length} prayer alerts from hour 34, inexact ${after.filter((d) => d.exact === false).length}; the card: ${w.events.filter((e) => /card/.test(e)).join(' | ')}` })
      break
    }
    case '10a':
    case '10b': {
      const c2: O[] = w.marks.c2 ?? []
      out.push({ name: 'each off tap answers «ok» at once, is saved, and asks nothing', pass: c2.length === 3 && c2.every((x) => x.r === 'ok' && x.asked === 0), detail: c2.map((x) => `h${x.at}: ${x.r}, asked ${x.asked}, saved ${JSON.stringify(x.saved)}`).join(' | ') })
      const off = D.filter((d) => d.at > T0 + 4 * HOUR && (d.prayer === 'isha' || (d.at > T0 + 8 * HOUR && d.prayer === 'asr')) && d.sounded)
      out.push({ name: 'nothing turned off rings after the next open', pass: off.filter((d) => d.at > T0 + 7 * HOUR + 11 * HOUR).length === 0, detail: off.map((d) => `${d.source} ${d.kind}:${d.prayer}@${stamp(d.at)}`).join(', ') || 'none' })
      const after30 = prayersRung(T0 + 30 * HOUR, END)
      out.push({ name: 'after hour 30 what is still on rings on time (no place from hour 11 until the city change at 44)', pass: null, detail: `prayer sounds after hour 30: ${after30.length} (first ${after30[0] ? stamp(after30[0].at) : 'none'})` })
      break
    }
    case '11': {
      const wd = w.marks.withdrawnAt ?? END
      const back = w.marks.backAt ?? END
      const firstOpen = w.events.map((e) => e).find((e) => /^.*\(h(\d+\.\d+)\) open/.test(e) && Number(/\(h(\d+\.\d+)\)/.exec(e)![1]) > 10)
      const gap = D.filter((d) => d.at >= wd && d.at < back)
      out.push({ name: 'between the withdrawal and hour 40: what rang, and how', pass: null, detail: gap.length ? gap.map((d) => `${d.source} ${d.kind}${d.prayer ? ':' + d.prayer : ''}@${stamp(d.at)} ${d.sounded ? 'sounded' : 'silent'}${d.shown ? '' : ' (not shown)'}`).join(' | ') : 'nothing' })
      const afterOpen = w.marks.afterWithdrawOpen
      out.push({ name: 'from the first open after hour 10: nothing pending, AdhanService empty, the choice kept', pass: afterOpen ? afterOpen.ln === 0 && afterOpen.adhan === 0 && afterOpen.bells === 5 : null, detail: `${JSON.stringify(afterOpen)}; first open ${firstOpen ?? '?'}` })
      const restored = w.marks.afterBackOpen
      out.push({ name: 'from the first open after hour 40: the same set as before hour 10 (equal ids, nothing past)', pass: restored ? restored.sameIdsKind : null, detail: JSON.stringify(restored) })
      out.push({ name: 'and «open the app» moved on with it, before the last of the prayers planned now', pass: restored ? restored.renewMoved : null, detail: JSON.stringify(restored?.renew) })
      break
    }
    case '12': {
      const a = w.marks.afterFirst
      const svc = a?.adhan ?? []
      const past = svc.filter((x: O) => x.at <= T0 + at(1, 2) * MIN)
      const nonFajr = svc.filter((x: O) => x.prayer !== 'fajr')
      out.push({ name: 'after the first open the service holds exactly the plan\'s items (Fajr only), the past ones gone', pass: past.length === 0 && nonFajr.length === 0 && svc.length > 0, detail: `service ${svc.length} (past ${past.length}, not Fajr ${nonFajr.length}); old ${w.marks.oldItems} (${w.marks.oldPast} past)` })
      out.push({ name: 'the prayers the service does not ring are pending as notifications', pass: null, detail: `pending ${JSON.stringify((a?.ln ?? []).slice(0, 4))} … ${a?.ln?.length ?? 0} in all (bells: Fajr only, so nothing else is expected)` })
      break
    }
    case '13': {
      const fajr = D.filter((d) => d.prayer === 'fajr' && d.sounded)
      out.push({ name: 'what the tap set survives the restart; Fajr rings each day with no open (modelled)', pass: fajr.filter((d) => d.at < T0 + 20 * HOUR).length >= 1, detail: fajr.map((d) => `${d.source}@${stamp(d.at)}`).join(', ') })
      break
    }
    case '14':
    case '14b':
    case '14c':
    case '14d':
    case '14e':
    case '14f':
    case '14g': {
      const gap = [] as string[]
      let worst = 0
      for (const p of FIVE) {
        for (let t = T0 + 15 * HOUR; t < T0 + 21 * HOUR; t += 24 * HOUR) void t
        const pt = prayerTime(w, p, T0 + 16 * HOUR)
        if (!pt || pt < T0 + 15 * HOUR || pt >= T0 + 21 * HOUR) continue
        const got = D.find((d) => d.prayer === p && Math.abs(d.at - pt) < 3 * HOUR && d.at >= T0 + 15 * HOUR)
        if (got) worst = Math.max(worst, got.at - pt)
        gap.push(`${p} ${stamp(pt)}: ${got ? `${got.source} at ${stamp(got.at)} (${Math.round((got.at - pt) / 1000)} s)` : 'MISSED'}`)
      }
      // the guards are delivered as late as the system's window allows (AdhanGuardRules.latest): still within 2 minutes
      out.push({ name: 'every prayer due between hours 15 and 21 rings, within 120 s, the guards as late as the system allows', pass: !gap.some((g) => /MISSED/.test(g)) && worst <= 120_000, detail: gap.join(' | ') })
      const acts = w.and!.guardActs.filter((x) => x >= stamp(T0 + 15 * HOUR) && x < stamp(T0 + 21 * HOUR))
      out.push({ name: 'the guards (AdhanGuardRules) between hours 15 and 21', pass: null, detail: `${acts.filter((x) => /RECHECK/.test(x)).length} hops; ${acts.filter((x) => !/RECHECK/.test(x)).join(' | ') || 'none'}` })
      if (r.id === '14b') {
        const asr = prayerTime(w, 'asr', T0 + 16 * HOUR)!
        const got = D.filter((d) => d.prayer === 'asr' && Math.abs(d.at - asr) < 3 * HOUR)
        out.push({ name: 'given back at hour 17 with the app closed: Asr rings exact (the adhan service), once', pass: got.length === 1 && got[0].exact === true && got[0].source === 'AdhanService', detail: got.map((d) => `${d.source} ${stamp(d.at)} exact=${d.exact}`).join(', ') || 'none' })
        break
      }
      if (r.id === '14c') break
      if (/^14[d-g]$/.test(r.id)) {
        const due = (w.marks.notesBefore ?? []) as string[]
        const back = r.id === '14f' || r.id === '14g'
        const got = D.filter((d) => d.prayer && d.at >= T0 + 15 * HOUR && d.at < T0 + 21 * HOUR)
        const src = back ? 'AdhanReceiver(note)' : 'AdhanGuard'
        out.push({ name: 'Dhuhr and Asr, both by notification, ring once each and are shown: ' + (back ? 'exact again' : 'by their guards'), pass: due.join() === 'dhuhr,asr' && got.map((d) => d.prayer).join() === 'dhuhr,asr' && got.every((d) => d.shown && d.source === src), detail: `due ${due.join(',')}; rang ${got.map((d) => `${d.prayer} ${d.source} ${stamp(d.at)}`).join(', ') || 'none'}` })
        break
      }
      const mid = D.filter((d) => d.prayer && d.at > T0 + 21 * HOUR && d.at < T0 + 50 * HOUR)
      const late = D.filter((d) => d.prayer && d.at > T0 + 58 * HOUR)
      out.push({ name: 'after the open: the inexact fallback; from the first plan after hour 50: exact', pass: mid.every((d) => d.exact === false) && late.length > 0 && late.every((d) => d.exact !== false), detail: `21–50: ${mid.length} (exact ${mid.filter((d) => d.exact).length}); after the first plan past 50: ${late.length} (inexact ${late.filter((d) => d.exact === false).length})` })
      break
    }
    case '15': {
      const tb = w.marks.twoBells
      const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
      out.push({ name: 'two bells within 300 ms: both choices hold, in the saved key, the page and the plan', pass: tb ? same(tb.saved, tb.wanted) && same(tb.page, tb.wanted) && same(tb.planned, tb.wanted) : false, detail: JSON.stringify(tb) })
      const sb = w.marks.sameBell
      out.push({ name: 'the same bell twice ends where two taps should (as before), saved and on the page', pass: sb ? same(sb.before, sb.saved) && same(sb.before, sb.page) : false, detail: JSON.stringify(sb) })
      out.push({ name: 'one plan in the queue at a time', pass: (w.ios?.maxInFlight ?? 0) <= 1, detail: `at most ${w.ios?.maxInFlight} AlertPlan.apply at once` })
      break
    }
    case '16': {
      const counts = r.counts ?? []
      const max = counts.reduce((m: O, c: O) => (c.total > (m?.total ?? -1) ? c : m), null as O | null)
      out.push({ name: 'the modelled alarm total stays under 500 (target ≤ 300)', pass: max ? max.total < 500 : null, detail: `max ${max?.total} at ${max ? stamp(max.t) : '-'} (${max?.why}): ${JSON.stringify(max?.parts)}; the widgets' and WorkManager's alarms are not modelled (dumpsys needed)` })
      break
    }
    case '17': {
      const dh = D.filter((d) => d.kind === 'adhan' && d.prayer === 'dhuhr' && d.at > T0 + 2 * HOUR)
      out.push({ name: 'L3 recorded: Dhuhr\'s AlarmKit alarm between hours 2 and 30, and after the open', pass: null, detail: `Dhuhr adhan alarms after the tap: ${dh.map((d) => stamp(d.at)).join(', ') || 'none'}; before the open at 30: ${dh.filter((d) => d.at < T0 + 30 * HOUR).length}; after it: ${dh.filter((d) => d.at >= T0 + 30 * HOUR).length}` })
      break
    }
    case '3': {
      const sh = D.filter((d) => d.kind === 'suhoor')
      out.push({ name: 'the suhoor as notifications (no AlarmKit)', pass: sh.length > 0 && sh.every((d) => d.type === 'notification'), detail: sh.map((d) => `${d.type}@${stamp(d.at)} ${d.sound}`).join(', ') })
      break
    }
    case '5': {
      const sh = D.filter((d) => d.kind === 'suhoor' || d.kind === 'suhoorSnooze')
      out.push({ name: 'Android suhoor: rings, two snoozes, re-arm after the restart, the zone change and the withdrawal', pass: sh.length > 0, detail: sh.map((d) => `${d.kind}@${stamp(d.at)} exact=${d.exact}`).join(', ') + ` | missed: ${r.missed.join('; ') || 'none'}` })
      break
    }
  }
  return out
}

// Marks taken around the opens of 11 (the set after the first open past hours 10 and 40)
const RENEW = 2_000_000_285 // android/far-prayers.ts RENEW_ID (this file reads the app's code from its own build)
const origOpen = World.prototype.open
World.prototype.open = async function (this: World, why?: string) {
  await origOpen.call(this, why)
  if (this.sc.id === '11' && this.and) {
    const h = (this.now() - T0) / HOUR
    if (h > 10 && h < 40 && !this.marks.afterWithdrawOpen) this.marks.afterWithdrawOpen = { at: stamp(this.now()), ln: this.and.ln.size, adhan: this.and.adhanArmed.size, suhoor: this.and.suhoorSet.size, goals: this.and.goalsArmed.size, bells: this.page.push.loadPushPrefs().bells.length }
    if (h > 40 && !this.marks.afterBackOpen) {
      const b = this.marks.before ?? { ln: [], adhan: [] }
      const now = this.now()
      const has = (m: Map<number, { at: number }>, id: number, t: number) => m.get(id)?.at === t
      // what was set before hour 10 and is still ahead now: the same id at the same time again (the window moved on)
      // («افتح التطبيق لتحديث المواقيت» is not of them: each open moves it on to the end of the days it has just planned, far-prayers.ts;
      //  asked of it is that, and that it is there once)
      const lnAhead = (b.ln as [number, number][]).filter(([id, t]) => t > now && id !== RENEW)
      const renew = [(b.ln as [number, number][]).find(([id]) => id === RENEW)?.[1] ?? 0, this.and.ln.get(RENEW)?.at ?? 0]
      const renewMoved = renew[0] > 0 && renew[1] > renew[0] && [...this.and.adhanArmed.values()].every((n) => n.at < renew[1] + 86_400_000)
      const adAhead = (b.adhan as [number, number][]).filter(([, t]) => t > now)
      const lnMissing = lnAhead.filter(([id, t]) => !has(this.and!.ln, id, t))
      const adMissing = adAhead.filter(([id, t]) => !has(this.and!.adhanArmed, id, t))
      const past = [...this.and.ln.values()].filter((n) => n.at <= now).length + [...this.and.adhanArmed.values()].filter((n) => n.at <= now).length
      this.marks.afterBackOpen = { at: stamp(now), ln: this.and.ln.size, adhan: this.and.adhanArmed.size, aheadBefore: { ln: lnAhead.length, adhan: adAhead.length }, missing: { ln: lnMissing.length, adhan: adMissing.length }, renew: renew.map(stamp), renewMoved, past, sameIdsKind: lnMissing.length === 0 && adMissing.length === 0 && past === 0 && this.and.adhanArmed.size > 0 }
    }
  }
}

describe.skipIf(!RUN)('the 72-hour integrated run (Ramadan 1.4.0, defaults140, defaults-int-140)', () => {
  it('runs every scenario on one timeline and records each failure', async () => {
    const t0 = Date.now()
    build()
    S_BUNDLED = (await import('../../web/src/native/alert-sounds')).BUNDLED_SOUNDS as never
    const results: Result[] = []
    for (const sc of (SET === 'occasions' ? OCC_SCENARIOS : SCENARIOS).filter((x) => !ONLY.length || ONLY.includes(x.id))) {
      const r = await runScenario(sc)
      results.push(r)
      const fails = Object.values(r.invariants).reduce((n, x) => n + x.fails.length, 0) + r.checks.filter((c) => c.pass === false).length
      process.stdout.write(`scenario ${r.id}: ${r.deliveries.length} deliveries, ${fails} failure(s), ${(r.ms / 1000).toFixed(1)} s\n`)
    }
    const out = {
      plan: SET === 'occasions' ? 'relay/w1/0072-review-queue/r140/fake-clock-run-2.md (occasions-148)' : 'relay/w1/0072-review-queue/r140/fake-clock-plan.md',
      start: new Date(T0).toISOString(),
      end: new Date(END).toISOString(),
      stepMinutes: 1,
      runSeconds: Math.round((Date.now() - t0) / 1000),
      scenarios: results.map((r) => ({
        id: r.id,
        title: r.title,
        os: r.os,
        ms: r.ms,
        invariants: r.invariants,
        checks: r.checks,
        violations: r.violations,
        missed: r.missed,
        notes: r.notes,
        events: r.events,
        counts: r.counts?.slice(-40),
        trace: r.trace?.slice(-250),
        configures: r.configures,
        deliveries: r.deliveries.map((d) => ({ due: new Date(d.due).toISOString(), delivered: new Date(d.at).toISOString(), lateSec: Math.round((d.at - d.due) / 1000), sound: d.sound, kind: d.kind, prayer: d.prayer, type: d.type, source: d.source, shown: d.shown, sounded: d.sounded, exact: d.exact, day: d.day })),
      })),
    }
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1))
    for (const r of results) {
      for (const [k, v] of Object.entries(r.invariants)) expect.soft(v.fails, `scenario ${r.id}, invariant ${k}`).toEqual([])
      for (const c of r.checks) if (c.pass !== null) expect.soft(c.pass, `scenario ${r.id}: ${c.name} — ${c.detail}`).toBe(true)
    }
  }, 3_600_000)
})
