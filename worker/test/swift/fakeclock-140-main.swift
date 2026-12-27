import Foundation

// The 72-hour integrated run of Ramadan 1.4.0 (relay/w1/0072-review-queue/r140/fake-clock-plan.md «The 72 h integrated
// run», CLAUDE.md §15): the iPhone's native side as one long-lived process, driven line by line by
// worker/test/fakeclock-72h-140.test.ts, which runs the page's own code (web/src/native/device.ts and what it calls) on
// the same fake clock. Built on the adhan-fix harness (swift/adhan-fix-1207-main.swift) and compiled with the app's own
// pure rules: AlertPlanCore.swift, PrayerPlan.swift, SuhoorPlanCore.swift, GoalActionsCore.swift. The glue that needs
// UserNotifications or AlarmKit is modelled here, line for line, from:
//   AlertPlan.swift          AlertPlanner.applyNow / syncNow / wanted / request / alarms()
//   AdhanAlarm.swift         AdhanAlarmScheduler.renew (adhan → goals out → suhoor out → suhoor set → goals set → sync)
//   FajrAlarm.swift          FajrAlarmScheduler.renewNow
//   SuhoorAlarm.swift        SuhoorAlarmScheduler.renewNow / cancelAll / snooze, SuhoorAlarmPlugin.configure
//   GoalReminders.swift      GoalAlarmScheduler.renewNow / cancelAll, GoalActions.topUp / request
//   AlertPlan.swift          AlertPlanner.moonNow (the fasting alerts by the offset in force; SuhoorPlanCore.moonPlan)
//   MuslimBackground.swift   refresh(reason): the server's offset (background only), Fajr ×2, adhan, top-up
// The fake system keeps what the system keeps: a request fires at its absolute date; an AlarmKit alarm rings at its fixed
// date and stays listed (alerting) until stopped; AlarmKit refuses a new alarm once `limit` are listed.
// Protocol: one JSON object a line in, one JSON object a line out.

typealias Core = AlertPlanCore
typealias Goal = GoalActionsCore

func emit(_ v: Any) {
    let d = try! JSONSerialization.data(withJSONObject: v, options: [.sortedKeys])
    FileHandle.standardOutput.write(d)
    FileHandle.standardOutput.write("\n".data(using: .utf8)!)
}
func num(_ v: Any?) -> Double? { (v as? NSNumber)?.doubleValue }
func str(_ v: Any?) -> String? { v as? String }

let SUITE = "fakeclock-140-\(getpid())"
let defaults = UserDefaults(suiteName: SUITE)!
defaults.removePersistentDomain(forName: SUITE)

let CALM = Goal.calmSound
let SILENCE = Goal.silentSound

struct Pend {
    var item: Core.Item
    /// The content's sound: a file name, "default", or "" (none).
    var sound: String
    var day: String?
    var level: String
    var title: String
    var addedAt: Double
    /// extra.ramadan (notify.ts, occasions-148 review): a Ramadan day's suhoor notification
    var ramadan: Bool = false
    var body: String = ""
}

struct Alarm {
    var at: Double
    /// adhan | fajrAlarm | suhoor | suhoorSnooze | goal
    var kind: String
    var prayer: String
    var day: String
    var sound: String
    var alerting = false
    var rangAt: Double? = nil
    var fajr: Double? = nil
    var goal: String? = nil
}

final class Phone {
    var now = 0.0
    var ios26 = true
    var auth = "authorized"
    var limit = Int.max
    var unreadable = false
    var notifAllowed = true
    var pending: [String: Pend] = [:]
    var alarms: [UUID: Alarm] = [:]
    // AdhanAlarmConfig, FajrAlarmConfig, SuhoorPlanCore's keys, the goals' keys (UserDefaults in the app)
    var adhanSounds: [String: String] = [:]
    var adhanStop = "إيقاف"
    var adhanSig: String? = nil
    var keepSound = false
    var fajrOn = false
    var fajrSig: String? = nil
    var suhoor: SuhoorPlanCore.Saved? = nil
    var suhoorSig: String? = nil
    var goalAlarmItems: [Goal.Item] = []
    var goalSigs: [String: String] = [:]
    var goalItems: [Goal.Item] = []
    /// The App Group's widgets.json, as the page last wrote it.
    var file: PrayerPlan.File? = nil
    // what happened
    var deliveries: [[String: Any]] = []
    var violations: [String] = []
    var trace: [String] = []
    /// «The first suhoor snoozed twice»: how many snoozes are left, and the day of the first suhoor that rang.
    var snoozeFirst = 0
    var snoozeDay: String? = nil
    var stopAfterMs = 30_000.0
    var limitHits = 0
    var cancelOrder: [String] = []
    var applies = 0
    var log = Core.Log()

    var allowed: Bool { ios26 && auth == "authorized" }

    func note(_ s: String) { trace.append("\(Int(now)) \(s)") }

    // MARK: AlarmKit

    /// AlarmManager.schedule: refused (maximumLimitReached) once `limit` alarms are listed.
    func schedule(_ id: UUID, _ a: Alarm) -> Bool {
        if alarms[id] == nil && alarms.count >= limit {
            limitHits += 1
            note("limit refused \(a.kind) \(a.day) \(a.prayer)")
            return false
        }
        alarms[id] = a
        return true
    }

    /// AlertPlanner.alarms(): the adhan's and «منبّه الفجر»'s dates in seconds; [] without AlarmKit or its permission; nil
    /// when unreadable.
    func alarmTimes() -> [Double]? {
        guard allowed else { return [] }
        if unreadable { return nil }
        return alarms.filter { PrayerPlan.isAdhan($0.key) || PrayerPlan.isOurs($0.key) }.map { $0.value.at / 1000 }
    }

    // MARK: AlertPlan.swift

    struct Wanted { var item: Core.Item; var sound: String; var day: String?; var level: String; var title: String; var ramadan: Bool = false; var body: String = "" }

    /// AlertPlanner.wanted: the page's notification as the native side reads it (nil without its id or extra.at).
    func wanted(_ n: [String: Any]) -> Wanted? {
        guard let idNum = num(n["id"]), idNum >= 0, idNum == idNum.rounded(), let extra = n["extra"] as? [String: Any], let at = num(extra["at"]) else { return nil }
        let id = String(Int(idNum))
        let title = str(n["title"]) ?? ""
        let body = str(n["body"]) ?? ""
        let cat = str(n["actionTypeId"]) ?? ""
        let level = str(n["interruptionLevel"]) ?? ""
        let sound = str(n["sound"]) ?? ""
        var e = extra
        e["at"] = at
        e.removeValue(forKey: "alarm")
        let json = (try? JSONSerialization.data(withJSONObject: e, options: [.sortedKeys])).flatMap { String(data: $0, encoding: .utf8) } ?? ""
        let fp = [title, body, sound, cat, "", level, String(Int(at)), json].joined(separator: "\u{1F}")
        let item = Core.Item(id: id, at: at, version: Core.version, kind: str(extra["kind"]) ?? "", clip: str(extra["clip"]), audible: !sound.isEmpty, fp: fp)
        return Wanted(item: item, sound: sound, day: str(extra["day"]), level: level, title: title, ramadan: (extra["ramadan"] as? Bool) == true, body: body)
    }

    /// AlertPlanner.request: a prayer's entry rings its clip, or nothing beside an alarm.
    func add(_ a: Core.Add, item: Core.Item, sound: String, day: String?, level: String, title: String, ramadan: Bool = false, body: String = "") {
        if a.at <= now + Core.marginMs { violations.append("added at or before now + 5 s: \(a.id) \(item.kind) at \(Int(a.at)) now \(Int(now))") }
        var it = item
        let follows = Core.follows(it)
        let s = follows ? (a.audible ? (it.clip ?? "") : "") : sound
        it.at = a.at
        it.version = Core.version
        it.legacyAt = nil
        it.audible = !s.isEmpty
        pending[a.id] = Pend(item: it, sound: s, day: day, level: level, title: title, addedAt: now, ramadan: ramadan, body: body)
        Core.planned(&log, id: a.id, kind: it.kind, day: day, at: a.at, audible: it.audible, now: now)
    }

    func applyNow(_ list: [[String: Any]]) -> [String: Any] {
        applies += 1
        let ws = list.compactMap(wanted)
        let refused = list.count - ws.count
        // duplicate ids in one plan (scenario 15's «the fake native side throws on one»)
        var seen = Set<String>()
        var dups: [String] = []
        for w in ws where !seen.insert(w.item.id).inserted { dups.append(w.item.id) }
        if !dups.isEmpty { violations.append("duplicate ids in one plan: \(dups.prefix(5).joined(separator: ","))") }
        let ch = Core.apply(wanted: ws.map(\.item), pending: pending.values.map(\.item), alarms: alarmTimes(), keep: keepSound, now: now)
        for id in ch.remove { pending[id] = nil }
        let byId = Dictionary(ws.map { ($0.item.id, $0) }, uniquingKeysWith: { a, _ in a })
        for a in ch.add { if let w = byId[a.id] { add(a, item: w.item, sound: w.sound, day: w.day, level: w.level, title: w.title, ramadan: w.ramadan, body: w.body) } }
        note("apply wanted=\(ws.count) added=\(ch.add.count) removed=\(ch.remove.count) kept=\(ch.kept) dropped=\(ch.dropped.count) migrated=\(ch.migrated)")
        return ["added": ch.add.count, "removed": ch.remove.count, "kept": ch.kept, "dropped": ch.dropped.count, "migrated": ch.migrated, "silenced": ch.silenced, "refused": refused]
    }

    /// AlertPlanner.moonNow: the page's list by the offset in force; `later`: the days after its plan.
    func moonNow(later: Bool = false) {
        guard var moon = SuhoorPlanCore.loadMoon(defaults, key: later ? SuhoorPlanCore.laterKey : SuhoorPlanCore.moonKey) else { return }
        let eids = SuhoorPlanCore.currentEids(defaults)
        moon.items = moon.items.map { SuhoorPlanCore.moonItem($0, eids, zone: suhoor?.zone) }
        let g = SuhoorPlanCore.currentGlobal(suhoor, defaults) ?? (later ? 0 : nil)
        let ch = SuhoorPlanCore.moonPlan(moon, pending: pending.values.map { SuhoorPlanCore.MoonPending(id: $0.item.id, at: $0.item.at, kind: $0.item.kind) }, global: g,
                                         readAt: SuhoorPlanCore.currentGlobalAt(defaults, now: now), ramadanOn: SuhoorPlanCore.currentRamadanOn(suhoor, defaults), now: now,
                                         keep: Core.prayers.union(["sunrise", "suhoor"]), cap: later ? SuhoorPlanCore.laterCap : 64)
        let times = later ? alarmTimes() : []
        for id in ch.remove { pending[id] = nil }
        for i in ch.add {
            guard let d = i.json.data(using: .utf8), let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any], let w = wanted(o), let at = w.item.at else { continue }
            add(Core.Add(id: w.item.id, at: at, audible: Core.audible(w.item, at: at, alarms: times, keep: keepSound), wanted: false), item: w.item, sound: w.sound, day: w.day, level: w.level, title: w.title, ramadan: w.ramadan, body: w.body)
        }
        if pending.count > 64 { violations.append("more than 64 pending after moonNow: \(pending.count)") }
        if !ch.remove.isEmpty || !ch.add.isEmpty { note("\(later ? "later" : "moon") offset=\(g ?? -99) removed=\(ch.remove.count) added=\(ch.add.count)") }
    }

    func syncNow(_ reason: String) {
        let ch = Core.sync(pending: pending.values.map(\.item), alarms: alarmTimes(), keep: keepSound, now: now)
        for id in ch.remove { pending[id] = nil }
        for a in ch.add {
            guard let p = pending[a.id] else { continue }
            var it = p.item
            if it.version < Core.version { it.fp = "migrated" }
            // an older request keeps its own sound name; a prayer's entry follows the alarms
            add(a, item: it, sound: p.sound, day: p.day, level: p.level, title: p.title, ramadan: p.ramadan, body: p.body)
        }
        if !ch.isEmpty { note("sync (\(reason)) changed=\(ch.add.count) removed=\(ch.remove.count) migrated=\(ch.migrated)") }
    }

    // MARK: FajrAlarm.swift

    @discardableResult
    func fajrRenewNow() -> Bool {
        guard ios26 else { return false }
        guard fajrOn || fajrSig != nil else { return false }
        if fajrOn && allowed && file == nil { return false }
        let wanted = fajrOn && allowed ? PrayerPlan.fajrSlots(file, now: now, max: 14) : []
        let title = file?.days.lazy.compactMap { $0.times.first(where: { $0.key == "fajr" })?.name }.first ?? "الفجر"
        let sig = PrayerPlan.alarmSignature(sound: nil, soundPresent: false, stop: "إيقاف", title: title)
        let same = fajrSig == sig
        let existing = alarms.filter { PrayerPlan.isOurs($0.key) }.map { PrayerPlan.Existing(id: $0.key, at: same ? $0.value.at : nil, due: PrayerPlan.isDue(fixed: $0.value.at, alerting: $0.value.alerting, now: now)) }
        let diff = PrayerPlan.reconcile(existing: existing, wanted: wanted, keepDue: fajrOn && allowed)
        for id in diff.cancel { alarms[id] = nil }
        var limit = false
        for s in diff.add {
            guard let id = PrayerPlan.alarmID(day: s.day) else { continue }
            if !schedule(id, Alarm(at: s.at, kind: "fajrAlarm", prayer: "fajr", day: s.day, sound: "default")) { limit = true; break }
        }
        fajrSig = sig
        return limit
    }

    @discardableResult
    func fajrRenew() -> Bool {
        let l = fajrRenewNow()
        syncNow("fajr alarm renew")
        return l
    }

    // MARK: AdhanAlarm.swift

    func adhanRenewNow() -> (limit: Bool, scheduled: Int) {
        guard !adhanSounds.isEmpty || adhanSig != nil else { return (false, 0) }
        let mine = { self.alarms.filter { PrayerPlan.isAdhan($0.key) } }
        if allowed && !adhanSounds.isEmpty && file == nil { return (false, mine().count) }
        let prayers = PrayerPlan.adhanPrayers.filter { adhanSounds[$0] != nil && !($0 == "fajr" && fajrOn) }
        let wanted = allowed ? PrayerPlan.prayerSlots(file, prayers: prayers, now: now, days: PrayerPlan.adhanDays(count: prayers.count)) : []
        var present: [String: Bool] = [:]
        for p in adhanSounds.keys { present[p] = true }
        let sig = PrayerPlan.adhanSignature(sounds: adhanSounds, present: present, stop: adhanStop)
        let same = adhanSig == sig
        let existing = mine().map { PrayerPlan.Existing(id: $0.key, at: same ? $0.value.at : nil, due: PrayerPlan.isDue(fixed: $0.value.at, alerting: $0.value.alerting, now: now)) }
        let diff = PrayerPlan.reconcileAdhan(existing: existing, wanted: wanted, keepDue: allowed && !prayers.isEmpty)
        for id in diff.cancel { alarms[id] = nil }
        var limit = false
        for s in diff.add {
            guard let id = PrayerPlan.adhanID(day: s.day, prayer: s.prayer), let sound = adhanSounds[s.prayer] else { continue }
            if !schedule(id, Alarm(at: s.at, kind: "adhan", prayer: s.prayer, day: s.day, sound: sound)) { limit = true; break }
        }
        adhanSig = sig
        return (limit, mine().count)
    }

    // MARK: GoalReminders.swift

    @discardableResult
    func goalCancelAll() -> Bool {
        let mine = alarms.keys.filter { Goal.isGoalAlarm($0) }
        for id in mine { alarms[id] = nil }
        goalSigs = [:]
        if !mine.isEmpty { cancelOrder.append("goals \(mine.count)"); note("goals cancelled for the prayers' room: \(mine.count)") }
        return !mine.isEmpty
    }

    func goalRenewNow(prayersFull: Bool) -> (ids: [Int], limit: Bool) {
        let items = goalAlarmItems
        if items.isEmpty && goalSigs.isEmpty { return ([], false) }
        let ok = allowed && !prayersFull
        let words = Goal.Words.fallback
        let busy = alarms.filter { PrayerPlan.isOurs($0.key) || PrayerPlan.isAdhan($0.key) || SuhoorPlanCore.isOurs($0.key) }.map(\.value.at)
            + SuhoorPlanCore.justRang(suhoor, now: now)
        let wanted = ok ? Goal.wantedAlarms(items: items, inbox: [], now: now, busy: busy) : []
        var want: [UUID: Goal.Item] = [:]
        for it in wanted { if let id = Goal.alarmID(it) { want[id] = it } }
        var have = Set<UUID>()
        for (id, a) in alarms where Goal.isGoalAlarm(id) {
            if a.alerting { have.insert(id); continue }
            if let it = want[id], goalSigs[id.uuidString] == Goal.signature(it, words: words) { have.insert(id); continue }
            alarms[id] = nil
            goalSigs[id.uuidString] = nil
        }
        var limit = prayersFull
        for (id, it) in want.sorted(by: { $0.value.at < $1.value.at }) where !have.contains(id) {
            if !schedule(id, Alarm(at: it.at, kind: "goal", prayer: "", day: it.day, sound: it.sound, goal: it.goal)) { limit = true; break }
            have.insert(id)
            goalSigs[id.uuidString] = Goal.signature(it, words: words)
        }
        for k in goalSigs.keys where !have.contains(where: { $0.uuidString == k }) { goalSigs[k] = nil }
        return (wanted.filter { Goal.alarmID($0).map(have.contains) ?? false }.map(\.id), limit)
    }

    /// GoalActions.topUp (the background refresh's, and every refresh's).
    func topUp() {
        guard !goalItems.isEmpty, notifAllowed else { return }
        let add = Goal.topUp(items: goalItems, pending: Set(pending.keys), pendingCount: pending.count, inbox: [], now: now)
        let held = Set(alarms.keys.filter { Goal.isGoalAlarm($0) })
        for it in add {
            let isHeld = it.style == "alarm" && Goal.alarmID(it).map(held.contains) == true
            let quiet = isHeld || it.sound == "silent"
            let s = quiet ? "" : it.sound == "calm" ? CALM : it.sound == "vibrate" ? SILENCE : "default"
            if it.at <= now + Core.marginMs { violations.append("topUp added at or before now + 5 s: \(it.id)") }
            let item = Core.Item(id: String(it.id), at: it.at, version: Core.version, kind: "goal", clip: nil, audible: !s.isEmpty, fp: "topup")
            pending[String(it.id)] = Pend(item: item, sound: s, day: it.day, level: quiet ? "passive" : it.style == "alarm" ? "timeSensitive" : "", title: it.title, addedAt: now)
        }
        if !add.isEmpty { note("topUp added=\(add.count)") }
    }

    // MARK: SuhoorAlarm.swift

    var suhoorUntouched: Bool { (suhoor?.on ?? false) == false && suhoorSig == nil }

    @discardableResult
    func suhoorCancelAll() -> Bool {
        if suhoorUntouched { return false }
        let mine = alarms.keys.filter { SuhoorPlanCore.isOurs($0) }
        for id in mine { alarms[id] = nil }
        suhoorSig = nil
        if !mine.isEmpty { cancelOrder.append("suhoor \(mine.count)"); note("suhoor cancelled for the prayers' room: \(mine.count)") }
        return !mine.isEmpty
    }

    func suhoorRenewNow(prayersFull: Bool) -> (limit: Bool, scheduled: Int) {
        if suhoorUntouched { return (false, 0) }
        let ok = allowed && !prayersFull
        let wanted = ok ? SuhoorPlanCore.wanted(suhoor, now: now, defaults: defaults) : []
        let sig = suhoor.map(SuhoorPlanCore.signature) ?? ""
        let same = suhoorSig == sig
        let existing = alarms.filter { SuhoorPlanCore.isOurs($0.key) }.map { SuhoorPlanCore.Existing(id: $0.key, at: $0.value.at, alerting: $0.value.alerting) }
        let diff = SuhoorPlanCore.reconcile(existing: existing, wanted: wanted, sameWords: same, on: ok && (suhoor?.on ?? false), now: now)
        for id in diff.cancel { alarms[id] = nil }
        var limit = prayersFull
        if let s = suhoor {
            for slot in diff.add {
                guard let id = SuhoorPlanCore.alarmID(day: slot.day) else { continue }
                if !schedule(id, Alarm(at: slot.at, kind: "suhoor", prayer: "", day: slot.day, sound: s.sound == "gentle" ? CALM : "default", fajr: slot.fajr)) { limit = true; break }
            }
        }
        if suhoor?.on ?? false { suhoorSig = sig } else if diff.cancel.count == existing.count { suhoorSig = nil }
        return (limit, alarms.keys.filter { SuhoorPlanCore.isOurs($0) }.count)
    }

    /// SuhoorAlarmScheduler.snooze: the day's alarm stopped, again in ten minutes under the snooze id, if that fits.
    func suhoorSnooze(day: String, fajr: Double) {
        guard let main = SuhoorPlanCore.alarmID(day: day), let later = SuhoorPlanCore.alarmID(day: day, snooze: true) else { return }
        alarms[main] = nil
        alarms[later] = nil
        guard let at = SuhoorPlanCore.pressedAt(now: now, fajr: fajr), let s = suhoor, s.on else { note("suhoor snooze refused (past Fajr) day=\(day)"); return }
        if !schedule(later, Alarm(at: at, kind: "suhoorSnooze", prayer: "", day: day, sound: s.sound == "gentle" ? CALM : "default", fajr: fajr)) { note("suhoor snooze failed (limit) day=\(day)") }
        else { note("suhoor snoozed day=\(day) to \(Int(at))") }
    }

    // MARK: the renewal

    struct Renewal { var limit: Bool; var scheduled: Int; var suhoor: Int; var goalIds: [Int]; var goalLimit: Bool }

    @discardableResult
    func renew() -> Renewal {
        guard ios26 else { return Renewal(limit: false, scheduled: 0, suhoor: 0, goalIds: [], goalLimit: false) }
        var r = adhanRenewNow()
        if r.limit && goalCancelAll() { r = adhanRenewNow() }
        if r.limit && suhoorCancelAll() { r = adhanRenewNow() }
        var s = suhoorRenewNow(prayersFull: r.limit)
        if s.limit && !r.limit && goalCancelAll() { s = suhoorRenewNow(prayersFull: false) }
        let g = goalRenewNow(prayersFull: r.limit || s.limit)
        syncNow("adhan renew")
        return Renewal(limit: r.limit, scheduled: r.scheduled, suhoor: s.scheduled, goalIds: g.ids, goalLimit: g.limit)
    }

    /// MuslimBackground.refresh.
    func refresh(_ reason: String, serverGlobal: Int?, serverRamadanOn: Bool? = nil, answer: String? = nil) {
        // SuhoorGlobalOffset.refresh: the suhoor's address while it is on, else the fasting alerts' (SuhoorPlanCore.Moon)
        let url = (suhoor?.on == true ? suhoor?.hijriUrl : nil) ?? SuhoorPlanCore.loadMoon(defaults)?.hijriUrl
        if reason == "background", let u = url, u.hasPrefix("http"), serverGlobal != nil {
            let s = suhoor
            if let g = serverGlobal { SuhoorPlanCore.keepGlobal(g, at: now, defaults, now: now) } // read now (SuhoorGlobalOffset.refresh); a failed read keeps the last value
            // the Eids announced, from the same answer
            if let data = answer?.data(using: .utf8) { SuhoorPlanCore.keepEids(SuhoorPlanCore.parseEids(data, zones: SuhoorPlanCore.ownZones(s, phone: "Asia/Riyadh")), at: now, defaults, now: now) }
            // the «ramadan» switch from the same answer (occasions-148 review), and before iOS 26 the pending Ramadan
            // suhoor notifications taken away while it is off
            if serverGlobal != nil { SuhoorPlanCore.keepRamadanOn(serverRamadanOn ?? true, at: now, defaults, now: now) }
            let on = SuhoorPlanCore.currentRamadanOn(s, defaults)
            let ids = SuhoorPlanCore.dropRamadan(pending.map { (id: $0.key, kind: $0.value.item.kind, ramadan: $0.value.ramadan) }, on: on)
            for id in ids { pending[id] = nil }
            if !ids.isEmpty { note("suhoor ramadan off: \(ids.count) pending suhoor notifications removed") }
            moonNow()
        }
        if ios26 {
            if fajrRenew(), goalCancelAll() { fajrRenew() }
            if fajrRenew(), suhoorCancelAll() { fajrRenew() }
            renew()
        } else {
            syncNow(reason)
        }
        topUp()
        if reason == "background" { moonNow(later: true) }
    }

    // MARK: the clock

    /// Run the world to `t`: notifications fire at their dates, alarms ring at theirs, and each ringing alarm is stopped
    /// (or snoozed, for the suhoor days the person snoozes) `stopAfterMs` after it began; a stop runs its stop intent.
    func run(to t: Double) {
        while true {
            let nextFire = pending.values.compactMap { $0.item.at ?? $0.item.legacyAt }.min() ?? .infinity
            let nextRing = alarms.values.filter { !$0.alerting }.map(\.at).min() ?? .infinity
            let nextStop = alarms.values.compactMap { $0.rangAt.map { $0 + stopAfterMs } }.min() ?? .infinity
            let n = min(nextFire, nextRing, nextStop)
            guard n <= t else { break }
            now = max(now, n)
            if n == nextFire, let (id, p) = pending.first(where: { ($0.value.item.at ?? $0.value.item.legacyAt) == n }) {
                pending[id] = nil
                let due = p.item.at ?? p.item.legacyAt ?? n
                deliveries.append(["id": id, "kind": p.item.kind, "type": "notification", "due": due, "at": n, "sound": p.sound, "shown": notifAllowed,
                                   "day": p.day ?? "", "level": p.level, "text": p.title + "\n" + p.body, "addedAt": p.addedAt, "version": p.item.version])
                Core.delivered(&log, id: id, at: p.item.at, when: n, via: "fake")
            } else if n == nextRing, let (id, a) = alarms.first(where: { !$0.value.alerting && $0.value.at == n }) {
                alarms[id]!.alerting = true
                alarms[id]!.rangAt = n
                deliveries.append(["id": id.uuidString, "kind": a.kind, "prayer": a.prayer, "type": "alarm", "due": a.at, "at": n, "sound": a.sound, "shown": true,
                                   "day": a.day, "fajr": a.fajr ?? 0, "goal": a.goal ?? ""])
            } else if let (id, a) = alarms.first(where: { $0.value.rangAt.map { $0 + stopAfterMs } == n }) {
                if (a.kind == "suhoor" || a.kind == "suhoorSnooze"), snoozeFirst > 0, snoozeDay == nil || snoozeDay == a.day, let f = a.fajr {
                    snoozeDay = a.day
                    snoozeFirst -= 1
                    suhoorSnooze(day: a.day, fajr: f)
                } else {
                    alarms[id] = nil
                    note("\(a.kind) stopped \(a.day) \(a.prayer)")
                    // the stop intents: Fajr's renews the Fajr alarm; the adhan's, the suhoor's and a goal's the prayers' renewal
                    if a.kind == "fajrAlarm" { fajrRenew() } else { renew() }
                }
            } else {
                break
            }
        }
        now = t
    }

    func snapshot() -> [String] {
        pending.map { "n \($0.key) \(Int($0.value.item.at ?? -1)) \(Int($0.value.addedAt)) \($0.value.sound) \($0.value.item.fp.hashValue) \($0.value.item.version)" }.sorted()
            + alarms.map { "a \($0.key.uuidString) \(Int($0.value.at)) \($0.value.kind) \($0.value.sound)" }.sorted()
    }

    func state() -> [String: Any] {
        ["now": now,
         "pending": pending.map { ["id": $0.key, "at": $0.value.item.at ?? -1, "legacyAt": $0.value.item.legacyAt ?? -1, "kind": $0.value.item.kind, "sound": $0.value.sound,
                                   "version": $0.value.item.version, "addedAt": $0.value.addedAt, "day": $0.value.day ?? "", "level": $0.value.level] },
         "alarms": alarms.map { ["id": $0.key.uuidString, "at": $0.value.at, "kind": $0.value.kind, "prayer": $0.value.prayer, "day": $0.value.day, "sound": $0.value.sound,
                                 "alerting": $0.value.alerting, "goal": $0.value.goal ?? ""] },
         "global": (defaults.object(forKey: SuhoorPlanCore.globalKey) as? Int) ?? -99,
         "suhoorOn": suhoor?.on ?? false, "suhoorSlots": suhoor?.slots.count ?? 0, "adhanSounds": adhanSounds, "fajrOn": fajrOn, "limit": limit == Int.max ? -1 : limit,
         "limitHits": limitHits, "cancelOrder": cancelOrder, "goalAlarmItems": goalAlarmItems.count, "goalItems": goalItems.count]
    }
}

func goalItems(_ v: Any?) -> [Goal.Item] {
    ((v as? [[String: Any]]) ?? []).compactMap { o in
        guard let id = num(o["id"]).map({ Int($0) }), let at = num(o["at"]), let goal = str(o["goal"]), let day = str(o["day"]), Goal.mark(goal: goal, day: day) != nil else { return nil }
        return Goal.Item(id: id, at: at, title: str(o["title"]) ?? "", body: str(o["body"]) ?? "", goal: goal, day: day, style: str(o["style"]) ?? "notification", sound: str(o["sound"]) ?? "calm")
    }
}

func suhoorSaved(_ o: [String: Any], old: SuhoorPlanCore.Saved?) -> SuhoorPlanCore.Saved {
    let slots: [SuhoorPlanCore.Slot] = ((o["slots"] as? [[String: Any]]) ?? []).compactMap { s in
        guard let day = str(s["day"]), let at = num(s["at"]), let fajr = num(s["fajr"]) else { return nil }
        return SuhoorPlanCore.Slot(day: day, at: at, fajr: fajr, sub: str(s["sub"]) ?? "", globals: (s["globals"] as? [Any])?.compactMap { num($0).map { Int($0) } },
                                   ramadan: (s["ramadan"] as? Bool) == true ? true : nil)
    }
    func word(_ k: String, _ f: String) -> String { let w = str(o[k]) ?? ""; return w.isEmpty ? f : w }
    let url = str(o["hijriUrl"]) ?? ""
    return SuhoorPlanCore.Saved(on: (o["on"] as? Bool) ?? false, sound: str(o["sound"]) == "gentle" ? "gentle" : "default",
                                title: word("title", old?.title ?? "السحور"), stop: word("stop", old?.stop ?? "إيقاف"), snooze: word("snooze", old?.snooze ?? "غفوة"),
                                channel: word("channel", old?.channel ?? "منبّه السحور"), slots: slots, global: num(o["global"]).map { Int($0) },
                                hijriUrl: url.hasPrefix("https://") || url.hasPrefix("http://") ? url : old?.hijriUrl, ramadanOn: o["ramadanOn"] as? Bool)
}

let phone = Phone()
while let line = readLine(strippingNewline: true) {
    guard let data = line.data(using: .utf8), let m = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let op = str(m["op"]) else {
        emit(["error": "bad line"])
        continue
    }
    if let t = num(m["now"]) { phone.run(to: t) }
    switch op {
    case "setup":
        if let v = m["ios26"] as? Bool { phone.ios26 = v }
        if let v = str(m["auth"]) { phone.auth = v }
        if let v = m["notif"] as? Bool { phone.notifAllowed = v }
        if let v = m["fajrOn"] as? Bool { phone.fajrOn = v }
        if let v = num(m["stopAfterMs"]) { phone.stopAfterMs = v }
        if let v = num(m["snoozeFirst"]) { phone.snoozeFirst = Int(v) }
        if let v = num(m["limit"]) { phone.limit = v < 0 ? Int.max : Int(v) }
        if let v = str(m["limitNow"]), v == "current" { phone.limit = phone.alarms.count; phone.note("limit set to the current count \(phone.alarms.count)") }
        if let v = m["unreadable"] as? Bool { phone.unreadable = v }
        if let v = m["keepSound"] as? Bool { phone.keepSound = v }
        emit(["ok": true, "limit": phone.limit == Int.max ? -1 : phone.limit])
    case "tick":
        emit(["ok": true, "deliveries": phone.deliveries.count])
    // the page's plugins
    case "widgets":
        if let j = str(m["json"]), let f = PrayerPlan.read(j.data(using: .utf8)) { phone.file = f; emit(["ok": true, "days": f.days.count]) } else { emit(["ok": false]) }
        // WidgetBridge.write → MuslimBackground.dataChanged (a refresh)
        if m["refresh"] as? Bool ?? false { phone.refresh("data changed", serverGlobal: nil) }
    case "apply":
        // AlertPlanPlugin.apply: the list kept, the page's offset by the fresher read, the plan, then moonNow
        let mo = m["moon"] as? [String: Any], la = m["later"] as? [String: Any]
        let itemsOf = { (o: [String: Any]?) -> [SuhoorPlanCore.MoonItem] in ((o?["items"] as? [[String: Any]]) ?? []).compactMap { i -> SuhoorPlanCore.MoonItem? in
            guard let id = num(i["id"]), let at = num(i["at"]), let kind = str(i["kind"]), let globals = i["globals"] as? [Any], let n = i["notification"],
                  let d = try? JSONSerialization.data(withJSONObject: n, options: [.sortedKeys]) else { return nil }
            return SuhoorPlanCore.MoonItem(id: String(Int(id)), at: at, kind: kind, globals: globals.compactMap { num($0).map { Int($0) } }, needs: num(i["needs"]),
                                           ramadan: (i["ramadan"] as? Bool) == true ? true : nil, json: String(data: d, encoding: .utf8) ?? "")
        } }
        SuhoorPlanCore.saveMoon(mo == nil ? nil : SuhoorPlanCore.Moon(hijriUrl: str(mo?["hijriUrl"]), items: itemsOf(mo)), defaults)
        SuhoorPlanCore.saveMoon(la == nil ? nil : SuhoorPlanCore.Moon(items: itemsOf(la)), defaults, key: SuhoorPlanCore.laterKey)
        if let mo = mo { SuhoorPlanCore.keepGlobal(num(mo["global"]).map { Int($0) }, at: num(mo["globalAt"]), defaults, now: phone.now) }
        let applied = phone.applyNow((m["notifications"] as? [[String: Any]]) ?? [])
        phone.moonNow()
        emit(applied)
    case "adhanConfigure":
        if !phone.ios26 { emit(["ok": false, "error": "unsupported", "scheduled": 0]); break }
        var sounds: [String: String] = [:]
        for it in (m["prayers"] as? [[String: Any]]) ?? [] {
            guard let p = str(it["prayer"]), PrayerPlan.adhanPrayers.contains(p), let f = str(it["sound"]),
                  f.range(of: "^[A-Za-z0-9._-]+\\.(caf|wav|aiff?)$", options: .regularExpression) != nil else { continue }
            sounds[p] = f
        }
        phone.adhanSounds = sounds
        if let s = str(m["stop"]), !s.isEmpty { phone.adhanStop = s }
        if let k = m["keepSound"] as? Bool { phone.keepSound = k }
        let r = phone.renew()
        if !sounds.isEmpty && phone.auth != "authorized" { emit(["ok": false, "error": phone.auth == "denied" ? "denied" : "notDetermined", "scheduled": r.scheduled]) }
        else { emit(["ok": true, "error": r.limit ? "limit" : "", "scheduled": r.scheduled]) }
    case "adhanAvailable":
        emit(["supported": phone.ios26, "auth": phone.ios26 ? phone.auth : "notDetermined", "scheduled": phone.allowed ? phone.alarms.keys.filter { PrayerPlan.isAdhan($0) }.count : 0])
    case "authorize":
        if phone.ios26 && phone.auth == "notDetermined", let a = str(m["answer"]) { phone.auth = a }
        emit(["auth": phone.ios26 ? phone.auth : "notDetermined"])
    case "fajrEnable":
        // FajrAlarmPlugin.enable: AlarmKit asked once, then on and renewed
        if !phone.ios26 { emit(["ok": false, "error": "unsupported", "scheduled": 0]); break }
        if phone.auth == "notDetermined", let a = str(m["answer"]) { phone.auth = a }
        guard phone.auth == "authorized" else { emit(["ok": false, "error": "denied", "scheduled": 0]); break }
        phone.fajrOn = true
        phone.fajrRenew()
        phone.renew()
        emit(["ok": true, "scheduled": phone.alarms.keys.filter { PrayerPlan.isOurs($0) }.count])
    case "fajrDisable":
        phone.fajrOn = false
        phone.fajrRenew()
        phone.renew()
        emit(["ok": true])
    case "suhoorAvailable":
        emit(["supported": phone.ios26, "auth": phone.ios26 ? phone.auth : "notDetermined",
              "scheduled": phone.allowed && !phone.suhoorUntouched ? phone.alarms.keys.filter { SuhoorPlanCore.isOurs($0) }.count : 0])
    case "suhoorConfigure", "suhoorEnable":
        let s = suhoorSaved(m, old: phone.suhoor)
        if op == "suhoorEnable" {
            if !phone.ios26 { emit(["ok": false, "error": "unsupported", "scheduled": 0]); break }
            if phone.auth == "notDetermined", let a = str(m["answer"]) { phone.auth = a }
            guard phone.auth == "authorized" else { emit(["ok": false, "error": "denied", "scheduled": 0]); break }
        } else if !s.on && phone.suhoorUntouched {
            emit(["scheduled": 0]); break
        }
        phone.suhoor = s
        SuhoorPlanCore.keepGlobal(s.global, at: num(m["globalAt"]), defaults, now: phone.now) // SuhoorAlarm.configure/enable (occasions-148)
        SuhoorPlanCore.keepRamadanOn(s.ramadanOn, at: num(m["globalAt"]), defaults, now: phone.now)
        if !phone.ios26 { emit(["scheduled": 0]); break }
        let r = phone.renew()
        emit(["ok": true, "scheduled": r.suhoor])
    case "goalsStore":
        phone.goalItems = goalItems(m["items"])
        emit(["scheduled": phone.goalItems.count])
    case "goalsSetAlarms":
        let items = goalItems(m["items"])
        if !phone.ios26 { emit(["ids": [Int]()]); break }
        phone.goalAlarmItems = items
        let r = phone.renew()
        emit(["ids": r.goalIds, "limit": r.goalLimit])
    case "goalsAlarmStatus":
        emit(["supported": phone.ios26, "auth": phone.ios26 ? phone.auth : "notDetermined"])
    // the system's and the person's events
    case "refresh":
        phone.refresh(str(m["reason"]) ?? "open", serverGlobal: num(m["global"]).map { Int($0) }, serverRamadanOn: m["ramadanOn"] as? Bool, answer: str(m["answer"]))
        emit(["ok": true])
    case "launch":
        // MuslimBackground.register: the sync first; a new build's first launch rebuilds (timeChanged → refresh)
        phone.syncNow("launch")
        if m["newBuild"] as? Bool ?? false { phone.refresh("time change", serverGlobal: nil) }
        emit(["ok": true])
    case "sync":
        phone.syncNow(str(m["reason"]) ?? "sync")
        emit(["ok": true])
    case "seedLegacy":
        // requests an older build left: no `extra.at`, no muslim_plan (version 0), the plugin's cap_schedule.at kept
        for o in (m["items"] as? [[String: Any]]) ?? [] {
            guard let id = str(o["id"]) else { continue }
            let it = Core.Item(id: id, at: nil, legacyAt: num(o["legacyAt"]), version: 0, kind: str(o["kind"]) ?? "", clip: str(o["clip"]), audible: !(str(o["sound"]) ?? "").isEmpty, fp: "")
            phone.pending[id] = Pend(item: it, sound: str(o["sound"]) ?? "", day: str(o["day"]), level: "", title: "", addedAt: phone.now)
        }
        emit(["ok": true, "pending": phone.pending.count])
    case "legacyize":
        // what 1.3.4 (43) left pending: no `extra.at` (version 0), the time the page gave it kept as the plugin's own
        for (id, p) in phone.pending {
            var q = p
            q.item.legacyAt = p.item.at
            q.item.at = nil
            q.item.version = 0
            q.item.fp = ""
            phone.pending[id] = q
        }
        emit(["ok": true, "count": phone.pending.count])
    case "snapshot":
        emit(["snap": phone.snapshot()])
    case "state":
        emit(phone.state())
    case "report":
        emit(["deliveries": phone.deliveries, "violations": phone.violations, "trace": Array(phone.trace.suffix(Int(num(m["trace"]) ?? 400))), "applies": phone.applies,
              "late": ["count": Core.late(phone.log).count, "maxMs": Core.late(phone.log).maxMs], "state": phone.state()])
    default:
        emit(["error": "unknown op \(op)"])
    }
}
