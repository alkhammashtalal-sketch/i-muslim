// «يعمل والتطبيق مغلق» (27 December 2026): some makers' Android stops closed apps, and an alarm app then does not ring; the app
// said nothing of it. The rule (android/background.ts), the row of «فحص الأذان», and the card of the times page, run as the app runs
// them over an Android bridge; then the native side by its text (it is compiled and run on GitHub's emulators).
import fs from 'node:fs'
import path from 'node:path'
import { createElement as h } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const phone = vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size } },
  })
  const s = { store, calls: [] as string[], exact: true, dnd: true, notif: 'granted', bg: { restricted: false, exempt: false, maker: 'google google' } as null | { restricted: boolean; exempt: boolean; maker: string } }
  const native: Record<string, Record<string, () => unknown>> = {
    AdhanService: {
      status: () => ({ exact: s.exact, sdk: 35 }),
      dnd: () => ({ granted: s.dnd }),
      background: () => {
        if (!s.bg) throw new Error('an app of before')
        return s.bg
      },
      openBackgroundSettings: () => ({}),
      openAppSettings: () => ({}),
    },
    LocalNotifications: { checkPermissions: () => ({ display: s.notif }) },
    Geolocation: { checkPermissions: () => ({ location: 'granted', coarseLocation: 'granted' }) },
  }
  const g = globalThis as Record<string, unknown>
  g.androidBridge = { postMessage() {} }
  g.Capacitor = {
    PluginHeaders: Object.entries(native).map(([name, m]) => ({ name, methods: Object.keys(m).map((n) => ({ name: n, rtype: 'promise' })) })),
    nativePromise: async (plugin: string, method: string) => {
      s.calls.push(`${plugin}.${method}`)
      const f = native[plugin]?.[method]
      if (!f) throw Object.assign(new Error(`${plugin}.${method}`), { code: 'UNIMPLEMENTED' })
      return f()
    },
  }
  return s
})
vi.mock('../../web/src/native/first-run-defaults', async (orig) => {
  const m = await orig<typeof import('../../web/src/native/first-run-defaults')>()
  return { ...m, DEFAULTS_LIVE: true, rawWithDefault: (key: string, d: Parameters<typeof m.rawWithDefault>[1]) => m.rawWithDefault(key, { ...d, live: d.live ?? true }) }
})
vi.mock('../../web/src/native/device', () => ({ rescheduleAlerts: async () => 0 }))

const { worksClosed } = await import('../../web/src/native/android/background')
const { adhanChecks } = await import('../../web/src/native/adhan-always')
const { BACKGROUND_TEXT, backgroundText } = await import('../../web/src/native/background-strings')
const { ADHAN_CHECK_TEXT } = await import('../../web/src/native/adhan-check-strings')
const J = await import('../../web/src/native/permission-journey-device')
const { isAndroid } = await import('../../web/src/native/platform')

const ROOT = path.resolve(import.meta.dirname, '../..')
const DAY = 86_400_000
const HONOR = { restricted: false, exempt: false, maker: 'honor honor' }

beforeEach(() => {
  phone.store.clear()
  phone.calls.length = 0
  Object.assign(phone, { exact: true, dnd: true, notif: 'granted', bg: { restricted: false, exempt: false, maker: 'google google' } })
  phone.store.set('muslim.firstRun.v1', JSON.stringify({ v: 140, kind: 'fresh', at: new Date().toISOString() }))
  J.saveLedger({ v: 1, asked: {}, dismissed: {}, done: { at: new Date().toISOString(), how: 'start', kind: 'fresh' } })
})
const card = (days: number) => J.cardNow(new Date(Date.now() + days * DAY + 60_000))

describe('whether it works closed', () => {
  it('a maker with a switch of its own: unknown, even out of the battery’s saving; Samsung: known once out of it; Google’s own: yes; any other is not known', () => {
    for (const maker of ['honor honor', 'huawei huawei', 'xiaomi redmi', 'xiaomi poco', 'oppo realme', 'vivo iqoo', 'infinix infinix', 'tecno mobile limited tecno']) {
      expect(worksClosed({ restricted: false, exempt: false, maker }), maker).toBeNull()
      expect(worksClosed({ restricted: false, exempt: true, maker }), maker).toBeNull()
    }
    expect(worksClosed({ restricted: false, exempt: false, maker: 'samsung samsung' })).toBeNull()
    expect(worksClosed({ restricted: false, exempt: true, maker: 'samsung samsung' })).toBe(true)
    expect(worksClosed({ restricted: false, exempt: false, maker: 'google google' })).toBe(true)
    for (const maker of ['nokia nokia', 'motorola motorola', 'sony sony', 'lenovo lenovo', 'wiko wiko', '']) expect(worksClosed({ restricted: false, exempt: false, maker }), maker).toBeNull()
  })
  it('restricted by Android itself: no, whoever made it', () => {
    for (const maker of ['google google', 'honor honor', 'samsung samsung']) expect(worksClosed({ restricted: true, exempt: true, maker })).toBe(false)
  })
})

describe('the row of «فحص الأذان»', () => {
  const state = { os: 'android' as const, perm: 'granted' as const, bellsOn: true, always: true, dnd: true, exact: true, clipsOk: true, stale: 0, count: 30, prayers: 30 }
  const row = (closed?: boolean | null) => adhanChecks({ ...state, closed }).find((r) => r.id === 'background')
  it('✓ alone; ✗ or unknown with its button; none where the phone did not say, and none on the iPhone', () => {
    expect(row(true)).toEqual({ id: 'background', ok: true })
    expect(row(false)).toEqual({ id: 'background', ok: false, fix: 'background' })
    expect(row(null)).toEqual({ id: 'background', ok: null, fix: 'background' })
    expect(row(undefined)).toBeUndefined()
    expect(adhanChecks({ ...state, os: 'ios', closed: null }).some((r) => r.id === 'background')).toBe(false)
  })
})

describe('the card of the times page', () => {
  it('the phone here is an Android', () => expect(isAndroid()).toBe(true))
  it('Honor: from the day after the journey, once: its button opens the page and it never comes back', async () => {
    phone.bg = HONOR
    expect(await card(0)).toBeNull()
    expect(await card(1)).toEqual({ perm: 'background', action: 'settings' })
    expect(await J.openCard('background', 'settings', 'ar')).toBe('granted')
    expect(phone.calls).toContain('AdhanService.openBackgroundSettings')
    for (const d of [1, 2, 9]) expect(await card(d), String(d)).toBeNull()
  })
  it('«ليس الآن»: never again', async () => {
    phone.bg = HONOR
    expect(await card(1)).toMatchObject({ perm: 'background' })
    J.closeCard('background')
    expect(await card(5)).toBeNull()
  })
  it('restricted by Android itself: it comes back until it is not', async () => {
    phone.bg = { restricted: true, exempt: false, maker: 'google google' }
    expect(await card(1)).toEqual({ perm: 'background', action: 'settings' })
    expect(await J.openCard('background', 'settings', 'ar')).toBeNull()
    expect(await card(2)).toEqual({ perm: 'background', action: 'settings' })
    phone.bg = { restricted: false, exempt: false, maker: 'google google' }
    expect(await card(3)).toBeNull()
  })
  it('answered once on Honor, or closed with «ليس الآن», then restricted by Android itself: told again, a day later, until it is not', async () => {
    for (const answer of [() => J.openCard('background', 'settings', 'ar'), async () => J.closeCard('background')]) {
      J.saveLedger({ v: 1, asked: {}, dismissed: {}, done: { at: new Date().toISOString(), how: 'start', kind: 'fresh' } })
      phone.bg = HONOR
      expect(await card(1)).toMatchObject({ perm: 'background' })
      await answer()
      expect(await card(3)).toBeNull()
      phone.bg = { ...HONOR, restricted: true }
      expect(await card(0)).toBeNull()
      expect(await card(3)).toEqual({ perm: 'background', action: 'settings' })
      expect(await card(4)).toEqual({ perm: 'background', action: 'settings' })
      // allowed again: the maker's card, answered before, does not come back with it
      phone.bg = HONOR
      expect(await card(5)).toBeNull()
    }
  })
  it('a maker in neither list: the row alone, no card', async () => {
    phone.bg = { restricted: false, exempt: false, maker: 'nokia nokia' }
    expect(await card(1)).toBeNull()
    phone.bg = { restricted: true, exempt: false, maker: 'nokia nokia' }
    expect(await card(2)).toMatchObject({ perm: 'background' })
  })
  it('after what the adhan needs first, one a day; no card on a Pixel, with every bell off, or from an app that cannot say', async () => {
    phone.bg = HONOR
    phone.notif = 'denied'
    expect(await card(1)).toMatchObject({ perm: 'notifications' })
    phone.notif = 'granted'
    expect(await card(1)).toBeNull()
    expect(await card(3)).toMatchObject({ perm: 'background' })
    phone.store.delete('muslim.journey.v1')
    J.saveLedger({ v: 1, asked: {}, dismissed: {}, done: { at: new Date().toISOString(), how: 'start', kind: 'fresh' } })
    phone.bg = { restricted: false, exempt: false, maker: 'google google' }
    expect(await card(1)).toBeNull()
    phone.bg = null
    expect(await card(1)).toBeNull()
    // every prayer's bell off: there is no adhan to keep, whatever else is on
    phone.bg = HONOR
    expect(J.neededNow()).toContain('background')
    phone.store.set('muslim.push.v1', JSON.stringify({ bells: ['sunrise'], ward: true }))
    expect(J.featuresNow().alerts).toBe(true)
    expect(J.neededNow()).not.toContain('background')
  })
})

describe('the words', () => {
  it('in every language of the check, both of them, none left in another’s', () => {
    expect(Object.keys(BACKGROUND_TEXT).sort()).toEqual(Object.keys(ADHAN_CHECK_TEXT).sort())
    const rows = Object.values(BACKGROUND_TEXT)
    expect(new Set(rows.map((r) => r.row)).size).toBe(rows.length)
    expect(new Set(rows.map((r) => r.why)).size).toBe(rows.length)
    for (const [l, r] of Object.entries(BACKGROUND_TEXT)) {
      expect(r.row.length, l).toBeLessThan(48)
      expect(r.why, l).not.toMatch(/[!！]/)
      // each in the letters the app writes that language in: Uzbek in Cyrillic (i18n/digits.ts), which came in Latin letters at first
      if (['ar', 'ur', 'fa', 'ps', 'ku', 'ru', 'uz', 'am', 'bn', 'hi', 'ta', 'ml', 'th', 'ja', 'zh'].includes(l)) expect(r.row + r.why, l).not.toMatch(/[A-Za-z]/)
    }
    expect(backgroundText('xx')).toBe(BACKGROUND_TEXT.ar)
  })
  it('the card draws them, with the settings’ button', async () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/v2/journey/JourneyCard.tsx'), 'utf8')
    expect(src).toContain("perm === 'background' ? backgroundText(lang).why")
    expect(renderToStaticMarkup(h('p', null, backgroundText('ar').why))).toContain('التشغيل التلقائي')
    // its words stay under the settings it opened, to be read again on the way back
    expect(src).toContain("(r === 'granted' && perm !== 'background')")
  })
})

describe('the native side', () => {
  const java = fs.readFileSync(path.join(ROOT, 'web/android/app/src/main/java/com/alkhammashtalal/imuslim/adhan/AdhanAlarmPlugin.java'), 'utf8')
  it('says what Android says, and opens a page only from openBackgroundSettings; a page refused or missing is passed over, the app’s own last', () => {
    const say = java.split('public void background(')[1].split('@PluginMethod')[0]
    expect(say).toContain('am.isBackgroundRestricted()')
    expect(say).toMatch(/try \{[\s\S]*\} catch \(RuntimeException e\) \{\s*r = new JSObject\(\);/)
    expect(say).toContain('pm.isIgnoringBatteryOptimizations(ctx.getPackageName())')
    expect(say.split('MAKER_PAGES')[0]).not.toContain('startActivity')
    const go = java.split('public void openBackgroundSettings(')[1].split('@PluginMethod')[0]
    expect(go.indexOf('catch (RuntimeException ignored) {}')).toBeLessThan(go.indexOf('ACTION_APPLICATION_DETAILS_SETTINGS'))
    expect(go.match(/call\.resolve\(\);/g)).toHaveLength(2)
  })
  it('no new permission is asked for it', () => {
    const m = fs.readFileSync(path.join(ROOT, 'web/android/app/src/main/AndroidManifest.xml'), 'utf8')
    expect(m).not.toMatch(/REQUEST_IGNORE_BATTERY_OPTIMIZATIONS|QUERY_ALL_PACKAGES|external_app_settings/)
  })
})
