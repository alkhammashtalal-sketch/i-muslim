import Capacitor
import CryptoKit
import Foundation
import UserNotifications
#if canImport(AlarmKit)
import AlarmKit
#endif

// The app's pending notifications on the iPhone, from the page's plan to the system and back (Talal 7 Dec: the Fajr
// adhan 67 minutes late and twice in build 41; relay/w1/topics/adhan.md (د), the coordinator's review of 11:10). The
// rules are AlertPlanCore.swift; here are the system's calls:
//   - AlertPlanPlugin.apply: the page's whole plan (web/src/native/notify.ts reschedule), added with absolute dates
//     (UNCalendarNotificationTrigger in UTC), each one's time `extra.at` (ms), compared with what is pending;
//   - AlertPlanner.syncNow: no new plan, the prayers' entries follow AlarmKit (silent beside an alarm of ours), the
//     older version's requests migrated; run after every renewal of the alarms, at every open and launch;
//   - AlertSerial: one line for all of it (the page, the background refresh, an alarm's stop, «جرّب الآن», the
//     ten-minute reminder), so no two of them read and write the pending set at once;
//   - AlertLogStore: the log «فحص الأذان» copies (point 7), on the device only.
// The @capacitor/local-notifications plugin still answers the page's checkPermissions and getPending (it reads the
// same userInfo: cap_extra, cap_schedule) and still routes a tap to the page; on the iPhone it no longer schedules.

/// Point 3: everything that changes the pending notifications or the prayers' alarms waits for the one before.
@MainActor
enum AlertSerial {
    private static var tail: Task<Void, Never>?

    static func run<T: Sendable>(_ op: @escaping @MainActor () async -> T) async -> T {
        let before = tail
        let mine = Task { @MainActor () -> T in
            _ = await before?.value
            return await op()
        }
        tail = Task { @MainActor in _ = await mine.value }
        return await mine.value
    }
}

/// The log of point 7, a file in Application Support (never backed up to a server by the app, never sent): seven days.
enum AlertLogStore {
    private static let lock = NSLock()

    static var url: URL? {
        guard let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first else { return nil }
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("muslim-alert-log.json")
    }

    static func load() -> AlertPlanCore.Log {
        guard let u = url, let d = try? Data(contentsOf: u), let l = try? JSONDecoder().decode(AlertPlanCore.Log.self, from: d) else { return .init() }
        return l
    }

    static func edit(_ f: (inout AlertPlanCore.Log, Double) -> Void) {
        lock.lock()
        defer { lock.unlock() }
        let now = Date().timeIntervalSince1970 * 1000
        var log = load()
        f(&log, now)
        AlertPlanCore.prune(&log, now: now)
        if let u = url, let d = try? JSONEncoder().encode(log) { try? d.write(to: u, options: .atomic) }
    }

    static func text() -> (text: String, count: Int) {
        lock.lock()
        defer { lock.unlock() }
        let log = load()
        return (AlertPlanCore.text(log, now: Date().timeIntervalSince1970 * 1000), log.records.count)
    }

    /// «فحص الأذان»'s warning (release safety (ج)4): how many alerts arrived more than two minutes late, and the worst.
    static func late() -> (count: Int, maxMs: Double) {
        lock.lock()
        defer { lock.unlock() }
        return AlertPlanCore.late(load())
    }

    static func event(_ what: String) {
        edit { log, now in AlertPlanCore.event(&log, what, now: now) }
        NSLog("[adhan] %@", what)
    }

    /// The system says it delivered `n` (UNNotification.date is its delivery date).
    static func delivered(_ n: UNNotification, via: String) {
        let id = n.request.identifier
        guard AlertPlanCore.managed(id) else { return }
        let at = AlertPlanner.number((n.request.content.userInfo["cap_extra"] as? [String: Any])?["at"])
        edit { log, _ in AlertPlanCore.delivered(&log, id: id, at: at, when: n.date.timeIntervalSince1970 * 1000, via: via) }
    }
}

enum AlertPlanner {
    static var center: UNUserNotificationCenter { UNUserNotificationCenter.current() }
    static let versionKey = "muslim.alerts.plan"

    static func number(_ v: Any?) -> Double? {
        if let n = v as? NSNumber { return n.doubleValue }
        if let d = v as? Double { return d }
        if let i = v as? Int { return Double(i) }
        return nil
    }

    private static let iso: ISO8601DateFormatter = ISO8601DateFormatter()
    private static let isoFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    /// A pending request as the rules see it. Its time is `extra.at` and nothing else (no trigger is read).
    static func item(_ r: UNNotificationRequest) -> AlertPlanCore.Item {
        let u = r.content.userInfo
        let extra = u["cap_extra"] as? [String: Any] ?? [:]
        var legacy: Double?
        if let s = u["cap_schedule"] as? [String: Any] {
            if let d = s["at"] as? Date { legacy = d.timeIntervalSince1970 * 1000 }
            else if let str = s["at"] as? String, let d = iso.date(from: str) ?? isoFraction.date(from: str) { legacy = d.timeIntervalSince1970 * 1000 }
        }
        return AlertPlanCore.Item(id: r.identifier, at: number(extra["at"]), legacyAt: legacy, version: number(u["muslim_plan"]).map { Int($0) } ?? 0,
                                  kind: extra["kind"] as? String ?? "", clip: extra["clip"] as? String, audible: r.content.sound != nil,
                                  fp: u["muslim_fp"] as? String ?? "")
    }

    /// What the page wants, made into the system's content once (its sound as the page chose it).
    struct Wanted {
        var item: AlertPlanCore.Item
        var content: UNMutableNotificationContent
        var sound: String
        var day: String?
    }

    /// Property-list values only (the system refuses others in userInfo).
    static func plist(_ v: Any) -> Any? {
        switch v {
        case is NSNull: return nil
        case let d as [String: Any]: return d.compactMapValues(plist)
        case let a as [Any]: return a.compactMap(plist)
        case is String, is NSNumber, is Date, is Data, is Bool, is Int, is Double: return v
        default: return nil
        }
    }

    /// Everything a request holds but its sound decision; equal fingerprints mean nothing to change (point 2).
    static func fingerprint(_ parts: [String], extra: [String: Any]) -> String {
        var e = extra
        e.removeValue(forKey: "alarm")
        // isValidJSONObject first: JSONSerialization raises (not throws) on a value it cannot write
        let json = JSONSerialization.isValidJSONObject(e) ? (try? JSONSerialization.data(withJSONObject: e, options: [.sortedKeys])).flatMap { String(data: $0, encoding: .utf8) } ?? "" : "\(e.keys.sorted())"
        let digest = SHA256.hash(data: Data((parts + [json]).joined(separator: "\u{1F}").utf8))
        return digest.prefix(12).map { String(format: "%02x", $0) }.joined()
    }

    /// One notification of the page (the same fields notify.ts gives the plugin), or nil without its id or `extra.at`.
    static func wanted(_ n: JSObject) -> Wanted? {
        guard let idNum = number(n["id"]), idNum >= 0, idNum == idNum.rounded(), let extraIn = n["extra"] as? JSObject,
              let at = number(extraIn["at"]) else { return nil }
        let id = String(Int(idNum))
        let c = UNMutableNotificationContent()
        c.title = n["title"] as? String ?? ""
        c.body = n["body"] as? String ?? ""
        if let cat = n["actionTypeId"] as? String { c.categoryIdentifier = cat }
        if let th = n["threadIdentifier"] as? String { c.threadIdentifier = th }
        let level = n["interruptionLevel"] as? String ?? ""
        if #available(iOS 15.0, *) {
            switch level {
            case "active": c.interruptionLevel = .active
            case "passive": c.interruptionLevel = .passive
            case "timeSensitive": c.interruptionLevel = .timeSensitive
            default: break // never the critical level (add-on 0072-add163 §٣.2): the page never asks for it
            }
        }
        // A bare file name, as the plugin gives it (its www/public search finds nothing: no sound sits at the web
        // assets' root, worker/test/adhan-fix-1207.test.ts); empty: no sound at all, as the plugin does.
        let sound = n["sound"] as? String ?? ""
        if !sound.isEmpty { c.sound = UNNotificationSound(named: UNNotificationSoundName(sound)) }
        var extra = (plist(extraIn) as? [String: Any]) ?? [:]
        extra["at"] = at
        let fp = fingerprint([c.title, c.body, sound, c.categoryIdentifier, c.threadIdentifier, level, String(Int(at))], extra: extra)
        c.userInfo = ["cap_extra": extra, "cap_schedule": ["at": Date(timeIntervalSince1970: at / 1000)], "muslim_plan": AlertPlanCore.version, "muslim_fp": fp]
        let item = AlertPlanCore.Item(id: id, at: at, version: AlertPlanCore.version, kind: extra["kind"] as? String ?? "", clip: extra["clip"] as? String,
                                      audible: c.sound != nil, fp: fp)
        return Wanted(item: item, content: c, sound: sound, day: extra["day"] as? String)
    }

    /// The request itself: an absolute date, never an interval (point 1). `audible` decides a prayer entry's sound: its
    /// clip, or none beside an alarm (point 5), marked in `extra.alarm` for the log and «فحص الأذان».
    static func request(id: String, content: UNNotificationContent, at: Double, audible: Bool, follows: Bool, clip: String?) -> UNNotificationRequest {
        let c = (content.mutableCopy() as? UNMutableNotificationContent) ?? UNMutableNotificationContent()
        var u = c.userInfo
        var extra = u["cap_extra"] as? [String: Any] ?? [:]
        extra["at"] = at
        if follows {
            extra["alarm"] = !audible
            c.sound = audible ? clip.map { UNNotificationSound(named: UNNotificationSoundName($0)) } : nil
        }
        u["cap_extra"] = extra
        u["cap_schedule"] = ["at": Date(timeIntervalSince1970: at / 1000)]
        u["muslim_plan"] = AlertPlanCore.version
        c.userInfo = u
        return UNNotificationRequest(identifier: id, content: c, trigger: UNCalendarNotificationTrigger(dateMatching: AlertPlanCore.components(at), repeats: false))
    }

    /// AlarmKit's alarms that ring a prayer (the adhan's and «منبّه الفجر»): their dates (seconds); [] before iOS 26 or
    /// without the permission; nil when AlarmKit could not be read (then no sound is changed). Also the ids listed and
    /// those alerting now, for the log.
    static func alarms() -> (times: [Double]?, listed: Set<String>, alerting: [String]) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            guard AlarmManager.shared.authorizationState == .authorized else { return ([], [], []) }
            guard let all = try? AlarmManager.shared.alarms else { return (nil, [], []) }
            let ours = all.filter { PrayerPlan.isAdhan($0.id) || PrayerPlan.isOurs($0.id) }
            let times = ours.compactMap { a -> Double? in
                if case .fixed(let d)? = a.schedule { return d.timeIntervalSince1970 }
                return nil
            }
            return (times, Set(ours.map(\.id.uuidString)), ours.filter { $0.state == .alerting }.map(\.id.uuidString))
        }
        #endif
        return ([], [], [])
    }

    static var keepSound: Bool { AdhanAlarmConfig.load().keepSound == true }

    struct Stats: Sendable {
        var added = 0
        var removed = 0
        var kept = 0
        var dropped = 0
        var migrated = 0
        var silenced = 0
        var restored = 0
    }

    /// The page's plan. Call through AlertSerial only.
    @MainActor
    static func applyNow(_ list: [Wanted], now: Date = Date()) async -> Stats {
        let nowMs = now.timeIntervalSince1970 * 1000
        let pending = await center.pendingNotificationRequests()
        let a = alarms()
        let ch = AlertPlanCore.apply(wanted: list.map(\.item), pending: pending.map(item), alarms: a.times, keep: keepSound, now: nowMs)
        if !ch.remove.isEmpty { center.removePendingNotificationRequests(withIdentifiers: ch.remove) }
        let byId = Dictionary(list.map { ($0.item.id, $0) }, uniquingKeysWith: { x, _ in x })
        var added: [(AlertPlanCore.Add, String, String?)] = []
        for add in ch.add {
            guard let w = byId[add.id] else { continue }
            let follows = AlertPlanCore.follows(w.item)
            do {
                try await center.add(request(id: add.id, content: w.content, at: add.at, audible: add.audible, follows: follows, clip: w.item.clip))
                added.append((add, w.item.kind, w.day))
            } catch {
                AlertLogStore.event("apply add failed id=\(add.id) \(error)")
            }
        }
        logPlanned(added)
        if ch.migrated > 0 || UserDefaults.standard.integer(forKey: versionKey) != AlertPlanCore.version {
            UserDefaults.standard.set(AlertPlanCore.version, forKey: versionKey)
        }
        AlertLogStore.event("apply wanted=\(list.count) added=\(added.count) removed=\(ch.remove.count) kept=\(ch.kept) dropped=\(ch.dropped.count) migrated=\(ch.migrated) silenced=\(ch.silenced) alarms=\(a.times.map { String($0.count) } ?? "unreadable") keepSound=\(keepSound)")
        await observe(a, now: nowMs)
        return Stats(added: added.count, removed: ch.remove.count, kept: ch.kept, dropped: ch.dropped.count, migrated: ch.migrated, silenced: ch.silenced)
    }

    /// No new plan: the prayers' entries follow AlarmKit; the older version's requests migrated. Call through AlertSerial
    /// only (AdhanAlarmScheduler.renew and FajrAlarmScheduler.renew call it at their end; `sync` otherwise).
    @MainActor @discardableResult
    static func syncNow(_ reason: String, now: Date = Date()) async -> Stats {
        let nowMs = now.timeIntervalSince1970 * 1000
        let pending = await center.pendingNotificationRequests()
        let a = alarms()
        let ch = AlertPlanCore.sync(pending: pending.map(item), alarms: a.times, keep: keepSound, now: nowMs)
        if !ch.remove.isEmpty { center.removePendingNotificationRequests(withIdentifiers: ch.remove) }
        let byId = Dictionary(pending.map { ($0.identifier, $0) }, uniquingKeysWith: { x, _ in x })
        var added: [(AlertPlanCore.Add, String, String?)] = []
        for add in ch.add {
            guard let r = byId[add.id] else { continue }
            let it = item(r)
            let follows = AlertPlanCore.follows(it)
            var content: UNNotificationContent = r.content
            // An older version's request: its fingerprint made now, so the page's next plan finds it the same or not.
            if it.version < AlertPlanCore.version, let m = r.content.mutableCopy() as? UNMutableNotificationContent {
                var u = m.userInfo
                u["muslim_fp"] = "migrated"
                m.userInfo = u
                content = m
            }
            do {
                try await center.add(request(id: add.id, content: content, at: add.at, audible: add.audible, follows: follows, clip: it.clip))
                added.append((add, it.kind, (r.content.userInfo["cap_extra"] as? [String: Any])?["day"] as? String))
            } catch {
                AlertLogStore.event("sync add failed id=\(add.id) \(error)")
            }
        }
        logPlanned(added)
        if ch.migrated > 0 { UserDefaults.standard.set(AlertPlanCore.version, forKey: versionKey) }
        if !ch.isEmpty || ch.migrated > 0 {
            AlertLogStore.event("sync (\(reason)) changed=\(added.count) removed=\(ch.remove.count) silenced=\(ch.silenced) restored=\(ch.restored) migrated=\(ch.migrated) alarms=\(a.times.map { String($0.count) } ?? "unreadable")")
        } else {
            NSLog("[adhan] sync (%@) nothing to change, kept=%ld", reason, ch.kept)
        }
        await observe(a, now: nowMs)
        return Stats(added: added.count, removed: ch.remove.count, kept: ch.kept, migrated: ch.migrated, silenced: ch.silenced, restored: ch.restored)
    }

    /// The fasting alerts by the Hijri offset in force (web/src/native/fasting-moon.ts; SuhoorPlanCore.moonPlan): after the
    /// page's plan, and after each background read of the offset. Call through AlertSerial only.
    /// `later`: the prayers and the suhoor of the days after the plan (web/src/native/later-ios.ts), by the same rule, in the
    /// background refresh and after «صليت» alone: an open has the page's own plan. A prayer's sound follows the alarms.
    @MainActor
    static func moonNow(later: Bool = false, now: Date = Date()) async {
        guard var moon = SuhoorPlanCore.loadMoon(key: later ? SuhoorPlanCore.laterKey : SuhoorPlanCore.moonKey) else { return }
        let saved = SuhoorPlanCore.load()
        let eids = SuhoorPlanCore.currentEids()
        moon.items = moon.items.map { SuhoorPlanCore.moonItem($0, eids, zone: saved?.zone) }
        let global = SuhoorPlanCore.currentGlobal(saved) ?? (later ? 0 : nil)
        let pending = await center.pendingNotificationRequests().map(item)
        let ch = SuhoorPlanCore.moonPlan(moon, pending: pending.map { SuhoorPlanCore.MoonPending(id: $0.id, at: $0.at, kind: $0.kind) }, global: global,
                                         readAt: SuhoorPlanCore.currentGlobalAt(), ramadanOn: SuhoorPlanCore.currentRamadanOn(saved), now: now.timeIntervalSince1970 * 1000,
                                         keep: AlertPlanCore.prayers.union(["sunrise", "suhoor"]), cap: later ? SuhoorPlanCore.laterCap : 64)
        if !ch.remove.isEmpty { center.removePendingNotificationRequests(withIdentifiers: ch.remove) }
        let times = later ? alarms().times : []
        var added: [(AlertPlanCore.Add, String, String?)] = []
        for i in ch.add {
            guard let d = i.json.data(using: .utf8), let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any],
                  let js = JSTypes.coerceDictionaryToJSObject(o), let w = wanted(js), let at = w.item.at else { continue }
            let audible = AlertPlanCore.audible(w.item, at: at, alarms: times, keep: keepSound)
            do {
                try await center.add(request(id: w.item.id, content: w.content, at: at, audible: audible, follows: AlertPlanCore.follows(w.item), clip: w.item.clip))
                added.append((AlertPlanCore.Add(id: w.item.id, at: at, audible: audible, wanted: false), w.item.kind, w.day))
            } catch {
                AlertLogStore.event("moon add failed id=\(i.id) \(error)")
            }
        }
        logPlanned(added)
        if !ch.remove.isEmpty || !added.isEmpty { AlertLogStore.event("\(later ? "later" : "moon") offset=\(global.map(String.init) ?? "none") removed=\(ch.remove.count) added=\(added.count)") }
    }

    /// The page's list (apply's `moon`), its notifications kept as JSON.
    static func moon(_ o: JSObject?) -> SuhoorPlanCore.Moon? {
        guard let o = o, let list = o["items"] as? [Any] else { return nil }
        let items = list.compactMap { v -> SuhoorPlanCore.MoonItem? in
            guard let i = v as? [String: Any], let id = number(i["id"]), let at = number(i["at"]), let kind = i["kind"] as? String, let globals = i["globals"] as? [Any],
                  let n = i["notification"] as? [String: Any], let p = plist(n.filter { $0.key != "schedule" }), JSONSerialization.isValidJSONObject(p),
                  let d = try? JSONSerialization.data(withJSONObject: p, options: [.sortedKeys]), let json = String(data: d, encoding: .utf8) else { return nil }
            return SuhoorPlanCore.MoonItem(id: String(Int(id)), at: at, kind: kind, globals: globals.compactMap { number($0).map { Int($0) } }, needs: number(i["needs"]),
                                           ramadan: (i["ramadan"] as? Bool) == true ? true : nil, json: json)
        }
        return SuhoorPlanCore.Moon(hijriUrl: SuhoorPlanCore.webAddress(o["hijriUrl"] as? String), items: items)
    }

    /// One write of the log for everything just added: its time and when it was scheduled.
    static func logPlanned(_ added: [(AlertPlanCore.Add, String, String?)]) {
        guard !added.isEmpty else { return }
        AlertLogStore.edit { log, t in
            for (a, kind, day) in added { AlertPlanCore.planned(&log, id: a.id, kind: kind, day: day, at: a.at, audible: a.audible, now: t) }
        }
    }

    /// The ten-minute reminder's userInfo (PrayerActions, GoalReminders): the original's, with its own time as `extra.at`
    /// and marked `snooze` (its id is not the plan's, so a plan or a sync never touches it).
    static func snoozeInfo(_ info: [AnyHashable: Any], at: Double) -> [AnyHashable: Any] {
        var u = info
        var extra = u["cap_extra"] as? [String: Any] ?? [:]
        extra["at"] = at
        extra["snooze"] = true
        u["cap_extra"] = extra
        u["muslim_plan"] = AlertPlanCore.version
        return u
    }

    /// The sync on its own line (the launch, the background refresh before iOS 26, the open).
    @MainActor @discardableResult
    static func sync(_ reason: String) async -> Stats {
        await AlertSerial.run { await syncNow(reason) }
    }

    /// What the system can prove after the fact: the delivered list's dates, the alarms alerting now, the alarms due and
    /// no longer listed (rang and stopped).
    @MainActor
    static func observe(_ a: (times: [Double]?, listed: Set<String>, alerting: [String]), now: Double) async {
        let delivered = await center.deliveredNotifications()
        let alarmRecords = a.times == nil ? [] : AlertLogStore.load().records.filter { $0.type == "alarm" && $0.at <= now && $0.stoppedAt == nil }
        AlertLogStore.edit { log, _ in
            for n in delivered where AlertPlanCore.managed(n.request.identifier) {
                let at = number((n.request.content.userInfo["cap_extra"] as? [String: Any])?["at"])
                AlertPlanCore.delivered(&log, id: n.request.identifier, at: at, when: n.date.timeIntervalSince1970 * 1000, via: "delivered-list")
            }
            for id in a.alerting { AlertPlanCore.alerting(&log, id: id, when: now) }
            for r in alarmRecords where !a.listed.contains(r.id) { AlertPlanCore.gone(&log, id: r.id, when: now) }
        }
    }
}

/// The page's side (web/src/native/alert-plan-ios.ts, name «AlertPlan»).
@objc(AlertPlanPlugin)
public class AlertPlanPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AlertPlanPlugin"
    public let jsName = "AlertPlan"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "apply", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "log", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "late", returnType: CAPPluginReturnPromise),
    ]

    /// The page's whole plan: exactly these pending afterwards (and the requests that are not the plan's untouched).
    @objc func apply(_ call: CAPPluginCall) {
        let raw = call.getArray("notifications", JSObject.self) ?? []
        let list = raw.compactMap(AlertPlanner.wanted)
        let refused = raw.count - list.count
        // The fasting alerts that follow the server's Hijri offset (fasting-moon.ts), kept with this plan; the fresher of
        // the page's offset and this side's own read then decides.
        let given = call.getObject("moon")
        let moon = AlertPlanner.moon(given)
        // The days after this plan (later-ios.ts), kept with it in place of the last plan's.
        let later = AlertPlanner.moon(call.getObject("later"))
        Task { @MainActor in
            let s = await AlertSerial.run {
                SuhoorPlanCore.saveMoon(moon)
                SuhoorPlanCore.saveMoon(later, key: SuhoorPlanCore.laterKey)
                if let m = given { SuhoorPlanCore.keepGlobal(AlertPlanner.number(m["global"]).map { Int($0) }, at: AlertPlanner.number(m["globalAt"])) }
                let s = await AlertPlanner.applyNow(list)
                await AlertPlanner.moonNow()
                return s
            }
            if moon != nil || later != nil { MuslimBackground.schedule() }
            if refused > 0 { AlertLogStore.event("apply refused=\(refused) (no id or extra.at)") }
            call.resolve(["added": s.added, "removed": s.removed, "kept": s.kept, "dropped": s.dropped, "migrated": s.migrated, "silenced": s.silenced, "refused": refused])
        }
    }

    /// «انسخ السجل»: the log's text, for the person to paste to us; nothing leaves the phone by itself.
    @objc func log(_ call: CAPPluginCall) {
        Task { @MainActor in
            // the delivered list read now, so the copy says what the system knows at this moment
            await AlertSerial.run { await AlertPlanner.observe(AlertPlanner.alarms(), now: Date().timeIntervalSince1970 * 1000) }
            let t = AlertLogStore.text()
            call.resolve(["text": t.text, "count": t.count])
        }
    }

    /// «فحص الأذان»: the alerts delivered more than two minutes after their time (release safety (ج)4). Only numbers
    /// reach the page; the log stays on the phone.
    @objc func late(_ call: CAPPluginCall) {
        Task { @MainActor in
            await AlertSerial.run { await AlertPlanner.observe(AlertPlanner.alarms(), now: Date().timeIntervalSince1970 * 1000) }
            let l = AlertLogStore.late()
            call.resolve(["count": l.count, "maxSec": Int((l.maxMs / 1000).rounded())])
        }
    }
}
