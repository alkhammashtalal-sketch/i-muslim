import SwiftUI
import WidgetKit

// «مسار الشمس» (add-on 0072-add255 §4, board SunWidget2; relay/w1/0072-review-queue/home-final/src gen4 ST, w_small,
// w_medium, w_large, w_lock_rect, w_lock_circle, strip; gen5 sunpath2 through sunpath_adapter; gen3 glyph): the sun on
// the day's path from Fajr to Isha (SunPath.swift, the hero's maths), the five prayers in a strip under it, the sky by
// the time of day, the live countdown to the next prayer, the place and the Hijri date. Small, medium, large, and the
// lock screen's rectangle and circle.
// - Order B in every language: the path and the strip run Fajr on the left to Isha on the right. Everything else follows
//   the reading direction of the app's language.
// - The data is the app's own file (WidgetData.swift): the times, the place and the Hijri date as the other prayer
//   widgets read them. The qibla's bearing (the large one's corner) is worked out from the place the file holds.
// - The sun moves in steps: an entry every ten minutes, all scheduled ahead; built again after the place's midnight, and
//   whenever the app writes the file (a new city: WidgetBridgePlugin reloads every timeline). The countdown is the
//   system's live timer.
// - A tap opens the app on the home.

enum SunPathKind {
    static let kind = "MuslimSunPath"
}

// MARK: - The board's colours (gen4 ST), by the widget's sky

struct SunStyle {
    var stops: [Gradient.Stop]
    var ink: Color
    var sub: Color
    var hi: Color
    var past: Color
    var fut: Color
    var hz: Color
    var dot: Color
    var stars: Int
    var moon: Bool

    static func of(_ sky: String) -> SunStyle {
        let w = Color.white
        switch sky {
        case "fajr":
            return SunStyle(stops: [.init(color: Color(hex: 0x0b1633), location: 0), .init(color: Color(hex: 0x1d2d5e), location: 0.45),
                                    .init(color: Color(hex: 0x4b4a7c), location: 0.78), .init(color: Color(hex: 0x9a7792), location: 1)],
                            ink: w, sub: w.opacity(0.72), hi: Color(hex: 0xffd98f), past: Color(hex: 0xffe7b4, alpha: 0.75),
                            fut: w.opacity(0.45), hz: w.opacity(0.35), dot: w.opacity(0.85), stars: 40, moon: false)
        case "noon":
            return SunStyle(stops: [.init(color: Color(hex: 0x2a68bd), location: 0), .init(color: Color(hex: 0x4b8ad6), location: 0.45),
                                    .init(color: Color(hex: 0x86b6e8), location: 0.80), .init(color: Color(hex: 0xb9d6f2), location: 1)],
                            ink: Color(hex: 0x0f2a5c), sub: Color(hex: 0x0f2a5c, alpha: 0.7), hi: Color(hex: 0x8a4f00), past: Color(hex: 0xfff3cf),
                            fut: w.opacity(0.75), hz: w.opacity(0.7), dot: w, stars: 0, moon: false)
        case "night":
            return SunStyle(stops: [.init(color: Color(hex: 0x040a1c), location: 0), .init(color: Color(hex: 0x0b1636), location: 0.55),
                                    .init(color: Color(hex: 0x16244c), location: 1)],
                            ink: w, sub: w.opacity(0.7), hi: Color(hex: 0xffd98f), past: Color(hex: 0xffe7b4, alpha: 0.55),
                            fut: w.opacity(0.4), hz: w.opacity(0.3), dot: w.opacity(0.8), stars: 70, moon: true)
        default: // before Maghrib
            return SunStyle(stops: [.init(color: Color(hex: 0x22427f), location: 0), .init(color: Color(hex: 0x5873ad), location: 0.38),
                                    .init(color: Color(hex: 0xc99a9f), location: 0.72), .init(color: Color(hex: 0xf2c08f), location: 1)],
                            ink: Color(hex: 0x2a2340), sub: Color(hex: 0x2a2340, alpha: 0.7), hi: Color(hex: 0x8a4600), past: Color(hex: 0xffe7b4),
                            fut: w.opacity(0.7), hz: w.opacity(0.6), dot: w, stars: 0, moon: false)
        }
    }

    /// The lock screen's one ink (gen4 w_lock_rect, w_lock_circle).
    static let lock = SunStyle(stops: [], ink: .white, sub: .white.opacity(0.85), hi: .white, past: .white, fut: .white.opacity(0.55),
                               hz: .white.opacity(0.55), dot: .white.opacity(0.9), stars: 0, moon: false)
}

// MARK: - The day as the widget sees it

struct SunDay {
    var data: WidgetData
    var day: WidgetData.Day
    var times: SunPath.Times
    /// The five, in order B, as the file names and writes them.
    var five: [WidgetData.Time]
    var next: WidgetData.NextPrayer
    var nextKey: String
    var sky: String

    static func resolve(_ data: WidgetData?, _ date: Date) -> SunDay? {
        guard let data = data, data.place != nil, let day = data.day(at: date), let next = data.nextPrayer(after: date) else { return nil }
        func at(_ k: String) -> WidgetData.Time? { day.times.first { $0.key == k } }
        guard let f = at("fajr"), let r = at("sunrise"), let d = at("dhuhr"), let a = at("asr"), let m = at("maghrib"), let i = at("isha") else { return nil }
        let t = SunPath.Times(fajr: f.at, sunrise: r.at, dhuhr: d.at, asr: a.at, maghrib: m.at, isha: i.at)
        return SunDay(data: data, day: day, times: t, five: [f, d, a, m, i], next: next, nextKey: SunPath.next(t, date.ms),
                      sky: SunPath.widgetSky(t, date.ms))
    }

    var place: String { data.place?.name ?? "" }
    var sep: String { data.lang == "ar" ? " ✦ " : " · " }
    var hijriShort: String { "\(day.hijri.day) \(day.hijri.month)" }
    var digits: String { data.tasbih.digits }

    /// «القبلة ٢٤٤°»: the shortcuts' own name of the qibla in the app's language, and the bearing from the place.
    var qibla: String? {
        guard let geo = data.more?.geo, let name = data.more?.links.first(where: { $0.id == "qibla" })?.name else { return nil }
        let deg = Int(SunPath.qibla(lat: geo.lat, lng: geo.lng).rounded()) % 360
        return "\(name) \(MWDigits.write(deg, digits))°"
    }

    /// «الفرض ٣ ✦ ٢ بعدها» of the next prayer.
    var sunan: String? {
        guard let s = next.time.sunan, !s.parts.isEmpty else { return nil }
        return s.parts.map(\.text).joined(separator: s.sep)
    }
}

// MARK: - The countdown: the system's live timer

enum SunCountdown {
    /// «بعد {t}», the timer live in the widget (Text(timerInterval:)), a still picture in the renderer.
    static func after(_ d: SunDay, now: Date, live: Bool) -> Text {
        let parts = d.data.labels.after.components(separatedBy: "{t}")
        return Text(verbatim: parts.first ?? "") + timer(d, now: now, live: live) + Text(verbatim: parts.count > 1 ? parts[1] : "")
    }

    static func timer(_ d: SunDay, now: Date, live: Bool) -> Text {
        if live {
            if #available(iOS 16.0, *) {
                return Text(timerInterval: min(now, d.next.at)...d.next.at, countsDown: true)
            }
            return Text(d.next.at, style: .timer)
        }
        return Countdown.text(to: d.next.at, now: now, live: false, digits: d.digits)
    }
}

// MARK: - The curve (gen5 sunpath2, as sunpath_adapter calls it for the widgets)

struct SunCurve: View {
    var d: SunDay
    var date: Date
    var box: SunPath.Box
    /// The board's width of the drawing (sparkle, crescent and moon sizes: gen5 `w > 200`).
    var wide: Bool
    var sunR: Double
    var glow: Double
    var style: SunStyle
    /// The night's moon in place of the sun (gen4 ST night; never on the lock screen).
    var moon: Bool
    var s: CGFloat

    var body: some View {
        ZStack {
            Canvas { ctx, _ in base(ctx) }
            Canvas { ctx, _ in accent(ctx) }.mwAccentable()
        }
        .accessibilityHidden(true)
    }

    private func p(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x * Double(s), y: y * Double(s)) }
    private func line(_ pts: [(Double, Double)]) -> Path {
        var path = Path()
        for (i, q) in pts.enumerated() { i == 0 ? path.move(to: p(q.0, q.1)) : path.addLine(to: p(q.0, q.1)) }
        return path
    }

    private func base(_ ctx: GraphicsContext) {
        let k = CGFloat(s)
        var hz = Path()
        hz.move(to: p(box.x0, box.hy)); hz.addLine(to: p(box.x1, box.hy))
        ctx.stroke(hz, with: .color(style.hz), lineWidth: 1 * k)
        ctx.stroke(line(SunPath.points(SunPath.u0, SunPath.u1, box)), with: .color(style.fut),
                   style: StrokeStyle(lineWidth: 1.3 * k, lineCap: .round, dash: [2.5 * k, 4.5 * k]))
        for key in SunPath.kinds {
            let (x, y) = SunPath.xy(SunPath.prayerU(d.times, key), box)
            if key == "isha" {
                ctx.fill(SunShapes.crescent(x, y, wide ? 1.15 : 0.9, s), with: .color(style.dot))
            } else if key == "fajr" {
                ctx.fill(SunShapes.sparkle(x, y, wide ? 5.2 : 4.2, s), with: .color(style.dot))
            } else if key != d.nextKey {
                ctx.fill(Path(ellipseIn: CGRect(x: (x - 2.8) * Double(s), y: (y - 2.8) * Double(s), width: 5.6 * Double(s), height: 5.6 * Double(s))),
                         with: .color(style.dot))
            }
        }
    }

    private func accent(_ ctx: GraphicsContext) {
        let k = CGFloat(s)
        let now = SunPath.u(d.times, date.ms)
        if now > SunPath.u0 {
            ctx.stroke(line(SunPath.points(SunPath.u0, min(now, SunPath.u1), box)), with: .color(style.past),
                       style: StrokeStyle(lineWidth: 2 * k, lineCap: .round, lineJoin: .round))
        }
        // the next prayer's ring
        let (nx, ny) = SunPath.xy(SunPath.prayerU(d.times, d.nextKey), box)
        let rr = (d.nextKey == "isha" || d.nextKey == "fajr") ? 7.0 : 5.2
        ctx.stroke(Path(ellipseIn: CGRect(x: (nx - rr) * Double(s), y: (ny - rr) * Double(s), width: 2 * rr * Double(s), height: 2 * rr * Double(s))),
                   with: .color(Color(hex: 0xffd98f)), lineWidth: 1.8 * k)
        if moon {
            let (ix, _) = SunPath.xy(SunPath.uIsha, box)
            ctx.fill(SunShapes.crescent(ix - 14, box.hy - box.ah * 0.75, wide ? 1.2 : 0.9, s), with: .color(Color(hex: 0xf6ecd2)))
            return
        }
        switch SunPath.sun(d.times, date.ms, box) {
        case let .dim(x, y):
            let r = sunR * 0.75
            ctx.fill(Path(ellipseIn: CGRect(x: (x - r) * Double(s), y: (y - r) * Double(s), width: 2 * r * Double(s), height: 2 * r * Double(s))),
                     with: .color(Color(hex: 0xffd9a0, alpha: 0.6)))
        case let .sun(x, y):
            if glow > 0 {
                let c = p(x, y)
                let g = Gradient(stops: [.init(color: Color(hex: 0xfff6dc), location: 0), .init(color: Color(hex: 0xffdc9c, alpha: 0.9), location: 0.22),
                                         .init(color: Color(hex: 0xffb867, alpha: 0), location: 1)])
                ctx.fill(Path(ellipseIn: CGRect(x: (x - glow) * Double(s), y: (y - glow) * Double(s), width: 2 * glow * Double(s), height: 2 * glow * Double(s))),
                         with: .radialGradient(g, center: c, startRadius: 0, endRadius: glow * Double(s)))
            }
            ctx.fill(Path(ellipseIn: CGRect(x: (x - sunR) * Double(s), y: (y - sunR) * Double(s), width: 2 * sunR * Double(s), height: 2 * sunR * Double(s))),
                     with: .color(Color(hex: 0xfff7e2)))
        case .none:
            break
        }
    }
}

/// The board's small shapes, at the board's numbers.
enum SunShapes {
    /// gen5.sparkle: the four-pointed star (r · .28).
    static func sparkle(_ x: Double, _ y: Double, _ r: Double, _ s: CGFloat) -> Path {
        let k = 0.28
        let pts = [(x, y - r), (x + r * k, y - r * k), (x + r, y), (x + r * k, y + r * k), (x, y + r), (x - r * k, y + r * k), (x - r, y), (x - r * k, y - r * k)]
        var p = Path()
        for (i, q) in pts.enumerated() {
            let c = CGPoint(x: q.0 * Double(s), y: q.1 * Double(s))
            i == 0 ? p.move(to: c) : p.addLine(to: c)
        }
        p.closeSubpath()
        return p
    }

    /// gen5.crescent: «M6.2 .6a4.6 4.6 0 1 0 3.4 7.8A3.7 3.7 0 0 1 6.2 .6z» at (x − 5k, y − 5k), scale k.
    static func crescent(_ x: Double, _ y: Double, _ k: Double, _ s: CGFloat) -> Path {
        let ox = x - 5 * k, oy = y - 5 * k
        let f: (Double, Double) -> CGPoint = { CGPoint(x: (ox + $0 * k) * Double(s), y: (oy + $1 * k) * Double(s)) }
        var p = Path()
        p.move(to: f(6.2, 0.6))
        arc(&p, from: (6.2, 0.6), r: 4.6, large: true, sweep: false, to: (9.6, 8.4), f)
        arc(&p, from: (9.6, 8.4), r: 3.7, large: false, sweep: true, to: (6.2, 0.6), f)
        p.closeSubpath()
        return p
    }

    /// An SVG arc (circle radius r) as line segments (SVG 1.1 F.6.5, the endpoint to centre conversion).
    static func arc(_ p: inout Path, from a: (Double, Double), r: Double, large: Bool, sweep: Bool, to b: (Double, Double),
                    _ f: (Double, Double) -> CGPoint, steps: Int = 28) {
        let dx = (a.0 - b.0) / 2, dy = (a.1 - b.1) / 2
        var rr = r
        let lam = (dx * dx + dy * dy) / (rr * rr)
        if lam > 1 { rr *= lam.squareRoot() }
        let num = max(0, rr * rr * rr * rr - rr * rr * (dx * dx + dy * dy) - 0) // rx²ry² − rx²y1'² − ry²x1'² with rx = ry
        let den = rr * rr * (dx * dx + dy * dy)
        var co = den == 0 ? 0 : (num / den).squareRoot()
        if large == sweep { co = -co }
        let cxp = co * dy, cyp = -co * dx
        let cx = cxp + (a.0 + b.0) / 2, cy = cyp + (a.1 + b.1) / 2
        let t1 = atan2(a.1 - cy, a.0 - cx)
        var dt = atan2(b.1 - cy, b.0 - cx) - t1
        if sweep && dt < 0 { dt += 2 * .pi }
        if !sweep && dt > 0 { dt -= 2 * .pi }
        for i in 1...steps {
            let t = t1 + dt * Double(i) / Double(steps)
            p.addLine(to: f(cx + rr * cos(t), cy + rr * sin(t)))
        }
    }

    /// gen3.glyph: the sun's place for each prayer, on a 26 × 26 box drawn at `size`.
    static func glyph(_ ctx: GraphicsContext, _ kind: String, _ color: Color, _ size: CGFloat) {
        let k = Double(size / 26)
        let P: (Double, Double) -> CGPoint = { CGPoint(x: $0 * k, y: $1 * k) }
        func seg(_ x1: Double, _ y1: Double, _ x2: Double, _ y2: Double, _ w: Double, _ o: Double = 1) {
            var p = Path(); p.move(to: P(x1, y1)); p.addLine(to: P(x2, y2))
            ctx.stroke(p, with: .color(color.opacity(o)), style: StrokeStyle(lineWidth: w * k, lineCap: .round))
        }
        func horizon() { seg(3, 17, 23, 17, 1.4) }
        func rays(_ cx: Double, _ cy: Double, _ r1: Double, _ r2: Double, _ w: Double, _ keep: (Double) -> Bool) {
            for i in 0..<8 {
                let a = Double(i) * .pi / 4
                if keep(a) { seg(cx + r1 * cos(a), cy + r1 * sin(a), cx + r2 * cos(a), cy + r2 * sin(a), w) }
            }
        }
        func disc(_ cx: Double, _ cy: Double, _ r: Double) {
            ctx.fill(Path(ellipseIn: CGRect(x: (cx - r) * k, y: (cy - r) * k, width: 2 * r * k, height: 2 * r * k)), with: .color(color))
        }
        switch kind {
        case "fajr":
            horizon()
            var a = Path(); a.move(to: P(8, 17))
            arc(&a, from: (8, 17), r: 5, large: false, sweep: true, to: (18, 17), P)
            ctx.stroke(a, with: .color(color), lineWidth: 1.5 * k)
            seg(13, 9.5, 13, 7.5, 1.4); seg(7.5, 12, 6.1, 10.6, 1.4); seg(18.5, 12, 19.9, 10.6, 1.4)
            seg(10, 21, 16, 21, 1.2, 0.6)
        case "dhuhr":
            disc(13, 11, 4.2)
            rays(13, 11, 6.4, 8.6, 1.4) { _ in true }
        case "asr":
            horizon()
            disc(17, 10, 3.6)
            rays(17, 10, 5.6, 7.4, 1.3) { sin($0) < 0.5 }
        case "maghrib":
            horizon()
            var a = Path(); a.move(to: P(7, 17))
            arc(&a, from: (7, 17), r: 6, large: false, sweep: true, to: (19, 17), P)
            a.closeSubpath()
            ctx.fill(a, with: .color(color))
            seg(13, 7.5, 13, 5.5, 1.4); seg(6.4, 10.4, 5, 9, 1.4); seg(19.6, 10.4, 21, 9, 1.4)
            seg(9, 21, 17, 21, 1.2, 0.6)
        default:
            var c = Path(); c.move(to: P(15.5, 4.5))
            arc(&c, from: (15.5, 4.5), r: 7.5, large: true, sweep: false, to: (20.5, 17.3), P)
            arc(&c, from: (20.5, 17.3), r: 6.2, large: false, sweep: true, to: (15.5, 4.5), P)
            c.closeSubpath()
            ctx.fill(c, with: .color(color))
            let st: [(Double, Double)] = [(7, 5), (7.6, 6.4), (9, 7), (7.6, 7.6), (7, 9), (6.4, 7.6), (5, 7), (6.4, 6.4)]
            var p = Path()
            for (i, q) in st.enumerated() { i == 0 ? p.move(to: P(q.0, q.1)) : p.addLine(to: P(q.0, q.1)) }
            p.closeSubpath()
            ctx.fill(p, with: .color(color))
        }
    }
}

// MARK: - The sky behind (the container background: StandBy and the tinted and clear modes take it away)

struct SunSky: View {
    var data: WidgetData?
    var date: Date

    var body: some View {
        let style = SunStyle.of(SunDay.resolve(data, date)?.sky ?? "night")
        GeometryReader { geo in
            ZStack {
                LinearGradient(stops: style.stops, startPoint: .top, endPoint: .bottom)
                if style.stars > 0 {
                    Canvas { ctx, size in
                        // gen4 wstars: n stars over the top three quarters, seeded by the widget's size
                        var seed = UInt32(truncatingIfNeeded: Int(size.width + size.height)) &* 2_654_435_761 | 1
                        func rnd() -> Double { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; return Double(seed % 10_000) / 10_000 }
                        let radii = [0.5, 0.7, 0.9, 1.2], alphas = [0.4, 0.6, 0.85]
                        for _ in 0..<style.stars {
                            let x = rnd() * size.width, y = rnd() * size.height * 0.75
                            let r = radii[Int(rnd() * 4) % 4], a = alphas[Int(rnd() * 3) % 3]
                            ctx.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r)), with: .color(.white.opacity(a)))
                        }
                    }
                }
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }
}

extension View {
    @ViewBuilder func sunPathBackground(_ entry: MuslimEntry) -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) { SunSky(data: entry.data, date: entry.date) }
        } else {
            self.background(SunSky(data: entry.data, date: entry.date))
        }
    }
}

// MARK: - The board's box: its own size, scaled as a whole to the widget

struct SunBoard<Content: View>: View {
    var size: CGSize
    var rtl: Bool
    var lang: String
    var content: (CGFloat) -> Content

    init(_ size: CGSize, rtl: Bool, lang: String, @ViewBuilder content: @escaping (CGFloat) -> Content) {
        self.size = size
        self.rtl = rtl
        self.lang = lang
        self.content = content
    }

    var body: some View {
        GeometryReader { geo in
            let s = Board.scale(geo.size, board: size)
            content(s)
                .frame(width: size.width * s, height: size.height * s)
                .frame(width: geo.size.width, height: geo.size.height)
        }
        .environment(\.layoutDirection, rtl ? .rightToLeft : .leftToRight)
        .environment(\.locale, Locale(identifier: lang))
    }
}

private let shade = Color.black.opacity(0.25)

/// The five under the curve (gen4 strip): order B always, the next one in the board's highlight.
struct SunStrip: View {
    var d: SunDay
    var style: SunStyle
    var large: Bool
    var s: CGFloat

    var body: some View {
        HStack(spacing: 0) {
            ForEach(Array(zip(SunPath.kinds, d.five)), id: \.0) { key, t in
                let cur = key == d.nextKey
                VStack(spacing: (large ? 4 : 1) * s) {
                    Text(t.name)
                        .font(MWFont.plex((large ? 12 : 10.5) * s, cur ? .bold : .semibold))
                        .foregroundColor(cur ? style.hi : style.sub)
                    if large {
                        Canvas { ctx, _ in SunShapes.glyph(ctx, key, cur ? style.hi : style.sub, 24 * s) }
                            .frame(width: 24 * s, height: 24 * s)
                            .accessibilityHidden(true)
                    }
                    Text(t.text)
                        .font(MWFont.amiri((large ? 17 : 14) * s, bold: true))
                        .foregroundColor(cur ? style.hi : style.ink)
                        .padding(.vertical, -3 * s)
                }
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .padding(.horizontal, 1 * s)
                .padding(.vertical, large ? 8 * s : 0)
                .frame(maxWidth: .infinity)
                .background(
                    RoundedRectangle(cornerRadius: 14 * s, style: .continuous)
                        .fill(Color.white.opacity(cur && large ? 0.22 : 0))
                        .overlay(RoundedRectangle(cornerRadius: 14 * s, style: .continuous)
                            .strokeBorder(Color.white.opacity(cur && large ? 0.45 : 0), lineWidth: 1))
                )
                .environment(\.layoutDirection, d.data.rtl ? .rightToLeft : .leftToRight)
                .accessibilityElement(children: .combine)
            }
        }
        .environment(\.layoutDirection, .leftToRight)       // order B: Fajr on the left in every language
    }
}

// MARK: - The sizes

struct SunPathSmallView: View {
    var data: WidgetData?
    var date: Date
    @Environment(\.mwLiveTimers) private var live

    var body: some View {
        if let d = SunDay.resolve(data, date) {
            let style = SunStyle.of(d.sky)
            SunBoard(CGSize(width: 170, height: 170), rtl: d.data.rtl, lang: d.data.lang) { s in
                ZStack(alignment: .topLeading) {
                    SunCurve(d: d, date: date, box: .init(x0: 14, x1: 156, hy: 116, ah: 34), wide: false, sunR: 5.5, glow: 20, style: style,
                             moon: style.moon, s: s)
                    VStack(alignment: .leading, spacing: 0) {
                        Text(verbatim: "\(d.next.time.name) \(d.next.time.text)")
                            .font(MWFont.amiri(23 * s, bold: true))
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                        SunCountdown.after(d, now: date, live: live)
                            .font(MWFont.plex(12.5 * s, .semibold))
                            .opacity(0.92)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                            .environment(\.locale, MWDigits.locale(d.digits))
                        Spacer(minLength: 0)
                        Text(verbatim: d.place + d.sep + d.hijriShort)
                            .font(MWFont.plex(11 * s, .semibold))
                            .foregroundColor(style.sub)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                            .frame(maxWidth: .infinity)
                    }
                    .foregroundColor(.white)
                    .shadow(color: shade, radius: 4 * s, y: 1 * s)
                    .padding(.horizontal, 14 * s)
                    .padding(.top, 10 * s)
                    .padding(.bottom, 10 * s)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                }
            }
        } else {
            SunQuiet(data: data, board: Board.small)
        }
    }
}

struct SunPathMediumView: View {
    var data: WidgetData?
    var date: Date
    @Environment(\.mwLiveTimers) private var live

    var body: some View {
        if let d = SunDay.resolve(data, date) {
            let style = SunStyle.of(d.sky)
            SunBoard(CGSize(width: 364, height: 170), rtl: d.data.rtl, lang: d.data.lang) { s in
                ZStack(alignment: .top) {
                    SunCurve(d: d, date: date, box: .init(x0: 22, x1: 342, hy: 104, ah: 36), wide: true, sunR: 6.5, glow: 26, style: style,
                             moon: style.moon, s: s)
                    VStack(spacing: 0) {
                        HStack(alignment: .top, spacing: 8 * s) {
                            VStack(alignment: .leading, spacing: 0) {
                                Text(d.data.labels.nextPrayer)
                                    .font(MWFont.plex(11.5 * s, .semibold))
                                    .opacity(0.85)
                                HStack(alignment: .firstTextBaseline, spacing: 8 * s) {
                                    Text(d.next.time.name)
                                        .font(MWFont.amiri(25 * s, bold: true))
                                    SunCountdown.after(d, now: date, live: live)
                                        .font(MWFont.plex(14 * s, .semibold))
                                        .opacity(0.95)
                                        .environment(\.locale, MWDigits.locale(d.digits))
                                }
                            }
                            .layoutPriority(1)
                            Spacer(minLength: 0)
                            VStack(alignment: .trailing, spacing: 0) {
                                Text(d.place)
                                Text(d.hijriShort)
                            }
                            .font(MWFont.plex(11.5 * s, .semibold))
                            .multilineTextAlignment(.trailing)
                            .opacity(0.88)
                            .padding(.top, 2 * s)
                        }
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                        .foregroundColor(.white)
                        .shadow(color: shade, radius: 4 * s, y: 1 * s)
                        .padding(.horizontal, 16 * s)
                        .padding(.top, 8 * s)
                        Spacer(minLength: 0)
                        SunStrip(d: d, style: style, large: false, s: s)
                            .padding(.horizontal, 16 * s)
                            .padding(.bottom, 7 * s)
                    }
                }
            }
        } else {
            SunQuiet(data: data, board: Board.medium)
        }
    }
}

struct SunPathLargeView: View {
    var data: WidgetData?
    var date: Date
    @Environment(\.mwLiveTimers) private var live

    var body: some View {
        if let d = SunDay.resolve(data, date) {
            let style = SunStyle.of(d.sky)
            SunBoard(CGSize(width: 364, height: 382), rtl: d.data.rtl, lang: d.data.lang) { s in
                ZStack(alignment: .top) {
                    SunCurve(d: d, date: date, box: .init(x0: 24, x1: 340, hy: 218, ah: 70), wide: true, sunR: 8, glow: 34, style: style,
                             moon: style.moon, s: s)
                    VStack(alignment: .leading, spacing: 0) {
                        HStack(spacing: 8 * s) {
                            Text(verbatim: d.place + d.sep + d.day.hijri.text)
                            Spacer(minLength: 0)
                            if let q = d.qibla { Text(verbatim: q) }
                        }
                        .font(MWFont.plex(12 * s, .semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                        .opacity(0.9)
                        Text(d.data.labels.nextPrayer)
                            .font(MWFont.plex(12 * s, .semibold))
                            .opacity(0.85)
                            .padding(.top, 8 * s)
                        HStack(alignment: .firstTextBaseline, spacing: 10 * s) {
                            Text(d.next.time.name)
                                .font(MWFont.amiri(36 * s, bold: true))
                            SunCountdown.after(d, now: date, live: live)
                                .font(MWFont.plex(16 * s, .semibold))
                                .environment(\.locale, MWDigits.locale(d.digits))
                        }
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                        .padding(.top, -4 * s)
                        if let sunan = d.sunan {
                            Text(verbatim: sunan)
                                .font(MWFont.plex(12 * s))
                                .opacity(0.85)
                                .lineLimit(1)
                                .minimumScaleFactor(0.7)
                                .padding(.top, -4 * s)
                        }
                        Spacer(minLength: 0)
                        SunStrip(d: d, style: style, large: true, s: s)
                            .padding(.vertical, 8 * s)
                            .padding(.horizontal, 4 * s)
                            .background(
                                RoundedRectangle(cornerRadius: 20 * s, style: .continuous)
                                    .fill(Color.white.opacity(0.16))
                                    .overlay(RoundedRectangle(cornerRadius: 20 * s, style: .continuous)
                                        .strokeBorder(Color.white.opacity(0.35), lineWidth: 0.5))
                            )
                            .padding(.horizontal, -6 * s)
                    }
                    .foregroundColor(.white)
                    .shadow(color: shade, radius: 4 * s, y: 1 * s)
                    .padding(.horizontal, 18 * s)
                    .padding(.top, 12 * s)
                    .padding(.bottom, 12 * s)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                }
            }
        } else {
            SunQuiet(data: data, board: Board.large)
        }
    }
}

/// No place yet, or no times: the widgets' own quiet card on the sky.
struct SunQuiet: View {
    var data: WidgetData?
    var board: CGSize

    var body: some View {
        let text: String = {
            guard let data = data else { return MWFallback.openApp }
            return data.place == nil ? data.labels.noPlace : data.labels.openApp
        }()
        QuietCard(text: text, ground: .sky, board: board, rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
    }
}

/// The lock screen's rectangle (gen4 w_lock_rect): the arc at the end, «المغرب ٥:٠٥» and «بعد ١٤:٥٢» at the start.
struct SunPathRectangularView: View {
    var data: WidgetData?
    var date: Date
    @Environment(\.mwLiveTimers) private var live

    var body: some View {
        if let d = SunDay.resolve(data, date) {
            SunBoard(CGSize(width: 172, height: 76), rtl: d.data.rtl, lang: d.data.lang) { s in
                HStack(spacing: 6 * s) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(verbatim: "\(d.next.time.name) \(d.next.time.text)")
                            .font(MWFont.plex(14 * s, .bold))
                            .mwAccentable()
                        SunCountdown.after(d, now: date, live: live)
                            .font(MWFont.plex(12.5 * s, .semibold))
                            .opacity(0.85)
                            .environment(\.locale, MWDigits.locale(d.digits))
                    }
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .padding(.horizontal, 2 * s)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    SunCurve(d: d, date: date, box: .init(x0: 4, x1: 54, hy: 34, ah: 22), wide: false, sunR: 4, glow: 0, style: SunStyle.lock,
                             moon: false, s: s)
                        .frame(width: 58 * s, height: 46 * s)
                }
                .padding(.horizontal, 6 * s)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        } else {
            Text(data?.labels.openApp ?? MWFallback.openApp)
                .font(MWFont.plex(13, .semibold))
                .lineLimit(3)
                .minimumScaleFactor(0.6)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
    }
}

/// The lock screen's circle (gen4 w_lock_circle): the arc, and the countdown under the horizon.
struct SunPathCircularView: View {
    var data: WidgetData?
    var date: Date
    @Environment(\.mwLiveTimers) private var live

    var body: some View {
        if let d = SunDay.resolve(data, date) {
            SunBoard(CGSize(width: 76, height: 76), rtl: d.data.rtl, lang: d.data.lang) { s in
                ZStack(alignment: .top) {
                    SunCurve(d: d, date: date, box: .init(x0: 10, x1: 66, hy: 46, ah: 24), wide: false, sunR: 3.6, glow: 0, style: SunStyle.lock,
                             moon: false, s: s)
                    SunCountdown.timer(d, now: date, live: live)
                        .font(MWFont.plex(12 * s, .bold))
                        .multilineTextAlignment(.center)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        .environment(\.locale, MWDigits.locale(d.digits))
                        .frame(width: 56 * s)
                        .padding(.top, 48 * s)
                }
            }
        } else {
            Image(systemName: "sun.horizon")
                .font(.system(size: 24, weight: .medium))
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
}

// MARK: - The widget

struct SunPathProvider: TimelineProvider {
    func placeholder(in context: Context) -> MuslimEntry { MuslimEntry(date: Date(), data: nil) }

    func getSnapshot(in context: Context, completion: @escaping (MuslimEntry) -> Void) {
        completion(MuslimEntry(date: Date(), data: WidgetStore.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MuslimEntry>) -> Void) {
        let data = WidgetStore.load()
        let now = Date()
        guard let data = data, let day = data.day(at: now) else {
            completion(Timeline(entries: [MuslimEntry(date: now, data: data)], policy: .after(now.addingTimeInterval(6 * 3600))))
            return
        }
        let prayers = data.days.flatMap { $0.times.filter { $0.prayer }.map { $0.at } }
        let dates = SunPath.entries(now: now.ms, until: day.end + 6 * 3_600_000, prayers: prayers)
        completion(Timeline(entries: dates.map { MuslimEntry(date: Date(ms: $0), data: data) },
                            policy: .after(Date(ms: day.end + 1000))))       // just after the place's midnight
    }
}

struct SunPathWidget: Widget {
    static var families: [WidgetFamily] {
        if #available(iOS 16.0, *) {
            return [.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryCircular]
        }
        return [.systemSmall, .systemMedium, .systemLarge]
    }

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: SunPathKind.kind, provider: SunPathProvider()) { entry in
            SunPathEntryView(entry: entry)
        }
        .configurationDisplayName(Text("widget.sunpath.name"))
        .description(Text("widget.sunpath.desc"))
        .supportedFamilies(SunPathWidget.families)
        .muslimNoMargins()
    }
}

struct SunPathEntryView: View {
    var entry: MuslimEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        content.muslimURL("imuslim://today")
    }

    @ViewBuilder private var content: some View {
        if #available(iOS 16.0, *), family == .accessoryRectangular {
            SunPathRectangularView(data: entry.data, date: entry.date).muslimBackground(.clear)
        } else if #available(iOS 16.0, *), family == .accessoryCircular {
            SunPathCircularView(data: entry.data, date: entry.date).lockCircleBackground()
        } else if family == .systemSmall {
            SunPathSmallView(data: entry.data, date: entry.date).sunPathBackground(entry)
        } else if family == .systemMedium {
            SunPathMediumView(data: entry.data, date: entry.date).sunPathBackground(entry)
        } else {
            SunPathLargeView(data: entry.data, date: entry.date).sunPathBackground(entry)
        }
    }
}
