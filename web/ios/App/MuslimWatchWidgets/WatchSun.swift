import CoreGraphics
import Foundation

// The approved watch screens' numbers (add-on 0072-add282, § «الاعتماد النهائي», Talal 4 Dec 11:18), taken literally
// from their generator (relay/w1/0072-review-queue/watch282/premium.py, build2.py, stars.py): the board draws a 328 ×
// 402 screen (49 mm at 1.6 board units to the point); every place and size here is in those units, and the views scale
// them by the screen's width over 328. And the rules that depend on the time alone: which prayer the screen is about,
// its approach stage, where the sun and the moon are, the sky's light, the complications' timeline and relevance.
// Pure Foundation: the watch app, its complications and the Mac (worker/test/watch-282.test.ts) compile this file.

enum WatchSun {
    // MARK: - The board

    static let board = CGSize(width: 328, height: 402)
    /// Board units per point on the 49 mm board (stars.py gen(…, s=1.6)).
    static let starScale: CGFloat = 1.6
    /// The screen's corner on the board (.scr border-radius).
    static let corner: CGFloat = 60

    /// The day's arc: a quadratic from sunrise (left: the east) over the zenith to maghrib (right). The day reads left to
    /// right in every language (Rules: «الفجر يسارًا والعشاء يمينًا»).
    static let p0 = CGPoint(x: 40, y: 330), p1 = CGPoint(x: 164, y: 70), p2 = CGPoint(x: 288, y: 330)

    static func point(_ t: Double) -> CGPoint {
        let t = CGFloat(t), a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t
        return CGPoint(x: a * p0.x + b * p1.x + c * p2.x, y: a * p0.y + b * p1.y + c * p2.y)
    }

    /// The arc from t0 to t1 as one quadratic (premium.py seg): its ends and its control point.
    static func segment(_ t0: Double, _ t1: Double) -> (from: CGPoint, control: CGPoint, to: CGPoint) {
        let k0 = CGFloat((1 - t0) * (1 - t1)), k1 = CGFloat((1 - t0) * t1 + t0 * (1 - t1)), k2 = CGFloat(t0 * t1)
        let c = CGPoint(x: p0.x * k0 + p1.x * k1 + p2.x * k2, y: p0.y * k0 + p1.y * k1 + p2.y * k2)
        return (point(t0), c, point(t1))
    }

    /// Where each time's star stands (premium.py MARK): Fajr and Isha under the horizon's two ends, sunrise and maghrib
    /// on them, Dhuhr and Asr on the arc.
    static func mark(_ key: String) -> CGPoint? {
        switch key {
        case "fajr": return CGPoint(x: 26, y: 352)
        case "sunrise": return CGPoint(x: 40, y: 330)
        case "dhuhr": return point(0.5)
        case "asr": return point(0.7)
        case "maghrib": return CGPoint(x: 288, y: 330)
        case "isha": return CGPoint(x: 306, y: 352)
        default: return nil
        }
    }

    /// Each time's place on the arc (premium.py MT), for the lit road from the sun to the next star.
    static func arcT(_ key: String) -> Double? {
        switch key {
        case "sunrise": return 0
        case "dhuhr": return 0.5
        case "asr": return 0.7
        case "maghrib": return 1
        default: return nil
        }
    }

    /// The stars' strength in each light (premium.py STAROP; § ١).
    static func starOpacity(_ state: String) -> Double {
        switch state {
        case "fajr": return 0.75
        case "morning": return 0.35
        case "dhuhr": return 0.3
        case "asr": return 0.42
        case "maghrib": return 0.85
        default: return 1
        }
    }

    /// The board's seed for each light (premium.py's screens), so the stars of a light stay where they are all its time.
    static func seed(_ state: String) -> UInt32 {
        switch state {
        case "fajr": return 7
        case "morning", "dhuhr": return 9
        case "asr": return 13
        case "maghrib": return 33
        default: return 21
        }
    }

    /// Where no star may fall, before the sun, the moon and the time stars (premium.py screen2 `clear`): the text and
    /// the ground.
    static let textClear = CGRect(x: 40, y: 16, width: 248, height: 162)
    static let groundClear = CGRect(x: 0, y: 316, width: 328, height: 86)

    // MARK: - The approach (§ ٢)

    enum Stage: Int, Comparable {
        case normal = 0, soon = 1, near = 2, now = 3
        static func < (a: Stage, b: Stage) -> Bool { a.rawValue < b.rawValue }
    }

    static let minute: Double = 60_000
    /// Stage 1 from 30 minutes before the adhan, stage 2 from 10, stage 3 from the adhan to 15 minutes after it
    /// (§ ٢: «من الأذان حتى +15 د، قرار المنسّق»).
    static let soonBefore = 30 * minute
    static let nearBefore = 10 * minute
    static let nowAfter = 15 * minute
    /// The next prayer's star by stage (premium.py: {0:9,1:12,2:15,3:19}).
    static func nextStarRadius(_ s: Stage) -> CGFloat { [9, 12, 15, 19][s.rawValue] }

    static func stage(at: Double, now: Double, prayer: Bool) -> Stage {
        guard prayer else { return .normal }        // sunrise has no adhan: no approach
        let left = at - now
        if left <= 0 { return now < at + nowAfter ? .now : .normal }
        if left <= nearBefore { return .near }
        if left <= soonBefore { return .soon }
        return .normal
    }

    /// A time of the day, as the slice carries it.
    struct Time: Equatable {
        var key: String
        var name: String
        var at: Double
        var text: String
        var prayer: Bool
    }

    /// What the screen is about at `now`: the prayer whose adhan was less than 15 minutes ago (stage 3), else the next of
    /// the five and sunrise (the board after Fajr shows «الشروق»); with the time before it, for the ring.
    struct Focus: Equatable {
        var time: Time
        var stage: Stage
        /// The time before it (the ring's start): a prayer or sunrise, or the day's start.
        var previous: Double
        /// What has passed of the time between `previous` and the focus (the shamsa's ring), 0…1.
        func done(_ now: Double) -> Double {
            if stage == .now { return 1 }
            let span = max(1, time.at - previous)
            return min(1, max(0, (now - previous) / span))
        }
    }

    static func focus(_ times: [Time], now: Double, dayStart: Double) -> Focus? {
        let sorted = times.sorted { $0.at < $1.at }
        if let t = sorted.last(where: { $0.prayer && $0.at <= now && now < $0.at + nowAfter }) {
            let before = sorted.last { $0.at < t.at }?.at ?? dayStart
            return Focus(time: t, stage: .now, previous: before)
        }
        guard let next = sorted.first(where: { $0.at > now }) else { return nil }
        let before = sorted.last { $0.at <= now }?.at ?? dayStart
        return Focus(time: next, stage: stage(at: next.at, now: now, prayer: next.prayer), previous: before)
    }

    // MARK: - The sky, the sun and the moon

    /// The light now: the last of the app's sky moments at or before `now` (WidgetData.Day.sky); the night without one.
    static func sky(_ moments: [(state: String, at: Double)], now: Double) -> String {
        moments.filter { $0.at <= now }.max { $0.at < $1.at }?.state ?? "night"
    }

    /// The sun's place on the arc, from sunrise (0) to maghrib (1), through Dhuhr (0.5) and Asr (0.7) so it stands on
    /// their stars at their times; nil before sunrise and from maghrib on (§ ١: no disc, only the horizon's light).
    static func sunT(sunrise: Double?, dhuhr: Double?, asr: Double?, maghrib: Double?, now: Double) -> Double? {
        guard let a = sunrise, let d = dhuhr, let s = asr, let m = maghrib, a < d, d < s, s < m, now >= a, now < m else { return nil }
        func lerp(_ x0: Double, _ x1: Double, _ t0: Double, _ t1: Double) -> Double { t0 + (t1 - t0) * (now - x0) / (x1 - x0) }
        if now < d { return lerp(a, d, 0, 0.5) }
        if now < s { return lerp(d, s, 0.5, 0.7) }
        return lerp(s, m, 0.7, 1)
    }

    /// The moon's age in days since the new moon (a mean synodic month from the new moon of 6 January 2000, 18:14 UTC):
    /// its phase on the screen is tonight's (§ ١).
    static let synodic = 29.530588
    static let newMoon2000: Double = 947_182_440_000
    static func moonAge(_ now: Double) -> Double {
        let d = (now - newMoon2000) / 86_400_000
        let a = d.truncatingRemainder(dividingBy: synodic)
        return a < 0 ? a + synodic : a
    }

    /// The lit part of the disc (premium.py moon2: f), and whether the moon wanes (lit on the left).
    static func moonPhase(_ age: Double) -> (lit: Double, waning: Bool) {
        ((1 - cos(2 * .pi * age / synodic)) / 2, age > synodic / 2)
    }

    /// The moon's place in the night: on the arc by the night's part gone, from maghrib to the next Fajr.
    static func moonT(maghrib: Double?, fajr: Double?, now: Double) -> Double? {
        // one night: maghrib and the Fajr after it (not yesterday's maghrib and tomorrow's Fajr round a day)
        guard let m = maghrib, let f = fajr, f > m, f - m < 86_400_000, now >= m, now < f else { return nil }
        return min(0.94, max(0.06, (now - m) / (f - m)))
    }

    enum Glow: String { case dawn, mid, low, high }

    /// The horizon's light under the sun (premium.py hglow): its centre on the board's x, its colours and strength.
    /// Fajr's pearl light rises on the left and the dusk's on the right before sunrise and after maghrib.
    static func glow(state: String, sunT: Double?) -> (x: CGFloat, kind: Glow, opacity: Double)? {
        if let t = sunT {
            let x = point(t).x
            if t >= 0.75 { return (x, .low, 0.8) }
            if state == "morning" { return (x, .mid, 0.7) }
            return (x, .mid, 0.6)
        }
        switch state {
        case "fajr": return (46, .dawn, 1)
        case "maghrib": return (296, .low, 1)
        default: return nil
        }
    }

    // MARK: - The complications (§ ٢، § ٤)

    /// The moments a premium complication changes: each time (the focus moves on), each approach threshold of each prayer
    /// (30 and 10 minutes before, the adhan, 15 minutes after), each light of the sky, and each day's start; after `now`,
    /// in order, at most `max`.
    static func changes(_ times: [Time], skies: [Double], dayStarts: [Double], now: Double, max: Int = 60) -> [Double] {
        var out = Set<Double>()
        for t in times {
            if t.at > now { out.insert(t.at) }
            if t.prayer {
                for m in [t.at - soonBefore, t.at - nearBefore, t.at + nowAfter] where m > now { out.insert(m) }
            }
        }
        for s in skies where s > now { out.insert(s) }
        for d in dayStarts where d > now { out.insert(d) }
        return Array(out.sorted().prefix(max))
    }

    /// The Smart Stack card's relevance (§ ٤): high from 30 minutes before a prayer's adhan to 15 minutes after it, low
    /// otherwise. The system decides what it shows; this only says when the card is useful.
    static func relevant(_ times: [Time], now: Double) -> Bool {
        times.contains { $0.prayer && now >= $0.at - soonBefore && now < $0.at + nowAfter }
    }

    static let highRelevance: Float = 100
    static let lowRelevance: Float = 1
    /// The day's name: always below a prayer's card (§ ٥: «بأولوية منخفضة»).
    static let nameRelevance: Float = 0.5

    // MARK: - Words

    /// The low-wrist countdown (§ ٣): hours and minutes, «١:٥٦», or the minutes alone under an hour, «٨ د».
    static func quietCountdown(_ left: Double, minutes: String, digits: String?) -> String {
        // whole minutes gone by as the board counts them («١:٥٦» for 1:56:10, «٨ د» for 8:42); the last one is 1
        let m = left > 0 ? max(1, Int((left / minute).rounded(.down))) : 0
        let latin = m >= 60 ? String(format: "%d:%02d", m / 60, m % 60) : minutes.replacingOccurrences(of: "{n}", with: "\(m)")
        return write(latin, digits)
    }

    /// A number in the app's digits.
    static func write(_ latin: String, _ digits: String?) -> String {
        guard let d = digits.map(Array.init), d.count == 10 else { return latin }
        return String(latin.map { ch in ch.wholeNumberValue.map { d[$0] } ?? ch })
    }
}

// MARK: - A moment of the slice

/// Everything the premium screens and complications draw at `now`, from the iPhone's slice alone (WatchSlice): the
/// times are the app's (§ ٦), nothing is computed here but where they fall.
struct WatchNow {
    var model: WatchSlice.Model
    var now: Double
    var day: WatchSlice.Model.Day
    /// The six times of every day the slice keeps.
    var times: [WatchSun.Time]
    var focus: WatchSun.Focus?
    var sky: String
    var sunT: Double?
    var moonT: Double?
    var moonAge: Double
    /// Today's times already gone (before Fajr: all of yesterday's).
    var passed: Set<String>

    var words: WatchWords { WatchWords.of(model.lang) }
    var digits: String? { model.tasbih?.digits }

    static func make(_ m: WatchSlice.Model, now: Double) -> WatchNow? {
        guard let day = WatchSlice.day(m, at: now) else { return nil }
        let times = m.days.flatMap { d in
            d.times.filter { WatchSlice.keys.contains($0.key) }.map { WatchSun.Time(key: $0.key, name: $0.name, at: $0.at, text: $0.text, prayer: $0.prayer) }
        }
        let skies = m.days.flatMap { $0.sky ?? [] }.map { (state: $0.state, at: $0.at) }
        let today = Dictionary(day.times.map { ($0.key, $0.at) }, uniquingKeysWith: { a, _ in a })
        let sunT = WatchSun.sunT(sunrise: today["sunrise"], dhuhr: today["dhuhr"], asr: today["asr"], maghrib: today["maghrib"], now: now)
        // last night's maghrib: the slice may start today (the app's file does), then a day before today's
        let maghrib = times.filter { $0.key == "maghrib" && $0.at <= now }.map(\.at).max()
            ?? times.filter { $0.key == "maghrib" }.map(\.at).min().map { $0 - WatchSlice.dayMs }
        let fajr = times.filter { $0.key == "fajr" && $0.at > now }.map(\.at).min()
        var passed = Set(day.times.filter { $0.at <= now }.map(\.key))
        if let f = today["fajr"], now < f { passed = ["dhuhr", "asr", "maghrib", "isha"] }
        return WatchNow(model: m, now: now, day: day, times: times,
                        focus: WatchSun.focus(times, now: now, dayStart: day.start),
                        sky: WatchSun.sky(skies, now: now), sunT: sunT, moonT: WatchSun.moonT(maghrib: maghrib, fajr: fajr, now: now),
                        moonAge: WatchSun.moonAge(now), passed: passed)
    }

    /// The complications' timeline (§ ٢): an entry now and at every change (WatchSun.changes), and on each hour between so
    /// the ring moves; asked again after the last one, within a day.
    static func timeline(_ m: WatchSlice.Model?, now: Double) -> (entries: [Double], reload: Double) {
        guard let m else { return ([now], now + 3_600_000) }
        let times = m.days.flatMap { d in d.times.filter { WatchSlice.keys.contains($0.key) }.map { WatchSun.Time(key: $0.key, name: $0.name, at: $0.at, text: $0.text, prayer: $0.prayer) } }
        let skies = m.days.flatMap { $0.sky ?? [] }.map(\.at)
        let horizon = now + WatchSlice.dayMs
        var moments = Set(WatchSun.changes(times, skies: skies, dayStarts: m.days.map(\.start), now: now, max: 200).filter { $0 <= horizon })
        var h = (now / 3_600_000).rounded(.down) * 3_600_000 + 3_600_000
        while h <= horizon { moments.insert(h); h += 3_600_000 }
        let sorted = moments.sorted()
        return ([now] + sorted, min(sorted.last ?? now + 3_600_000, horizon))
    }

    /// The screen reader's words for the next prayer (§ ٦): «الفجر، بعد ثلاث ساعات وخمس وخمسين دقيقة», the duration
    /// spelt by the system in the app's language; at the adhan, «حان وقت العصر».
    func spoken() -> String {
        guard let f = focus else { return model.labels.openApp ?? "" }
        if f.stage == .now { return "\(words.itsTime) \(f.time.name)" }
        let fmt = DateComponentsFormatter()
        fmt.unitsStyle = .full
        fmt.allowedUnits = f.time.at - now >= 3_600_000 ? [.hour, .minute] : [.minute]
        var cal = Calendar(identifier: .gregorian)
        cal.locale = Locale(identifier: Self.tag(model.lang))
        fmt.calendar = cal
        let left = Self.ownUnits(fmt.string(from: max(60, (f.time.at - now) / 1000)) ?? "", model.lang)
        let (before, after) = WatchSlice.around(model.labels.after)
        return "\(f.time.name)، \(before)\(left)\(after)".replacingOccurrences(of: "، ", with: model.rtl ? "، " : ", ")
    }

    /// The app's language code as the system's (shared/langs.ts `tag`): by «ku» the system writes Kurmanji and by «uz»
    /// Uzbek in Latin letters, not the app's Sorani and Cyrillic. The same lines as SunPath's.
    static func tag(_ lang: String) -> String {
        switch lang {
        case "zh": return "zh-Hans"
        case "uz": return "uz-Cyrl"
        case "ku": return "ckb"
        case "tl": return "fil"
        default: return lang
        }
    }

    /// The system has no Central Kurdish hour or minute («١ h, ٤٢ min»), nor Pashto's hour in the plural: the app's own
    /// words (TODAY.hours, TODAY.minutes; web/src/i18n/units.ts). The same lines in SiriAnswers and SunPath.
    static func ownUnits(_ s: String, _ lang: String) -> String {
        switch lang {
        case "ku", "ckb": return s.replacingOccurrences(of: " min", with: " خولەک").replacingOccurrences(of: " h", with: " کاتژمێر").replacingOccurrences(of: ", ", with: "، ")
        case "ps": return s.replacingOccurrences(of: " h", with: " ساعته")
        default: return s
        }
    }
}
