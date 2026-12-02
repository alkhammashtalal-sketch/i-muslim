// The full Doha adhan inside the iPhone app (add-on 0072-add251 §1.2: «بلا نشر على الخادم», the offline rule of add236
// §2): the five prayers' alarm files (web/public/sounds/adhan-alarm-<prayer>.caf, approved, Public Domain Mark 1.0) are
// carried at the bundle's root under the name a download would get, as resources of the App target; the AlarmKit alarm
// and the in-app full adhan use them with no server and no connection; and the settings offer «الأذان كاملًا» and its
// alarm from them even when the server's manifest lists none (the deployed next manifest, 24 November).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const dev = vi.hoisted(() => ({
  status: { ready: {} as Record<string, string>, bundled: undefined as Record<string, string> | undefined },
  prepared: [] as string[],
}))
vi.mock('../../web/src/native/platform', () => ({ isNative: () => true, isAndroid: () => false, platform: () => 'ios' }))
vi.mock('../../web/node_modules/@capacitor/core/dist/index.cjs.js', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
  registerPlugin: () => ({
    status: async () => ({ ready: { ...dev.status.ready }, ...(dev.status.bundled ? { bundled: { ...dev.status.bundled } } : {}) }),
    prepare: async (o: { id: string }) => {
      dev.prepared.push(o.id)
      return { ok: false, error: 'download' }
    },
    channels: async () => ({ ready: {} }),
    synthesize: async () => ({ ok: false }),
    preview: async () => ({ ok: true }),
    stopPreview: async () => undefined,
  }),
}))

import { alarmOfFull, BUNDLED_SOUNDS, CARRIED_ENTRIES, localName, MAX_ALARM_SECONDS, parseManifest, usable, withBundled, withCarried, type SoundId, type SoundManifest } from '../../web/src/native/alert-sounds'
import { alarmId, fullId, muezzinsFor } from '../../web/src/native/adhan-sound'
import { ADHAN_DEFAULTS, PRAYERS, withMode, withMuezzin } from '../../web/src/native/adhan-prefs'
import { alarmPrayers } from '../../web/src/native/adhan-alarm-ios'
import { prepareAdhan } from '../../web/src/native/adhan-device'
import { serverManifest } from '../../web/src/native/alert-sounds-device'
import { offeredModes } from '../../web/src/native/AdhanSettings'
import { nativeSteps } from '../../web/src/v2/daily/adhan-player'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const APP = 'web/ios/App/App'
const REPO = parseManifest(JSON.parse(read('web/public/sounds/manifest.json')))
const IOS = BUNDLED_SOUNDS.ios as Record<string, string>
const ALARMS = PRAYERS.map((p) => alarmId(p, 'doha'))
/** The deployed next manifest of 24 November: no alarm file and no full adhan listed. */
const NEXT: SoundManifest = { v: 1, sounds: REPO.sounds.filter((s) => !/^adhan-(alarm|full)-/.test(s.id)) }

/** A CAF file's format and length from its own chunks (Apple, «Core Audio Format Specification»). */
function caf(buf: Buffer) {
  expect(buf.subarray(0, 4).toString('latin1')).toBe('caff')
  let off = 8
  let rate = 0
  let fmt = ''
  let bytesPerPacket = 0
  let framesPerPacket = 0
  let data = 0
  while (off + 12 <= buf.length) {
    const type = buf.subarray(off, off + 4).toString('latin1')
    const size = Number(buf.readBigInt64BE(off + 4))
    const body = off + 12
    if (type === 'desc') {
      rate = buf.readDoubleBE(body)
      fmt = buf.subarray(body + 8, body + 12).toString('latin1')
      bytesPerPacket = buf.readUInt32BE(body + 16)
      framesPerPacket = buf.readUInt32BE(body + 20)
    }
    if (type === 'data') data = (size === -1 ? buf.length - body : size) - 4
    if (size < 0) break
    off = body + size
  }
  return { fmt, rate, seconds: ((data / bytesPerPacket) * framesPerPacket) / rate }
}

let clock = Date.parse('2026-11-24T09:00:00Z')
beforeEach(() => {
  clock += 2 * 3600_000
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(clock)
  dev.status = { ready: {}, bundled: undefined }
  dev.prepared = []
  vi.unstubAllGlobals()
})

describe('the five full Doha adhan files carried in the app', () => {
  it.each(ALARMS)('%s: the approved bytes of web/public/sounds, named by its SHA, CAF IMA4 under 300 s', (id) => {
    const name = IOS[id]
    const e = REPO.sounds.find((s) => s.id === id)!
    expect(e.approved).toBe(true)
    const f = e.files.ios!
    expect(name).toBe(localName(id, f))
    const b = fs.readFileSync(path.join(ROOT, APP, name))
    const sha = crypto.createHash('sha256').update(b).digest('hex')
    expect(sha).toBe(f.sha256)
    expect(sha).toBe(crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'web/public', f.path))).digest('hex'))
    expect(name).toBe(`muslim-${id}-${sha.slice(0, 12)}.caf`)
    const c = caf(b)
    expect(c.fmt).toBe('ima4')
    expect(c.seconds).toBeGreaterThan(120)
    expect(c.seconds).toBeLessThan(MAX_ALARM_SECONDS)
    expect(Math.abs(c.seconds - f.seconds)).toBeLessThan(0.1)
  })
  it('are resources of the App target (Copy Bundle Resources), once each, and add 8.46 MB', () => {
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    const resources = pbx.slice(pbx.indexOf('/* Begin PBXResourcesBuildPhase section */'), pbx.indexOf('/* End PBXResourcesBuildPhase section */'))
    let bytes = 0
    for (const id of ALARMS) {
      const name = IOS[id]
      expect(pbx).toContain(`/* ${name} in Resources */ = {isa = PBXBuildFile;`)
      expect(pbx).toContain(`path = "${name}"; sourceTree = "<group>"; };`)
      expect(resources.split(`/* ${name} in Resources */,`).length - 1).toBe(1)
      bytes += fs.statSync(path.join(ROOT, APP, name)).size
    }
    expect(bytes).toBe(8_459_926)
  })
  it('the carried entries are the repository manifest’s own, approved, with their credit', () => {
    for (const e of CARRIED_ENTRIES) {
      const r = REPO.sounds.find((s) => s.id === e.id)!
      expect(e.approved).toBe(true)
      expect(e.files.ios).toEqual(r.files.ios)
      expect(e.credit).toEqual(r.credit)
    }
    // add275: and Hakim's Fajr clip, his first tathwib, before the server lists it
    expect(CARRIED_ENTRIES.map((e) => e.id).sort()).toEqual([...ALARMS, ...PRAYERS.map((p) => fullId(p, 'doha')), 'adhan-fajr-short--hakim'].sort())
  })
})

describe('offered from the bundle when the server lists none (pure)', () => {
  it('the next manifest plus the carried files offers the full adhan and its alarm for every prayer', () => {
    for (const p of PRAYERS) expect(offeredModes(NEXT, p, 'ios')).not.toContain('full')
    const m = withCarried(NEXT, { ...IOS })
    for (const p of PRAYERS) {
      expect(offeredModes(m, p, 'ios')).toContain('full')
      expect(usable(m, alarmId(p, 'doha'), 'ios')).toBeTruthy()
      expect(usable(m, fullId(p, 'doha'), 'ios')).toBeTruthy()
      expect(muezzinsFor(m, p, 'ios')).toContain('doha')
    }
  })
  it('only what the bundle really holds, and the server’s own entry stands as the server says', () => {
    expect(withCarried(NEXT, {})).toBe(NEXT)
    expect(withCarried(NEXT, { 'adhan-alarm-asr': 'muslim-adhan-alarm-asr-000000000000.caf' })).toBe(NEXT)
    const onlyAsr = withCarried(NEXT, { 'adhan-alarm-asr': IOS['adhan-alarm-asr'] })
    expect(onlyAsr.sounds.map((s) => s.id).filter((id) => /^adhan-(alarm|full)-/.test(id)).sort()).toEqual(['adhan-alarm-asr', 'adhan-full-asr'])
    const withdrawn: SoundManifest = { v: 1, sounds: [...NEXT.sounds, { ...CARRIED_ENTRIES[0], approved: false }] }
    expect(usable(withCarried(withdrawn, { ...IOS }), 'adhan-alarm-fajr', 'ios')).toBeNull()
    expect(withCarried(REPO, { ...IOS })).toBe(REPO)
  })
  it('another muezzin keeps its download path: nothing of his is carried', () => {
    // Only Hakim's Fajr clip (add275), carried until the server lists it; his and the others' other files download.
    expect(CARRIED_ENTRIES.filter((e) => e.id.includes('--')).map((e) => e.id)).toEqual(['adhan-fajr-short--hakim'])
    expect(alarmOfFull('/sounds/adhan-full--egypt.m4a')).toBe('adhan-alarm--egypt')
    expect(alarmOfFull('/sounds/adhan-fajr-full--egypt.m4a')).toBe('adhan-fajr-alarm--egypt')
    expect(alarmOfFull('/sounds/adhan-full-fajr.m4a')).toBe('adhan-alarm-fajr')
    expect(alarmOfFull('/sounds/adhan-short.caf')).toBeNull()
  })
})

describe('with no server and no connection (iOS)', () => {
  const offline = () => vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Load failed')))

  it('the settings’ manifest offers the full adhan from the bundle', async () => {
    offline()
    dev.status = { ready: {}, bundled: { ...IOS } }
    const m = await serverManifest()
    for (const p of PRAYERS) expect(offeredModes(m, p, 'ios')).toContain('full')
  })
  it('the server’s next manifest (no alarm files) gets them from the bundle', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => NEXT }))
    dev.status = { ready: {}, bundled: { ...IOS } }
    const m = await serverManifest()
    for (const p of PRAYERS) expect(usable(m, alarmId(p, 'doha'), 'ios')).toBeTruthy()
  })
  it('«الأذان كاملًا»: nothing downloaded, AlarmKit is handed the carried file names', async () => {
    offline()
    dev.status = { ready: {}, bundled: { ...IOS } }
    let prefs = ADHAN_DEFAULTS
    for (const p of PRAYERS) prefs = withMode(prefs, p, 'full')
    const bundled = withBundled({}, IOS)
    const ready = await prepareAdhan(withBundled({}, bundled), 'adhan', 'ar', prefs, bundled)
    expect(dev.prepared).toEqual([])
    expect(alarmPrayers(prefs, PRAYERS, ready)).toEqual(PRAYERS.map((p) => ({ prayer: p, sound: IOS[alarmId(p, 'doha')] })))
    // Another muezzin's full adhan is not carried: it is still asked of the server (once that server lists him approved).
    vi.setSystemTime((clock += 2 * 3600_000))
    const approved = { v: 1, sounds: REPO.sounds.map((s) => (s.id.includes('--egypt') ? { ...s, approved: true } : s)) }
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => approved }))
    const egypt = withMuezzin(prefs, 'asr', 'egypt')
    await prepareAdhan(withBundled({}, bundled), 'adhan', 'ar', egypt, bundled)
    expect(dev.prepared).toContain('adhan-alarm--egypt')
  })
  it('the in-app full adhan plays the carried file first, the stream and the opening behind it', () => {
    const ready = withBundled({}, IOS)
    const opening = IOS['adhan-short']
    for (const p of PRAYERS) {
      const steps = nativeSteps(`/sounds/adhan-full-${p}.m4a`, { fallback: opening }, ready)
      expect(steps[0]).toEqual({ name: IOS[alarmId(p, 'doha')] })
      expect((steps[1] as { url: string }).url).toMatch(new RegExp(`/sounds/adhan-full-${p}\\.m4a$`))
      expect(steps[2]).toEqual({ name: opening })
    }
    // The opening's own preview (`local`) is untouched; a muezzin with nothing on the phone streams.
    expect(nativeSteps('/sounds/adhan-full-dhuhr.m4a', { local: opening }, ready)).toEqual([{ name: opening }])
    expect(nativeSteps('/sounds/adhan-full--egypt.m4a', {}, ready)).toHaveLength(1)
  })
})

describe('the native side resolves the carried name', () => {
  it('AlarmKit takes a file of the bundle as well as Library/Sounds, by its name', () => {
    const swift = read(`${APP}/AdhanAlarm.swift`)
    expect(swift).toContain('static func present(_ name: String?) -> Bool { whereIs(name) != nil }')
    expect(swift).toMatch(/Bundle\.main\.url\(forResource: ns\.deletingPathExtension, withExtension: ns\.pathExtension\) != nil \{ return "bundle" \}/)
    expect(swift).toContain('sound: .named(sound)')
    expect(swift).toContain('[adhan] alarm renew')
    // The plugin lists the bundle's CAFs of the slot pattern; the preview finds them by name.
    const plugin = read(`${APP}/AlertSoundsPlugin.swift`)
    expect(plugin).toContain('Bundle.main.paths(forResourcesOfType: "caf", inDirectory: nil)')
    expect(plugin).toMatch(/let u = Bundle\.main\.url\(forResource: \(name as NSString\)\.deletingPathExtension/)
  })
  it('the player reads the phone’s files before choosing its steps, and the times page’s manifest gets the carried entries', () => {
    const player = read('web/src/v2/daily/adhan-player.ts')
    expect(player).toMatch(/await deviceReady\(\)/)
    expect(player).toMatch(/nativeSteps\(path, opts, ready\)/)
    expect(player).toMatch(/d\.carriedOn\(m\)/)
  })
})
