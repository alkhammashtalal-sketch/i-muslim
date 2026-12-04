import SwiftUI
#if os(watchOS)
import WidgetKit
#endif

// The premium complications' faces (add-on 0072-add282 § ٤, the Approach and Names2 boards): the shamsa in a circle
// with the approach stages, the Smart Stack card (sky, stars, the shamsa, «بعد» and the live count), the corner and the
// inline line, and the card of the day's name. Full colour draws the app's pictures; `tint` (the faces' accented and
// vibrant modes) draws the same shapes in greys, so a one-colour face still tells the stages apart by shape. The watch
// app's debug gallery draws them too, for the simulator's pictures.

/// The shamsa in the circular complication (premium.py medal3 at S, the picture 1.18 S), the ring the part of the time
/// gone by; the countdown the system's live timer.
struct ShamsaCircular: View {
    var w: WatchNow
    var tint: Bool
    /// False for a still picture at a moment that is not now (the debug gallery).
    var live = true

    var body: some View {
        GeometryReader { geo in
            let s = min(geo.size.width, geo.size.height)
            if let f = w.focus {
                ShamsaMedal(d: s * 1.18, visible: s, stage: f.stage, done: f.done(w.now), tint: tint) {
                    ShamsaWords(w: w, f: f, d: s * 1.18, screen: false, quiet: tint, live: live)
                }
                .frame(width: s, height: s)
                .clipShape(Circle())
                .frame(width: geo.size.width, height: geo.size.height)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text(verbatim: w.spoken()))
            }
        }
    }
}

/// The Smart Stack card (premium.py card3): 440 × 215 on the board, scaled by its height.
struct PremiumCard: View {
    var w: WatchNow
    var tint: Bool
    var ground = true
    var live = true

    var body: some View {
        GeometryReader { geo in
            let k = geo.size.height / 215
            let boxW = geo.size.width / k
            let rtl = w.model.rtl
            if let f = w.focus {
                let words = w.words
                let label: String = {
                    switch f.stage {
                    case .now: return words.itsTime
                    case .near: return words.soon
                    default:
                        let (b, a) = WatchSlice.around(w.model.labels.after)
                        return (b + a).trimmingCharacters(in: .whitespaces)
                    }
                }()
                let timeLine = f.time.prayer ? words.adhan.replacingOccurrences(of: "{t}", with: f.time.text) : f.time.text
                ZStack {
                    if ground && !tint {
                        SkyTexture(k: k)
                        SkyLight(state: w.sky, s: 2.56 * k).environment(\.layoutDirection, .leftToRight)
                        BoardStars(k: k, clear: cardClear(boxW, rtl, [CGRect(x: 222, y: 0, width: 218, height: 215), CGRect(x: 14, y: 30, width: 192, height: 160)]),
                                   seed: WatchSun.seed(w.sky), opacity: 1, box: CGSize(width: boxW, height: 215), s: 2.05)
                    }
                    HStack(spacing: 0) {
                        ShamsaMedal(d: 190 * k * 1.18, visible: 190 * k, stage: f.stage, done: f.done(w.now), tint: tint) {
                            InkLine(text: f.time.name, font: WA.amiriBold, size: 190 * k * 1.18 * 0.1, box: 190 * k * 1.18 * 0.11,
                                    color: tint ? WA.hex(0x1f2a3d) : WA.paperInk)
                        }
                        .frame(width: 190 * k, height: 190 * k)
                        .clipShape(Circle())
                        .padding(.leading, 22 * k)
                        Spacer(minLength: 0)
                        VStack(alignment: .leading, spacing: 2 * k) {
                            InkLine(text: label, font: WT.plexName(f.stage >= .near ? .semibold : .regular), size: 19 * k, box: 19 * 1.3 * k,
                                    color: tint ? .white : (f.stage >= .near ? WA.countdown : WA.gold2))
                            if f.stage == .now {
                                InkLine(text: f.time.name, font: WA.amiriBold, size: 50 * k, box: 58 * 1.05 * k, color: tint ? .white : WA.countdown)
                            } else {
                                let sample = WT.countdown(to: f.time.at, now: w.now, digits: w.digits)
                                InkLine(text: sample, font: WT.plexName(.semibold), size: 58 * k, box: 58 * 1.05 * k, color: tint ? .white : WA.countdown, sample: sample,
                                        content: live ? Text(timerInterval: Date(timeIntervalSince1970: w.now / 1000)...Date(timeIntervalSince1970: f.time.at / 1000), countsDown: true) : nil)
                                    .monospacedDigit()
                                    .environment(\.locale, WT.locale(w.digits))
                                    .watchAccentable()
                            }
                            InkLine(text: timeLine, font: WT.plexName(.regular), size: 20 * k, box: 20 * 1.3 * k, color: tint ? WA.hex(0xd8d8d8) : WA.paper)
                        }
                        .frame(width: 190 * k, alignment: .leading)
                        .padding(.trailing, 30 * k)
                    }
                    if f.stage >= .near && !tint {
                        let shape = RoundedRectangle(cornerRadius: 40 * k, style: .continuous)
                        InnerGlow(shape: shape, color: WA.hex(0xf1d391, 0.45), blur: 30 * k, spread: 6 * k)
                        shape.strokeBorder(WA.hex(0xf1d391, 0.9), lineWidth: 2)
                    }
                }
                .frame(width: geo.size.width, height: geo.size.height)
                .environment(\.layoutDirection, rtl ? .rightToLeft : .leftToRight)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text(verbatim: w.spoken()))
            }
        }
    }
}

/// The board's clear places are set for Arabic (the shamsa at the right); in a left-to-right language the card is
/// mirrored, and so are they.
func cardClear(_ width: CGFloat, _ rtl: Bool, _ rects: [CGRect]) -> [CGRect] {
    // the board is 440 wide; a wider or narrower card keeps the shamsa's place at its start side
    let dx = width - 440
    return rects.map { r in
        let x = r.minX >= 222 ? r.minX + dx : r.minX
        let rr = CGRect(x: x, y: r.minY, width: r.width, height: r.height)
        return rtl ? rr : CGRect(x: width - rr.maxX, y: rr.minY, width: rr.width, height: rr.height)
    }
}

/// The inline line above the face's time: the stage first when the adhan is near or here, then the name and the count.
struct PremiumInline: View {
    var w: WatchNow

    var body: some View {
        Group {
            if let f = w.focus {
                switch f.stage {
                case .now:
                    Text(verbatim: "\(w.words.itsTime) \(f.time.name)")
                case .near:
                    Text(verbatim: "\(w.words.soon) · \(f.time.name) ") + Text(timerInterval: Date(timeIntervalSince1970: w.now / 1000)...Date(timeIntervalSince1970: f.time.at / 1000), countsDown: true)
                default:
                    Text(verbatim: "\(f.time.name) \(f.time.text) · ") + Text(timerInterval: Date(timeIntervalSince1970: w.now / 1000)...Date(timeIntervalSince1970: f.time.at / 1000), countsDown: true)
                }
            }
        }
        .environment(\.locale, WT.locale(w.digits))
        .environment(\.layoutDirection, w.model.rtl ? .rightToLeft : .leftToRight)
    }
}

/// The corner: the shamsa small (its ring and stage, no words in it) and the name with its count along the edge.
struct PremiumCorner: View {
    var w: WatchNow
    var tint: Bool

    var body: some View {
        if let f = w.focus {
            GeometryReader { geo in
                let s = min(geo.size.width, geo.size.height)
                ShamsaMedal(d: s * 1.18, visible: s, stage: f.stage, done: f.done(w.now), tint: tint, rim: false) { EmptyView() }
                    .frame(width: s, height: s)
                    .clipShape(Circle())
                    .frame(width: geo.size.width, height: geo.size.height)
            }
            .accessibilityLabel(Text(verbatim: w.spoken()))
            #if os(watchOS)
            .widgetLabel {
                if f.stage == .now {
                    Text(verbatim: "\(w.words.itsTime) \(f.time.name)")
                } else {
                    Text(verbatim: "\(f.time.name) ") + Text(timerInterval: Date(timeIntervalSince1970: w.now / 1000)...Date(timeIntervalSince1970: f.time.at / 1000), countsDown: true)
                }
            }
            #endif
        }
    }
}

/// The card of the day's name (Names2 ncard), its sky the hour's: the shamsa with the name, «اسم اليوم», «هو الله» and
/// its place among the names. No ayah on it: an ayah is never cut, and the card has no room for a whole one.
struct NameCard: View {
    var model: WatchSlice.Model
    var name: WatchSlice.Model.Name
    var sky: String
    var tint: Bool
    var ground = true

    var body: some View {
        GeometryReader { geo in
            let k = geo.size.height / 215
            let boxW = geo.size.width / k
            let words = WatchWords.of(model.lang)
            ZStack {
                if ground && !tint {
                    SkyTexture(k: k)
                    SkyLight(state: sky, s: 2.56 * k).environment(\.layoutDirection, .leftToRight)
                    BoardStars(k: k, clear: cardClear(boxW, model.rtl, [CGRect(x: 222, y: 0, width: 218, height: 215), CGRect(x: 14, y: 40, width: 192, height: 140)]),
                               seed: 29, opacity: 1, box: CGSize(width: boxW, height: 215), s: 2.05)
                }
                HStack(spacing: 0) {
                    NameMedal(d: 215 * k, name: name.name, size: 36 * k, tint: tint)
                        .padding(.leading, 12 * k)
                    Spacer(minLength: 0)
                    VStack(alignment: .leading, spacing: 4 * k) {
                        InkLine(text: words.nameToday, font: WT.plexName(.regular), size: 19 * k, box: 19 * 1.3 * k, color: tint ? .white : WA.gold2)
                        InkLine(text: model.labels.nameOfDay ?? words.huwa, font: WA.amiri, size: 24 * k, box: 24 * 1.4 * k, color: tint ? .white : WA.paper)
                        if !name.of.isEmpty {
                            InkLine(text: name.of, font: WT.plexName(.regular), size: 16 * k, box: 16 * 1.3 * k, color: tint ? WA.hex(0xd8d8d8) : WA.hex(0xc3cbe0))
                        }
                    }
                    .frame(width: 180 * k, alignment: .leading)
                    .padding(.trailing, 30 * k)
                }
            }
            .frame(width: geo.size.width, height: geo.size.height)
            .environment(\.layoutDirection, model.rtl ? .rightToLeft : .leftToRight)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(verbatim: "\(words.nameToday): \(name.name)، \(name.of)"))
        }
    }
}

/// The cards' ground in the Smart Stack (their container background, which the system takes away on a face): the sky,
/// the hour's light and the stars clear of the shamsa and the words.
struct CardGround: View {
    var state: String
    var rtl: Bool
    var seed: UInt32
    var clear: [CGRect]

    var body: some View {
        GeometryReader { geo in
            let k = geo.size.height / 215
            let boxW = geo.size.width / k
            ZStack {
                SkyTexture(k: k)
                SkyLight(state: state, s: 2.56 * k).environment(\.layoutDirection, .leftToRight)
                BoardStars(k: k, clear: cardClear(boxW, rtl, clear), seed: seed, opacity: 1, box: CGSize(width: boxW, height: 215), s: 2.05)
            }
        }
    }

    static let shamsaClear = [CGRect(x: 222, y: 0, width: 218, height: 215), CGRect(x: 14, y: 30, width: 192, height: 160)]
    static let nameClear = [CGRect(x: 222, y: 0, width: 218, height: 215), CGRect(x: 14, y: 40, width: 192, height: 140)]
}

/// The moment the screens draw: the watch's clock; in the debug build, a moment set for the simulator's pictures
/// (MUSLIM_WATCH_NOW, ms), kept running from there.
enum WatchClock {
    static let launch = Date().timeIntervalSince1970 * 1000
    static let base: Double = {
        #if DEBUG
        if let s = ProcessInfo.processInfo.environment["MUSLIM_WATCH_NOW"], let at = Double(s) { return at }
        #endif
        return launch
    }()
    /// The debug build's fast clock for the simulator's film (MUSLIM_WATCH_SPEED: so many seconds of the day a second).
    static let speed: Double = {
        #if DEBUG
        if let s = ProcessInfo.processInfo.environment["MUSLIM_WATCH_SPEED"], let v = Double(s), v > 0 { return v }
        #endif
        return 1
    }()
    /// The live system timer counts real seconds: only with the real clock.
    static var live: Bool { speed == 1 }
    static func now(_ d: Date) -> Double { base + (d.timeIntervalSince1970 * 1000 - launch) * speed }
    /// A slice time as the watch's real clock sees it (the live timer counts to this).
    static func real(_ ms: Double) -> Date { Date(timeIntervalSince1970: (launch + (ms - base) / speed) / 1000) }
    static var forcedQuiet: Bool {
        #if DEBUG
        return ProcessInfo.processInfo.environment["MUSLIM_WATCH_AOD"] != nil
        #else
        return false
        #endif
    }
}

/// The words in the shamsa's paper (premium.py medal3 / build2.py shamsa_screen): the name and the countdown; at 10
/// minutes the minutes large; at the adhan the name in gold and «الآن» on the lapis heart.
struct ShamsaWords: View {
    var w: WatchNow
    var f: WatchSun.Focus
    var d: CGFloat
    /// The screen's shamsa (name 38 and countdown 30 on a 300 board shamsa) or a complication's (D·0.085 and D·0.1).
    var screen: Bool
    var quiet: Bool
    var live = true

    var body: some View {
        let base: (CGFloat, CGFloat) = screen ? (38.0 / 300, 30.0 / 300) : (0.085, 0.1)
        let ink = quiet ? WA.hex(0x1f2a3d) : WA.paperInk
        let amber = quiet ? WA.hex(0x2b2b2b) : (f.stage == .near ? WA.hex(0x6b4513) : WA.goldInk)
        VStack(spacing: d * 0.006) {
            switch f.stage {
            case .now:
                InkLine(text: f.time.name, font: WA.amiriBold, size: d * base.0 * (0.088 / 0.085), box: d * base.0 * 1.1, color: quiet ? WA.hex(0xf0f0f0) : WA.countdown)
                InkLine(text: w.words.now, font: WT.plexName(.bold), size: d * base.1 * 0.66, box: d * base.1 * 0.66 * 1.1, color: quiet ? WA.hex(0xd8d8d8) : WA.paper)
            case .near:
                InkLine(text: f.time.name, font: WA.amiriBold, size: d * base.0 * (0.066 / 0.085), box: d * base.0 * (0.066 / 0.085) * 1.1, color: ink)
                count(d * base.1 * 1.5, amber)
            default:
                InkLine(text: f.time.name, font: WA.amiriBold, size: d * base.0, box: d * base.0 * 1.1, color: ink)
                count(d * base.1, amber)
            }
        }
        .frame(width: 0.43 * d * 0.92)
        .environment(\.layoutDirection, w.model.rtl ? .rightToLeft : .leftToRight)
    }

    @ViewBuilder private func count(_ size: CGFloat, _ color: Color) -> some View {
        let sample = WT.countdown(to: f.time.at, now: w.now, digits: w.digits)
        if live && !quiet && WatchClock.live {
            InkLine(text: sample, font: WT.plexName(.bold), size: size, box: size * 1.08, color: color, sample: sample,
                    content: Text(timerInterval: Date()...WatchClock.real(f.time.at), countsDown: true))
                .monospacedDigit()
                .multilineTextAlignment(.center)
                .environment(\.locale, WT.locale(w.digits))
        } else {
            InkLine(text: WatchSun.quietCountdown(f.time.at - w.now, minutes: w.words.minutes, digits: w.digits), font: WT.plexName(.bold),
                    size: size, box: size * 1.08, color: color)
        }
    }
}
