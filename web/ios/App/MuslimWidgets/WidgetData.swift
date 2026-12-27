import Foundation

// The widgets' data (reply 0046): written by the app into the App Group (web/src/native/widget-data.ts builds it from the
// app's own engines, web/ios/App/App/WidgetBridgePlugin.swift writes it), read here. The app computes; the widgets only
// show. Every text is ready to show, in the app's language and its digits; only the countdown is a live timer.
// Nothing here reaches the network.

/// The Eids announced, as the app's background refresh read them while the app stayed closed (App/SuhoorAlarm.swift
/// SuhoorGlobalOffset): newer than the file, they stand in the place of the file's.
struct SeasonWord: Codable, Equatable {
    var fitr: String?
    var adha: String?
    var at: Double

    static let key = "muslim.season.eids"
    static func kept(_ d: UserDefaults? = UserDefaults(suiteName: WidgetStore.group)) -> SeasonWord? {
        d?.data(forKey: key).flatMap { try? JSONDecoder().decode(SeasonWord.self, from: $0) }
    }
}

extension WidgetData {
    /// The windows that stand: the file's, and with a word newer than it the word's own Eids in the place of the file's, each from
    /// its day's Fajr to its Maghrib, and no Ramadan past the Maghrib before Eid al-Fitr. A file with no `season` at all is of a person
    /// who turned the occasions' look off (or of a build without it): nothing hangs, whatever the word says.
    func seasons(_ word: SeasonWord?) -> [SeasonWindow] {
        WidgetData.seasons(season, word, built: built) { date, key in
            days.first { $0.date == date }?.times.first { $0.key == key }?.at
        } before: { date in days.last { $0.date < date }?.date }
    }

    /// The same over the days' times alone: `at` a day's prayer, `before` the day before one, as far as the file goes.
    static func seasons(_ file: [SeasonWindow]?, _ word: SeasonWord?, built: Double, _ at: (String, String) -> Double?, before: (String) -> String?) -> [SeasonWindow] {
        guard let mine = file else { return [] }
        guard let w = word, w.at > built else { return mine }
        var out: [SeasonWindow] = []
        for (kind, date) in [("eidFitr", w.fitr), ("eidAdha", w.adha)] {
            guard let date = date, let from = at(date, "fajr"), let to = at(date, "maghrib"), from < to else { continue }
            // The file's own window of that same day stands: begun at the Maghrib before, or longer than the day, as the server's file had
            // it when the app was open (web/src/occasions/engine.ts eidNow).
            let eve = before(date).flatMap { at($0, "maghrib") }
            let same = mine.first { $0.kind == kind && ($0.from == from || $0.from == eve) && $0.to >= to }
            out.append(same ?? SeasonWindow(kind: kind, from: from, to: to))
        }
        let eve = w.fitr.flatMap(before).flatMap { at($0, "maghrib") }
        for r in mine where r.kind == "ramadan" {
            let to = eve.map { min($0, r.to) } ?? r.to
            if r.from < to { out.append(SeasonWindow(kind: r.kind, from: r.from, to: to)) }
        }
        return out.sorted { $0.from < $1.from }
    }

    /// The occasion at a moment, or nil.
    func season(at date: Date, word: SeasonWord? = SeasonWord.kept()) -> String? {
        let t = date.timeIntervalSince1970 * 1000
        return seasons(word).first { $0.from <= t && t < $0.to }?.kind
    }

    /// The moments the ornament comes or goes in the next three days, for the timelines: an entry stands at each.
    func seasonEdges(after now: Date, word: SeasonWord? = SeasonWord.kept()) -> [Date] {
        let t = now.timeIntervalSince1970 * 1000
        // (in steps with their types said: whole, the compiler gave it up as too long to work out)
        let until: Double = t + 72 * 3_600_000
        let edges: [Double] = seasons(word).flatMap { (w: SeasonWindow) -> [Double] in [w.from, w.to] }
        return edges.filter { $0 > t && $0 < until }.map { Date(timeIntervalSince1970: $0 / 1000) }
    }

    /// A timeline's moments with the ornament's own among them.
    static func withSeason(_ dates: [Date], _ data: WidgetData?, now: Date) -> [Date] {
        guard let data = data else { return dates }
        return Array(Set(dates + data.seasonEdges(after: now))).sorted()
    }
}

enum WidgetStore {
    static let group = "group.com.alkhammashtalal.imuslim"
    static let file = "widgets.json"

    static var url: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent(file)
    }

    /// The file decoded once per process and shared by every widget (add-on 0072-add279 §1). One extension process draws
    /// all of the app's widgets; before this each timeline, snapshot and the adhkar widget's settings decoded the whole
    /// file again (about 1.5 MB held per copy of a 350 KB file, measured), so «reload all» of fourteen widgets held
    /// fourteen copies at once and the process peaked at 31 MB in the simulator, over the widgets' ~30 MB (Apple's
    /// forums; Apple documents no figure): a process killed while drawing leaves the widget black. Now one copy, decoded
    /// under a lock (never two at once), read again only when the app writes a new file (its date, size or file number).
    static func load() -> WidgetData? {
        guard let url = url else { return nil }
        return cache.value(stamp: WidgetFileStamp.of(url)) { decode(try? Data(contentsOf: url)) }
    }

    /// The file's bytes as the widgets read them; nil (never a crash) for no file, an empty one or one that does not
    /// decode, and every widget then shows its own fallback.
    static func decode(_ raw: Data?) -> WidgetData? {
        guard let raw = raw, !raw.isEmpty else { return nil }
        return try? JSONDecoder().decode(WidgetData.self, from: raw)
    }

    static func save(_ value: WidgetData) {
        guard let url = url, let data = try? JSONEncoder().encode(value) else { return }
        try? data.write(to: url, options: .atomic)
        cache.clear()
    }

    static let cache = WidgetDecodeCache<WidgetData>()
}

/// What tells one widgets.json from the next: its modification date, size and file number (the app writes atomically,
/// so a new file is a new file number); "" when there is no file.
enum WidgetFileStamp {
    static func of(_ url: URL) -> String {
        guard let a = try? FileManager.default.attributesOfItem(atPath: url.path) else { return "" }
        let t = (a[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0
        let n = (a[.size] as? NSNumber)?.int64Value ?? -1
        let f = (a[.systemFileNumber] as? NSNumber)?.int64Value ?? -1
        return "\(t)|\(n)|\(f)"
    }
}

/// One decoded value per process, kept while the stamp holds; the decoding runs under the lock, so callers on other
/// threads wait for the one copy instead of decoding their own.
final class WidgetDecodeCache<T> {
    private let lock = NSLock()
    private var stamp: String?
    private var stored: T?
    private(set) var decodes = 0

    func value(stamp: String, _ decode: () -> T?) -> T? {
        lock.lock()
        defer { lock.unlock() }
        if !stamp.isEmpty, stamp == self.stamp { return stored }
        stored = nil                    // the old copy goes before the new one is made
        stored = decode()
        decodes += 1
        self.stamp = stamp.isEmpty ? nil : stamp
        return stored
    }

    func clear() {
        lock.lock()
        stamp = nil
        stored = nil
        lock.unlock()
    }
}

struct WidgetData: Codable {
    var v: Int
    var lang: String
    var rtl: Bool
    /// When the app wrote this (ms since 1970).
    var built: Double
    var place: Place?
    var labels: Labels
    var days: [Day]
    var tasbih: Tasbih
    var adhkar: Adhkar
    /// «اسم الله لليوم» and «من أقوال السلف» (add-on 0072-add10; web/src/native/widget-names.ts, the contract in
    /// relay/w1/0072-names-widget/data-contract.md), each by the Riyadh date. Optional: a file of an older app has none.
    var nameDays: [NameDay]?
    var salafDays: [SalafDay]?
    /// The widgets added in 1.3.1 (add-on 0072-add246; web/src/native/widget-more.ts): absent in an older app's file.
    var more: More?
    /// When the occasion's small lantern or star hangs (Talal, 27 December 2026; web/src/occasions/season-windows.ts): the app's own
    /// reckoning, ahead. Absent with «مظهر المناسبات» off, with no place, and in a file written before 1.4.0: nothing hangs.
    var season: [SeasonWindow]?

    /// `kind`: ramadan, eidFitr or eidAdha; from `from` until `to` (ms).
    struct SeasonWindow: Codable { var kind: String; var from: Double; var to: Double }

    struct Place: Codable { var name: String; var tz: String }

    struct Labels: Codable {
        var nextPrayer: String     // «الصلاة القادمة»
        var remaining: String      // «المتبقي»
        var after: String          // «بعد {t}»: {t} is the countdown, for the lock screen
        var ayahOfDay: String      // «آية اليوم»
        var hadithOfDay: String    // «حديث اليوم»
        var tasbih: String         // «المسبحة»
        var adhkarNow: String      // «حان وقتها»
        var cont: String           // «تابع ←»
        var openApp: String        // «افتح التطبيق لتحديث المواقيت»
        var noPlace: String        // «حدّد مدينتك في التطبيق»
        /// «اضغط لقراءتها»: an ayah too long for the widget is never shown in part (CLAUDE.md §3 rule 4).
        var readAyah: String?
        /// The gallery's name and description of each widget, in the app's language: keys next, times, date, ayah,
        /// hadith, tasbih, adhkar, mawaqif.
        var names: [String: NameDesc]
        /// «أذكار المواقف»'s eight buttons (reply 0051): each situation's name as the app has it, and its link.
        var mawaqif: [MawaqifButton]?
        /// Add-on 0072-add10: «اسم الله لليوم», «التالي», «شارك», «التكملة في التطبيق».
        var nameOfDay: String?
        var nextPage: String?
        /// Add-on 0072-add54: «السابق», and the screen reader's «{b}، صفحة {n} من {t}» for «السابق» and «التالي».
        var prevPage: String?
        var navPage: String?
        var share: String?
        var continueInApp: String?
        /// Add-on 0072-add23 §4.7: «النص بالعربية» in the app's language, above a quoted text in Arabic outside the
        /// Arabic interface (the salaf saying); none in Arabic.
        var quoteInArabic: String?
    }
    struct MawaqifButton: Codable { var id: String; var name: String; var url: String }
    struct NameDesc: Codable { var name: String; var desc: String }

    struct Day: Codable {
        var date: String           // 2026-10-14, in the place's time zone
        var start: Double          // its midnight (ms)
        var end: Double            // the next midnight (ms)
        var weekday: String        // «الأربعاء»
        var gregorian: String      // «الأربعاء ١٤ أكتوبر ٢٠٢٦»
        var gregorianShort: String // «الأربعاء ١٤ أكتوبر»
        var hijri: Hijri
        /// fajr, sunrise, dhuhr, asr, maghrib, isha, then midnight and lastThird (of the night that begins this
        /// evening), each with its name and its time, ready to show.
        var times: [Time]
        var ayah: Ayah?
        var hadith: Hadith?
        /// The date card's sky through the day (add-on 0071-add16): each state from its moment on. Empty with no place.
        var sky: [Sky]?
        /// The date card's occasion line for the day, «الأيام البيض · بعد يومين» (add-on 0072-add246 §2.1); absent
        /// when there is none and in a file written before 1.3.1.
        var occasion: String?
        /// The prayer state through the day (add-on 0072-add271 §1), written by the app from its one source
        /// (web/src/daily/prayer-window.ts): the widgets read it and compute none. Absent in a file written before 1.3.2.
        var windows: [Window]?
    }
    /// From `from` until `to`: the prayer whose time it is (`current`, absent between sunrise and Dhuhr and between
    /// midnight and Fajr), the short line «وقت الفجر حتى ٦:٤٠ ص» ready to show, and the span the ring measures.
    struct Window: Codable {
        var from: Double
        var to: Double
        var current: String?
        var line: String
        var barFrom: Double
        var barTo: Double
        var wait: Bool
    }
    struct Sky: Codable {
        var state: String          // night, fajr, morning, dhuhr, asr, maghrib
        var at: Double             // ms
    }

    /// One Riyadh day's name (add-on 0072-add10 §1): its pages in the order of the name's page, only those it has.
    struct NameDay: Codable {
        var day: String
        var start: Double
        var end: Double
        var n: Int
        var count: Int
        var name: String           // Arabic, in every language
        var latin: String?         // a sourced pronunciation; none today
        var of: String             // «٥ من ٩٦»
        var url: String            // imuslim://today/name/5
        var shareUrl: String       // imuslim://today/name/5/share
        var pages: [NamePage]
    }
    /// kind: ayah (label text ref source url meaning), hadith (label text grade attribution source url meaning),
    /// meaning (label paragraphs source url), reading (label inArabic partLabels sentences url).
    struct NamePage: Codable {
        var kind: String
        var label: String
        var text: String?
        /// The ayah page's Uthmanic text from the King Fahd Complex's file (add-on 0072-add279 §1-ب, widget-names.ts):
        /// drawn in the Complex's Hafs font, its waqf marks on their words, as «آية اليوم»; absent on Android and in a
        /// file written before it, where `text` is drawn in Amiri as before.
        var uthmani: String?
        var ref: String?
        var grade: String?
        var attribution: String?
        var source: String?
        var url: String
        var meaning: Meaning?
        var paragraphs: [String]?
        /// «الشرح متاح بالعربية» on «القراءة»; «النص بالعربية» on a quoted text with no meaning in the reader's
        /// language (al-Saʿdi; add-on 0072-add23 §4.7). Outside Arabic only.
        var inArabic: String?
        var partLabels: [String]?
        var sentences: [Sentence]?
    }
    struct Meaning: Codable { var text: String; var lang: String; var source: String }
    struct Sentence: Codable { var part: Int; var text: String }

    /// One Riyadh day's salaf saying (add-on 0072-add10 §2), Arabic in every language.
    struct SalafDay: Codable {
        var day: String
        var start: Double
        var end: Double
        var n: Int
        var topic: String
        var text: String
        var parts: [SalafPart]
        var attribution: String    // «قال فلان» / «يُروى عن فلان»
        var source: String         // «الزهد» للإمام أحمد بن حنبل، ص99
        var book: String
        var author: String
        var place: String
        var url: String            // the Shamela page
        var appUrl: String
        var shareUrl: String
    }
    struct SalafPart: Codable { var text: String; var gloss: Bool }
    struct Hijri: Codable {
        var day: String            // «٣»
        var month: String          // «جمادى الأولى»
        var year: String           // «١٤٤٨هـ»
        var text: String           // «٣ جمادى الأولى ١٤٤٨هـ»
        var withWeekday: String?   // «Friday, 10 Jumada II 1448 AH» (widget-data.ts hijriWeekdayText); absent in older files
    }
    struct Time: Codable {
        var key: String            // fajr … isha, midnight, lastThird
        var name: String           // «العصر»
        var at: Double             // ms
        var text: String           // «٣:٢٥ م»
        /// One of the five prayers (the countdown and «next» use only these, with sunrise excluded).
        var prayer: Bool
        /// The line under the five prayers' names in the large times widget (add-on 0072-add59;
        /// web/src/v2/daily/sunan.ts): the sunnah before, the fard and the sunnah after, and the row's spoken label.
        /// None for sunrise, the middle of the night and the last third, and in a file written before it.
        var sunan: Sunan?
    }
    struct Sunan: Codable {
        var parts: [Part]          // «٤ قبلها», «الفرض ٤», «٢ بعدها», in reading order
        var sep: String            // « ✦ » in Arabic, « · » elsewhere
        var label: String          // «الظهر، ١٢:٠٢ م، أربع ركعات قبلها، الفرض أربع، ركعتان بعدها»
        /// Add-on 0072-add67 §1: the row's own name on a Friday's Dhuhr, «الجمعة» (the time's `name` stays «الظهر»
        /// for the next-prayer widgets); absent on the other rows and days, and in a file written before it.
        var name: String?
        struct Part: Codable {
            var kind: String       // before, fard, after
            var text: String
        }
    }
    struct Ayah: Codable {
        var text: String           // the ayah as the app shows it (D1's text, offline copy in the app)
        var ref: String            // «البقرة • ٣٢»
        var url: String            // imuslim://quran/2/32
        /// Decision 17 (decisions-1.3): the ayah's human meaning in the reader's content language (QuranEnc or the
        /// Ayat archive as the reader serves it, else Sahih International), under the Arabic while both fit whole;
        /// never a machine translation. Absent in Arabic and in a file written before it.
        var meaning: Meaning?
        /// Add-on 0072-add167 (decision 35): the King Fahd Complex's Uthmanic text of the ayah and its sura's title, from
        /// the Complex's file the app carries, drawn in the Complex's Hafs font the widget carries (MWFont.hafs). Absent
        /// in a file written before it, or where the app had no such file: the ayah is then `text` in Amiri, as before.
        var uthmani: String?
        var title: String?

        /// What the widget draws: the Complex's text where it came, else as before (its face: Views.swift `font`).
        var shown: String { uthmani ?? text }
    }
    struct Hadith: Codable {
        var text: String           // HadeethEnc's Arabic text as served
        var grade: String          // «صحيح»
        var attribution: String    // «متفق عليه»
        var url: String            // imuslim://hadith/5503
        /// Decision 17: HadeethEnc's own row in the reader's content language, under the Arabic while both fit whole.
        var meaning: Meaning?
    }

    /// The tasbih as the app's Tasbih.tsx counts (web/src/v2/daily/tasbih/Tasbih.tsx `tap`), so «+١» in the widget
    /// counts exactly as a tap in the app; the app reads the state back when it opens.
    ///   after == false (a free count): one step; target 0 counts on without end; otherwise at the target it stays full,
    ///     and the next tap starts again at one (n >= target → n = 1, else n + 1).
    ///   after == true («بعد الصلاة», hadith 10948: 33, 33, 33, then the hundredth): at the last step's target it stays
    ///     done (no change); otherwise n + 1, and when n reaches the step's target, the next step begins at n = 0 (the
    ///     last step keeps n at its target).
    /// Each tap also adds one to `total` (today's total, `day` its date).
    struct Tasbih: Codable {
        var steps: [Step]
        var step: Int
        var n: Int
        var after: Bool
        var total: Int
        var day: String
        /// The ten digits the app writes in this language, 0 to 9 («٠١٢٣٤٥٦٧٨٩», «০১২৩৪৫৬৭৮৯», "0123456789"):
        /// the count is written with them.
        var digits: String
        /// Set by the widget when it counts; the app clears it after reading.
        var changedByWidget: Bool?
        /// `say`: outside Arabic, the words' reading in the reader's letters (add-on 0072-add266, widget-data.ts).
        struct Step: Codable { var zikr: String; var target: Int; var say: String? }
    }

    /// The adhkar of the time: the morning's after fajr, the evening's after asr (the rule shown on the board; no ruling
    /// is written here), with today's progress.
    struct Adhkar: Codable {
        var day: String            // the day the progress is for
        var morning: Part
        var evening: Part
        struct Part: Codable {
            var title: String      // «أذكار الصباح»
            var progress: String   // «٤ من ١٢»
            var none: String       // «٠ من ١٢», for a day the app has not opened yet
            var fraction: Double   // 0…1
            var url: String        // imuslim://today/adhkar?c=…
        }
    }

    // MARK: The 1.3.1 block (add-on 0072-add246 §2–§3; relay/w1/home-design/widgets-1.3.1/LIST.md)

    struct More: Codable {
        var v: Int
        /// «sky» (the «السماء» look) or «classic» (the widgets' first look), from «مظهر يومك» in the app.
        var look: String
        var names: [String: NameDesc]
        var labels: MoreLabels
        /// The place rounded to 0.1° (about 11 km): what the widget sends Open-Meteo (WeatherFetch.swift).
        var geo: Geo?
        /// The hours of weather the app keeps for the place, and when it fetched them.
        var weather: Hours?
        var qudsiDays: [QudsiDay]
        var wird: Wird?
        var khatma: Khatma?
        var fasting: [FastDay]
        var links: [Link]
        var share: Share
        /// The adhkar widget's pages (add-on 0072-add247 §1.4; web/src/native/widget-adhkar.ts): every category it may
        /// show, each dhikr in Arabic with its count, and the categories' order shared with the app. Absent in a file
        /// written before 1.3.1 build 32.
        var adhkar: AdhkarPages?
        /// «العدّ إلى الإفطار» (Ramadan 1.4.0; Shared/PrayerPlan.swift). Absent in a file written before 1.4.0.
        var iftar: IftarPlan.Block?
    }
    struct AdhkarPages: Codable {
        /// The categories in the app's order: the order the reader last chose in the widget, else the app's own.
        var order: [String]
        var cats: [AdhkarCat]
        /// «{n} مرات» in the app's language, for the screen reader («×٣» is what shows).
        var countLabel: String?
    }
    struct AdhkarCat: Codable {
        var id: String
        var name: String
        var url: String              // imuslim://mawaqif/travel
        var items: [AdhkarItem]
    }
    struct AdhkarItem: Codable {
        var text: String             // the hadith's own words, Arabic in every language
        var count: Int?
        var intro: String?           // «تقول إذا وضعت رجلك في الركاب:», in the app's language
        var attribution: String?
        /// Add-ons 0072-add264 and 0072-add266, outside Arabic only (web/src/native/widget-adhkar.ts): how to say it in
        /// the reader's letters and what it means, from Hisn al-Muslim on IslamHouse or HadeethEnc (the reading by rule
        /// where none prints one, unmarked), and the editions' credit; absent in Arabic. `meaningNote`: «no approved
        /// translation in your language yet», the English edition's meaning after it where there is one. `*Dir`: «rtl» or «ltr».
        var say: String?
        var sayDir: String?
        var meaningNote: String?
        var meaning: String?
        var meaningDir: String?
        var credit: String?
    }
    struct MoreLabels: Codable {
        var lastReading: String      // «آخر قراءة {t}»
        var fastingNext: String
        var fastingNone: String
        var hifz: String
        var noPlan: String
        var noKhatma: String
        var weather: [String: String] // clear, partly, cloudy, rain
        var weatherTitle: String
        var qudsi: String
        var wird: String
        var khatma: String
        var fasting: String
        var shareTitle: String
        var shareSub: String
        var shareApp: String
    }
    struct Geo: Codable { var lat: Double; var lng: Double }
    struct Hours: Codable {
        var fetched: Double
        var hours: [Hour]
    }
    struct Hour: Codable {
        var at: Double
        var state: String
        var temp: Double?
    }
    struct QudsiDay: Codable {
        var day: String
        var start: Double
        var end: Double
        var n: Int
        var m: Int
        var count: String            // «حديث ١٢ من ١٦٤»
        var narrator: String?
        var text: String
        var textLang: String
        var grade: String
        var takhrij: String
        var url: String              // imuslim://card/qudsi
    }
    struct WirdRow: Codable { var part: String; var title: String; var line: String; var done: Bool }
    struct Wird: Codable {
        var title: String
        var summary: String
        var rows: [WirdRow]
        var done: Int
        var total: Int
        var fraction: Double
        var progress: String
        var url: String
    }
    struct Khatma: Codable {
        var title: String
        var line: String
        var done: Int
        var total: Int
        var fraction: Double
        var progress: String
        var started: Bool
        var url: String
    }
    struct FastDay: Codable {
        var date: String
        var start: Double
        var kind: String             // recommended, not, single, sighting
        var name: String
        var status: String
    }
    struct Link: Codable { var id: String; var name: String; var url: String; var symbol: String }
    struct Share: Codable { var url: String }
}
