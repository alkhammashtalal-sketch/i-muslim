import Foundation

// The suhoor's rules on the iPhone (web/ios/App/App/SuhoorPlanCore.swift) on a fake clock and a fake AlarmKit:
// compiled with it by worker/test/suhoor-148-ios.test.ts and run with one scenario's name; prints JSON.

let DAY = 86_400_000.0
let MIN = 60_000.0
// 1 Ramadan 1448 = 2027-02-08; Riyadh's Fajr ≈ 05:15 (+03:00) = 02:15Z; the alarm 45 minutes before.
let base = 1_802_052_900_000.0 // 2027-02-08T02:15:00Z
func dayKey(_ k: Int) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = TimeZone(identifier: "Asia/Riyadh")
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: Date(timeIntervalSince1970: (base + Double(k) * DAY) / 1000))
}
func slots(_ n: Int, minutes: Double = 45) -> [SuhoorPlanCore.Slot] {
    (0..<n).map { k in
        let fajr = base + Double(k) * DAY + Double(k % 3) * 30_000 // the time moves a little day to day
        return SuhoorPlanCore.Slot(day: dayKey(k), at: fajr - minutes * MIN, fajr: fajr, sub: "أذان الفجر")
    }
}
func saved(_ on: Bool = true, n: Int = 29, sound: String = "default", title: String = "السحور", minutes: Double = 45) -> SuhoorPlanCore.Saved {
    SuhoorPlanCore.Saved(on: on, sound: sound, title: title, stop: "إيقاف", snooze: "غفوة", channel: "منبّه السحور", slots: slots(n, minutes: minutes))
}

/// A fake AlarmKit: id → (time, alerting).
final class FakeKit {
    var alarms: [UUID: (at: Double, alerting: Bool)] = [:]
    var signature: String?
    var limit = Int.max
    var rung: [(id: UUID, at: Double, t: Double)] = []

    /// SuhoorAlarmScheduler.renewNow with this fake in AlarmKit's place.
    @discardableResult
    func renew(_ s: SuhoorPlanCore.Saved?, now: Double, prayersFull: Bool = false) -> (scheduled: Int, limit: Bool) {
        let allowed = !prayersFull
        let wanted = allowed ? SuhoorPlanCore.wanted(s, now: now) : []
        let sig = s.map(SuhoorPlanCore.signature) ?? ""
        let existing = alarms.filter { SuhoorPlanCore.isOurs($0.key) }.map { SuhoorPlanCore.Existing(id: $0.key, at: $0.value.at, alerting: $0.value.alerting) }
        let diff = SuhoorPlanCore.reconcile(existing: existing, wanted: wanted, sameWords: signature == sig, on: allowed && (s?.on ?? false), now: now)
        for id in diff.cancel { alarms[id] = nil }
        var hitLimit = prayersFull
        for slot in diff.add {
            if alarms.count >= limit { hitLimit = true; break }
            alarms[SuhoorPlanCore.alarmID(day: slot.day)!] = (slot.at, false)
        }
        if s?.on == true { signature = sig }
        return (alarms.filter { SuhoorPlanCore.isOurs($0.key) }.count, hitLimit)
    }

    /// The clock moved to `t`: every alarm due rings (alerting), once.
    func tick(_ t: Double) {
        for (id, a) in alarms where !a.alerting && a.at <= t {
            alarms[id] = (a.at, true)
            rung.append((id, a.at, t))
        }
    }

    func stop(_ id: UUID) { alarms[id] = nil }

    /// SuhoorAlarmScheduler.snooze.
    func snooze(day: String, fajr: Double, now: Double) -> Double? {
        let main = SuhoorPlanCore.alarmID(day: day)!, later = SuhoorPlanCore.alarmID(day: day, snooze: true)!
        alarms[main] = nil
        alarms[later] = nil
        guard let at = SuhoorPlanCore.pressedAt(now: now, fajr: fajr) else { return nil }
        alarms[later] = (at, false)
        return at
    }
}

func out(_ o: Any) {
    let d = try! JSONSerialization.data(withJSONObject: o, options: [.sortedKeys])
    print(String(data: d, encoding: .utf8)!)
}

switch CommandLine.arguments.dropFirst().first ?? "" {
case "ids":
    let id = SuhoorPlanCore.alarmID(day: "2027-02-08")!
    let sn = SuhoorPlanCore.alarmID(day: "2027-02-08", snooze: true)!
    let fajrAlarm = UUID(uuidString: "4D55534C-494D-4641-8A52-202702080000")!
    let adhan = UUID(uuidString: "4D55534C-494D-4144-8A52-202702080001")!
    out(["id": id.uuidString, "snooze": sn.uuidString, "ours": SuhoorPlanCore.isOurs(id), "snoozeIsSnooze": SuhoorPlanCore.isSnooze(sn),
         "mainIsSnooze": SuhoorPlanCore.isSnooze(id), "fajrOurs": SuhoorPlanCore.isOurs(fajrAlarm), "adhanOurs": SuhoorPlanCore.isOurs(adhan)])

case "wanted":
    let s = saved()
    var rows: [[String: Any]] = []
    for h in stride(from: -48.0, through: 30 * 24, by: 7) {
        let now = base + h * 3_600_000
        let w = SuhoorPlanCore.wanted(s, now: now)
        rows.append(["n": w.count, "allAhead": w.allSatisfy { $0.at > now + SuhoorPlanCore.leadMs }, "sorted": w.map(\.at) == w.map(\.at).sorted(),
                     "unique": Set(w.map(\.day)).count == w.count])
    }
    out(["rows": rows, "off": SuhoorPlanCore.wanted(saved(false), now: base - DAY).count, "nilSaved": SuhoorPlanCore.wanted(nil, now: base).count])

case "idempotent":
    let k = FakeKit()
    let s = saved()
    let now = base - 2 * DAY
    k.renew(s, now: now)
    let first = k.alarms.mapValues(\.at)
    var changes = 0
    for i in 1...10 {
        let before = k.alarms.mapValues(\.at)
        k.renew(s, now: now + Double(i) * 60_000)
        if k.alarms.mapValues(\.at) != before { changes += 1 }
    }
    // new words: every alarm made again (same days, same times)
    k.renew(saved(title: "Suhoor"), now: now + 11 * 60_000)
    out(["count": first.count, "changes": changes, "sameAfterWords": k.alarms.mapValues(\.at) == first])

case "snooze":
    let fajr = base
    var chains: [[String: Any]] = []
    for minutes in [15.0, 30, 45, 60, 90] {
        var t = fajr - minutes * MIN
        var times: [Double] = [t]
        while let n = SuhoorPlanCore.snoozeAt(now: t, fajr: fajr) { times.append(n); t = n }
        chains.append(["minutes": minutes, "rings": times.count, "last": fajr - times.last!, "firstCanSnooze": SuhoorPlanCore.canSnooze(at: times[0], fajr: fajr)])
    }
    out(["chains": chains, "refusedAt": SuhoorPlanCore.snoozeAt(now: fajr - 10.5 * MIN, fajr: fajr) == nil, "edge": SuhoorPlanCore.snoozeAt(now: fajr - 11 * MIN, fajr: fajr) ?? -1])

case "pressed":
    // the review of 27 Dec: fifteen minutes before Fajr, «غفوة» pressed late in the ring: it comes again before Fajr, once
    let fajr = base
    func press(_ before: Double) -> Double { SuhoorPlanCore.pressedAt(now: fajr - before * MIN, fajr: fajr).map { (fajr - $0) / MIN } ?? -1 }
    let k = FakeKit()
    k.renew(saved(minutes: 15), now: base - DAY)
    k.tick(fajr - 15 * MIN)
    let again = k.snooze(day: dayKey(0), fajr: fajr, now: fajr - 10 * MIN) ?? -1
    k.renew(saved(minutes: 15), now: fajr - 9 * MIN)
    k.tick(fajr - 2 * MIN)
    out(["before": [15.0, 11, 10.9, 10, 5, 3, 2.9, 1, 0, -1].map(press), "again": (fajr - again) / MIN, "rung": k.rung.count, "beforeFajr": k.rung.allSatisfy { $0.at < fajr },
         "furtherSnooze": SuhoorPlanCore.canSnooze(at: again, fajr: fajr)])

case "off":
    let k = FakeKit()
    let other = UUID(uuidString: "4D55534C-494D-4144-8A52-202702080001")!
    k.alarms[other] = (base, false)
    k.renew(saved(), now: base - 2 * DAY)
    _ = k.snooze(day: dayKey(0), fajr: base, now: base - 40 * MIN)
    let had = k.alarms.count
    k.renew(saved(false), now: base - 39 * MIN)
    out(["had": had, "left": k.alarms.count, "otherKept": k.alarms[other] != nil])

case "ringing":
    // An open while it rings never cancels it, even past its minute (it is not wanted any more).
    let k = FakeKit()
    k.renew(saved(), now: base - DAY)
    let id = SuhoorPlanCore.alarmID(day: dayKey(0))!
    k.tick(base - 45 * MIN)
    k.renew(saved(), now: base - 44 * MIN)
    out(["kept": k.alarms[id]?.alerting == true])

case "limit":
    out(["both": "\(SuhoorPlanCore.giveUp(goalsSet: true, suhoorSet: true).map { "\($0)" } ?? "nil")",
         "suhoorOnly": "\(SuhoorPlanCore.giveUp(goalsSet: false, suhoorSet: true).map { "\($0)" } ?? "nil")",
         "none": "\(SuhoorPlanCore.giveUp(goalsSet: false, suhoorSet: false).map { "\($0)" } ?? "nil")"])

case "run72":
    // 72 hours on a fake clock from 2027-02-07 00:00Z (the eve of Ramadan), one-minute steps: opens every
    // 6 hours, a background refresh at odd hours, the first day snoozed twice then stopped, the others stopped at once
    // (each stop renews), and AlarmKit's limit met once by the prayers (prayersFull) on the second night.
    let k = FakeKit()
    let s = saved()
    let start = base - DAY - 2.25 * 3_600_000 // 2027-02-07T00:00Z
    var t = start
    var problems: [String] = []
    var snoozes = 0
    var pendingMax = 0
    var fullOnce = false
    k.renew(s, now: t)
    while t <= start + 72 * 3_600_000 {
        k.tick(t)
        for (id, a) in k.alarms where a.alerting {
            let isSnooze = SuhoorPlanCore.isSnooze(id)
            let slot = s.slots.first { SuhoorPlanCore.alarmID(day: $0.day) == id || SuhoorPlanCore.alarmID(day: $0.day, snooze: true) == id }!
            if a.at >= slot.fajr { problems.append("rang at or after Fajr \(slot.day)") }
            if t - a.at > 60_000 { problems.append("late \(slot.day) by \(t - a.at)") }
            if slot.day == dayKey(0) && snoozes < 2, let n = k.snooze(day: slot.day, fajr: slot.fajr, now: t) {
                snoozes += 1
                if n >= slot.fajr { problems.append("snooze past Fajr") }
            } else {
                k.stop(id)
                _ = isSnooze
                k.renew(s, now: t)
            }
        }
        let hour = Int((t - start) / 3_600_000)
        let onHour = (t - start).truncatingRemainder(dividingBy: 3_600_000) == 0
        if onHour && hour % 6 == 0 { k.renew(s, now: t) }
        if onHour && hour % 6 == 3 { k.renew(s, now: t) }
        if onHour && hour == 40 && !fullOnce { fullOnce = true; k.renew(s, now: t, prayersFull: true); k.renew(s, now: t + 60_000) }
        pendingMax = max(pendingMax, k.alarms.count)
        t += 60_000
    }
    let mains = k.rung.filter { !SuhoorPlanCore.isSnooze($0.id) }
    let byDay = Dictionary(grouping: mains, by: { $0.id })
    out(["problems": problems, "mainRings": mains.count, "daysRung": byDay.count, "twice": byDay.values.filter { $0.count > 1 }.count,
         "snoozeRings": k.rung.filter { SuhoorPlanCore.isSnooze($0.id) }.count, "pendingMax": pendingMax,
         "beforeRamadan": k.rung.filter { r in !(0..<29).contains { SuhoorPlanCore.alarmID(day: dayKey($0)) == r.id || SuhoorPlanCore.alarmID(day: dayKey($0), snooze: true) == r.id } }.count])

case "globals":
    // The announcement on a night the app is not opened: the page sent the day before Ramadan tagged for a server offset
    // of +1, the month's days for 0 and +1, and the 30th for 0 only. The background read decides which are set.
    let d = UserDefaults(suiteName: "suhoor-148-globals")!
    d.removePersistentDomain(forName: "suhoor-148-globals")
    var sv = saved(n: 0)
    let eve = SuhoorPlanCore.Slot(day: dayKey(-1), at: base - DAY - 45 * MIN, fajr: base - DAY, sub: "", globals: [1, 2])
    let month = slots(29).map { var x = $0; x.globals = [-1, 0, 1]; return x }
    let last = SuhoorPlanCore.Slot(day: dayKey(29), at: base + 29 * DAY - 45 * MIN, fajr: base + 29 * DAY, sub: "", globals: [-2, -1, 0])
    sv.slots = [eve] + month + [last]
    sv.global = 0
    let now = base - 2 * DAY
    let atZero = SuhoorPlanCore.wanted(sv, now: now, max: 60, defaults: d).map(\.day)
    SuhoorPlanCore.keepGlobal(1, d)
    let atOne = SuhoorPlanCore.wanted(sv, now: now, max: 60, defaults: d).map(\.day)
    // a failed read keeps the last value
    SuhoorPlanCore.keepGlobal(nil, d)
    let kept = SuhoorPlanCore.currentGlobal(sv, d)
    // untagged (an older page): every day
    var old = sv
    old.slots = old.slots.map { var x = $0; x.globals = nil; return x }
    let untagged = SuhoorPlanCore.wanted(old, now: now, max: 60, defaults: d).count
    d.removePersistentDomain(forName: "suhoor-148-globals")
    out(["zeroFirst": atZero.first ?? "", "zeroLast": atZero.last ?? "", "zeroN": atZero.count,
         "oneFirst": atOne.first ?? "", "oneLast": atOne.last ?? "", "oneN": atOne.count, "kept": kept ?? 99, "untagged": untagged,
         "pageOnly": SuhoorPlanCore.wanted(sv, now: now, max: 60, defaults: d).count])

case "parse":
    let cases = ["{\"offset\":1}", "{\"offset\":-1}", "{\"offset\":0}", "{\"offset\":5}", "{\"offset\":0.5}", "{}", "nonsense", "{\"offset\":\"1\"}"]
    out(["values": cases.map { SuhoorPlanCore.parseGlobal($0.data(using: .utf8)!).map { "\($0)" } ?? "nil" }])

case "fresher":
    // occasions-148 (fake-clock F2): the page's value with its read time, the background's with its own; the fresher kept
    let d = UserDefaults(suiteName: "suhoor-148-fresher")!
    d.removePersistentDomain(forName: "suhoor-148-fresher")
    SuhoorPlanCore.keepGlobal(0, d)                 // an old page, no time: kept while nothing with a time is
    let first = SuhoorPlanCore.currentGlobal(nil, d) ?? 99
    SuhoorPlanCore.keepGlobal(-1, at: 5000, d)      // the background read −1 at 5000
    SuhoorPlanCore.keepGlobal(0, at: 3000, d)       // the page, offline at an open, sends its older 0 (read at 3000)
    let afterOlder = SuhoorPlanCore.currentGlobal(nil, d) ?? 99
    SuhoorPlanCore.keepGlobal(0, d)                 // a value with no time never replaces one with a time
    let afterUntimed = SuhoorPlanCore.currentGlobal(nil, d) ?? 99
    SuhoorPlanCore.keepGlobal(1, at: 7000, d)       // a newer page read wins
    let afterNewer = SuhoorPlanCore.currentGlobal(nil, d) ?? 99
    d.removePersistentDomain(forName: "suhoor-148-fresher")
    out(["first": first, "afterOlder": afterOlder, "afterUntimed": afterUntimed, "afterNewer": afterNewer])

case "clock":
    // the review of 27 Dec: the phone's clock was set a month ahead when a read was made, then set back
    let d = UserDefaults(suiteName: "suhoor-148-clock")!
    d.removePersistentDomain(forName: "suhoor-148-clock")
    let now = 9000.0, ahead = now + 30 * DAY
    typealias C = SuhoorPlanCore
    C.keepGlobal(0, at: ahead, d, now: ahead)
    C.keepRamadanOn(true, at: ahead, d, now: ahead)
    C.keepEids(C.Eids(), at: ahead, d, now: ahead)
    // no call to fast takes that date for the month's word
    let readAt = C.currentGlobalAt(d, now: now) == nil
    // the announcement, read now, is taken: the offset, the switch, the Eid
    C.keepGlobal(1, at: now, d, now: now)
    C.keepRamadanOn(false, at: now, d, now: now)
    C.keepEids(C.Eids(fitr: "2027-03-09"), at: now, d, now: now)
    let taken: [Any] = [C.currentGlobal(nil, d) ?? 99, C.currentRamadanOn(nil, d), C.currentEids(d).fitr ?? "none", C.currentGlobalAt(d, now: now) ?? -1]
    // the page's own value kept from then replaces nothing
    C.keepGlobal(-2, at: ahead, d, now: now + 1000)
    C.keepEids(C.Eids(), at: ahead, d, now: now + 1000)
    let stands: [Any] = [C.currentGlobal(nil, d) ?? 99, C.currentEids(d).fitr ?? "none"]
    d.removePersistentDomain(forName: "suhoor-148-clock")
    // the same answers as Android's (worker/test/java/SuhoorRulesMain.java «fresher»)
    let rule = [C.fresher(9000, than: ahead, now: 9000), C.fresher(ahead, than: 8000, now: 9000), C.fresher(nil, than: ahead, now: 9000),
                C.fresher(9000 + 4 * MIN, than: 9000, now: 9000), C.fresher(nil, than: 5000, now: 9000), C.fresher(3000, than: 5000, now: 9000)]
    out(["readAt": readAt, "taken": taken, "stands": stands, "rule": rule])

case "refreshAt":
    // the review of 27 Dec: the server read again three hours before the night whose day a number moves (the first of Ramadan
    // and the thirtieth here), not twelve hours after the last read; the other nights ask for nothing of their own
    var s = saved(n: 30)
    for k in 0..<30 { s.slots[k].globals = k == 0 ? [0, 1, 2] : k == 29 ? [-2, -1, 0] : [-2, -1, 0, 1, 2] }
    func hours(_ now: Double, _ x: SuhoorPlanCore.Saved?) -> Double { SuhoorPlanCore.suhoorRefreshAt(x, now: now).map { ($0 - now) / 3_600_000 } ?? -1 }
    let first = s.slots[0].at, last = s.slots[29].at
    var plain = s, off = s
    for k in 0..<30 { plain.slots[k].globals = k % 2 == 0 ? nil : [-2, -1, 0, 1, 2] }
    off.on = false
    out(["eve": hours(first - 10 * 3_600_000, s), "near": hours(first - 2 * 3_600_000, s), "month": abs(hours(first + 1000, s) - (last - first - 1000) / 3_600_000 + 3) < 0.001,
         "eveOfEid": hours(last - 10 * 3_600_000, s), "after": hours(last + 1000, s), "plain": hours(first - 10 * 3_600_000, plain), "off": hours(first - 10 * 3_600_000, off), "none": hours(first, nil)])

case "ramadanOff":
    // occasions-148 review: the server's «ramadan» off reaches the alarms with the app closed
    let d = UserDefaults(suiteName: "suhoor-148-ramadan")!
    d.removePersistentDomain(forName: "suhoor-148-ramadan")
    var sl = slots(3)
    sl[0].ramadan = true; sl[1].ramadan = true    // the third: the person's own fast (no tag)
    var s = SuhoorPlanCore.Saved(on: true, sound: "default", title: "", stop: "", snooze: "", channel: "", slots: sl)
    let now = base - 2 * DAY
    let onCount = SuhoorPlanCore.wanted(s, now: now, defaults: d).count
    let parsed = [#"{"offset":0,"occasions":{"ramadan":{"on":false}}}"#, #"{"offset":0,"occasions":{"ramadan":{"on":true}}}"#, #"{"offset":0}"#, "oops"]
        .map { SuhoorPlanCore.parseRamadanOn(Data($0.utf8)).map { $0 ? "on" : "off" } ?? "nil" }
    SuhoorPlanCore.keepRamadanOn(false, at: 5000, d)           // the background read «off» at 5000
    let offCount = SuhoorPlanCore.wanted(s, now: now, defaults: d).map(\.day)
    SuhoorPlanCore.keepRamadanOn(true, at: 3000, d)            // an older page read never turns it back on
    let afterOlder = SuhoorPlanCore.currentRamadanOn(s, d)
    SuhoorPlanCore.keepRamadanOn(true, d)                      // nor one with no time
    let afterUntimed = SuhoorPlanCore.currentRamadanOn(s, d)
    SuhoorPlanCore.keepRamadanOn(true, at: 7000, d)            // a newer read does
    let afterNewer = SuhoorPlanCore.currentRamadanOn(s, d)
    d.removePersistentDomain(forName: "suhoor-148-ramadan")
    s.ramadanOn = false                                        // the page's own value when nothing is kept here
    let pageOff = SuhoorPlanCore.wanted(s, now: now, defaults: d).count
    let drop = SuhoorPlanCore.dropRamadan([("a", "suhoor", true), ("b", "suhoor", false), ("c", "fajr", true)], on: false)
    let keep = SuhoorPlanCore.dropRamadan([("a", "suhoor", true)], on: true)
    out(["onCount": onCount, "parsed": parsed, "offDays": offCount, "third": dayKey(2), "afterOlder": afterOlder, "afterUntimed": afterUntimed,
         "afterNewer": afterNewer, "pageOff": pageOff, "drop": drop, "keep": keep])

case "eidItem":
    // before iOS 26 the suhoor is a notification: the one of a day announced as an Eid, read with the app closed, goes
    typealias C = SuhoorPlanCore
    let at = 1_804_555_500_000.0                               // 9 March 2027, 04:25 in Riyadh
    func item(_ id: String, _ days: Double, _ kind: String = "suhoor", ramadan: Bool? = true) -> C.MoonItem { C.MoonItem(id: id, at: at + days * DAY, kind: kind, globals: [0], ramadan: ramadan) }
    func left(_ i: C.MoonItem, _ e: C.Eids, _ zone: String? = "Asia/Riyadh") -> Int { C.moonItem(i, e, zone: zone).globals.count }
    let fitr = C.Eids(fitr: "2027-03-09"), full = C.Eids(fitr: "2027-03-10"), adha = C.Eids(adha: "2027-05-16")
    // the plan: the Eid's own goes, the day before stays, a call to fast that evening is not the suhoor's
    let list = C.Moon(items: [item("28", -1), item("29", 0), item("30", 1), item("call", 0, "fastMonThu", ramadan: nil)])
    let pending = list.items.map { C.MoonPending(id: $0.id, at: $0.at, kind: $0.kind) }
    func removed(_ e: C.Eids) -> [String] {
        C.moonPlan(C.Moon(items: list.items.map { C.moonItem($0, e, zone: "Asia/Riyadh") }), pending: pending, global: 0, readAt: at - 9 * 3_600_000, ramadanOn: true, now: at - 9 * 3_600_000, keep: ["suhoor"]).remove
    }
    out(["announced": left(item("a", 0), fitr), "completed": left(item("a", 0), full), "none": left(item("a", 0), C.Eids()),
         // the day is the place's own: that moment is still the 8th in Honolulu
         "honolulu": left(item("a", 0), fitr, "Pacific/Honolulu"), "honoluluEid": left(item("a", 0), C.Eids(fitr: "2027-03-08"), "Pacific/Honolulu"),
         "ownFast": left(item("a", 1, ramadan: nil), fitr), "stillRamadan": left(item("a", 1), fitr),
         "adha": (67...72).map { left(item("a", Double($0), ramadan: nil), adha) }, "other": left(item("a", 0, "fastMonThu", ramadan: nil), fitr),
         "plan": removed(fitr), "planFull": removed(full), "planNone": removed(C.Eids())])

case "eidMidnight":
    // where Fajr comes soon after midnight a suhoor 90 minutes before it rings the evening before: it is of the next day's
    // fast, which its id names. The Adha of 2027, in Vienna, 23:58
    typealias C = SuhoorPlanCore
    let e = C.Eids(adha: "2027-05-16")
    func evening(_ day: Int, _ id: String) -> Int {
        let at = ISO8601DateFormatter().date(from: "2027-05-\(day)T21:58:00Z")!.timeIntervalSince1970 * 1000
        return C.moonItem(C.MoonItem(id: id, at: at, kind: "suhoor", globals: [0], ramadan: nil), e, zone: "Europe/Vienna").globals.count
    }
    // the ids of the suhoors of 15 to 20 May 2027 (the page's: bells.ts alertId), each rung the evening before
    let ids = CommandLine.arguments[2].split(separator: ",").map(String.init)
    out(["left": zip(14...19, ids).map { evening($0, $1) }, "sameDay": evening(19, ids[4]), "noNumber": evening(19, "a")])

case "closed":
    // the review of 27 Dec: the app not opened for sixty days, before iOS 26. The page's plan held a week of the five prayers and a
    // daily reminder beside them; the days after it are its list (web/src/native/later-ios.ts), put in by the background refresh, every
    // twelve hours here (AlertPlanner.moonNow later). The thirtieth suhoor is one number's alone, and the number moves away from it.
    typealias C = SuhoorPlanCore
    let every = [-2, -1, 0, 1, 2]
    let kinds = ["fajr", "dhuhr", "asr", "maghrib", "isha"], hours = [0.0, 7, 10, 13, 15]
    let start = base - 3_600_000
    var all: [C.MoonItem] = []
    for k in 0..<60 {
        for (n, kind) in kinds.enumerated() { all.append(C.MoonItem(id: "\(k * 32 + n + 1)", at: base + Double(k) * DAY + hours[n] * 3_600_000, kind: kind, globals: every)) }
        if k < 30 { all.append(C.MoonItem(id: "\(k * 32 + 20)", at: base + Double(k) * DAY - 45 * MIN, kind: "suhoor", globals: k == 29 ? [0] : every, ramadan: true)) }
    }
    all.sort { $0.at < $1.at }
    let inPlan = 8
    let cut = base + Double(inPlan) * DAY - 3_600_000
    let later = C.Moon(items: all.filter { $0.at >= cut })
    var held: [C.MoonPending] = []
    for i in all where i.at < cut { held.append(C.MoonPending(id: i.id, at: i.at, kind: i.kind)) }
    for k in 0..<inPlan { held.append(C.MoonPending(id: "\(k * 32 + 30)", at: base + Double(k) * DAY + 3_600_000, kind: "adhkarMorning")) }
    let planned = held.count
    let d = UserDefaults(suiteName: "suhoor-148-later")!
    d.removePersistentDomain(forName: "suhoor-148-later")
    C.saveMoon(later, d, key: C.laterKey)
    let kept = C.loadMoon(d, key: C.laterKey) == later && C.loadMoon(d) == nil
    var rung: [String: Int] = [:], most = held.count, addedAfterFull = 0
    var t = start
    while t < base + 60 * DAY {
        let ch = C.moonPlan(C.loadMoon(d, key: C.laterKey), pending: held, global: t > base + 20 * DAY ? -1 : 0, readAt: t, ramadanOn: true, now: t, keep: ["fajr", "dhuhr", "asr", "maghrib", "isha", "sunrise", "suhoor"], cap: C.laterCap)
        if held.count >= C.laterCap { addedAfterFull += ch.add.count }
        held.removeAll { ch.remove.contains($0.id) }
        held += ch.add.map { C.MoonPending(id: $0.id, at: $0.at, kind: $0.kind) }
        most = max(most, held.count)
        t += 12 * 3_600_000
        for p in held where p.at! <= t { rung[p.id, default: 0] += 1 }
        held.removeAll { $0.at! <= t }
    }
    C.saveMoon(nil, d, key: C.laterKey)
    let gone = d.data(forKey: C.laterKey) == nil
    d.removePersistentDomain(forName: "suhoor-148-later")
    out(["kept": kept, "gone": gone, "planned": planned, "missed": all.filter { rung[$0.id] == nil }.map(\.id), "twice": rung.values.filter { $0 > 1 }.count, "most": most, "over": addedAfterFull])

case "justRang":
    // occasions-148 (fake-clock run 2, inv 7): a suhoor that rang under two minutes ago still keeps a goal away
    let s = SuhoorPlanCore.Saved(on: true, sound: "default", title: "", stop: "", snooze: "", channel: "", slots: slots(1))
    let at = s.slots[0].at
    var off = s; off.on = false
    out(["before": SuhoorPlanCore.justRang(s, now: at - 1000).count, "at": SuhoorPlanCore.justRang(s, now: at).count,
         "after30": SuhoorPlanCore.justRang(s, now: at + 30_000).count, "after120": SuhoorPlanCore.justRang(s, now: at + 120_000).count,
         "off": SuhoorPlanCore.justRang(off, now: at + 30_000).count])

case "stop":
    let d = UserDefaults(suiteName: "suhoor-148-stop")!
    d.removePersistentDomain(forName: "suhoor-148-stop")
    let none = SuhoorPlanCore.lastStop(d)
    SuhoorPlanCore.noteStop(now: 2000, d)
    SuhoorPlanCore.noteStop(now: 1000, d) // a clock set back never moves it back
    let v = SuhoorPlanCore.lastStop(d)
    d.removePersistentDomain(forName: "suhoor-148-stop")
    out(["none": none == nil, "last": v ?? -1])

default:
    print("{}")
}
