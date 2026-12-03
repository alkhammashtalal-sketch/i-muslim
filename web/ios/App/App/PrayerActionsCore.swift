import Foundation

// The rules of the prayer notifications' two buttons (add-on 0072-add278 §1; PrayerActions.swift does the system's
// part). Pure Foundation, so worker/test/watch-278.test.ts compiles and runs this same file on the Mac.
//   - «صليت» keeps {day, prayer} in a small box on the phone (UserDefaults, which the system can write while the phone
//     is locked after its first unlock; a file with complete protection could not be: apple-docs.md f). The page takes
//     the box into «صليت» when it opens (web/src/native/prayer-actions.ts). Talal (3 Dec 09:43): the button stays even
//     when the card is hidden in «أهدافي».
//   - «ذكّرني بعد ١٠ دقائق» makes one notification ten minutes later with the prayer's words, the calm tone (Talal,
//     3 Dec 09:43), and «صليت» alone under it. Its id is text, not a number, so the page's plan, which cancels and makes
//     its own numbered alerts, never touches it (the plugin lists it with id -1).

enum PrayerActionsCore {
    /// The entry's category (web/src/native/notify.ts PRAYER_CATEGORY) and the reminder's.
    static let category = "muslim-prayer"
    static let laterCategory = "muslim-prayer-later"
    static let prayedAction = "muslim.prayed"
    static let snoozeAction = "muslim.snooze"
    static let snoozeSeconds: TimeInterval = 600
    /// The app's calm tone (web/src/native/alert-sounds.ts CALM.ios), in the app's bundle.
    static let calmSound = "muslim-calm.caf"
    static let inboxKey = "muslim.prayed.inbox.v1"
    static let wordsKey = "muslim.prayerActions.words.v1"
    /// The box never grows past this: a person away from the app for weeks keeps the latest marks.
    static let inboxMax = 60
    static let five: Set<String> = ["fajr", "dhuhr", "asr", "maghrib", "isha"]

    struct Mark: Codable, Equatable { var day: String; var prayer: String }

    struct Words: Codable, Equatable {
        var prayed: String
        var snooze: String
        /// Until the page has told its language (the first launch after the update), the Arabic.
        static let fallback = Words(prayed: "صليت", snooze: "ذكّرني بعد ١٠ دقائق")
    }

    /// The prayer and day a notification carries (the plugin keeps the page's `extra` under "cap_extra").
    static func mark(userInfo: [AnyHashable: Any]) -> Mark? {
        guard let extra = userInfo["cap_extra"] as? [String: Any],
              let prayer = extra["prayer"] as? String,
              let day = extra["day"] as? String else { return nil }
        return mark(day: day, prayer: prayer)
    }

    /// A mark of one of the five on a well-formed day, else nil.
    static func mark(day: String, prayer: String) -> Mark? {
        guard five.contains(prayer), isDay(day) else { return nil }
        return Mark(day: day, prayer: prayer)
    }

    static func isDay(_ s: String) -> Bool {
        let p = s.split(separator: "-")
        return s.count == 10 && p.count == 3 && p[0].count == 4 && p[1].count == 2 && p[2].count == 2 && p.allSatisfy { $0.allSatisfy(\.isASCII) && $0.allSatisfy(\.isNumber) }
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

    static func words(_ d: UserDefaults) -> Words {
        guard let data = d.data(forKey: wordsKey), let w = try? JSONDecoder().decode(Words.self, from: data),
              !w.prayed.isEmpty, !w.snooze.isEmpty else { return .fallback }
        return w
    }

    /// Keeps the page's words; true when they changed (the categories are then registered again).
    @discardableResult
    static func setWords(_ w: Words, in d: UserDefaults) -> Bool {
        guard !w.prayed.isEmpty, !w.snooze.isEmpty, w != words(d) || d.data(forKey: wordsKey) == nil else { return false }
        if let data = try? JSONEncoder().encode(w) { d.set(data, forKey: wordsKey) }
        return true
    }

    /// The reminder's own id: one per prayer and day, so pressing «ذكّرني» again moves it, never doubles it.
    static func snoozeID(_ m: Mark) -> String { "muslim.snooze.\(m.day).\(m.prayer)" }
    /// One with no mark (a notification without its prayer): by the original's id.
    static func snoozeID(original: String) -> String { "muslim.snooze.\(original)" }

    /// The two categories' buttons: the entry has both, the reminder «صليت» alone.
    static func actions(for category: String) -> [String] {
        category == laterCategory ? [prayedAction] : [prayedAction, snoozeAction]
    }
}
