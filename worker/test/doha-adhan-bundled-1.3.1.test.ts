// The Doha adhan's opening inside the iPhone app (add-on 0072-add245 §1.3, the offline rule of add236 §2): the regular
// clip and the Fajr clip are carried in the bundle (web/ios/App/App/muslim-adhan-*-<sha12>.caf, the same bytes as the
// server's web/public/sounds files, Public Domain Mark 1.0), AlertSoundsPlugin.swift lists them (`bundled`), and the
// JS side answers their slots from the bundle first, with no download, so the default adhan («مطلع الأذان», the
// sheet's marked choice) rings at its time on a fresh install with no connection. The download stays for the rest.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const dev = vi.hoisted(() => ({
  os: 'ios' as 'ios' | 'android',
  status: { ready: {} as Record<string, string>, bundled: undefined as Record<string, string> | undefined },
  prepared: [] as string[],
}))
vi.mock('../../web/src/native/platform', () => ({ isNative: () => true, isAndroid: () => dev.os === 'android', platform: () => dev.os }))
vi.mock('../../web/node_modules/@capacitor/core/dist/index.cjs.js', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => dev.os },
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

import { BUNDLED_SOUNDS, localName, MAX_ALERT_SECONDS, needsDownload, parseManifest, soundFor, withBundled, type SoundId } from '../../web/src/native/alert-sounds'
import { entrySound } from '../../web/src/native/adhan-sound'
import { deviceReady, prepareSounds } from '../../web/src/native/alert-sounds-device'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const manifest = parseManifest(JSON.parse(read('web/public/sounds/manifest.json')))
const IOS = BUNDLED_SOUNDS.ios as Record<string, string>
const OPENING = ['adhan-short', 'adhan-fajr-short'] as SoundId[]

/** No connection, as in airplane mode: every request to the network fails; only the manifest's copy carried in the
 *  app (a relative /sounds/manifest.json, kept in the native build) is read, so the opening is offered and listed. */
const offline = () =>
  vi.stubGlobal('fetch', async (u: string) =>
    String(u) === '/sounds/manifest.json' ? { ok: true, json: async () => JSON.parse(read('web/public/sounds/manifest.json')) } : Promise.reject(new TypeError('Load failed')),
  )

let clock = Date.parse('2026-11-23T09:00:00Z')
beforeEach(() => {
  // the server's manifest is remembered up to an hour (alert-sounds-device.ts serverManifest): each test starts later
  clock += 2 * 3600_000
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(clock)
  dev.os = 'ios'
  dev.status = { ready: {}, bundled: undefined }
  dev.prepared = []
  vi.unstubAllGlobals()
})

describe('the files carried in the app', () => {
  it('are the server’s Doha clips byte for byte, named as a download would be, IMA4 CAF under 30 s', () => {
    for (const id of OPENING) {
      const name = IOS[id]
      const f = manifest.sounds.find((s) => s.id === id)!.files.ios!
      if (id !== 'adhan-fajr-short') expect(name).toBe(localName(id, f))
      const b = fs.readFileSync(path.join(ROOT, 'web/ios/App/App', name))
      const sha = crypto.createHash('sha256').update(b).digest('hex')
      expect(crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'web/public', f.path))).digest('hex')).toBe(f.sha256)
      if (id === 'adhan-fajr-short') {
        // add275 on next (Talal 3 Dec): the server's Fajr clip is the new cut; 1.3.1 keeps the one it carries, never
        // fetching the server's (the bundle answers the slot first).
        expect(sha).toBe('8c660457408b55a77cd9e9e0699759ccac7d025ab1473e6df36dad6a4eeed712')
        expect(needsDownload(id, {}, withBundled({}, IOS), localName(id, f))).toBe(false)
        expect(f.seconds).toBeLessThan(MAX_ALERT_SECONDS)
        continue
      }
      expect(sha).toBe(f.sha256)
      expect(b.toString('ascii', 0, 4)).toBe('caff')
      expect(b.includes(Buffer.from('ima4'))).toBe(true)
      expect(f.seconds).toBeLessThan(MAX_ALERT_SECONDS)
      expect(b.length).toBeLessThan(600_000)
    }
  })
  it('are resources of the app target, listed by the plugin and played by its preview', () => {
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    for (const name of Object.values(IOS)) {
      expect(pbx).toContain(`/* ${name} in Resources */ = {isa = PBXBuildFile;`)
      expect(pbx).toContain(`path = "${name}"; sourceTree = "<group>"; };`)
      expect(pbx.split(`/* ${name} in Resources */,`).length - 1).toBe(1)
    }
    const swift = read('web/ios/App/App/AlertSoundsPlugin.swift')
    expect(swift).toContain('call.resolve(["ready": Self.ready(), "bundled": Self.bundled()])')
    expect(swift).toContain('Bundle.main.paths(forResourcesOfType: "caf", inDirectory: nil)')
    // add248: the lookup is soundFile(_:), used by the preview and by «جرّب الأذان الآن».
    expect(swift).toMatch(/let u = Bundle\.main\.url\(forResource: \(name as NSString\)\.deletingPathExtension/)
    expect(swift).toMatch(/let name = call\.getString\("name"\), let f = Self\.soundFile\(name\)/)
  })
  it('stay out of the web copy and of Android (§14), and are in the register with their licence', () => {
    expect(BUNDLED_SOUNDS.android).toEqual({})
    expect(read('docs/COMPONENTS.csv')).toMatch(/muslim-adhan-short-6dee51f16e84\.caf.*Public Domain Mark 1\.0/)
    expect(read('licenses/adhan-doha.md')).toContain(IOS['adhan-fajr-short'])
  })
})

describe('the bundle first (pure)', () => {
  it('a carried file answers its slot over a downloaded one, and is never downloaded', () => {
    const ready = { 'adhan-short': 'muslim-adhan-short-000000000000.caf', 'adhan-full-asr': 'x' }
    const r = withBundled(ready, IOS)
    expect(r['adhan-short']).toBe(IOS['adhan-short'])
    expect(r['adhan-fajr-short']).toBe(IOS['adhan-fajr-short'])
    expect(r['adhan-full-asr']).toBe('x')
    expect(needsDownload('adhan-short', {}, IOS, 'muslim-adhan-short-999999999999.caf')).toBe(false)
    expect(needsDownload('adhan-full-asr', {}, IOS, 'muslim-adhan-full-asr-999999999999.m4a')).toBe(true)
    expect(needsDownload('adhan-full-asr', { 'adhan-full-asr': 'n' }, IOS, 'n')).toBe(false)
  })
  it('takes only names of the slot pattern from the native side', () => {
    expect(withBundled({}, { 'adhan-short': '../x.caf', calm: 'muslim-calm.caf', 'adhan-fajr-short': 'muslim-adhan-short-6dee51f16e84.caf' })).toEqual({})
    expect(withBundled({ a: 'b' }, null)).toEqual({ a: 'b' })
    expect(withBundled({}, ['x'])).toEqual({})
  })
})

describe('a fresh install with no connection (iOS)', () => {
  it('chooses the carried files, downloads nothing, and the prayer alerts ring the adhan', async () => {
    offline()
    dev.status = { ready: {}, bundled: { ...IOS } }
    const ready = await prepareSounds('adhan', 'ar')
    expect(dev.prepared.filter((id) => OPENING.includes(id as SoundId))).toEqual([])
    expect(ready['adhan-short']).toBe(IOS['adhan-short'])
    expect(ready['adhan-fajr-short']).toBe(IOS['adhan-fajr-short'])
    expect(soundFor('prayer', 'adhan', 'ios', ready)).toEqual({ sound: IOS['adhan-short'] })
    expect(soundFor('fajr', 'adhan', 'ios', ready)).toEqual({ sound: IOS['adhan-fajr-short'] })
    // each prayer's entry: «مطلع الأذان» rings it; «الأذان كاملًا» without its alarm file falls to the same opening
    for (const prayer of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) {
      const want = prayer === 'fajr' ? IOS['adhan-fajr-short'] : IOS['adhan-short']
      expect(entrySound({ prayer, mode: 'short', muezzin: 'doha', lang: 'ar', os: 'ios', ready, caps: { alarm: {} }, own: false })).toEqual({ sound: want, plays: 'short' })
      expect(entrySound({ prayer, mode: 'full', muezzin: 'doha', lang: 'ar', os: 'ios', ready, caps: { alarm: {} }, own: true })).toEqual({ sound: want, plays: 'short' })
    }
  })
  it('the carried file wins over an older download already on the phone', async () => {
    offline()
    dev.status = { ready: { 'adhan-short': 'muslim-adhan-short-aaaaaaaaaaaa.caf' }, bundled: { ...IOS } }
    expect((await deviceReady()).ready['adhan-short']).toBe(IOS['adhan-short'])
  })
  it('without the carried files (an older build), the download path stays and the phone’s sound stands in offline', async () => {
    offline()
    dev.status = { ready: {}, bundled: undefined }
    const ready = await prepareSounds('adhan', 'ar')
    expect(dev.prepared).toEqual(expect.arrayContaining(OPENING))
    expect(ready['adhan-short']).toBeUndefined()
    expect(soundFor('prayer', 'adhan', 'ios', ready)).toEqual({ sound: 'default' })
  })
})

describe('Android is unchanged (CLAUDE.md §14)', () => {
  it('no bundled list: the opening is still fetched from the server', async () => {
    dev.os = 'android'
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => JSON.parse(read('web/public/sounds/manifest.json')) }))
    await prepareSounds('adhan', 'ar')
    expect(dev.prepared).toEqual(expect.arrayContaining(OPENING))
  })
})
