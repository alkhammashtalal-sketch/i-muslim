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

enum SuhoorPlanCore {
    struct Slot: Codable, Equatable {
        var day: String         // 2027-02-08, the place's date of the fast
        var at: Double          // ms
        var fajr: Double        // ms, that day's Fajr adhan
        var sub: String         // «أذان الفجر ٤:٤٢ ص», as the page writes it
    }

    struct Saved: Codable, Equatable {
        var on: Bool
        var sound: String       // "default" | "gentle"
        var title: String
        var stop: String
        var snooze: String
        var channel: String
        var slots: [Slot]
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

    /// The next `max` days' alarms after `now` (+ the lead), one a day, in time order; none while it is off.
    static func wanted(_ s: Saved?, now: Double, max: Int = days) -> [Slot] {
        guard let s = s, s.on, max > 0 else { return [] }
        var seen = Set<String>()
        var out: [Slot] = []
        for slot in s.slots.sorted(by: { $0.at < $1.at }) where slot.at > now + leadMs && slot.at < slot.fajr && !seen.contains(slot.day) {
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

    /// The goals keep away from these times by `apartMs` (with the prayers' alarms').
    static func busy(_ s: Saved?, now: Double) -> [Double] { wanted(s, now: now).map(\.at) }
}
