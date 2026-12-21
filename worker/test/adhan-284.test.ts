// Add-on 0072-add284 (Talal 4 Dec 18:11, «تنبيهات الأذان ما تشتغل بصوتها … أبغى هذا إعداد ثابت»; and 18:43, «يكون الأذان
// دائمًا … حتى لو في صامت … حتى لو وضع التركيز»). Root cause: relay/w1/0072-review-queue/adhan284/root-cause.md. Guards:
//   §0.1 the chosen sound is read at every scheduling and never overwritten: set it, plan again five times (a new day, a
//        new city, the app opened again), and from every stored shape of 1.3.2/1.3.3: every prayer notification carries
//        the chosen muezzin's clip, named independently here from the files in the app's bundle;
//   §0.2 every muezzin rings in his own voice with no download (the clips carried in the bundle, under 30 s, CAF IMA4);
//        before add284 the four prayers of any muezzin but Doha needed a download, and without it rang Doha's voice;
//   §0.3 the 64 pending notifications: every prayer entry among them carries its sound, whatever else is on;
//   §1   «الأذان يُسمع دائمًا» on by default; its alarm rings only carried clips; the notification keeps the clip (`clip`)
//        for the native side's «no adhan twice»; «فحص الأذان» rows; the three choices; the strings in all 32 languages.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ALL_LANGS } from '../../shared/langs'
import { planAlerts, IOS_PENDING_LIMIT } from '../../web/src/native/bells'
import { alarmRings, reschedule, TEST_ID, toNotification, type AlertContext, type NotifyApi } from '../../web/src/native/notify'
import { BUNDLED_SOUNDS, MAX_ALERT_SECONDS, parseManifest, saveSoundPrefs, loadSoundPrefs, withBundled, type Ready, type SoundChoice } from '../../web/src/native/alert-sounds'
import { ADHAN_DEFAULTS, ADHAN_KEY, loadAdhanPrefs, modeFor, MUEZZINS, muezzinFor, PRAYERS, readAdhanPrefs, saveAdhanPrefs, SIMPLE, simpleOf, withMode, withMuezzin, withSimple, type AdhanPrefs, type Muezzin, type Prayer } from '../../web/src/native/adhan-prefs'
import { muezzinsFor, shortId, SILENCE_IOS } from '../../web/src/native/adhan-sound'
import { adhanChecks, alarmClip, alwaysAlarmItems, expectedSounds, staleSounds, type CheckState } from '../../web/src/native/adhan-always'
import { ADHAN_CHECK_TEXT } from '../../web/src/native/adhan-check-strings'
import { adhanItems, serviceFile } from '../../web/src/native/android/adhan-alarm'
import { withMuezzinAll } from '../../web/src/native/AdhanSettings'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const APP = 'web/ios/App/App'
const PBX = read('web/ios/App/App.xcodeproj/project.pbxproj')
const MANIFEST = parseManifest(JSON.parse(read('web/public/sounds/manifest.json')))
const IOS = BUNDLED_SOUNDS.ios as Record<string, string>
/** A fresh install with no connection: the bundle only. */
const BUNDLE_ONLY: Ready = withBundled({}, IOS)

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) })
})
afterEach(() => vi.unstubAllGlobals())

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض' }
const JEDDAH = { lat: 21.4858, lng: 39.1925, timeZone: 'Asia/Riyadh', name: 'جدة' }
const NOW = new Date('2026-12-04T15:00:00Z')

/** The muezzins every prayer can ring in the clip mode on the iPhone (Hakim too since his Fajr clip, add275). */
const VOICES = MUEZZINS.filter((z) => PRAYERS.every((p) => muezzinsFor(MANIFEST, p, 'ios', 'short').includes(z)))

/** The file a prayer must ring with for a muezzin, named here from the bundle's own files (not from the app's rule):
 *  muslim-adhan-[fajr-]short[--<muezzin>]-<first 12 of the file's SHA-256>.caf. */
function bundleFile(p: Prayer, z: Muezzin): string {
  const stem = `muslim-adhan-${p === 'fajr' ? 'fajr-' : ''}short${z === 'doha' ? '' : `--${z}`}-`
  const hits = fs.readdirSync(path.join(ROOT, APP)).filter((n) => n.startsWith(stem) && /^[0-9a-f]{12}\.caf$/.test(n.slice(stem.length)))
  expect(hits, `${p} ${z}`).toHaveLength(1)
  const name = hits[0]
  const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, APP, name))).digest('hex')
  expect(name).toBe(`${stem}${sha.slice(0, 12)}.caf`)
  return name
}

/** The length of a CAF in seconds from its own chunks (desc, pakt or data). */
function cafSeconds(p: string): number {
  const b = fs.readFileSync(p)
  let i = 8
  let rate = 0
  let fpp = 0
  let bpp = 0
  let frames = -1
  let data = -1
  while (i + 12 <= b.length) {
    const type = b.subarray(i, i + 4).toString('latin1')
    const size = Number(b.readBigInt64BE(i + 4))
    const at = i + 12
    if (type === 'desc') {
      rate = b.readDoubleBE(at)
      bpp = b.readUInt32BE(at + 16)
      fpp = b.readUInt32BE(at + 20)
    }
    if (type === 'pakt') frames = Number(b.readBigInt64BE(at + 8))
    if (type === 'data') data = size === -1 ? b.length - at - 4 : size - 4
    if (size === -1) break
    i = at + size
  }
  return frames >= 0 ? frames / rate : ((data / bpp) * fpp) / rate
}

/** A NotifyApi that keeps what is scheduled, as the system would (cancel removes, schedule replaces by id). */
function fakeSystem() {
  const pending = new Map<number, Record<string, unknown>>()
  const api: NotifyApi = {
    checkPermissions: async () => ({ display: 'granted' }) as never,
    requestPermissions: async () => ({ display: 'granted' }) as never,
    getPending: async () => ({ notifications: [...pending.values()].map((n) => ({ id: n.id as number, title: '', body: '', extra: n.extra })) }) as never,
    cancel: async (o) => void o.notifications.forEach((n) => pending.delete(Number(n.id))),
    schedule: async (o) => {
      for (const n of o.notifications) pending.set(n.id, n as never)
      return { notifications: [] }
    },
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }) as never,
  }
  return { api, pending }
}

/** One scheduling as the app does it at launch (device.ts ctxOf): the saved choice read now, the phone's files. */
async function planNow(api: NotifyApi, place = RIYADH, now = NOW, ready: Ready = BUNDLE_ONLY, os: 'ios' | 'android' = 'ios') {
  const prefs = loadAdhanPrefs()
  const ctx: AlertContext = { place: place as never, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', platform: os, sound: { choice: loadSoundPrefs().prayer, ready, adhan: { prefs, caps: { alarm: {} } } }, timeSensitive: { on: true, setting: 'enabled' } }
  return reschedule(api, { bells: ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: true }, ctx, now)
}

const prayerSounds = (pending: Map<number, Record<string, unknown>>) =>
  [...pending.values()].filter((n) => (PRAYERS as readonly unknown[]).includes((n.extra as { kind: string }).kind)).map((n) => ({ kind: (n.extra as { kind: Prayer }).kind, sound: n.sound as string | undefined }))

describe('§0.1 the chosen sound holds through every scheduling (the iPhone, no connection)', () => {
  it('for every muezzin: chosen once, then five schedulings (later days, another city, the app opened again): every prayer rings his clip', async () => {
    expect(VOICES).toEqual(['doha', 'daghriri', 'khoj', 'afifi', 'surayhi', 'hakim'])
    for (const z of VOICES) {
      store.clear()
      // the person's tap at the top of the adhan settings (AdhanSettings.tsx withMuezzinAll), saved
      saveAdhanPrefs(withMuezzinAll(ADHAN_DEFAULTS, 'system', z))
      const sys = fakeSystem()
      const runs: [typeof RIYADH, Date][] = [
        [RIYADH, NOW],
        [RIYADH, new Date(NOW.getTime() + 3600_000)],
        [JEDDAH, new Date(NOW.getTime() + 86_400_000)],
        [JEDDAH, new Date(NOW.getTime() + 2 * 86_400_000)],
        [RIYADH, new Date(NOW.getTime() + 5 * 86_400_000)],
      ]
      for (const [place, now] of runs) {
        const n = await planNow(sys.api, place, now)
        expect(n).toBeGreaterThan(0)
        const got = prayerSounds(sys.pending)
        expect(got.length).toBeGreaterThan(20)
        for (const g of got) expect(g.sound, `${z} ${g.kind}`).toBe(bundleFile(g.kind, z))
        // and the stored choice is still exactly the person's
        expect(PRAYERS.map((p) => muezzinFor(loadAdhanPrefs(), p))).toEqual(PRAYERS.map(() => z))
      }
    }
  })

  it('from every stored shape of 1.3.2 / 1.3.3 (the update keeps the data): what each prayer rings', async () => {
    type Case = { name: string; adhan: unknown; legacy?: SoundChoice; want: Record<Prayer, { mode: string; z: Muezzin }> }
    const all = (mode: string, z: Muezzin = 'doha') => Object.fromEntries(PRAYERS.map((p) => [p, { mode, z }])) as Case['want']
    const cases: Case[] = [
      // a person who never touched «لكل صلاة صوتها», the old setting «صوت النظام»: the adhan now (Talal 18:43)
      { name: 'nothing stored, system', adhan: null, legacy: 'system', want: all('short') },
      { name: 'nothing stored, opening', adhan: null, legacy: 'adhan', want: all('short') },
      { name: 'nothing stored, calm', adhan: null, legacy: 'calm', want: all('calm') },
      // 1.3.2 build 37 after the sheet chose a muezzin for the five (fajr275 mark written by the save)
      { name: 'afifi for the five', adhan: { modes: { fajr: 'short', dhuhr: 'short', asr: 'short', maghrib: 'short', isha: 'short' }, fajr275: true, muezzin: { fajr: 'afifi', dhuhr: 'afifi', asr: 'afifi', maghrib: 'afifi', isha: 'afifi' } }, legacy: 'system', want: all('short', 'afifi') },
      // a Fajr saved as the whole adhan before add275: moved once to the tathwib clip
      { name: 'pre-275 fajr full', adhan: { modes: { fajr: 'full' }, muezzin: { fajr: 'khoj' } }, legacy: 'adhan', want: { ...all('short'), fajr: { mode: 'short', z: 'khoj' } } },
      // the whole adhan chosen after add275: kept, its notification rings the clip
      { name: 'full kept', adhan: { modes: { dhuhr: 'full', fajr: 'full' }, fajr275: true, muezzin: { dhuhr: 'surayhi', fajr: 'surayhi' } }, legacy: 'system', want: { ...all('short'), fajr: { mode: 'full', z: 'surayhi' }, dhuhr: { mode: 'full', z: 'surayhi' } } },
      // a prayer the person set to the phone's sound in its own row: kept (only the person changes it)
      { name: 'own system', adhan: { modes: { asr: 'system' } }, legacy: 'system', want: { ...all('short'), asr: { mode: 'system', z: 'doha' } } },
      // «الأذان يُسمع دائمًا» turned off by the person: everything as before
      { name: 'always off', adhan: { always: false }, legacy: 'system', want: all('system') },
    ]
    for (const c of cases) {
      store.clear()
      if (c.adhan) store.set(ADHAN_KEY, JSON.stringify(c.adhan))
      if (c.legacy) saveSoundPrefs({ prayer: c.legacy })
      const prefs = loadAdhanPrefs()
      for (const p of PRAYERS) {
        expect(modeFor(prefs, p, loadSoundPrefs().prayer), `${c.name} ${p}`).toBe(c.want[p].mode)
        expect(muezzinFor(prefs, p), `${c.name} ${p}`).toBe(c.want[p].z)
      }
      const sys = fakeSystem()
      for (let i = 0; i < 5; i++) await planNow(sys.api, RIYADH, new Date(NOW.getTime() + i * 86_400_000))
      for (const g of prayerSounds(sys.pending)) {
        const w = c.want[g.kind]
        const want = w.mode === 'short' || w.mode === 'full' ? bundleFile(g.kind, w.z) : w.mode === 'calm' ? 'muslim-calm.caf' : 'default'
        expect(g.sound, `${c.name} ${g.kind}`).toBe(want)
      }
      // nothing was written over the stored choice by planning
      expect(store.get(ADHAN_KEY) ?? null).toBe(c.adhan ? JSON.stringify(c.adhan) : null)
    }
  })

  it('no prayer notification ever goes out without a sound unless the person chose «صامت» (or «اهتزاز فقط», the silent file)', async () => {
    for (const z of VOICES)
      for (const mode of ['system', 'full', 'short', 'calm', 'spoken', 'vibrate', 'silent'] as const) {
        store.clear()
        saveAdhanPrefs(withMode(withMuezzin(ADHAN_DEFAULTS, 'dhuhr', z), 'dhuhr', mode))
        const sys = fakeSystem()
        await planNow(sys.api)
        for (const g of prayerSounds(sys.pending).filter((x) => x.kind === 'dhuhr')) {
          if (mode === 'silent') expect(g.sound).toBeUndefined()
          else if (mode === 'vibrate') expect(g.sound).toBe(SILENCE_IOS)
          else expect(g.sound, `${z} ${mode}`).toMatch(/^(default|muslim-[a-z0-9-]+\.caf)$/)
        }
      }
  })
})

describe('§0.2 every muezzin rings in his own voice with no download', () => {
  it('each prayer × muezzin: the clip is carried in the bundle (a resource of the project), CAF, under 30 s', () => {
    for (const z of VOICES)
      for (const p of PRAYERS) {
        const name = bundleFile(p, z)
        expect(IOS[shortId(p, z)], `${p} ${z}`).toBe(name)
        expect(PBX).toContain(`/* ${name} in Resources */,`)
        const s = cafSeconds(path.join(ROOT, APP, name))
        expect(s).toBeGreaterThan(10)
        expect(s).toBeLessThan(MAX_ALERT_SECONDS)
        // the same bytes as the server's file of that slot (its manifest entry)
        const e = MANIFEST.sounds.find((x) => x.id === shortId(p, z))!
        expect(name).toContain(e.files.ios!.sha256.slice(0, 12))
      }
  })

  it('before add284 (only Doha’s opening carried), a non-Doha muezzin with no download rang Doha’s voice for the four', () => {
    const before: Record<string, string> = { ...IOS }
    for (const z of VOICES) if (z !== 'doha') delete before[`adhan-short--${z}`]
    const old = withBundled({}, before)
    for (const z of VOICES.filter((x) => x !== 'doha')) {
      const prefs = withMuezzinAll(ADHAN_DEFAULTS, 'system', z)
      const want = expectedSounds(prefs, 'system', 'ios', old, { alarm: {} }, 'ar')
      expect(want.dhuhr, z).toBe(IOS['adhan-short'])
      expect(expectedSounds(prefs, 'system', 'ios', BUNDLE_ONLY, { alarm: {} }, 'ar').dhuhr).toBe(bundleFile('dhuhr', z))
    }
  })
})

describe('§0.3 the 64 pending notifications', () => {
  it('with every reminder on, the plan stays at 64 and each prayer entry in it carries the chosen clip', async () => {
    saveAdhanPrefs(withMuezzinAll(ADHAN_DEFAULTS, 'system', 'khoj'))
    const prefs = loadAdhanPrefs()
    const p = planAlerts({ place: RIYADH, bells: ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: true, adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 }, adhkarTexts: { title: 'مسلم', morning: 'm', evening: 'e', morningUrl: '/m', eveningUrl: '/e' }, pre: { on: true, min: 15 }, iqama: { on: true, min: prefs.iqama.min }, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW })
    expect(p).toHaveLength(IOS_PENDING_LIMIT)
    const prayers = p.filter((a) => (PRAYERS as readonly string[]).includes(a.kind))
    for (const a of prayers) expect(toNotification(a, false, 'ios', { choice: 'system', ready: BUNDLE_ONLY, adhan: { prefs, caps: { alarm: {} } } }).sound).toBe(bundleFile(a.kind as Prayer, 'khoj'))
    // the horizon: how many days of prayers the 64 hold with everything on (written in the root cause)
    const days = new Set(prayers.map((a) => new Date(a.at).toISOString().slice(0, 10)))
    expect(days.size).toBeGreaterThanOrEqual(3)
  })
})

describe('§1 «الأذان يُسمع دائمًا»', () => {
  it('on by default and stored only when off; only the person turns it off', () => {
    expect(ADHAN_DEFAULTS.always).toBe(true)
    expect(readAdhanPrefs(null).always).toBe(true)
    expect(readAdhanPrefs({ always: false }).always).toBe(false)
    saveAdhanPrefs({ ...ADHAN_DEFAULTS, always: false })
    expect(JSON.parse(store.get(ADHAN_KEY)!)).toEqual({ always: false })
    saveAdhanPrefs({ ...loadAdhanPrefs(), always: true })
    expect(store.has(ADHAN_KEY)).toBe(false)
  })

  it('the alarm rings each adhan prayer whose bell is on with a clip carried in the bundle, the chosen voice; nothing when off', () => {
    const bells = new Set(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
    for (const z of VOICES) {
      const prefs = withMuezzinAll(ADHAN_DEFAULTS, 'system', z)
      const items = alwaysAlarmItems(prefs, 'system', bells)
      expect(items.map((i) => i.prayer)).toEqual([...PRAYERS])
      for (const i of items) {
        expect(i.sound).toBe(bundleFile(i.prayer, z))
        expect(Object.values(IOS)).toContain(i.sound)
        expect(alarmClip(i.prayer, prefs)).toBe(i.sound)
      }
      expect(alwaysAlarmItems({ ...prefs, always: false }, 'system', bells)).toEqual([])
    }
    // the calm tone, silent and a bell off: no alarm
    const mixed = withMode(withMode(ADHAN_DEFAULTS, 'asr', 'calm'), 'isha', 'silent')
    expect(alwaysAlarmItems(mixed, 'system', new Set(['fajr', 'asr', 'isha', 'maghrib'])).map((i) => i.prayer)).toEqual(['fajr', 'maghrib'])
  })

  it('the notification keeps the clip beside the alarm, named in its extra (`clip`) for the native «no adhan twice»', () => {
    const p = planAlerts({ place: RIYADH, bells: ['dhuhr'], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW })
    const prefs = withMuezzinAll(ADHAN_DEFAULTS, 'system', 'surayhi')
    const n = toNotification(p[0], false, 'ios', { choice: 'system', ready: BUNDLE_ONLY, adhan: { prefs, caps: { alarm: { dhuhr: true } } } }, undefined, 'ar', RIYADH.timeZone)
    expect(n.sound).toBe(bundleFile('dhuhr', 'surayhi'))
    expect(n.extra).toMatchObject({ kind: 'dhuhr', sound: n.sound, clip: n.sound, at: p[0].at })
    // Android's notifications are left as they were (no new field)
    expect(toNotification(p[0], false, 'android', { choice: 'system', ready: BUNDLE_ONLY, adhan: { prefs, caps: { alarm: {} } } }).extra).toEqual({ url: p[0].url, kind: 'dhuhr' })
  })

  it('the native side: carried copies leave Library/Sounds, the clip is checked at each renewal, notifications follow the alarms', () => {
    const alarm = read(`${APP}/AdhanAlarm.swift`)
    expect(alarm).toContain('static func dedupe()')
    // Since build 42 the notifications follow the alarms in AlertPlan.swift / AlertPlanCore.swift, at their absolute
    // times (Talal 7 Dec, adhan.md (د); worker/test/adhan-fix-1207.test.ts): the clip back where no alarm rings, none beside one.
    expect(read(`${APP}/AlertPlan.swift`)).toContain('c.sound = audible ? clip.map { UNNotificationSound(named: UNNotificationSoundName($0)) } : nil')
    expect(read(`${APP}/AlertPlanCore.swift`)).toContain('abs($0 - atMs / 1000) < alarmWindowS')
    expect(read(`${APP}/AlertPlanCore.swift`)).toContain('static let alarmWindowS: Double = 90')
    expect(alarm).toContain('AdhanAlarmConfig.dedupe()')
    expect(read(`${APP}/AlertSoundsPlugin.swift`)).toMatch(/func status\([^)]*\) \{\s*\/\/[^\n]*\n\s*AdhanAlarmConfig\.dedupe\(\)/)
    expect(read(`${APP}/MuslimBackground.swift`)).toContain('await refresh("background")')
    expect(alarm).toContain('await AlertPlanner.syncNow("adhan renew")')
    expect(read(`${APP}/AdhanAlarmPlugin.swift`)).toContain('AdhanAlarmScheduler.renew()')
  })

  it('Android: the opening rings through the adhan service (the alarm stream) with the switch on, not as a second notification', () => {
    const ready: Ready = { 'adhan-short--afifi': 'muslim-adhan-short--afifi-9f86d081884c.m4a', 'adhan-fajr-short--afifi': 'muslim-adhan-fajr-short--afifi-9f86d081884c.m4a' }
    const prefs = withMuezzinAll(ADHAN_DEFAULTS, 'system', 'afifi')
    const p = planAlerts({ place: RIYADH, bells: ['fajr', 'dhuhr'], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW })
    const caps = { alarm: { fajr: true, dhuhr: true } }
    for (const a of p) expect(alarmRings(a, { platform: 'android', sound: { choice: 'system', ready, adhan: { prefs, caps } } })).toBe(true)
    expect(adhanItems(p, prefs, caps, ready, 'ar', 'system').map((i) => i.file)).toEqual(p.map((a) => ready[shortId(a.kind as Prayer, 'afifi')]))
    expect(serviceFile('dhuhr', 'calm', 'afifi', ready)).toBeUndefined()
    for (const a of p) expect(alarmRings(a, { platform: 'android', sound: { choice: 'system', ready, adhan: { prefs: { ...prefs, always: false }, caps } } })).toBe(false)
    expect(read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/adhan/AdhanService.java')).toContain('USAGE_ALARM')
    expect(read('web/android/app/src/main/AndroidManifest.xml')).toContain('android.permission.ACCESS_NOTIFICATION_POLICY')
  })

  it('«جرّب الآن» on Android keeps its own id through a reschedule', async () => {
    const sys = fakeSystem()
    sys.pending.set(TEST_ID, { id: TEST_ID, extra: { kind: 'test' } })
    await planNow(sys.api)
    expect(sys.pending.has(TEST_ID)).toBe(true)
  })
})

describe('§1 the three choices of each prayer', () => {
  it('أذان / تنبيه هادئ / بدون صوت read and write the prayer’s own mode', () => {
    expect(SIMPLE).toEqual(['adhan', 'calm', 'none'])
    expect(['short', 'full', 'calm', 'spoken', 'silent', 'vibrate', 'system'].map((m) => simpleOf(m as never))).toEqual(['adhan', 'adhan', 'calm', 'calm', 'none', 'none', null])
    let p: AdhanPrefs = withMode(ADHAN_DEFAULTS, 'isha', 'full')
    p = withSimple(p, 'system', 'isha', 'adhan')
    expect(p.modes.isha).toBe('full')
    p = withSimple(p, 'system', 'isha', 'calm')
    expect(p.modes.isha).toBe('calm')
    p = withSimple(p, 'system', 'isha', 'none')
    expect(p.modes.isha).toBe('silent')
    p = withSimple(p, 'system', 'isha', 'adhan')
    expect(p.modes.isha).toBe('short')
  })
})

describe('§1 «فحص الأذان»', () => {
  const base: CheckState = { os: 'ios', perm: 'granted', bellsOn: true, always: true, soundSetting: 'enabled', timeSensitive: 'enabled', alarm: { supported: true, auth: 'authorized' }, clipsOk: true, stale: 0, count: 64, prayers: 40 }
  const ids = (s: CheckState) => adhanChecks(s).map((r) => `${r.id}:${r.ok}${r.fix ? `>${r.fix}` : ''}`)
  it('all well on iOS 26', () => {
    expect(ids(base)).toEqual(['perm:true', 'bells:true', 'sounds:true', 'alarm:true', 'silent:true', 'focus:true', 'clip:true', 'last:true', 'count:true'])
  })
  it('each condition shows ✗ with the button that fixes it', () => {
    expect(ids({ ...base, perm: 'prompt' })[0]).toBe('perm:false>ask')
    expect(ids({ ...base, perm: 'denied' })[0]).toBe('perm:false>settings')
    expect(ids({ ...base, bellsOn: false })).toContain('bells:false>times')
    expect(ids({ ...base, soundSetting: 'disabled' })).toContain('sounds:false>settings')
    expect(ids({ ...base, alarm: { supported: true, auth: 'notDetermined' } })).toEqual(expect.arrayContaining(['alarm:false>alarm', 'silent:null>alarm']))
    expect(ids({ ...base, alarm: { supported: true, auth: 'denied' }, timeSensitive: 'disabled' })).toEqual(expect.arrayContaining(['alarm:false>settings', 'focus:false>settings']))
    expect(ids({ ...base, clipsOk: false })).toContain('clip:false>reschedule')
    expect(ids({ ...base, stale: 3 })).toContain('last:false>reschedule')
    expect(ids({ ...base, count: 0, prayers: 0 })).toEqual(expect.arrayContaining(['last:false>reschedule', 'count:false>reschedule']))
  })
  it('before iOS 26 the silent switch is said plainly (no fix the app can give)', () => {
    expect(ids({ ...base, alarm: { supported: false, auth: 'notDetermined' } })).toEqual(['perm:true', 'bells:true', 'sounds:true', 'silent:null', 'focus:true', 'clip:true', 'last:true', 'count:true'])
  })
  it('Android: Do Not Disturb access and exact alarms', () => {
    expect(ids({ ...base, os: 'android', dnd: false, exact: false, alarm: null })).toEqual(['perm:true', 'bells:true', 'silent:true', 'focus:false>dnd', 'exact:false>exact', 'clip:true', 'count:true'])
  })
  it('stale sounds: a pending prayer whose sound is not the chosen one', () => {
    const want = expectedSounds(withMuezzinAll(ADHAN_DEFAULTS, 'system', 'daghriri'), 'system', 'ios', BUNDLE_ONLY, { alarm: {} }, 'ar')
    expect(staleSounds([{ kind: 'dhuhr', sound: want.dhuhr }, { kind: 'fajr', sound: want.fajr }, { kind: 'ward', sound: 'x' }], want)).toBe(0)
    expect(staleSounds([{ kind: 'dhuhr', sound: IOS['adhan-short'] }], want)).toBe(1)
  })
  it('the check and «جرّب الآن» are loaded lazily (nothing before the first screen)', () => {
    const s = read('web/src/native/AdhanSettings.tsx')
    expect(s).toContain("lazy(() => import('./AdhanCheck')")
    // nothing of adhan-always.ts is a static part of the settings' chunk (its file name would be listed before the first screen)
    expect(s).not.toMatch(/^import .*from '\.\/adhan-always'/m)
    // the new rules in a style sheet of their own, read with the settings (not the first screen's adhan-settings.css)
    expect(read('web/src/native/adhan-settings.css')).not.toContain('adhan-check')
    expect(s).not.toMatch(/^import .*from '\.\/adhan-check-device'/m)
    expect(s).toContain("d.tryAdhan(lang, open ?? 'dhuhr')")
  })
})

describe('§1 the new words in all 32 languages (CLAUDE.md §4)', () => {
  it('every language has every string, the placeholders kept, no Latin letters inside the Arabic', () => {
    const keys = Object.keys(ADHAN_CHECK_TEXT.ar)
    for (const l of ALL_LANGS) {
      const t = ADHAN_CHECK_TEXT[l] as unknown as Record<string, string>
      expect(t, l).toBeTruthy()
      expect(Object.keys(t).sort(), l).toEqual([...keys].sort())
      for (const k of keys) expect(t[k].trim().length, `${l}.${k}`).toBeGreaterThan(0)
      expect(t.count, l).toContain('{n}')
      expect(t.count, l).toContain('{max}')
      for (const k of keys) expect(t[k], `${l}.${k}`).not.toMatch(/!/)
    }
    for (const k of keys) expect((ADHAN_CHECK_TEXT.ar as unknown as Record<string, string>)[k].replace(/\{(n|max|t|z)\}/g, ''), k).not.toMatch(/[A-Za-z]/)
  })
})
