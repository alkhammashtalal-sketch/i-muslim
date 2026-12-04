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
    /// daily/goal-reminders.ts GOAL_ID_BASE and GOAL_SLOTS: id = base + day number × slots + slot.
    static let idBase = 1_500_000_000
    static let slots = 64
    static let dayMs = 86_400_000.0

    struct Mark: Codable, Equatable { var goal: String; var day: String }

    struct Words: Codable, Equatable {
        var done: String
        var snooze: String
        var stop: String
        /// Until the page has told its language, the Arabic.
        static let fallback = Words(done: "تم", snooze: "ذكّرني بعد ١٠ دقائق", stop: "إيقاف")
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

    // MARK: - The days ahead

    static func items(_ d: UserDefaults, key: String = itemsKey) -> [Item] {
        guard let data = d.data(forKey: key) else { return [] }
        return (try? JSONDecoder().decode([Item].self, from: data)) ?? []
    }

    static func setItems(_ items: [Item], in d: UserDefaults, key: String = itemsKey) {
        if items.isEmpty { d.removeObject(forKey: key); return }
        if let data = try? JSONEncoder().encode(items) { d.set(data, forKey: key) }
    }

    /// The kept reminders that belong in the pending set now: ahead of `now`, within the horizon, not a day marked done,
    /// not already pending; in time order, no more than the room the 64 leave. `now` in milliseconds.
    static func topUp(items: [Item], pending: Set<String>, pendingCount: Int, inbox: [Mark], now: Double,
                      horizonDays: Int = horizonDays, limit: Int = pendingLimit) -> [Item] {
        let room = max(0, limit - pendingCount)
        guard room > 0 else { return [] }
        let done = Set(inbox.map { "\($0.goal)|\($0.day)" })
        let end = now + Double(horizonDays) * dayMs
        var seen = Set<Int>()
        let wanted = items
            .filter { $0.at > now + 1000 && $0.at <= end && !pending.contains(String($0.id)) && !done.contains("\($0.goal)|\($0.day)") }
            .sorted { $0.at < $1.at || ($0.at == $1.at && $0.id < $1.id) }
            .filter { seen.insert($0.id).inserted }
        return Array(wanted.prefix(room))
    }

    /// The alarms wanted now (iOS 26): the kept alarm reminders within the horizon, not a day marked done.
    static func wantedAlarms(items: [Item], inbox: [Mark], now: Double, horizonDays: Int = horizonDays) -> [Item] {
        let done = Set(inbox.map { "\($0.goal)|\($0.day)" })
        let end = now + Double(horizonDays) * dayMs
        return items.filter { $0.at > now + 1000 && $0.at <= end && !done.contains("\($0.goal)|\($0.day)") }.sorted { $0.at < $1.at }
    }

    /// Each goal alarm's own id, apart from the Fajr alarm's and the adhan's (PrayerPlan.swift): «MUSL GOAL», the
    /// date, the goal's slot. 2026-12-05, slot 3 → 4D55534C-474F-414C-8A52-202612050003
    static let alarmPrefix = "4D55534C-474F-414C-8A52-"
    static func alarmID(_ item: Item) -> UUID? {
        let digits = item.day.filter(\.isNumber)
        let slot = (item.id - idBase) % slots
        guard digits.count == 8, item.id >= idBase, slot >= 0 else { return nil }
        return UUID(uuidString: alarmPrefix + digits + String(format: "%04d", slot))
    }
    static func isGoalAlarm(_ id: UUID) -> Bool { id.uuidString.hasPrefix(alarmPrefix) }

    /// What an alarm was made with, so a change of time, words or sound makes it again.
    static func signature(_ item: Item, words: Words) -> String { "\(Int(item.at))|\(item.title)|\(item.sound)|\(words.done)|\(words.stop)" }
}
