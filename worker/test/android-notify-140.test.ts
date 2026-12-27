// Conditions C1 and C2 of the independent review of defaults-140 (relay/w1/0072-review-queue/defaults140/
// independent-review-1213.md), and A-AND1 of RND-03 (relay/w1/DECISIONS-PENDING.md «من RND-03»: on Android 14 a Fajr
// bell tap saved the choice and scheduled nothing in the same session).
//
// C1: Capacitor's plugin object is a Proxy that answers every property name with a function (@capacitor/core 8.5.3,
// dist/index.js registerPlugin: `get(_, prop) … default: return createPluginMethodWrapper(prop)`), so the raw
// LocalNotifications handed to notify.ts on Android had an `apply`, and `if (api.apply)` took the iPhone's path; its call
// then rejected («"LocalNotifications.apply()" is not implemented on android»). Here the phone is the real @capacitor/core
// with an Android bridge whose plugin headers are the plugins' own @PluginMethod lists, and a fake native side behind
// `nativePromise`: the same proxy the app gets on the phone, not a hand-made object without `apply`.
// C2: a tap that only turns things off is saved at once, with no permission or place asked.
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Pending = { id: number; at: number; kind?: string; n?: Record<string, unknown> }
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
    display: 'granted' as 'granted' | 'denied' | 'prompt',
    asked: 0,
    pending: [] as Pending[],
    /** AdhanService's kept alarms (AdhanAlarmPlugin.schedule replaces them all). */
    adhan: [] as { id: number; prayer: string }[],
    /** Everything AdhanService.schedule was last given, the notes (a guard alone) too. */
    given: [] as { id: number; at: number; prayer: string; note?: boolean }[],
    /** «Alarms & reminders» granted. */
    exact: true,
    /** Every call that reached the native side, «Plugin.method». */
    calls: [] as string[],
    /** The iPhone's AlertPlan.apply calls (the plan in one call). */
    applied: [] as Record<string, unknown>[][],
    /** Whether the phone carries the Doha opening (AlertSounds.status `bundled`, add-on 0072-add245 §1.3). */
    files: false,
    /** 1.4.0's defaults read as live (first-run-defaults.ts rawWithDefault), for the integration's joint case (C-a). */
    live: false,
  }
  // No network in this test: the server's Hijri offset and manifest fall back as offline.
  globalThis.fetch = (async () => {
    throw new Error('no network in this test')
  }) as typeof fetch
  // The Android plugins' own @PluginMethod lists: @capacitor/local-notifications 8.3.1 LocalNotificationsPlugin.kt and
  // web/android/…/adhan/AdhanAlarmPlugin.java. No `apply` on Android.
  const LN = ['schedule', 'update', 'cancel', 'cancelAll', 'getPending', 'registerActionTypes', 'areEnabled', 'getDeliveredNotifications', 'getByIds', 'getAll', 'removeDeliveredNotifications', 'removeDeliveredNotificationsById', 'removeAllDeliveredNotifications', 'createChannel', 'deleteChannel', 'listChannels', 'checkPermissions', 'requestPermissions', 'changeExactNotificationSetting', 'checkExactNotificationSetting']
  const ADHAN = ['status', 'openExactSettings', 'dnd', 'openDndSettings', 'openAppSettings', 'stop', 'schedule']
  const SOUNDS = ['status', 'prepare', 'channels', 'voices', 'synthesize', 'preview', 'stopPreview']
  // the file names RND-03's phone gave AdhanService.schedule (logs/android-logcat-alerts.txt 18:14:25)
  const BUNDLED = { 'adhan-fajr-short': 'muslim-adhan-fajr-short-3b6884c69707.m4a', 'adhan-short': 'muslim-adhan-short-3b6884c69707.m4a' }
  type O = Record<string, unknown> & { notifications?: { id: number; schedule?: { at: string | Date }; extra?: { kind?: string } }[]; items?: { id: number; prayer: string }[] }
  const native: Record<string, Record<string, (o: O) => unknown>> = {
    LocalNotifications: {
      checkPermissions: () => ({ display: state.display }),
      requestPermissions: () => {
        state.asked++
        if (state.display === 'prompt') state.display = 'granted'
        return { display: state.display }
      },
      getPending: () => ({ notifications: state.pending.map((p) => ({ id: p.id, title: '', body: '' })) }),
      cancel: (o) => {
        const ids = new Set((o.notifications ?? []).map((n) => Number(n.id)))
        state.pending = state.pending.filter((p) => !ids.has(p.id))
        return {}
      },
      schedule: (o) => {
        if (state.display !== 'granted') throw new Error('schedule() without the permission')
        for (const n of o.notifications ?? []) {
          if (state.pending.some((p) => p.id === n.id)) throw new Error(`duplicate id ${n.id}`)
          state.pending.push({ id: n.id, at: new Date(n.schedule!.at).getTime(), kind: n.extra?.kind, n })
        }
        return { notifications: (o.notifications ?? []).map((n) => ({ id: n.id })) }
      },
      checkExactNotificationSetting: () => ({ exact_alarm: state.exact ? 'granted' : 'denied' }),
    },
    AdhanService: {
      status: () => ({ exact: state.exact, sdk: 34 }),
      schedule: (o) => {
        // a `note` item is only a guard for a prayer the plugin's notification rings (AdhanGuardRules, F4), no adhan alarm
        state.given = (o.items ?? []) as unknown as typeof state.given
        state.adhan = (o.items ?? []).filter((i) => !(i as { note?: boolean }).note).map((i) => ({ id: i.id, prayer: i.prayer }))
        return { scheduled: state.adhan.length }
      },
    },
    AlertSounds: {
      status: () => ({ ready: {}, ...(state.files ? { bundled: BUNDLED } : {}) }),
      channels: () => ({ ready: {} }),
    },
    AlertPlan: {
      apply: (o) => {
        state.applied.push((o.notifications ?? []) as unknown as Record<string, unknown>[])
        return { added: (o.notifications ?? []).length, removed: 0, kept: 0, dropped: 0, migrated: 0, silenced: 0, refused: 0 }
      },
    },
  }
  const g = globalThis as Record<string, unknown>
  g.androidBridge = { postMessage() {} }
  g.Capacitor = {
    PluginHeaders: [
      { name: 'LocalNotifications', methods: LN.map((name) => ({ name, rtype: 'promise' })) },
      { name: 'AdhanService', methods: ADHAN.map((name) => ({ name, rtype: 'promise' })) },
      { name: 'AlertSounds', methods: SOUNDS.map((name) => ({ name, rtype: 'promise' })) },
      // Only the iPhone has it (web/ios/App/App/AlertPlan.swift); listed so the iPhone case below can reach it.
      { name: 'AlertPlan', methods: ['apply', 'log', 'late'].map((name) => ({ name, rtype: 'promise' })) },
    ],
    nativePromise: async (plugin: string, method: string, options?: O) => {
      state.calls.push(`${plugin}.${method}`)
      const f = native[plugin]?.[method]
      if (!f) throw Object.assign(new Error(`${plugin}.${method}: not answered by this test's phone`), { code: 'UNIMPLEMENTED' })
      return f(options ?? {})
    },
  }
  /** Switch the phone between Android and the iPhone (Capacitor reads its bridge at every getPlatform()). */
  const os = (p: 'android' | 'ios') => {
    if (p === 'android') {
      g.androidBridge = { postMessage() {} }
      delete g.webkit
    } else {
      delete g.androidBridge
      g.webkit = { messageHandlers: { bridge: { postMessage() {} } } }
    }
  }
  return { state, os }
})

// The loaders read 1.4.0's defaults as with DEFAULTS_LIVE on only when a test says so (its committed value is never read,
// review of defaults-140 C5); every other test reads the keys exactly as stored, as before.
vi.mock('../../web/src/native/first-run-defaults', async (orig) => {
  const m = await orig<typeof import('../../web/src/native/first-run-defaults')>()
  return { ...m, rawWithDefault: (key: string, d: Parameters<typeof m.rawWithDefault>[1]) => m.rawWithDefault(key, { ...d, live: d.live ?? phone.state.live }) }
})

const { LocalNotifications } = await import('../../web/node_modules/@capacitor/local-notifications/dist/plugin.cjs.js')
const { Capacitor } = await import('../../web/node_modules/@capacitor/core/dist/index.cjs.js')
const device = await import('../../web/src/native/device')
const { loadPushPrefs, savePushPrefs } = await import('../../web/src/v2/daily/push')
const { applyLocal, reschedule } = await import('../../web/src/native/notify')
const { saveAdhkarReminders, loadAdhkarReminders } = await import('../../web/src/native/alert-prefs')
type AlertPrefs = import('../../web/src/native/notify').AlertPrefs
type AlertContext = import('../../web/src/native/notify').AlertContext
type NotifyApi = import('../../web/src/native/notify').NotifyApi

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const RIYADH = { lat: 24.688, lng: 46.722, timeZone: 'Asia/Riyadh', name: 'Riyadh', nameLang: 'en', source: 'city' as const }
const s = phone.state

beforeEach(() => {
  phone.os('android')
  s.store.clear()
  s.store.set('muslim.place.v1', JSON.stringify(RIYADH))
  s.display = 'granted'
  s.asked = 0
  s.pending = []
  s.adhan = []
  s.given = []
  s.exact = true
  s.calls = []
  s.applied = []
  s.files = false
  s.live = false
})
const fajrRings = () => s.pending.filter((p) => p.kind === 'fajr').length + s.adhan.filter((a) => a.prayer === 'fajr').length

describe('C1: the plugin proxy on Android (Capacitor 8.5.3)', () => {
  it('the real proxy answers any name with a function, and its `apply` rejects as not implemented on android', async () => {
    expect(Capacitor.getPlatform()).toBe('android')
    const raw = LocalNotifications as unknown as Record<string, unknown>
    expect(typeof raw.apply).toBe('function')
    expect(typeof raw.anyNameAtAll).toBe('function')
    await expect((raw.apply as (o: unknown) => Promise<unknown>)({ notifications: [] })).rejects.toThrow('"LocalNotifications.apply()" is not implemented on android')
    // The raw proxy through the shared plan: the iPhone's branch is taken, nothing is scheduled.
    const ctx: AlertContext = { place: RIYADH, method: 'UmmAlQura', asr: 'shafi', lang: 'en', platform: 'android' }
    await expect(reschedule(LocalNotifications as unknown as NotifyApi, { bells: ['fajr'], ward: false }, ctx)).rejects.toThrow('not implemented on android')
    expect(s.calls).not.toContain('LocalNotifications.schedule')
  })

  it('a Fajr bell tap (A-AND1) holds and schedules in the same tap, the adhan service included', async () => {
    const r = await device.applyNativeAlerts({ bells: ['fajr'], ward: false }, RIYADH, 'en')
    expect(r).toBe('ok')
    expect(loadPushPrefs()).toEqual({ bells: ['fajr'], ward: false })
    expect(s.calls).not.toContain('LocalNotifications.apply')
    // Fajr rings: its notification (no adhan file on this phone, so its channel) or the adhan service's alarm.
    expect(fajrRings()).toBeGreaterThan(0)
    expect(s.pending.every((p) => p.at > Date.now())).toBe(true)
    // The tap told the adhan service its plan, as an open does.
    expect(s.calls).toContain('AdhanService.schedule')

    // With the Doha opening on the phone and «الأذان يُسمع دائمًا» (the default): Fajr rings through the adhan service,
    // set by the tap itself, and has no plain notification beside it (notify.ts alarmRings: one sound per prayer).
    s.files = true
    s.pending = []
    s.adhan = []
    savePushPrefs({ bells: [], ward: false })
    expect(await device.applyNativeAlerts({ bells: ['fajr'], ward: false }, RIYADH, 'en')).toBe('ok')
    expect(s.adhan.length).toBeGreaterThan(0)
    expect(s.adhan.every((a) => a.prayer === 'fajr')).toBe(true)
    expect(s.pending.filter((p) => p.kind === 'fajr')).toEqual([])
  })

  it('an open plans the same set; ten opens change nothing (release safety (ج)2, the fourth constant)', async () => {
    savePushPrefs({ bells: ['fajr', 'dhuhr'], ward: false })
    expect(await device.rescheduleAlerts('en')).toBeGreaterThan(0)
    const first = s.pending.map((p) => p.id).sort((a, b) => a - b)
    expect(first.length).toBeGreaterThan(0)
    for (let i = 0; i < 10; i++) await device.rescheduleAlerts('en')
    expect(s.pending.map((p) => p.id).sort((a, b) => a - b)).toEqual(first)
    expect(s.calls).not.toContain('LocalNotifications.apply')
  })

  it('everything off by a tap clears the adhan service alarms an open had set (the empty plan reaches it)', async () => {
    savePushPrefs({ bells: ['fajr'], ward: false })
    await device.rescheduleAlerts('en')
    // what an earlier open left with the adhan service (RND-03: 59 alarms after the reopen)
    s.adhan = [{ id: 665601, prayer: 'fajr' }]
    s.calls = []
    const r = await device.applyNativeAlerts({ bells: [], ward: false }, RIYADH, 'en')
    expect(r).toBe('ok')
    expect(loadPushPrefs()).toEqual({ bells: [], ward: false })
    expect(s.pending).toEqual([])
    expect(s.calls).toContain('AdhanService.schedule')
    expect(s.adhan).toEqual([])
  })

  it('an open with everything off clears them too', async () => {
    savePushPrefs({ bells: [], ward: false })
    s.adhan = [{ id: 665601, prayer: 'fajr' }]
    s.pending = [{ id: 665601, at: Date.now() + 3600_000, kind: 'fajr' }]
    expect(await device.rescheduleAlerts('en')).toBe(0)
    expect(s.pending).toEqual([])
    expect(s.adhan).toEqual([])
  })
})

describe('C2: a tap that only turns things off is saved at once (Android, through the device side)', () => {
  it('one bell off while another stays on: no permission asked, no place needed, saved even when refused', async () => {
    for (const display of ['denied', 'prompt'] as const) {
      savePushPrefs({ bells: ['fajr', 'dhuhr'], ward: false })
      s.display = display
      s.asked = 0
      expect(await device.applyNativeAlerts({ bells: ['fajr'], ward: false }, RIYADH, 'en'), display).toBe('ok')
      expect(s.asked, display).toBe(0)
      expect(loadPushPrefs(), display).toEqual({ bells: ['fajr'], ward: false })
    }
    // no place yet: still saved, nothing asked
    s.store.delete('muslim.place.v1')
    s.display = 'granted'
    savePushPrefs({ bells: ['fajr', 'dhuhr'], ward: false })
    expect(await device.applyNativeAlerts({ bells: ['fajr'], ward: false }, null, 'en')).toBe('ok')
    expect(loadPushPrefs()).toEqual({ bells: ['fajr'], ward: false })
  })

  it('the khatma (ward) reminder off from its page while a bell is on and the adhan key is stored: saved at once, «ok»', async () => {
    // The page's own call (web/src/v2/reading/Ward.tsx toggleReminder): applyAlerts({ ...loadPushPrefs(), ward }).
    // Before C2 it answered «denied» or «no_place» and kept `ward: true` in storage, so the reminder rang once the
    // permission came later, and on «no_place» the page left its switch on (the defaults-cond-140 agent's case).
    const { applyAlerts } = await import('../../web/src/v2/daily/push')
    const { saveAdhanPrefs, ADHAN_DEFAULTS } = await import('../../web/src/native/adhan-prefs')
    for (const [display, place] of [['denied', RIYADH], ['prompt', RIYADH], ['granted', null], ['denied', null]] as const) {
      s.store.clear()
      if (place) s.store.set('muslim.place.v1', JSON.stringify(place))
      saveAdhanPrefs({ ...ADHAN_DEFAULTS, iqama: { ...ADHAN_DEFAULTS.iqama, on: true } })
      savePushPrefs({ bells: ['fajr'], ward: true })
      s.display = display
      s.asked = 0
      const why = `${display}, place ${!!place}`
      expect(await applyAlerts({ ...loadPushPrefs(), ward: false }, { place: place, method: 'UmmAlQura', asr: 'shafi', lang: 'en' }), why).toBe('ok')
      expect(loadPushPrefs(), why).toEqual({ bells: ['fajr'], ward: false })
      expect(s.asked, why).toBe(0)
    }
  })

  it('an adhkar reminder off while a bell stays on, permission refused: saved', async () => {
    savePushPrefs({ bells: ['fajr'], ward: false })
    saveAdhkarReminders({ morning: true, evening: true, morningMin: 15, eveningMin: 15 })
    s.display = 'denied'
    expect(await device.applyAdhkarReminders({ morning: false, evening: true, morningMin: 15, eveningMin: 15 }, 'en')).toBe('ok')
    expect(loadAdhkarReminders().morning).toBe(false)
    expect(s.asked).toBe(0)
  })

  it('turning a new one on still asks once from the tap, and a refusal is not saved', async () => {
    savePushPrefs({ bells: ['fajr'], ward: false })
    s.display = 'prompt'
    expect(await device.applyNativeAlerts({ bells: ['fajr', 'dhuhr'], ward: false }, RIYADH, 'en')).toBe('ok')
    expect(s.asked).toBe(1)
    expect(loadPushPrefs().bells).toEqual(['fajr', 'dhuhr'])
    s.display = 'denied'
    expect(await device.applyNativeAlerts({ bells: ['fajr', 'dhuhr', 'asr'], ward: false }, RIYADH, 'en')).toBe('denied')
    expect(loadPushPrefs().bells).toEqual(['fajr', 'dhuhr'])
  })
})

describe('C2 in the shared code (notify.ts applyLocal)', () => {
  /** The system's pending notifications, a plain object as the iPhone's and Android's wrappers give it. */
  function plain(display: 'granted' | 'denied' | 'prompt' = 'granted') {
    const st = { display, asked: 0, pending: [] as number[] }
    const api: NotifyApi = {
      checkPermissions: async () => ({ display: st.display }) as never,
      requestPermissions: async () => {
        st.asked++
        if (st.display === 'prompt') st.display = 'granted'
        return { display: st.display } as never
      },
      getPending: async () => ({ notifications: st.pending.map((id) => ({ id, title: '', body: '' })) }),
      cancel: async (o) => void (st.pending = st.pending.filter((id) => !o.notifications.some((n) => n.id === id))),
      schedule: async (o) => {
        st.pending.push(...o.notifications.map((n) => n.id))
        return { notifications: o.notifications.map((n) => ({ id: n.id })) }
      },
      checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }) as never,
    }
    return { st, api }
  }
  const ctx: AlertContext = { place: RIYADH, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', platform: 'ios' }
  const base: AlertPrefs = {
    bells: ['fajr', 'dhuhr'],
    ward: true,
    adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 },
    extra: { friday: true, fastBid: true, fastMonThu: false, nameDay: false, fridayMin: 60, fastBidMin: 30, fastMonThuMin: 30, nameDayMin: 30 },
    pre: { on: true, min: 10 },
    iqama: { on: true, min: { fajr: 20, dhuhr: 15, asr: 15, maghrib: 10, isha: 15 } },
    occasions: { on: true, off: [] },
    wird: { on: true, prayer: 'fajr', min: 30 },
    stories: { on: true, time: '09:00', every: 1, types: ['qudsi', 'name'], from: null },
  }
  const offs: [string, AlertPrefs][] = [
    ['a bell', { ...base, bells: ['fajr'] }],
    ['the portion reminder', { ...base, ward: false }],
    ['the morning adhkar', { ...base, adhkar: { ...base.adhkar!, morning: false } }],
    ['Friday', { ...base, extra: { ...base.extra!, friday: false } }],
    ['the alert before the prayers', { ...base, pre: { ...base.pre!, on: false } }],
    ['the iqama', { ...base, iqama: { ...base.iqama!, on: false } }],
    ['the seasons', { ...base, occasions: { on: false, off: [] } }],
    ['the wird', { ...base, wird: { ...base.wird!, on: false } }],
    ['«قصة وفائدة»', { ...base, stories: { ...base.stories!, on: false } }],
  ]

  it('each feature turned off, the others on: saved, no permission asked, whatever the answer, with or without a place', async () => {
    for (const [what, next] of offs) {
      for (const display of ['denied', 'prompt', 'granted'] as const) {
        for (const place of [RIYADH, null]) {
          const { st, api } = plain(display)
          const saved: AlertPrefs[] = []
          expect(await applyLocal(api, next, { ...ctx, place }, (p) => saved.push(p), undefined, { was: base }), `${what} ${display} ${!!place}`).toBe('ok')
          expect(saved, what).toEqual([next])
          expect(st.asked, what).toBe(0)
        }
      }
    }
  })

  it('what turns something on keeps the old contract: asked once, refused not saved, no place says so', async () => {
    const was: AlertPrefs = { ...base, bells: ['fajr'] }
    const prompt = plain('prompt')
    const saved: AlertPrefs[] = []
    expect(await applyLocal(prompt.api, base, ctx, (p) => saved.push(p), undefined, { was })).toBe('ok')
    expect(prompt.st.asked).toBe(1)
    const denied = plain('denied')
    expect(await applyLocal(denied.api, base, ctx, (p) => saved.push(p), undefined, { was })).toBe('denied')
    expect(await applyLocal(denied.api, base, { ...ctx, place: null }, (p) => saved.push(p), undefined, { was })).toBe('no_place')
    expect(saved).toEqual([base])
    // A season turned back on while the switch is on is a new one.
    const seasonBack = plain('denied')
    expect(await applyLocal(seasonBack.api, base, ctx, () => undefined, undefined, { was: { ...base, occasions: { on: true, off: ['shawwal'] } } })).toBe('denied')
    // A change that turns nothing off (a minute) is not «only off»: the path stays as it was.
    const minutes = plain('denied')
    expect(await applyLocal(minutes.api, { ...base, pre: { on: true, min: 15 } }, ctx, () => undefined, undefined, { was: base })).toBe('denied')
  })

  it('a tap that turns everything off hands the empty plan to onPlan (the adhan service on Android)', async () => {
    const { api } = plain('granted')
    const plans: unknown[][] = []
    const onPlan = async (p: unknown[]) => void plans.push(p)
    expect(await applyLocal(api, { bells: [], ward: false }, { ...ctx, platform: 'android' }, () => undefined, undefined, { was: { bells: ['fajr'], ward: false }, onPlan })).toBe('ok')
    expect(plans).toEqual([[]])
    // and a tap that turns one on hands it the plan
    expect(await applyLocal(api, { bells: ['fajr'], ward: false }, { ...ctx, platform: 'android' }, () => undefined, undefined, { was: { bells: [], ward: false }, onPlan })).toBe('ok')
    expect(plans).toHaveLength(2)
    expect((plans[1] as { kind: string }[]).some((a) => a.kind === 'fajr')).toBe(true)
  })
})

describe('the integration line (defaults-int-140): the review\'s condition 2 and C-a', () => {
  const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
  /** Bells through the adhan service (the Doha opening on the phone, the adhan always heard: the defaults) and the adhkar
   *  as plain notifications: both kinds held before the permission goes. */
  async function ringing() {
    s.files = true
    savePushPrefs({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false })
    saveAdhkarReminders({ morning: true, evening: true, morningMin: 15, eveningMin: 15 })
    expect(await device.rescheduleAlerts('en')).toBeGreaterThan(0)
    expect(s.adhan.length).toBeGreaterThan(0)
    expect(s.pending.length).toBeGreaterThan(0)
    return { adhan: s.adhan.map((a) => a.id).sort((a, b) => a - b), pending: s.pending.map((p) => p.id).sort((a, b) => a - b) }
  }

  it('the notification permission withdrawn in the settings while bells are on: the next open leaves nothing pending and the adhan service empty, asks nothing, keeps the choice; given back, the same plan returns', async () => {
    const before = await ringing()
    s.display = 'denied'
    s.calls = []
    expect(await device.rescheduleAlerts('en')).toBe(0)
    expect(s.adhan).toEqual([])
    expect(s.pending).toEqual([])
    expect(s.calls).toContain('AdhanService.schedule')
    expect(s.calls).not.toContain('LocalNotifications.schedule')
    expect(s.calls).not.toContain('LocalNotifications.apply')
    expect(s.asked).toBe(0)
    expect(loadPushPrefs().bells).toEqual(FIVE)
    // given back in the settings: the next open plans the same set again
    s.display = 'granted'
    await device.rescheduleAlerts('en')
    expect(s.adhan.map((a) => a.id).sort((a, b) => a - b)).toEqual(before.adhan)
    expect(s.pending.map((p) => p.id).sort((a, b) => a - b)).toEqual(before.pending)
  })

  it('withdrawn, then an off tap before any open (one bell, then all): saved at once, nothing pending, the adhan service empty', async () => {
    await ringing()
    s.display = 'denied'
    s.calls = []
    // what the service and the system hold from before is still there when the tap comes
    expect(await device.applyNativeAlerts({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib'], ward: false }, RIYADH, 'en')).toBe('ok')
    expect(loadPushPrefs()).toEqual({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib'], ward: false })
    expect(s.asked).toBe(0)
    expect(s.adhan).toEqual([])
    expect(s.pending).toEqual([])
    expect(s.calls).toContain('AdhanService.schedule')
    expect(s.calls).not.toContain('LocalNotifications.apply')
    // everything off by a tap, the permission still withdrawn
    s.adhan = [{ id: 665601, prayer: 'fajr' }]
    s.pending = [{ id: 7001, at: Date.now() + 3600_000, kind: 'adhkar' }]
    expect(await device.applyNativeAlerts({ bells: [], ward: false }, RIYADH, 'en')).toBe('ok')
    expect(loadPushPrefs()).toEqual({ bells: [], ward: false })
    expect(s.adhan).toEqual([])
    expect(s.pending).toEqual([])
    expect(s.asked).toBe(0)
  })

  it('C-a: the adhan key a default (not stored), no saved city, the khatma\'s reminder (on by itself, D4) turned off from its page: saved at once, no permission or place asked, on Android and the iPhone', async () => {
    const D = await import('../../web/src/native/first-run-defaults')
    const S = await import('../../web/src/v2/reading/store')
    const W = await import('../../web/src/native/ward-default')
    const { applyAlerts } = await import('../../web/src/v2/daily/push')
    const { savedPlace } = await import('../../web/src/daily/location')
    let days = 10
    for (const os of ['android', 'ios'] as const) {
      for (const display of ['prompt', 'denied', 'granted'] as const) {
        const why = `${os}, ${display}`
        phone.os(os)
        s.store.clear()
        s.live = true
        s.display = display
        s.asked = 0
        D.classifyInstall(localStorage, [], new Date())
        // a khatma begun (another length): its reminder comes on by itself, the adhan key stays a default
        expect(S.setWard({ days: days++, done: 0 }), why).toBe(true)
        expect(await W.khatmaBegun('en', true), why).toBe(true)
        expect(S.wardNow().reminder, why).toBe(true)
        expect(s.store.has('muslim.push.v1'), why).toBe(false)
        expect(loadPushPrefs(), why).toEqual({ bells: FIVE, ward: true })
        expect(savedPlace(), why).toBeNull()
        s.calls = []
        // the page's tap (web/src/v2/reading/Ward.tsx toggleReminder, its order checked below)
        W.wardTapped(true)
        const res = await applyAlerts({ ...loadPushPrefs(), ward: false }, { place: savedPlace(), method: 'UmmAlQura', asr: 'shafi', lang: 'en' })
        expect(res, why).toBe('ok')
        if (res === 'ok') S.setWard({ reminder: false })
        expect(S.wardNow().reminder, why).toBe(false)
        expect(loadPushPrefs(), why).toEqual({ bells: FIVE, ward: false })
        expect(s.asked, why).toBe(0)
        expect(s.calls.filter((c) => c.startsWith('Geolocation.') || c.endsWith('.requestPermissions')), why).toEqual([])
        expect(D.wardIsTheirs(localStorage), why).toBe(true)
        // nothing rings with no place: no notification held, no adhan alarm
        expect(s.pending, why).toEqual([])
        expect(s.adhan, why).toEqual([])
      }
    }
    // the page: the switch is noted as the person's, then the alerts, then the switch saved (only on «ok» or a refusal)
    const page = read('web/src/v2/reading/Ward.tsx')
    const tap = page.slice(page.indexOf('const toggleReminder'), page.indexOf('const [customValue'))
    const at = (x: string) => {
      expect(tap).toContain(x)
      return tap.indexOf(x)
    }
    expect(at('wardTapped()')).toBeLessThan(at('applyAlerts({ ...loadPushPrefs(), ward: on }, { place: savedPlace()'))
    expect(at('applyAlerts({ ...loadPushPrefs(), ward: on }')).toBeLessThan(at('setWard({ reminder: on })'))
    expect(at("if (res === 'no_place') return")).toBeLessThan(at('setWard({ reminder: on })'))
  })
})

describe('a phone left closed (the review of 27 Dec, finding 2): Android has nothing that plans again in the background, so its prayers go on to thirty days', () => {
  const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
  const DAY = 86_400_000
  const JEDDAH = { ...RIYADH, lat: 21.543, lng: 39.173, name: 'Jeddah' }
  /** Every reminder of a new install (first-run-defaults.ts), as saved choices. */
  const everything = async () => {
    const { saveExtraReminders, saveOccasions } = await import('../../web/src/native/alert-prefs')
    const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
    savePushPrefs({ bells: FIVE as never, ward: false })
    saveAdhkarReminders({ morning: true, evening: true, morningMin: 15, eveningMin: 15 })
    saveExtraReminders({ ...EXTRA_DEFAULTS, friday: true, fastBid: true, fastMonThu: true, nameDay: true })
    saveOccasions({ on: true, off: [] })
  }
  const prayers = () => s.pending.filter((p) => FIVE.includes(p.kind!))
  const days = (xs: { at: number }[]) => (Math.max(...xs.map((x) => x.at)) - Date.now()) / DAY
  const others = () => s.pending.filter((p) => !FIVE.includes(p.kind!) && p.kind !== 'renew')
  const notice = () => s.pending.filter((p) => p.kind === 'renew')

  it('through the adhan service and as notifications alike: each of the five every day for thirty, each once; nothing else goes past the plan’s 64', async () => {
    await everything()
    for (const files of [true, false]) {
      s.files = files
      await device.rescheduleAlerts('ar')
      // what rings a prayer: the service's alarm where the recording is on the phone, else its notification
      const ring = files ? s.given.filter((x) => !x.note) : prayers()
      expect(files ? prayers() : s.given.filter((x) => !x.note)).toEqual([])
      expect(days(ring)).toBeGreaterThan(29)
      expect(days(ring)).toBeLessThanOrEqual(30)
      expect(new Set(ring.map((x) => x.id)).size).toBe(ring.length)
      const sorted = [...ring].sort((a, b) => a.at - b.at)
      expect(ring).toEqual(sorted)
      // five a day with none left out: no gap longer than Isha to Fajr
      for (let i = 1; i < sorted.length; i++) expect(sorted[i].at - sorted[i - 1].at).toBeLessThan(11 * 3600_000)
      expect(ring.length).toBeGreaterThanOrEqual(148)
      // the other reminders are the plan's own, beside its prayers, within its 64
      const near = ring.filter((x) => x.at <= Date.now() + 7 * DAY).length
      expect(others().length).toBeGreaterThan(0)
      expect(others().length).toBeLessThanOrEqual(64 - near)
      expect(new Set(s.given.map((x) => x.id & 0xffff)).size).toBe(s.given.length)
    }
  })

  it('the alarms an app may have (500): at their most, with the goals’ and the suhoor’s, under 400', async () => {
    await everything()
    const { ANDROID_GOAL_ALARMS } = await import('../../web/src/native/goal-device')
    const java = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/adhan/AdhanGuardRules.java')
    const guards = Number(/int AHEAD = (\d+);/.exec(java)![1])
    const suhoor = Number(/int DAYS = (\d+);/.exec(read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/suhoor/SuhoorRules.java'))![1])
    for (const files of [true, false]) {
      s.files = files
      await device.rescheduleAlerts('ar')
      // the plugin's notifications and the service's exact alarms, the guards, the goals, the suhoor with its reads and a snooze, the widgets'
      expect(s.pending.length + s.adhan.length + guards + ANDROID_GOAL_ALARMS + suhoor + 5 + 1).toBeLessThan(400)
    }
    // the native side sets the nearest guards alone, and the next as each prayer leaves its list
    const plugin = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/adhan/AdhanAlarmPlugin.java')
    expect(plugin).toMatch(/if \(kept\.length\(\) < AdhanGuardRules\.AHEAD\)\s*try \{\s*setGuard\(/)
    expect(plugin.slice(plugin.indexOf('static synchronized void dropDone'))).toMatch(/left\.optJSONObject\(AdhanGuardRules\.AHEAD - 1\);\s*if \(am != null && next != null\) setGuard\(/)
  })

  it('another city, a bell turned off, all off, the permission withdrawn: the far days follow at once, none left from before; ten opens change nothing', async () => {
    for (const files of [true, false]) {
      s.files = files
      s.pending = []
      s.display = 'granted'
      s.store.set('muslim.place.v1', JSON.stringify(RIYADH))
      await everything()
      await device.rescheduleAlerts('ar')
      const at = () => [...s.given.map((x) => `${x.id}@${x.at}`), ...s.pending.map((x) => `${x.id}@${x.at}`)].sort()
      const riyadh = at()
      for (let i = 0; i < 10; i++) await device.rescheduleAlerts('ar')
      expect(at()).toEqual(riyadh)
      // the prayers of Jeddah alone, to the last of the thirty days
      s.store.set('muslim.place.v1', JSON.stringify(JEDDAH))
      await device.rescheduleAlerts('ar')
      const { dayTimes, ymdIn } = await import('../../web/src/daily/prayer')
      const { loadPrayerPrefs } = await import('../../web/src/v2/daily/store')
      const p = loadPrayerPrefs(JEDDAH as never)
      for (const x of files ? s.given : prayers().map((n) => ({ ...n, prayer: n.kind! }))) {
        const day = ymdIn(new Date(x.at), 'Asia/Riyadh')
        expect(x.at, `${x.prayer} ${JSON.stringify(day)}`).toBe(dayTimes(JEDDAH, day, { method: p.method as never, asr: p.asr as never, adjust: p.adjust })[x.prayer as 'fajr'].getTime())
      }
      // Fajr off: none of its days stays, near or far
      expect(await device.applyNativeAlerts({ bells: FIVE.slice(1) as never, ward: false }, JEDDAH as never, 'ar')).toBe('ok')
      expect(s.given.some((x) => x.prayer === 'fajr') || s.pending.some((x) => x.kind === 'fajr')).toBe(false)
      expect(days(files ? s.given : prayers())).toBeGreaterThan(29)
      // the permission withdrawn: nothing stays
      s.display = 'denied'
      await device.rescheduleAlerts('ar')
      expect([s.given, s.pending]).toEqual([[], []])
    }
  })

  it('and before the last of them one quiet notification says to open the app, in the widgets’ own words: once, moved by every plan, gone with the bells, the city or the permission', async () => {
    const { RENEW_ID } = await import('../../web/src/native/android/far-prayers')
    const { WIDGET_STRINGS } = await import('../../web/src/native/widget-strings')
    const last = () => Math.max(0, ...[...s.given, ...prayers()].map((x) => x.at))
    for (const files of [true, false]) {
      s.files = files
      s.display = 'granted'
      s.pending = []
      s.store.set('muslim.place.v1', JSON.stringify(RIYADH))
      await everything()
      for (const lang of ['ar', 'en', 'ur']) {
        for (let i = 0; i < 3; i++) await device.rescheduleAlerts(lang)
        expect(notice()).toHaveLength(1)
        const [x] = notice()
        expect(x).toMatchObject({ id: RENEW_ID, n: { body: WIDGET_STRINGS[lang as 'ar'].openApp, extra: { url: '/today/times', kind: 'renew' }, smallIcon: 'ic_stat_muslim' } })
        // the reminders' channel, never an adhan's; no sound named of its own
        expect(String(x.n!.channelId ?? '')).not.toMatch(/adhan|entry|p-/)
        expect(x.n).not.toHaveProperty('sound')
        // before the prayers end, by a day at the most, in the daylight of the place
        expect(x.at).toBeLessThan(last())
        expect(last() - x.at).toBeLessThan(24 * 3600_000)
        const hour = new Date(x.at + 3 * 3600_000).getUTCHours()
        expect(hour).toBeGreaterThanOrEqual(10)
        expect(hour).toBeLessThan(12)
        // more than an hour from every adhan (Android 10 and 11 in the «rare» bucket: one alarm an hour)
        for (const a of [...s.given, ...prayers()]) expect(Math.abs(a.at - x.at)).toBeGreaterThan(3600_000)
      }
      // another city: the same one, at that city's hour
      const riyadh = notice()[0].at
      s.store.set('muslim.place.v1', JSON.stringify(JEDDAH))
      await device.rescheduleAlerts('ar')
      expect(notice().map((x) => x.id)).toEqual([RENEW_ID])
      expect(notice()[0].at).not.toBe(riyadh)
      // the five bells off, the adhkar and the others still on: no adhan to end, no notice
      expect(await device.applyNativeAlerts({ bells: [], ward: false }, JEDDAH as never, 'ar')).toBe('ok')
      expect(others().length).toBeGreaterThan(0)
      expect(notice()).toEqual([])
      expect(await device.applyNativeAlerts({ bells: ['sunrise'] as never, ward: false }, JEDDAH as never, 'ar')).toBe('ok')
      expect(notice()).toEqual([])
      expect(await device.applyNativeAlerts({ bells: ['isha'], ward: false }, JEDDAH as never, 'ar')).toBe('ok')
      expect(notice()).toHaveLength(1)
      s.display = 'denied'
      await device.rescheduleAlerts('ar')
      expect(s.pending).toEqual([])
    }
    phone.os('ios')
    s.display = 'granted'
    await everything()
    await device.rescheduleAlerts('ar')
    expect(s.applied.at(-1)!.some((n) => n.id === RENEW_ID || (n.extra as { kind?: string }).kind === 'renew')).toBe(false)
  })

  it('the notice in every city and month: always before the last prayer, and never within nine minutes of any (Android 10 and 11 hold back what follows sooner); its words in all 32 languages', async () => {
    const { farPrayers, renewNotice } = await import('../../web/src/native/android/far-prayers')
    const { planAlerts } = await import('../../web/src/native/bells')
    const { LANG_REGISTRY } = await import('../../shared/langs')
    const cities = [RIYADH, { lat: 51.5, lng: -0.12, timeZone: 'Europe/London' }, { lat: 59.9, lng: 10.75, timeZone: 'Europe/Oslo' }, { lat: 40.7, lng: -74, timeZone: 'America/New_York' }, { lat: -6.2, lng: 106.8, timeZone: 'Asia/Jakarta' }, { lat: -33.87, lng: 151.2, timeZone: 'Australia/Sydney' }]
    for (const place of cities)
      for (let m = 0; m < 12; m++)
        for (const h of [1, 7, 13, 19])
          for (const bells of [FIVE, ['fajr'], ['maghrib', 'isha']]) {
            const now = new Date(Date.UTC(2027, m, 9, h))
            const input = { place, bells, ward: false, method: 'MuslimWorldLeague', asr: 'shafi', lang: 'ar', now } as unknown as Parameters<typeof planAlerts>[0]
            const plan = planAlerts(input)
            const all = [...plan, ...farPrayers(plan, input)]
            const x = renewNotice(all, input)!
            const tag = `${place.timeZone} ${now.toISOString()} ${bells}`
            expect(x.at, tag).toBeLessThan(all.at(-1)!.at)
            expect(all.at(-1)!.at - x.at, tag).toBeLessThan(26 * 3600_000)
            expect(x.at - now.getTime(), tag).toBeGreaterThan(20 * DAY)
            expect(Math.min(...all.map((a) => Math.abs(a.at - x.at))), tag).toBeGreaterThan(9 * 60_000)
          }
    const built = LANG_REGISTRY.filter((l) => l.status === 'built').map((l) => l.code as string)
    // the later languages' strings, as the app loads the chosen one's (pack-load.ts)
    const { registerPack } = await import('../../web/src/i18n/pack-core')
    for (const f of fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs'))) registerPack(f.replace('.json', ''), JSON.parse(read(`web/src/i18n/packs/${f}`)))
    const now = new Date('2027-02-10T09:00:00Z')
    const words = built.map((lang) => {
      const input = { place: RIYADH, bells: FIVE, ward: false, method: 'UmmAlQura', asr: 'shafi', lang, now } as unknown as Parameters<typeof planAlerts>[0]
      return renewNotice(planAlerts(input), input)!.body
    })
    expect(new Set(words).size).toBe(32)
    expect(words[built.indexOf('ar')]).toBe('افتح التطبيق لتحديث المواقيت')
  })

  it('no sunrise and no other reminder past the plan, one bell alone as before (its sixty days), no bell no prayer', async () => {
    const { farPrayers, FAR_DAYS } = await import('../../web/src/native/android/far-prayers')
    const { planAlerts } = await import('../../web/src/native/bells')
    const now = new Date('2027-02-10T09:00:00Z')
    const input = (bells: string[]) => ({ place: RIYADH, bells, ward: true, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now }) as Parameters<typeof planAlerts>[0]
    const far = (bells: string[]) => farPrayers(planAlerts(input(bells)), input(bells))
    expect(new Set(far(['sunrise', ...FIVE]).map((a) => a.kind))).toEqual(new Set(FIVE))
    expect(far(['fajr'])).toEqual([])
    expect(far(['sunrise'])).toEqual([])
    expect(far([])).toEqual([])
    const all = far(FIVE)
    expect(all.every((a) => a.at > planAlerts(input(FIVE)).filter((x) => x.kind !== 'ward').at(-1)!.at && a.at <= now.getTime() + FAR_DAYS * DAY)).toBe(true)
  })

  it('«فحص الأذان» counts the plan’s own alerts, never «١٥٠ من ٦٤» with a cross', async () => {
    await everything()
    s.exact = false
    await device.rescheduleAlerts('ar')
    expect(s.pending.length).toBeGreaterThan(150)
    const { readCheck } = await import('../../web/src/native/adhan-check-device')
    const r = await readCheck('ar')
    expect(r!.rows.find((x) => x.id === 'count')).toMatchObject({ ok: true, n: 64 })
  })

  it('the iPhone’s plan stays within its 64', async () => {
    phone.os('ios')
    await everything()
    await device.rescheduleAlerts('ar')
    expect(s.applied.at(-1)!.length).toBeLessThanOrEqual(64)
    expect(Math.max(...s.applied.at(-1)!.map((n) => new Date((n.schedule as { at: string }).at).getTime()))).toBeLessThan(Date.now() + 15 * DAY)
  })
})

describe('the iPhone unchanged', () => {
  it('a Fajr bell tap on iOS goes through AlertPlan.apply as before, and never to Android\'s service (its AlarmKit alarms: bell-off-alarm-1225.test.ts)', async () => {
    phone.os('ios')
    expect(Capacitor.getPlatform()).toBe('ios')
    const r = await device.applyNativeAlerts({ bells: ['fajr'], ward: false }, RIYADH, 'en')
    expect(r).toBe('ok')
    expect(s.calls).toContain('AlertPlan.apply')
    expect(s.calls).not.toContain('LocalNotifications.schedule')
    expect(s.calls.filter((c) => c.startsWith('AdhanService.'))).toEqual([])
    expect(s.applied.at(-1)!.some((n) => (n.extra as { kind?: string }).kind === 'fajr')).toBe(true)
  })

  it('the iPhone keeps its own api; Android gets a plain object without `apply`; the onPlan of the taps that are no bell\'s is Android\'s alone', async () => {
    const src = read('web/src/native/device.ts')
    expect(src).toContain("platform() === 'ios' ? iosNotifyApi(LocalNotifications)")
    expect(src).not.toMatch(/: LocalNotifications\)/)
    const m = await import('../../web/src/native/android/notify-android')
    const api = m.androidNotifyApi(LocalNotifications)
    expect('apply' in api).toBe(false)
    expect(Object.keys(api).sort()).toEqual(['cancel', 'checkExactNotificationSetting', 'checkPermissions', 'getPending', 'requestPermissions', 'schedule'])
    const f = async () => undefined
    phone.os('android')
    expect(m.androidTapPlan(f)).toBe(f)
    phone.os('ios')
    expect(m.androidTapPlan(f)).toBeUndefined()
    // a sensitive area of release safety (CLAUDE.md §15): a change here waits for the 72 hours and the 48
    const { isSensitive } = await import('../../scripts/release-gate.mjs')
    expect(isSensitive('web/src/native/android/notify-android.ts')).toBe(true)
  })
})
