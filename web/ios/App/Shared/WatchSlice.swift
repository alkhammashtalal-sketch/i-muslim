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
    /// The transfer that wakes the watch's face holds 65,536 bytes (WCPayloadSizeLimitUserInfo); under it, its envelope.
    static let maxBytes = 62_000

    // MARK: - On the iPhone: the cut

    /// The slice of `widgets` (the App Group's widgets.json) at `now` (ms), as JSON; nil when the file cannot be read.
    /// The same file and the same day give the same bytes, so the watch is only sent what changed.
    static func make(from widgets: Data?, now: Double, days: Int = WatchSlice.days) -> Data? {
        guard let widgets, let root = (try? JSONSerialization.jsonObject(with: widgets)) as? [String: Any] else { return nil }
        let labels = root["labels"] as? [String: Any] ?? [:]
        let names = labels["names"] as? [String: Any] ?? [:]
        let timesName = (names["times"] as? [String: Any])?["name"] as? String
        var outLabels: [String: Any] = [:]
        for k in ["nextPrayer", "after", "openApp", "noPlace", "nameOfDay", "continueInApp"] { if let v = labels[k] as? String { outLabels[k] = v } }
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
            // The light of the hour through the day (add-on 0072-add282 §١: SkyLight's state), as the app wrote it.
            let sky = (d["sky"] as? [[String: Any]] ?? []).compactMap { k -> [String: Any]? in
                guard let state = k["state"] as? String, let at = number(k["at"]) else { return nil }
                return ["state": state, "at": at]
            }
            if !sky.isEmpty { day["sky"] = sky }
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
        // «العدّ إلى الإفطار» (Ramadan 1.4.0): the fasting days among the days kept, as the app wrote them.
        if let i = (root["more"] as? [String: Any])?["iftar"] as? [String: Any], let title = i["title"] as? String, let next = i["next"] as? String {
            let kept = Set(outDays.compactMap { $0["date"] as? String })
            let fasts = (i["days"] as? [[String: Any]] ?? []).filter { kept.contains($0["date"] as? String ?? "") }
            out["iftar"] = ["title": title, "next": next, "days": fasts]
        }
        // The occasion's ornament (Talal, 27 December 2026; web/src/occasions/season-windows.ts), as the app wrote it.
        let season = (root["season"] as? [[String: Any]] ?? []).compactMap { w -> [String: Any]? in
            guard let kind = w["kind"] as? String, let a = number(w["from"]), let b = number(w["to"]), b > now - dayMs else { return nil }
            return ["kind": kind, "from": a, "to": b]
        }
        if !season.isEmpty { out["season"] = season }
        let nameList = nameDays(root["nameDays"] as? [[String: Any]] ?? [], now: now)
        if !nameList.isEmpty { out["names"] = nameList }
        // In the longest scripts (Malayalam) the names and a whole Ramadan's days pass it, and the face is not woken: the
        // iftar's last weeks then wait for a later slice, cut again from the app's next file.
        while true {
            guard let bytes = try? JSONSerialization.data(withJSONObject: out, options: [.sortedKeys]) else { return nil }
            guard bytes.count > maxBytes, var i = out["iftar"] as? [String: Any], let fasts = i["days"] as? [[String: Any]], fasts.count > 7 else { return bytes }
            i["days"] = Array(fasts.dropLast(7))
            out["iftar"] = i
        }
    }

    // MARK: - «هو الله» on the watch (add-on 0072-add282 §٥)

    /// The name days the watch keeps: today's (Riyadh) and the next ones, to swipe to the next name.
    static let nameDaysKept = 4
    /// A quoted meaning longer than this is cut after its last whole sentence within it, and the page says
    /// «التكملة في التطبيق» (as the iPhone widgets cut «القراءة»): the watch's file stays small.
    static let meaningChars = 700

    /// The name days of the widgets' file, each with its three pages for the crown, every text the file's own:
    /// «الشاهد» (the first quoted text: its ayah or hadith), «المعنى» (al-Saʿdi's tafsir of that ayah, the name's
    /// «meaning» page), «الدعاء» (the dua by the name). A page the file does not have is not made.
    static func nameDays(_ days: [[String: Any]], now: Double) -> [[String: Any]] {
        var out: [[String: Any]] = []
        for d in days {
            guard let end = number(d["end"]), end > now, let start = number(d["start"]), let name = d["name"] as? String else { continue }
            let pages = d["pages"] as? [[String: Any]] ?? []
            var mine: [[String: Any]] = []
            if let first = pages.first, let kind = first["kind"] as? String, kind == "ayah" || kind == "hadith", let p = quoted(first, role: "evidence") { mine.append(p) }
            if let m = pages.first(where: { $0["kind"] as? String == "meaning" }), let p = meaning(m) { mine.append(p) }
            if let dua = d["dua"] as? [String: Any], let p = quoted(dua, role: "dua") { mine.append(p) }
            var day: [String: Any] = ["day": d["day"] as? String ?? "", "start": start, "end": end, "name": name, "pages": mine]
            for k in ["n", "count"] { if let v = number(d[k]) { day[k] = Int(v) } }
            day["of"] = d["of"] as? String ?? ""
            out.append(day)
            if out.count >= nameDaysKept { break }
        }
        return out
    }

    private static func quoted(_ p: [String: Any], role: String) -> [String: Any]? {
        guard let text = p["text"] as? String, !text.isEmpty else { return nil }
        var o: [String: Any] = ["role": role, "kind": p["kind"] as? String ?? "", "label": p["label"] as? String ?? "", "text": text]
        for k in ["uthmani", "ref", "grade", "attribution", "inArabic"] { if let v = p[k] as? String, !v.isEmpty { o[k] = v } }
        if let m = p["meaning"] as? [String: Any], let t = m["text"] as? String, !t.isEmpty {
            o["meaning"] = ["text": t, "lang": m["lang"] as? String ?? "", "source": m["source"] as? String ?? ""]
        }
        return o
    }

    private static func meaning(_ p: [String: Any]) -> [String: Any]? {
        let paragraphs = (p["paragraphs"] as? [String] ?? []).filter { !$0.isEmpty }
        guard !paragraphs.isEmpty else { return nil }
        let cut = cutAtSentence(paragraphs, max: meaningChars)
        guard !cut.paragraphs.isEmpty else { return nil }
        var o: [String: Any] = ["role": "meaning", "kind": "meaning", "label": p["label"] as? String ?? "", "paragraphs": cut.paragraphs, "more": cut.more]
        if let v = p["inArabic"] as? String, !v.isEmpty { o["inArabic"] = v }
        return o
    }

    /// Sentences of a text, each ending at «.» «؟» «?» «!» with its mark and a closing quote or bracket after it (the
    /// widgets' rule: web/src/native/widget-names.ts sentencesOf); the words are the text's own.
    static func sentences(_ text: String) -> [String] {
        var out: [String] = []
        var cur = ""
        var afterMark = false
        for ch in text {
            if afterMark && !".؟?!»\")]".contains(ch) {
                let t = cur.trimmingCharacters(in: .whitespacesAndNewlines)
                if !t.isEmpty { out.append(t) }
                cur = ""
                afterMark = false
            }
            cur.append(ch)
            if ".؟?!".contains(ch) { afterMark = true }
        }
        let t = cur.trimmingCharacters(in: .whitespacesAndNewlines)
        if !t.isEmpty { out.append(t) }
        return out
    }

    /// The paragraphs' whole sentences from the start within `max` characters; never a part of a sentence. `more` when
    /// some are left for the app.
    static func cutAtSentence(_ paragraphs: [String], max: Int) -> (paragraphs: [String], more: Bool) {
        var out: [String] = []
        var used = 0
        for (i, p) in paragraphs.enumerated() {
            var kept: [String] = []
            for s in sentences(p) {
                let add = (used > 0 ? 1 : 0) + s.count
                if used + add > max {
                    if !kept.isEmpty { out.append(kept.joined(separator: " ")) }
                    return (out, true)
                }
                used += add
                kept.append(s)
            }
            if !kept.isEmpty { out.append(kept.joined(separator: " ")) }
            if i == paragraphs.count - 1 { return (out, false) }
        }
        return (out, false)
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
            var nameOfDay: String?
            var continueInApp: String?
        }
        struct Sky: Decodable, Equatable { var state: String; var at: Double }
        struct Meaning: Decodable { var text: String; var lang: String; var source: String }
        struct NamePage: Decodable {
            var role: String            // evidence, meaning, dua
            var kind: String            // ayah, hadith, meaning
            var label: String
            var text: String?
            var uthmani: String?
            var ref: String?
            var grade: String?
            var attribution: String?
            var inArabic: String?
            var meaning: Meaning?
            var paragraphs: [String]?
            var more: Bool?
        }
        struct Name: Decodable { var day: String; var start: Double; var end: Double; var n: Int?; var count: Int?; var name: String; var of: String; var pages: [NamePage] }
        struct Hijri: Decodable { var day: String; var month: String; var year: String; var text: String }
        struct Time: Decodable, Equatable { var key: String; var name: String; var at: Double; var text: String; var prayer: Bool }
        struct Day: Decodable { var date: String; var start: Double; var end: Double; var hijri: Hijri?; var times: [Time]; var sky: [Sky]? }
        struct Tasbih: Decodable { var digits: String }
        var lang: String
        var rtl: Bool
        var place: Place?
        var labels: Labels
        var days: [Day]
        var tasbih: Tasbih?
        var names: [Name]?
        var iftar: IftarPlan.Block?     // absent in a slice cut before 1.4.0
        struct Season: Decodable, Equatable { var kind: String; var from: Double; var to: Double }
        var season: [Season]?           // the occasion's ornament; absent when there is none ahead, and before 1.4.0
        /// The occasion at `now` (ms): ramadan, eidFitr, eidAdha, or nil.
        func season(at now: Double) -> String? { season?.first { $0.from <= now && now < $0.to }?.kind }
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
        // «الإفطار»: the Fajr and the Maghrib of the fasting days are among those times already.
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
