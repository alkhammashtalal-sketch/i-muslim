import CoreText
import SwiftUI
import WatchKit

// The watch app's premium screens (add-on 0072-add282 § «الاعتماد النهائي», Talal 4 Dec 11:18): «مسار الشمس» first
// (SunPremium), the shamsa as a screen of its own, and the screen of 1.3.3 kept as «بسيط» (Talal's rule: nothing old
// is deleted); the Digital Crown turns from the first screen to the day's times (Main's list, unchanged), then «هو الله»
// and the look. The first screen holds three things only: the next prayer's name, its live countdown, and the picture.

enum WatchLook: String, CaseIterable {
    case sun, shamsa, simple
    static let key = "muslim.watch.look"
}

struct PremiumRoot: View {
    var data: Data?
    @AppStorage(WatchLook.key) private var lookRaw = WatchLook.sun.rawValue
    @State private var page: Int? = 0

    var body: some View {
        let look = WatchLook(rawValue: lookRaw) ?? .sun
        NavigationStack {
            if look == .simple {
                TimesScreen(data: data, extra: AnyView(LookAndNames(data: data)))
            } else {
                TabView {
                    Group {
                        if look == .shamsa { ShamsaScreen(data: data) } else { SunScreen(data: data) }
                    }
                    .toolbar(.hidden, for: .navigationBar)
                    CrownList(data: data)
                }
                .tabViewStyle(.verticalPage)
            }
        }
    }
}

// MARK: - Shared frame

/// The screen's board scale, the frame's corner, the light of the hour and the low wrist, for one moment.
struct BoardFrame<Content: View>: View {
    @ViewBuilder var content: (CGFloat, CGSize) -> Content
    var body: some View {
        GeometryReader { geo in
            content(geo.size.width / WatchSun.board.width, geo.size)
        }
        .ignoresSafeArea()
    }
}

/// A clock for a screen: every frame while the stars breathe (reduce motion off, wrist up), every second otherwise,
/// every minute on the low wrist (the system's own pace there).
struct WatchTicker<Content: View>: View {
    var quiet: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ViewBuilder var content: (Date, Double?) -> Content

    var body: some View {
        if quiet {
            TimelineView(.everyMinute) { tl in content(tl.date, nil) }
        } else if reduceMotion {
            TimelineView(.periodic(from: Date(), by: 1)) { tl in content(tl.date, nil) }
        } else {
            TimelineView(.animation(minimumInterval: 1.0 / 10)) { tl in content(tl.date, tl.date.timeIntervalSinceReferenceDate) }
        }
    }
}

/// The occasion's small lantern or star (Talal, 27 December 2026; the approved art, scripts/season-marks.py), hung from the screen's top
/// edge on the side the system's clock is not on: the clock is at the end of the system's reading, so the start is free, beside
/// the lines in the middle. Nothing on the low wrist.
struct WatchSeason: View {
    var kind: String?
    var k: CGFloat
    /// The stars' clear patch behind it, in the board's units, for a system read from `rtl`.
    static func patch(_ kind: String?, rtl: Bool) -> [CGRect] { kind == nil ? [] : [CGRect(x: rtl ? 266 : 0, y: 0, width: 62, height: 84)] }

    var body: some View {
        if let kind {
            let lamp = kind == "ramadan"
            let w: CGFloat = lamp ? 24 : 34
            Color.clear
                .overlay(alignment: .topLeading) {
                    Image(lamp ? "season-ramadan" : kind == "eidFitr" ? "season-fitr" : "season-adha")
                        .resizable()
                        .interpolation(.high)
                        .frame(width: w * k, height: w * (lamp ? 3.107 : 1.444) * k)
                        .padding(.leading, (lamp ? 22 : 21) * k)
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }
}

// MARK: - «مسار الشمس» (§ ١، § ٢، § ٣)

struct SunScreen: View {
    var data: Data?
    @Environment(\.isLuminanceReduced) private var luminanceReduced
    @Environment(\.watchQuiet) private var forced
    @State private var lastStage: WatchSun.Stage?

    var quiet: Bool { luminanceReduced || forced || WatchClock.forcedQuiet }

    var body: some View {
        WatchTicker(quiet: quiet) { date, twinkle in
            let now = WatchClock.now(date)
            if let m = WatchSlice.read(data), m.place != nil, let w = WatchNow.make(m, now: now) {
                SunFace(w: w, quiet: quiet, twinkle: twinkle)
                    .onChange(of: w.focus?.stage) { _, s in arrived(s) }
            } else {
                QuietScreen(data: data)
            }
        }
    }

    /// A light tap when the time comes while the app is open (§ ١: «اهتزاز خفيف عند دخول الوقت»).
    private func arrived(_ s: WatchSun.Stage?) {
        if s == .now, lastStage != .now { WKInterfaceDevice.current().play(.notification) }
        lastStage = s
    }
}

/// The sun's path at one moment (SunPremium): drawn in the board's units and scaled to the screen.
struct SunFace: View {
    var w: WatchNow
    var quiet: Bool
    var twinkle: Double?
    /// The system's own (SunText alone sets the app's): where its clock stands.
    @Environment(\.layoutDirection) private var direction

    var body: some View {
        BoardFrame { k, size in
            let f = w.focus
            let stage = f?.stage ?? .normal
            let scene = SunScene(state: w.sky, sunT: w.sunT, moonT: w.moonT, moonAge: w.moonAge, next: f?.time.key, stage: stage, passed: w.passed, quiet: quiet)
            ZStack {
                if quiet {
                    Color.black
                } else {
                    SkyGround(k: k, state: w.sky, clear: clear, seed: WatchSun.seed(w.sky), starOpacity: WatchSun.starOpacity(w.sky), twinkle: twinkle)
                }
                SunPathArt(scene: scene, k: k)
                if !quiet { WatchSeason(kind: w.model.season(at: w.now), k: k) }
                if let f { SunText(w: w, f: f, k: k, quiet: quiet).frame(width: size.width, height: size.height, alignment: .top) }
                ApproachEdge(stage: stage, quiet: quiet, k: k, corner: WatchSun.corner * k)
            }
            .frame(width: size.width, height: size.height)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(verbatim: w.spoken()))
        }
    }

    /// Where no star falls (premium.py screen2): the text and the ground, round the sun and the moon, and round every
    /// time's star.
    var clear: [CGRect] {
        let rtl = direction == .rightToLeft
        var c = [WatchSun.textClear, WatchSun.groundClear] + WatchSeason.patch(w.model.season(at: w.now), rtl: rtl)
        // the system's clock, at the end of the reading: at night a star stood behind its first figure (seen on 41 and 49 mm, 27 December 2026)
        c.append(CGRect(x: rtl ? 0 : 226, y: 8, width: 102, height: 60))
        if let t = w.sunT { let p = WatchSun.point(t); c.append(CGRect(x: p.x - 34, y: p.y - 34, width: 68, height: 68)) }
        if w.sunT == nil, w.sky == "night", let t = w.moonT { let p = WatchSun.point(t); c.append(CGRect(x: p.x - 30, y: p.y - 30, width: 60, height: 60)) }
        for key in ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] {
            if let p = WatchSun.mark(key) { c.append(CGRect(x: p.x - 16, y: p.y - 16, width: 32, height: 32)) }
        }
        return c
    }
}

/// The three lines (premium.py screen2): the adhan's time 17, the name in Amiri 62, the countdown 44 (52 from 10
/// minutes before) in figures of one width; at the adhan «حان وقت», the name 70 in gold and the adhan's time. On 41 mm
/// the name stays at least 34 points and the countdown 26 (add-on 0072-add282 § قواعد الساعة 2). Each line in the
/// middle of its box by its ink.
struct SunText: View {
    var w: WatchNow
    var f: WatchSun.Focus
    var k: CGFloat
    var quiet: Bool

    var body: some View {
        let words = w.words
        let shadow = quiet ? Color.clear : WA.shadow
        let rtl = w.model.rtl
        VStack(spacing: 0) {
            if f.stage == .now {
                let adhan = words.adhan.replacingOccurrences(of: "{t}", with: f.time.text)
                InkLine(text: words.itsTime, font: WT.plexName(.semibold), size: 21 * k, box: 21 * 1.3 * k, color: quiet ? WA.aodLine : WA.paper)
                InkLine(text: f.time.name, font: WA.amiriBold, size: max(70 * k, 34), box: max(70 * k, 34) * 1.1, color: quiet ? WA.aodName : WA.countdown)
                InkLine(text: adhan, font: WT.plexName(.medium), size: 24 * k, box: 24 * 1.3 * k, color: quiet ? WA.aodCount : WA.paper)
            } else {
                let adhan = words.adhan.replacingOccurrences(of: "{t}", with: f.time.text)
                // between the system's clock and the other side's same room: where «the adhan» and its time are wider than that (Malayalam, over
                // the clock's figures), the time alone, whose prayer is named under it. The clock at its longest («12:28») ends at 95 of the
                // board's 328 on 41 mm and 93 on 49
                let room = 128 * k
                let l1 = f.stage >= .near ? words.soon : (f.time.prayer && Self.wide(adhan, 17 * k) <= room ? adhan : f.time.text)
                let l1c = quiet ? WA.aodLine : (f.stage >= .near ? WA.countdown : WA.gold2)
                let cs = max((f.stage == .near ? 52 : 44) * k, 26)
                InkLine(text: l1, font: WT.plexName(.medium), size: 17 * k, box: 17 * 1.5 * k, color: l1c).frame(maxWidth: room)
                InkLine(text: f.time.name, font: WA.amiriBold, size: max(62 * k, 34), box: max(62 * k, 34) * 1.1, color: quiet ? WA.aodName : WA.nameInk)
                countdown(cs)
            }
        }
        .shadow(color: shadow, radius: 7 * k, x: 0, y: 2 * k)
        .padding(.top, (f.stage == .now ? 34 : 26) * k)
        .environment(\.layoutDirection, rtl ? .rightToLeft : .leftToRight)
    }

    /// How wide the first line is, with the system's own letters where Plex has none.
    private static func wide(_ text: String, _ size: CGFloat) -> CGFloat {
        let font = CTFontCreateWithName(WT.plexName(.medium) as CFString, size, nil)
        let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font]))
        return CGFloat(CTLineGetTypographicBounds(line, nil, nil, nil))
    }

    @ViewBuilder private func countdown(_ size: CGFloat) -> some View {
        let left = f.time.at - w.now
        if quiet {
            let t = WatchSun.quietCountdown(left, minutes: w.words.minutes, digits: w.digits)
            InkLine(text: t, font: WT.plexName(.semibold), size: size, box: size * 1.08, color: WA.aodCount)
        } else if !WatchClock.live {
            let t = WT.countdown(to: f.time.at, now: w.now, digits: w.digits)
            InkLine(text: t, font: WT.plexName(.semibold), size: size, box: size * 1.08, color: WA.countdown)
        } else {
            let sample = WT.countdown(to: f.time.at, now: w.now, digits: w.digits)
            InkLine(text: sample, font: WT.plexName(.semibold), size: size, box: size * 1.08, color: WA.countdown, sample: sample,
                    content: Text(timerInterval: Date()...WatchClock.real(f.time.at), countsDown: true))
                .monospacedDigit()
                .multilineTextAlignment(.center)
                .environment(\.locale, WT.locale(w.digits))
        }
    }
}

// MARK: - The shamsa as a screen (Shamsa board, with the Approach stages)

struct ShamsaScreen: View {
    var data: Data?
    @Environment(\.isLuminanceReduced) private var luminanceReduced
    var quiet: Bool { luminanceReduced || WatchClock.forcedQuiet }

    var body: some View {
        WatchTicker(quiet: quiet) { date, twinkle in
            let now = WatchClock.now(date)
            if let m = WatchSlice.read(data), m.place != nil, let w = WatchNow.make(m, now: now), let f = w.focus {
                BoardFrame { k, size in
                    ZStack {
                        if quiet { Color.black } else {
                            SkyGround(k: k, state: w.sky, clear: [CGRect(x: 14, y: 30, width: 300, height: 300), CGRect(x: 40, y: 310, width: 248, height: 74)], seed: 11, starOpacity: 1, twinkle: twinkle)
                        }
                        VStack(spacing: 0) {
                            ShamsaMedal(d: 300 * k, visible: nil, stage: f.stage, done: f.done(now), tint: quiet, rim: false) {
                                ShamsaWords(w: w, f: f, d: 300 * k, screen: true, quiet: quiet)
                            }
                            .padding(.top, 22 * k)
                            Spacer(minLength: 0)
                            VStack(spacing: 0) {
                                InkLine(text: f.time.prayer ? w.words.adhan.replacingOccurrences(of: "{t}", with: f.time.text) : f.time.text,
                                        font: WT.plexName(.regular), size: 19 * k, box: 19 * 1.4 * k, color: quiet ? WA.aodCount : WA.paper)
                                if let h = w.day.hijri {
                                    InkLine(text: h.text, font: WA.amiri, size: 17 * k, box: 17 * 1.5 * k, color: quiet ? WA.aodLine : WA.gold2)
                                }
                            }
                            .padding(.bottom, 26 * k)
                        }
                        .frame(width: size.width, height: size.height)
                        if !quiet { WatchSeason(kind: w.model.season(at: w.now), k: k) }
                        ApproachEdge(stage: f.stage, quiet: quiet, k: k, corner: WatchSun.corner * k)
                    }
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(Text(verbatim: w.spoken()))
                }
            } else {
                QuietScreen(data: data)
            }
        }
    }
}

/// Nothing to show yet: the app's own words in the middle of the screen (as 1.3.3's screen).
struct QuietScreen: View {
    var data: Data?
    var body: some View {
        ZStack {
            LinearGradient(colors: [WT.lapis, WT.skyField], startPoint: .top, endPoint: .bottom).ignoresSafeArea()
            switch WatchSlice.state(data, now: WatchClock.now(Date())) {
            case .noPlace(let text): Quiet(text: text, rtl: WatchFallback.rtl)
            default: Quiet(text: WatchFallback.text, rtl: WatchFallback.rtl)
            }
        }
    }
}

// MARK: - The crown's list (Main crown(): unchanged)

struct CrownList: View {
    var data: Data?

    var body: some View {
        TimelineView(.everyMinute) { tl in
            let now = WatchClock.now(tl.date)
            let w = WatchSlice.read(data).flatMap { WatchNow.make($0, now: now) }
            GeometryReader { outer in
                let k = (outer.size.width + outer.safeAreaInsets.leading + outer.safeAreaInsets.trailing) / WatchSun.board.width
                ZStack {
                    BoardFrame { k, _ in
                        ZStack {
                            SkyTexture(k: k)
                            SkyLight(state: w?.sky ?? "night", s: WatchSun.starScale * k).environment(\.layoutDirection, .leftToRight)
                            BoardStars(k: k, clear: [CGRect(x: 0, y: 60, width: 328, height: 342)], seed: 3, opacity: 1)
                        }
                    }
                    ScrollView {
                        VStack(spacing: 0) {
                            if let w {
                                if let h = w.day.hijri {
                                    InkLine(text: h.text, font: WA.amiri, size: 20 * k, box: 20 * 1.5 * k, color: WA.gold2)
                                        .padding(.bottom, 8 * k)
                                }
                                ForEach(Array(w.day.times.filter { WatchSlice.keys.contains($0.key) }.enumerated()), id: \.offset) { _, t in
                                    CrownRow(name: t.name, value: t.text, next: t.key == w.focus?.time.key && t.at == w.focus?.time.at, k: k)
                                }
                            }
                            LookAndNames(data: data, k: k)
                        }
                        .padding(.horizontal, max(0, 14 * k - outer.safeAreaInsets.leading))
                        .padding(.bottom, 30 * k)
                        .scrollTargetLayout()
                        .environment(\.layoutDirection, (w?.model.rtl ?? WatchFallback.rtl) ? .rightToLeft : .leftToRight)
                    }
                    .scrollTargetBehavior(.viewAligned)
                    .defaultScrollAnchor(Self.anchor)
                }
            }
        }
    }

    /// The list's start; in the debug build MUSLIM_WATCH_LIST_END=1 shows its end, for the simulator's pictures.
    static var anchor: UnitPoint? {
        #if DEBUG
        if ProcessInfo.processInfo.environment["MUSLIM_WATCH_LIST_END"] != nil { return .bottom }
        #endif
        return nil
    }
}

/// One row of Main's list: 22 in Plex, the next on a gold band with its gold edge; 50 board units high on the board, and
/// never under 44 points on any watch (WatchRow.minHeight: 50 units are 27 points on 41 mm and 32 on 49 mm), its text
/// larger with the watch's Dynamic Type.
struct CrownRow: View {
    var name: String
    var value: String
    var next: Bool
    var k: CGFloat
    /// Dynamic Type (WatchRow.scale).
    @ScaledMetric(relativeTo: .body) var typeScale: CGFloat = 100

    static func height(_ k: CGFloat) -> CGFloat { max(50 * k, WatchRow.minHeight) }

    var body: some View {
        let s = WatchRow.scale(typeScale)
        let size = 22 * k * s
        let h = Self.height(k) * s
        let font = WT.plexName(next ? .semibold : .regular)
        HStack(spacing: 4) {
            InkLine(text: name, font: font, size: size, box: h, color: next ? WA.countdown : WA.paper)
            Spacer(minLength: 4)
            InkLine(text: value, font: font, size: size, box: h, color: next ? WA.countdown : WA.paper)
        }
        .padding(.horizontal, 18 * k)
        .frame(height: h)
        .background(
            Capsule().fill(next ? WA.hex(0xc9a04e, 0.22) : .clear)
                .overlay(Capsule().strokeBorder(next ? WA.hex(0xe2c27c, 0.75) : .clear, lineWidth: 1.5))
        )
        .accessibilityElement(children: .combine)
    }
}

/// «هو الله» and the look, under the day's times (in every look). A Group, not a stack: each row is a child of the
/// list's own layout, so the crown stops at each (one detent per row, .scrollTargetLayout in CrownList).
struct LookAndNames: View {
    var data: Data?
    var k: CGFloat = 0.55

    var body: some View {
        let m = WatchSlice.read(data)
        let words = WatchWords.of(m?.lang ?? WatchFallback.lang)
        let hasNames = !(m?.names ?? []).isEmpty
        Group {
            if hasNames {
                NavigationLink {
                    NamesScreen(data: data)
                } label: {
                    CrownRow(name: m?.labels.nameOfDay ?? words.huwa, value: "✦", next: false, k: k)
                }
                .buttonStyle(.plain)
                .padding(.top, 10 * k)
            }
            NavigationLink {
                LookPicker(lang: m?.lang ?? WatchFallback.lang)
            } label: {
                CrownRow(name: words.look, value: "", next: false, k: k)
            }
            .buttonStyle(.plain)
            .padding(.top, (hasNames ? 6 : 10) * k)
        }
    }
}

struct LookPicker: View {
    var lang: String
    @AppStorage(WatchLook.key) private var lookRaw = WatchLook.sun.rawValue

    var body: some View {
        let w = WatchWords.of(lang)
        List {
            ForEach(WatchLook.allCases, id: \.self) { l in
                Button {
                    lookRaw = l.rawValue
                } label: {
                    HStack {
                        Text(verbatim: [w.lookSun, w.lookShamsa, w.lookSimple][WatchLook.allCases.firstIndex(of: l)!])
                            .font(WT.plex(17, .medium))
                        Spacer()
                        if lookRaw == l.rawValue { Image(systemName: "checkmark").foregroundColor(WA.countdown) }
                    }
                }
            }
        }
        .environment(\.defaultMinListRowHeight, WatchRow.minHeight)
        .environment(\.layoutDirection, WatchFallback.rtlLangs.contains(lang) ? .rightToLeft : .leftToRight)
        .navigationTitle(Text(verbatim: w.look))
    }
}

#if DEBUG
// MARK: - The simulator's pictures (web/scripts/watch-premium-shots.sh)

/// One screen alone, at MUSLIM_WATCH_NOW: «sun», «shamsa», «list», «names» (MUSLIM_WATCH_NAME_PAGE: the page under the
/// glance, 0 for the glance), «simple».
struct DebugScreen: View {
    var which: String
    var data: Data?

    var body: some View {
        switch which {
        case "shamsa": ShamsaScreen(data: data)
        // in a navigation stack as in PremiumRoot, so its two links («هو الله», the look) are drawn as the wearer sees them
        case "list": NavigationStack { CrownList(data: data) }
        case "simple": TimesScreen(data: data, extra: AnyView(LookAndNames(data: data)))
        case "names": DebugNamePage(data: data)
        default: SunScreen(data: data)
        }
    }
}

struct DebugNamePage: View {
    var data: Data?
    var body: some View {
        let env = ProcessInfo.processInfo.environment
        let page = Int(env["MUSLIM_WATCH_NAME_PAGE"] ?? "0") ?? 0
        let now = WatchClock.now(Date())
        let m = WatchSlice.read(data)
        let sky = env["MUSLIM_WATCH_SKY"] ?? m.flatMap { WatchNow.make($0, now: now) }?.sky ?? "night"
        if let m, let name = (m.names ?? []).first(where: { $0.end > now }) {
            BoardFrame { k, size in
                if page == 0 {
                    NameGlance(model: m, name: name, sky: sky, k: k).frame(width: size.width, height: size.height)
                } else if page - 1 < name.pages.count {
                    ScrollView { NamePageView(model: m, page: name.pages[page - 1], sky: sky, k: k).frame(width: size.width).frame(minHeight: size.height) }
                } else {
                    Color.black
                }
            }
        } else {
            QuietScreen(data: data)
        }
    }
}

/// The premium complications at their families' sizes (GalleryScreen.sizes): «premium-shamsa» (the four stages in
/// colour, then in one colour), «premium-card» (the card normal and 10 minutes before), «premium-name» (the name's
/// card), «premium-corner» (the corner in colour and one colour, and the inline line).
struct PremiumGallery: View {
    var which: String
    var data: Data?

    var body: some View {
        let now = WatchClock.now(Date())
        let (c, rect) = GalleryScreen.sizes
        ZStack {
            Color.black.ignoresSafeArea()
            if let m = WatchSlice.read(data), let w0 = WatchNow.make(m, now: now), let f = w0.focus {
                let at = f.time.at
                let stages = [at - 2 * 3_600_000, at - 25 * 60_000, at - (8 * 60_000 + 42_000), at + 60_000].compactMap { WatchNow.make(m, now: $0) }
                VStack(spacing: 8) {
                    switch which {
                    case "premium-shamsa", "premium-tint":
                        let tint = which == "premium-tint"
                        ForEach(0..<2, id: \.self) { row in
                            HStack(spacing: 10) {
                                ForEach(0..<2, id: \.self) { col in
                                    ShamsaCircular(w: stages[row * 2 + col], tint: tint, live: false).frame(width: c, height: c)
                                }
                            }
                        }
                    case "premium-card":
                        ForEach([stages[0], stages[2]].indices, id: \.self) { i in
                            let w = [stages[0], stages[2]][i]
                            ZStack {
                                CardGround(state: w.sky, rtl: w.model.rtl, seed: WatchSun.seed(w.sky), clear: CardGround.shamsaClear)
                                PremiumCard(w: w, tint: false, ground: false, live: false)
                            }
                            .frame(width: rect.width, height: rect.height)
                            .clipShape(RoundedRectangle(cornerRadius: rect.height * 40 / 215, style: .continuous))
                        }
                    case "premium-name":
                        if let name = (m.names ?? []).first(where: { $0.end > now }) {
                            ZStack {
                                CardGround(state: w0.sky, rtl: m.rtl, seed: 29, clear: CardGround.nameClear)
                                NameCard(model: m, name: name, sky: w0.sky, tint: false, ground: false)
                            }
                            .frame(width: rect.width, height: rect.height)
                            .clipShape(RoundedRectangle(cornerRadius: rect.height * 40 / 215, style: .continuous))
                            NameCard(model: m, name: name, sky: w0.sky, tint: true, ground: false)
                                .frame(width: rect.width, height: rect.height)
                                .background(RoundedRectangle(cornerRadius: 10).fill(Color(white: 0.12)))
                        }
                    default:
                        HStack(spacing: 14) {
                            ShamsaCircular(w: stages[1], tint: false, live: false).frame(width: c * 0.64, height: c * 0.64)
                            ShamsaCircular(w: stages[2], tint: true, live: false).frame(width: c * 0.64, height: c * 0.64)
                        }
                        PremiumCard(w: stages[2], tint: true, ground: false, live: false)
                            .frame(width: rect.width, height: rect.height)
                            .background(RoundedRectangle(cornerRadius: 10).fill(Color(white: 0.12)))
                        PremiumInline(w: w0).font(.system(size: 15, weight: .semibold)).foregroundColor(WT.paper).lineLimit(1)
                            .frame(width: 190, height: 28).background(Capsule().fill(Color(white: 0.12)))
                    }
                }
            }
        }
    }
}
#endif
