import Foundation

/// «العدّ إلى الإفطار» (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §3) in the widgets, on the Lock Screen and on
/// the watch: from the Fajr to the Maghrib of a fasting day the time left, on any other moment the next fasting day.
/// The days, their two times and every word are the app's (web/src/native/widget-iftar.ts); only «which of them now» is
/// decided here, the same for the iPhone and the watch.
enum IftarPlan {
    struct Day: Codable, Equatable {
        var date: String
        var from: Double            // ms: its Fajr
        var to: Double              // ms: its Maghrib
        var at: String              // «الإفطار ٥:٤٣ م»
        var day: String             // «الاثنين ٨ فبراير»
        var weekday: String         // «الاثنين», in the small circles
        var fast: Bool              // the count runs on it; else it is only named as the next one
        var wait: Bool? = nil       // the moon decides it and its announcement was not read yet: neither
        var url: String             // the Ramadan page, or the fasting calendar
    }
    struct Block: Codable {
        var title: String           // «يبقى على الإفطار»
        var next: String            // «الصيام القادم»
        var days: [Day]
    }
    enum State: Equatable {
        case counting(Day)
        case next(Day)
        case none                   // nothing in the days the app wrote (they are behind us), or a day that waits: open the app
    }

    static func state(_ b: Block?, now: Double) -> State {
        guard let b = b else { return .none }
        if let d = b.days.first(where: { $0.fast && $0.from <= now && now < $0.to }) { return .counting(d) }
        // the thirtieth day of Ramadan or the Eid, as the sighting says: from the evening before to its Maghrib neither a
        // fast nor the one after it is named (web/src/native/widget-iftar.ts waits)
        if let d = b.days.first(where: { ($0.wait == true ? $0.to : $0.from) > now }) { return d.wait == true ? .none : .next(d) }
        return .none
    }

    /// When what is shown changes after `now`: the Fajr of each day (the next one moves on, or the count starts) and the
    /// Maghrib of a counted one or of one that waits, in order, at most `max`.
    static func moments(_ b: Block?, now: Double, max: Int = 6) -> [Double] {
        var out = Set<Double>()
        for d in b?.days ?? [] {
            if d.from > now { out.insert(d.from) }
            if (d.fast || d.wait == true) && d.to > now { out.insert(d.to) }
        }
        return Array(out.sorted().prefix(max))
    }
}

// The plans of «منبّه الفجر» (add-on 0072-add34 §ب6) and «عدّاد الصلاة القادمة» (§ب7), from the times the app already
// writes for its widgets into the App Group (widgets.json: web/src/native/widget-data.ts, 60 days ahead, every time
// ready to show in the app's language). Nothing is computed here that the app has not computed: the next of the five
// prayers, the Fajr times of the days ahead, and which alarms to keep, cancel or add. Only the fields read here are
// decoded, so a field added to the widgets' data never breaks a plan.
// Pure Foundation (no ActivityKit, no AlarmKit), in the app and the widget extension both, so
// worker/test/alarm-live-0072.test.ts compiles and runs it on the Mac.

enum PrayerPlan {
    struct File: Decodable {
        struct Place: Decodable { var name: String }
        struct Labels: Decodable { var nextPrayer: String }
        struct Time: Decodable { var key: String; var name: String; var at: Double; var text: String; var prayer: Bool }
        struct Day: Decodable { var date: String; var start: Double; var end: Double; var times: [Time]; var windows: [Window]? }
        /// The prayer state the app wrote (add-on 0072-add271 §1): from, to, and its line, ready to show.
        struct Window: Decodable { var from: Double; var to: Double; var line: String }
        struct Tasbih: Decodable { var digits: String }
        var lang: String
        var rtl: Bool
        var place: Place?
        var labels: Labels
        var days: [Day]
        var tasbih: Tasbih?

        /// The ten digits the app writes in its language (the tasbih's, the same everywhere in the data).
        var digits: String { tasbih?.digits ?? "0123456789" }
    }

    static let group = "group.com.alkhammashtalal.imuslim"

    static func read(_ data: Data?) -> File? {
        guard let data = data else { return nil }
        return try? JSONDecoder().decode(File.self, from: data)
    }

    /// The App Group's widgets.json, as the widgets read it.
    static func load() -> File? {
        guard let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else { return nil }
        return read(try? Data(contentsOf: dir.appendingPathComponent("widgets.json")))
    }

    // MARK: - The next prayer (§ب7)

    struct Next: Equatable {
        var key: String
        var name: String
        var at: Double          // ms
        var text: String        // «٣:٢٥ م», as the app writes it
    }

    /// The first of the five prayers after `now` (ms), across midnight and the days after: sunrise is not one of them,
    /// and after Isha it is the next day's Fajr.
    static func next(_ f: File?, now: Double) -> Next? {
        guard let f = f else { return nil }
        var best: Time?
        for day in f.days {
            for t in day.times where t.prayer && t.at > now {
                if best == nil || t.at < best!.at { best = t }
            }
        }
        return best.map { Next(key: $0.key, name: $0.name, at: $0.at, text: $0.text) }
    }

    typealias Time = File.Time

    /// The line of the prayer whose time is current, or of the wait, at `now` (ms), as the app wrote it (add-on
    /// 0072-add271 §4: the Live Activity says it as the widgets do); nil in a file written before 1.3.2.
    static func line(_ f: File?, now: Double) -> String? {
        guard let f = f else { return nil }
        for day in f.days where day.start <= now && now < day.end {
            return day.windows?.first { $0.from <= now && now < $0.to }?.line
        }
        return nil
    }

    /// Apple (Displaying live data with Live Activities): «A Live Activity can be active for up to eight hours», then
    /// the system ends it and removes it from the Dynamic Island, and it «remains on the Lock Screen … for up to four
    /// additional hours». So the countdown is offered for a prayer at most twelve hours away (only the night from Isha
    /// to Fajr, far from the equator in winter, can be longer); beyond that the app says so and starts nothing.
    static let activeLimitMs: Double = 8 * 3_600_000
    static let lockLimitMs: Double = 12 * 3_600_000

    enum Countdown: Equatable {
        case start(Next)        // within twelve hours
        case tooFar(Next)
        case noData             // no file, no place, or the file's days are behind us
    }

    static func countdown(_ f: File?, now: Double) -> Countdown {
        guard let n = next(f, now: now) else { return .noData }
        return n.at - now <= lockLimitMs ? .start(n) : .tooFar(n)
    }

    /// «حان وقت {p}»: the line the card shows once the time has come (the Live Activity's staleDate).
    static func fill(_ format: String, _ name: String) -> String { format.replacingOccurrences(of: "{p}", with: name) }

    // MARK: - One countdown on the Lock Screen (§ب7 with Ramadan's iftar and suhoor countdown, §ب8)

    /// The app's two countdowns are two Live Activities with their own words: «عدّاد الصلاة القادمة»
    /// (PrayerCountdown.swift) and Ramadan's «يبقى على الإفطار» / «يبقى على أذان الفجر» (FastingCountdown.swift). Only
    /// one is on the Lock Screen at a time, and the rule is the person's own last request:
    ///   - a start that succeeded ends every other countdown, of either kind (its own earlier one and the other);
    ///   - a start that failed or was refused (Live Activities off, no times, more than twelve hours) ends nothing;
    ///   - a stop («أوقف» on the card, «أخفِ العدّ» in the app) ends its own kind alone, never the other;
    ///   - the clearing after a time has come is each kind's own (PrayerCountdownRunner.endPast, at once;
    ///     FastingCountdownRunner.endStale, a quarter of an hour after), and never touches one still counting.
    enum LockCountdown: String, CaseIterable { case prayer, fasting }

    struct Running: Equatable {
        var id: String
        var kind: LockCountdown
    }

    /// The ids to end once `started` is on the Lock Screen (nil: the start did not happen).
    static func endAfterStart(_ started: String?, running: [Running]) -> [String] {
        guard let s = started else { return [] }
        return running.filter { $0.id != s }.map(\.id)
    }

    /// The ids its stop ends.
    static func endOnStop(_ kind: LockCountdown, running: [Running]) -> [String] {
        running.filter { $0.kind == kind }.map(\.id)
    }

    // MARK: - The Fajr alarm (§ب6)

    struct Slot: Equatable {
        var day: String         // 2026-10-25, the place's date
        var at: Double          // ms
    }

    /// No alarm is set for a Fajr less than this far ahead: a renewal a few seconds before the time never races it.
    static let alarmLeadMs: Double = 60_000

    /// The Fajr of each day ahead, after `now`, at most `max`, in time order.
    static func fajrSlots(_ f: File?, now: Double, max: Int) -> [Slot] {
        guard let f = f, max > 0 else { return [] }
        var out: [Slot] = []
        var seen = Set<String>()
        for day in f.days.sorted(by: { $0.start < $1.start }) {
            guard let t = day.times.first(where: { $0.key == "fajr" }), t.at > now + alarmLeadMs, !seen.contains(day.date) else { continue }
            seen.insert(day.date)
            out.append(Slot(day: day.date, at: t.at))
            if out.count >= max { break }
        }
        return out
    }

    /// Each day's alarm has its own id, the same from one renewal to the next: «MUSLIM FAJR» and the date.
    ///   2026-10-25 → 4D55534C-494D-4641-8A52-202610250000
    static let idPrefix = "4D55534C-494D-4641-8A52-"
    static func alarmID(day: String) -> UUID? {
        let digits = day.filter(\.isNumber)
        guard digits.count == 8 else { return nil }
        return UUID(uuidString: idPrefix + digits + "0000")
    }
    static func isOurs(_ id: UUID) -> Bool { id.uuidString.hasPrefix(idPrefix) }

    struct Existing: Equatable {
        var id: UUID
        var at: Double?         // its fixed date (ms), when it has one
        var due = false         // ringing now, or about to (isDue): a renewal leaves it alone while the alarm is on
    }

    /// An alarm of ours that is ringing (AlarmKit lists it as .alerting until it is stopped) or set for within
    /// `alarmLeadMs`, or for up to an hour behind and still listed. fajrSlots never wants that day again, so without this
    /// a renewal at that moment (an open just before Fajr, the background refresh asked for at a countdown's prayer)
    /// would cancel the very alarm that is ringing.
    static func isDue(fixed: Double?, alerting: Bool, now: Double) -> Bool {
        if alerting { return true }
        guard let t = fixed else { return false }
        return t <= now + alarmLeadMs && t > now - 3_600_000
    }
    /// What the set alarms were made with. A change makes them all again (reconcile gets them without their date): the
    /// chosen sound's file name, whether that file is on the phone now (else AlarmKit would be left naming a deleted
    /// file), the stop button's word, and the alarm's title in the app's language.
    static func alarmSignature(sound: String?, soundPresent: Bool, stop: String, title: String) -> String {
        let file = sound ?? ""
        return "\(file)|\(!file.isEmpty && soundPresent ? "file" : "default")|\(stop)|\(title)"
    }

    struct Diff: Equatable {
        var cancel: [UUID]
        var add: [Slot]
    }

    /// What to do so that exactly the wanted alarms are set: an alarm whose day is wanted at the same minute stays; any
    /// other of ours is cancelled (a moved time, a day behind us, the alarm turned off); a wanted day not set is added.
    /// With `keepDue` (the alarm on and allowed) one ringing or about to ring stays as it is; turned off, it goes too.
    /// Alarms that are not ours are never touched.
    static func reconcile(existing: [Existing], wanted: [Slot], keepDue: Bool = false) -> Diff {
        var keep = Set<UUID>()
        var cancel: [UUID] = []
        let want = Dictionary(wanted.compactMap { s in alarmID(day: s.day).map { ($0, s) } }, uniquingKeysWith: { a, _ in a })
        for e in existing where isOurs(e.id) {
            if keepDue && e.due { keep.insert(e.id); continue }
            if let s = want[e.id], let at = e.at, abs(at - s.at) < 1000 { keep.insert(e.id) } else { cancel.append(e.id) }
        }
        let add = wanted.filter { s in alarmID(day: s.day).map { !keep.contains($0) } ?? false }
        return Diff(cancel: cancel, add: add)
    }

    // MARK: - The full adhan's alarms (add-on 0072-add163 §٣.1: AlarmKit for the five prayers, App/AdhanAlarm.swift)

    static let adhanPrayers = ["fajr", "dhuhr", "asr", "maghrib", "isha"]

    struct PrayerSlot: Equatable {
        var day: String
        var prayer: String
        var at: Double          // ms
        var name: String        // the prayer's name as the app writes it
    }

    /// The alarms all the chosen prayers share: AlarmKit's own limit has no number in Apple's documentation
    /// (AlarmManager.AlarmError.maximumLimitReached), so the app keeps to 30 at once (with the Fajr alarm's 14, 44).
    static let adhanBudget = 30

    /// Days ahead per prayer for `count` chosen prayers: the budget shared, never fewer than 2 nor more than 14. The
    /// alarms are renewed at every open, every stop and every background refresh, as the Fajr alarm's are.
    static func adhanDays(count: Int) -> Int { count <= 0 ? 0 : min(14, max(2, adhanBudget / count)) }

    /// Each chosen prayer's times of the days ahead, after `now` (+ alarmLeadMs), `days` per prayer, in time order.
    static func prayerSlots(_ f: File?, prayers: [String], now: Double, days: Int) -> [PrayerSlot] {
        guard let f = f, days > 0 else { return [] }
        let chosen = Set(prayers.filter { adhanPrayers.contains($0) })
        var count: [String: Int] = [:]
        var seen = Set<String>()
        var out: [PrayerSlot] = []
        for day in f.days.sorted(by: { $0.start < $1.start }) {
            for t in day.times where chosen.contains(t.key) && t.at > now + alarmLeadMs {
                let key = "\(day.date)|\(t.key)"
                guard !seen.contains(key), (count[t.key] ?? 0) < days else { continue }
                seen.insert(key)
                count[t.key, default: 0] += 1
                out.append(PrayerSlot(day: day.date, prayer: t.key, at: t.at, name: t.name))
            }
        }
        return out.sorted { $0.at < $1.at }
    }

    /// Each prayer's alarm of a day has its own id, apart from the Fajr alarm's: «MUSLIM AD», the date, the prayer.
    ///   2026-11-11, asr → 4D55534C-494D-4144-8A52-202611110003
    static let adhanPrefix = "4D55534C-494D-4144-8A52-"
    static func adhanID(day: String, prayer: String) -> UUID? {
        let digits = day.filter(\.isNumber)
        guard digits.count == 8, let i = adhanPrayers.firstIndex(of: prayer) else { return nil }
        return UUID(uuidString: adhanPrefix + digits + String(format: "%04d", i + 1))
    }
    static func isAdhan(_ id: UUID) -> Bool { id.uuidString.hasPrefix(adhanPrefix) }
    /// The prayer an adhan alarm's id carries (its last four digits), for «الأذان القادم» in «فحص الأذان» (Talal 20 Dec).
    static func adhanPrayer(_ id: UUID) -> String? {
        guard isAdhan(id), let i = Int(id.uuidString.suffix(4)), i >= 1, i <= adhanPrayers.count else { return nil }
        return adhanPrayers[i - 1]
    }

    struct AdhanDiff: Equatable {
        var cancel: [UUID]
        var add: [PrayerSlot]
    }

    /// As reconcile, for the adhan's alarms: one wanted at the same minute stays, any other of ours goes, a wanted one
    /// not set is added; one ringing or about to ring stays while `keepDue`. The Fajr alarm's and others' never touched.
    static func reconcileAdhan(existing: [Existing], wanted: [PrayerSlot], keepDue: Bool = false) -> AdhanDiff {
        var keep = Set<UUID>()
        var cancel: [UUID] = []
        let want = Dictionary(wanted.compactMap { s in adhanID(day: s.day, prayer: s.prayer).map { ($0, s) } }, uniquingKeysWith: { a, _ in a })
        for e in existing where isAdhan(e.id) {
            if keepDue && e.due { keep.insert(e.id); continue }
            if let s = want[e.id], let at = e.at, abs(at - s.at) < 1000 { keep.insert(e.id) } else { cancel.append(e.id) }
        }
        let add = wanted.filter { s in adhanID(day: s.day, prayer: s.prayer).map { !keep.contains($0) } ?? false }
        return AdhanDiff(cancel: cancel, add: add)
    }

    /// What the set adhan alarms were made with: each prayer's file and whether it is on the phone, the stop word.
    static func adhanSignature(sounds: [String: String], present: [String: Bool], stop: String) -> String {
        adhanPrayers.map { p in "\(p)=\(sounds[p] ?? "")/\(present[p] == true ? "file" : "-")" }.joined(separator: ";") + "|\(stop)"
    }
}

/// A time left in words («ساعتان و٤٥ دقيقة», "2 hours, 45 minutes"), one place for Siri's answer (SiriAnswers), the
/// widget's label (SunPath) and the watch's (WatchSun). The system's own formatter in the app's language, and the
/// app's words where the system has none: it carries no time units for Central Kurdish («٢ h, ٤٥ min») nor Pashto's
/// plural hours («۲ h») (DELIVERY-1.4 1.24, U4). Here and not in a file of its own: PrayerPlan is in the app, the
/// widgets, the watch's app and its complications alike.
enum SpokenTime {
    /// The words of the web's TODAY «hours.other» and «minutes.other» (web/src/i18n/packs/ku.json, ps.json), and how
    /// two are joined where the system's own joining is a Latin comma. worker/test/spoken-time-1224.test.ts holds them.
    static let own: [String: (hour: String, minute: String, joined: String?)] = [
        "ku": (hour: "کاتژمێر", minute: "خولەک", joined: " و "),
        "ps": (hour: "ساعته", minute: "دقیقې", joined: nil),
    ]

    /// The hours and minutes, a zero part left out; `numbers` a CLDR numbering system, or the language's default.
    static func words(minutes: Int, lang: String, numbers: String? = nil) -> String {
        let f = DateComponentsFormatter()
        f.allowedUnits = minutes >= 60 ? [.hour, .minute] : [.minute]
        f.unitsStyle = .full
        f.zeroFormattingBehavior = .dropAll
        var cal = Calendar(identifier: .gregorian)
        cal.locale = Locale(identifier: tag(lang) + (numbers.map { "@numbers=\($0)" } ?? ""))
        f.calendar = cal
        guard let said = f.string(from: TimeInterval(minutes * 60)) else { return String(minutes) }
        return own[lang].map { mended(said, $0) } ?? said
    }

    /// The words set after «بعد»: Arabic's dual in the genitive («بعد ساعتين»), where the system writes it as a subject
    /// («ساعتان»). One place for Siri's answer, the widget's label and the watch's.
    static func afterWord(_ words: String, lang: String) -> String {
        guard lang == "ar" else { return words }
        return words.replacingOccurrences(of: "ساعتان", with: "ساعتين").replacingOccurrences(of: "دقيقتان", with: "دقيقتين")
    }

    /// Only the root's «h» and «min» are replaced: a system that has the words keeps its own.
    private static func mended(_ s: String, _ w: (hour: String, minute: String, joined: String?)) -> String {
        var fell = false
        let parts = s.split(separator: " ", omittingEmptySubsequences: false).map { p -> String in
            let comma = p.hasSuffix(",") ? "," : ""
            switch p.dropLast(comma.count) {
            case "h": fell = true; return w.hour + comma
            case "min": fell = true; return w.minute + comma
            default: return String(p)
            }
        }
        let out = parts.joined(separator: " ")
        return fell ? (w.joined.map { out.replacingOccurrences(of: ", ", with: $0) } ?? out) : out
    }

    /// The app's language code as the system's (shared/langs.ts `tag`): the four the app names otherwise.
    static func tag(_ lang: String) -> String {
        switch lang {
        case "zh": return "zh-Hans"
        case "uz": return "uz-Cyrl"
        case "tl": return "fil"
        case "ku": return "ckb"
        default: return lang
        }
    }
}
