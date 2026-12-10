import Foundation

// The sun path of the widget «مسار الشمس» (add-on 0072-add255 §4, board SunWidget2), the same curve as the home's hero
// (§2.5): the maths of web/src/v2/home/mihrab/sunpath.ts, ported line for line, Foundation only, so it compiles on the
// Mac as it is (web/scripts/sunpath-swift-check.swift compares it with the TS output in
// worker/test/fixtures/sunpath-add255.json; worker/test/widget-sunpath-0072-add255.test.ts writes and checks that file).
// - Order B, fixed in every language: Fajr on the left, Isha the last point on the right.
// - Real times map to u piecewise-linearly through Fajr .06, sunrise .14, Dhuhr .5, Maghrib .86, Isha .95; Asr lands
//   where its time falls. Altitude alt(u) = sin(π(u − .14)/.72): Fajr and Isha sit below the horizon.
// Times are ms since 1970, plain numbers.

enum SunPath {
    static let kinds = ["fajr", "dhuhr", "asr", "maghrib", "isha"]
    /// The anchors of §2.5.
    static let uFajr = 0.06, uSunrise = 0.14, uDhuhr = 0.5, uMaghrib = 0.86, uIsha = 0.95
    /// The path's ends: Fajr to Isha.
    static let u0 = uFajr, u1 = uIsha
    /// Before Fajr the sun is a dim dot below the horizon, from the path's first point (gen4 sp_path's 0.035).
    static let uStart = 0.035

    static func alt(_ u: Double) -> Double { sin(Double.pi * (u - 0.14) / 0.72) }

    struct Times {
        var fajr, sunrise, dhuhr, asr, maghrib, isha: Double
        func at(_ k: String) -> Double {
            switch k {
            case "fajr": return fajr
            case "sunrise": return sunrise
            case "dhuhr": return dhuhr
            case "asr": return asr
            case "maghrib": return maghrib
            default: return isha
            }
        }
    }

    static func anchor(_ k: String) -> Double {
        switch k {
        case "fajr": return uFajr
        case "dhuhr": return uDhuhr
        case "maghrib": return uMaghrib
        case "isha": return uIsha
        default: return uSunrise
        }
    }

    /// A moment → u (sunpath.ts uOf): before Fajr it runs back to uStart over the hour before Fajr; after Isha it holds.
    static func u(_ t: Times, _ x: Double) -> Double {
        let pts: [(Double, Double)] = [(t.fajr - 3_600_000, uStart), (t.fajr, uFajr), (t.sunrise, uSunrise),
                                       (t.dhuhr, uDhuhr), (t.maghrib, uMaghrib), (t.isha, uIsha)]
        if x <= pts[0].0 { return uStart }
        for i in 1..<pts.count {
            let (t0, a) = pts[i - 1], (t1, b) = pts[i]
            if x <= t1 { return t1 == t0 ? b : a + (b - a) * (x - t0) / (t1 - t0) }
        }
        return uIsha
    }

    /// Where a prayer sits on the path: its anchor, Asr at its own time's u.
    static func prayerU(_ t: Times, _ k: String) -> Double { k == "asr" ? u(t, t.asr) : anchor(k) }

    struct Box { var x0, x1, hy, ah: Double }

    /// The small sky widget's curve (build 44, fix 2: the third line over the sun). With the current prayer's line under
    /// the countdown, the text reaches 84 pt down, and the board's arc (horizon 116, height 34) put the noon sun at 82,
    /// on the line's words. So with a line the horizon goes 8 down and the arc 10 lower: the sun at its highest is at
    /// 98, its disc clear of the words; the night below stays above the place and the date. Without a line, the board's.
    static func smallBox(line: Bool) -> Box {
        line ? Box(x0: 14, x1: 156, hy: 124, ah: 24) : Box(x0: 14, x1: 156, hy: 116, ah: 34)
    }

    /// gen4 sp_xy with ltr = True (order B).
    static func xy(_ u: Double, _ b: Box) -> (Double, Double) { (b.x0 + u * (b.x1 - b.x0), b.hy - alt(u) * b.ah) }

    /// gen4 sp_path's points from ua to ub in n steps.
    static func points(_ ua: Double, _ ub: Double, _ b: Box, n: Int = 120) -> [(Double, Double)] {
        (0...n).map { xy(ua + (ub - ua) * Double($0) / Double(n), b) }
    }

    enum Mark: Equatable { case sun(Double, Double), dim(Double, Double), none }

    /// The sun on the path (sunpath.ts sunOf): by day the sun at now's u; below the horizon a dim dot; after Isha none.
    static func sun(_ t: Times, _ x: Double, _ b: Box) -> Mark {
        if x >= t.isha { return .none }
        let v = u(t, x)
        let (px, py) = xy(v, b)
        return alt(v) < 0 ? .dim(px, py) : .sun(px, py)
    }

    /// The next prayer by the clock (after Isha: tomorrow's Fajr, marked on the Fajr point).
    static func next(_ t: Times, _ x: Double) -> String {
        for k in kinds where x < t.at(k) { return k }
        return "fajr"
    }

    /// The five cells' prayers (build 44, widget134's note «the Fajr of the night cells against the countdown»): until
    /// today's Isha begins each cell shows today's prayer; from Isha on all five are past, the countdown runs to the next
    /// day's Fajr, and the cells show the next day's five, so the Fajr cell holds the very time the countdown reaches
    /// (in Riyadh on 20 Nov at 21:00 the cell said ٤:٥١, today's, and the countdown ran to ٤:٥٢). Without the next day's
    /// times (none written yet) today's stay. Generic, so the widget passes its Time values and the test plain numbers.
    static func cells<T>(today: [T], next: [T]?, todayIsha: Double, now: Double) -> [T] {
        guard now >= todayIsha, let n = next, n.count == today.count else { return today }
        return n
    }

    /// The countdown as VoiceOver reads it (build 44, widget134's note «the countdown read in Latin digits»): the live
    /// timer's own label follows the system, not the app's language and digits. So the label is written out: the hours
    /// and minutes left (rounded up to the minute) in words of the app's language, from the system's own formatter, every
    /// digit in it the app's (`digits`, ten characters for 0…9), inside the app's «بعد {t}». The widget's timeline steps
    /// every ten minutes for three hours and every half hour to twelve, so the words hold to that step.
    static func spokenLeft(seconds: Double, lang: String, digits: String, after: String = "{t}") -> String {
        let minutes = max(1, Int((max(0, seconds) / 60).rounded(.up)))
        let f = DateComponentsFormatter()
        var cal = Calendar(identifier: .gregorian)
        cal.locale = Locale(identifier: tag(lang))
        f.calendar = cal
        f.unitsStyle = .full
        f.allowedUnits = minutes >= 60 ? [.hour, .minute] : [.minute]
        f.zeroFormattingBehavior = .dropAll
        var words = f.string(from: TimeInterval(minutes * 60)) ?? String(minutes)
        // Arabic after «بعد»: the dual in the genitive («بعد ساعتين»), where the system writes it as a subject («ساعتان»)
        if lang == "ar" && after != "{t}" {
            words = words.replacingOccurrences(of: "ساعتان", with: "ساعتين").replacingOccurrences(of: "دقيقتان", with: "دقيقتين")
        }
        return after.replacingOccurrences(of: "{t}", with: writeDigits(words, digits))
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

    /// Every decimal digit of a text (Latin, Arabic-Indic, Persian, Bengali, Devanagari…) as the app's own (`digits`).
    static func writeDigits(_ text: String, _ digits: String) -> String {
        let set = Array(digits)
        guard set.count == 10 else { return text }
        return String(text.map { ch -> Character in
            guard ch.isNumber, let v = ch.wholeNumberValue, (0...9).contains(v) else { return ch }
            return set[v]
        })
    }

    /// Between the place and the Hijri date (the small sky's footer, the large one's): the middle dot, except where the
    /// app writes Arabic-Indic or Persian digits, whose zero is itself a dot, so «۱۰ ·» read as «۱۰۰» in Urdu (build 44,
    /// DECISIONS-PENDING U6). There, as in Arabic, the board's four-pointed star, which no digit resembles.
    static func separator(lang: String, digits: String) -> String {
        if lang == "ar" { return " ✦ " }
        switch digits.first {
        case "٠", "۰": return " ✦ "
        default: return " · "
        }
    }

    /// The home's five skies (sunpath.ts skyOf): before Fajr, day, before Maghrib, after Maghrib, night.
    static func sky(_ t: Times, _ x: Double) -> String {
        if x >= t.isha { return "night" }
        if x >= t.maghrib { return "dusk" }
        if x >= t.maghrib - 3_600_000 { return "maghrib" }
        if x >= t.sunrise { return "noon" }
        if x >= t.fajr - 3_600_000 { return "fajr" }
        return "night"
    }

    /// The widget's four skies (§4: before Fajr, day, before Maghrib, night; board SunWidget2's ST). The home's «after
    /// Maghrib» is the twilight of «before Maghrib» here: the board has no fifth widget sky.
    static func widgetSky(_ t: Times, _ x: Double) -> String {
        let s = sky(t, x)
        return s == "dusk" ? "maghrib" : s
    }

    /// The timeline (§4): now, every ten minutes on the clock up to `until`, and each prayer between, sorted; at most 200.
    /// The widget asks up to six hours past the place's midnight, and is built again just after that midnight, so a
    /// reload the system puts off still finds the sun's steps ahead.
    static func entries(now: Double, until end: Double, prayers: [Double]) -> [Double] {
        let step = 10 * 60_000.0
        var out: Set<Double> = [now]
        let stop = max(end, now)
        var x = (now / step).rounded(.down) * step + step
        while x < stop { out.insert(x); x += step }
        for p in prayers where p > now && p < stop { out.insert(p) }
        return Array(out.sorted().prefix(200))
    }

    /// The widget's timeline since add-on 0072-add279 §1-ب (Talal 3 Dec 13:06: at 1:05 pm his widget still said «الظهر
    /// بعد ٠:٠٠» on the dawn sky, the last of the 10-minute entries of a timeline built the day before, which ended at
    /// 06:00, and its midnight rebuild of up to 180 entries never came). Now, in three grains:
    /// - every ten minutes on the clock for the next three hours (the widget is built again within three hours);
    /// - every half hour up to twelve hours;
    /// - and every mark for three days: each prayer, sunrise, each change of the sky, each day's start (`marks`), so
    ///   even when no new timeline comes the next prayer, the sun's place by the prayers and the sky are never stale.
    /// About 75 entries where there were up to 200; at most 200.
    static func timeline(now: Double, marks: [Double], fine: Double = 3 * 3_600_000, coarse: Double = 12 * 3_600_000,
                         horizon: Double = 72 * 3_600_000) -> [Double] {
        let ten = 10 * 60_000.0, half = 30 * 60_000.0
        var out: Set<Double> = [now]
        var x = (now / ten).rounded(.down) * ten + ten
        while x < now + fine { out.insert(x); x += ten }
        x = ((now + fine) / half).rounded(.down) * half + half
        while x < now + coarse { out.insert(x); x += half }
        for m in marks where m > now && m < now + horizon { out.insert(m) }
        return Array(out.sorted().prefix(200))
    }

    /// The moments the widget changes on its own, from the app's days (each its start and its times by key): the day's
    /// start, Fajr, sunrise, Dhuhr, Asr, Maghrib and Isha, and the sky's own edges an hour before Fajr and before
    /// Maghrib (`sky`).
    static func marks(_ days: [(start: Double, times: [String: Double])]) -> [Double] {
        var out: [Double] = []
        for d in days {
            out.append(d.start)
            for k in ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] { if let t = d.times[k] { out.append(t) } }
            if let f = d.times["fajr"] { out.append(f - 3_600_000) }
            if let m = d.times["maghrib"] { out.append(m - 3_600_000) }
        }
        return out
    }

    /// The qibla's bearing from a place (degrees from north, clockwise; great circle to the Kaaba, 21.4225 N 39.8262 E).
    static func qibla(lat: Double, lng: Double) -> Double {
        let r = Double.pi / 180
        let k = (21.4225 * r, 39.8262 * r)
        let p = (lat * r, lng * r)
        let dl = k.1 - p.1
        let y = sin(dl)
        let x = cos(p.0) * tan(k.0) - sin(p.0) * cos(dl)
        let d = atan2(y, x) / r
        return (d + 360).truncatingRemainder(dividingBy: 360)
    }
}
