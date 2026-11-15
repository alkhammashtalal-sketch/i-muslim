// Add-on 0072-add174 §1: «وعدنا» (idea #1) and «احذف نشاطي» (idea #12).
// #1: the lines in 32 languages, and a guard for each claim, so a later change that breaks a promise fails here: no ad,
//     analytics, tracking or crash SDK in the web, iOS or Android build; no in-app purchase; the privacy manifest's
//     tracking flag and declared types; the page's third parties; the daily limit's code and its deletion.
// #12: every key of the person's data erased, the language and city kept unless chosen, iCloud's copy erased through the
//      one list CLOUD_KEYS, nothing erased before the confirmation, and no network call.
// The evidence table in Arabic: relay/w1/0072-review-queue/research-1.3/promise-evidence.md.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ALL_LANGS } from '../../shared/langs'
import { registerPack } from '../../web/src/i18n/pack-core'
import { PROMISE, PROMISE_LINES, promiseLines, type PromiseText } from '../../web/src/trust/promise-strings'
import { ERASE_TEXT, type EraseText } from '../../web/src/storage/erase-strings'
import { cloudAfter, createEraseFlow, eraseActivity, keptKey, LANG_KEYS, NOT_ERASED, PLACE_KEYS, PLACE_PREFIX, planErase, SETTINGS_KEY, settingsKept, type EraseDeps, type EraseOptions } from '../../web/src/storage/erase'
import { CLOUD_KEYS, mergeKey, parseEntry, readStamps, startCloud, toCloud, unsilenceForTests, type CloudApi, type CloudKey } from '../../web/src/storage/cloud'
import { cloudOn, eraseCloud } from '../../web/src/storage/erase-cloud'
import { isUserKey, STAMPS_KEY, type KeyValue } from '../../web/src/storage/device'
import { WEATHER_KEY } from '../../web/src/v2/home/sky/weather'
import { deviceKey } from '../src/lib/keys'
import { USAGE_DAYS } from '../src/retention'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const exists = (f: string) => fs.existsSync(path.join(ROOT, f))
const files = (dir: string, ext: RegExp): string[] =>
  fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' || e.name === 'build' || e.name === 'Pods' ? [] : files(path.join(dir, e.name), ext)) : ext.test(e.name) ? [path.join(dir, e.name)] : [])) : []
const loadPacks = () => {
  for (const f of fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((x) => x.endsWith('.json'))) registerPack(f.replace('.json', ''), JSON.parse(read(`web/src/i18n/packs/${f}`)))
}

/** SDKs that would break «بلا إعلانات» or «بلا تتبع» (or the crash line: crash reports only through the stores' tools). */
const FORBIDDEN_SDK =
  /firebase|crashlytics|sentry|bugsnag|instabug|datadog|newrelic|appcenter|app-center|mixpanel|amplitude|segment|posthog|plausible|umami|matomo|gtag|google-analytics|googletagmanager|analytics|admob|play-services-ads|google-mobile-ads|adservices|applovin|unity-ads|ironsource|facebook|fbsdk|appsflyer|adjust|branch\.io|branch-sdk|onesignal|clevertap|braze|hotjar|clarity|smartlook|logrocket|fullstory|kochava|singular|tenjin/i
/** An in-app purchase would break «ولا شراء داخل التطبيق». */
const FORBIDDEN_IAP = /purchase|billing|storekit|revenuecat|in-app-?purchase|\biap\b|qonversion|adapty|glassfy/i

describe('#1 «وعدنا»: the lines', () => {
  it('the Arabic as written: no ads, no tracking, no paid packs; what leaves the phone said as it is', () => {
    const t = PROMISE.ar
    expect(t.title).toBe('وعدنا')
    expect(t.ads).toBe('بلا إعلانات.')
    expect(t.tracking).toBe('بلا تتبع: لا حساب، ولا مكتبة إحصاء أو تتبع في التطبيق.')
    expect(t.paid).toBe('بلا حزم مدفوعة: كل القرّاء وكل التفاسير بلا ثمن، ولا شراء داخل التطبيق.')
    expect(t.device).toBe('علاماتك وملاحظاتك وتقدّمك تُحفظ على جهازك، ولا تصل إلى خادمنا.')
    expect(t.limit).toBe('لحدّ الاستعمال اليومي يصنع خادمنا من عنوان جهازك رمزًا يتغير كل يوم ويُحذف بعد أسبوع، ولا يحفظ العنوان نفسه.')
    expect(t.crash).toBe('لا يرسل التطبيق تقارير أعطال، وإنما يرسلها نظام جوالك إلى أبل أو جوجل إن سمحت بذلك في إعداداته.')
    // no Latin letters inside the Arabic interface (CLAUDE.md §8)
    for (const k of ['title', ...PROMISE_LINES] as const) expect(t[k]).not.toMatch(/[A-Za-z]/)
  })

  it('in the 32 languages: every line there, the later ones from their packs, none left in English but English, no «!»', () => {
    loadPacks()
    expect(ALL_LANGS).toHaveLength(32)
    const keys: (keyof PromiseText)[] = ['title', ...PROMISE_LINES]
    for (const l of ALL_LANGS) {
      const t = PROMISE[l]
      for (const k of keys) {
        expect(t[k], `${l}.${k}`).toBeTruthy()
        expect(t[k], `${l}.${k}`).not.toMatch(/[!！¡]/)
        if (l !== 'en') expect(t[k], `${l}.${k}`).not.toBe(PROMISE.en[k])
      }
    }
  })

  it('the crash reports’ line in the iPhone/Android app only; in Settings and in «عن التطبيق»', () => {
    expect(promiseLines(false)).toEqual(['ads', 'tracking', 'paid', 'device', 'limit'])
    expect(promiseLines(true)).toEqual(['ads', 'tracking', 'paid', 'device', 'limit', 'crash'])
    expect(read('web/src/components/Sheets.tsx')).toMatch(/<OurPromise lang=\{lang\} place="settings" \/>/)
    expect(read('web/src/components/About.tsx')).toMatch(/<OurPromise lang=\{lang\} place="about" \/>/)
  })
})

describe('#1 «وعدنا»: each claim’s guard', () => {
  it('no ad, analytics, tracking, crash or purchase SDK in web/package.json (dependencies and devDependencies)', () => {
    const pkg = JSON.parse(read('web/package.json')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> }
    const names = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)]
    expect(names.length).toBeGreaterThan(10)
    expect(names.filter((n) => FORBIDDEN_SDK.test(n))).toEqual([])
    expect(names.filter((n) => FORBIDDEN_IAP.test(n))).toEqual([])
    // the only store plugin is the rating prompt (StoreKit's review sheet / Play's in-app review), not a purchase
    expect(names.filter((n) => /store|review|rate/i.test(n))).toEqual(['@capawesome/capacitor-app-review'])
  })

  it('the iPhone build: Swift packages are Capacitor’s and its plugins only, no CocoaPods; no purchase API in the app’s Swift', () => {
    const spm = read('web/ios/App/CapApp-SPM/Package.swift')
    const urls = [...spm.matchAll(/url:\s*"([^"]+)"/g)].map((m) => m[1])
    expect(urls).toEqual(['https://github.com/ionic-team/capacitor-swift-pm.git'])
    for (const m of spm.matchAll(/path:\s*"([^"]+)"/g)) expect(m[1]).toMatch(/^\.\.\/\.\.\/\.\.\/node_modules\/@(capacitor|capacitor-community|capawesome)\//)
    expect(spm).not.toMatch(FORBIDDEN_SDK)
    expect(exists('web/ios/App/Podfile')).toBe(false)
    const swift = [...files(path.join(ROOT, 'web/ios/App/App'), /\.swift$/), ...files(path.join(ROOT, 'web/ios/App/MuslimWidgets'), /\.swift$/), ...files(path.join(ROOT, 'web/ios/App/Shared'), /\.swift$/)]
    expect(swift.length).toBeGreaterThan(5)
    for (const f of swift) {
      const s = fs.readFileSync(f, 'utf8')
      expect(s, f).not.toMatch(/\bSKPayment|SKProductsRequest|Product\.products|\.purchase\(|Transaction\.updates|AppTransaction|import StoreKit/)
      expect(s, f).not.toMatch(/import (Firebase|FirebaseCore|Sentry|Bugsnag|Mixpanel|Amplitude|AppsFlyer|FBSDK|GoogleMobileAds|AdSupport|AppTrackingTransparency)/)
      expect(s, f).not.toMatch(/ASIdentifierManager|advertisingIdentifier|ATTrackingManager/)
    }
  })

  it('the Android build: no Firebase project, no ad, analytics, crash or billing library; no advertising-id or billing permission', () => {
    const gradle = ['web/android/build.gradle', 'web/android/app/build.gradle', 'web/android/app/capacitor.build.gradle', 'web/android/capacitor.settings.gradle'].map(read).join('\n')
    const deps = [...gradle.matchAll(/(?:implementation|api|classpath)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1])
    // the Capacitor template's google-services classpath stays, but it applies only with a google-services.json: none
    expect(deps.filter((d) => FORBIDDEN_SDK.test(d) && d !== 'com.google.gms:google-services:4.4.4')).toEqual([])
    expect(deps.filter((d) => FORBIDDEN_IAP.test(d))).toEqual([])
    expect(exists('web/android/app/google-services.json')).toBe(false)
    expect(gradle).not.toMatch(/firebase|crashlytics|play-services-ads|billingclient/i)
    const manifest = read('web/android/app/src/main/AndroidManifest.xml')
    expect(manifest).not.toMatch(/AD_ID|BILLING|ACCESS_ADSERVICES/)
    const code = files(path.join(ROOT, 'web/android/app/src/main'), /\.(java|kt)$/)
    expect(code.length).toBeGreaterThan(3)
    for (const f of code) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/com\.android\.billingclient|com\.google\.firebase|AdvertisingIdClient|com\.google\.android\.gms\.ads/)
  })

  it('the privacy manifest: no tracking, no tracking domain, and only the two declared types (no diagnostics, usage or identifiers)', () => {
    for (const f of ['web/ios/App/App/PrivacyInfo.xcprivacy', 'web/ios/App/MuslimWidgets/PrivacyInfo.xcprivacy']) {
      const x = read(f)
      expect(x, f).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/)
      expect(x, f).toMatch(/<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/)
      const types = [...x.matchAll(/<key>NSPrivacyCollectedDataType<\/key>\s*<string>([^<]+)<\/string>/g)].map((m) => m[1])
      expect(types.every((t) => t === 'NSPrivacyCollectedDataTypeOtherUserContent' || t === 'NSPrivacyCollectedDataTypeCoarseLocation'), f).toBe(true)
      expect(x, f).not.toMatch(/NSPrivacyCollectedDataType(CrashData|PerformanceData|OtherDiagnosticData|ProductInteraction|DeviceID|UserID|AdvertisingData)/)
    }
  })

  it('the page loads no third party: script-src self, and connect-src only our server and the four content hosts', () => {
    const allowed = ["'self'", 'https://cdn.mp3quran.net', 'https://download.quranicaudio.com', 'https://verses.quran.foundation', 'https://api.open-meteo.com']
    for (const csp of [read('worker/src/security.ts'), read('web/public/_headers')]) {
      const connect = csp.match(/connect-src ([^;"]+)/)![1].trim().split(/\s+/)
      expect(connect).toEqual(allowed)
      expect(csp).not.toMatch(/script-src [^;]*https?:/)
    }
    const src = files(path.join(ROOT, 'web/src'), /\.(ts|tsx)$/).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
    expect(src).not.toMatch(/sendBeacon|googletagmanager|google-analytics|\bgtag\(|firebase|sentry/i)
    expect(read('web/index.html')).not.toMatch(/<script[^>]+src="https?:/)
  })

  it('the person’s data layer and its erase call no server', () => {
    for (const f of ['web/src/storage/device.ts', 'web/src/storage/cloud.ts', 'web/src/storage/backup.ts', 'web/src/storage/erase.ts', 'web/src/storage/erase-cloud.ts', 'web/src/storage/EraseSettings.tsx']) {
      const s = read(f)
      expect(s, f).not.toMatch(/\bfetch\(|from '\.\.\/api\/|XMLHttpRequest|navigator\.sendBeacon/)
    }
  })

  it('the daily limit’s code: from the address and the day with a secret, a new one each day, never the address; deleted after seven days by the daily job on next', async () => {
    const a = await deviceKey('salt', '203.0.113.7', '2026-11-15')
    const b = await deviceKey('salt', '203.0.113.7', '2026-11-16')
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(a).not.toBe(b)
    expect(a).not.toContain('203.0.113.7')
    expect(USAGE_DAYS).toBe(7)
    expect(read('worker/src/retention.ts')).toMatch(/table: 'usage_daily', sql: 'DELETE FROM usage_daily WHERE day < \?'/)
    // the store app's server (i-muslim-next) runs the minute cron that carries the retention minute
    const w = read('worker/wrangler.jsonc')
    const next = w.slice(w.indexOf('"next": {'), w.indexOf('"v11"') > 0 ? w.indexOf('"v11"') : undefined)
    expect(next).toMatch(/"crons": \["\* \* \* \* \*"/)
    expect(read('web/native-build.ts')).toMatch(/NATIVE_API_DEFAULT = 'https:\/\/i-muslim-next\./)
  })
})

// ---- #12 -------------------------------------------------------------------------------------------------------
class Mem implements KeyValue {
  m = new Map<string, string>()
  constructor(init: Record<string, string> = {}) {
    for (const [k, v] of Object.entries(init)) this.m.set(k, v)
  }
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v))
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
}
class FakeCloud implements CloudApi {
  m = new Map<string, string>()
  signedIn = true
  refuse = new Set<string>()
  sets: string[] = []
  async available() {
    return { available: this.signedIn }
  }
  async getAll() {
    return { values: Object.fromEntries(this.m) }
  }
  async set({ key, value }: { key: string; value: string }) {
    if (this.refuse.has(key)) return { ok: false }
    this.sets.push(key)
    this.m.set(key, value)
    return { ok: true }
  }
  async addListener() {
    return { remove: async () => undefined }
  }
}

/** Every key literal of web/src (the inventory the storage test keeps), each with a value: what a phone may hold. */
const ALL_KEYS = (() => {
  const keys = new Set<string>()
  for (const f of files(path.join(ROOT, 'web/src'), /\.(ts|tsx)$/)) for (const m of fs.readFileSync(f, 'utf8').matchAll(/['"`](i?muslim\.[A-Za-z0-9_.-]+|ask\.pending)['"`]/g)) keys.add(m[1])
  keys.delete('muslim.index.by') // the session tab, not the person's data
  return [...keys].sort()
})()
const SETTINGS = JSON.stringify({ lang: 'ur', fontSize: 'lg', simple: true, content: 'ur', look: 'sky' })
const full = (): Record<string, string> => Object.fromEntries(ALL_KEYS.map((k) => [k, k === SETTINGS_KEY ? SETTINGS : JSON.stringify({ k })]))
const deps = (s: Mem, cloud: EraseDeps['cloud'] = async () => null, cache = new Mem({ [WEATHER_KEY]: '{"lat":24.7}' })): EraseDeps & { cache: Mem } => ({
  storage: s,
  entries: () => new Map([...s.m].filter(([k]) => isUserKey(k) || k === STAMPS_KEY)),
  flush: async () => undefined,
  cache,
  cloud,
})

describe('#12 «احذف نشاطي»: what is erased', () => {
  it('every key of the person’s data on the phone (74 today, any new one too) but the downloads, the language and the city', async () => {
    expect(ALL_KEYS.length).toBeGreaterThanOrEqual(74)
    for (const k of [...PLACE_KEYS, ...LANG_KEYS, ...NOT_ERASED, SETTINGS_KEY]) expect(ALL_KEYS, k).toContain(k)
    const s = new Mem({ ...full(), [STAMPS_KEY]: '{"ownItems":{"muslim.reading.v1":["2:255"]}}' })
    const d = deps(s)
    await eraseActivity({ withLangPlace: false }, d)
    const left = [...s.m.keys()].sort()
    expect(left).toEqual([...PLACE_KEYS, ...LANG_KEYS, ...NOT_ERASED, SETTINGS_KEY].sort())
    // the settings keep their two languages only; no stamps left that name a bookmark
    expect(JSON.parse(s.getItem(SETTINGS_KEY)!)).toEqual({ lang: 'ur', content: 'ur' })
    expect(s.getItem(STAMPS_KEY)).toBeNull()
    // the place's weather stays with the place
    expect(d.cache.getItem(WEATHER_KEY)).not.toBeNull()
    // named in the add-on: the wird, the bookmarks, the progress, the khatma (in reading), «يومك» and its state
    for (const k of ['muslim.wird.v1', 'muslim.wird.cards.v1', 'muslim.reading.v1', 'imuslim.starter.v1', 'imuslim.newmuslim.v1', 'muslim.goals.v1', 'muslim.prayed.v1', 'muslim.tasbih.v1', 'muslim.home.cards.v1', 'muslim.shortcuts.order.v1', 'muslim.today.state.v1', 'imuslim.hifz.j01.v1', 'imuslim.reader.v1', 'muslim.qada.v1'])
      expect(s.getItem(k), k).toBeNull()
  })

  it('with «اللغة والمدينة» chosen: those too, and the weather of the place; the downloads still stay', async () => {
    const s = new Mem(full())
    const d = deps(s)
    await eraseActivity({ withLangPlace: true }, d)
    expect([...s.m.keys()].sort()).toEqual([...NOT_ERASED].sort())
    expect(d.cache.getItem(WEATHER_KEY)).toBeNull()
  })

  it('the plan: a settings key with only its languages stays untouched; without languages it goes', () => {
    const o: EraseOptions = { withLangPlace: false }
    expect(planErase(new Map([[SETTINGS_KEY, '{"lang":"ar","content":"ar"}']]), o)).toEqual({ remove: [], write: {}, keep: [SETTINGS_KEY] })
    expect(planErase(new Map([[SETTINGS_KEY, '{"fontSize":"lg"}']]), o).remove).toEqual([SETTINGS_KEY])
    expect(settingsKept('not json')).toBeNull()
    expect(planErase(new Map([['storage.moved.v1', 'x'], ['sky-weather-cache.v1', 'x']]), o)).toEqual({ remove: [], write: {}, keep: [] })
    expect(keptKey('muslim.place.v1', o)).toBe(true)
    expect(keptKey('muslim.place.v1', { withLangPlace: true })).toBe(false)
    expect(keptKey('imuslim.downloads.v1', { withLangPlace: true })).toBe(true)
    // a place key added later (#3's city waiting for an answer) goes with the city, by the prefix
    expect(keptKey('muslim.place.pending.v1', o)).toBe(true)
    expect(keptKey('muslim.place.pending.v1', { withLangPlace: true })).toBe(false)
    for (const k of PLACE_KEYS) expect(k.startsWith(PLACE_PREFIX)).toBe(true)
  })
})

describe('#12 «احذف نشاطي»: iCloud’s copy, through the one list CLOUD_KEYS', () => {
  afterEach(() => unsilenceForTests())

  const NOW = Date.parse('2026-11-15T10:00:00Z')
  const setup = () => {
    const cloud = new FakeCloud()
    // iCloud holds a newer write from another phone (counter 40) and keys this phone never had
    for (const k of Object.keys(CLOUD_KEYS)) cloud.m.set(k, JSON.stringify({ c: k === 'muslim.reading.v1' ? 40 : 3, t: 1, d: 'other', v: JSON.stringify({ from: 'other' }), x: { '1:1': { c: 2, t: 1 } }, a: { '2:2': 3 } }))
    const s = new Mem({ ...full(), [STAMPS_KEY]: JSON.stringify({ dev: 'me', clock: 12, init: true, contact: true, keys: {}, ownItems: { 'muslim.reading.v1': ['2:255'] } }) })
    return { cloud, s }
  }

  it('every cloud key written once more, newer than all seen: erased with no value, tombstones or adds; the settings keep their languages', async () => {
    const { cloud, s } = setup()
    await eraseActivity({ withLangPlace: false }, deps(s, (after) => eraseCloud({ after, cloud, storage: s, ios: true, now: () => NOW })))
    expect(cloud.sets.sort()).toEqual(Object.keys(CLOUD_KEYS).sort())
    for (const k of Object.keys(CLOUD_KEYS) as CloudKey[]) {
      const e = parseEntry(cloud.m.get(k))!
      expect(e.c, k).toBe(41)
      expect(e.d).toBe('me')
      expect(e.x).toEqual({})
      expect(e.a).toEqual({})
      expect(e.v, k).toBe(k === SETTINGS_KEY ? JSON.stringify({ lang: 'ur', content: 'ur' }) : null)
    }
    // the stamps kept: this erase as the last write of each key, nothing of the erased items
    const st = readStamps(s.getItem(STAMPS_KEY))
    expect(st.dev).toBe('me')
    expect(st.clock).toBe(41)
    expect(st.keys['muslim.reading.v1']).toEqual({ c: 41, t: NOW, d: 'me' })
    expect(st.ownItems).toEqual({})
    expect(st.own).toEqual({ [SETTINGS_KEY]: true })
  })

  it('another phone that merges it takes the erase (its older bookmarks go); a write it makes later stays newer', () => {
    const erased = { c: 41, t: NOW, d: 'me', v: null, x: {}, a: {} }
    const theirs = JSON.stringify({ bookmarks: [{ sura: 2, aya: 255, at: '2026-11-01T00:00:00Z' }], notes: [] })
    const m = mergeKey('muslim.reading.v1', { v: theirs, ver: { c: 40, t: 1, d: 'other' }, x: {}, a: { '2:255': 40 } }, erased, false, NOW)
    expect(m).toMatchObject({ v: null, take: true })
    const later = mergeKey('muslim.reading.v1', { v: theirs, ver: { c: 42, t: NOW + 1, d: 'other' }, x: {}, a: { '2:255': 42 } }, erased, false, NOW)
    expect(later.take).toBe(false)
    expect(mergeKey('muslim.goals.v1', { v: '[{"id":"g1"}]', ver: { c: 5, t: 1, d: 'other' } }, erased, false, NOW)).toMatchObject({ v: null, take: true })
    expect(mergeKey('muslim.tasbih.v1', { v: '{"total":9}', ver: { c: 5, t: 1, d: 'other' } }, erased, false, NOW)).toMatchObject({ v: null, take: true })
    // and this phone, at its next launch, sees nothing come back: its value and iCloud's are both gone
    expect(mergeKey('muslim.reading.v1', { v: null, ver: { c: 41, t: NOW, d: 'me' } }, erased, false, NOW).take).toBe(false)
  })

  it('the language and city chosen: the settings erased in iCloud too', async () => {
    const { cloud, s } = setup()
    await eraseActivity({ withLangPlace: true }, deps(s, (after) => eraseCloud({ after, cloud, storage: s, ios: true, now: () => NOW })))
    expect(parseEntry(cloud.m.get(SETTINGS_KEY))!.v).toBeNull()
  })

  it('a key iCloud refuses: the erase stops, and nothing on the phone is erased', async () => {
    const { cloud, s } = setup()
    cloud.refuse.add('muslim.wird.v1')
    const before = new Map(s.m)
    await expect(eraseActivity({ withLangPlace: false }, deps(s, (after) => eraseCloud({ after, cloud, storage: s, ios: true, now: () => NOW })))).rejects.toThrow(/muslim\.wird\.v1/)
    expect(s.m).toEqual(before)
  })

  it('no iCloud here (Android, the web, or signed out): nothing sent, and the stamps go with the data', async () => {
    const { cloud, s } = setup()
    expect(await eraseCloud({ after: () => null, cloud, storage: s, ios: false })).toBeNull()
    cloud.signedIn = false
    expect(await eraseCloud({ after: () => null, cloud, storage: s, ios: true })).toBeNull()
    expect(cloud.sets).toEqual([])
    expect(await cloudOn({ cloud, ios: true })).toBe(false)
    cloud.signedIn = true
    expect(await cloudOn({ cloud, ios: true })).toBe(true)
    expect(await cloudOn({ cloud, ios: false })).toBe(false)
    await eraseActivity({ withLangPlace: false }, deps(s))
    expect(s.getItem(STAMPS_KEY)).toBeNull()
  })

  it('after the erase, this launch’s live copy stamps and sends nothing more (the app opens again)', async () => {
    const { cloud, s } = setup()
    let wrote: (k: string) => void = () => {}
    await startCloud({ cloud, storage: s, onWrite: (f) => (wrote = f), ios: true, ready: () => true, now: () => NOW })
    await eraseActivity({ withLangPlace: false }, deps(s, (after) => eraseCloud({ after, cloud, storage: s, ios: true, now: () => NOW })))
    const stamps = s.getItem(STAMPS_KEY)
    s.setItem('muslim.reading.v1', '{"bookmarks":[{"sura":1,"aya":1}]}')
    wrote('muslim.reading.v1')
    expect(s.getItem(STAMPS_KEY)).toBe(stamps)
  })

  it('one list: a key added to CLOUD_KEYS (idea #7) is erased in iCloud with no other change', () => {
    const after = cloudAfter(new Map([[SETTINGS_KEY, SETTINGS]]), { withLangPlace: false })
    for (const k of Object.keys(CLOUD_KEYS) as CloudKey[]) expect(after(k), k).toBe(k === SETTINGS_KEY ? '{"lang":"ur","content":"ur"}' : null)
    // erase.ts names no cloud key but the settings: it takes them all from CLOUD_KEYS through eraseCloud
    const src = read('web/src/storage/erase.ts')
    for (const k of Object.keys(CLOUD_KEYS).filter((k) => k !== SETTINGS_KEY)) expect(src).not.toContain(`'${k}'`)
    expect(read('web/src/storage/erase-cloud.ts')).toMatch(/for \(const key of Object\.keys\(CLOUD_KEYS\) as CloudKey\[\]\) \{\n\s+const after = opts\.after\(key\)/)
    // the erase stays out of the code before the first screen: main-native.tsx loads cloud.ts, not erase-cloud.ts
    expect(read('web/src/main-native.tsx')).not.toMatch(/erase/)
    expect(read('web/src/storage/cloud.ts')).not.toMatch(/export async function eraseCloud|registerPlugin<CloudApi>\('CloudStore'\)\.available/)
    expect(toCloud('muslim.reading.v1', null)).toBeNull()
  })
})

describe('#12 «احذف نشاطي»: the confirmation first', () => {
  it('a press only opens the confirmation; «امسح» there erases once, with the choice made; cancel erases nothing', async () => {
    const runs: EraseOptions[] = []
    const states: string[] = []
    const flow = createEraseFlow(async (o) => void runs.push(o), (s) => states.push(s.step))
    await flow.confirm() // no confirmation open: nothing
    flow.choose(true) // nor a choice
    expect(runs).toEqual([])
    flow.press()
    expect(flow.state()).toEqual({ step: 'confirm', withLangPlace: false })
    expect(runs).toEqual([])
    flow.cancel()
    await flow.confirm()
    expect(runs).toEqual([])
    flow.press()
    flow.choose(true)
    await flow.confirm()
    expect(runs).toEqual([{ withLangPlace: true }])
    await flow.confirm() // once
    expect(runs).toHaveLength(1)
    flow.press()
    await flow.confirm()
    expect(runs).toHaveLength(1)
    expect(states.slice(0, 2)).toEqual(['confirm', 'idle'])
  })

  it('the language and city are off each time the confirmation opens; a failure says so and erases nothing more', async () => {
    const flow = createEraseFlow(async () => {
      throw new Error('iCloud')
    })
    flow.press()
    flow.choose(true)
    await flow.confirm()
    expect(flow.state()).toEqual({ step: 'failed', withLangPlace: false })
    flow.press()
    expect(flow.state()).toEqual({ step: 'confirm', withLangPlace: false })
  })

  it('the screen: the row opens the confirmation, which lists what is erased, says it cannot be recovered, and holds the separate choice; in the app only', () => {
    const tsx = read('web/src/storage/EraseSettings.tsx')
    expect(tsx).toMatch(/onClick=\{flow\.press\}/)
    expect(tsx).toMatch(/onClick=\{\(\) => void flow\.confirm\(\)\}/)
    expect(tsx.match(/eraseActivity\(/g)).toHaveLength(1)
    expect(tsx).toMatch(/createEraseFlow\(async \(o\) => \{\n\s+await eraseActivity\(o\)/)
    for (const k of ['t.items.map', 't.noUndo', 't.withLangPlace', 't.icloud', 't.confirmTitle']) expect(tsx).toContain(k)
    expect(read('web/src/components/Sheets.tsx')).toMatch(/\{isNative\(\) && <EraseSettings lang=\{lang\} \/>\}/)
  })

  it('its words in the 32 languages: five items each, none left in English but English, no «!»', () => {
    loadPacks()
    const keys = Object.keys(ERASE_TEXT.en) as (keyof EraseText)[]
    expect(keys).toHaveLength(14)
    for (const l of ALL_LANGS) {
      const t = ERASE_TEXT[l]
      expect(t.items, l).toHaveLength(5)
      for (const k of keys) {
        const v = k === 'items' ? t.items.join(' | ') : (t[k] as string)
        expect(v, `${l}.${k}`).toBeTruthy()
        expect(v, `${l}.${k}`).not.toMatch(/[!！¡]/)
        if (l !== 'en') expect(v, `${l}.${k}`).not.toBe(k === 'items' ? ERASE_TEXT.en.items.join(' | ') : ERASE_TEXT.en[k])
      }
    }
    expect(ERASE_TEXT.ar.items.join(' ')).not.toMatch(/[A-Za-z]/)
    expect(ERASE_TEXT.ar.icloud).not.toMatch(/[A-Za-z]/)
  })
})
