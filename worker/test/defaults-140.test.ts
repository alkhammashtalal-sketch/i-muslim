// «كل شيء يعمل من أول فتح» (Talal 10 Dec 21:22; relay/w1/topics/talal-1210-2122.md §4; web/src/native/first-run-defaults.ts):
// a fresh install reads every complete feature on; an existing person's choice is never flipped (anything stored is
// theirs, and the touched record outlives a removed value); a key never touched takes the new default, after an
// update only once its notice is accepted; 1.3.4's storage shape upgrades as such; nothing changes while LIVE is off
// or on the web; and the default set keeps seven days of the five prayers inside iOS's 64 (relay/w1/0072-review-queue/
// defaults140/inventory.md §3). No test reads the flag's committed value: each passes `live` (false and true) through
// the module's own parameter, with a mocked native platform where it matters, so turning DEFAULTS_LIVE on changes one
// line and no test (review of defaults-140, C5).
import { afterAll, describe, expect, it, vi } from 'vitest'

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

const D = await import('../../web/src/native/first-run-defaults')
const { loadPushPrefs } = await import('../../web/src/v2/daily/push')
const { loadAdhkarReminders, loadExtraReminders, loadOccasions, loadPreAlert, loadStoryPrefs, loadWirdReminder } = await import('../../web/src/native/alert-prefs')
const { loadAlarmPrefs } = await import('../../web/src/native/fajr-alarm')
const { loadAdhanPrefs } = await import('../../web/src/native/adhan-prefs')
const { planAlerts, IOS_PENDING_LIMIT } = await import('../../web/src/native/bells')
const { isUserKey } = await import('../../web/src/storage/device')
const { NOT_ERASED } = await import('../../web/src/storage/erase')
const { NOT_IN_BACKUP } = await import('../../web/src/storage/backup')
// read here, on the web (the platform not mocked yet), so its launch call at evaluation does nothing whatever the flag
const B = await import('../../web/src/native/defaults-boot')
const { Capacitor } = await import('../../web/node_modules/@capacitor/core')
/** Runs `f` as in the app (Capacitor's native platform mocked). */
async function inApp<T>(f: () => T | Promise<T>): Promise<T> {
  const native = vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
  try {
    return await f()
  } finally {
    native.mockRestore()
  }
}

const NOW = new Date('2026-12-11T06:00:00+03:00')
const LIVE = (storage: MemStorage, native = true) => ({ storage, native, live: true })
const read = (key: string, s: MemStorage, native = true) => D.rawWithDefault(key, LIVE(s, native))

/** What each loader reads when its key holds `raw` (the loaders are the app's own, unchanged in shape). */
function throughLoaders(raws: Record<string, string | null>) {
  LS.clear()
  for (const [k, v] of Object.entries(raws)) if (v !== null) LS.setItem(k, v)
  return { push: loadPushPrefs(), adhkar: loadAdhkarReminders(), extra: loadExtraReminders(), occ: loadOccasions(), fajr: loadAlarmPrefs() }
}
const viaDefaults = (s: MemStorage, native = true) => throughLoaders(Object.fromEntries(D.MANAGED_KEYS.map((k) => [k, read(k, s, native)])))

/** 1.3.4's storage (build 43) for a person who used the app: the keys 1.3.4 writes, in its shapes. */
const V134: Record<string, string> = {
  'imuslim.settings.v1': JSON.stringify({ lang: 'ar', fontSize: 'md', simple: false, content: 'ar' }),
  'muslim.welcome.v1': '1',
  'muslim.place.v1': JSON.stringify({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'gps' }),
  'muslim.place.gpsAt.v1': '1765400000000',
  'muslim.prayer.v1': JSON.stringify({ method: 'auto', asr: 'shafi' }),
  // the person turned the bells on for two prayers (the web's `sent` beside them on a PWA, never on the app)
  'muslim.push.v1': JSON.stringify({ bells: ['fajr', 'maghrib'], ward: false }),
  'muslim.alertSound.v1': JSON.stringify({ prayer: 'adhan', timeSensitive: true }),
  // the Fajr alarm turned on, then off again
  'muslim.fajrAlarm.v1': JSON.stringify({ on: false, sound: 'default' }),
  // Friday's reminder on, the rest as they were
  'muslim.extraReminders.v1': JSON.stringify({ friday: true, fastBid: false, fastMonThu: false, nameDay: false, fridayMin: 60, fastBidMin: 30, fastMonThuMin: 30, nameDayMin: 30 }),
  // «لكل صلاة صوتها»: Maghrib's own sound
  'muslim.adhan.v1': JSON.stringify({ modes: { maghrib: 'calm' } }),
  'muslim.goals.v1': JSON.stringify({ items: [] }),
  'muslim.review.v1': JSON.stringify({ days: ['2026-12-01'] }),
  'storage.stamps.v1': '{}',
}

describe('1.4.0 defaults: the engine', () => {
  it('with live off (the module\'s parameter) every key reads exactly as in 1.3.4, in the app and on the web; with it on, the app alone takes the new defaults', () => {
    const s = new MemStorage()
    D.classifyInstall(s, [], NOW)
    for (const k of D.MANAGED_KEYS) {
      expect(D.rawWithDefault(k, { storage: s, native: true, live: false }), k).toBeNull()
      expect(D.rawWithDefault(k, { storage: s, native: false, live: false }), k).toBeNull()
      expect(D.rawWithDefault(k, { storage: s, native: false, live: true }), k).toBeNull()
      expect(JSON.parse(D.rawWithDefault(k, { storage: s, native: true, live: true })!), k).toEqual(D.NEW_DEFAULTS[k])
    }
    expect(D.defaultsActive({ storage: s, native: true, live: false })).toBe(false)
    expect(D.defaultsActive({ storage: s, native: true, live: true })).toBe(true)
    // the app's loaders on an empty device: 1.3.4's defaults, all off
    const r = throughLoaders({})
    expect(r.push).toEqual({ bells: [], ward: false })
    expect(r.adhkar.morning || r.adhkar.evening).toBe(false)
    expect(Object.entries(r.extra).filter(([k, v]) => !k.endsWith('Min') && v)).toEqual([])
    expect(r.occ.on).toBe(false)
    expect(r.fajr.on).toBe(false)
  })

  it('fresh install: classified fresh, and every managed key reads its new default, on, through the app\'s own loaders', () => {
    const s = new MemStorage()
    expect(D.classifyInstall(s, [], NOW).kind).toBe('fresh')
    expect(D.defaultsActive(LIVE(s))).toBe(true)
    const r = viaDefaults(s)
    expect(r.push).toEqual({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false })
    expect(r.adhkar).toEqual({ morning: true, evening: true, morningMin: 15, eveningMin: 15 })
    expect(r.extra).toMatchObject({ friday: true, fastBid: true, fastMonThu: true, nameDay: true, fridayMin: 60, fastBidMin: 30, fastMonThuMin: 30, nameDayMin: 30 })
    expect(r.occ).toEqual({ on: true, off: [] })
    // «منبّه الفجر» is not a read-time default (device.ts leaves Fajr out of the «always» alarms while it reads on): the
    // journey's switch sets it, saved on only after the native alarm is enabled
    expect(D.isManaged('muslim.fajrAlarm.v1')).toBe(false)
    expect(r.fajr.on).toBe(false)
    expect(D.defaultedKeys(s).sort()).toEqual([...D.MANAGED_KEYS].sort())
    // nothing was written for the defaults: no key reaches iCloud or the backup as the person's choice
    expect([...s.m.keys()]).toEqual([D.FIRST_RUN_KEY])
  })

  it('the web never takes them (its bells are Web Push from a subscription a default cannot make)', () => {
    const s = new MemStorage()
    D.classifyInstall(s, [], NOW)
    for (const k of D.MANAGED_KEYS) expect(read(k, s, false), k).toBeNull()
  })

  it('the keys left out keep their old defaults: the alert before the prayer, the iqama, the story, the wird reminder, «الشروق», the explanation for the new Muslim', () => {
    for (const k of ['muslim.preAlert.v1', 'muslim.adhan.v1', 'muslim.storyNotif.v1', 'muslim.wirdReminder.v1', 'muslim.suhoor.v1', 'imuslim.settings.v1']) expect(D.isManaged(k), k).toBe(false)
    expect(D.NEW_DEFAULTS['muslim.push.v1']).toEqual({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false })
    LS.clear()
    expect(loadPreAlert().on).toBe(false)
    expect(loadAdhanPrefs().iqama.on).toBe(false)
    expect(loadStoryPrefs().on).toBe(false)
    expect(loadWirdReminder().on).toBe(false)
  })
})

describe('1.4.0 defaults: the person\'s choices', () => {
  it('an existing person who turned something off keeps it off (stored is theirs, the update accepted or not)', () => {
    const s = new MemStorage({ 'muslim.welcome.v1': '1', 'muslim.push.v1': JSON.stringify({ bells: [], ward: false }), 'muslim.fajrAlarm.v1': JSON.stringify({ on: false, sound: 'default' }), 'muslim.occasions.v1': JSON.stringify({ on: false, off: [] }) })
    expect(D.classifyInstall(s, [...s.m.keys()], NOW).kind).toBe('upgrade')
    D.noteTouched(s)
    D.acceptDefaults(s, NOW)
    const r = viaDefaults(s)
    expect(r.push.bells).toEqual([])
    expect(r.fajr.on).toBe(false)
    expect(r.occ.on).toBe(false)
    // the ones never touched take the new default
    expect(r.adhkar.morning && r.adhkar.evening).toBe(true)
    expect(r.extra.friday).toBe(true)
  })

  it('an existing person who never touched a key: 1.3.4\'s default until the update\'s notice is accepted, then the new one', () => {
    const s = new MemStorage({ 'muslim.welcome.v1': '1', 'imuslim.settings.v1': '{"lang":"en"}' })
    const r0 = D.classifyInstall(s, [...s.m.keys()], NOW)
    expect(r0.kind).toBe('upgrade')
    expect(D.defaultsActive(LIVE(s))).toBe(false)
    for (const k of D.MANAGED_KEYS) expect(read(k, s), k).toBeNull()
    D.acceptDefaults(s, NOW)
    expect(D.firstRun(s)?.accepted).toBe(NOW.toISOString())
    expect(viaDefaults(s).push.bells).toHaveLength(5)
    // accepting again changes nothing
    D.acceptDefaults(s, new Date(NOW.getTime() + 1000))
    expect(D.firstRun(s)?.accepted).toBe(NOW.toISOString())
  })

  it('a key once touched keeps its old default even after its value is removed (absence never turns a choice back)', () => {
    const s = new MemStorage({ 'muslim.adhkarReminders.v1': JSON.stringify({ morning: false, evening: false, morningMin: 15, eveningMin: 15 }) })
    D.classifyInstall(s, [], NOW) // fresh by the keys passed: the record is what decides
    D.noteTouched(s)
    s.removeItem('muslim.adhkarReminders.v1')
    expect(read('muslim.adhkarReminders.v1', s)).toBeNull()
    // markTouched does the same for a saver that removes its key first
    D.markTouched('muslim.occasions.v1', s)
    expect(read('muslim.occasions.v1', s)).toBeNull()
    expect(D.touchedKeys(s)).toEqual(new Set(['muslim.adhkarReminders.v1', 'muslim.occasions.v1']))
    // a key that is not managed is never noted
    D.markTouched('muslim.preAlert.v1', s)
    expect(D.touchedKeys(s).has('muslim.preAlert.v1')).toBe(false)
  })

  it('the upgrade from 1.3.4\'s storage shape: classified once, the stored keys noted, the person\'s keys as they were, the untouched on after «حسنًا»', () => {
    const s = new MemStorage(V134)
    const r = D.classifyInstall(s, [...s.m.keys()], NOW)
    expect(r).toEqual({ v: 140, kind: 'upgrade', at: NOW.toISOString() })
    // a second launch reads the record, never classifies again (even with the keys gone)
    expect(D.classifyInstall(new MemStorage({ [D.FIRST_RUN_KEY]: JSON.stringify(r) }), [], new Date())).toEqual(r)
    expect(D.noteTouched(s)).toEqual(new Set(['muslim.push.v1', 'muslim.extraReminders.v1']))
    // before the notice: everything as in 1.3.4
    const before = viaDefaults(s)
    expect(before.push.bells).toEqual(['fajr', 'maghrib'])
    expect(before.adhkar.morning).toBe(false)
    expect(before.occ.on).toBe(false)
    expect(D.defaultedKeys(s).sort()).toEqual(['muslim.adhkarReminders.v1', 'muslim.occasions.v1'])
    D.acceptDefaults(s, NOW)
    const after = viaDefaults(s)
    expect(after.push.bells).toEqual(['fajr', 'maghrib'])
    expect(after.fajr.on).toBe(false)
    expect(after.extra).toMatchObject({ friday: true, fastBid: false, fastMonThu: false, nameDay: false })
    expect(after.adhkar).toEqual({ morning: true, evening: true, morningMin: 15, eveningMin: 15 })
    expect(after.occ).toEqual({ on: true, off: [] })
    // the keys 1.3.4 had and the engine does not manage are untouched by it
    for (const k of Object.keys(V134)) expect(s.getItem(k), k).toBe(V134[k])
  })

  it('the storage layer\'s own keys do not make an install an upgrade; the person\'s do', () => {
    expect(D.classifyInstall(new MemStorage(), ['storage.moved.v1', 'storage.stamps.v1', 'storage.pending.v1'], NOW).kind).toBe('fresh')
    expect(D.classifyInstall(new MemStorage(), ['muslim.welcome.v1'], NOW).kind).toBe('upgrade')
    expect(D.classifyInstall(new MemStorage(), ['ask.pending'], NOW).kind).toBe('upgrade')
  })

  it('the new keys are the person\'s keys, kept by «احذف نشاطي»; the install\'s kind and the journey stay off the backup', () => {
    for (const k of [D.TOUCHED_KEY, D.FIRST_RUN_KEY, 'muslim.journey.v1']) {
      expect(isUserKey(k), k).toBe(true)
      expect(NOT_ERASED, k).toContain(k)
    }
    expect(NOT_IN_BACKUP.has(D.FIRST_RUN_KEY)).toBe(true)
    expect(NOT_IN_BACKUP.has('muslim.journey.v1')).toBe(true)
    expect(NOT_IN_BACKUP.has(D.TOUCHED_KEY)).toBe(false)
  })
})

describe('1.4.0 defaults: iOS\'s 64 (no scheduling change: the planner as it is, with the default set)', () => {
  const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
  const TEXTS = { title: 'مسلم', morning: 'm', evening: 'e', morningUrl: '/m', eveningUrl: '/e' }
  const FIVE = new Set(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
  /** Whole days from now whose five prayers are all inside the plan. */
  const fullDays = (plan: { kind: string; at: number }[]) => {
    const prayers = plan.filter((a) => FIVE.has(a.kind)).filter((a) => a.at > NOW.getTime())
    return Math.floor(prayers.length / 5)
  }
  const base = () => {
    const s = new MemStorage()
    D.classifyInstall(s, [], NOW)
    const r = viaDefaults(s)
    return { place: RIYADH, bells: r.push.bells, ward: r.push.ward, adhkar: r.adhkar, adhkarTexts: TEXTS, extra: r.extra, occasions: r.occ, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', now: NOW }
  }

  it('the default set keeps at least seven days of the five prayers inside the 64', () => {
    const plan = planAlerts(base())
    expect(plan.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
    const days = fullDays(plan)
    console.log(`defaults140: the default set plans ${plan.length} alerts, ${days} whole days of the five prayers`)
    expect(days).toBeGreaterThanOrEqual(7)
  })

  it('over a whole year (every day at 06:00 Riyadh), the default set never holds fewer than seven days of the five prayers', () => {
    let min = Infinity
    let worst = ''
    for (let d = 0; d < 366; d++) {
      const now = new Date(NOW.getTime() + d * 86_400_000)
      const days = fullDays(planAlerts({ ...base(), now }).filter((a) => a.at > now.getTime()).map((a) => ({ ...a, at: a.at - (now.getTime() - NOW.getTime()) })))
      if (days < min) (min = days), (worst = now.toISOString().slice(0, 10))
    }
    console.log(`defaults140: over a year the fewest whole days of the five prayers is ${min} (first on ${worst})`)
    expect(min).toBeGreaterThanOrEqual(7)
  })

  // Until prayers-first-1225 these two took the prayers' own places (fewer than seven days); now the seven days stay and
  // what is short is the two themselves: still the reason they are off by default.
  it('why the alert before the prayer and the iqama stay off by default: with them on, the seven days of the prayers stay and the 64 hold only a few days of the two', () => {
    const plan = planAlerts({ ...base(), pre: { on: true, min: 15 }, iqama: { on: true, min: { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } } })
    const days = fullDays(plan)
    const pre = plan.filter((a) => a.kind.startsWith('pre')).length / 5
    const iqama = plan.filter((a) => a.kind.startsWith('iq')).length / 5
    console.log(`defaults140: with pre-alert and iqama the 64 hold ${days} whole days of the five prayers, ${pre} of the pre-alert, ${iqama} of the iqama`)
    expect(plan).toHaveLength(IOS_PENDING_LIMIT)
    expect(days).toBe(7)
    expect(pre).toBeGreaterThan(0)
    expect(iqama).toBeGreaterThan(0)
    expect(pre).toBeLessThan(4)
    expect(iqama).toBeLessThan(4)
  })
})

describe('1.4.0 defaults: the journey\'s rows (the boards\' «يعمل الآن»)', () => {
  it('a fresh install lists all four; an update only those still defaulted', () => {
    const s = new MemStorage()
    D.classifyInstall(s, [], NOW)
    expect(D.journeyRows(s)).toEqual(['adhan', 'adhkar', 'reminders', 'name'])
    const u = new MemStorage(V134)
    D.classifyInstall(u, [...u.m.keys()], NOW)
    D.noteTouched(u)
    // 1.3.4's person chose the bells and the extra reminders: only the adhkar and the seasons are new to them
    expect(D.journeyRows(u)).toEqual(['adhkar', 'reminders'])
  })

  it('a row switched off on the notice is saved as the person\'s (touched, off); a row left on writes nothing', () => {
    const s = new MemStorage({ 'muslim.welcome.v1': '1' })
    D.classifyInstall(s, [...s.m.keys()], NOW)
    D.acceptDefaults(s, NOW)
    expect(D.declineRows(s, ['adhkar', 'name']).sort()).toEqual(['muslim.adhkarReminders.v1', 'muslim.extraReminders.v1'])
    const r = viaDefaults(s)
    expect(r.adhkar.morning || r.adhkar.evening).toBe(false)
    expect(r.extra).toMatchObject({ friday: true, fastBid: true, fastMonThu: true, nameDay: false })
    expect(r.push.bells).toHaveLength(5)
    expect(r.occ.on).toBe(true)
    expect(D.touchedKeys(s)).toEqual(new Set(['muslim.adhkarReminders.v1', 'muslim.extraReminders.v1']))
    expect(s.getItem('muslim.push.v1')).toBeNull()
    // «الجمعة وأيام الصيام والمواسم» off: the three reminders and the seasons
    const t = new MemStorage()
    D.classifyInstall(t, [], NOW)
    D.declineRows(t, ['reminders'])
    const q = viaDefaults(t)
    expect(q.extra).toMatchObject({ friday: false, fastBid: false, fastMonThu: false, nameDay: true })
    expect(q.occ.on).toBe(false)
  })

  it('a key the person already chose is never written by a row', () => {
    const u = new MemStorage(V134)
    D.classifyInstall(u, [...u.m.keys()], NOW)
    D.noteTouched(u)
    const before = u.getItem('muslim.push.v1')
    D.declineRows(u, ['adhan', 'name'])
    expect(u.getItem('muslim.push.v1')).toBe(before)
    expect(JSON.parse(u.getItem('muslim.extraReminders.v1')!).friday).toBe(true)
  })
})

describe('1.4.0 defaults: the sound question', () => {
  it('settled for a fresh install (its bells come on with the adhan as their sound), keeping the sound record', () => {
    const s = new MemStorage()
    D.settleSoundQuestion(s)
    expect(JSON.parse(s.getItem(D.SOUND_KEY)!)).toEqual({ asked: true })
    const t = new MemStorage({ [D.SOUND_KEY]: JSON.stringify({ prayer: 'adhan', timeSensitive: false }) })
    D.settleSoundQuestion(t)
    expect(JSON.parse(t.getItem(D.SOUND_KEY)!)).toEqual({ prayer: 'adhan', timeSensitive: false, asked: true })
  })
})

describe('1.4.0 defaults: the launch with the flag on (the sound sheet never opens over the journey)', () => {
  it('an update with the journey due settles the sound question at boot; one whose journey ended keeps it', async () => {
    const { deviceStorage } = await import('../../web/src/storage/device')
    const native = vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    try {
      LS.clear()
      deviceStorage.setItem('muslim.push.v1', JSON.stringify({ enabled: true, bells: ['fajr'] }))
      B.bootDefaults(true)
      expect(JSON.parse(LS.getItem(D.FIRST_RUN_KEY)!).kind).toBe('upgrade')
      expect(JSON.parse(deviceStorage.getItem(D.SOUND_KEY)!)).toEqual({ asked: true })

      LS.clear()
      deviceStorage.setItem('muslim.push.v1', JSON.stringify({ enabled: true, bells: ['fajr'] }))
      deviceStorage.setItem('muslim.journey.v1', JSON.stringify({ v: 1, asked: {}, dismissed: {}, done: { at: '2026-12-10T20:00:00Z', how: 'later', kind: 'upgrade' } }))
      B.bootDefaults(true)
      expect(deviceStorage.getItem(D.SOUND_KEY)).toBeNull()
    } finally {
      native.mockRestore()
      LS.clear()
    }
  })
})

describe('1.4.0 defaults: the launch, the flag off and on (its parameter; the platform mocked)', () => {
  const update = () => {
    LS.clear()
    LS.setItem('muslim.welcome.v1', '1')
    LS.setItem('muslim.push.v1', JSON.stringify({ bells: ['fajr'], ward: false }))
  }

  it('off, in the app: bootDefaults writes nothing and journeyWanted is false (no record, no touched, no sound question)', async () => {
    update()
    const before = [...LS.m.entries()]
    await inApp(() => {
      B.bootDefaults(false)
      expect(B.journeyWanted(false)).toBe(false)
    })
    expect([...LS.m.entries()]).toEqual(before)
    // the same device with the flag on: recorded, noted, and the journey wanted
    await inApp(() => {
      B.bootDefaults(true)
      expect(B.journeyWanted(true)).toBe(true)
    })
    expect(D.firstRun(LS)?.kind).toBe('upgrade')
    expect(D.touchedKeys(LS)).toEqual(new Set(['muslim.push.v1']))
    LS.clear()
  })

  it('on, on the web: nothing either (the web\'s bells are Web Push)', () => {
    update()
    const before = [...LS.m.entries()]
    B.bootDefaults(true)
    expect(B.journeyWanted(true)).toBe(false)
    expect([...LS.m.entries()]).toEqual(before)
    LS.clear()
  })

  it('a fresh install in the app, the flag on: classified fresh, the sound question settled, the journey wanted; its end ends it', async () => {
    LS.clear()
    await inApp(() => {
      B.bootDefaults(true)
      expect(B.journeyWanted(true)).toBe(true)
      LS.setItem('muslim.journey.v1', JSON.stringify({ v: 1, asked: {}, dismissed: {}, done: { at: NOW.toISOString(), how: 'start', kind: 'fresh' } }))
      expect(B.journeyWanted(true)).toBe(false)
    })
    expect(D.firstRun(LS)?.kind).toBe('fresh')
    expect(JSON.parse(LS.getItem(D.SOUND_KEY)!)).toEqual({ asked: true })
    LS.clear()
  })
})
