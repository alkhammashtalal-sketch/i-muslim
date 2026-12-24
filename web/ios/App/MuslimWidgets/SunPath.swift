import Foundation

// The sun path of the widget «مسار الشمس» (add-on 0072-add255 §4, board SunWidget2), the same curve as the home's hero
// (§2.5): the maths of web/src/v2/home/mihrab/sunpath.ts, ported line for line, Foundation only, so it compiles on the
// Mac as it is (web/scripts/sunpath-swift-check.swift compares it with the TS output in
// worker/test/fixtures/sunpath-add255.json; worker/test/widget-sunpath-0072-add255.test.ts writes and checks that file).
// - The order follows the app's language (Talal 13 Dec 21:40, widget-manuscript.md (و) item 2; it was order B, Fajr on the
//   left in every language): from the right in a language written from the right, Fajr on the right and Isha on the left;
//   from the left in the others. A Path does not take the layout's direction, so the x is mirrored by hand (SunDir.x).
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

    /// The curve's box: its ends, horizon and height; `rtl` mirrors it (Fajr at x1, Isha at x0).
    struct Box { var x0, x1, hy, ah: Double; var rtl = false }

    /// The small sky widget's curve (build 44, fix 2: the third line over the sun). With the current prayer's line under
    /// the countdown, the text reaches 84 pt down, and the board's arc (horizon 116, height 34) put the noon sun at 82,
    /// on the line's words. So with a line the horizon goes 8 down and the arc 10 lower: the sun at its highest is at
    /// 98, its disc clear of the words; the night below stays above the place and the date. Without a line, the board's.
    static func smallBox(line: Bool, rtl: Bool = false) -> Box {
        line ? Box(x0: 14, x1: 156, hy: 124, ah: 24, rtl: rtl) : Box(x0: 14, x1: 156, hy: 116, ah: 34, rtl: rtl)
    }

    /// gen4 sp_xy: from the left (order B) or, in a language written from the right, mirrored (SunDir.x).
    static func xy(_ u: Double, _ b: Box) -> (Double, Double) { (SunDir.x(u, b.x0, b.x1, rtl: b.rtl), b.hy - alt(u) * b.ah) }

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
        var words = ownUnits(f.string(from: TimeInterval(minutes * 60)) ?? String(minutes), lang)
        // Arabic after «بعد»: the dual in the genitive («بعد ساعتين»), where the system writes it as a subject («ساعتان»)
        if lang == "ar" && after != "{t}" {
            words = words.replacingOccurrences(of: "ساعتان", with: "ساعتين").replacingOccurrences(of: "دقيقتان", with: "دقيقتين")
        }
        return after.replacingOccurrences(of: "{t}", with: writeDigits(words, digits))
    }

    /// The system has no Central Kurdish hour or minute («١ h, ٤٢ min»), nor Pashto's hour in the plural: the app's own
    /// words (TODAY.hours, TODAY.minutes; web/src/i18n/units.ts). The same lines in SiriAnswers and WatchSun.
    static func ownUnits(_ s: String, _ lang: String) -> String {
        switch lang {
        case "ku", "ckb": return s.replacingOccurrences(of: " min", with: " خولەک").replacingOccurrences(of: " h", with: " کاتژمێر").replacingOccurrences(of: ", ", with: "، ")
        case "ps": return s.replacingOccurrences(of: " h", with: " ساعته")
        default: return s
        }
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

// MARK: - The direction of «مسار الشمس» (Talal 13 Dec 21:40, relay/w1/topics/widget-manuscript.md (و) items 1-5)

/// The widget's direction comes from the app's language as the app saved it in the App Group (WidgetData.lang), never
/// from the phone's: Talal's phone is in English with the app in Arabic, and the widget ran from the left. Foundation
/// only, so the tests compile it on the Mac with SunPath.
enum SunDir {
    /// The languages written from the right (shared/langs.ts `dir`, as MWFallback.rtlLangs): Arabic and Urdu, and
    /// Persian, Pashto and Sorani Kurdish with them.
    static let rtlLangs: Set<String> = ["ar", "ur", "fa", "ps", "ku"]

    static func rtl(_ lang: String) -> Bool { rtlLangs.contains(lang) }

    /// A point `f` of the way along from Fajr (0) to Isha (1) between the box's ends: from L in a language written from
    /// the left, x = R − f·(R − L) in one written from the right.
    static func x(_ f: Double, _ l: Double, _ r: Double, rtl: Bool) -> Double { rtl ? r - f * (r - l) : l + f * (r - l) }

    /// Where prayer `i` (0 Fajr … 4 Isha) stands among the five slots, counted from the left: Fajr in the first slot
    /// on the reading's start side (the right in Arabic).
    static func slot(_ i: Int, rtl: Bool, count: Int = 5) -> Int { rtl ? count - 1 - i : i }

    /// The manuscript looks' path (§ب): y = horizon − amp·s·(0.75 + 0.25·tanh(6s)), s = sin(π(t − sunrise)/(Maghrib −
    /// sunrise)); a little under the horizon before sunrise and after Maghrib, as the boards (gen.py P).
    static func arcY(_ t: Double, sunrise: Double, maghrib: Double, hz: Double, amp: Double) -> Double {
        let light = maghrib - sunrise
        let s = light > 0 ? sin(Double.pi * (t - sunrise) / light) : 0
        return hz - amp * s * (0.75 + 0.25 * tanh(6 * s))
    }

    /// A box in the board's pixels (y down).
    struct Rect: Equatable {
        var x0, y0, x1, y1: Double
        func holds(_ x: Double, _ y: Double, pad: Double = 0) -> Bool { x >= x0 - pad && x <= x1 + pad && y >= y0 - pad && y <= y1 + pad }
    }

    /// How far below the texts' boxes a drawing stays (px; negative where it reaches under one): each point within a
    /// box's width, its distance under that box's bottom, the drawn radius `r` taken off.
    static func clearance(_ pts: [(Double, Double)], under keep: [Rect], r: Double = 0) -> Double {
        var worst = Double.infinity
        for (x, y) in pts {
            for k in keep where x + r >= k.x0 && x - r <= k.x1 { worst = min(worst, y - r - k.y1) }
        }
        return worst
    }
}

// MARK: - The manuscript looks' sky: its geometry, the heading it keeps clear, and the fine stars (widget-manuscript.md (ز))

extension SunDir {
    /// A look's sky in the board's pixels (2 a point; ManuscriptSun.swift MSLayouts reads these): the path's ends, horizon
    /// and height, and the heading over it (its top, side, the name's size and the label's; the small ones have the label
    /// alone). The medium A is the reference's (relay/w1/0072-review-queue/widget140/rtl2/gen_rtl.py: the path from 124 to
    /// 684, horizon 178, height 50, the name 56 in Arabic and 52 in English).
    struct Geom: Equatable {
        var W, H, x0, x1, hz, amp: Double
        var top, side, big, label: Double
        var labelOnly: Bool

        /// The heading's box across `span` of the width from the reading's start: from the label's top to the name's ink
        /// at its lowest (the name's line centred at top + 28 + big/2, Amiri's baseline 0.245 em under it and its
        /// descenders 0.31 em under that: 0.6 em kept); the label alone, its line and 8 px, in the small ones.
        func keep(rtl: Bool, span: Double = 1) -> Rect {
            let w = (W - 2 * side) * span
            let x0 = rtl ? W - side - w : side
            let bottom = labelOnly ? top + label + 8 : top + 28 + big / 2 + 0.6 * big
            return Rect(x0: x0, y0: top, x1: x0 + w, y1: bottom)
        }
    }

    static func geom(_ look: String, _ size: String, rtl: Bool) -> Geom {
        switch (look, size) {
        case ("lapis", "small"):
            return Geom(W: 340, H: 340, x0: 30, x1: 310, hz: 150, amp: 62, top: 26, side: 30, big: 0, label: 18, labelOnly: true)
        case ("lapis", "medium"):
            return Geom(W: 728, H: 340, x0: 124, x1: 684, hz: 178, amp: 50, top: 30, side: 42, big: rtl ? 56 : 52, label: 20, labelOnly: false)
        case ("lapis", _):
            return Geom(W: 728, H: 764, x0: 48, x1: 680, hz: 440, amp: 190, top: 32, side: 42, big: 58, label: 20, labelOnly: false)
        case ("gilded", "small"):
            return Geom(W: 340, H: 340, x0: 34, x1: 306, hz: 152, amp: 66, top: 26, side: 34, big: 0, label: 18, labelOnly: true)
        case ("gilded", "medium"):
            // the board's 48 to 600, moved as A's to 128 to 680: the high part of the path away from the heading's start
            return Geom(W: 728, H: 340, x0: 128, x1: 680, hz: 184, amp: 58, top: 30, side: 50, big: rtl ? 54 : 50, label: 20, labelOnly: false)
        case ("gilded", _):
            return Geom(W: 728, H: 764, x0: 52, x1: 676, hz: 440, amp: 190, top: 32, side: 50, big: 58, label: 20, labelOnly: false)
        case ("shamsa", "small"):
            return Geom(W: 340, H: 340, x0: 36, x1: 304, hz: 64, amp: 30, top: 0, side: 0, big: 0, label: 0, labelOnly: true)
        case ("shamsa", "medium"):
            return Geom(W: 728, H: 340, x0: 44, x1: 380, hz: 80, amp: 40, top: 0, side: 0, big: 0, label: 0, labelOnly: true)
        default:
            return Geom(W: 728, H: 764, x0: 52, x1: 676, hz: 216, amp: 140, top: 0, side: 0, big: 0, label: 0, labelOnly: true)
        }
    }

    /// One fine star (a dot): place, radius, opacity.
    struct Dot: Equatable { var x, y, r, op: Double }

    /// The second layer of the night (widget-manuscript.md (ز) 3, gen_rtl.py: «about 55 fine dots at different
    /// opacities»): seeded dots of radius 0.7 to 1.3 and opacity 0.35, 0.5 or 0.7 in `box`, none in `avoid` (the
    /// heading: no star under «الصلاة القادمة»).
    /// With the reference's star sizes and opacities (base.py stars: r 3–6.5, opacity .55/.7/.9) it places the four-pointed
    /// stars the same way.
    static func dots(seed: UInt32, n: Int, box: Rect, avoid: [Rect],
                     radii: [Double] = [0.7, 0.9, 1.1, 1.3], ops: [Double] = [0.35, 0.5, 0.7]) -> [Dot] {
        var z = seed == 0 ? 0x9E37_79B9 : seed
        func rnd() -> Double { z ^= z << 13; z ^= z >> 17; z ^= z << 5; return Double(z % 1_000_000) / 1_000_000 }
        // n dots placed (the reference's ~55 visible), up to 6·n tries where the avoided boxes take room
        var out: [Dot] = []
        for _ in 0..<(6 * n) where out.count < n {
            let x = box.x0 + rnd() * (box.x1 - box.x0), y = box.y0 + rnd() * (box.y1 - box.y0)
            let r = radii[Int(rnd() * Double(radii.count)) % radii.count], op = ops[Int(rnd() * Double(ops.count)) % ops.count]
            if avoid.contains(where: { $0.holds(x, y, pad: r + 2) }) { continue }
            out.append(Dot(x: x, y: y, r: r, op: op))
        }
        return out
    }
}
