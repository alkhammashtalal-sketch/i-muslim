import Foundation

// «منبّه السحور» (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §2; web/src/native/suhoor.ts): the rules of
// the alarms on the iPhone, pure Foundation, so worker/test/suhoor-ios-148.test.ts compiles and runs them on the Mac
// with a fake clock. The page computes the days (Ramadan by Umm al-Qura with the offsets, the optional days without a
// day «لا يُصام») and hands them here with their words (SuhoorAlarm.configure); this side keeps them, sets the next
// `days` as AlarmKit alarms (SuhoorAlarm.swift), and renews them at every open, write, background refresh and stop.
//   - Each day's alarm has its own id, stable from one renewal to the next: «MUSLIM SU», the date, 0000; its snooze the
//     same with 0001. Never the Fajr alarm's or the adhan's prefix, so neither renewal touches the other.
//   - «غفوة»: ten minutes, and only while it rings at least a minute before that day's Fajr adhan (suhoor.ts
//     snoozeUntil): the snoozed alarm offers a further snooze only if that one would fit too.
//   - AlarmKit's limit has no number: when a prayer's alarm meets it, the goals' alarms go first, then the suhoor's;
//     a prayer's never (giveUp).
//   - Never the adhan's sound: the system's alarm sound, or the app's calm tone.
//   - The server's Hijri offset (after the Supreme Court's announcement) may change on a night the app is not opened:
//     the page sends each day with the server offsets under which it is a fasting day (`globals`), and the background
//     refresh reads the offset again (/api/config/hijri) into `globalKey`, keeping the last good value on any failure;
//     only the days of the offset in force are set.
//   - The last alarm stopped (the suhoor's, the Fajr alarm's, an adhan's, a goal's) is kept (`stopKey`) for the page's
//     rating rules: no rating asked within half an hour of it (review-rules.ts ALARM_STOP_MS).

enum SuhoorPlanCore {
    struct Slot: Codable, Equatable {
        var day: String         // 2027-02-08, the place's date of the fast
        var at: Double          // ms
        var fajr: Double        // ms, that day's Fajr adhan
        var sub: String         // «أذان الفجر ٤:٤٢ ص», as the page writes it
        /// The server offsets (−2…2) under which this is a fasting day; nil: under every one.
        var globals: [Int]? = nil
        /// A Ramadan day: dropped while the server's «ramadan» is off (occasions-148 review; suhoor.ts SuhoorNative).
        var ramadan: Bool? = nil
    }

    struct Saved: Codable, Equatable {
        var on: Bool
        var sound: String       // "default" | "gentle"
        var title: String
        var stop: String
        var snooze: String
        var channel: String
        var slots: [Slot]
        /// The server offset the page read (its last good value), and where to read it again.
        var global: Int? = nil
        var hijriUrl: String? = nil
        /// The server's «ramadan» switch the page read with the offset; nil: on.
        var ramadanOn: Bool? = nil
        /// The place's time zone (suhoor.ts SuhoorNative): an Eid announced for it takes its day's alarm away.
        var zone: String? = nil
    }

    static let key = "muslim.suhoor.v1"
    static let signatureKey = "muslim.suhoor.signature"
    /// The alarms set at once (FajrAlarmConfig.days); the page keeps 60 days here.
    static let days = 14
    static let leadMs: Double = 60_000
    static let snoozeMs: Double = 600_000
    static let snoozeMarginMs: Double = 60_000
    /// No goal's alarm within this of a suhoor alarm (goals.md (ب)6).
    static let apartMs: Double = 120_000

    /// The server's Hijri offset as last read here or by the page; a failed read never changes it.
    static let globalKey = "muslim.hijri.global"
    /// When an alarm was last stopped (ms).
    static let stopKey = "muslim.alarm.lastStop"

    static func load(_ d: UserDefaults = .standard) -> Saved? {
        guard let data = d.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(Saved.self, from: data)
    }

    static func save(_ s: Saved, _ d: UserDefaults = .standard) {
        if let data = try? JSONEncoder().encode(s) { d.set(data, forKey: key) }
    }

    /// Never turned on here: AlarmKit is not touched at all.
    static func untouched(_ d: UserDefaults = .standard) -> Bool {
        (load(d)?.on ?? false) == false && d.string(forKey: signatureKey) == nil
    }

    // MARK: ids

    static let idPrefix = "4D55534C-494D-5355-8A52-"
    static func alarmID(day: String, snooze: Bool = false) -> UUID? {
        let digits = day.filter(\.isNumber)
        guard digits.count == 8 else { return nil }
        return UUID(uuidString: idPrefix + digits + (snooze ? "0001" : "0000"))
    }
    static func isOurs(_ id: UUID) -> Bool { id.uuidString.hasPrefix(idPrefix) }
    static func isSnooze(_ id: UUID) -> Bool { isOurs(id) && id.uuidString.hasSuffix("0001") }

    // MARK: what to set

    /// The next `max` days' alarms after `now` (+ the lead), one a day, in time order; none while it is off. Only the
    /// days of the server offset in force (`global`, else the one kept, else the page's).
    static func wanted(_ s: Saved?, now: Double, max: Int = days, global: Int? = nil, defaults d: UserDefaults = .standard) -> [Slot] {
        guard let s = s, s.on, max > 0 else { return [] }
        let g = global ?? currentGlobal(s, d)
        let ramadanOn = currentRamadanOn(s, d)
        let eids = currentEids(d)
        var seen = Set<String>()
        var out: [Slot] = []
        for slot in s.slots.sorted(by: { $0.at < $1.at }) where slot.at > now + leadMs && slot.at < slot.fajr && !seen.contains(slot.day)
            && (g == nil || slot.globals == nil || slot.globals!.contains(g!)) && (ramadanOn || slot.ramadan != true)
            && !offByEid(slot, eids) {
            seen.insert(slot.day)
            out.append(slot)
            if out.count >= max { break }
        }
        return out
    }

    /// «غفوة» pressed at `now`: the alarm again ten minutes later, or nil when that would not ring a minute before Fajr.
    static func snoozeAt(now: Double, fajr: Double) -> Double? {
        let at = now + snoozeMs
        return at <= fajr - snoozeMarginMs ? at : nil
    }

    /// What a press on «غفوة» gets. The button is offered as the ring begins and may be pressed minutes later, when ten more no
    /// longer fit: then the alarm again two minutes before Fajr (clear of its adhan), when that is still a minute away; else nil.
    static func pressedAt(now: Double, fajr: Double) -> Double? {
        if let at = snoozeAt(now: now, fajr: fajr) { return at }
        let last = fajr - apartMs
        return last >= now + leadMs ? last : nil
    }

    /// Whether an alarm ringing at `at` may show «غفوة».
    static func canSnooze(at: Double, fajr: Double) -> Bool { snoozeAt(now: at, fajr: fajr) != nil }

    /// What the set alarms were made with: a change of sound or words makes them all again.
    static func signature(_ s: Saved) -> String { "\(s.sound)|\(s.title)|\(s.stop)|\(s.snooze)" }

    struct Existing: Equatable {
        var id: UUID
        var at: Double?
        var alerting = false
    }

    struct Diff: Equatable {
        var cancel: [UUID]
        var add: [Slot]
    }

    /// Exactly the wanted alarms: one at its day's minute stays (if made with the same words); any other main alarm of
    /// ours goes; a wanted day not set is added. One ringing now stays until it is stopped or snoozed. A snooze waits
    /// while it is ahead and the suhoor is on; off, it goes too. Others' alarms are never touched.
    static func reconcile(existing: [Existing], wanted: [Slot], sameWords: Bool, on: Bool, now: Double) -> Diff {
        var keep = Set<UUID>()
        var cancel: [UUID] = []
        let want = Dictionary(wanted.compactMap { s in alarmID(day: s.day).map { ($0, s) } }, uniquingKeysWith: { a, _ in a })
        for e in existing where isOurs(e.id) {
            if e.alerting { keep.insert(e.id); continue }
            if isSnooze(e.id) {
                if on, let at = e.at, at > now { keep.insert(e.id) } else { cancel.append(e.id) }
                continue
            }
            if sameWords, let s = want[e.id], let at = e.at, abs(at - s.at) < 1000 { keep.insert(e.id) } else { cancel.append(e.id) }
        }
        let add = wanted.filter { s in alarmID(day: s.day).map { !keep.contains($0) } ?? false }
        return Diff(cancel: cancel, add: add)
    }

    // MARK: AlarmKit's limit

    enum Room: Equatable { case goals, suhoor }
    /// A prayer's alarm met the limit: what goes to make room, in order (the goals', then the suhoor's); nil when nothing
    /// of the two is set and the prayers keep what they have.
    static func giveUp(goalsSet: Bool, suhoorSet: Bool) -> Room? {
        if goalsSet { return .goals }
        if suhoorSet { return .suhoor }
        return nil
    }

    // MARK: the server's offset

    static func clampGlobal(_ n: Int) -> Int { Swift.max(-2, Swift.min(2, n)) }
    /// The offset in force: the one read here last, else the page's.
    static func currentGlobal(_ s: Saved?, _ d: UserDefaults = .standard) -> Int? {
        if let n = d.object(forKey: globalKey) as? Int { return clampGlobal(n) }
        return s?.global.map(clampGlobal)
    }
    /// /api/config/hijri's answer, `{"offset": n}`: n within −2…2, or nil for anything else (then nothing changes).
    static func parseGlobal(_ data: Data) -> Int? {
        guard let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let n = o["offset"] as? NSNumber else { return nil }
        let v = n.doubleValue
        guard v.isFinite, v == v.rounded() else { return nil }
        return clampGlobal(Int(v))
    }
    /// A read's time as it may be believed at `now`; nil for one dated after now: the phone's clock was set ahead when it was
    /// made, and set back since, and such a date would refuse every read until its own day came (the server's review of 27
    /// Dec, 5). Five minutes are left for a clock the network sets right. As Android's SuhoorRules.dated and `fresher`.
    static func dated(_ at: Double?, now: Double) -> Double? { at.flatMap { $0 > now + 300_000 ? nil : $0 } }
    /// Whether a value read at `at` (nil: no time) replaces the one kept, read at `had`.
    static func fresher(_ at: Double?, than had: Double?, now: Double) -> Bool {
        guard let kept = dated(had, now: now) else { return true }
        return (dated(at, now: now) ?? -.infinity) >= kept
    }
    /// When the value kept was read from the server (ms, this phone's clock; occasions-148, fake-clock F2).
    static let globalAtKey = "muslim.hijri.global.at"
    /// Keep a value read (the page's, or the background's); nil keeps the last one. `at`: when it was read from the
    /// server. An older read never replaces a newer one (the page offline at an open sends its last good value, which
    /// may be older than this side's background read), and a value with no time (the page never read the server)
    /// never replaces one read with a time (`fresher`).
    static func keepGlobal(_ n: Int?, at: Double? = nil, _ d: UserDefaults = .standard, now: Double = Date().timeIntervalSince1970 * 1000) {
        guard let n = n, fresher(at, than: d.object(forKey: globalAtKey) as? Double, now: now) else { return }
        d.set(clampGlobal(n), forKey: globalKey)
        if let at = at { d.set(at, forKey: globalAtKey) }
    }

    // MARK: the server's «ramadan» switch (occasions-148 review: the kill switch reaches the alarms with the app closed)

    static let ramadanOnKey = "muslim.occasions.ramadan.on"
    static let ramadanOnAtKey = "muslim.occasions.ramadan.on.at"
    /// The switch in force: the one read here last, else the page's, else on.
    static func currentRamadanOn(_ s: Saved?, _ d: UserDefaults = .standard) -> Bool {
        if let b = d.object(forKey: ramadanOnKey) as? Bool { return b }
        return s?.ramadanOn ?? true
    }
    /// /api/config/hijri's answer: false when `occasions.ramadan.on` is false, true for any other well-formed answer
    /// (no `occasions`: an older server, on), nil when the answer is not well formed (then nothing changes). An answer
    /// whose offset is missing or spoilt still has its `occasions`: a switch turned off always arrives (store.ts).
    static func parseRamadanOn(_ data: Data) -> Bool? {
        guard let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
        let occasions = o["occasions"] as? [String: Any]
        guard occasions != nil || parseGlobal(data) != nil else { return nil }
        let r = occasions?["ramadan"] as? [String: Any]
        return (r?["on"] as? Bool) != false
    }
    /// Keep a switch read, by keepGlobal's rule: an older read never replaces a newer one, one without a time never one with.
    static func keepRamadanOn(_ b: Bool?, at: Double? = nil, _ d: UserDefaults = .standard, now: Double = Date().timeIntervalSince1970 * 1000) {
        guard let b = b, fresher(at, than: d.object(forKey: ramadanOnAtKey) as? Double, now: now) else { return }
        d.set(b, forKey: ramadanOnKey)
        if let at = at { d.set(at, forKey: ramadanOnAtKey) }
    }
    // MARK: the two Eids, announced by the server and never computed (occasions/engine.ts, occasions/eid-rule.ts)

    /// The civil days announced to this person, «2027-03-09»; nil: not announced.
    struct Eids: Codable, Equatable {
        var fitr: String? = nil
        var adha: String? = nil
    }
    static let eidsKey = "muslim.occasions.eids"
    static let eidsAtKey = "muslim.occasions.eids.at"
    static func currentEids(_ d: UserDefaults = .standard) -> Eids {
        guard let data = d.data(forKey: eidsKey), let e = try? JSONDecoder().decode(Eids.self, from: data) else { return Eids() }
        return e
    }
    /// The zones the person is known by: the place's, as the page gave it, and the phone's own.
    static func ownZones(_ s: Saved?, phone: String = TimeZone.current.identifier) -> [String] {
        [s?.zone, phone].compactMap { $0 }
    }
    /// /api/config/hijri's answer: an Eid with `on` true, a real day, and every zone of the person among its zones (the
    /// Kingdom's alone when it names none); nil when the answer has no `occasions` (then nothing changes).
    static func parseEids(_ data: Data, zones own: [String]) -> Eids? {
        guard let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let all = o["occasions"] as? [String: Any] else { return nil }
        func day(_ key: String) -> String? {
            guard let e = all[key] as? [String: Any], (e["on"] as? Bool) == true, let date = e["date"] as? String, addDays(date, 0) == date else { return nil }
            let zones = e["zones"] == nil ? ["Asia/Riyadh"] : (e["zones"] as? [Any] ?? []).compactMap { $0 as? String }
            return !own.isEmpty && own.allSatisfy(zones.contains) ? date : nil
        }
        return Eids(fitr: day("eidFitr"), adha: day("eidAdha"))
    }
    /// Keep the Eids read, by keepGlobal's rule: an older read never replaces a newer one.
    static func keepEids(_ e: Eids?, at: Double, _ d: UserDefaults = .standard, now: Double = Date().timeIntervalSince1970 * 1000) {
        guard let e = e, let data = try? JSONEncoder().encode(e), fresher(at, than: d.object(forKey: eidsAtKey) as? Double, now: now) else { return }
        d.set(data, forKey: eidsKey)
        d.set(at, forKey: eidsAtKey)
    }
    /// The civil day `k` days after «2027-03-09», or nil for what is no real day.
    static func addDays(_ day: String, _ k: Int) -> String? {
        let p = day.split(separator: "-").compactMap { Int($0) }
        guard day.count == 10, p.count == 3 else { return nil }
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(secondsFromGMT: 0)!
        guard let t = c.date(from: DateComponents(year: p[0], month: p[1], day: p[2])), let u = c.date(byAdding: .day, value: k, to: t) else { return nil }
        let x = c.dateComponents([.year, .month, .day], from: u)
        return String(format: "%04d-%02d-%02d", x.year!, x.month!, x.day!)
    }
    /// No suhoor before the day of an Eid announced or the three days of Tashreeq after the Adha; and no Ramadan day from
    /// the day of the Fitr on (the calendar may still count one).
    static func offByEid(_ slot: Slot, _ e: Eids) -> Bool {
        if let f = e.fitr, slot.day == f || (slot.ramadan == true && slot.day > f && slot.day <= (addDays(f, 40) ?? f)) { return true }
        if let a = e.adha, let last = addDays(a, 3), slot.day >= a && slot.day <= last { return true }
        return false
    }

    /// Before iOS 26 (the suhoor as notifications): the pending ones to take away while «ramadan» is off, those the page
    /// marked a Ramadan day (notify.ts `extra.ramadan`).
    static func dropRamadan(_ pending: [(id: String, kind: String, ramadan: Bool)], on: Bool) -> [String] {
        on ? [] : pending.filter { $0.kind == "suhoor" && $0.ramadan }.map(\.id)
    }

    // MARK: the fasting alerts that follow the announcement (web/src/native/fasting-moon.ts; the review of 24 Dec)

    /// One notification that is right only under some of the server's offsets, as the page made it (`json`: the plugin's
    /// notification). `needs`: a call to fast on an evening that could be the eve of an Eid or of a day of Tashreeq waits
    /// for an offset read at or after this (ms). `ramadan`: a Ramadan day's suhoor (before iOS 26).
    struct MoonItem: Codable, Equatable {
        var id: String
        var at: Double
        var kind: String
        var globals: [Int]
        var needs: Double? = nil
        var ramadan: Bool? = nil
        var json: String = ""
    }
    struct Moon: Codable, Equatable {
        var hijriUrl: String? = nil
        var items: [MoonItem]
    }
    static let moonKey = "muslim.moon.v1"
    /// The address the page gave, when it is one of the web.
    static func webAddress(_ s: String?) -> String? { s.flatMap { $0.hasPrefix("https://") || $0.hasPrefix("http://") ? $0 : nil } }
    static func loadMoon(_ d: UserDefaults = .standard, key: String = moonKey) -> Moon? {
        d.data(forKey: key).flatMap { try? JSONDecoder().decode(Moon.self, from: $0) }
    }
    /// The page's list with each plan; nil (nothing depends on the offset): nothing kept.
    static func saveMoon(_ m: Moon?, _ d: UserDefaults = .standard, key: String = moonKey) {
        if let m = m, !m.items.isEmpty, let data = try? JSONEncoder().encode(m) { d.set(data, forKey: key) } else { d.removeObject(forKey: key) }
    }
    /// The prayers and the suhoor of the days after the page's plan (web/src/native/later-ios.ts), in the same form and by the same
    /// rule: the nearest first into the room the alerts gone by have left, with no page to plan them. A prayer is right under
    /// every offset. Eight of the 64 are left for the calls to fast and the suhoor that an announcement brings.
    static let laterKey = "muslim.later.v1"
    static let laterCap = 56
    /// The next one ahead, for the time of the background refresh; nil when none is.
    static func moonNext(_ m: Moon?, now: Double) -> Double? { m?.items.map(\.at).filter { $0 > now }.min() }
    /// The refresh asked for this long before the next one, never sooner than half an hour from now.
    static let moonBeforeMs: Double = 3 * 3_600_000
    static func moonRefreshAt(_ m: Moon?, now: Double) -> Double? { moonNext(m, now: now).map { Swift.max($0 - moonBeforeMs, now + 1_800_000) } }
    /// The same for the suhoor's alarms (iOS 26), before the next night whose day is a fast under some of the server's offsets and
    /// not under others (the first of Ramadan, the thirtieth, the white days), whichever is in force now: without it the read
    /// came twelve hours after the last, and an Eid announced in the evening let the suhoor ring on its morning (the review of
    /// 27 Dec). The other nights keep the twelve hours, so the system's budget for refreshes is there on these.
    static func suhoorRefreshAt(_ s: Saved?, now: Double) -> Double? {
        guard let s = s, s.on, let next = s.slots.filter({ $0.at > now && ($0.globals.map { Set($0).count < 5 } ?? false) }).map(\.at).min() else { return nil }
        return Swift.max(next - moonBeforeMs, now + 1_800_000)
    }
    /// Before iOS 26: a suhoor's notification on a day announced as an Eid (offByEid) is right under no number. The day is the
    /// place's at that moment, but for one that rings before midnight (a Fajr soon after it, 90 minutes before): that one is
    /// of the next day's fast, which its id names (web/src/native/bells.ts alertId: the day's number, DAY_SLOTS of them each).
    static func moonItem(_ i: MoonItem, _ e: Eids, zone: String?) -> MoonItem {
        guard i.kind == "suhoor" else { return i }
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = zone.flatMap { TimeZone(identifier: $0) } ?? .current
        let d = cal.dateComponents([.year, .month, .day], from: Date(timeIntervalSince1970: i.at / 1000))
        var day = String(format: "%04d-%02d-%02d", d.year!, d.month!, d.day!)
        if let n = Int(i.id), n > 0, let next = addDays(day, 1), addDays("1970-01-01", (n - 1) / 32) == next { day = next }
        guard offByEid(Slot(day: day, at: i.at, fajr: i.at, sub: "", ramadan: i.ramadan), e) else { return i }
        var off = i
        off.globals = []
        return off
    }

    struct MoonPending: Equatable {
        var id: String
        var at: Double?
        var kind: String
    }
    struct MoonChange: Equatable {
        var remove: [String] = []
        var add: [MoonItem] = []
    }
    /// What the offset in force changes among the pending notifications: one of the list not right under it goes; one that
    /// is right and not pending is added, when its wait is over (`readAt`: when the offset was read from the server), never
    /// a Ramadan suhoor while «ramadan» is off, never within `marginMs`. The system keeps `cap` pending: with no room a call
    /// to fast is not added, and a suhoor takes the place of the farthest alert after it that is not of `keep` (the
    /// prayers' and the suhoor's). No offset known: nothing changes.
    static func moonPlan(_ m: Moon?, pending: [MoonPending], global: Int?, readAt: Double?, ramadanOn: Bool, now: Double, keep: Set<String>, cap: Int = 64, marginMs: Double = 5_000) -> MoonChange {
        var c = MoonChange()
        guard let m = m, let g = global else { return c }
        var left = pending
        func right(_ i: MoonItem) -> Bool { i.globals.contains(g) }
        for i in m.items where !right(i) && left.contains(where: { $0.id == i.id && $0.at == i.at }) {
            left.removeAll { $0.id == i.id }
            c.remove.append(i.id)
        }
        for i in m.items.sorted(by: { $0.at < $1.at }) where right(i) && i.at > now + marginMs {
            if i.ramadan == true && !ramadanOn { continue }
            if let needs = i.needs, (readAt ?? -.infinity) < needs { continue }
            if left.contains(where: { $0.id == i.id }) { continue }
            if left.count >= cap {
                guard i.kind == "suhoor", let far = left.filter({ !keep.contains($0.kind) && ($0.at ?? 0) > i.at }).max(by: { ($0.at ?? 0) < ($1.at ?? 0) }) else { continue }
                left.removeAll { $0.id == far.id }
                c.remove.append(far.id)
            }
            left.append(MoonPending(id: i.id, at: i.at, kind: i.kind))
            c.add.append(i)
        }
        // one replaced under its own id is only added: the system replaces it
        c.remove.removeAll { id in c.add.contains { $0.id == id } }
        return c
    }
    static func currentGlobalAt(_ d: UserDefaults = .standard, now: Double = Date().timeIntervalSince1970 * 1000) -> Double? {
        dated(d.object(forKey: globalAtKey) as? Double, now: now)
    }

    // MARK: an alarm stopped

    static func noteStop(now: Double = Date().timeIntervalSince1970 * 1000, _ d: UserDefaults = .standard) {
        d.set(Swift.max(now, lastStop(d) ?? 0), forKey: stopKey)
    }
    static func lastStop(_ d: UserDefaults = .standard) -> Double? { d.object(forKey: stopKey) as? Double }

    /// The goals keep away from these times by `apartMs` (with the prayers' alarms').
    static func busy(_ s: Saved?, now: Double) -> [Double] { wanted(s, now: now).map(\.at) }

    /// A suhoor that rang within `apartMs`: its alarm has left AlarmKit's list, and the renewal its stop starts would
    /// otherwise set a goal's alarm a minute after it (occasions-148, fake-clock run 2, invariant 7). The goals keep away
    /// from these too.
    static func justRang(_ s: Saved?, now: Double) -> [Double] {
        guard let s = s, s.on else { return [] }
        return s.slots.map(\.at).filter { $0 <= now && $0 > now - apartMs }
    }
}
