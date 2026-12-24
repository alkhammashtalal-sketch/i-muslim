// 1.3.3: Talal's conditions of 4 Dec before the Apple Watch and the two buttons are approved (add-on 0072-add278),
// each checked here on the code that ships (worker/test/watch-278.test.ts has the rest of add278):
//   1 one look: the watch's colours are the iPhone widgets' own values, the same Plex fonts in both watch targets, the
//     same icon, the same name;
//   2 «صليت» recorded once: pressed under the entry and under its reminder, on the watch and the iPhone, merged again;
//   3 «صليت» takes away the waiting reminder of the same prayer, under the notification and in the card;
//   4 «ذكّرني» never more than one reminder per prayer and day, and the reminder offers «صليت» alone;
//   5 no second set of prayer notifications: the watch app schedules none;
//   6 all 32 languages and their directions, on the watch's words and its slice;
//   7 the complications and the screen's rows at the smallest and the largest watch (ink centred, CLAUDE.md §8);
//   8 no network, no iPhone: the watch keeps showing the next prayer from its slice, then asks to open the app;
//   9 battery: the timeline's entries and reloads per day, WatchConnectivity's two calls only, no timer.
import { execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
const store = new MemStorage()
vi.stubGlobal('localStorage', store)

const ROOT = path.resolve(import.meta.dirname, '../..')
const IOS = path.join(ROOT, 'web/ios/App')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const { LANG_REGISTRY } = await import('../../shared/langs')
const { planAlerts } = await import('../../web/src/native/bells')
const { toNotification } = await import('../../web/src/native/notify')
const { mergeMarks, setPrayed } = await import('../../web/src/daily/prayed')
const { buildWidgetData } = await import('../../web/src/native/widget-data')
const { registerPack } = await import('../../web/src/i18n/pack-core')
// the app loads the languages' packs before it writes the widgets' file (i18n/pack-load.ts); here from the repository
for (const f of fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs'))) if (f.endsWith('.json')) registerPack(f.replace(/\.json$/, ''), JSON.parse(read(`web/src/i18n/packs/${f}`)))

afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
beforeAll(() => {
  vi.stubGlobal('fetch', async () => new Response('{}', { status: 404 }))
})

let swiftc = true
try {
  execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'ignore' })
} catch {
  swiftc = false
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-qa-133-'))
const bin = path.join(dir, 'qa')
const render = path.join(dir, 'render')
let n = 0
const put = (v: unknown) => {
  const f = path.join(dir, `f${n++}.json`)
  fs.writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v))
  return f
}
const run = (...a: (string | number)[]) => JSON.parse(execFileSync(bin, a.map(String), { encoding: 'utf8' }))

// The compiles run asynchronously, so the test worker keeps answering vitest (a synchronous swiftc under load blocked it
// past vitest's 60 s RPC timeout, «Timeout calling onTaskUpdate»; as budget-0072-add160).
beforeAll(async () => {
  if (!swiftc) return
  fs.mkdirSync(path.join(dir, 'main'))
  fs.copyFileSync(path.join(import.meta.dirname, 'swift/watch-qa-133-main.swift'), path.join(dir, 'main/main.swift'))
  await promisify(execFile)('xcrun', ['swiftc', '-o', bin, ...['Shared/PrayerPlan.swift', 'Shared/WatchSlice.swift', 'App/PrayerActionsCore.swift'].map((f) => path.join(IOS, f)), path.join(dir, 'main/main.swift')], { maxBuffer: 16 * 1024 * 1024 })
  fs.mkdirSync(path.join(dir, 'rmain'))
  fs.copyFileSync(path.join(import.meta.dirname, 'swift/watch-qa-133-render.swift'), path.join(dir, 'rmain/main.swift'))
  await promisify(execFile)(
    'xcrun',
    ['swiftc', '-o', render, ...['Shared/PrayerPlan.swift', 'Shared/WatchSlice.swift', 'MuslimWatchWidgets/WatchTheme.swift', 'MuslimWatchWidgets/ComplicationViews.swift', 'MuslimWatch/TimesScreen.swift'].map((f) => path.join(IOS, f)), path.join(dir, 'rmain/main.swift')],
    { maxBuffer: 16 * 1024 * 1024 },
  )
}, 300_000)

const forget = (suite: string) => {
  try {
    execFileSync('defaults', ['delete', suite], { stdio: 'ignore' })
  } catch {
    // nothing left to delete
  }
}

/** Swift source without its `#if DEBUG … #endif` parts (what a release build compiles). */
const release = (src: string) => src.replace(/#if DEBUG[\s\S]*?#endif/g, '')

const MAKKAH = { lat: 21.4266, lng: 39.8256, tz: 'Asia/Riyadh', name: 'مكة', country: 'SA', at: '2026-12-10T01:00:00Z' }
async function widgetsFor(lang = 'ar', at = MAKKAH.at) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(at))
  store.clear()
  store.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
  store.setItem('muslim.place.v1', JSON.stringify({ lat: MAKKAH.lat, lng: MAKKAH.lng, timeZone: MAKKAH.tz, name: MAKKAH.name, source: 'city', country: MAKKAH.country }))
  const data = await buildWidgetData(new Date(at))
  vi.useRealTimers()
  return data
}
const sliceOf = (widgets: unknown, at: number) => execFileSync(bin, ['slice', put(widgets), String(at)], { encoding: 'utf8' })

// ------------------------------------------------------------------------------------------------------------------- 1

describe('1 one look on the iPhone and the watch', () => {
  const hexes = (src: string, re: RegExp) => Object.fromEntries([...src.matchAll(re)].map((m) => [m[1], m[2].toLowerCase()]))
  it('every colour of the watch is the iPhone widgets’ own value («سماء»)', () => {
    const watch = hexes(read('web/ios/App/MuslimWatchWidgets/WatchTheme.swift'), /static let (\w+) = hex\(0x([0-9a-fA-F]{6})\)/g)
    const phone = hexes(read('web/ios/App/MuslimWidgets/Theme.swift'), /static let (\w+) = Color\(hex: 0x([0-9a-fA-F]{6})\)/g)
    expect(Object.keys(watch).length).toBeGreaterThanOrEqual(8)
    for (const [k, v] of Object.entries(watch)) expect(phone[k], k).toBe(v)
    // no colour written outside the tokens in the watch's views (greys of the debug gallery's frames aside)
    for (const f of ['MuslimWatchWidgets/ComplicationViews.swift', 'MuslimWatch/TimesScreen.swift']) expect(release(read(`web/ios/App/${f}`)), f).not.toMatch(/hex\(0x|Color\(red:/)
  })
  it('the same IBM Plex Sans Arabic files in the watch app and its complications, declared and copied', () => {
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    const theme = read('web/ios/App/MuslimWatchWidgets/WatchTheme.swift')
    const names = [...theme.matchAll(/"(IBMPlexSansArabic-\w+)"/g)].map((m) => m[1])
    expect(names).toHaveLength(4)
    for (const plist of ['MuslimWatch/Info.plist', 'MuslimWatchWidgets/Info.plist']) {
      const p = read(`web/ios/App/${plist}`)
      for (const nm of names) expect(p, `${plist} ${nm}`).toContain(`<string>${nm}.ttf</string>`)
    }
    for (const nm of names) {
      expect(fs.existsSync(path.join(IOS, `MuslimWidgets/Fonts/${nm}.ttf`)), nm).toBe(true)
      // the iPhone app, and the watch's two targets
      expect((pbx.match(new RegExp(`/\\* ${nm}\\.ttf in Resources \\*/ = \\{isa = PBXBuildFile`, 'g')) ?? []).length, nm).toBeGreaterThanOrEqual(3)
    }
    // the watch's text is Plex (the system font only on the inline line, where the face sets its own)
    const views = release(read('web/ios/App/MuslimWatchWidgets/ComplicationViews.swift')) + release(read('web/ios/App/MuslimWatch/TimesScreen.swift'))
    // the quiet moon, and the sunset and the moon of «الإفطار» (Ramadan 1.4.0): each on a drawing, never on a text
    expect(views.match(/\.font\(\.system/g) ?? []).toHaveLength(3)
    expect(views.match(/Image\(systemName: "(?:moon\.stars|sunset|moon)"\)\s*\.font\(\.system/g) ?? []).toHaveLength(3)
  })
  it('the same icon picture and the same name «مسلم» under it (CLAUDE.md §8)', () => {
    expect(fs.readFileSync(path.join(IOS, 'MuslimWatch/Assets.xcassets/AppIcon.appiconset/AppIcon-watch.png')).equals(fs.readFileSync(path.join(IOS, 'App/Assets.xcassets/AppIcon.appiconset/AppIcon.png')))).toBe(true)
    for (const f of ['App/Info.plist', 'MuslimWidgets/Info.plist', 'MuslimWatch/Info.plist', 'MuslimWatchWidgets/Info.plist']) expect(read(`web/ios/App/${f}`), f).toMatch(/CFBundleDisplayName<\/key>\s*<string>مسلم<\/string>/)
  })
})

// ------------------------------------------------------------------------------------------------------------------- 2-4

/** The notification the iPhone plans for Asr in Makkah, as the plugin hands it to the system (cap_extra = extra). */
function asrUserInfo() {
  const now = new Date('2026-12-10T00:30:00Z')
  const plan = planAlerts({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false, place: { lat: MAKKAH.lat, lng: MAKKAH.lng, timeZone: MAKKAH.tz }, lang: 'ar', now, method: 'UmmAlQura', asr: 'shafi' } as Parameters<typeof planAlerts>[0])
  const n = toNotification(plan.find((a) => a.kind === 'asr')!, false, 'ios', undefined, undefined, 'ar', MAKKAH.tz) as { extra: Record<string, string> }
  return { cap_extra: n.extra }
}

describe.skipIf(!swiftc)('2 «صليت» from the watch or the iPhone recorded once', () => {
  it('pressed under the entry on the watch, again on the iPhone, and under its reminder: one mark', () => {
    const entry = asrUserInfo()
    // the reminder is a copy of the entry's userInfo (PrayerActions.reminder), with its own time as `extra.at` since build 42
    // (AlertPlanner.snoozeInfo keeps every other key: `var u = info`; adhan-fix-1207.test.ts)
    expect(read('web/ios/App/App/PrayerActions.swift')).toContain('c.userInfo = AlertPlanner.snoozeInfo(content.userInfo, at: at)')
    expect(read('web/ios/App/App/AlertPlan.swift')).toMatch(/static func snoozeInfo\(_ info: \[AnyHashable: Any\], at: Double\) -> \[AnyHashable: Any\] \{\s*var u = info/)
    const suite = `muslim.test.qa133.${process.pid}.${Date.now()}`
    const marks = run('press', suite, put(entry), put(entry), put(entry))
    expect(marks).toEqual([{ day: entry.cap_extra.day, prayer: 'asr' }])
    forget(suite)
  })
  it('the page merges them as often as it opens, and over a tick in the card, with no second count', () => {
    const empty = { full: [], day: '', prayed: [] }
    const day = '2026-12-10'
    const all = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((prayer) => ({ day, prayer }))
    const once = mergeMarks(empty, all)
    expect(mergeMarks(once, all)).toEqual(once)
    expect(mergeMarks(mergeMarks(once, all), all).full).toEqual([day])
    // ticked in the card, then pressed on the watch: still one
    const card = setPrayed(empty, day, 'asr', true)
    expect(mergeMarks(card, [{ day, prayer: 'asr' }])).toEqual(card)
    // the watch records nothing of its own: the buttons run on the iPhone (no action handler in the watch's release code)
    for (const f of ['MuslimWatch/MuslimWatchApp.swift', 'MuslimWatch/TimesScreen.swift', 'MuslimWatchWidgets/Complications.swift']) expect(release(read(`web/ios/App/${f}`)), f).not.toMatch(/didReceive response|prayed\.inbox|PrayerActionsCore/)
  })
})

describe.skipIf(!swiftc)('3 «صليت» takes away the waiting reminder of the same prayer', () => {
  const swift = read('web/ios/App/App/PrayerActions.swift')
  it('under the notification: the reminder’s own id is removed', () => {
    const prayed = swift.slice(swift.indexOf('if action == PrayerActionsCore.prayedAction {'), swift.indexOf('let id = mark.map'))
    expect(prayed).toContain('center.removePendingNotificationRequests(withIdentifiers: [PrayerActionsCore.snoozeID(m)])')
  })
  it('in the card (iPhone only): the same id, from the card’s day', () => {
    const plugin = swift.slice(swift.indexOf('@objc func cancelReminder'))
    expect(plugin).toContain('PrayerActionsCore.mark(day: call.getString("day") ?? "", prayer: call.getString("prayer") ?? "")')
    expect(plugin).toContain('removePendingNotificationRequests(withIdentifiers: [PrayerActionsCore.snoozeID(m)])')
    expect(swift).toContain('CAPPluginMethod(name: "cancelReminder", returnType: CAPPluginReturnPromise)')
    const card = read('web/src/v2/daily/Prayed.tsx')
    expect(card).toMatch(/if \(!done && platform\(\) === 'ios'\) void import\('\.\.\/\.\.\/native\/prayer-actions'\)\.then\(\(m\) => m\.cancelReminder\(day, p\)\)/)
    expect(read('web/src/native/prayer-actions.ts')).toContain('return PrayerActions.cancelReminder({ day, prayer })')
    // the card's mark gives the very id the notification's «ذكّرني» used
    const entry = asrUserInfo()
    expect(run('mark', entry.cap_extra.day, 'asr')).toEqual({ day: entry.cap_extra.day, prayer: 'asr' })
    expect(run('snoozeOf', put(entry))).toBe(`muslim.snooze.${entry.cap_extra.day}.asr`)
    // nothing for what is not one of the five, or a malformed day
    expect(run('mark', entry.cap_extra.day, 'sunrise')).toBeNull()
    expect(run('mark', '10-12-2026', 'asr')).toBeNull()
  })
  it('Android untouched (CLAUDE.md §14)', () => {
    expect(fs.readdirSync(path.join(ROOT, 'web/android'), { recursive: true }).join('\n')).not.toMatch(/PrayerActions|prayer-actions|cancelReminder/)
  })
})

describe.skipIf(!swiftc)('4 «ذكّرني»: one reminder per prayer and day, with «صليت» alone', () => {
  it('pressed again (watch, Lock Screen, twice): the same id, so the system replaces the waiting one', () => {
    const entry = asrUserInfo()
    const a = run('snoozeOf', put(entry))
    expect(run('snoozeOf', put(entry))).toBe(a)
    const swift = read('web/ios/App/App/PrayerActions.swift')
    // one request, under that id, not repeating, ten minutes
    expect(swift).toContain('let reminder = Self.reminder(of: request.content, id: id)')
    expect(swift).toContain('(try? await center.add(reminder))')
    // ten minutes from the press, as an absolute date since build 42 (adhan-fix-1207.test.ts)
    expect(swift).toContain('let at = (now.timeIntervalSince1970 + PrayerActionsCore.snoozeSeconds) * 1000')
    expect(swift).toContain('UNCalendarNotificationTrigger(dateMatching: AlertPlanCore.components(at), repeats: false)')
    expect(swift).toContain('UNNotificationRequest(identifier: id, content: c, trigger: trigger)')
    // the reminder's category has «صليت» alone, so a reminder never makes another
    expect(swift).toContain('c.categoryIdentifier = PrayerActionsCore.laterCategory')
    expect(swift).toMatch(/let later = UNNotificationCategory\(identifier: PrayerActionsCore\.laterCategory, actions: \[prayed\]/)
    // the page's plan of alerts (cancel all, then 64 numbered) never touches it: its id is text
    expect(a).not.toMatch(/^\d+$/)
  })
})

// ------------------------------------------------------------------------------------------------------------------- 5

describe('5 no second set of prayer notifications from the watch', () => {
  it('the watch’s release code schedules no notification and asks for no permission (the iPhone’s are forwarded)', () => {
    for (const f of ['MuslimWatch/MuslimWatchApp.swift', 'MuslimWatch/TimesScreen.swift', 'MuslimWatchWidgets/Complications.swift', 'MuslimWatchWidgets/ComplicationViews.swift', 'MuslimWatchWidgets/WatchTheme.swift', 'Shared/WatchSlice.swift']) {
      const src = release(read(`web/ios/App/${f}`))
      expect(src, f).not.toMatch(/UserNotifications|UNUserNotificationCenter|UNNotificationRequest|requestAuthorization/)
    }
    // the debug build's copy of the category exists only to photograph the buttons on the simulator
    expect(read('web/ios/App/MuslimWatch/MuslimWatchApp.swift')).toMatch(/#if DEBUG\nimport UserNotifications\n#endif/)
    // no push either: the watch app has no aps-environment
    for (const f of ['MuslimWatch/MuslimWatch.entitlements', 'MuslimWatchWidgets/MuslimWatchWidgets.entitlements']) expect(read(`web/ios/App/${f}`), f).not.toContain('aps-environment')
  })
})

// ------------------------------------------------------------------------------------------------------------------- 6

describe('6 every language of the app, and its direction', () => {
  const views = read('web/ios/App/MuslimWatchWidgets/ComplicationViews.swift')
  const table = (name: string) => {
    const s = views.slice(views.indexOf(`static let ${name}:`))
    return [...s.slice(0, s.indexOf('\n    ]')).matchAll(/^\s+"([a-z]+)": /gm)].map((m) => m[1])
  }
  const codes = LANG_REGISTRY.map((l) => l.code).sort()
  it('the watch’s own words (before the iPhone has sent anything) in the 32', () => {
    expect(table('openApp').sort()).toEqual(codes)
    expect(table('names').sort()).toEqual(codes)
    const rtl = [...views.matchAll(/rtlLangs: Set<String> = \[([^\]]*)\]/g)][0][1].match(/[a-z]+/g)!.sort()
    expect(rtl).toEqual(LANG_REGISTRY.filter((l) => l.dir === 'rtl').map((l) => l.code).sort())
    // each digit system of the 32 has its live-timer locale
    const theme = read('web/ios/App/MuslimWatchWidgets/WatchTheme.swift')
    for (const z of ['٠', '۰', '০']) expect(theme, z).toContain(`case "${z}"`)
    // every rectangle and line takes its direction from the slice
    expect(views.match(/\.environment\(\\\.layoutDirection, r\.model\.rtl \? \.rightToLeft : \.leftToRight\)/g)?.length).toBeGreaterThanOrEqual(4)
  })
  it.skipIf(!swiftc)('the slice in each of the 32: its direction, its words, the next prayer ready', async () => {
    for (const l of LANG_REGISTRY) {
      const widgets = await widgetsFor(l.code)
      const at = new Date(MAKKAH.at).getTime()
      const s = JSON.parse(sliceOf(widgets, at))
      expect(s.lang, l.code).toBe(l.code)
      expect(s.rtl, l.code).toBe(l.dir === 'rtl')
      expect(s.labels.nextPrayer, l.code).toBeTruthy()
      // the language's own words, not the English fallback
      if (l.code !== 'en') expect(s.labels.nextPrayer, l.code).not.toBe('Next prayer')
      expect(s.labels.after, l.code).toContain('{t}')
      const names = s.days[0].times.map((t: { name: string }) => t.name)
      expect(names.every((x: string) => x.length > 0), l.code).toBe(true)
    }
  }, 120_000)
})

// ------------------------------------------------------------------------------------------------------------------- 7

describe.skipIf(!swiftc)('7 the smallest and the largest watch: every text inside its frame and centred by its ink', () => {
  const OUT = process.env.WATCH_QA_OUT
  for (const lang of ['ar', 'en', 'ur', 'fa', 'id', 'ta'])
    it(`${lang}: 40, 41, 44, 45/49 mm`, async () => {
      const widgets = await widgetsFor(lang)
      const at = new Date(MAKKAH.at).getTime() + 9 * 3_600_000
      const sf = put(sliceOf(widgets, at))
      const out = OUT ? path.join(OUT, lang) : fs.mkdtempSync(path.join(dir, `r-${lang}-`))
      fs.mkdirSync(out, { recursive: true })
      const lines = execFileSync(render, [path.join(IOS, 'MuslimWidgets/Fonts'), sf, String(at), out], { encoding: 'utf8' }).trim().split('\n').map((x) => JSON.parse(x))
      if (OUT) fs.writeFileSync(path.join(out, 'ink.json'), JSON.stringify(lines, null, 1))
      expect(lines.length).toBe(4 * 11)
      for (const x of lines) expect(x, JSON.stringify(x)).toMatchObject({ pass: true })
    }, 120_000)
})

// ------------------------------------------------------------------------------------------------------------------- 8-9

describe.skipIf(!swiftc)('8 no network and no iPhone', () => {
  it('the slice alone shows the next prayer for 30 days, then asks to open the app; never a crash, never a stale time', async () => {
    const widgets = await widgetsFor('ar')
    const at = new Date(MAKKAH.at).getTime()
    const sf = put(sliceOf(widgets, at))
    const s = JSON.parse(fs.readFileSync(sf, 'utf8'))
    const last = s.days[s.days.length - 1]
    // every 20 minutes for 29 days from the last sync: ready
    const ready = run('sweep', sf, at, at + 29 * 86_400_000, 20 * 60_000)
    expect(ready).toEqual({ kinds: ['ready'], firstNotReady: null })
    // past the slice's last Isha: no time is shown, the words ask to open the app
    const after = run('sweep', sf, at, last.end + 3 * 86_400_000, 30 * 60_000)
    expect(after.kinds).toEqual(['noData', 'ready'])
    const lastIsha = last.times.find((t: { key: string }) => t.key === 'isha').at
    expect(after.firstNotReady).toBeGreaterThan(lastIsha - 30 * 60_000)
    expect(after.firstNotReady).toBeLessThanOrEqual(lastIsha + 30 * 60_000)
    // nothing at all (a new watch, never synced): the timeline asks again within the hour
    const none = run('timeline', put('{}'), at)
    expect(none).toEqual({ entries: [at], reload: at + 3_600_000 })
  })
  it('the watch’s code has no network and does not need the iPhone to draw', () => {
    for (const f of ['MuslimWatch/MuslimWatchApp.swift', 'MuslimWatch/TimesScreen.swift', 'MuslimWatchWidgets/Complications.swift', 'MuslimWatchWidgets/ComplicationViews.swift', 'Shared/WatchSlice.swift']) {
      const src = read(`web/ios/App/${f}`)
      expect(src, f).not.toMatch(/URLSession|https?:\/\/|sendMessage\(|isReachable/)
    }
    // the complications read the watch's own copy, never WatchConnectivity
    expect(read('web/ios/App/MuslimWatchWidgets/Complications.swift')).not.toMatch(/WatchConnectivity|WCSession/)
    expect(read('web/ios/App/MuslimWatchWidgets/Complications.swift')).toContain('WatchSlice.load()')
  })
})

describe.skipIf(!swiftc)('9 battery and work', () => {
  it('the timeline: about six entries a day, one reload a day, within Apple’s 40 to 70', async () => {
    const widgets = await widgetsFor('ar')
    const at = new Date(MAKKAH.at).getTime()
    const sf = put(sliceOf(widgets, at))
    const b = run('budget', sf, at, 28)
    if (process.env.WATCH_QA_OUT) fs.writeFileSync(path.join(process.env.WATCH_QA_OUT, 'budget.json'), JSON.stringify(b, null, 1))
    expect(b.reloadsPerDay).toBeLessThanOrEqual(1.1)
    expect(b.entriesPerDay).toBeLessThanOrEqual(14)
    expect(b.longestMs).toBeLessThanOrEqual(86_400_000)
    const t = run('timeline', sf, at)
    expect(t.entries.length).toBe(13)
    // the provider uses this same rule
    expect(read('web/ios/App/MuslimWatchWidgets/Complications.swift')).toContain('let t = WatchSlice.timeline(data, now: Date().timeIntervalSince1970 * 1000)')
  })
  it('the slice changes once a day at most, so the iPhone sends at most that (and its fingerprint stops a repeat)', async () => {
    const widgets = await widgetsFor('ar')
    const at = new Date(MAKKAH.at).getTime()
    const s0 = sliceOf(widgets, at)
    expect(sliceOf(widgets, at + 2 * 3_600_000)).toBe(s0)
    expect(Buffer.byteLength(s0)).toBeLessThan(40_000)
    const sync = read('web/ios/App/App/WatchSync.swift')
    expect(sync).toContain('d.string(forKey: Self.sentKey) != sum')
    expect(sync).toContain('s.remainingComplicationUserInfoTransfers > 0')
  })
  it('WatchConnectivity by the two background calls only; no timer, no polling', () => {
    const sync = read('web/ios/App/App/WatchSync.swift')
    const calls = [...sync.matchAll(/\bs\.(\w+)\(/g)].map((m) => m[1]).sort()
    expect(calls).toEqual(['transferCurrentComplicationUserInfo', 'updateApplicationContext'])
    const watch = ['MuslimWatch/MuslimWatchApp.swift', 'MuslimWatch/TimesScreen.swift', 'MuslimWatchWidgets/Complications.swift', 'MuslimWatchWidgets/ComplicationViews.swift'].map((f) => read(`web/ios/App/${f}`)).join('\n')
    expect(watch).not.toMatch(/Timer\.|DispatchSourceTimer|asyncAfter|sendMessage|transferFile|\.after\(Date\(\)/)
    // the screen redraws once a minute while it is shown (the countdown is the system's own timer text)
    expect(watch.match(/TimelineView\(\.periodic\(from: Date\(\), by: (\d+)\)\)/)?.[1]).toBe('60')
    expect(watch).toContain('style: .timer')
  })
})
