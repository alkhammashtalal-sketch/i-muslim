// The iPhone's question for the location is asked by the app itself, at once (28 December 2026): @capacitor/geolocation asks it from the
// background queue, and on two of the three simulators of that night it had not come four minutes after «موافق».
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const phone = vi.hoisted(() => {
  const s = { calls: [] as string[], said: 'granted', asks: undefined as undefined | (() => Promise<unknown>) }
  const g = globalThis as Record<string, unknown>
  g.webkit = { messageHandlers: { bridge: { postMessage() {} } } }
  g.Capacitor = {
    PluginHeaders: [
      { name: 'PlaceAsk', methods: [{ name: 'ask', rtype: 'promise' }] },
      { name: 'Geolocation', methods: ['checkPermissions', 'requestPermissions', 'getCurrentPosition'].map((name) => ({ name, rtype: 'promise' })) },
    ],
    nativePromise: async (plugin: string, method: string) => {
      s.calls.push(`${plugin}.${method}`)
      if (method === 'ask') return s.asks ? s.asks() : { state: s.said }
      if (method === 'getCurrentPosition') {
        if (s.said !== 'granted') throw new Error('no place')
        return { timestamp: 0, coords: { latitude: 24.69, longitude: 46.72, accuracy: 2000 } }
      }
      return { location: s.said, coarseLocation: s.said }
    },
  }
  return s
})
const J = await import('../../web/src/native/permission-journey-device')
const L = await import('../../web/src/daily/location')
const read = (p: string) => fs.readFileSync(path.resolve(import.meta.dirname, '../..', p), 'utf8')

beforeEach(() => {
  phone.calls.length = 0
  phone.said = 'granted'
  phone.asks = undefined
  vi.useRealTimers()
})

describe('the iPhone: the question for the location', () => {
  it('the first opening asks it by the app’s own plugin, and reads each answer', async () => {
    for (const w of ['granted', 'denied', 'prompt']) {
      phone.said = w
      expect(await J.requestPerm('location')).toBe(w)
    }
    expect(new Set(phone.calls)).toEqual(new Set(['PlaceAsk.ask']))
  })
  it('«استخدم موقعي» asks it before the reading, and tells a refusal and a place not found as before', async () => {
    expect(await L.locate()).toMatchObject({ lat: 24.69, source: 'gps' })
    expect(phone.calls).toEqual(['PlaceAsk.ask', 'Geolocation.getCurrentPosition'])
    phone.said = 'denied'
    await expect(L.locate()).rejects.toThrow('denied')
    // closed with no answer: told so at once, and the plugin is not left to ask again
    phone.said = 'prompt'
    phone.calls.length = 0
    await expect(L.locate()).rejects.toThrow('unavailable')
    expect(phone.calls).toEqual(['PlaceAsk.ask'])
    // the plugin itself failing holds nothing back
    phone.said = 'granted'
    phone.asks = () => Promise.reject(new Error('no plugin'))
    expect(await L.locate()).toMatchObject({ lat: 24.69 })
  })
  it('the reading on open, which asks nothing, does not pass by the question', async () => {
    const kept = new Map([['muslim.place.v1', JSON.stringify({ lat: 24.69, lng: 46.72, timeZone: 'Asia/Riyadh', source: 'gps' })]])
    const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }
    phone.calls.length = 0
    expect((await L.refreshGpsPlace({ storage })).result).toBe('same')
    expect(phone.calls).toEqual(['Geolocation.checkPermissions', 'Geolocation.getCurrentPosition'])
  })
  it('a person who thinks over the question for a minute is not told «no place»: the limit is the reading’s', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    let allow = (_: unknown) => {}
    phone.asks = () => new Promise((r) => (allow = r))
    const place = L.locate()
    let ended = false
    void place.then(() => (ended = true), () => (ended = true))
    while (!phone.calls.includes('PlaceAsk.ask')) await new Promise((r) => setImmediate(r))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(ended).toBe(false)
    allow({ state: 'granted' })
    expect(await place).toMatchObject({ lat: 24.69 })
  })
  it('it is asked on the main thread, never where the phone answers of itself, and is registered in the app and its project', () => {
    const swift = read('web/ios/App/App/PlaceAskPlugin.swift').replace(/\/\/.*$/gm, '')
    expect(swift).not.toMatch(/qos: \.(background|utility)/)
    expect(swift).toMatch(/DispatchQueue\.main\.async \{ self\.request\(on\) \}/)
    expect(swift).toMatch(/guard on else [\s\S]*guard m\.authorizationStatus == \.notDetermined else [\s\S]*m\.requestWhenInUseAuthorization\(\)/)
    // never waited for for good, and never answered while something stands over the app: its question does
    expect(swift).toMatch(/self\.waiting\.append\(call\)\s*self\.close\(\[call\], after: 30\)/)
    // …and once the app went on without it, the phone asks nothing over what came after
    expect(swift).toMatch(/private func request\(_ on: Bool\) \{\s*guard !waiting\.isEmpty else \{ return \}/)
    expect(swift).toMatch(/asyncAfter\(deadline: \.now\(\) \+ seconds\) \{\s*guard UIApplication\.shared\.applicationState == \.active else \{ return \}/)
    expect(swift).not.toContain('requestAlwaysAuthorization')
    expect(read('web/ios/App/App/AppViewController.swift')).toContain('bridge?.registerPluginInstance(PlaceAskPlugin())')
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    expect(pbx).toContain('/* PlaceAskPlugin.swift in Sources */ = {isa = PBXBuildFile;')
    expect(pbx.match(/PlaceAskPlugin\.swift in Sources \*\/,/g)).toHaveLength(1)
    // no other place of the app asks the plugin on the iPhone
    expect(read('web/src/native/permission-journey-device.ts')).not.toContain('Geolocation.requestPermissions')
  })
})
