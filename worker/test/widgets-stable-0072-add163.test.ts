// Add-on 0072-add163 §٥, idea #2 of relay/w1/0072-review-queue/research-1.3.md: «ودجت وإشعار أذان مستقران: يتحدّثان بعد
// التحديث والسفر ولا يعرضان وقتًا قديمًا». What makes the widgets and the scheduled adhan and bells follow the time:
//   - the page (web/src/native/time-watch.ts, NativeDevice.tsx): the native «muslim:timechange», the local midnight, a
//     new time zone on return → the alerts planned again and the widgets' data written again;
//   - a located place read again after a flight (web/src/daily/location.ts), in the foreground, with the permission
//     already granted; no background location anywhere;
//   - iOS (MuslimBackground.swift, WidgetBridgePlugin.swift, Widgets.swift): the system's significant time change and
//     time zone change, the first launch of a new version; the prayer widgets' timeline built again after the next
//     prayer (WidgetReload, compiled on the Mac);
//   - Android (manifest, WidgetActions, AdhanReceiver, Widgets.schedule, WidgetBridgePlugin): restart, update, clock and
//     zone; the widgets' alarm bounded by a window when exact alarms are not granted.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { msToNextMidnight, TIME_EVENT, watchTime } from '../../web/src/native/time-watch'
import { GPS_REFRESH_EVERY_MS, GPS_ZONE_RETRY_MS, gpsRefreshDue, refreshGpsPlace, type Place } from '../../web/src/daily/location'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const JAVA = 'web/android/app/src/main/java/com/alkhammashtalal/imuslim'

class Target {
  on = new Map<string, Set<() => void>>()
  visibilityState: DocumentVisibilityState = 'visible'
  addEventListener(t: string, f: () => void) {
    if (!this.on.has(t)) this.on.set(t, new Set())
    this.on.get(t)!.add(f)
  }
  removeEventListener(t: string, f: () => void) {
    this.on.get(t)?.delete(f)
  }
  emit(t: string) {
    for (const f of this.on.get(t) ?? []) f()
  }
  count() {
    return [...this.on.values()].reduce((n, s) => n + s.size, 0)
  }
}

describe('the page: time-watch.ts', () => {
  afterEach(() => vi.useRealTimers())

  it('the next local midnight, a second after it', () => {
    const at = new Date(2026, 10, 11, 23, 59, 0)
    expect(msToNextMidnight(at)).toBe(61_000)
    expect(msToNextMidnight(new Date(2026, 10, 11, 0, 0, 0))).toBe(24 * 3600_000 + 1000)
  })

  it('the native event, the midnight, a new zone on return; several at once folded; the cleanup removes all', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 11, 23, 0, 0))
    const win = new Target()
    const doc = new Target()
    let zone = 'Asia/Riyadh'
    const seen: string[] = []
    const stop = watchTime((why) => seen.push(why), { win, doc, zone: () => zone })
    win.emit(TIME_EVENT)
    expect(seen).toEqual(['native'])
    win.emit(TIME_EVENT) // the same moment (iOS sends the zone and the time change together)
    expect(seen).toEqual(['native'])
    vi.advanceTimersByTime(3000)
    doc.emit('visibilitychange') // same zone: nothing
    expect(seen).toEqual(['native'])
    zone = 'Europe/London'
    doc.emit('visibilitychange')
    expect(seen).toEqual(['native', 'zone'])
    vi.advanceTimersByTime(3600_000) // 00:00:01
    expect(seen).toEqual(['native', 'zone', 'midnight'])
    vi.advanceTimersByTime(24 * 3600_000)
    expect(seen).toEqual(['native', 'zone', 'midnight', 'midnight'])
    doc.visibilityState = 'hidden'
    zone = 'Asia/Tokyo'
    doc.emit('visibilitychange')
    expect(seen).toHaveLength(4)
    stop()
    expect(win.count() + doc.count()).toBe(0)
    vi.advanceTimersByTime(48 * 3600_000)
    expect(seen).toHaveLength(4)
  })

  it('NativeDevice plans the alerts and writes the widgets again on each', () => {
    const nd = read('web/src/native/NativeDevice.tsx')
    expect(nd).toMatch(/watchTime\(\(\) => \{\s*void rescheduleAlerts\(now\.current\.lang\)\s*void syncWidgets\(\)\s*\}\)/)
  })
})

describe('the place after a flight: read again sooner, in the foreground, with the permission it has', () => {
  const RIYADH: Place = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'gps' }
  const CITY: Place = { ...RIYADH, source: 'city', name: 'الرياض' }
  const T0 = Date.UTC(2026, 10, 11, 12, 0)

  it('the same zone: the hours decide, as before; another zone: due after 15 minutes; a city never', () => {
    expect(gpsRefreshDue(RIYADH, T0 - 60_000, T0, 'Asia/Riyadh')).toBe(false)
    expect(gpsRefreshDue(RIYADH, T0 - GPS_REFRESH_EVERY_MS, T0, 'Asia/Riyadh')).toBe(true)
    expect(gpsRefreshDue(RIYADH, T0 - 60_000, T0, 'Europe/London')).toBe(false)
    expect(gpsRefreshDue(RIYADH, T0 - GPS_ZONE_RETRY_MS, T0, 'Europe/London')).toBe(true)
    expect(gpsRefreshDue(RIYADH, T0 - GPS_ZONE_RETRY_MS, T0)).toBe(false)
    expect(gpsRefreshDue(CITY, null, T0, 'Europe/London')).toBe(false)
  })

  it('after a flight the new place is read, and waits for the person’s «نعم» (add-on 0072-add174 §2); without the permission nothing is asked', async () => {
    const mem = new Map<string, string>()
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }
    storage.setItem('muslim.place.v1', JSON.stringify(RIYADH))
    storage.setItem('muslim.place.gpsAt.v1', String(T0 - 20 * 60_000))
    const london: Place = { lat: 51.5072, lng: -0.1276, timeZone: 'Europe/London', source: 'gps' }
    const read = vi.fn(async () => london)
    const denied = await refreshGpsPlace({ storage, now: () => T0, granted: async () => false, read, zone: () => 'Europe/London' })
    expect(denied.result).toBe('not-granted')
    expect(read).not.toHaveBeenCalled()
    const out = await refreshGpsPlace({ storage, now: () => T0, granted: async () => true, read, zone: () => 'Europe/London' })
    expect(out).toEqual({ result: 'elsewhere', place: RIYADH, pending: london })
  })

  it('startGpsRefresh runs on «muslim:timechange» too; no background location anywhere', () => {
    const loc = read('web/src/daily/location.ts')
    expect(loc).toContain('w?.addEventListener?.(TIME_EVENT, run)')
    expect(loc).toContain('refreshGpsPlace({ zone: deviceZone })')
    expect(read('web/android/app/src/main/AndroidManifest.xml')).not.toContain('ACCESS_BACKGROUND_LOCATION')
    const plist = read('web/ios/App/App/Info.plist')
    const modes = /<key>UIBackgroundModes<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(plist)?.[1] ?? ''
    expect(modes).not.toContain('location')
    for (const f of ['MuslimBackground.swift', 'WidgetBridgePlugin.swift', 'AppDelegate.swift'])
      expect(read(`web/ios/App/App/${f}`), f).not.toMatch(/startMonitoringSignificantLocationChanges|CLLocationManager/)
  })
})

describe('iOS', () => {
  const bg = read('web/ios/App/App/MuslimBackground.swift')
  it('the significant time change and the time zone change, and the first launch of a new version, rebuild all', () => {
    expect(bg).toContain('for name in [UIApplication.significantTimeChangeNotification, Notification.Name.NSSystemTimeZoneDidChange]')
    expect(bg).toContain('if newBuild() { timeChanged() }')
    const fn = bg.slice(bg.indexOf('static func timeChanged()'), bg.indexOf('static func newBuild'))
    for (const s of ['WidgetCenter.shared.reloadAllTimelines()', 'ControlCenter.shared.reloadAllControls()', 'await refresh("time change")', 'post(name: timeChangedNotification'])
      expect(fn, s).toContain(s)
    expect(bg).toContain('"CFBundleShortVersionString"')
    expect(bg).toContain('"CFBundleVersion"')
    // the page is told
    expect(read('web/ios/App/App/WidgetBridgePlugin.swift')).toContain('self?.bridge?.triggerWindowJSEvent(eventName: "muslim:timechange")')
  })
  it('the prayer widgets: built again after the next prayer, the entries running past it', () => {
    const w = read('web/ios/App/MuslimWidgets/Widgets.swift')
    expect(w).toContain('policy = .after(Date(ms: WidgetReload.capped(WidgetReload.after(prayers: prayers, entries: dates.map { $0.ms }, now: now.ms), now: now.ms)))') // add279: at most 3 h
    expect(w).toContain('let horizon = t0 + 36 * hour')
  })
})

const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const canSwift = process.platform === 'darwin' && has('xcrun', ['--find', 'swiftc'])

describe('iOS: WidgetReload, compiled on the Mac', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'widget-reload-'))
  const bin = path.join(dir, 'reload')
  const run = (...a: string[]) => execFileSync(bin, a, { encoding: 'utf8' }).trim()
  beforeAll(() => {
    if (!canSwift) return
    const w = read('web/ios/App/MuslimWidgets/Widgets.swift')
    const a = w.indexOf('enum WidgetReload {')
    const block = w.slice(a, w.indexOf('\n}\n', a) + 3)
    fs.mkdirSync(path.join(dir, 'main'))
    fs.writeFileSync(
      path.join(dir, 'main/main.swift'),
      `import Foundation
${block}
let a = CommandLine.arguments
let list = { (s: String) in s.split(separator: ",").compactMap { Double($0) } }
print(Int(WidgetReload.after(prayers: list(a[1]), entries: list(a[2]), now: Double(a[3])!)))
`,
    )
    execFileSync('xcrun', ['swiftc', '-o', bin, path.join(dir, 'main/main.swift')], { stdio: 'pipe' })
  }, 120_000)
  it.runIf(canSwift)('a second after the next prayer; past the file\'s prayers, its last entry; else six hours', () => {
    expect(run('100000,200000,300000', '150000,400000', '150000')).toBe('201000')
    expect(run('100000', '150000,400000', '150000')).toBe('400000')
    expect(run('', '', '150000')).toBe(String(150000 + 6 * 3600_000))
  })
})

describe('Android', () => {
  const manifest = read('web/android/app/src/main/AndroidManifest.xml')
  const receiver = (name: string) => {
    const a = manifest.indexOf(`<receiver android:name="${name}"`)
    return manifest.slice(a, manifest.indexOf('</receiver>', a))
  }
  it('the widgets: drawn again and their alarm set again after a restart, an update, the clock or zone changing', () => {
    const r = receiver('.widget.WidgetActions')
    for (const a of ['TIME_SET', 'TIMEZONE_CHANGED', 'BOOT_COMPLETED', 'MY_PACKAGE_REPLACED']) expect(r, a).toContain(`android.intent.action.${a}`)
    expect(read(`${JAVA}/widget/WidgetActions.java`)).toMatch(/\n {8}Widgets\.updateAll\(ctx\);\n {4}\}/)
  })
  it('the full adhan: its kept alarms set again on the clock or zone changing too (already: restart, update, grant)', () => {
    const r = receiver('.adhan.AdhanReceiver')
    for (const a of ['android.intent.action.BOOT_COMPLETED', 'android.intent.action.MY_PACKAGE_REPLACED', 'android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED', 'android.intent.action.TIME_SET', 'android.intent.action.TIMEZONE_CHANGED'])
      expect(r, a).toContain(a)
    // a time already past is dropped, never rung late
    expect(read(`${JAVA}/adhan/AdhanAlarmPlugin.java`)).toContain('if (at <= now + 1000 ||')
  })
  it('no DATE_CHANGED in the manifest (not exempt); the permission to receive the restart was already there', () => {
    expect(manifest).not.toContain('android.intent.action.DATE_CHANGED')
    expect(manifest).toContain('<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />')
  })
  it('the widgets\' alarm: exact when granted, else a bounded window, never an unbounded set()', () => {
    const w = read(`${JAVA}/widget/Widgets.java`)
    expect(w).toContain('am.setWindow(AlarmManager.RTC, next, WINDOW_MS, pi);')
    expect(w).toContain('static final long WINDOW_MS = 10 * 60_000L;')
    expect(w).not.toMatch(/am\.set\(AlarmManager/)
  })
  it('while the app runs: clock, zone and date reach the page as «muslim:timechange», and the widgets are drawn', () => {
    const b = read(`${JAVA}/widget/WidgetBridgePlugin.java`)
    for (const a of ['Intent.ACTION_TIME_CHANGED', 'Intent.ACTION_TIMEZONE_CHANGED', 'Intent.ACTION_DATE_CHANGED']) expect(b).toContain(`f.addAction(${a});`)
    expect(b).toContain('bridge.triggerWindowJSEvent(TIME_EVENT)')
    expect(b).toContain('static final String TIME_EVENT = "muslim:timechange";')
    expect(b).toContain('ContextCompat.RECEIVER_NOT_EXPORTED')
    expect(b).toContain('getContext().unregisterReceiver(clock)')
  })
})
