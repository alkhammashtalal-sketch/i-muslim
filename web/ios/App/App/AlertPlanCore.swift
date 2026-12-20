import Foundation

// The rules of the app's pending notifications on the iPhone (Talal 7 Dec, the Fajr adhan 67 minutes late and twice:
// relay/w1/topics/adhan.md (د) and the coordinator's review of 11:10). Pure Foundation, no UserNotifications and no
// AlarmKit, so worker/test/swift/adhan-fix-1207-main.swift compiles and runs it on the Mac; the system calls are in
// AlertPlan.swift. What was wrong in build 41: AdhanAlarmScheduler.syncNotifications read a request's time from
// UNTimeIntervalNotificationTrigger.nextTriggerDate(), which is «now + interval», and re-added it with that wait, so
// every later sync moved the prayer by the time since the plan and gave it its adhan back beside the alarm.
//   1. No relative time: every request is added with an absolute date (UNCalendarNotificationTrigger in UTC), and the
//      only time ever read back is the one the page gave, `extra.at` (ms). Nothing reads a trigger's next date.
//   2. Idempotent: a request's id is its (day, kind) (web/src/native/bells.ts alertId), and its fingerprint says what
//      it holds; the page's whole wanted set is compared with what is pending, and only what differs is changed.
//   4. Nothing at or before now + 5 s is ever added, on any path.
//   5. A prayer's entry whose minute an AlarmKit alarm of ours rings is silent, with no exception; its sound comes
//      back only when AlarmKit no longer lists that alarm. When AlarmKit cannot be read, no sound is changed.
//   6. A request from before this version (no `muslim_plan`, no `extra.at`: build 41 and older) is rebuilt at the time
//      the page gave it then (the plugin keeps it as `cap_schedule.at`), or removed when that is past or missing; the
//      page's next plan replaces the whole set.
//   7. The log: each alert's time, when it was scheduled, when the system says it was delivered, and «غير قابل للتحقق»
//      for what the system cannot prove (a notification's sound is never reported).

enum AlertPlanCore {
    /// The plan's version, kept in each request's userInfo as `muslim_plan`.
    static let version = 2
    /// Nothing is added for a time at or before now + this (point 4).
    static let marginMs: Double = 5_000
    /// An alarm rings a prayer's entry when their times are this close (seconds), as in build 41.
    static let alarmWindowS: Double = 90
    static let prayers: Set<String> = ["fajr", "dhuhr", "asr", "maghrib", "isha"]
    /// «جرّب الأذان الآن» on Android (notify.ts TEST_ID): never one of the plan's.
    static let androidTestID = "2000000284"
    /// What the system cannot prove, said as it is (Talal's condition 7).
    static let unverifiable = "غير قابل للتحقق"

    /// The page's plan owns the requests whose id is its number (bells.ts alertId, goal-reminders.ts); the others (the
    /// ten-minute reminders «muslim.snooze.…», «جرّب الآن» «muslim-adhan-test») are their own code's.
    static func managed(_ id: String) -> Bool { !id.isEmpty && id.allSatisfy { $0.isASCII && $0.isNumber } && id != androidTestID }

    /// A request as the rules see it, pending in the system or wanted by the page.
    struct Item: Equatable {
        var id: String
        /// ms; `extra.at`, the one time ever read.
        var at: Double?
        /// ms; the plugin's `cap_schedule.at` of a request older than this version (build 41), for its migration.
        var legacyAt: Double? = nil
        var version: Int
        var kind: String
        /// The adhan clip of a prayer's entry (notify.ts `clip`): the sound it rings where no alarm does.
        var clip: String?
        /// It has a sound now (pending), or would by the page's choice (wanted).
        var audible: Bool
        /// Everything it holds but the sound decision (AlertPlan.fingerprint).
        var fp: String
    }

    /// Only a prayer's entry with its adhan clip follows the alarms; every other alert keeps the sound it was given.
    static func follows(_ i: Item) -> Bool { prayers.contains(i.kind) && !(i.clip ?? "").isEmpty }

    /// `alarms`: the fixed dates (seconds) of the AlarmKit alarms of ours that ring a prayer; `keep`: the person heard
    /// AlarmKit's own tone in «جرّب الآن», so the notification keeps the muezzin (add-on 0072-add284).
    static func alarmed(_ atMs: Double, alarms: [Double], keep: Bool) -> Bool {
        !keep && alarms.contains { abs($0 - atMs / 1000) < alarmWindowS }
    }

    /// What a request should sound like now. `alarms == nil`: AlarmKit could not be read, so the sound it has stays.
    static func audible(_ i: Item, at: Double, alarms: [Double]?, keep: Bool, current: Bool? = nil) -> Bool {
        guard follows(i) else { return i.audible }
        guard let a = alarms else { return current ?? i.audible }
        return !alarmed(at, alarms: a, keep: keep)
    }

    struct Add: Equatable {
        var id: String
        var at: Double
        var audible: Bool
        /// From the page's wanted set, or a pending request's own content re-added (sync, migration).
        var wanted: Bool
    }

    struct Change: Equatable {
        var remove: [String] = []
        var add: [Add] = []
        var kept = 0
        /// Wanted, but at or before now + 5 s: never added.
        var dropped: [String] = []
        /// Requests of an older version found (removed or rebuilt).
        var migrated = 0
        var silenced = 0
        var restored = 0
        var isEmpty: Bool { remove.isEmpty && add.isEmpty }
    }

    /// The page's plan: exactly `wanted` pending afterwards (point 2). One the same in every way stays untouched; one
    /// that differs is replaced (same id); one of the plan's not wanted goes, an older version's included (point 6).
    static func apply(wanted: [Item], pending: [Item], alarms: [Double]?, keep: Bool, now: Double) -> Change {
        var c = Change()
        var byId: [String: Item] = [:]
        for p in pending where managed(p.id) { byId[p.id] = p }
        var seen = Set<String>()
        // The ids that stay pending: kept as they are, or replaced under the same id.
        var stays = Set<String>()
        for w in wanted where managed(w.id) {
            guard seen.insert(w.id).inserted else { continue }
            guard let at = w.at, at > now + marginMs else {
                c.dropped.append(w.id)
                // Already pending at that very time, a moment away: it rings on time as it is.
                if let at = w.at, let p = byId[w.id], p.version == version, p.at == at, at > now { stays.insert(w.id) }
                continue
            }
            stays.insert(w.id)
            let p = byId[w.id]
            let current = p.flatMap { $0.version == version && $0.at == at && $0.fp == w.fp ? $0.audible : nil }
            let want = audible(w, at: at, alarms: alarms, keep: keep, current: current)
            if let p = p, p.version == version, p.at == at, p.fp == w.fp, p.audible == want {
                c.kept += 1
                continue
            }
            if follows(w) && !want { c.silenced += 1 }
            c.add.append(Add(id: w.id, at: at, audible: want, wanted: true))
        }
        for p in pending where managed(p.id) {
            if p.version < version { c.migrated += 1 }
            if !stays.contains(p.id) { c.remove.append(p.id) }
        }
        return c
    }

    /// Without a new plan (an alarm stopped, the background refresh, the app opened, «جرّب الآن»): each pending
    /// request stays at its own absolute time; a prayer's entry only changes its sound to follow AlarmKit (point 5),
    /// never its time, and never when it is due within 5 s. An older version's request is rebuilt at the time the page
    /// gave it, or removed when that is past or unknown (point 6).
    static func sync(pending: [Item], alarms: [Double]?, keep: Bool, now: Double) -> Change {
        var c = Change()
        for p in pending where managed(p.id) {
            if p.version < version {
                c.migrated += 1
                if let la = p.legacyAt, la > now + marginMs {
                    let want = audible(p, at: la, alarms: alarms, keep: keep, current: p.audible)
                    c.add.append(Add(id: p.id, at: la, audible: want, wanted: false))
                } else {
                    c.remove.append(p.id)
                }
                continue
            }
            guard let at = p.at, at > now + marginMs else { continue }
            let want = audible(p, at: at, alarms: alarms, keep: keep, current: p.audible)
            if want == p.audible { c.kept += 1; continue }
            if want { c.restored += 1 } else { c.silenced += 1 }
            c.add.append(Add(id: p.id, at: at, audible: want, wanted: false))
        }
        return c
    }

    /// The absolute date of a time in ms, in UTC (a change of the phone's zone does not move it), to the second.
    static func components(_ atMs: Double) -> DateComponents {
        var cal = Calendar(identifier: .gregorian)
        let utc = TimeZone(identifier: "UTC")!
        cal.timeZone = utc
        let d = Date(timeIntervalSince1970: (atMs / 1000).rounded())
        var c = cal.dateComponents([.year, .month, .day, .hour, .minute, .second], from: d)
        c.calendar = cal
        c.timeZone = utc
        return c
    }

    /// The date components above give back exactly this time (ms), for the tests.
    static func date(_ c: DateComponents) -> Double? { c.calendar?.date(from: c).map { $0.timeIntervalSince1970 * 1000 } }

    /// The time (ms) a pending request's absolute trigger names, read from the system's own copy of its components
    /// («الأذان القادم» in «فحص الأذان», Talal 20 Dec): their calendar and zone where the system kept them, else the
    /// phone's own zone, as the system reads components without one (the independent review, condition 2). Never a
    /// trigger's «next date».
    static func fireDate(_ c: DateComponents, current: TimeZone = .current) -> Double? {
        var cal = c.calendar ?? Calendar(identifier: .gregorian)
        cal.timeZone = c.timeZone ?? c.calendar?.timeZone ?? current
        var bare = c
        bare.calendar = nil
        bare.timeZone = nil
        return cal.date(from: bare).map { $0.timeIntervalSince1970 * 1000 }
    }

    // MARK: - The log (point 7)

    struct Record: Codable, Equatable {
        var id: String
        var kind: String
        var day: String?
        /// «notification» or «alarm» (AlarmKit).
        var type: String
        /// ms
        var at: Double
        var scheduledAt: Double
        var audible: Bool
        var deliveredAt: Double?
        var deliveredVia: String?
        var soundAt: Double?
        var soundVia: String?
        var stoppedAt: Double?
    }

    struct Event: Codable, Equatable {
        var t: Double
        var what: String
    }

    struct Log: Codable, Equatable {
        var records: [Record] = []
        var events: [Event] = []
    }

    static let keepMs: Double = 7 * 86_400_000
    static let maxRecords = 1_200
    static let maxEvents = 1_500

    /// An alert was added (or re-added with another sound): one record per (id, time); its first scheduling time stays.
    static func planned(_ log: inout Log, id: String, kind: String, day: String?, type: String = "notification", at: Double, audible: Bool, now: Double) {
        if let i = log.records.lastIndex(where: { $0.id == id && $0.at == at && $0.type == type }) {
            log.records[i].audible = audible
            return
        }
        log.records.append(Record(id: id, kind: kind, day: day, type: type, at: at, scheduledAt: now, audible: audible))
    }

    /// The system says it was delivered at `when` (UNNotification.date): from willPresent, didReceive or the delivered
    /// list. The first answer stays.
    static func delivered(_ log: inout Log, id: String, at: Double?, when: Double, via: String) {
        let match = log.records.lastIndex { r in r.id == id && r.type == "notification" && (at.map { r.at == $0 } ?? (r.at <= when + 60_000)) }
        guard let i = match else { return }
        if log.records[i].deliveredAt == nil {
            log.records[i].deliveredAt = when
            log.records[i].deliveredVia = via
        }
    }

    /// AlarmKit listed this alarm as alerting at `when` (seen only while the app runs).
    static func alerting(_ log: inout Log, id: String, when: Double) {
        guard let i = log.records.lastIndex(where: { $0.id == id && $0.type == "alarm" }), log.records[i].soundAt == nil else { return }
        log.records[i].soundAt = when
        log.records[i].soundVia = "alarmkit-alerting"
    }

    /// An alarm of ours that was due and is no longer listed: rang and stopped (or dismissed) by `when`.
    static func gone(_ log: inout Log, id: String, when: Double) {
        guard let i = log.records.lastIndex(where: { $0.id == id && $0.type == "alarm" }), log.records[i].stoppedAt == nil, log.records[i].at <= when else { return }
        log.records[i].stoppedAt = when
    }

    /// Release safety (ج)4 (Talal 7 Dec 11:29, relay/w1/topics/release-safety.md): an alert the system says it delivered
    /// more than two minutes after its time. «فحص الأذان» warns when there is any; the release gate reads the copied log
    /// by the same rule (scripts/release-gate.mjs).
    static let lateMs: Double = 120_000

    /// The notifications delivered more than `lateMs` after their time, within the log's seven days, and the worst delay.
    static func late(_ log: Log) -> (count: Int, maxMs: Double) {
        var count = 0
        var worst = 0.0
        for r in log.records where r.type == "notification" {
            guard let d = r.deliveredAt else { continue }
            let delay = d - r.at
            if delay > lateMs { count += 1 }
            worst = max(worst, delay)
        }
        return (count, worst)
    }

    static func event(_ log: inout Log, _ what: String, now: Double) {
        log.events.append(Event(t: now, what: what))
    }

    /// Seven days kept, within a size; the newest stay.
    static func prune(_ log: inout Log, now: Double) {
        log.records.removeAll { max($0.at, $0.scheduledAt) < now - keepMs }
        log.events.removeAll { $0.t < now - keepMs }
        if log.records.count > maxRecords { log.records.removeFirst(log.records.count - maxRecords) }
        if log.events.count > maxEvents { log.events.removeFirst(log.events.count - maxEvents) }
    }

    /// The text «انسخ السجل» copies: the alerts in time order, then the events. Times with the phone's zone offset.
    static func text(_ log: Log, now: Double, zone: TimeZone = .current) -> String {
        let f = ISO8601DateFormatter()
        f.timeZone = zone
        let t = { (ms: Double?) -> String in ms.map { f.string(from: Date(timeIntervalSince1970: $0 / 1000)) } ?? unverifiable }
        var lines = ["muslim alert log v\(version) — generated \(t(now)) — on this device only"]
        lines.append("# alerts: kind | day | type | time | scheduled | sound | delivered | sound start")
        for r in log.records.sorted(by: { $0.at < $1.at || ($0.at == $1.at && $0.id < $1.id) }) {
            let delivered: String
            if let d = r.deliveredAt {
                let late = Int(((d - r.at) / 1000).rounded())
                delivered = "\(t(d)) (\(r.deliveredVia ?? "?"), \(late >= 0 ? "+" : "")\(late)s)"
            } else if r.type == "alarm", let s = r.stoppedAt {
                delivered = "gone from AlarmKit by \(t(s)); ring time \(unverifiable)"
            } else {
                delivered = r.at > now ? "pending" : unverifiable
            }
            let sound: String
            if let s = r.soundAt { sound = "\(t(s)) (\(r.soundVia ?? "?"))" } else { sound = r.at > now ? "-" : unverifiable }
            let kindOf = r.type == "alarm" ? "alarm" : (r.audible ? "notification with sound" : "notification silent (beside alarm)")
            lines.append("\(r.kind) | \(r.day ?? "-") | \(kindOf) | \(t(r.at)) | \(t(r.scheduledAt)) | id \(r.id) | \(delivered) | \(sound)")
        }
        lines.append("# events")
        for e in log.events.sorted(by: { $0.t < $1.t }) { lines.append("\(t(e.t)) \(e.what)") }
        return lines.joined(separator: "\n")
    }
}
