import Foundation

// worker/test/adhan-fix-1207.test.ts: the app's own AlertPlanCore.swift and PrayerPlan.swift (web/ios/App), compiled on
// the Mac with this file, run against a fake notification centre and a fake AlarmKit on a fake clock. The fake keeps
// what the system keeps: a request added with an absolute date fires at that date; build 41's interval request fires at
// «when it was added + its interval»; an alarm rings at its fixed date until it is stopped. Talal 7 Dec: the Fajr adhan
// «٥:٢٢» arrived at 6:29 and the alerts repeated (relay/w1/topics/adhan.md (د)).
//   main drift                → syncs at +67 min, +6 h, +24 h after a plan: how far any time moved, sounds beside alarms
//   main legacy               → what the first sync after the update from build 41 does with each kind of old request
//   main idempotent           → a plan applied twice; a city change; the 5 s margin
//   main reopen10 <old?>      → release safety (ج)2: ten opens, ten syncs, ten background refreshes, and ten opens a
//                               minute apart leave what is pending (and the alarms) exactly as they were
//   main late                 → release safety (ج)4: the log's count of alerts delivered more than two minutes late
//   main unreadable           → AlarmKit unreadable: no sound changes
//   main components           → the absolute date components give back the time
//   main log                  → the log's records and text
//   main sim <variant> <old?> → 72 hours: open, alarms stopped, background refresh, a city change, the update from 41
//                               variants: alarms (iOS 26, the five), ios25 (no AlarmKit), fajrAlarm («منبّه الفجر» on)
//                               old=1: build 41's sync instead of this one (it must fail: the harness sees the fault)

typealias Core = AlertPlanCore
let H = 3_600_000.0
let M = 60_000.0
let S = 1_000.0
/// Monday 7 December 2026, 15:00 in Riyadh (12:00Z): the update reaches the phone.
let T0 = 1_796_644_800_000.0
let ZONE = 3 * H

func out(_ v: Any) {
    let d = try! JSONSerialization.data(withJSONObject: v, options: [.sortedKeys])
    print(String(data: d, encoding: .utf8)!)
}

// MARK: - Times: two cities, the second seven minutes later (the person moves)

let KINDS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]
let FIVE = ["fajr", "dhuhr", "asr", "maghrib", "isha"]
let BASE: [String: Double] = ["fajr": 5 * H + 22 * M, "sunrise": 6 * H + 41 * M, "dhuhr": 11 * H + 52 * M, "asr": 14 * H + 51 * M, "maghrib": 17 * H + 11 * M, "isha": 18 * H + 41 * M]
let IQAMA: [String: Double] = ["fajr": 25 * M, "dhuhr": 20 * M, "asr": 20 * M, "maghrib": 10 * M, "isha": 20 * M]

/// The day number (days since 1970) of a local civil day, and its date string.
func dayNumber(_ t: Double) -> Int { Int(((t + ZONE) / 86_400_000).rounded(.down)) }
func dateOf(_ n: Int) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = TimeZone(identifier: "UTC")
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: Date(timeIntervalSince1970: Double(n) * 86_400))
}
func timeOf(_ day: Int, _ key: String, city: Int) -> Double {
    Double(day) * 86_400_000 - ZONE + BASE[key]! + Double(day % 7) * 20 * S + (city == 1 ? 7 * M : 0)
}

/// The app's widgets.json for the native alarms (PrayerPlan.File), from yesterday, 20 days.
func widgets(now: Double, city: Int) -> PrayerPlan.File {
    let today = dayNumber(now)
    var days: [[String: Any]] = []
    for d in (today - 1)...(today + 19) {
        let start = Double(d) * 86_400_000 - ZONE
        let times: [[String: Any]] = KINDS.map { k in ["key": k, "name": k, "at": timeOf(d, k, city: city), "text": k, "prayer": k != "sunrise"] }
        days.append(["date": dateOf(d), "start": start, "end": start + 86_400_000, "times": times])
    }
    let j: [String: Any] = ["lang": "ar", "rtl": true, "labels": ["nextPrayer": "x"], "days": days]
    return PrayerPlan.read(try! JSONSerialization.data(withJSONObject: j))!
}

// MARK: - The page's plan (web/src/native/bells.ts + notify.ts): the bells, sunrise, and the iqama after each prayer

struct Meta { var day: Int; var kind: String }
func alertId(_ day: Int, _ slot: Int) -> String { String(day * 32 + slot + 1) }
func meta(_ id: String) -> Meta? {
    guard let n = Int(id) else { return nil }
    let slot = (n - 1) % 32
    let kind = slot < 6 ? KINDS[slot] : slot >= 20 && slot < 25 ? "iq" + FIVE[slot - 20] : "?"
    return Meta(day: (n - 1) / 32, kind: kind)
}
func truth(_ m: Meta, city: Int) -> Double {
    if m.kind.hasPrefix("iq") {
        let p = String(m.kind.dropFirst(2))
        return timeOf(m.day, p, city: city) + IQAMA[p]!
    }
    return timeOf(m.day, m.kind, city: city)
}
func pagePlan(now: Double, city: Int) -> [Core.Item] {
    var out: [Core.Item] = []
    let today = dayNumber(now)
    for d in (today - 1)...(today + 20) {
        for (i, k) in KINDS.enumerated() {
            let at = timeOf(d, k, city: city)
            if at > now { out.append(Core.Item(id: alertId(d, i), at: at, version: Core.version, kind: k, clip: k == "sunrise" ? nil : "muslim-adhan-short-6dee51f16e84.caf", audible: true, fp: "c\(city)|\(k)|\(Int(at))")) }
        }
        for (i, p) in FIVE.enumerated() {
            let at = timeOf(d, p, city: city) + IQAMA[p]!
            if at > now { out.append(Core.Item(id: alertId(d, 20 + i), at: at, version: Core.version, kind: "iq" + p, clip: nil, audible: true, fp: "c\(city)|iq\(p)|\(Int(at))")) }
        }
    }
    // the 64, in time order (bells.ts planAlerts); then notify.ts reschedule: nothing at or before now + 5 s
    return Array(out.sorted { $0.at! < $1.at! }.prefix(64)).filter { $0.at! > now + Core.marginMs }
}

// MARK: - The fake system

struct Req {
    var item: Core.Item
    var fire: Double
    var addedAt: Double
    var interval: Double? // build 41: a UNTimeIntervalNotificationTrigger's interval
}
struct AlarmK {
    var at: Double
    var prayer: String
    var day: String
    var fajrAlarm: Bool
    var rangAt: Double? = nil
}
struct Ev {
    var id: String
    var kind: String
    var day: Int
    var fired: Double
    var audible: Bool
    var source: String
}

final class Sim {
    var now: Double
    var city = 0
    var pending: [String: Req] = [:]
    var alarms: [UUID: AlarmK] = [:]
    var alarmKit = true
    var fajrAlarmOn = false
    var unreadable = false
    var old = false
    var events: [Ev] = []
    var violations: [String] = []
    var log = Core.Log()

    init(now: Double) { self.now = now }

    func alarmTimes() -> [Double]? {
        if unreadable { return nil }
        guard alarmKit else { return [] }
        return alarms.values.map { $0.at / 1000 }
    }

    func items() -> [Core.Item] { pending.values.map(\.item) }

    // AdhanAlarmScheduler.renewNow and FajrAlarmScheduler.renewNow, through PrayerPlan's own rules
    func renewAlarms() {
        guard alarmKit else { return }
        let f = widgets(now: now, city: city)
        let prayers = FIVE.filter { !($0 == "fajr" && fajrAlarmOn) }
        let wanted = PrayerPlan.prayerSlots(f, prayers: prayers, now: now, days: PrayerPlan.adhanDays(count: prayers.count))
        let existing = alarms.filter { PrayerPlan.isAdhan($0.key) }.map { PrayerPlan.Existing(id: $0.key, at: $0.value.at, due: PrayerPlan.isDue(fixed: $0.value.at, alerting: $0.value.rangAt != nil, now: now)) }
        let diff = PrayerPlan.reconcileAdhan(existing: existing, wanted: wanted, keepDue: !prayers.isEmpty)
        for id in diff.cancel { alarms[id] = nil }
        for s in diff.add { if let id = PrayerPlan.adhanID(day: s.day, prayer: s.prayer) { alarms[id] = AlarmK(at: s.at, prayer: s.prayer, day: s.day, fajrAlarm: false) } }
        let fw = fajrAlarmOn ? PrayerPlan.fajrSlots(f, now: now, max: 14) : []
        let fe = alarms.filter { PrayerPlan.isOurs($0.key) }.map { PrayerPlan.Existing(id: $0.key, at: $0.value.at, due: PrayerPlan.isDue(fixed: $0.value.at, alerting: $0.value.rangAt != nil, now: now)) }
        let fd = PrayerPlan.reconcile(existing: fe, wanted: fw, keepDue: fajrAlarmOn)
        for id in fd.cancel { alarms[id] = nil }
        for s in fd.add { if let id = PrayerPlan.alarmID(day: s.day) { alarms[id] = AlarmK(at: s.at, prayer: "fajr", day: s.day, fajrAlarm: true) } }
    }

    func change(_ c: Core.Change, wanted: [Core.Item] = []) {
        for id in c.remove { pending[id] = nil }
        let w = Dictionary(wanted.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        for a in c.add {
            guard var it = a.wanted ? w[a.id] : pending[a.id]?.item else { violations.append("add without source \(a.id)"); continue }
            if a.at <= now + Core.marginMs { violations.append("added at or before now + 5 s: \(a.id) at \(a.at) now \(now)") }
            if !a.wanted && it.version < Core.version { it.fp = "migrated" }
            it.at = a.at
            it.version = Core.version
            it.legacyAt = nil
            if Core.follows(it) { it.audible = a.audible }
            pending[a.id] = Req(item: it, fire: a.at, addedAt: now, interval: nil)
            Core.planned(&log, id: a.id, kind: it.kind, day: meta(a.id).map { dateOf($0.day) }, at: a.at, audible: it.audible, now: now)
        }
    }

    // AlertPlanner.syncNow, or build 41's syncNotifications
    func sync() {
        if old { oldSync(); return }
        change(Core.sync(pending: items(), alarms: alarmTimes(), keep: false, now: now))
    }

    /// build 41 (AdhanAlarm.swift:226-243 at c2cf4b0fa): the time read as «now + interval», re-added with that wait.
    func oldSync() {
        let alarms = alarmTimes() ?? []
        for (id, r) in pending {
            guard Core.follows(r.item) else { continue }
            let at = r.interval.map { now + $0 } ?? r.fire // nextTriggerDate()
            let alarmed = alarms.contains { abs($0 - at / 1000) < 90 }
            if alarmed == !r.item.audible { continue }
            let wait = at - now
            guard wait > 1000 else { continue }
            var it = r.item
            it.audible = !alarmed
            pending[id] = Req(item: it, fire: now + wait, addedAt: now, interval: wait)
        }
    }

    /// The page: on the iPhone since build 42, the alarms first (configure → renew + sync), then the whole set (apply).
    /// Build 41: every pending cancelled, the plan added as intervals from now (a past one at once), then the alarms.
    func pageOpens() {
        let wanted = pagePlan(now: now, city: city)
        if old {
            pending = [:]
            for w in wanted {
                var it = w
                it.version = 0
                it.legacyAt = w.at
                it.at = nil
                let interval = max(0, w.at! - now)
                pending[w.id] = Req(item: it, fire: now + interval, addedAt: now, interval: interval)
            }
            renewAlarms()
            sync()
            return
        }
        renewAlarms()
        sync()
        change(Core.apply(wanted: wanted, pending: items(), alarms: alarmTimes(), keep: false, now: now), wanted: wanted)
    }

    /// MuslimBackground.refresh: the Fajr alarm's renewal and the adhan's, each ending with the sync.
    func background() {
        renewAlarms()
        sync()
    }

    /// Run the world to `t`: notifications fire, alarms ring, each alarm stopped 20 s after it rings (its stop intent
    /// renews and syncs at that moment).
    func run(to t: Double) {
        while true {
            let nextFire = pending.values.map(\.fire).min() ?? .infinity
            let nextRing = alarms.values.filter { $0.rangAt == nil }.map(\.at).min() ?? .infinity
            let nextStop = alarms.values.compactMap { $0.rangAt.map { $0 + 20 * S } }.min() ?? .infinity
            let n = min(nextFire, nextRing, nextStop)
            guard n <= t else { break }
            now = max(now, n)
            if n == nextFire, let (id, r) = pending.first(where: { $0.value.fire == n }) {
                pending[id] = nil
                let m = meta(id)!
                events.append(Ev(id: id, kind: m.kind, day: m.day, fired: n, audible: r.item.audible, source: "notification"))
                Core.delivered(&log, id: id, at: r.item.at, when: n, via: "fake")
            } else if n == nextRing, let (id, a) = alarms.first(where: { $0.value.rangAt == nil && $0.value.at == n }) {
                alarms[id]!.rangAt = n
                let d = a.day.filter(\.isNumber)
                let f = DateFormatter()
                f.locale = Locale(identifier: "en_US_POSIX")
                f.timeZone = TimeZone(identifier: "UTC")
                f.dateFormat = "yyyyMMdd"
                let day = Int((f.date(from: d)!.timeIntervalSince1970 / 86_400).rounded())
                events.append(Ev(id: id.uuidString, kind: a.prayer, day: day, fired: n, audible: true, source: a.fajrAlarm ? "fajrAlarm" : "alarm"))
            } else if let (id, _) = alarms.first(where: { $0.value.rangAt.map { $0 + 20 * S } == n }) {
                alarms[id] = nil
                background() // the stop intent: the alarms renewed, then the sync
            } else {
                break
            }
        }
        now = t
    }
}

// MARK: - Commands

let args = CommandLine.arguments
switch args[1] {
case "drift":
    var rows: [[String: Any]] = []
    for alarmKit in [true, false] {
        let s = Sim(now: T0)
        s.alarmKit = alarmKit
        s.pageOpens()
        let plannedAt = Dictionary(s.pending.map { ($0.key, $0.value.item.at!) }, uniquingKeysWith: { a, _ in a })
        var maxDrift = 0.0
        var audibleBesideAlarm = 0
        var silentWithoutAlarm = 0
        for off in [67 * M, 6 * H, 24 * H] {
            s.run(to: T0 + off)
            s.sync()
            for (id, r) in s.pending {
                if let p = plannedAt[id] { maxDrift = max(maxDrift, abs(r.fire - p), abs(r.item.at! - p)) }
                guard Core.follows(r.item) else { continue }
                let alarmed = Core.alarmed(r.item.at!, alarms: s.alarmTimes()!, keep: false)
                if alarmed && r.item.audible { audibleBesideAlarm += 1 }
                if !alarmed && !r.item.audible { silentWithoutAlarm += 1 }
            }
        }
        rows.append(["alarmKit": alarmKit, "maxDriftMs": maxDrift, "audibleBesideAlarm": audibleBesideAlarm, "silentWithoutAlarm": silentWithoutAlarm,
                     "silentNow": s.pending.values.filter { Core.follows($0.item) && !$0.item.audible }.count, "pending": s.pending.count, "violations": s.violations])
    }
    out(rows)

case "legacy":
    let now = T0
    let p: [Core.Item] = [
        Core.Item(id: "100", at: nil, legacyAt: now + 2 * H, version: 0, kind: "fajr", clip: "c.caf", audible: true, fp: ""),
        Core.Item(id: "101", at: nil, legacyAt: now + 3 * H, version: 0, kind: "dhuhr", clip: "c.caf", audible: true, fp: ""),
        Core.Item(id: "102", at: nil, legacyAt: now - 10 * M, version: 0, kind: "asr", clip: "c.caf", audible: true, fp: ""),
        Core.Item(id: "103", at: nil, legacyAt: nil, version: 0, kind: "maghrib", clip: "c.caf", audible: true, fp: ""),
        Core.Item(id: "104", at: nil, legacyAt: now + 4 * H, version: 0, kind: "iqIsha", clip: nil, audible: true, fp: ""),
        Core.Item(id: "105", at: nil, legacyAt: now + 3 * S, version: 0, kind: "isha", clip: "c.caf", audible: true, fp: ""),
        Core.Item(id: "muslim.snooze.2026-12-07.dhuhr", at: nil, legacyAt: now - H, version: 0, kind: "dhuhr", clip: "c.caf", audible: true, fp: ""),
        Core.Item(id: "muslim-adhan-test", at: nil, legacyAt: nil, version: 0, kind: "test", clip: nil, audible: true, fp: ""),
    ]
    // an alarm at 101's time
    let c = Core.sync(pending: p, alarms: [(now + 3 * H) / 1000], keep: false, now: now)
    // and the page's first plan after it: the old ones not wanted go
    let a = Core.apply(wanted: [Core.Item(id: "101", at: now + 3 * H, version: 2, kind: "dhuhr", clip: "c.caf", audible: true, fp: "x")], pending: p, alarms: [(now + 3 * H) / 1000], keep: false, now: now)
    out(["sync": ["remove": c.remove.sorted(), "add": c.add.map { ["id": $0.id, "at": $0.at - now, "audible": $0.audible] }, "migrated": c.migrated],
         "apply": ["remove": a.remove.sorted(), "add": a.add.map { ["id": $0.id, "audible": $0.audible] }, "migrated": a.migrated]])

case "idempotent":
    let s = Sim(now: T0)
    s.pageOpens()
    let first = s.pending.count
    let wanted = pagePlan(now: s.now, city: 0)
    let again = Core.apply(wanted: wanted, pending: s.items(), alarms: s.alarmTimes(), keep: false, now: s.now)
    // five more opens a minute apart: nothing changes
    var changes = 0
    for i in 1...5 {
        s.run(to: T0 + Double(i) * M)
        let w = pagePlan(now: s.now, city: 0)
        let c = Core.apply(wanted: w, pending: s.items(), alarms: s.alarmTimes(), keep: false, now: s.now)
        changes += c.add.count + c.remove.count
        s.change(c, wanted: w)
    }
    // a new city: every time moves, the same ids
    s.city = 1
    let w2 = pagePlan(now: s.now, city: 1)
    let moved = Core.apply(wanted: w2, pending: s.items(), alarms: s.alarmTimes(), keep: false, now: s.now)
    // the margin: at now + 5 s exactly is dropped, now + 5.001 s is added, a past one is dropped
    let m = Core.apply(wanted: [
        Core.Item(id: "1", at: T0 + 5000, version: 2, kind: "fajr", clip: "c", audible: true, fp: "a"),
        Core.Item(id: "2", at: T0 + 5001, version: 2, kind: "fajr", clip: "c", audible: true, fp: "a"),
        Core.Item(id: "3", at: T0 - 60_000, version: 2, kind: "iqFajr", clip: nil, audible: true, fp: "a"),
    ], pending: [], alarms: [], keep: false, now: T0)
    // duplicate ids in the wanted set: the first only
    let dup = Core.apply(wanted: [
        Core.Item(id: "7", at: T0 + H, version: 2, kind: "dhuhr", clip: "c", audible: true, fp: "a"),
        Core.Item(id: "7", at: T0 + 2 * H, version: 2, kind: "dhuhr", clip: "c", audible: true, fp: "b"),
    ], pending: [], alarms: [], keep: false, now: T0)
    out(["first": first, "again": ["add": again.add.count, "remove": again.remove.count, "kept": again.kept], "changes": changes,
         "moved": ["add": moved.add.count, "remove": moved.remove.count, "kept": moved.kept, "wanted": w2.count],
         "margin": ["added": m.add.map(\.id), "dropped": m.dropped.sorted()], "dup": dup.add.map { ["id": $0.id, "at": $0.at - T0] }, "violations": s.violations])

case "reopen10":
    var rows: [[String: Any]] = []
    for variant in ["alarms", "ios25", "fajrAlarm"] {
        let s = Sim(now: T0)
        s.alarmKit = variant != "ios25"
        s.fajrAlarmOn = variant == "fajrAlarm"
        s.old = args.count > 2 && args[2] == "1" // build 41's page and sync, to see the harness catch it
        s.pageOpens()
        // what is pending, to the request (its time, when it was added, its sound, its fingerprint), and the alarms
        func snap() -> [String] {
            s.pending.map { "n \($0.key) \(Int($0.value.fire)) \(Int($0.value.addedAt)) \($0.value.item.audible) \($0.value.item.fp) \($0.value.item.version)" }.sorted()
                + s.alarms.map { "a \($0.key) \(Int($0.value.at))" }.sorted()
        }
        let before = snap()
        let events = s.events.count
        var changed: [String] = []
        for i in 1...10 { s.pageOpens(); if snap() != before { changed.append("open \(i)") } }
        for i in 1...10 { s.sync(); if snap() != before { changed.append("sync \(i)") } }
        for i in 1...10 { s.background(); if snap() != before { changed.append("background \(i)") } }
        // ten minutes, an open and a refresh each minute: nothing falls due in them (15:00–15:10 in Riyadh)
        for i in 1...10 {
            s.run(to: T0 + Double(i) * M)
            s.pageOpens()
            s.background()
            if snap() != before { changed.append("minute \(i)") }
        }
        rows.append(["variant": variant, "pending": before.filter { $0.hasPrefix("n ") }.count, "alarms": before.filter { $0.hasPrefix("a ") }.count,
                     "changed": changed, "fired": s.events.count - events, "violations": s.violations])
    }
    out(rows)

case "late":
    var l = Core.Log()
    Core.planned(&l, id: "1", kind: "fajr", day: "2026-12-08", at: T0 + H, audible: true, now: T0)
    Core.planned(&l, id: "2", kind: "dhuhr", day: "2026-12-08", at: T0 + 2 * H, audible: true, now: T0)
    Core.planned(&l, id: "3", kind: "asr", day: "2026-12-08", at: T0 + 3 * H, audible: true, now: T0)
    Core.planned(&l, id: "4", kind: "maghrib", day: "2026-12-08", at: T0 + 4 * H, audible: true, now: T0)
    Core.planned(&l, id: "U", kind: "isha", day: "2026-12-08", type: "alarm", at: T0 + 5 * H, audible: true, now: T0)
    Core.delivered(&l, id: "1", at: T0 + H, when: T0 + H + 400, via: "willPresent")
    Core.delivered(&l, id: "2", at: T0 + 2 * H, when: T0 + 2 * H + 120_000, via: "delivered-list") // two minutes exactly: not late
    Core.delivered(&l, id: "3", at: T0 + 3 * H, when: T0 + 3 * H + 121_000, via: "didReceive") // late
    Core.alerting(&l, id: "U", when: T0 + 5 * H + 600_000) // an alarm seen alerting late by the app: not a delivery time
    let none = Core.late(Core.Log())
    let r = Core.late(l)
    out(["count": r.count, "maxMs": r.maxMs, "empty": ["count": none.count, "maxMs": none.maxMs], "lateMs": Core.lateMs])

case "unreadable":
    let s = Sim(now: T0)
    s.pageOpens()
    let before = s.pending.mapValues(\.item.audible)
    s.alarms = [:] // AlarmKit lost every alarm…
    s.unreadable = true // …but cannot be read: nothing changes
    let c = Core.sync(pending: s.items(), alarms: s.alarmTimes(), keep: false, now: s.now)
    let w = pagePlan(now: s.now, city: 0)
    let a = Core.apply(wanted: w, pending: s.items(), alarms: nil, keep: false, now: s.now)
    s.change(a, wanted: w)
    let changed = s.pending.filter { before[$0.key] != $0.value.item.audible }.count
    s.unreadable = false // readable again, and really gone: the sounds come back
    let back = Core.sync(pending: s.items(), alarms: s.alarmTimes(), keep: false, now: s.now)
    // keepSound (the person heard AlarmKit's own tone): the notification keeps the muezzin beside the alarm
    let keep = Core.audible(Core.Item(id: "9", at: T0 + H, version: 2, kind: "asr", clip: "c", audible: true, fp: ""), at: T0 + H, alarms: [(T0 + H) / 1000], keep: true)
    out(["syncChanges": c.add.count + c.remove.count, "applyChangedSound": changed, "silentBefore": before.values.filter { !$0 }.count,
         "restoredAfter": back.restored, "keepSoundAudible": keep])

case "components":
    var bad: [Double] = []
    for at in [T0, T0 + 1, T0 + 499, T0 + 86_400_000 * 100 + 37_000, 1_798_761_600_000.0 /* 2027-01-01T00:00Z */, 1_806_105_600_000.0 /* 2027-03-27, a DST night elsewhere */] {
        let c = Core.components(at)
        if c.timeZone?.secondsFromGMT() != 0 || abs((Core.date(c) ?? 0) - (at / 1000).rounded() * 1000) > 0.5 { bad.append(at) }
    }
    out(["bad": bad])

case "log":
    var l = Core.Log()
    Core.planned(&l, id: "11", kind: "fajr", day: "2026-12-08", at: T0 + H, audible: false, now: T0)
    Core.planned(&l, id: "11", kind: "fajr", day: "2026-12-08", at: T0 + H, audible: false, now: T0 + M) // a second plan, same alert
    Core.planned(&l, id: "UUID-1", kind: "fajr", day: "2026-12-08", type: "alarm", at: T0 + H, audible: true, now: T0)
    Core.planned(&l, id: "12", kind: "dhuhr", day: "2026-12-08", at: T0 + 2 * H, audible: true, now: T0)
    Core.planned(&l, id: "13", kind: "asr", day: "2026-12-08", at: T0 + 5 * H, audible: true, now: T0)
    Core.delivered(&l, id: "11", at: T0 + H, when: T0 + H + 400, via: "willPresent")
    Core.delivered(&l, id: "11", at: T0 + H, when: T0 + H + 9000, via: "delivered-list") // the first answer stays
    Core.alerting(&l, id: "UUID-1", when: T0 + H + 2000)
    Core.gone(&l, id: "UUID-1", when: T0 + H + 30_000)
    Core.event(&l, "apply wanted=3", now: T0)
    var old = l
    Core.planned(&old, id: "1", kind: "isha", day: "2026-11-20", at: T0 - 8 * 86_400_000, audible: true, now: T0 - 8 * 86_400_000)
    Core.prune(&old, now: T0)
    let text = Core.text(l, now: T0 + 3 * H, zone: TimeZone(identifier: "Asia/Riyadh")!)
    out(["records": l.records.count, "first": ["scheduledAt": l.records[0].scheduledAt - T0, "deliveredAt": (l.records[0].deliveredAt ?? 0) - T0, "via": l.records[0].deliveredVia ?? ""],
         "pruned": old.records.count, "text": text])

case "sim":
    let variant = args[2]
    let useOld = args.count > 3 && args[3] == "1"
    let s = Sim(now: T0 - 3 * H)
    s.alarmKit = variant != "ios25"
    s.fajrAlarmOn = variant == "fajrAlarm"
    // Build 41 on the phone before the update: a plan three hours before, an alarm stopped 67 minutes after it.
    s.old = true
    s.pageOpens()
    s.run(to: T0 - 3 * H + 67 * M)
    s.sync()
    s.run(to: T0)
    let legacyLate = s.pending.values.filter { r in r.item.legacyAt.map { abs(r.fire - $0) > 1000 } ?? false }.count
    // The update: build 42 (or, to see the harness catch it, 41 again)
    s.old = useOld
    let firstUpdated = s.events.count
    s.sync() // the launch (MuslimBackground.register: AlertPlanner.sync("launch"))
    s.run(to: T0 + 2 * S)
    s.pageOpens()
    // 72 hours: the background refresh every six hours, the app opened, a city change, AlarmKit unreadable once
    var ops: [(Double, String)] = []
    for h in stride(from: 1.0, to: 72.0, by: 6.0) { ops.append((T0 + h * H, "background")) }
    for h in [5.0, 13.0, 26.0, 50.0, 60.0, 70.5] { ops.append((T0 + h * H + 17 * S, "open")) }
    ops.append((T0 + 67 * M, "background"))
    ops.append((T0 + 30 * H + 3 * M, "city"))
    ops.append((T0 + 40 * H, "unreadable"))
    ops.append((T0 + 40 * H + M, "background"))
    ops.append((T0 + 40 * H + 10 * M, "readable"))
    for (t, op) in ops.sorted(by: { $0.0 < $1.0 }) {
        s.run(to: t)
        switch op {
        case "background": s.background()
        case "open": s.pageOpens()
        case "city": s.city = 1; s.pageOpens()
        case "unreadable": s.unreadable = true
        case "readable": s.unreadable = false
        default: break
        }
    }
    let end = T0 + 72 * H
    s.run(to: end)
    // What should have rung: every prayer between the update and the end, at the time of the city in effect then.
    let cityChange = T0 + 30 * H + 3 * M
    var failures: [String] = []
    var prayers = 0
    var counts: [Int: Int] = [:]
    let after = Array(s.events[firstUpdated...])
    for d in dayNumber(T0 - H)...dayNumber(end) {
        for p in FIVE {
            let a0 = timeOf(d, p, city: 0), a1 = timeOf(d, p, city: 1)
            let t = a1 > cityChange && a0 > cityChange ? a1 : a0 <= cityChange ? a0 : a1
            guard t > T0 + 2 * S, t <= end - M else { continue }
            prayers += 1
            let audible = after.filter { $0.kind == p && $0.day == d && $0.audible }
            counts[audible.count, default: 0] += 1
            if audible.count != 1 { failures.append("\(dateOf(d)) \(p): \(audible.count) audible (\(audible.map { "\($0.source)@\(Int(($0.fired - t) / 1000))s" }.joined(separator: ",")))") }
            for e in audible where abs(e.fired - t) > 1000 { failures.append("\(dateOf(d)) \(p): \(e.source) at \(Int((e.fired - t) / 1000))s from its time") }
        }
    }
    // Every alert after the update (any kind, sounding or not) at its own time ±1 s, and none for a time before it.
    var late = 0
    var stale = 0
    var maxLateMs = 0.0
    for e in after {
        let m = Meta(day: e.day, kind: e.kind)
        let want = e.fired > cityChange ? truth(m, city: 1) : truth(m, city: 0)
        let want0 = truth(m, city: 0)
        maxLateMs = max(maxLateMs, min(e.fired - want, e.fired - want0))
        if abs(e.fired - want) > 1000 && abs(e.fired - want0) > 1000 { late += 1; if failures.count < 40 { failures.append("\(e.kind) \(dateOf(e.day)) \(e.source) off by \(Int((e.fired - want) / 1000))s") } }
        if want0 < T0 - S && e.fired > T0 + S { stale += 1 }
    }
    out(["variant": variant, "old": useOld, "prayers": prayers, "counts": counts.map { ["audible": $0.key, "prayers": $0.value] }.sorted { ($0["audible"] as! Int) < ($1["audible"] as! Int) },
         "failures": Array(failures.prefix(40)), "late": late, "stale": stale, "maxLateMs": maxLateMs, "legacyLateBeforeUpdate": legacyLate,
         "events": after.count, "violations": Array(s.violations.prefix(10)), "pendingAtEnd": s.pending.count])

default:
    print("unknown command")
    exit(2)
}
