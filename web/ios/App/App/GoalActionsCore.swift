import Foundation

// The rules of the goals' reminders on the iPhone (add-on 0072-add280; GoalReminders.swift does the system's part).
// Pure Foundation, so worker/test/goals-280.test.ts compiles and runs this same file on the Mac.
//   - «تم» under a goal's reminder, on the Apple Watch, or on its alarm keeps {goal, day} in a small box on the phone
//     (UserDefaults, writable while the phone is locked after its first unlock, as the prayers' «صليت»); the page takes
//     the box into «أهدافي» when it opens (web/src/native/goal-device.ts mergeGoalInbox).
//   - «ذكّرني بعد ١٠ دقائق» makes one notification ten minutes later with the reminder's words and sound and «تم» alone
//     under it; its id is text, so the page's plan, which cancels and makes its own numbered alerts, never touches it.
//   - The background refresh adds the goals' notifications of the days ahead, which the page kept here, into the room
//     the 64 leave (topUp): never more than the room, never in a prayer's place, never a day already marked done.
//   - «منبّه» (iOS 26): the alarms wanted (wantedAlarms) are those of the horizon, not of a day done, never within
//     `apart` seconds of a prayer's alarm (AlarmKit decides alone which of two alarms of one minute is heard: «Which
//     alarm would get activated when multiple alarms are scheduled for the same time is non-deterministic», Apple's
//     AlarmKit FAQ, developer.apple.com/forums/thread/797158; one of them may stay silent, thread 855535), one a minute
//     among the goals, at most `alarmCap`; the others come as notifications.

enum GoalActionsCore {
    /// web/src/native/notify.ts GOAL_CATEGORY, and the snoozed reminder's.
    static let category = "muslim-goal"
    static let laterCategory = "muslim-goal-later"
    static let doneAction = "muslim.goal.done"
    static let snoozeAction = "muslim.goal.snooze"
    static let snoozeSeconds: TimeInterval = 600
    static let inboxKey = "muslim.goals.inbox.v1"
    static let wordsKey = "muslim.goals.words.v1"
    /// The goals' notifications of the days ahead (the page's plan), and their alarms (iOS 26).
    static let itemsKey = "muslim.goals.items.v1"
    static let alarmItemsKey = "muslim.goals.alarms.v1"
    static let inboxMax = 120
    /// web/src/native/goal-budget.ts GOAL_DAYS, and iOS's own limit (bells.ts IOS_PENDING_LIMIT).
    static let horizonDays = 3
    static let pendingLimit = 64
    static let calmSound = "muslim-calm.caf"
    static let silentSound = "muslim-silence.caf"
    /// daily/goal-reminders.ts GOAL_ID_BASE, GOAL_SLOTS and TIME_IDS: id = base + (day number × slots + slot) × timeIDs
    /// + the time's place in the goal's day. The first pass's ids (legacyBase + day number × slots + slot) are not
    /// alarms any more.
    static let idBase = 1_600_000_000
    static let legacyBase = 1_500_000_000
    static let slots = 64
    static let timeIDs = 8
    /// A goal's alarm never this near a prayer's (seconds), and the goals' alarms set at once at most.
    static let apart: Double = 120
    static let alarmCap = 32
    static let dayMs = 86_400_000.0

    struct Mark: Codable, Equatable { var goal: String; var day: String }

    struct Words: Codable, Equatable {
        var done: String
        var snooze: String
        var stop: String
        /// The alarm's own snooze button («غفوة»); absent in what the first pass kept.
        var snoozeAlarm: String?
        /// Until the page has told its language, the Arabic.
        static let fallback = Words(done: "تم", snooze: "ذكّرني بعد ١٠ دقائق", stop: "إيقاف", snoozeAlarm: "غفوة")
        var alarmSnooze: String { (snoozeAlarm?.isEmpty == false ? snoozeAlarm : nil) ?? Words.fallback.snoozeAlarm! }
    }

    /// One reminder as the page planned it (goal-device.ts Item).
    struct Item: Codable, Equatable {
        var id: Int
        var at: Double
        var title: String
        var body: String
        var goal: String
        var day: String
        var style: String
        var sound: String
    }

    // MARK: - Marks

    static func isDay(_ s: String) -> Bool {
        let p = s.split(separator: "-")
        return s.count == 10 && p.count == 3 && p[0].count == 4 && p[1].count == 2 && p[2].count == 2 && p.allSatisfy { $0.allSatisfy(\.isASCII) && $0.allSatisfy(\.isNumber) }
    }

    /// A goal's id (the page makes them `g` and base-36 time) on a well-formed day, else nil.
    static func mark(goal: String, day: String) -> Mark? {
        guard !goal.isEmpty, goal.count <= 64, isDay(day) else { return nil }
        return Mark(goal: goal, day: day)
    }

    /// The goal and day a notification carries (the plugin keeps the page's `extra` under "cap_extra").
    static func mark(userInfo: [AnyHashable: Any]) -> Mark? {
        guard let extra = userInfo["cap_extra"] as? [String: Any], (extra["kind"] as? String) == "goal",
              let goal = extra["goal"] as? String, let day = extra["day"] as? String else { return nil }
        return mark(goal: goal, day: day)
    }

    static func inbox(_ d: UserDefaults) -> [Mark] {
        guard let data = d.data(forKey: inboxKey) else { return [] }
        return (try? JSONDecoder().decode([Mark].self, from: data)) ?? []
    }

    /// Adds a mark to the box (a repeat changes nothing), keeping the newest `inboxMax`.
    static func add(_ m: Mark, to d: UserDefaults) {
        var all = inbox(d)
        if all.contains(m) { return }
        all.append(m)
        if all.count > inboxMax { all.removeFirst(all.count - inboxMax) }
        if let data = try? JSONEncoder().encode(all) { d.set(data, forKey: inboxKey) }
    }

    /// The marks, and the box emptied.
    static func take(from d: UserDefaults) -> [Mark] {
        let all = inbox(d)
        d.removeObject(forKey: inboxKey)
        return all
    }

    static func snoozeID(_ m: Mark) -> String { "muslim.goal.snooze.\(m.goal).\(m.day)" }
    static func snoozeID(original: String) -> String { "muslim.goal.snooze.\(original)" }

    // MARK: - Words

    static func words(_ d: UserDefaults) -> Words {
        guard let data = d.data(forKey: wordsKey), let w = try? JSONDecoder().decode(Words.self, from: data),
              !w.done.isEmpty, !w.snooze.isEmpty else { return .fallback }
        return w
    }

    /// Keeps the page's words; true when they changed (the categories are then registered again).
    @discardableResult
    static func setWords(_ w: Words, in d: UserDefaults) -> Bool {
        guard !w.done.isEmpty, !w.snooze.isEmpty, w != words(d) || d.data(forKey: wordsKey) == nil else { return false }
        if let data = try? JSONEncoder().encode(w) { d.set(data, forKey: wordsKey) }
        return true
    }

    // MARK: - The occasions' goals (ramadan-rest-1221)

    /// «ختمة رمضان»'s goal ids (goal-reminders.ts RAMADAN_GOAL_PREFIX, khatma.ts khatmaGoalId).
    static let ramadanGoalPrefix = "ramadan-khatma-"
    /// The kept items without those of an occasion that is off now: while the server's «ramadan» switch is off
    /// (SuhoorPlanCore.currentRamadanOn, read in the background too), «ختمة رمضان» rings no more, the app closed.
    static func withoutOffOccasions(_ items: [Item], ramadanOn: Bool) -> [Item] {
        ramadanOn ? items : items.filter { !$0.goal.hasPrefix(ramadanGoalPrefix) }
    }
    /// The ids of the kept items an off occasion takes away (their pending notifications are removed).
    static func offOccasionIds(_ items: [Item], ramadanOn: Bool) -> [String] {
        ramadanOn ? [] : items.filter { $0.goal.hasPrefix(ramadanGoalPrefix) }.map { String($0.id) }
    }

    // MARK: - The days ahead

    static func items(_ d: UserDefaults, key: String = itemsKey) -> [Item] {
        guard let data = d.data(forKey: key) else { return [] }
        return (try? JSONDecoder().decode([Item].self, from: data)) ?? []
    }

    static func setItems(_ items: [Item], in d: UserDefaults, key: String = itemsKey) {
        if items.isEmpty { d.removeObject(forKey: key); return }
        if let data = try? JSONEncoder().encode(items) { d.set(data, forKey: key) }
    }

    /// The kept reminders that belong in the pending set now: more than 5 s ahead of `now` (AlertPlanCore.marginMs, the
    /// coordinator's review of 7 Dec: nothing at or before now + 5 s is ever added), within the horizon, not a day marked done,
    /// not already pending; in time order, no more than the room the 64 leave. `now` in milliseconds.
    static func topUp(items: [Item], pending: Set<String>, pendingCount: Int, inbox: [Mark], now: Double,
                      horizonDays: Int = horizonDays, limit: Int = pendingLimit) -> [Item] {
        let room = max(0, limit - pendingCount)
        guard room > 0 else { return [] }
        let done = Set(inbox.map { "\($0.goal)|\($0.day)" })
        let end = now + Double(horizonDays) * dayMs
        var seen = Set<Int>()
        let wanted = items
            .filter { $0.at > now + 5000 && $0.at <= end && !pending.contains(String($0.id)) && !done.contains("\($0.goal)|\($0.day)") }
            .sorted { $0.at < $1.at || ($0.at == $1.at && $0.id < $1.id) }
            .filter { seen.insert($0.id).inserted }
        return Array(wanted.prefix(room))
    }

    /// The alarms wanted now (iOS 26): the kept alarm reminders within the horizon, not a day marked done, none within
    /// `apart` seconds of a prayer's alarm (`busy`, in ms), one a minute among themselves, the nearest `cap`.
    static func wantedAlarms(items: [Item], inbox: [Mark], now: Double, busy: [Double] = [], horizonDays: Int = horizonDays, cap: Int = alarmCap) -> [Item] {
        let done = Set(inbox.map { "\($0.goal)|\($0.day)" })
        let end = now + Double(horizonDays) * dayMs
        var minutes = Set<Int>()
        var out: [Item] = []
        for item in items.sorted(by: { $0.at < $1.at || ($0.at == $1.at && $0.id < $1.id) }) {
            guard out.count < cap, item.at > now + 1000, item.at <= end, !done.contains("\(item.goal)|\(item.day)"), alarmID(item) != nil,
                  !busy.contains(where: { abs($0 - item.at) < apart * 1000 }) else { continue }
            let minute = Int((item.at / 60_000).rounded(.down))
            guard minutes.insert(minute).inserted else { continue }
            out.append(item)
        }
        return out
    }

    /// The kept reminders of one goal and day (its other times, when «تم» is pressed under one of them).
    static func sameDay(_ items: [Item], as m: Mark) -> [Item] { items.filter { $0.goal == m.goal && $0.day == m.day } }

    /// Each goal alarm's own id, apart from the Fajr alarm's and the adhan's (PrayerPlan.swift): «MUSL GOAL», the
    /// date, the goal's slot, the time's place in its day. 2026-12-05, slot 3, second time → 4D55534C-474F-414C-8A53-202612050301.
    /// The first pass's (…-8A52-, one a day) are still ours, so the renewal takes them away.
    static let alarmPrefix = "4D55534C-474F-414C-8A53-"
    static let legacyAlarmPrefix = "4D55534C-474F-414C-8A52-"
    /// A snoozed alarm («غفوة»): the same digits as the alarm it follows; the renewal leaves it to ring.
    static let snoozePrefix = "4D55534C-474F-414C-8A54-"
    static func alarmID(_ item: Item, prefix: String = alarmPrefix) -> UUID? {
        let digits = item.day.filter(\.isNumber)
        let rel = item.id - idBase
        guard digits.count == 8, rel >= 0 else { return nil }
        let k = rel % timeIDs
        let slot = (rel / timeIDs) % slots
        return UUID(uuidString: prefix + digits + String(format: "%02d%02d", slot, k))
    }
    static func isGoalAlarm(_ id: UUID) -> Bool { id.uuidString.hasPrefix(alarmPrefix) || id.uuidString.hasPrefix(legacyAlarmPrefix) }
    static func isGoalSnooze(_ id: UUID) -> Bool { id.uuidString.hasPrefix(snoozePrefix) }
    /// The snoozed alarm's id after the alarm `id` (its digits kept).
    static func snoozeAlarmID(after id: UUID) -> UUID? { UUID(uuidString: snoozePrefix + id.uuidString.suffix(12)) }

    /// What an alarm was made with, so a change of time, words or sound makes it again.
    static func signature(_ item: Item, words: Words) -> String { "\(Int(item.at))|\(item.title)|\(item.sound)|\(words.done)|\(words.stop)|\(words.alarmSnooze)" }
}
