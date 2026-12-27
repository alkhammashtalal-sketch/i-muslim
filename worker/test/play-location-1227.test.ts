// The approximate location alone on Android (27 December 2026): from 27 January 2027 Google Play lets an app hold ACCESS_FINE_LOCATION only on a
// declaration it accepts, and the Play Console asked it of this app for that permission by name. The app never read more than the
// approximate place. Then the qibla near the Kaaba, where no phone's place is close enough (daily/near-kaaba.ts).
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const phone = vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size } },
  })
  const s = { calls: [] as { method: string; options: Record<string, unknown> }[], state: { location: 'prompt', coarseLocation: 'prompt' } as { location: string; coarseLocation: string }, says: 'granted', fix: true }
  const g = globalThis as Record<string, unknown>
  g.androidBridge = { postMessage() {} }
  g.Capacitor = {
    PluginHeaders: [{ name: 'Geolocation', methods: ['checkPermissions', 'requestPermissions', 'getCurrentPosition'].map((name) => ({ name, rtype: 'promise' })) }],
    nativePromise: async (_: string, method: string, options: Record<string, unknown> = {}) => {
      s.calls.push({ method, options })
      // Capacitor's Bridge.getPermissionStates: «location» is both permissions, so with the approximate one alone it is never «granted»
      if (method === 'requestPermissions') s.state = { location: s.says === 'granted' ? 'prompt' : s.says, coarseLocation: s.says }
      if (method !== 'getCurrentPosition') return s.state
      if (!s.fix) throw Object.assign(new Error('no place'), { code: s.code })
      return { timestamp: Date.now(), coords: { latitude: 24.69, longitude: 46.72, accuracy: 2000 } }
    },
  }
  return s
})
const J = await import('../../web/src/native/permission-journey-device')
const L = await import('../../web/src/daily/location')
const N = await import('../../web/src/daily/near-kaaba')
const { ADHAN_CHECK_TEXT } = await import('../../web/src/native/adhan-check-strings')
const read = (p: string) => fs.readFileSync(path.resolve(import.meta.dirname, '../..', p), 'utf8')

beforeEach(() => {
  phone.calls.length = 0
  Object.assign(phone, { state: { location: 'prompt', coarseLocation: 'prompt' }, says: 'granted', fix: true, code: 'OS-PLUG-GLOC-0010' })
})

describe('Android: the approximate location alone', () => {
  it('no build holds the precise one, a library’s included', () => {
    const m = read('web/android/app/src/main/AndroidManifest.xml')
    expect(m.match(/ACCESS_FINE_LOCATION/g)).toHaveLength(1)
    expect(m).toContain('android:name="android.permission.ACCESS_FINE_LOCATION" tools:node="remove"')
    expect(m).toContain('xmlns:tools=')
    expect(m).not.toContain('ACCESS_BACKGROUND_LOCATION')
    // the plugin asks for what the manifest holds: an update of it that stops doing so would refuse every reading on Android 10 and 11
    const k = read('web/node_modules/@capacitor/geolocation/android/src/main/kotlin/com/capacitorjs/plugins/geolocation/GeolocationPlugin.kt')
    expect(k).toContain('val hasFine = isPermissionDeclared(LOCATION_ALIAS)')
    expect(k).toContain('return if (shouldRequestFine) LOCATION_ALIAS else COARSE_LOCATION_ALIAS')
  })
  it('the journey asks for it alone, and reads its answer', async () => {
    expect(await J.checkPerm('location')).toBe('prompt')
    expect(await J.requestPerm('location')).toBe('granted')
    expect(phone.calls.find((c) => c.method === 'requestPermissions')!.options).toEqual({ permissions: ['coarseLocation'] })
    expect(await J.checkPerm('location')).toBe('granted')
    phone.says = 'denied'
    expect(await J.requestPerm('location')).toBe('denied')
    expect(await J.checkPerm('location', 'denied')).toBe('denied')
  })
  it('the place is read with it, and no precise reading is asked for', async () => {
    phone.state = { location: 'prompt', coarseLocation: 'granted' }
    expect(await L.locate()).toMatchObject({ lat: 24.69, source: 'gps' })
    expect(phone.calls.find((c) => c.method === 'getCurrentPosition')!.options).toMatchObject({ enableHighAccuracy: false })
    expect(await L.locationGranted()).toBe(true)
    // no fix, and the approximate one given: «unavailable», not «denied», though the two together say «denied» (a phone updated from 1.3.4)
    phone.fix = false
    phone.state = { location: 'denied', coarseLocation: 'granted' }
    await expect(L.locate()).rejects.toThrow('unavailable')
    phone.state = { location: 'denied', coarseLocation: 'denied' }
    await expect(L.locate()).rejects.toThrow('denied')
    // refused this once, when Android would still ask again: a refusal too, by the plugin's word
    phone.state = { location: 'prompt-with-rationale', coarseLocation: 'prompt-with-rationale' }
    await expect(L.locate()).rejects.toThrow('unavailable')
    phone.code = 'OS-PLUG-GLOC-0003'
    await expect(L.locate()).rejects.toThrow('denied')
  })
  it('nothing in the app reads the two together for a refusal', () => {
    for (const f of ['web/src/v2/home/mihrab/Kaaba.tsx', 'web/src/v2/home/sky/QiblaGem.tsx', 'web/src/daily/location.ts', 'web/src/native/permission-journey-device.ts']) expect(read(f), f).not.toMatch(/\.location === 'denied'/)
    // the iPhone's two answers are one
    expect(L.locationRefused({ location: 'denied', coarseLocation: 'denied' })).toBe(true)
    expect(L.locationRefused({ location: 'denied' })).toBe(true)
  })
})

describe('the qibla near the Kaaba', () => {
  it('Makkah, Mina, Muzdalifah and Arafat; not Jeddah, Taif or farther', () => {
    for (const [lat, lng] of [[21.4225, 39.8262], [21.4266, 39.8256], [21.4133, 39.8933], [21.3891, 39.9367], [21.3549, 39.9841]]) expect(N.nearKaaba({ lat, lng }), `${lat}`).toBe(true)
    for (const [lat, lng] of [[21.4858, 39.1925], [21.2703, 40.4158], [24.4672, 39.6111], [24.7136, 46.6753]]) expect(N.nearKaaba({ lat, lng }), `${lat}`).toBe(false)
  })
  it('said in every language, none left in another’s, and in the three drawings of the page before the direction’s words', () => {
    expect(Object.keys(N.NEAR_KAABA_TEXT).sort()).toEqual(Object.keys(ADHAN_CHECK_TEXT).sort())
    expect(new Set(Object.values(N.NEAR_KAABA_TEXT)).size).toBe(32)
    // each in the letters the app writes that language in (Uzbek in Cyrillic)
    for (const l of ['ar', 'ur', 'fa', 'ps', 'ku', 'ru', 'uz', 'am', 'bn', 'hi', 'ta', 'ml', 'th', 'ja', 'zh']) expect(N.NEAR_KAABA_TEXT[l], l).not.toMatch(/[A-Za-z]/)
    for (const l of ['ar', 'ur', 'fa', 'ps', 'ku']) expect(N.nearKaabaText(l), l).not.toMatch(/[A-Za-z]/)
    for (const f of ['web/src/v2/daily/Qibla.tsx', 'web/src/v2/polish/qibla/QiblaPremium.tsx']) {
      const s = read(f)
      expect(s.indexOf('data-testid="qibla-near"'), f).toBeGreaterThan(0)
      expect(s.indexOf('data-testid="qibla-near"'), f).toBeLessThan(s.indexOf("{sensor === 'on' && advice ? ("))
    }
    // «حبر», a drawing of its own
    const ink = read('web/src/theme/qibla/QiblaInk.tsx')
    expect(ink.indexOf('data-testid="qibla-near"')).toBeGreaterThan(0)
    expect(ink.indexOf('data-testid="qibla-near"')).toBeLessThan(ink.indexOf('<Words p={p} />'))
  })
})
