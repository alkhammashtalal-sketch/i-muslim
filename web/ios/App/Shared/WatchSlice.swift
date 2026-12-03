import Foundation

// The Apple Watch's copy of the prayer times (add-on 0072-add278 §2): a small slice of the widgets' own file
// (widgets.json, written by the app from its engine: web/src/native/widget-data.ts), cut on the iPhone and sent to the
// watch over WatchConnectivity (App/WatchSync.swift), where the watch app keeps it in its own App Group for its
// complications. Nothing is computed here or on the watch that the app has not computed: the times, their text, the
// prayers' names and the Hijri date are the app's, and the next prayer is PrayerPlan.next, the iPhone's own rule for
// «عدّاد الصلاة القادمة». App Groups do not sync between the iPhone and the watch (apple-docs.md e), hence the copy.
//
// The slice keeps widgets.json's own field names for what it carries, so PrayerPlan.read decodes it as it decodes the
// iPhone's file. Pure Foundation: the iPhone app, the watch app, the watch's widget extension, and the Mac
// (worker/test/watch-278.test.ts) compile this same file.

enum WatchSlice {
    static let version = 1
    /// The days the watch keeps from the day before today (the circular complication's ring starts at the prayer
    /// before), so a watch away from its iPhone for weeks still shows the right times; then it asks to open the app.
    static let days = 31
    /// The times the watch shows: the five and sunrise (not the middle of the night nor the last third).
    static let keys: Set<String> = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]
    static let dayMs: Double = 86_400_000

    // MARK: - On the iPhone: the cut

    /// The slice of `widgets` (the App Group's widgets.json) at `now` (ms), as JSON; nil when the file cannot be read.
    /// The same file and the same day give the same bytes, so the watch is only sent what changed.
    static func make(from widgets: Data?, now: Double, days: Int = WatchSlice.days) -> Data? {
        guard let widgets, let root = (try? JSONSerialization.jsonObject(with: widgets)) as? [String: Any] else { return nil }
        let labels = root["labels"] as? [String: Any] ?? [:]
        let names = labels["names"] as? [String: Any] ?? [:]
        let timesName = (names["times"] as? [String: Any])?["name"] as? String
        var outLabels: [String: Any] = [:]
        for k in ["nextPrayer", "after", "openApp", "noPlace"] { if let v = labels[k] as? String { outLabels[k] = v } }
        if let t = timesName { outLabels["times"] = t }
        var outDays: [[String: Any]] = []
        let from = now - dayMs
        for d in (root["days"] as? [[String: Any]] ?? []) {
            guard let end = number(d["end"]), end > from, let date = d["date"] as? String, let start = number(d["start"]) else { continue }
            var times: [[String: Any]] = []
            for t in (d["times"] as? [[String: Any]] ?? []) {
                guard let key = t["key"] as? String, keys.contains(key), let at = number(t["at"]) else { continue }
                times.append(["key": key, "name": t["name"] as? String ?? "", "at": at, "text": t["text"] as? String ?? "", "prayer": t["prayer"] as? Bool ?? false])
            }
            var day: [String: Any] = ["date": date, "start": start, "end": end, "times": times]
            if let h = d["hijri"] as? [String: Any] {
                day["hijri"] = ["day": h["day"] as? String ?? "", "month": h["month"] as? String ?? "", "year": h["year"] as? String ?? "", "text": h["text"] as? String ?? ""]
            }
            outDays.append(day)
            if outDays.count >= days { break }
        }
        var out: [String: Any] = [
            "v": version,
            "lang": root["lang"] as? String ?? "ar",
            "rtl": root["rtl"] as? Bool ?? true,
            "labels": outLabels,
            "days": outDays,
            "tasbih": ["digits": ((root["tasbih"] as? [String: Any])?["digits"] as? String) ?? "0123456789"],
        ]
        if let p = root["place"] as? [String: Any] { out["place"] = ["name": p["name"] as? String ?? ""] } else { out["place"] = NSNull() }
        return try? JSONSerialization.data(withJSONObject: out, options: [.sortedKeys])
    }

    private static func number(_ v: Any?) -> Double? {
        if let n = v as? NSNumber { return n.doubleValue }
        return v as? Double
    }

    // MARK: - On the watch: the model

    struct Model: Decodable {
        struct Place: Decodable { var name: String }
        struct Labels: Decodable {
            var nextPrayer: String
            var after: String?
            var openApp: String?
            var noPlace: String?
            var times: String?
        }
        struct Hijri: Decodable { var day: String; var month: String; var year: String; var text: String }
        struct Time: Decodable, Equatable { var key: String; var name: String; var at: Double; var text: String; var prayer: Bool }
        struct Day: Decodable { var date: String; var start: Double; var end: Double; var hijri: Hijri?; var times: [Time] }
        struct Tasbih: Decodable { var digits: String }
        var lang: String
        var rtl: Bool
        var place: Place?
        var labels: Labels
        var days: [Day]
        var tasbih: Tasbih?
    }

    static func read(_ data: Data?) -> Model? {
        guard let data else { return nil }
        return try? JSONDecoder().decode(Model.self, from: data)
    }

    /// The day `now` (ms) falls in, by the app's own day bounds.
    static func day(_ m: Model, at now: Double) -> Model.Day? {
        m.days.first { $0.start <= now && now < $0.end }
    }

    /// What a complication or the watch app shows at `now`: the next of the five (PrayerPlan.next, as the iPhone), the
    /// one before it (the ring's start), the day's Hijri date; or why there is nothing to show.
    enum State {
        case noData                     // nothing from the iPhone yet, or its days are behind us
        case noPlace(String)
        case ready(Ready)
    }

    struct Ready {
        var model: Model
        var day: Model.Day
        var next: PrayerPlan.Next
        var previous: Double            // ms: the prayer before the next, or the day's start
    }

    static func state(_ data: Data?, now: Double) -> State {
        guard let m = read(data) else { return .noData }
        guard m.place != nil else { return .noPlace(m.labels.noPlace ?? "") }
        guard let day = day(m, at: now), let next = PrayerPlan.next(PrayerPlan.read(data), now: now) else { return .noData }
        var previous: Double?
        for d in m.days { for t in d.times where t.prayer && t.at <= now && t.at > (previous ?? -.infinity) { previous = t.at } }
        return .ready(Ready(model: m, day: day, next: next, previous: previous ?? day.start))
    }

    /// The moments a complication's content changes after `now`: each prayer's time (the next one moves on) and each
    /// day's start (the Hijri date), at most `max`, in order.
    static func changes(_ data: Data?, now: Double, max: Int = 12) -> [Double] {
        guard let m = read(data) else { return [] }
        var out = Set<Double>()
        for d in m.days {
            if d.start > now { out.insert(d.start) }
            for t in d.times where t.prayer && t.at > now { out.insert(t.at) }
        }
        return Array(out.sorted().prefix(max))
    }

    /// The complications' timeline at `now` (ms): an entry now and at each change (`changes`), and when WidgetKit asks
    /// again: after the last entry, within a day at most; within an hour when there is nothing to show yet. No other
    /// reload but the watch app's when a new slice arrives (MuslimWatchApp.swift).
    static func timeline(_ data: Data?, now: Double) -> (entries: [Double], reload: Double) {
        let moments = changes(data, now: now)
        let after = moments.last ?? now + 3_600_000
        return ([now] + moments, min(after, now + dayMs))
    }

    /// «بعد {t}»: the label around the countdown, split at its place.
    static func around(_ after: String?) -> (String, String) {
        let parts = (after ?? "{t}").components(separatedBy: "{t}")
        return (parts.first ?? "", parts.count > 1 ? parts[1] : "")
    }

    // MARK: - The watch's own copy

    static let group = "group.com.alkhammashtalal.imuslim"
    static let file = "watch-slice.json"

    static var url: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent(file)
    }

    static func save(_ data: Data) -> Bool {
        guard let url else { return false }
        return (try? data.write(to: url, options: .atomic)) != nil
    }

    static func load() -> Data? {
        guard let url else { return nil }
        return try? Data(contentsOf: url)
    }
}
