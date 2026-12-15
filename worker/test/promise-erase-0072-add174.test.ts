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
import { ERASE_TEXT, joinSentences, type EraseText } from '../../web/src/storage/erase-strings'
import { BACKUP_TEXT } from '../../web/src/storage/backup-strings'
import { SYNC_TEXT } from '../../web/src/storage/sync-strings'
import { READING as READING_TEXT } from '../../web/src/v2/reading/strings'
import { TODAY as TODAY_TEXT } from '../../web/src/v2/daily/strings-today'
import { ACTIVITY_FIELDS, ACTIVITY_KEYS, ALERT_KEYS, cloudAfter, createEraseFlow, eraseActivity, erasedKey, isJuzKey, keptKey, LANG_KEYS, NOT_ERASED, partKept, PLACE_KEYS, PLACE_PREFIX, planErase, SETTINGS_KEY, SETTINGS_KEYS, type EraseDeps, type EraseOptions } from '../../web/src/storage/erase'
import { CLOUD_KEYS, ICLOUD_SYNC, mergeKey, parseEntry, readStamps, startCloud, toCloud, unsilenceForTests, type CloudApi, type CloudKey } from '../../web/src/storage/cloud'
import { cloudOn, eraseCloud } from '../../web/src/storage/erase-cloud'
import { isUserKey, STAMPS_KEY, type KeyValue } from '../../web/src/storage/device'
import { WEATHER_KEY } from '../../web/src/v2/home/sky/weather'
import { WIFI_KEY } from '../../web/src/v2/polish/reciters/wifi-only'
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

  it('the page loads no third party: script-src self, and connect-src only our server and the four content hosts and the dust host', () => {
    const allowed = ["'self'", 'https://cdn.mp3quran.net', 'https://download.quranicaudio.com', 'https://verses.quran.foundation', 'https://api.open-meteo.com', 'https://air-quality-api.open-meteo.com']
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
    for (const f of ['web/src/storage/device.ts', 'web/src/storage/cloud.ts', 'web/src/storage/backup.ts', 'web/src/storage/erase.ts', 'web/src/storage/erase-cloud.ts', 'web/src/storage/EraseSettings.tsx', 'web/src/storage/cloud-fit.ts', 'web/src/storage/SyncSettings.tsx']) {
      const s = read(f)
      expect(s, f).not.toMatch(/\bfetch\(|from '\.\.\/api\/|XMLHttpRequest|navigator\.sendBeacon/)
    }
  })

  it('«بياناتك» says where the data is, as the code keeps it: on this device; in the phone’s own backup if turned on; the iPhone’s iCloud copy under its switch (add174 #7), but the notes', () => {
    expect(BACKUP_TEXT.ar.hint).toBe(
      'تُحفظ علاماتك وملاحظاتك وورْدك وإعداداتك على هذا الجهاز. وقد تدخل كلها في النسخة الاحتياطية التي يصنعها نظام جوالك إن فعّلتها. ويمكنك أن تحفظ نسخة منها في ملف، وتستعيدها منه على هذا الجهاز أو غيره.',
    )
    // no «on this device alone, sent nowhere» in any language: iCloud and the phone's backup both take a copy
    loadPacks()
    expect(BACKUP_TEXT.ar.hint).not.toMatch(/وحده|أي مكان/)
    expect(BACKUP_TEXT.en.hint).not.toMatch(/\balone\b|nowhere/i)
    for (const l of ALL_LANGS) expect(BACKUP_TEXT[l].hint, l).not.toBe(l === 'en' ? '' : BACKUP_TEXT.en.hint)
    // the iPhone (SyncSettings under «بياناتك», shown while the switch is on): the bookmarks, the last place read, the
    // khatma, the wird and the memorisation plan and some settings go to iCloud; the notes never
    expect(SYNC_TEXT.ar.on).toBe(
      'تُنسخ علاماتك وآخر موضع قرأته، والورد والختمة وخطة الحفظ ومراجعتها، وبعض إعداداتك، إلى حسابك في آي كلاود، فتجدها حين تفتح التطبيق على أجهزتك الأخرى بالحساب نفسه وعلى جوالك الجديد. ولا تُنسخ الملاحظات إليه.',
    )
    expect(ICLOUD_SYNC).toBe(true)
    expect(CLOUD_KEYS['muslim.reading.v1']).toBe('reading') // the bookmarks and the khatma
    expect(CLOUD_KEYS['imuslim.reader.v1']).toBe('fields') // the last place read
    expect(CLOUD_KEYS['muslim.wird.v1']).toBe('plan') // the wird: the memorisation plan
    expect(CLOUD_KEYS['muslim.wird.cards.v1']).toBe('cards') // and its reviews
    expect(CLOUD_KEYS['imuslim.hifz.j01.v1']).toBe('cards')
    expect(CLOUD_KEYS[SETTINGS_KEY as CloudKey]).toBe('newest')
    const sent = JSON.parse(toCloud('muslim.reading.v1', READING) ?? 'null')
    expect(sent.notes).toBeUndefined()
    expect(sent.bookmarks).toHaveLength(1)
    expect(sent.ward).toBeTruthy()
    // «بعض إعداداتك»: not all of them go
    expect(SETTINGS_KEYS.some((k) => !(k in CLOUD_KEYS))).toBe(true)
    // the phone's own backup: Android backs up the data (no <include>, the preferences not left out; only what is
    // downloaded again is left out, add174 #7); the iPhone keeps it in UserDefaults, and the app leaves out of the
    // backup only the downloaded recitations and alert sounds
    expect(read('web/android/app/src/main/AndroidManifest.xml')).toMatch(/android:allowBackup="true"/)
    for (const x of ['backup_rules.xml', 'data_extraction_rules.xml']) {
      const xml = read(`web/android/app/src/main/res/xml/${x}`).replace(/<!--[\s\S]*?-->/g, '')
      expect(xml, x).not.toMatch(/<include|domain="sharedpref"|domain="root"|domain="database"/)
    }
    const excluded = files(path.join(ROOT, 'web/ios/App'), /\.swift$/).filter((f) => /isExcludedFromBackup = true/.test(fs.readFileSync(f, 'utf8')))
    expect(excluded.map((f) => path.basename(f)).sort()).toEqual(['AlertSoundsPlugin.swift', 'RecitationStorePlugin.swift'])
  })

  it('«on your phone», never «only»: the bookmarks, the notes and the goals lines in 32 languages (decision 117: the notes skip iCloud but are in the phone’s own backup when it is on)', () => {
    loadPacks()
    expect(READING_TEXT.ar.notePrivacy).toBe('تبقى على جوالك، ولا تصلنا.')
    expect(READING_TEXT.ar.savedPrivacy).toBe('علاماتك وملاحظاتك محفوظة على جوالك، ولا تصلنا.')
    expect(TODAY_TEXT.ar.privacyGoals).toBe('أهدافك محفوظة على جوالك، ولا تصلنا.')
    // the notes stay off iCloud (what «تبقى على جوالك» rests on), but go into the phone's backup like the rest
    expect(JSON.parse(toCloud('muslim.reading.v1', READING) ?? 'null').notes).toBeUndefined()
    // each language's word for «only» / «alone» (strings-review-7.md)
    const ONLY: Record<string, RegExp> = {
      ar: /فقط|وحده|وحدها/, en: /\bonly\b|\balone\b/i, ur: /صرف/, id: /\bsaja\b|\bhanya\b/i, ms: /\bsahaja\b|\bhanya\b/i, tr: /yalnızca|sadece/i,
      fr: /seulement|uniquement/i, es: /(?<!\p{L})s[oó]lo(?!\p{L})|únicamente/iu, bn: /কেবল|শুধু/, hi: /केवल|सिर्फ़|सिर्फ/, am: /ብቻ/, az: /yalnız|ancaq/i,
      bs: /\bsamo\b/i, de: /\bnur\b|ausschließlich/i, fa: /تنها|فقط/, ha: /kaɗai|kawai/i, it: /\bsolo\b|soltanto/i, ja: /だけ|のみ/, ku: /تەنها|تەنیا/,
      ml: /മാത്രം/, ps: /یوازې|یواځې|فقط/, pt: /apenas|somente|(?<!\p{L})só(?!\p{L})/iu, ru: /только/i, so: /keliya|kaliya/i, sw: /(?<!\p{L})tu(?!\p{L})/iu,
      ta: /மட்டு/, th: /เท่านั้น/, tl: /\blamang\b|\blang\b/i, uz: /фақат|faqat/i, vi: /(?<!\p{L})chỉ(?!\p{L})/iu, yo: /\bnikan\b/i, zh: /只|仅/,
    }
    expect(Object.keys(ONLY).sort()).toEqual([...ALL_LANGS].sort())
    for (const l of ALL_LANGS)
      for (const line of [READING_TEXT[l].notePrivacy, READING_TEXT[l].savedPrivacy, TODAY_TEXT[l].privacyGoals]) {
        expect(line, l).toBeTruthy()
        expect(line, `${l}: ${line}`).not.toMatch(ONLY[l])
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
const READING = JSON.stringify({ bookmarks: [{ sura: 2, aya: 255, at: '2026-11-01T00:00:00Z' }], notes: [{ sura: 1, aya: 1, text: 'n' }], ward: { days: 30, done: 5, reminder: true }, favReciters: [7] })
const TASBIH = JSON.stringify({ day: '2026-11-15', total: 50, word: 1, limit: 33, n: 3, custom: 'x', vibrate: false, after: true, step: 1 })
const READER = JSON.stringify({ mode: 'mushaf', last: { sura: 2, aya: 3 }, lastPage: 4, paper: 'cream', edition: 'hafs' })
const RICH: Record<string, string> = { [SETTINGS_KEY]: SETTINGS, 'muslim.reading.v1': READING, 'muslim.tasbih.v1': TASBIH, 'imuslim.reader.v1': READER }
const full = (): Record<string, string> => Object.fromEntries(ALL_KEYS.map((k) => [k, RICH[k] ?? JSON.stringify({ k })]))
const deps = (s: Mem, cloud: EraseDeps['cloud'] = async () => null, cache = new Mem({ [WEATHER_KEY]: '{"lat":24.7}' })): EraseDeps & { cache: Mem } => ({
  storage: s,
  entries: () => new Map([...s.m].filter(([k]) => isUserKey(k) || k === STAMPS_KEY)),
  flush: async () => undefined,
  cache,
  cloud,
})
const isLangPlace = (k: string) => k.startsWith(PLACE_PREFIX) || LANG_KEYS.includes(k)
/** Decision 104's groups, each key of the inventory in one. */
const ERASED = (k: string) => ACTIVITY_KEYS.includes(k) || isJuzKey(k)
const PART = (k: string) => k in ACTIVITY_FIELDS
// «التنزيل على الواي فاي فقط» (B22): a setting of this device beside the downloads, kept, as planErase keeps a key it
// does not list (reciters-premium-140.test.ts). Not named in erase.ts, so a build with VITE_POLISH_RECITERS off stays
// byte for byte the one before; its group is named here.
const PREMIUM_KEPT: readonly string[] = [WIFI_KEY]
const KEPT = (k: string) => SETTINGS_KEYS.includes(k) || ALERT_KEYS.includes(k) || NOT_ERASED.includes(k) || PREMIUM_KEPT.includes(k)
const READING_AFTER = { favReciters: [7], ward: { reminder: true } }
const TASBIH_AFTER = { word: 1, limit: 33, custom: 'x', vibrate: false, after: true }
const READER_AFTER = { mode: 'mushaf', paper: 'cream', edition: 'hafs' }
/** The reader after the erase: its choices, and the place marked erased at the erase's time (iCloud merges it field by
 *  field, add-on 0072-add174 §5), so a place another device read before it does not come back. */
const MARK = { last: expect.any(String), lastPage: expect.any(String) }
const READER_ERASED = { ...READER_AFTER, at: MARK }

describe('#12 «احذف نشاطي»: what is erased (decision 104: the activity, not the settings or the alerts)', () => {
  it('every key of the inventory has one group: activity, activity beside preferences, settings, alerts, language and city, downloads', () => {
    expect(ALL_KEYS.length).toBeGreaterThanOrEqual(74)
    for (const k of ALL_KEYS) expect([ERASED(k), PART(k), KEPT(k), isLangPlace(k)].filter(Boolean), k).toHaveLength(1)
    for (const k of [...ACTIVITY_KEYS, ...Object.keys(ACTIVITY_FIELDS), ...SETTINGS_KEYS, ...ALERT_KEYS, ...NOT_ERASED, ...PLACE_KEYS, ...LANG_KEYS]) expect(ALL_KEYS, k).toContain(k)
    expect(ALL_KEYS.filter(isJuzKey)).toHaveLength(30)
  })

  it('every activity key erased; the settings, the alert choices, the downloads, the language and the city stay as they were', async () => {
    const before = full()
    const s = new Mem({ ...before, [STAMPS_KEY]: '{"ownItems":{"muslim.reading.v1":["2:255"]}}' })
    const d = deps(s)
    await eraseActivity({ withLangPlace: false }, d)
    for (const k of ALL_KEYS.filter(ERASED)) expect(s.getItem(k), k).toBeNull()
    for (const k of ALL_KEYS.filter((k) => KEPT(k) || isLangPlace(k))) expect(s.getItem(k), k).toBe(before[k])
    // named in decision 104: the wird, «يومك», «صليت», qada, goals, the starting path, the adhkar, the questions in review
    for (const k of ['muslim.wird.v1', 'muslim.wird.cards.v1', 'imuslim.hifz.v1', 'imuslim.hifz.j01.v1', 'imuslim.starter.v1', 'imuslim.newmuslim.v1', 'muslim.goals.v1', 'muslim.prayed.v1', 'muslim.home.cards.v1', 'muslim.shortcuts.order.v1', 'muslim.today.state.v1', 'muslim.qada.v1', 'muslim.adhkar.v1', 'ask.pending'])
      expect(s.getItem(k), k).toBeNull()
    // bookmarks, notes and the khatma go, the favourite reciters and the khatma's reminder switch stay; the tasbih's count
    // goes, its choices stay; the last place read goes, the reader's choices stay
    expect(JSON.parse(s.getItem('muslim.reading.v1')!)).toEqual(READING_AFTER)
    expect(JSON.parse(s.getItem('muslim.tasbih.v1')!)).toEqual(TASBIH_AFTER)
    expect(JSON.parse(s.getItem('imuslim.reader.v1')!)).toEqual(READER_ERASED)
    // the settings whole (theme, font size, language), the alerts (the Fajr alarm among them) untouched
    expect(s.getItem(SETTINGS_KEY)).toBe(SETTINGS)
    for (const k of ['muslim.fajrAlarm.v1', 'muslim.adhan.v1', 'muslim.push.v1', 'muslim.alertSound.v1', 'imuslim.reciter.v1', 'muslim.cards.style.v1']) expect(s.getItem(k), k).toBe(before[k])
    // no stamps left that name a bookmark; the place's weather stays with the place
    expect(s.getItem(STAMPS_KEY)).toBeNull()
    expect(d.cache.getItem(WEATHER_KEY)).not.toBeNull()
  })

  it('with «اللغة والمدينة» chosen: those too (the settings lose their two languages only), and the weather of the place', async () => {
    const before = full()
    const s = new Mem(before)
    const d = deps(s)
    await eraseActivity({ withLangPlace: true }, d)
    for (const k of ALL_KEYS.filter(isLangPlace)) expect(s.getItem(k), k).toBeNull()
    expect(JSON.parse(s.getItem(SETTINGS_KEY)!)).toEqual({ fontSize: 'lg', simple: true, look: 'sky' })
    for (const k of ALL_KEYS.filter((k) => KEPT(k) && k !== SETTINGS_KEY)) expect(s.getItem(k), k).toBe(before[k])
    expect(d.cache.getItem(WEATHER_KEY)).toBeNull()
  })

  it('the plan: a key holding only activity goes whole; a broken one goes; the reader keeps only the erase’s mark of its place, held or not (iCloud may hold another device’s)', () => {
    const o: EraseOptions = { withLangPlace: false }
    const AT = '2026-11-15T10:00:00.000Z'
    const mark = JSON.stringify({ at: { last: AT, lastPage: AT } })
    expect(planErase(new Map([['imuslim.reader.v1', '{"last":{"sura":1,"aya":1}}']]), o, AT)).toEqual({ remove: [], write: { 'imuslim.reader.v1': mark }, keep: [] })
    expect(planErase(new Map([['imuslim.reader.v1', '{"mode":"ayah","at":{"mode":"2026-11-01T00:00:00.000Z"}}']]), o, AT).write['imuslim.reader.v1']).toBe(
      JSON.stringify({ mode: 'ayah', at: { mode: '2026-11-01T00:00:00.000Z', last: AT, lastPage: AT } }),
    )
    expect(planErase(new Map([['muslim.goals.v1', '[]']]), o, AT).write).toEqual({ 'imuslim.reader.v1': mark })
    expect(partKept('muslim.tasbih.v1', 'not json', o)).toBeNull()
    expect(partKept('imuslim.reader.v1', 'not json', o, AT)).toBe(mark)
    expect(planErase(new Map([['storage.moved.v1', 'x'], ['sky-weather-cache.v1', 'x']]), o, AT)).toEqual({ remove: [], write: { 'imuslim.reader.v1': mark }, keep: [] })
    expect(planErase(new Map([[SETTINGS_KEY, '{"lang":"ar","content":"ar"}']]), { withLangPlace: true }).remove).toEqual([SETTINGS_KEY])
    expect(keptKey('muslim.place.v1', o)).toBe(true)
    expect(keptKey('muslim.place.v1', { withLangPlace: true })).toBe(false)
    expect(keptKey('imuslim.downloads.v1', { withLangPlace: true })).toBe(true)
    expect(keptKey('muslim.fajrAlarm.v1', { withLangPlace: true })).toBe(true)
    // a key no group names stays (a new key is erased only once named, and the group test above makes it named)
    expect(keptKey('muslim.something.new.v1', o)).toBe(true)
    expect(erasedKey('muslim.something.new.v1', { withLangPlace: true })).toBe(false)
    // a place key added later (#3's city waiting for an answer) goes with the city, by the prefix
    expect(keptKey('muslim.place.pending.v1', o)).toBe(true)
    expect(keptKey('muslim.place.pending.v1', { withLangPlace: true })).toBe(false)
    for (const k of PLACE_KEYS) expect(k.startsWith(PLACE_PREFIX)).toBe(true)
  })
})

describe('#12 «احذف نشاطي»: the confirmation says what the code does', () => {
  it('every erased key is named: the questions waiting for their answer with «يومك»', () => {
    expect(ACTIVITY_KEYS).toContain('ask.pending')
    expect(ERASE_TEXT.ar.items[3]).toBe('ترتيب «يومك» وحالك اليوم، وأسئلتك التي تنتظر جوابها')
  })

  it('iCloud: the reading and tasbih keys go there whole, so their choices may go back on the other devices, and the line says so; on this device they stay', () => {
    const o = { withLangPlace: false }
    const after = cloudAfter(planErase(new Map(Object.entries(RICH)), o), o)
    expect(after('muslim.reading.v1')).toBeNull()
    expect(after('muslim.tasbih.v1')).toBeNull()
    expect(ERASE_TEXT.ar.icloud).toBe('ومن نسختك في آي كلاود، فقد يُمسح من أجهزتك الأخرى التي تستعملها، وقد يرجع فيها القرّاء المفضلون وتذكير الورد وخيارات المسبحة إلى ما كانت عليه أول التثبيت.')
    expect(ERASE_TEXT.ar.keptSettings).toBe('وتبقى إعداداتك وتنبيهاتك على هذا الجهاز كما هي.')
    expect(JSON.parse(partKept('muslim.reading.v1', READING, o) ?? 'null')).toEqual(READING_AFTER)
    expect(JSON.parse(partKept('muslim.tasbih.v1', TASBIH, o) ?? 'null')).toEqual(TASBIH_AFTER)
  })

  it('what stays, joined as each language writes: no space between sentences in Chinese and Japanese', () => {
    expect(joinSentences('zh', ['甲。', '乙。'])).toBe('甲。乙。')
    expect(joinSentences('ja', ['甲。', '乙。'])).toBe('甲。乙。')
    for (const l of ALL_LANGS.filter((x) => x !== 'zh' && x !== 'ja')) expect(joinSentences(l, ['a.', 'b.']), l).toBe('a. b.')
    expect(read('web/src/storage/EraseSettings.tsx')).toMatch(/joinSentences\(lang, state\.withLangPlace \? \[t\.keptSettings, t\.keptDownloads\] : \[t\.keptSettings, t\.keptLangPlace, t\.keptDownloads\]\)/)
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

  /** What iCloud holds for a key after the erase: the reader's choices with the place marked erased (merged field by
   *  field), nothing for an erased key or one merged item by item (bookmarks, tasbih), and no write at all for a key
   *  that stays. */
  const expected = (k: CloudKey, o: EraseOptions): string | null | undefined =>
    k === 'imuslim.reader.v1' ? 'reader' : ERASED(k) || PART(k) ? null : k === SETTINGS_KEY && o.withLangPlace ? JSON.stringify({ fontSize: 'lg', simple: true, look: 'sky' }) : undefined

  it('every erased cloud key written once more, newer than all seen, with no value, tombstones or adds; the settings and alerts not written', async () => {
    const { cloud, s } = setup()
    await eraseActivity({ withLangPlace: false }, deps(s, (after) => eraseCloud({ after, cloud, storage: s, ios: true, now: () => NOW })))
    const o = { withLangPlace: false }
    expect(cloud.sets.sort()).toEqual((Object.keys(CLOUD_KEYS) as CloudKey[]).filter((k) => expected(k, o) !== undefined).sort())
    for (const k of Object.keys(CLOUD_KEYS) as CloudKey[]) {
      const e = parseEntry(cloud.m.get(k))!
      if (expected(k, o) === undefined) {
        expect(e.c, k).toBe(3) // as the other phone left it
        continue
      }
      expect(e.c, k).toBe(41)
      expect(e.d).toBe('me')
      expect(e.x).toEqual({})
      expect(e.a).toEqual({})
      if (k === 'imuslim.reader.v1') expect(JSON.parse(e.v!)).toEqual(READER_ERASED)
      else expect(e.v, k).toBe(expected(k, o))
    }
    for (const k of ['muslim.adhan.v1', 'imuslim.reciter.v1', 'muslim.sources.v1', SETTINGS_KEY]) expect(cloud.sets, k).not.toContain(k)
    // the stamps kept: this erase as the last write of each key it wrote, nothing of the erased items
    const st = readStamps(s.getItem(STAMPS_KEY))
    expect(st.dev).toBe('me')
    expect(st.clock).toBe(41)
    expect(st.keys['muslim.reading.v1']).toEqual({ c: 41, t: NOW, d: 'me' })
    expect(st.ownItems).toEqual({})
    expect(st.own).toEqual({ 'imuslim.reader.v1': true })
    // this phone keeps its reading preferences although iCloud's bookmarks key is erased; at its next launch the two
    // versions are the same, so its value stays and nothing is sent
    expect(JSON.parse(s.getItem('muslim.reading.v1')!)).toEqual(READING_AFTER)
    const next = mergeKey('muslim.reading.v1', { v: s.getItem('muslim.reading.v1'), ver: st.keys['muslim.reading.v1'] }, parseEntry(cloud.m.get('muslim.reading.v1'))!, false, NOW)
    expect(next.take).toBe(false)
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

  it('the language and city chosen: iCloud’s settings lose their two languages, the rest of them stays', async () => {
    const { cloud, s } = setup()
    await eraseActivity({ withLangPlace: true }, deps(s, (after) => eraseCloud({ after, cloud, storage: s, ios: true, now: () => NOW })))
    expect(parseEntry(cloud.m.get(SETTINGS_KEY))!.v).toBe(expected(SETTINGS_KEY, { withLangPlace: true }))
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

  it('one list: every key of CLOUD_KEYS (idea #7 adds to it) has its group, and each erased one is erased in iCloud', () => {
    for (const k of Object.keys(CLOUD_KEYS)) expect([ERASED(k), PART(k), KEPT(k), isLangPlace(k)].filter(Boolean), k).toHaveLength(1)
    const o = { withLangPlace: false }
    const after = cloudAfter(planErase(new Map(), o), o) // keys this phone never held, which another phone may have put there
    for (const k of Object.keys(CLOUD_KEYS) as CloudKey[])
      if (k === 'imuslim.reader.v1') expect(JSON.parse(after(k)!)).toEqual({ at: MARK })
      else expect(after(k), k).toBe(ERASED(k) || PART(k) ? null : undefined)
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
    for (const k of ['t.items.map', 't.noUndo', 't.withLangPlace', 't.icloud', 't.confirmTitle', 't.keptSettings']) expect(tsx).toContain(k)
    // the alerts stay, the Fajr alarm with them: nothing turns it off (decision 104)
    expect(tsx).not.toMatch(/FajrAlarm|disable\(/)
    expect(read('web/src/components/Sheets.tsx')).toMatch(/\{isNative\(\) && <EraseSettings lang=\{lang\} \/>\}/)
  })

  it('its words in the 32 languages: four items each (the activity), and the line that the settings and alerts stay, none left in English but English, no «!»', () => {
    loadPacks()
    const keys = Object.keys(ERASE_TEXT.en) as (keyof EraseText)[]
    expect(keys).toHaveLength(15)
    for (const l of ALL_LANGS) {
      const t = ERASE_TEXT[l]
      expect(t.items, l).toHaveLength(4)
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
