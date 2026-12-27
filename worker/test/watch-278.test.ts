// Add-on 0072-add278 (Apple Watch), parts (1) and (2).
// (1) The prayer notifications' buttons «صليت» and «ذكّرني بعد ١٠ دقائق»: their words in the 32 languages, the entry's
//     title «العصر ٣:٢٥ م» and category on the iPhone only (Android exactly as before, byte for byte), the day «صليت»
//     marks, the marks taken into the log, and the Swift rules (App/PrayerActionsCore.swift) compiled on the Mac.
// (2) The watch's complications: the slice the iPhone sends (Shared/WatchSlice.swift) and the regression check
//     «the next prayer in the complication = in the app, for the same moment and place» (Makkah, Jakarta, London in
//     winter, Oslo in summer), with the app's own widgets.json (buildWidgetData) and its own next prayer (prayerState);
//     and every text of the complications and the watch's rows in the middle of its frame by its ink (CLAUDE.md §8), in
//     Arabic, English, Urdu (a second RTL) and Indonesian (a third LTR), drawn on the Mac from the watch's own views.
import { execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import crypto from 'node:crypto'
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
const { PRAYER_ACTION_TEXT, prayerActionWords } = await import('../../web/src/native/prayer-actions-strings')
const { planAlerts, alertId } = await import('../../web/src/native/bells')
const { toNotification, alertDay, PRAYER_CATEGORY } = await import('../../web/src/native/notify')
const { mergeMarks, setPrayed } = await import('../../web/src/daily/prayed')
const { buildWidgetData } = await import('../../web/src/native/widget-data')
const { prayerState } = await import('../../web/src/v2/daily/prayer-state')
const { loadPrayerPrefs } = await import('../../web/src/v2/daily/store')
const { timeOf } = await import('../../web/src/v2/daily/format')
const { dayTimes, ymdIn } = await import('../../web/src/daily/prayer')

afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// ---------------------------------------------------------------------------------------------------------------- (1)

describe('(1) the buttons’ words', () => {
  it('every language of the app has both, short, with no exclamation; the minutes in the language’s digits', () => {
    for (const l of LANG_REGISTRY) {
      const t = PRAYER_ACTION_TEXT[l.code]
      expect(t, l.code).toBeDefined()
      expect(t.prayed.trim().length, l.code).toBeGreaterThan(0)
      expect(t.snooze, l.code).toContain('{n}')
      expect(`${t.prayed}${t.snooze}`, l.code).not.toMatch(/[!！¡]/)
      expect(t.prayed.length, l.code).toBeLessThanOrEqual(20)
    }
    expect(Object.keys(PRAYER_ACTION_TEXT).sort()).toEqual(LANG_REGISTRY.map((l) => l.code).sort())
    expect(prayerActionWords('ar')).toEqual({ prayed: 'صليت', snooze: 'ذكّرني بعد ١٠ دقائق' })
    expect(prayerActionWords('en')).toEqual({ prayed: 'Prayed', snooze: 'Remind me in 10 minutes' })
    expect(prayerActionWords('ur').snooze).toContain('۱۰')
    expect(prayerActionWords('bn').snooze).toContain('১০')
    expect(prayerActionWords('xx')).toEqual(prayerActionWords('ar'))
  })

  it('the Swift falls back to the same Arabic before the page has told its language', () => {
    const swift = read('web/ios/App/App/PrayerActionsCore.swift')
    const ar = prayerActionWords('ar')
    expect(swift).toContain(`Words(prayed: "${ar.prayed}", snooze: "${ar.snooze}")`)
  })
})

const OSLO = { lat: 59.9127, lng: 10.7461, timeZone: 'Europe/Oslo' }
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const ALL_ON = {
  bells: ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'],
  ward: true,
  adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 },
  adhkarTexts: { title: 'مسلم', morning: 'أذكار الصباح', evening: 'أذكار المساء', morningUrl: '/today/adhkar', eveningUrl: '/today/adhkar' },
  pre: { on: true, min: 15 },
  iqama: { on: true, min: { fajr: 20, dhuhr: 15, asr: 15, maghrib: 10, isha: 15 } },
  method: 'UmmAlQura' as const,
  asr: 'shafi' as const,
}
type ToNotification = typeof toNotification
/** The nearest 64 of everything, as planAlerts chose them when the base was taken (since prayers-first-1225 the prayers
 *  of seven days come first): each kind planned by itself, together in time order. So the check below stays the base's
 *  own, byte for byte, about what a notification says and not about which are chosen. */
function nearest64(input: Parameters<typeof planAlerts>[0]) {
  const none = { ...input, bells: [], ward: false, adhkar: undefined, pre: undefined, iqama: undefined }
  const parts = [
    ...input.bells.map((k) => ({ ...none, bells: [k] })),
    { ...none, ward: input.ward },
    { ...none, adhkar: input.adhkar },
    { ...none, pre: input.pre },
    { ...none, iqama: input.iqama },
  ]
  return parts.flatMap((p) => planAlerts(p)).sort((a, b) => a.at - b.at || a.id - b.id).slice(0, 64)
}
/** Every notification of a full plan, as the plugin is handed them: the base of the byte-for-byte check. */
function notificationFixture(to: ToNotification) {
  const out: Record<string, unknown[]> = {}
  for (const os of ['android', 'ios'] as const)
    for (const lang of ['ar', 'en', 'ur']) {
      const plan = nearest64({ ...ALL_ON, place: RIYADH, lang, now: new Date('2026-12-10T00:30:00Z') })
      const sound = { choice: 'calm' as const, ready: {} }
      const ts = { on: true, setting: 'enabled' as const }
      out[`${os}-${lang}`] = plan.map((a) => to(a, os === 'android', os, sound, ts, lang, RIYADH.timeZone))
    }
  return out
}
const sha = (v: unknown) => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex')

describe('(1) the entry notification', () => {
  // The hashes of the base commit's notify.ts (13d6f645f, 1.3.2 build 37) on the same fixture: Android entirely, and
  // every iPhone notification that is not a prayer's entry, are what they were.
  const BASE = { android: '36f32244', iosOthers: '3ab784a1' }

  it('Android: every notification exactly as before (no category, no new title, no new field)', () => {
    const f = notificationFixture(toNotification)
    // Since the review of 27 Dec 2026 (finding 4; reminders-0072.test.ts) a text past one line is given again as the text the
    // notification opens to: the same words, and taken out here so the rest is compared as before.
    const android = Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith('android')).map(([k, v]) => [k, (v as { body: string; largeBody?: string }[]).map(({ largeBody, ...n }) => {
      if (largeBody !== undefined) expect(largeBody).toBe(n.body)
      return n
    })]))
    expect(sha(android).slice(0, 8)).toBe(BASE.android)
    for (const list of Object.values(android)) for (const n of list as Record<string, unknown>[]) expect(n).not.toHaveProperty('actionTypeId')
  })

  it('iPhone: only the five prayers’ entries change; every other notification as before', () => {
    const f = notificationFixture(toNotification)
    // Since build 42 every iPhone notification carries its own time as `extra.at` (Talal 7 Dec, adhan.md (د);
    // adhan-fix-1207.test.ts): equal to its schedule's, and taken out here so the rest is compared as before.
    const others = Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith('ios')).map(([k, v]) => [k, (v as { extra: { kind: string; at?: number }; schedule: { at: Date } }[]).filter((n) => !['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(n.extra.kind)).map((n) => {
      expect(n.extra.at).toBe(n.schedule.at.getTime())
      const { at: _at, ...extra } = n.extra
      return { ...n, extra }
    })]))
    expect(sha(others).slice(0, 8)).toBe(BASE.iosOthers)
  })

  it('iPhone: the title is the prayer and its time as the app writes them, with the category and the day', () => {
    const now = new Date('2026-12-10T00:30:00Z')
    const plan = planAlerts({ ...ALL_ON, place: RIYADH, lang: 'ar', now })
    const asr = plan.find((a) => a.kind === 'asr')!
    const n = toNotification(asr, false, 'ios', undefined, undefined, 'ar', RIYADH.timeZone) as Record<string, unknown>
    expect(n.title).toBe(`العصر ${timeOf(new Date(asr.at), 'ar', RIYADH.timeZone)}`)
    expect(n.title).toMatch(/^العصر [٠-٩]{1,2}:[٠-٩]{2} م$/)
    expect(n.body).toBe('حان وقت صلاة العصر')
    expect(n.actionTypeId).toBe(PRAYER_CATEGORY)
    // and its sound named (add-on 0072-add284 «فحص الأذان»; the phone's own sound here: no clip)
    expect(n.extra).toEqual({ url: '/today/times', kind: 'asr', prayer: 'asr', day: '2026-12-10', sound: 'default', at: asr.at })
    // English and Urdu: the language's names and digits
    const en = toNotification(asr, false, 'ios', undefined, undefined, 'en', RIYADH.timeZone) as { title: string }
    expect(en.title).toMatch(/^Asr \d{1,2}:\d{2}\s?PM$/)
    const ur = toNotification(asr, false, 'ios', undefined, undefined, 'ur', RIYADH.timeZone) as { title: string }
    expect(ur.title.startsWith('عصر ')).toBe(true)
    expect(ur.title).toMatch(/[۰-۹]/)
    // Sunrise, the alert before, the iqama, the adhkar: no buttons, the title as before
    for (const a of plan.filter((x) => !['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(x.kind))) {
      const m = toNotification(a, false, 'ios', undefined, undefined, 'ar', RIYADH.timeZone) as Record<string, unknown>
      expect(m.actionTypeId, a.kind).toBeUndefined()
      expect(m.title, a.kind).toBe(a.title)
    }
  })

  it('the day «صليت» marks is the day the alert was planned for, also for an Isha after midnight (Oslo, June)', () => {
    expect(alertDay(alertId({ y: 2027, m: 6, d: 20 }, 'isha'))).toBe('2027-06-20')
    expect(alertDay(alertId({ y: 2026, m: 12, d: 31 }, 'fajr'))).toBe('2026-12-31')
    const now = new Date('2027-06-20T08:00:00Z')
    const plan = planAlerts({ ...ALL_ON, method: 'MuslimWorldLeague', place: OSLO, lang: 'ar', now })
    for (const a of plan.filter((x) => x.kind === 'isha')) {
      const n = toNotification(a, false, 'ios', undefined, undefined, 'ar', OSLO.timeZone) as { extra: { day: string } }
      // the planning day: the civil date of the Isha, or the day before when the Isha falls after midnight
      const civil = ymdIn(new Date(a.at), OSLO.timeZone)
      const t = dayTimes(OSLO, civil, { method: 'MuslimWorldLeague', asr: 'shafi' })
      const before = new Date(a.at) < t.fajr
      const want = before ? new Date(Date.UTC(civil.y, civil.m - 1, civil.d - 1)).toISOString().slice(0, 10) : `${civil.y}-${String(civil.m).padStart(2, '0')}-${String(civil.d).padStart(2, '0')}`
      expect(n.extra.day).toBe(want)
    }
  })
})

describe('(1) the marks taken into «صليت»', () => {
  const empty = { full: [], day: '', prayed: [] }
  it('a mark of the day, repeated, of a later day, of an earlier day, unknown', () => {
    const today = setPrayed(empty, '2026-12-10', 'fajr', true)
    expect(mergeMarks(today, [{ day: '2026-12-10', prayer: 'dhuhr' }]).prayed).toEqual(['fajr', 'dhuhr'])
    expect(mergeMarks(today, [{ day: '2026-12-10', prayer: 'fajr' }, { day: '2026-12-10', prayer: 'fajr' }])).toEqual(today)
    // an earlier day never wipes today's marks
    expect(mergeMarks(today, [{ day: '2026-12-09', prayer: 'isha' }])).toEqual(today)
    // a later day starts that day
    expect(mergeMarks(today, [{ day: '2026-12-11', prayer: 'fajr' }])).toMatchObject({ day: '2026-12-11', prayed: ['fajr'] })
    expect(mergeMarks(today, [{ day: '2026-12-10', prayer: 'sunrise' }, { day: '10-12-2026', prayer: 'asr' }])).toEqual(today)
  })
  it('the five completed from the notifications count the day, in any order', () => {
    const marks = ['isha', 'fajr', 'asr', 'maghrib', 'dhuhr'].map((prayer) => ({ day: '2026-12-10', prayer }))
    const out = mergeMarks(setPrayed(empty, '2026-12-09', 'fajr', true), marks)
    expect(out.full).toEqual(['2026-12-10'])
    expect(out.prayed).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
  })
  it('the page takes them only on the iPhone, and never on Android (CLAUDE.md §14)', () => {
    const nd = read('web/src/native/NativeDevice.tsx')
    for (const m of nd.matchAll(/mergePrayed\(\)/g)) expect(nd.slice(Math.max(0, m.index! - 40), m.index)).toMatch(/platform\(\) === 'ios'\) void $/)
    expect(read('web/src/native/device.ts')).toMatch(/if \(platform\(\) === 'ios'\) await import\('\.\/prayer-actions'\)/)
    expect(fs.readdirSync(path.join(ROOT, 'web/android'), { recursive: true }).join('\n')).not.toMatch(/PrayerActions|prayer-actions/)
  })
})

// ---------------------------------------------------------------------------------------------------------------- Swift

let swiftc = true
try {
  execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'ignore' })
} catch {
  swiftc = false
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-278-'))
const bin = path.join(dir, 'watch')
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
  fs.copyFileSync(path.join(import.meta.dirname, 'swift/watch-278-main.swift'), path.join(dir, 'main/main.swift'))
  await promisify(execFile)('xcrun', ['swiftc', '-o', bin, path.join(IOS, 'Shared/PrayerPlan.swift'), path.join(IOS, 'Shared/WatchSlice.swift'), path.join(IOS, 'App/PrayerActionsCore.swift'), path.join(dir, 'main/main.swift')], { maxBuffer: 16 * 1024 * 1024 })
  fs.mkdirSync(path.join(dir, 'rmain'))
  fs.copyFileSync(path.join(import.meta.dirname, 'swift/watch-render-main.swift'), path.join(dir, 'rmain/main.swift'))
  await promisify(execFile)(
    'xcrun',
    ['swiftc', '-o', render, ...['Shared/PrayerPlan.swift', 'Shared/WatchSlice.swift', 'MuslimWatchWidgets/WatchTheme.swift', 'MuslimWatchWidgets/ComplicationViews.swift', 'MuslimWatch/TimesScreen.swift'].map((f) => path.join(IOS, f)), path.join(dir, 'rmain/main.swift')],
    { maxBuffer: 16 * 1024 * 1024 },
  )
}, 300_000)

/** The test's own defaults domain, gone (it may be gone already: an emptied domain is not kept). */
const forget = (suite: string) => {
  try {
    execFileSync('defaults', ['delete', suite], { stdio: 'ignore' })
  } catch {
    // nothing left to delete
  }
}

describe.skipIf(!swiftc)('(1) PrayerActionsCore.swift, as the iPhone runs it', () => {
  it('the mark a notification carries (the plugin keeps `extra` under cap_extra)', () => {
    expect(run('mark', put({ cap_extra: { url: '/today/times', kind: 'asr', prayer: 'asr', day: '2026-12-10' } }))).toEqual({ day: '2026-12-10', prayer: 'asr' })
    expect(run('mark', put({ cap_extra: { kind: 'sunrise', prayer: 'sunrise', day: '2026-12-10' } }))).toBeNull()
    expect(run('mark', put({ cap_extra: { prayer: 'asr', day: '10-12-2026' } }))).toBeNull()
    expect(run('mark', put({}))).toBeNull()
  })
  it('the box: a repeat is kept once, take empties it, at most 60 kept', () => {
    const suite = `muslim.test.watch278.${process.pid}.${Date.now()}`
    expect(run('inbox', suite, 'add', '2026-12-10', 'asr')).toBe(1)
    expect(run('inbox', suite, 'add', '2026-12-10', 'asr')).toBe(1)
    expect(run('inbox', suite, 'add', '2026-12-10', 'maghrib')).toBe(2)
    expect(run('inbox', suite, 'take')).toEqual([{ day: '2026-12-10', prayer: 'asr' }, { day: '2026-12-10', prayer: 'maghrib' }])
    expect(run('inbox', suite, 'count')).toBe(0)
    for (let d = 1; d <= 13; d++) for (const p of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) run('inbox', suite, 'add', `2027-01-${String(d).padStart(2, '0')}`, p)
    const kept = run('inbox', suite, 'take') as { day: string }[]
    expect(kept).toHaveLength(60)
    expect(kept[0].day).toBe('2027-01-02')
    forget(suite)
  })
  it('the words: Arabic until the page tells its own; a change registers the buttons again', () => {
    const suite = `muslim.test.watch278w.${process.pid}.${Date.now()}`
    expect(run('words', suite, 'get')).toEqual(prayerActionWords('ar'))
    const en = prayerActionWords('en')
    expect(run('words', suite, 'set', en.prayed, en.snooze)).toEqual({ changed: true })
    expect(run('words', suite, 'set', en.prayed, en.snooze)).toEqual({ changed: false })
    expect(run('words', suite, 'get')).toEqual(en)
    forget(suite)
  })
  it('the reminder: one per prayer and day, its own text id (never one of the page’s numbered alerts), ten minutes, the calm tone, «صليت» alone', () => {
    expect(run('snooze', '2026-12-10', 'asr')).toBe('muslim.snooze.2026-12-10.asr')
    expect(run('reminder')).toEqual({ category: PRAYER_CATEGORY, later: 'muslim-prayer-later', sound: 'muslim-calm.caf', seconds: 600, entry: ['muslim.prayed', 'muslim.snooze'], again: ['muslim.prayed'] })
    expect(fs.existsSync(path.join(IOS, 'App/muslim-calm.caf'))).toBe(true)
    // neither button opens the app, nor asks to unlock: both run in the background on the iPhone (apple-docs.md f)
    const swift = read('web/ios/App/App/PrayerActions.swift')
    expect(swift.match(/UNNotificationAction\(identifier: [^)]*options: \[\]\)/g)).toHaveLength(2)
    expect(swift).not.toMatch(/\.foreground|authenticationRequired\]/)
    // the delegate before the launch ends, and again after Capacitor's bridge sets its own
    expect(read('web/ios/App/App/AppDelegate.swift')).toContain('PrayerActions.launch()')
    expect(read('web/ios/App/App/AppViewController.swift')).toContain('PrayerActions.takeOver(from: bridge?.notificationRouter)')
  })
})

// ---------------------------------------------------------------------------------------------------------------- (2)

type City = { name: string; lat: number; lng: number; tz: string; country: string; at: string }
// Coordinates as widget-data-0046 (GeoNames); Oslo from GeoNames 3143244. Dates: Makkah and Jakarta in December, London
// in January (winter: the shortest days), Oslo in June (summer: Isha after midnight and a short night).
const CITIES: City[] = [
  { name: 'مكة', lat: 21.4266, lng: 39.8256, tz: 'Asia/Riyadh', country: 'SA', at: '2026-12-10T01:00:00Z' },
  { name: 'Jakarta', lat: -6.2146, lng: 106.8451, tz: 'Asia/Jakarta', country: 'ID', at: '2026-12-10T01:00:00Z' },
  { name: 'London', lat: 51.5085, lng: -0.1257, tz: 'Europe/London', country: 'GB', at: '2027-01-15T06:00:00Z' },
  { name: 'Oslo', lat: 59.9127, lng: 10.7461, tz: 'Europe/Oslo', country: 'NO', at: '2027-06-20T06:00:00Z' },
]

beforeAll(() => {
  vi.stubGlobal('fetch', async () => new Response('{}', { status: 404 }))
})

async function widgetsFor(c: City, lang = 'ar') {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(c.at))
  store.clear()
  store.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
  const place = { lat: c.lat, lng: c.lng, timeZone: c.tz, name: c.name, source: 'city' as const, country: c.country }
  store.setItem('muslim.place.v1', JSON.stringify(place))
  const data = await buildWidgetData(new Date(c.at))
  vi.useRealTimers()
  return { data, place }
}

describe.skipIf(!swiftc)('(2) the watch’s next prayer = the app’s, for the same moment and place', () => {
  for (const c of CITIES)
    it(`${c.name} (${c.at.slice(0, 10)})`, async () => {
      const { data, place } = await widgetsFor(c)
      const now0 = new Date(c.at).getTime()
      const slice = execFileSync(bin, ['slice', put(data), String(now0)], { encoding: 'utf8' })
      const sf = put(slice)
      const s = JSON.parse(slice)
      // small: the five and sunrise, from the day before, at most 31 days
      expect(s.days.length).toBeLessThanOrEqual(31)
      expect(Buffer.byteLength(slice)).toBeLessThan(40_000)
      expect(s.days[0].times.map((t: { key: string }) => t.key)).toEqual(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'])
      const choices = loadPrayerPrefs(place)
      const today = prayerState(place, new Date(now0), choices).today
      const tomorrowStart = data.days[1].start
      const moments = [
        today.fajr.getTime() - 60_000, // before Fajr
        today.fajr.getTime(), // at Fajr exactly
        today.sunrise.getTime() + 30 * 60_000, // between sunrise and Dhuhr
        today.dhuhr.getTime(), // at Dhuhr exactly
        today.asr.getTime() + 1, // just after Asr
        today.maghrib.getTime() - 1, // just before Maghrib
        today.isha.getTime() + 60_000, // after Isha
        tomorrowStart - 1000, // before midnight
        tomorrowStart + 1000, // after midnight
        now0 + 3 * 86_400_000 + 5 * 3_600_000, // three days later
      ]
      for (const at of moments) {
        const app = prayerState(place, new Date(at), choices)
        const watch = run('state', sf, at)
        expect(watch.kind, new Date(at).toISOString()).toBe('ready')
        expect({ key: watch.key, at: watch.at }, new Date(at).toISOString()).toEqual({ key: app.next.name, at: app.next.at.getTime() })
        expect(watch.text).toBe(timeOf(app.next.at, 'ar', c.tz))
        // the circle's ring starts at the prayer before, as the app's; before the first prayer of the file's first day
        // (widgets.json starts today), at that day's start, as the iPhone's Lock Screen circle (Views.swift)
        const first = data.days[0].times.find((t) => t.prayer)!.at
        expect(watch.previous, new Date(at).toISOString()).toBe(at < first ? data.days[0].start : app.prev.at.getTime())
      }
    })

  it('the timeline: an entry at each prayer and each day’s start; nothing from the iPhone yet, or no place: no times shown', async () => {
    const { data } = await widgetsFor(CITIES[0])
    const now0 = new Date(CITIES[0].at).getTime()
    const sf = put(execFileSync(bin, ['slice', put(data), String(now0)], { encoding: 'utf8' }))
    const ch = run('changes', sf, now0) as number[]
    expect(ch.length).toBe(12)
    expect([...ch].sort((x, y) => x - y)).toEqual(ch)
    expect(ch.every((t) => t > now0)).toBe(true)
    expect(ch).toContain(data.days[1].start)
    expect(run('state', put('{}'), now0)).toEqual({ kind: 'noData' })
    const noPlace = JSON.parse(execFileSync(bin, ['slice', put({ ...data, place: null }), String(now0)], { encoding: 'utf8' }))
    expect(run('state', put(noPlace), now0)).toEqual({ kind: 'noPlace', text: data.labels.noPlace })
    // a slice whose days are all behind: nothing shown, the watch asks to open the app
    expect(run('state', sf, now0 + 40 * 86_400_000)).toEqual({ kind: 'noData' })
  })
})

describe.skipIf(!swiftc)('(2) every text in the middle of its frame by its ink (CLAUDE.md §8)', () => {
  const OUT = process.env.WATCH_INK_OUT
  for (const lang of ['ar', 'en', 'ur', 'id'])
    it(`${lang}: the complications and the watch’s rows`, async () => {
      const c = CITIES[0]
      const { data } = await widgetsFor(c, lang)
      const at = new Date(c.at).getTime() + 9 * 3_600_000
      const sf = put(execFileSync(bin, ['slice', put(data), String(at)], { encoding: 'utf8' }))
      const out = OUT ? path.join(OUT, lang) : fs.mkdtempSync(path.join(dir, `ink-${lang}-`))
      fs.mkdirSync(out, { recursive: true })
      const fonts = path.join(IOS, 'MuslimWidgets/Fonts')
      const lines = execFileSync(render, [fonts, sf, String(at), out], { encoding: 'utf8' }).trim().split('\n').map((l) => JSON.parse(l))
      if (OUT) fs.writeFileSync(path.join(out, 'ink.json'), JSON.stringify(lines, null, 1))
      expect(lines.length).toBeGreaterThanOrEqual(11)
      for (const l of lines) expect(l, JSON.stringify(l)).toMatchObject({ pass: true })
    }, 120_000)
})

describe('(1)(2) what the iPhone build carries', () => {
  const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
  const count = (name: string) => (pbx.match(new RegExp(`/\\* ${name.replace(/\./g, '\\.')} in Sources \\*/ = \\{isa = PBXBuildFile`, 'g')) ?? []).length
  it('the buttons in the app alone; the slice in the app, the watch app and its complications; the views in the watch’s two', () => {
    for (const f of ['PrayerActions.swift', 'PrayerActionsCore.swift', 'WatchSync.swift', 'MuslimWatchApp.swift', 'TimesScreen.swift', 'Complications.swift']) expect(count(f), f).toBe(1)
    expect(count('WatchSlice.swift')).toBe(3)
    for (const f of ['ComplicationViews.swift', 'WatchTheme.swift']) expect(count(f), f).toBe(2)
  })
  it('the watch app, embedded in the iPhone app, with its widget extension; the identifiers registered for watch-0072', () => {
    expect(pbx).toContain('PRODUCT_BUNDLE_IDENTIFIER = com.alkhammashtalal.imuslim.watchkitapp;')
    expect(pbx).toContain('PRODUCT_BUNDLE_IDENTIFIER = com.alkhammashtalal.imuslim.watchkitapp.widgets;')
    expect(pbx).toContain('dstPath = "$(CONTENTS_FOLDER_PATH)/Watch";')
    expect(pbx.match(/WATCHOS_DEPLOYMENT_TARGET = 10\.0;/g)).toHaveLength(4)
    // the watch's version follows the iPhone app's, as Apple requires of an embedded watch app
    const versions = new Set([...pbx.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].map((m) => m[1]))
    const marketing = new Set([...pbx.matchAll(/MARKETING_VERSION = ([\d.]+);/g)].map((m) => m[1]))
    expect(versions.size).toBe(1)
    expect(marketing.size).toBe(1)
    const info = read('web/ios/App/MuslimWatch/Info.plist')
    expect(info).toContain('<string>com.alkhammashtalal.imuslim</string>')
    // CLAUDE.md §8: the name under the icon is «مسلم»
    expect(info).toMatch(/CFBundleDisplayName<\/key>\s*<string>مسلم<\/string>/)
    for (const f of ['MuslimWatch/MuslimWatch.entitlements', 'MuslimWatchWidgets/MuslimWatchWidgets.entitlements']) expect(read(`web/ios/App/${f}`)).toContain('group.com.alkhammashtalal.imuslim')
    // the watch's icon is the iPhone's own picture, byte for byte (no new picture, no recompression)
    expect(fs.readFileSync(path.join(IOS, 'MuslimWatch/Assets.xcassets/AppIcon.appiconset/AppIcon-watch.png')).equals(fs.readFileSync(path.join(IOS, 'App/Assets.xcassets/AppIcon.appiconset/AppIcon.png')))).toBe(true)
  })
  it('no second calculation on the watch: no prayer engine, only the iPhone’s slice (add-on 0072-add278 §2)', () => {
    const watch = ['MuslimWatch/MuslimWatchApp.swift', 'MuslimWatch/TimesScreen.swift', 'MuslimWatchWidgets/Complications.swift', 'MuslimWatchWidgets/ComplicationViews.swift', 'Shared/WatchSlice.swift'].map((f) => read(`web/ios/App/${f}`)).join('\n')
    expect(watch).not.toMatch(/import Adhan|CalculationMethod|PrayerTimes\(/)
    expect(pbx).not.toMatch(/adhan-swift|WatchCore/)
  })
  it('no promise of the adhan on the watch in any text (Talal, 3 Dec 09:43)', () => {
    const texts = [read('web/src/native/prayer-actions-strings.ts'), read('web/ios/App/MuslimWatchWidgets/ComplicationViews.swift')].join('\n')
    expect(texts).not.toMatch(/أذان|adhan|azan/i)
  })
})
