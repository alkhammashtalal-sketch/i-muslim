import CoreText
import SwiftUI

// «مسار الشمس» in the manuscript's looks (relay/w1/topics/widget-manuscript.md, Talal 6 Dec 13:35–16:05; boards in
// relay/w1/0072-review-queue/widget140/: the medium in gen.py and its .dc.html, the small and the large in sizes/gen.mjs).
// Three looks, all approved, beside the sky look that stays (SunPathViews.swift):
// - A «اللازورد والورق» (the default): lapis above, paper below, as the «هو الله» card.
// - B «الورقة المذهّبة»: the whole widget an illuminated page, a double gold frame and the corner rosettes.
// - C «الشمسة»: the next prayer and the countdown inside the «هو الله» medallion, the times in a list.
// Every number below is the board's own, in the board's CSS pixels (2 px a point: the medium 728 × 340 is 364 × 170 pt,
// the small 340 × 340, the large 728 × 764), scaled as a whole to the widget (Board.scale).
// - The next prayer stands in the golden mashrabiya, as the home's times do: a light gold gradient, the mashrabiya
//   pattern in gold, a soft light at its middle, a gold edge, its text and icon in navy.
// - Day from sunrise to Maghrib, night after it to sunrise, by the app's own sky (NameNow.sky, the states skyOfDay
//   writes): by day the gilded shamsa on the path, the past solid and the rest dotted; by night the lapis, the stars
//   and the crescent, and the whole path dotted, being tomorrow's.
// - The path (§ب): y = horizon − amp·s·(0.75 + 0.25·tanh(6s)), s = sin(π(t − sunrise)/(Maghrib − sunrise)), x linear
//   in time from Fajr to Isha by the app's language (Talal 13 Dec 21:40, widget-manuscript.md (و); it was Fajr on the
//   left in every language): Fajr on the right and Isha on the left in a language written from the right, mirrored by
//   hand (SunDir.x: a Path does not take the layout's direction); the five cells likewise, Fajr in the first on the
//   reading's start side (SunDir.slot); the decorative crescent at the end side, away from the heading.
// - Raised to «premium» on the approved A (Talal 13 Dec 22:12, widget-manuscript.md (ز); the reference is
//   relay/w1/0072-review-queue/widget140/rtl2/): the crescent and the sun painted in gold leaf (ms-moon, ms-sun, cut
//   from the header's banner) in wider halos; a second layer of fine stars and a faint slanted haze by night, none under
//   the heading; the next prayer's ring glowing round a dot; the name by night in a cream-to-gold gradient, by day cream,
//   each with a soft shadow; the golden cell's inner light line and outer glow; the paper's line with gold dots beside
//   its diamond; by day a warmth at the horizon and the day's past path softly glowing.
// - The countdown is the system's live timer (SunCountdown, Text(timerInterval:)); the path moves with the timeline's
//   entries (SunPathProvider, unchanged).
// - The tinted and clear modes of iOS 26 (and StandBy): no picture (the ground is the container background, which the
//   system takes away), the shapes in the accent (widgetAccentable), the text in the system's ink.
// - Every text in a cell, a medallion or a frame is centred by its real ink in the real font (CLAUDE.md §8): CoreText's
//   glyph bounds, the line box's centre being the CSS line box's centre (the fonts have no line gap).
// No WidgetKit configuration here, so a renderer can draw these views as they are.

// MARK: - The looks and the sizes

enum MSLook: String { case lapis, gilded, shamsa }

enum MSSize {
    case small, medium, large
    var name: String { self == .small ? "small" : self == .medium ? "medium" : "large" }
    var board: CGSize {
        switch self {
        case .small: return CGSize(width: 340, height: 340)
        case .medium: return CGSize(width: 728, height: 340)
        case .large: return CGSize(width: 728, height: 764)
        }
    }
}

// MARK: - The board's colours

private func hx(_ v: UInt32, _ a: Double = 1) -> Color { Color(hex: v, alpha: a) }

enum MSC {
    static let navy = hx(0x1e3a6b), gold = hx(0xc9a24a), gold2 = hx(0xe2c27c), cream = hx(0xf6efd9)
    static let starInk = hx(0xf4e3b5), moon = hx(0xf1d391), frame = hx(0xd4b062)
    static let plateEdge = hx(0xc99a3a), pattern = hx(0xc4953a)
    static let medalCount = hx(0x5c4110)   // the sizes' darker count in the medallion: 5.6:1 (the medium's #7a5a1e was 4.4:1)
    static let white = Color.white
}

struct MSPal {
    var label, name, cellText, nextText, line, ico, nextIco, cdLabel, cdTime, foot, qring, qneedle, rule, frame, solid, dash, dot, ring: Color

    /// The tinted and clear modes: one ink; the roles (accent or primary) say which the system tints.
    static let one = MSPal(label: .white, name: .white, cellText: .white, nextText: .white, line: .white, ico: .white, nextIco: .white,
                           cdLabel: .white, cdTime: .white, foot: .white, qring: .white, qneedle: .white, rule: .white, frame: .white,
                           solid: .white, dash: .white, dot: .white, ring: .white)

    /// A (gen.mjs palA, gen.py A).
    static func lapis(_ night: Bool) -> MSPal {
        MSPal(label: night ? hx(0xe2d3a8) : hx(0xf3ead2), name: night ? hx(0xf8f1dc) : hx(0xfffaf0), cellText: MSC.navy, nextText: MSC.navy,
              line: MSC.gold, ico: MSC.gold, nextIco: MSC.navy, cdLabel: MSC.navy, cdTime: MSC.navy, foot: MSC.navy, qring: MSC.gold,
              qneedle: MSC.navy, rule: MSC.gold, frame: MSC.frame, solid: hx(0xfff3cf),
              dash: night ? Color(.sRGB, red: 241 / 255, green: 211 / 255, blue: 145 / 255, opacity: 0.78)
                  : Color(.sRGB, red: 1, green: 248 / 255, blue: 230 / 255, opacity: 0.85),
              dot: night ? MSC.starInk : hx(0xfff8e6), ring: MSC.moon)
    }

    /// B (gen.mjs palB; the medium's label by day is gen.py's #8a6a2a).
    static func gilded(_ night: Bool, medium: Bool) -> MSPal {
        if night {
            return MSPal(label: hx(0xd9c48f), name: MSC.cream, cellText: hx(0xf3ead6), nextText: MSC.navy, line: MSC.gold2, ico: MSC.gold2,
                         nextIco: MSC.navy, cdLabel: hx(0xd9c48f), cdTime: MSC.cream, foot: hx(0xf3ead6), qring: MSC.gold2, qneedle: MSC.cream,
                         rule: MSC.gold2, frame: MSC.frame, solid: hx(0xb07d28),
                         dash: Color(.sRGB, red: 241 / 255, green: 211 / 255, blue: 145 / 255, opacity: 0.75), dot: MSC.starInk, ring: MSC.moon)
        }
        return MSPal(label: medium ? hx(0x8a6a2a) : hx(0x7a5a1e), name: MSC.navy, cellText: MSC.navy, nextText: MSC.navy, line: MSC.gold,
                     ico: MSC.gold, nextIco: MSC.navy, cdLabel: hx(0x7a5a1e), cdTime: MSC.navy, foot: MSC.navy, qring: MSC.gold,
                     qneedle: MSC.navy, rule: MSC.gold, frame: MSC.gold, solid: hx(0xb07d28), dash: MSC.gold, dot: hx(0xb8862f),
                     ring: hx(0xb8862f))
    }

    /// C (gen.mjs C_, gen.py C).
    static func shamsa(_ night: Bool) -> MSPal {
        let row = night ? hx(0xf3ead6) : MSC.navy, gold = night ? MSC.gold2 : MSC.gold
        return MSPal(label: row, name: MSC.navy, cellText: row, nextText: MSC.navy, line: gold, ico: gold, nextIco: MSC.navy,
                     cdLabel: MSC.medalCount, cdTime: MSC.medalCount, foot: row, qring: gold, qneedle: night ? MSC.cream : MSC.navy,
                     rule: gold, frame: night ? MSC.frame : MSC.gold, solid: hx(0xb07d28),
                     dash: night ? Color(.sRGB, red: 241 / 255, green: 211 / 255, blue: 145 / 255, opacity: 0.75) : MSC.gold,
                     dot: night ? MSC.starInk : hx(0xb8862f), ring: night ? MSC.moon : hx(0xb8862f))
    }
}

// MARK: - The day as these looks see it

struct MSModel {
    var d: SunDay
    var date: Date
    /// Night from Maghrib to sunrise (the app's sky: night, fajr, maghrib), day from sunrise (morning, dhuhr, asr).
    var night: Bool
    /// The path's day: today's; after Maghrib tomorrow's, which the dotted path is.
    var path: SunPath.Times
    /// The next prayer among the five, in order B (0 Fajr … 4 Isha).
    var nxt: Int
    var rtl: Bool
    var lang: String
    var digits: String
    var names: [String]
    var clocks: [String]
    var hijri: String
    var qibla: (name: String, deg: Double, text: String)?

    var dir: LayoutDirection { rtl ? .rightToLeft : .leftToRight }
    var label: String { d.data.labels.nextPrayer }
    var nextName: String { d.next.time.name }
    var nextClock: String { SunDay.clock(d.next.time.text) }
    /// «بعد» alone: the app's «بعد {t}» without the countdown, in its own language and order.
    var afterWord: String {
        d.data.labels.after.replacingOccurrences(of: "{t}", with: "").trimmingCharacters(in: .whitespaces)
    }

    /// The countdown as it reads now, in the app's digits: the ink of the live timer is measured on it.
    var countdownSample: String {
        let left = max(0, Int(d.next.at.timeIntervalSince(date).rounded(.down)))
        let h = left / 3600, m = (left % 3600) / 60, s = left % 60
        let latin = h > 0 ? String(format: "%d:%02d:%02d", h, m, s) : String(format: "%d:%02d", m, s)
        let set = Array(digits)
        guard set.count == 10 else { return latin }
        return String(latin.map { ch -> Character in
            guard let v = ch.wholeNumberValue else { return ch }
            return set[v]
        })
    }
    var afterSample: String { d.data.labels.after.replacingOccurrences(of: "{t}", with: countdownSample) }

    static func times(_ day: WidgetData.Day) -> SunPath.Times? {
        func at(_ k: String) -> Double? { day.times.first { $0.key == k }?.at }
        guard let f = at("fajr"), let r = at("sunrise"), let d = at("dhuhr"), let a = at("asr"), let m = at("maghrib"), let i = at("isha") else { return nil }
        return SunPath.Times(fajr: f, sunrise: r, dhuhr: d, asr: a, maghrib: m, isha: i)
    }

    /// Day or night by the app's own function: the sky's state the app wrote for this moment (NameNow.sky, from
    /// skyOfDay), day being «morning», «dhuhr» and «asr»; in a file without the sky, sunrise to Maghrib.
    static func isNight(_ data: WidgetData, _ date: Date, _ t: SunPath.Times) -> Bool {
        if let sky = data.day(at: date)?.sky, !sky.isEmpty {
            return !["morning", "dhuhr", "asr"].contains(NameNow.sky(data, date))
        }
        return !(date.ms >= t.sunrise && date.ms < t.maghrib)
    }

    static func make(_ data: WidgetData?, _ date: Date) -> MSModel? {
        guard let d = SunDay.resolve(data, date) else { return nil }
        let night = isNight(d.data, date, d.times)
        var path = d.times
        if night, date.ms >= d.times.maghrib, let next = d.data.day(at: Date(ms: d.day.end + 1)), let t = times(next) { path = t }
        var qibla: (name: String, deg: Double, text: String)?
        if let geo = d.data.more?.geo, let name = d.data.more?.links.first(where: { $0.id == "qibla" })?.name {
            let deg = SunPath.qibla(lat: geo.lat, lng: geo.lng)
            let n = MWDigits.write(Int(deg.rounded()) % 360, d.digits)
            // the degree sign beside Arabic-Indic digits reads as a five (٥): the Arabic says «درجة» (sizes/README §1)
            qibla = (name, deg, d.data.lang == "ar" ? "\(n) درجة" : "\(n)°")
        }
        return MSModel(d: d, date: date, night: night, path: path, nxt: SunPath.kinds.firstIndex(of: d.nextKey) ?? 0, rtl: SunDir.rtl(d.data.lang),
                       lang: d.data.lang, digits: d.digits, names: d.five.map(\.name), clocks: d.five.map { SunDay.clock($0.text) },
                       hijri: d.day.hijri.withWeekday ?? "\(d.day.weekday) \(d.day.hijri.text)", qibla: qibla)
    }
}

// MARK: - The path (§ب)

enum MSPath {
    /// The path's ends, horizon and height; `rtl`: Fajr at x1 and Isha at x0.
    struct G { var x0, x1, hz, amp: CGFloat; var rtl = false }

    /// A look's path from its geometry (SunDir.geom), in the reading's direction.
    static func g(_ look: MSLook, _ size: MSSize, rtl: Bool) -> G {
        let q = SunDir.geom(look.rawValue, size.name, rtl: rtl)
        return G(x0: CGFloat(q.x0), x1: CGFloat(q.x1), hz: CGFloat(q.hz), amp: CGFloat(q.amp), rtl: rtl)
    }

    static func pt(_ t: Double, _ T: SunPath.Times, _ g: G) -> CGPoint {
        let span = T.isha - T.fajr
        let x = SunDir.x(span > 0 ? (t - T.fajr) / span : 0, Double(g.x0), Double(g.x1), rtl: g.rtl)
        let y = SunDir.arcY(t, sunrise: T.sunrise, maghrib: T.maghrib, hz: Double(g.hz), amp: Double(g.amp))
        return CGPoint(x: CGFloat(x), y: CGFloat(y))
    }

    static func line(_ t0: Double, _ t1: Double, _ T: SunPath.Times, _ g: G) -> Path {
        var p = Path()
        for i in 0...60 {
            let q = pt(t0 + (t1 - t0) * Double(i) / 60, T, g)
            i == 0 ? p.move(to: q) : p.addLine(to: q)
        }
        return p
    }

    /// The five prayers' times of the path's day, in order B.
    static func five(_ T: SunPath.Times) -> [Double] { [T.fajr, T.dhuhr, T.asr, T.maghrib, T.isha] }
}

// MARK: - Painting: one pass in full colour, or the accent and the primary passes of the tinted and clear modes

enum MSPass { case full, accent, primary }
enum MSRole { case accent, primary }

struct MSPaint {
    var ctx: GraphicsContext
    var pass: MSPass
    /// The catalog's pictures (a renderer's own where it gives them): the gold-leaf crescent and sun.
    var pics = MWImages()

    var full: Bool { pass == .full }

    func on(_ r: MSRole) -> Bool {
        switch pass {
        case .full: return true
        case .accent: return r == .accent
        case .primary: return r == .primary
        }
    }

    func ink(_ c: Color, _ op: Double) -> GraphicsContext.Shading { .color(full ? c.opacity(op) : Color.white.opacity(op)) }

    func fill(_ path: Path, _ c: Color, _ r: MSRole = .accent, op: Double = 1) {
        guard on(r) else { return }
        ctx.fill(path, with: ink(c, op))
    }

    func stroke(_ path: Path, _ c: Color, _ w: CGFloat, _ r: MSRole = .accent, op: Double = 1, dash: [CGFloat] = [], round: Bool = false) {
        guard on(r) else { return }
        ctx.stroke(path, with: ink(c, op), style: StrokeStyle(lineWidth: w, lineCap: round ? .round : .butt, lineJoin: round ? .round : .miter, dash: dash))
    }

    /// Gradients and glows: full colour only.
    func shade(_ path: Path, _ s: GraphicsContext.Shading) {
        if full { ctx.fill(path, with: s) }
    }

    func moved(_ x: CGFloat, _ y: CGFloat, scale: CGFloat = 1, rotate: Angle = .zero) -> MSPaint {
        var c = ctx
        c.translateBy(x: x, y: y)
        c.rotate(by: rotate)
        c.scaleBy(x: scale, y: scale)
        return MSPaint(ctx: c, pass: pass, pics: pics)
    }

    func clipped(_ p: Path) -> MSPaint {
        var c = ctx
        c.clip(to: p)
        return MSPaint(ctx: c, pass: pass, pics: pics)
    }

    /// An SVG radial gradient drawn as an ellipse (radii rx, ry) at `center`, clipped to `clip`.
    func ellipseGlow(_ clip: Path, center: CGPoint, rx: CGFloat, ry: CGFloat, stops: [Gradient.Stop]) {
        guard full, rx > 0, ry > 0 else { return }
        var c = ctx
        c.clip(to: clip)
        c.translateBy(x: center.x, y: center.y)
        c.scaleBy(x: rx / ry, y: 1)
        let big = CGRect(x: -2000, y: -2000, width: 4000, height: 4000)
        c.fill(Path(big), with: .radialGradient(Gradient(stops: stops), center: .zero, startRadius: 0, endRadius: ry))
    }
}

// MARK: - The board's shapes (gen.py / gen.mjs, in their own numbers)

enum MSShape {
    static func poly(_ pts: [CGPoint]) -> Path {
        var p = Path()
        p.addLines(pts)
        p.closeSubpath()
        return p
    }

    static func line(_ x0: CGFloat, _ y0: CGFloat, _ x1: CGFloat, _ y1: CGFloat) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: x0, y: y0))
        p.addLine(to: CGPoint(x: x1, y: y1))
        return p
    }

    static func circle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path { Path(ellipseIn: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r)) }

    /// spark(): the app's small eight-pointed star, two squares crossed (inner radius r · 0.7654). The board's had four
    /// points with a waist of r · 0.2, which reads as a «+» this small (the art critic, 24 December 2026).
    static func spark(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path {
        var pts: [CGPoint] = []
        for i in 0..<16 {
            let rr = i % 2 == 0 ? r : r * 0.7654
            let a = Double.pi * Double(i) / 8 - Double.pi / 2
            pts.append(CGPoint(x: x + rr * CGFloat(cos(a)), y: y + rr * CGFloat(sin(a))))
        }
        return poly(pts)
    }

    /// star8(): the eight-pointed star, inner radius r · 0.5.
    static func star8(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path {
        var pts: [CGPoint] = []
        for i in 0..<16 {
            let rr = i % 2 == 0 ? r : r * 0.5
            let a = Double.pi * Double(i) / 8 - Double.pi / 2
            pts.append(CGPoint(x: x + rr * CGFloat(cos(a)), y: y + rr * CGFloat(sin(a))))
        }
        return poly(pts)
    }

    /// crescent(): «M x,y−r A r,r 0 1 0 x,y+r A 0.6r,r 0 0 1 x,y−r Z»: the left half circle, back by the left half of the
    /// ellipse 0.6r wide.
    static func crescent(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path {
        var pts: [CGPoint] = []
        for i in 0...24 {
            let t = Double.pi * Double(i) / 24
            pts.append(CGPoint(x: x - r * CGFloat(sin(t)), y: y - r * CGFloat(cos(t))))
        }
        for i in stride(from: 23, through: 1, by: -1) {
            let t = Double.pi * Double(i) / 24
            pts.append(CGPoint(x: x - 0.6 * r * CGFloat(sin(t)), y: y - r * CGFloat(cos(t))))
        }
        return poly(pts)
    }

    /// The mashrabiya of the golden cell (pattern «msh», 22 × 22, on the board's own grid).
    static func mashrabiya(_ rect: CGRect) -> Path {
        var p = Path()
        let i0 = Int(floor(rect.minX / 22)), i1 = Int(ceil(rect.maxX / 22))
        let j0 = Int(floor(rect.minY / 22)), j1 = Int(ceil(rect.maxY / 22))
        for i in i0..<max(i1, i0 + 1) {
            for j in j0..<max(j1, j0 + 1) {
                let x = CGFloat(i) * 22, y = CGFloat(j) * 22
                p.addLines([CGPoint(x: x + 11, y: y + 2.5), CGPoint(x: x + 19.5, y: y + 11), CGPoint(x: x + 11, y: y + 19.5), CGPoint(x: x + 2.5, y: y + 11)])
                p.closeSubpath()
                p.addRect(CGRect(x: x + 5, y: y + 5, width: 12, height: 12))
                for (a, b) in [((0.0, 0.0), (5.0, 5.0)), ((22, 0), (17, 5)), ((0, 22), (5, 17)), ((22, 22), (17, 17))] {
                    p.move(to: CGPoint(x: x + CGFloat(a.0), y: y + CGFloat(a.1)))
                    p.addLine(to: CGPoint(x: x + CGFloat(b.0), y: y + CGFloat(b.1)))
                }
            }
        }
        return p
    }

    /// cartouche(): the pointed frame (gen.mjs), inset i.
    static func cartouche(_ x0: CGFloat, _ x1: CGFloat, _ y0: CGFloat, _ y1: CGFloat, inset i: CGFloat, e: CGFloat = 20) -> Path {
        let m = (y0 + y1) / 2
        return poly([CGPoint(x: x0 + e + i, y: y0 + i), CGPoint(x: x1 - e - i, y: y0 + i), CGPoint(x: x1 - i * 0.6, y: m),
                     CGPoint(x: x1 - e - i, y: y1 - i), CGPoint(x: x0 + e + i, y: y1 - i), CGPoint(x: x0 + i * 0.6, y: m)])
    }

    /// The row's cartouche of C (gen.py C, gen.mjs C_): from `left` to `right`, its points `tip` beyond.
    static func rowCartouche(left: CGFloat, right: CGFloat, tipL: CGFloat, tipR: CGFloat, y0: CGFloat, y1: CGFloat) -> Path {
        let m = (y0 + y1) / 2
        return poly([CGPoint(x: left, y: y0), CGPoint(x: right, y: y0), CGPoint(x: tipR, y: m), CGPoint(x: right, y: y1),
                     CGPoint(x: left, y: y1), CGPoint(x: tipL, y: m)])
    }
}

// MARK: - The board's drawings

enum MSArt {
    static let sglow = [Gradient.Stop(color: hx(0xffe9a8, 0.75), location: 0), Gradient.Stop(color: hx(0xffe9a8, 0), location: 1)]
    static let mglow = [Gradient.Stop(color: hx(0xf4e3b5, 0.35), location: 0), Gradient.Stop(color: hx(0xf4e3b5, 0), location: 1)]
    static let sun = [Gradient.Stop(color: hx(0xfffbe8), location: 0), Gradient.Stop(color: hx(0xf6d98a), location: 0.55),
                      Gradient.Stop(color: hx(0xd9a84a), location: 1)]
    static let gglow = [Gradient.Stop(color: hx(0xfffbea, 0.85), location: 0), Gradient.Stop(color: hx(0xfffbea, 0), location: 1)]

    static func glow(_ p: MSPaint, _ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ stops: [Gradient.Stop], op: Double = 1) {
        guard p.full else { return }
        var c = p.ctx
        c.opacity = op
        c.fill(MSShape.circle(x, y, r), with: .radialGradient(Gradient(stops: stops), center: CGPoint(x: x, y: y), startRadius: 0, endRadius: r))
    }

    /// stars(): each (x, y, r, opacity) of the board; the bigger ones with their glow. Mirrored in a left-to-right
    /// language, where the heading stands on the left.
    static func stars(_ p: MSPaint, _ list: [MSStars.Star], mirror: CGFloat?, color: Color, glow withGlow: Bool, keep: SunDir.Rect? = nil) {
        for s in list {
            let x = mirror.map { $0 - s.0 } ?? s.0
            // (ز) 3: no star under «الصلاة القادمة»
            if let k = keep, k.holds(Double(x), Double(s.1), pad: Double(s.2) + 2) { continue }
            p.fill(MSShape.spark(x, s.1, s.2), color, .accent, op: s.3)
            if s.2 > 5 && withGlow { glow(p, x, s.1, s.2 * 2, mglow, op: 0.5) }
        }
    }

    static func crescent(_ p: MSPaint, _ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ color: Color, glow withGlow: Bool) {
        if withGlow { glow(p, x, y, (r * 2.4).rounded(), mglow) }
        p.fill(MSShape.crescent(x, y, r), color)
    }

    /// shamsa(): the gilded sun on the path; `tint` in the tinted and clear modes.
    static func shamsa(_ p: MSPaint, _ x: CGFloat, _ y: CGFloat, _ k: CGFloat, tint: Bool) {
        var rays = Path()
        for i in 0..<12 {
            let a = Double.pi * Double(i) / 6
            func q(_ r: CGFloat, _ d: Double) -> CGPoint { CGPoint(x: x + r * k * CGFloat(cos(a + d)), y: y + r * k * CGFloat(sin(a + d))) }
            rays.addLines([q(15, -0.12), q(22, 0), q(15, 0.12)])
            rays.closeSubpath()
        }
        if tint {
            p.fill(rays, .white)
            p.stroke(MSShape.circle(x, y, 12.5 * k), .white, 1.6)
            p.fill(MSShape.circle(x, y, 7 * k), .white, op: 0.55)
            return
        }
        glow(p, x, y, 38 * k, sglow)
        p.fill(rays, hx(0xd4a64a))
        let r = 12.5 * k
        p.shade(MSShape.circle(x, y, r), .radialGradient(Gradient(stops: sun), center: CGPoint(x: x - 0.2 * r, y: y - 0.3 * r), startRadius: 0, endRadius: r))
        p.stroke(MSShape.circle(x, y, r), hx(0xb8862f), 1.2)
        p.stroke(MSShape.circle(x, y, 7 * k), hx(0xb8862f), 0.8, op: 0.7)
    }

    // MARK: (ز) premium (gen_rtl.py)

    static let moonGlow = [Gradient.Stop(color: hx(0xfff0c4, 0.55), location: 0), Gradient.Stop(color: hx(0xf4e3b5, 0.18), location: 0.45),
                           Gradient.Stop(color: hx(0xf4e3b5, 0), location: 1)]
    static let sunGlow = [Gradient.Stop(color: hx(0xfff2c0, 0.95), location: 0), Gradient.Stop(color: hx(0xffe29a, 0.45), location: 0.35),
                          Gradient.Stop(color: hx(0xffe29a, 0), location: 1)]
    static let ringGlow = [Gradient.Stop(color: hx(0xf1d391, 0), location: 0.55), Gradient.Stop(color: hx(0xf1d391, 0.45), location: 0.75),
                           Gradient.Stop(color: hx(0xf1d391, 0), location: 1)]

    /// The decorative crescent in gold leaf (ms-moon) in its wide halo (mglow2), its disc of radius r as the board's; in
    /// the tinted and clear modes the board's crescent shape.
    static func moonPic(_ p: MSPaint, _ x: CGFloat, _ y: CGFloat, _ r: CGFloat) {
        guard p.full else { p.fill(MSShape.crescent(x, y, r), .white); return }
        glow(p, x, y, r * 2.95, moonGlow)
        let w = r * 1.79, h = r * 2.21
        p.ctx.draw(p.pics.image("ms-moon"), in: CGRect(x: x + 0.05 * r - w / 2, y: y - 0.05 * r - h / 2, width: w, height: h))
    }

    /// The sun in gold leaf (ms-sun, 42 px at the board's scale 1) in its wide halo (sglow2); the shamsa's shape in the
    /// tinted and clear modes.
    static func sunPic(_ p: MSPaint, _ x: CGFloat, _ y: CGFloat, _ k: CGFloat) {
        guard p.full else { shamsa(p, x, y, k, tint: true); return }
        glow(p, x, y, 46 * k, sunGlow)
        let d = 42 * k
        p.ctx.draw(p.pics.image("ms-sun"), in: CGRect(x: x - d / 2, y: y - d / 2, width: d, height: d))
    }

    /// The night's sky behind the board's stars (ز 3): the slanted haze (mirrored with the heading) and the fine dots,
    /// none under the heading, round the crescent or along the horizon.
    static func nightSky(_ p: MSPaint, _ geo: SunDir.Geom, rtl: Bool, moon: (CGFloat, CGFloat, CGFloat), floor: CGFloat, n: Int,
                         sparks: Int = 0, haze withHaze: Bool = true, headingEnd: CGFloat = 0, avoid: [SunDir.Rect] = []) {
        let W = CGFloat(geo.W), hz = CGFloat(geo.hz), sc = W / 728
        if withHaze {
            let (cx, cy, rx, ry): (CGFloat, CGFloat, CGFloat, CGFloat) = geo.H < 400 && geo.W < 400 ? (140, 62, 154, 40)
                : geo.H > 400 ? (300, 150, 330, 130) : (300, 80, 330, 70)
            // gen_rtl.py draws the haze at the left, turned −12°, in either direction: mirrored it washed the stars by the
            // crescent in English (the review of 14 Dec)
            haze(p, cx: cx, cy: cy, rx: rx, ry: ry, turn: -12)
        }
        let (mx, my, mr) = moon
        let moonBox = SunDir.Rect(x0: Double(mx - 3 * mr), y0: Double(my - 2.4 * mr), x1: Double(mx + 3 * mr), y1: Double(my + 2.4 * mr))
        let horizon = SunDir.Rect(x0: 0, y0: Double(hz - 28 * sc), x1: Double(W), y1: Double(max(floor, hz)))
        // the heading's column up to the frame (gen_rtl.py avoids it from the box's top): nothing above the label either
        var column = geo.keep(rtl: rtl, span: 0.52)
        column.y0 = 0
        // and to the frame at its start: a star there read as a full stop before «Next prayer» (the pictures of 27 December 2026)
        if rtl { column.x1 = Double(W) } else { column.x0 = 0 }
        // and past the words where they are longer than the column (Russian and Uzbek: stars stood on the countdown)
        let end = Double(headingEnd) + 10
        if rtl { column.x0 = min(column.x0, Double(W) - end) } else { column.x1 = max(column.x1, end) }
        let keep: [SunDir.Rect] = geo.top > 0 ? [column] : []
        let box = SunDir.Rect(x0: Double(24 * sc), y0: Double(18 * sc), x1: Double(W - 24 * sc), y1: Double(hz - 12 * sc))
        dots(p, SunDir.dots(seed: UInt32(geo.W + geo.H) &* 2_654_435_761 | 1, n: n, box: box, avoid: keep + [moonBox, horizon] + avoid))
        // (ز) 3, the first layer: the four-pointed stars placed as gen_rtl.py places them (22 on the medium, in cream at
        // .55–.9, the largest with their glow), clear of the heading, the crescent and the horizon; the board's fixed lists
        // read greyer and sparser than the reference (the review of 14 Dec)
        guard sparks > 0 else { return }
        let starBox = SunDir.Rect(x0: Double(24 * sc), y0: Double(18 * sc), x1: Double(W - 24 * sc), y1: Double(hz - 8 * sc))
        let list = SunDir.dots(seed: UInt32(geo.W * 3 + geo.H) &* 2_246_822_519 | 1, n: sparks, box: starBox, avoid: keep + [moonBox, horizon] + avoid,
                               radii: [3, 3.5, 4, 5, 6.5], ops: [0.55, 0.7, 0.9])
        stars(p, list.map { (CGFloat($0.x), CGFloat($0.y), CGFloat($0.r), $0.op) }, mirror: nil, color: MSC.starInk, glow: true)
    }

    /// The night's second layer: fine dots (SunDir.dots), none under the heading.
    static func dots(_ p: MSPaint, _ list: [SunDir.Dot]) {
        for d in list { p.fill(MSShape.circle(CGFloat(d.x), CGFloat(d.y), CGFloat(d.r)), hx(0xfff3d0), .accent, op: d.op) }
    }

    /// The faint slanted haze of the night sky (gen_rtl.py «haze»): a pale blue ellipse turned 12°, mirrored with the
    /// heading.
    static func haze(_ p: MSPaint, cx: CGFloat, cy: CGFloat, rx: CGFloat, ry: CGFloat, turn: Double) {
        guard p.full else { return }
        var c = p.ctx
        c.translateBy(x: cx, y: cy)
        c.rotate(by: .degrees(turn))
        c.scaleBy(x: rx / ry, y: 1)
        c.fill(MSShape.circle(0, 0, ry), with: .radialGradient(Gradient(stops: [Gradient.Stop(color: hx(0x9fb4ff, 0.22), location: 0),
                                                                                 Gradient.Stop(color: hx(0x9fb4ff, 0), location: 1)]),
                                                                center: .zero, startRadius: 0, endRadius: ry))
    }

    /// By day a warmth at the horizon (gen_rtl.py «horizon»): from clear at `y0` to the warm light at `y1`.
    static func warmth(_ p: MSPaint, W: CGFloat, y0: CGFloat, y1: CGFloat) {
        p.shade(Path(CGRect(x: 0, y: y0, width: W, height: y1 - y0)),
                .linearGradient(Gradient(colors: [hx(0xffd9a0, 0), hx(0xffd9a0, 0.38)]), startPoint: CGPoint(x: 0, y: y0), endPoint: CGPoint(x: 0, y: y1)))
    }

    static func rosette(_ p: MSPaint, _ x: CGFloat, _ y: CGFloat, _ color: Color) {
        var petals = Path()
        for i in 0..<8 {
            let e = Path(ellipseIn: CGRect(x: x - 2.1, y: y - 5.2 - 4.4, width: 4.2, height: 8.8))
            let t = CGAffineTransform(translationX: x, y: y).rotated(by: CGFloat(Double(i) * Double.pi / 4)).translatedBy(x: -x, y: -y)
            petals.addPath(e, transform: t)
        }
        p.fill(petals, color)
        p.fill(MSShape.circle(x, y, 2.2), hx(0xfff6dc), .primary)
    }

    /// arc(): by night the whole path dotted; by day the past solid to now and the rest dotted.
    static func arc(_ p: MSPaint, _ m: MSModel, _ g: MSPath.G, solid: Color, dash: Color) {
        let T = m.path
        if m.night {
            p.stroke(MSPath.line(T.fajr, T.isha, T, g), dash, 2.2, dash: [2, 7], round: true)
            return
        }
        let now = min(max(m.date.ms, T.fajr), T.isha)
        let past = MSPath.line(T.fajr, now, T, g)
        if p.full {
            // (ز) 8: the day's past softly glowing (gen_rtl.py filter «soft»: a blur under the line itself)
            var c = p.ctx
            c.addFilter(.blur(radius: 1.2))
            c.stroke(past, with: .color(solid), style: StrokeStyle(lineWidth: 4, lineCap: .round, lineJoin: .round))
        }
        p.stroke(past, solid, 3, round: true)
        p.stroke(MSPath.line(now, T.isha, T, g), dash, 2.2, dash: [2, 7], round: true)
    }

    static func sunNow(_ m: MSModel, _ g: MSPath.G) -> CGPoint { MSPath.pt(min(max(m.date.ms, m.path.sunrise), m.path.maghrib), m.path, g) }

    /// markers(): the next prayer's ring; Fajr a spark, Isha a crescent, the three between eight-pointed stars.
    static func markers(_ p: MSPaint, _ m: MSModel, _ g: MSPath.G, dot: Color, ring: Color, k: CGFloat) {
        for (i, t) in MSPath.five(m.path).enumerated() {
            let q = MSPath.pt(t, m.path, g)
            if i == m.nxt {
                // (ز) 4: the ring with its glow, a dark disc in it and a dot at its middle
                glow(p, q.x, q.y, 20 * k, ringGlow)
                if p.full { p.ctx.fill(MSShape.circle(q.x, q.y, 9 * k), with: .color(Color(.sRGB, red: 20 / 255, green: 40 / 255, blue: 90 / 255, opacity: 0.35))) }
                p.stroke(MSShape.circle(q.x, q.y, 9 * k), ring, 2.4, .primary)
                p.fill(MSShape.circle(q.x, q.y, 2.6 * k), ring, .primary)
            } else if i == 0 {
                p.fill(MSShape.spark(q.x, q.y, 8 * k), dot)
            } else if i == 4 {
                p.fill(MSShape.crescent(q.x, q.y, 7 * k), dot)
            } else {
                p.fill(MSShape.star8(q.x, q.y, 5.5 * k), dot)
            }
        }
    }

    /// rule2(): the double gold rule under the lapis, with its diamond.
    static func rule2(_ p: MSPaint, _ W: CGFloat, _ y: CGFloat, _ col: Color, goldDiamond: Bool) {
        p.stroke(MSShape.line(0, y - 0.5, W, y - 0.5), col, 2.2)
        p.stroke(MSShape.line(0, y + 5, W, y + 5), col, 0.9, op: 0.8)
        let r = Path(CGRect(x: W / 2 - 4.5, y: y - 2.5, width: 9, height: 9))
            .applying(CGAffineTransform(translationX: W / 2, y: y + 2).rotated(by: .pi / 4).translatedBy(x: -W / 2, y: -(y + 2)))
        p.fill(r, goldDiamond ? MSC.gold2 : col)
        if goldDiamond && p.full { p.stroke(r, hx(0xefe6d2), 1.2) }
        // (ز) 7: two big gold dots and four small beside the diamond
        for d in [-16, 16] as [CGFloat] {
            let c = MSShape.circle(W / 2 + d, y + 2, 2.2)
            p.fill(c, goldDiamond ? MSC.gold2 : col)
            if goldDiamond && p.full { p.stroke(c, hx(0xefe6d2), 0.8) }
        }
        for d in [-26, 26, -34, 34] as [CGFloat] { p.fill(MSShape.circle(W / 2 + d, y + 2, 1.3), goldDiamond ? MSC.gold : col) }
    }

    static func dblBox(_ p: MSPaint, _ x0: CGFloat, _ y0: CGFloat, _ x1: CGFloat, _ y1: CGFloat, _ line: Color) {
        p.stroke(Path(CGRect(x: x0, y: y0, width: x1 - x0, height: y1 - y0)), line, 1.5)
        p.stroke(Path(CGRect(x: x0 + 4, y: y0 + 4, width: x1 - x0 - 8, height: y1 - y0 - 8)), line, 0.7, op: 0.7)
    }

    static func vline(_ p: MSPaint, _ x: CGFloat, _ y0: CGFloat, _ y1: CGFloat, _ line: Color) {
        p.stroke(MSShape.line(x, y0, x, y1), line, 0.9, op: 0.8)
    }

    /// The golden mashrabiya (goldPlate): the gradient, the pattern, the light at the middle, the edge. In the tinted
    /// and clear modes the pattern and the edge alone in the accent, on a white plate at 10%.
    static func plate(_ p: MSPaint, _ shape: Path, edge: Path, edgeWidth: CGFloat) {
        let b = shape.boundingRect
        if !p.full {
            p.fill(shape, .white, .primary, op: 0.10)
            p.clipped(shape).stroke(MSShape.mashrabiya(b), .white, 0.9, op: 0.42)
            p.stroke(edge, .white, edgeWidth == 1.2 ? 1.4 : edgeWidth)
            return
        }
        p.shade(shape, .linearGradient(Gradient(colors: [hx(0xfaeec6), hx(0xeccf86)]), startPoint: CGPoint(x: b.minX, y: b.minY),
                                       endPoint: CGPoint(x: b.minX, y: b.maxY)))
        p.clipped(shape).stroke(MSShape.mashrabiya(b), MSC.pattern, 0.9, op: 0.55)
        p.ellipseGlow(shape, center: CGPoint(x: b.midX, y: b.minY + 0.42 * b.height), rx: 0.6 * b.width, ry: 0.6 * b.height, stops: gglow)
        p.stroke(edge, MSC.plateEdge, edgeWidth)
    }

    static func rectPlate(_ p: MSPaint, _ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) {
        // (ز) 6: a faint glow outside it and a light line inside, over the mashrabiya
        if p.full { p.stroke(Path(roundedRect: CGRect(x: x - 2, y: y - 2, width: w + 4, height: h + 4), cornerRadius: 2), hx(0xf3dc95), 3, op: 0.35) }
        plate(p, Path(CGRect(x: x, y: y, width: w, height: h)), edge: Path(CGRect(x: x + 0.6, y: y + 0.6, width: w - 1.2, height: h - 1.2)), edgeWidth: 1.2)
        if p.full { p.stroke(Path(CGRect(x: x + 3.5, y: y + 3.5, width: w - 7, height: h - 7)), hx(0xfff6d8), 0.8, op: 0.8) }
    }

    /// The home cells' prayer icons (gen.py icon()), centred on (0, 0) of `p`.
    static func icon(_ p: MSPaint, _ i: Int, _ c: Color, _ r: MSRole) {
        let sw: CGFloat = 1.7
        func seg(_ x0: CGFloat, _ y0: CGFloat, _ x1: CGFloat, _ y1: CGFloat) { p.stroke(MSShape.line(x0, y0, x1, y1), c, sw, r, round: true) }
        func rays(_ x: CGFloat, _ y: CGFloat, _ r0: CGFloat, _ r1: CGFloat, _ degs: [Double]) {
            for d in degs {
                let a = d * Double.pi / 180
                seg(x + r0 * CGFloat(cos(a)), y + r0 * CGFloat(sin(a)), x + r1 * CGFloat(cos(a)), y + r1 * CGFloat(sin(a)))
            }
        }
        /// The upper half of a circle centred (x, y), from its left point to its right.
        func upper(_ x: CGFloat, _ y: CGFloat, _ rr: CGFloat) -> Path {
            var path = Path()
            for k in 0...24 {
                let a = Double.pi + Double.pi * Double(k) / 24
                let q = CGPoint(x: x + rr * CGFloat(cos(a)), y: y + rr * CGFloat(sin(a)))
                k == 0 ? path.move(to: q) : path.addLine(to: q)
            }
            return path
        }
        switch i {
        case 0:
            seg(-11, 6, 11, 6)
            p.stroke(upper(0, 6, 5), c, sw, r, round: true)
            rays(0, 6, 7.5, 10.5, [-150, -90, -30])
        case 1:
            p.fill(MSShape.circle(0, 0, 4.6), c, r)
            rays(0, 0, 7, 10, [0, 45, 90, 135, 180, 225, 270, 315])
        case 2:
            seg(-11, 7, 11, 7)
            p.fill(MSShape.circle(1, 0, 3.8), c, r)
            rays(1, 0, 6, 8.5, [-180, -135, -90, -45, 0])
        case 3:
            seg(-12, 6, 12, 6)
            var half = upper(0, 6, 6.5)
            half.closeSubpath()
            p.fill(half, c, r)
            rays(0, 6, 9, 12, [-160, -120, -90, -60, -20])
        default:
            p.fill(MSShape.crescent(1, 0, 8), c, r)
            p.fill(MSShape.spark(-8, -6, 3.2), c, r)
        }
    }

    /// Each icon's ink above and below its centre (strokes' round caps included), for the cell's ink centring.
    static func iconInk(_ i: Int) -> (top: CGFloat, bottom: CGFloat) {
        switch i {
        case 0: return (-5.35, 6.85)
        case 1: return (-10.85, 10.85)
        case 2: return (-9.35, 7.85)
        case 3: return (-6.85, 6.85)
        default: return (-9.2, 8)
        }
    }

    /// qiblaIcon(): the compass, its needle on the place's bearing.
    static func qibla(_ p: MSPaint, _ cx: CGFloat, _ cy: CGFloat, _ r: CGFloat, ring: Color, needle: Color, bearing: Double) {
        p.stroke(MSShape.circle(cx, cy, r), ring, 1.5)
        p.stroke(MSShape.circle(cx, cy, r - 4), ring, 0.7, op: 0.7)
        for k in 0..<8 {
            let a = Double.pi * Double(k) / 4
            let r0 = k % 2 == 1 ? r - 3 : r - 6
            p.stroke(MSShape.line(cx + r0 * CGFloat(sin(a)), cy - r0 * CGFloat(cos(a)), cx + r * CGFloat(sin(a)), cy - r * CGFloat(cos(a))), ring, 1.1)
        }
        let q = p.moved(cx, cy, rotate: .degrees(bearing))
        let L = r - 6, w: CGFloat = 4
        q.fill(MSShape.poly([CGPoint(x: 0, y: -L), CGPoint(x: w, y: 0), CGPoint(x: -w, y: 0)]), needle, .primary)
        q.fill(MSShape.poly([CGPoint(x: 0, y: L * 0.7), CGPoint(x: w, y: 0), CGPoint(x: -w, y: 0)]), ring, op: 0.55)
        p.fill(MSShape.circle(cx, cy, 2.2), ring)
    }
}

// MARK: - The ink of a text (CLAUDE.md §8)

enum MSFont {
    static let amiri = "Amiri-Bold"
    static let plex500 = "IBMPlexSansArabic-Medium"
    static let plex600 = "IBMPlexSansArabic-SemiBold"
}

enum MSInk {
    /// A one-line text's ink about its line box's centre (y down: `top` < 0 above it), the ink's horizontal centre less
    /// the line's (`dx`), and its advance. SwiftUI's line box of these fonts is ascent + descent (no line gap), centred
    /// where the CSS line box is centred, so the board's line centres hold as they are.
    struct M { var top: CGFloat; var bottom: CGFloat; var dx: CGFloat; var adv: CGFloat; var a: CGFloat; var d: CGFloat }

    static func of(_ text: String, _ font: String, _ size: CGFloat) -> M {
        let f = CTFontCreateWithName(font as CFString, size, nil)
        let a = CTFontGetAscent(f), d = CTFontGetDescent(f)
        guard !text.isEmpty, size > 0 else { return M(top: 0, bottom: 0, dx: 0, adv: 0, a: a, d: d) }
        let key = NSAttributedString.Key(kCTFontAttributeName as String)
        let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [key: f]))
        let ink = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
        let adv = CGFloat(CTLineGetTypographicBounds(line, nil, nil, nil))
        guard ink.height > 0, ink.height.isFinite else { return M(top: 0, bottom: 0, dx: 0, adv: adv, a: a, d: d) }
        let base = (a - d) / 2           // the baseline below the line box's centre
        return M(top: base - ink.maxY, bottom: base - ink.minY, dx: ink.midX - adv / 2, adv: adv, a: a, d: d)
    }

    /// The board's size, smaller (to 60%) when the text is wider than `maxW` (another language's longer word).
    static func fit(_ text: String, _ font: String, _ size: CGFloat, _ maxW: CGFloat) -> CGFloat {
        let adv = of(text, font, size).adv
        guard adv > maxW, adv > 0 else { return size }
        return max(size * 0.6, size * maxW / adv)
    }

    /// A stack of lines (each its CSS line height and its ink about the line's centre), placed so the ink of the whole
    /// sits at `cy`: the lines' centres.
    static func stack(_ lines: [(lh: CGFloat, top: CGFloat, bottom: CGFloat)], cy: CGFloat) -> [CGFloat] {
        var y: CGFloat = 0, top = CGFloat.infinity, bottom = -CGFloat.infinity
        var centres: [CGFloat] = []
        for l in lines {
            let c = y + l.lh / 2
            centres.append(c)
            top = min(top, c + l.top)
            bottom = max(bottom, c + l.bottom)
            y += l.lh
        }
        guard top.isFinite, bottom.isFinite else { return centres }
        let shift = cy - (top + bottom) / 2
        return centres.map { $0 + shift }
    }
}

// MARK: - The texts

struct MSTextOp: Identifiable {
    enum Content { case plain(String), timer, after }
    enum Align { case start, center, end }
    var id: Int
    var content: Content
    var font: String
    var size: CGFloat
    var color: Color
    /// The centre of its box and of its line box, in the board's pixels.
    var cx: CGFloat
    var cy: CGFloat
    var w: CGFloat
    var align: Align
    var dir: LayoutDirection
    var tabular = false
    /// (ز) 5: the heading's name on the sky, by night in a cream-to-gold gradient, by day cream, each with a soft shadow.
    enum Ink { case plain, nameNight, nameDay }
    var ink: Ink = .plain
}

struct MSTextView: View {
    var op: MSTextOp
    var m: MSModel
    var s: CGFloat
    var live: Bool

    private var text: Text {
        switch op.content {
        case let .plain(t): return Text(verbatim: t)
        case .timer: return SunCountdown.timer(m.d, now: m.date, live: live)
        case .after: return SunCountdown.after(m.d, now: m.date, live: live)
        }
    }

    private var textAlign: TextAlignment { op.align == .start ? .leading : op.align == .end ? .trailing : .center }
    private var frameAlign: Alignment { op.align == .start ? .leading : op.align == .end ? .trailing : .center }

    var body: some View {
        shaded
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .multilineTextAlignment(textAlign)
            .frame(width: max(1, op.w * s), alignment: frameAlign)
            .environment(\.layoutDirection, op.dir)
            .environment(\.locale, MWDigits.locale(m.digits))
            .position(x: op.cx * s, y: op.cy * s)
    }

    private var styled: Text {
        // the name's gradient and cream come from foregroundStyle (a Text's own colour would win over it)
        let f = text.font(Font.custom(op.font, fixedSize: op.size * s))
        let t = op.ink == .plain ? f.foregroundColor(op.color) : f
        return op.tabular ? t.monospacedDigit() : t
    }

    /// The name's gradient and shadow (gen_rtl.py .nm.g: linear-gradient(180deg, #fff8e4 15%, #f1d391 85%) with
    /// drop-shadow(0 2px 6px rgba(5,10,30,.45)); .nm.d: #fffaf0 with drop-shadow(0 2px 5px rgba(20,40,90,.35))).
    @ViewBuilder private var shaded: some View {
        switch op.ink {
        case .plain:
            styled
        case .nameNight:
            styled.foregroundStyle(LinearGradient(stops: [Gradient.Stop(color: hx(0xfff8e4), location: 0.15), Gradient.Stop(color: hx(0xf1d391), location: 0.85)],
                                                  startPoint: .top, endPoint: .bottom))
                .shadow(color: Color(.sRGB, red: 5 / 255, green: 10 / 255, blue: 30 / 255, opacity: 0.45), radius: 3 * s, x: 0, y: 2 * s)
        case .nameDay:
            styled.foregroundStyle(hx(0xfffaf0))
                .shadow(color: Color(.sRGB, red: 20 / 255, green: 40 / 255, blue: 90 / 255, opacity: 0.35), radius: 2.5 * s, x: 0, y: 2 * s)
        }
    }
}

// MARK: - A board: its drawings and its texts

final class MSBuild {
    let m: MSModel
    let acc: Bool
    let W: CGFloat
    let H: CGFloat
    var art: [(MSPaint) -> Void] = []
    var texts: [MSTextOp] = []
    var frame: Color = MSC.frame
    var rosettes = false
    /// The occasion's ornament hangs in the sky's end corner (SunPathWidget.swift seasonInSky): no star behind it or against its foot.
    var hung: [SunDir.Rect] = []

    init(_ m: MSModel, _ size: MSSize, acc: Bool) {
        self.m = m
        self.acc = acc
        W = size.board.width
        H = size.board.height
    }

    func draw(_ f: @escaping (MSPaint) -> Void) { art.append(f) }

    func paint(_ p: MSPaint) { for f in art { f(p) } }

    func text(_ c: MSTextOp.Content, _ font: String, _ size: CGFloat, _ color: Color, cx: CGFloat, cy: CGFloat, w: CGFloat,
              align: MSTextOp.Align = .center, tabular: Bool = false, ink: MSTextOp.Ink = .plain) {
        texts.append(MSTextOp(id: texts.count, content: c, font: font, size: size, color: acc ? .white : color, cx: cx, cy: cy, w: w,
                              align: align, dir: m.dir, tabular: tabular, ink: acc ? .plain : ink))
    }

    var ltr: Bool { !m.rtl }

    /// A box whose start edge is `side` from the reading's start, `w` wide: its centre.
    func startBox(_ side: CGFloat, _ w: CGFloat) -> CGFloat { ltr ? side + w / 2 : W - side - w / 2 }

    /// One text centred by its ink in a frame (cx, cy, w): both axes.
    func centred(_ t: String, _ font: String, _ size: CGFloat, _ color: Color, cx: CGFloat, cy: CGFloat, w: CGFloat) {
        let sz = MSInk.fit(t, font, size, w - 8)
        let k = MSInk.of(t, font, sz)
        text(.plain(t), font, sz, color, cx: cx - k.dx, cy: cy - (k.top + k.bottom) / 2, w: w)
    }
}

// MARK: - The parts the looks share

enum MSParts {
    /// The heading (gen.mjs head(), gen.py head()): «الصلاة القادمة», and under it the prayer's name with the live
    /// «بعد ١:٥٠:٣٨» on its baseline, from the reading's start.
    static func head(_ b: MSBuild, _ pal: MSPal, top: CGFloat, side: CGFloat, big: CGFloat, cd: CGFloat, nameInk: MSTextOp.Ink = .plain) {
        let m = b.m, W = b.W
        b.text(.plain(m.label), MSFont.plex500, 20, pal.label, cx: b.startBox(side, W - 2 * side), cy: top + 10, w: W - 2 * side, align: .start)
        let (nameSize, nameW, start) = name(b, side: side, big: big)
        let n = MSInk.of(m.nextName, MSFont.amiri, nameSize)
        let nameCY = top + 28 + big / 2
        b.text(.plain(m.nextName), MSFont.amiri, nameSize, pal.name, cx: b.startBox(side - 2, nameW), cy: nameCY, w: nameW, align: .start, ink: nameInk)
        // «بعد …» on the name's baseline (CSS flex align-items: baseline)
        let c = MSInk.of(m.afterSample, MSFont.plex600, cd)
        let baseline = nameCY + (n.a - n.d) / 2
        let cdCY = baseline - (c.a - c.d) / 2
        let w = max(40, W - side - start)
        b.text(.after, MSFont.plex600, cd, pal.name, cx: b.startBox(start, w), cy: cdCY, w: w, align: .start, tabular: true)
    }

    /// The prayer's name in the heading: its size, its width, and where «بعد …» begins after it, from the reading's start.
    private static func name(_ b: MSBuild, side: CGFloat, big: CGFloat) -> (size: CGFloat, w: CGFloat, after: CGFloat) {
        let size = MSInk.fit(b.m.nextName, MSFont.amiri, big, (b.W - 2 * side) * 0.55)
        let w = MSInk.of(b.m.nextName, MSFont.amiri, size).adv + 2
        return (size, w, side - 2 + w + 14)
    }

    /// Where the heading's words end, from the reading's start: the label's line, and the name with «بعد …» as it reads now.
    static func headingEnd(_ b: MSBuild, _ geo: SunDir.Geom, cd: CGFloat) -> CGFloat {
        let side = CGFloat(geo.side), label = side + MSInk.of(b.m.label, MSFont.plex500, CGFloat(geo.label)).adv
        guard !geo.labelOnly else { return min(label, b.W - side) }
        return min(max(label, name(b, side: side, big: CGFloat(geo.big)).after + MSInk.of(b.m.afterSample, MSFont.plex600, cd).adv), b.W - side)
    }

    /// «الصلاة القادمة» alone (the small ones).
    static func label(_ b: MSBuild, _ pal: MSPal, top: CGFloat, side: CGFloat, size: CGFloat) {
        b.text(.plain(b.m.label), MSFont.plex500, size, pal.label, cx: b.startBox(side, b.W - 2 * side), cy: top + size / 2, w: b.W - 2 * side, align: .start)
    }

    /// The five cells (gen.py cells(), gen.mjs cells()): Fajr in the first on the reading's start side (SunDir.slot: the
    /// right in Arabic; gen_rtl.py cells_rtl); in each the name, the icon and the time, the next one in the golden
    /// mashrabiya. The five stacks share one ink line (corrected together).
    static func cells(_ b: MSBuild, _ pal: MSPal, x0: CGFloat, x1: CGFloat, y0: CGFloat, y1: CGFloat) {
        let m = b.m, cw = (x1 - x0) / 5, nxt = m.nxt
        let at = { (i: Int) -> CGFloat in CGFloat(SunDir.slot(i, rtl: m.rtl)) }
        let maxW = cw - 14
        let nameSizes = (0..<5).map { MSInk.fit(m.names[$0], MSFont.amiri, 22, maxW) }
        let timeSizes = (0..<5).map { MSInk.fit(m.clocks[$0], MSFont.amiri, 30, maxW) }
        let names = (0..<5).map { MSInk.of(m.names[$0], MSFont.amiri, nameSizes[$0]) }
        let times = (0..<5).map { MSInk.of(m.clocks[$0], MSFont.amiri, timeSizes[$0]) }
        let ic = (0..<5).map { MSArt.iconInk($0) }
        let rows: [(lh: CGFloat, top: CGFloat, bottom: CGFloat)] = [
            (26, names.map(\.top).min() ?? 0, names.map(\.bottom).max() ?? 0),
            (26, ic.map(\.top).min() ?? 0, ic.map(\.bottom).max() ?? 0),
            (32, times.map(\.top).min() ?? 0, times.map(\.bottom).max() ?? 0),
        ]
        let c = MSInk.stack(rows, cy: (y0 + y1) / 2)
        b.draw { p in
            MSArt.dblBox(p, x0, y0, x1, y1, pal.line)
            for k in 1..<5 { MSArt.vline(p, x0 + cw * CGFloat(k), y0 + 4, y1 - 4, pal.line) }
            MSArt.rectPlate(p, x0 + cw * at(nxt) + 4, y0 + 4, cw - 8, y1 - y0 - 8)
            for i in 0..<5 {
                let on = i == nxt
                MSArt.icon(p.moved(x0 + cw * (at(i) + 0.5), c[1]), i, on ? pal.nextIco : pal.ico, on ? .primary : .accent)
            }
        }
        for i in 0..<5 {
            let cx = x0 + cw * (at(i) + 0.5), on = i == nxt
            let col = on ? pal.nextText : pal.cellText
            b.text(.plain(m.names[i]), MSFont.amiri, nameSizes[i], col, cx: cx - names[i].dx, cy: c[0], w: cw - 8)
            b.text(.plain(m.clocks[i]), MSFont.amiri, timeSizes[i], col, cx: cx - times[i].dx, cy: c[2], w: cw - 8)
        }
    }

    /// The small ones' box (gen.mjs smallBox()): the golden cell (name, icon, time) at the reading's start, beside it
    /// «بعد» and the live countdown, in one double frame.
    static func smallBox(_ b: MSBuild, _ pal: MSPal, x0: CGFloat, x1: CGFloat, y0: CGFloat, y1: CGFloat) {
        let m = b.m, cellW: CGFloat = 136, ltr = b.ltr, nxt = m.nxt
        let xd = ltr ? x0 + cellW : x1 - cellW
        let (cx0, cx1) = ltr ? (x0, xd) : (xd, x1)
        let (dx0, dx1) = ltr ? (xd, x1) : (x0, xd)
        let mid = (y0 + y1) / 2
        let nameSize = MSInk.fit(m.nextName, MSFont.amiri, 28, cx1 - cx0 - 16)
        let timeSize = MSInk.fit(m.nextClock, MSFont.amiri, 34, cx1 - cx0 - 16)
        let n = MSInk.of(m.nextName, MSFont.amiri, nameSize), t = MSInk.of(m.nextClock, MSFont.amiri, timeSize)
        let ii = MSArt.iconInk(nxt)
        let c = MSInk.stack([(32, n.top, n.bottom), (30, ii.top * 1.2, ii.bottom * 1.2), (38, t.top, t.bottom)], cy: mid)
        let ccx = (cx0 + cx1) / 2
        b.draw { p in
            MSArt.dblBox(p, x0, y0, x1, y1, pal.line)
            MSArt.vline(p, xd, y0 + 4, y1 - 4, pal.line)
            MSArt.rectPlate(p, cx0 + 4, y0 + 4, cx1 - cx0 - 8, y1 - y0 - 8)
            MSArt.icon(p.moved(ccx, c[1], scale: 1.2), nxt, pal.nextIco, .primary)
        }
        b.text(.plain(m.nextName), MSFont.amiri, nameSize, pal.nextText, cx: ccx - n.dx, cy: c[0], w: cx1 - cx0 - 8)
        b.text(.plain(m.nextClock), MSFont.amiri, timeSize, pal.nextText, cx: ccx - t.dx, cy: c[2], w: cx1 - cx0 - 8)
        // «بعد» over the countdown, the pair centred by its ink
        let word = m.afterWord, sample = m.countdownSample, dcx = (dx0 + dx1) / 2
        let timerSize = MSInk.fit(sample, MSFont.plex600, 36, dx1 - dx0 - 16)
        let tk = MSInk.of(sample, MSFont.plex600, timerSize)
        if word.isEmpty {
            b.text(.timer, MSFont.plex600, timerSize, pal.cdTime, cx: dcx - tk.dx, cy: mid - (tk.top + tk.bottom) / 2, w: dx1 - dx0 - 8, tabular: true)
        } else {
            let wsz = MSInk.fit(word, MSFont.plex500, 22, dx1 - dx0 - 16)
            let wk = MSInk.of(word, MSFont.plex500, wsz)
            let cc = MSInk.stack([(28, wk.top, wk.bottom), (42, tk.top, tk.bottom)], cy: mid)
            b.text(.plain(word), MSFont.plex500, wsz, pal.cdLabel, cx: dcx - wk.dx, cy: cc[0], w: dx1 - dx0 - 8)
            b.text(.timer, MSFont.plex600, timerSize, pal.cdTime, cx: dcx - tk.dx, cy: cc[1], w: dx1 - dx0 - 8, tabular: true)
        }
    }

    /// The large ones' footer (gen.mjs footer()): the Hijri date (two thirds, at the reading's start) and the qibla
    /// (a third: the compass and its bearing), in a double frame or C's pointed one. With no place's bearing, the date
    /// alone across it.
    static func footer(_ b: MSBuild, _ pal: MSPal, x0: CGFloat, x1: CGFloat, y0: CGFloat, y1: CGFloat, pointed: Bool) {
        let m = b.m, ltr = b.ltr, qW: CGFloat = 220
        let qo = m.qibla
        let xd = ltr ? x1 - qW : x0 + qW
        let mid = (y0 + y1) / 2
        b.draw { p in
            if pointed {
                p.stroke(MSShape.cartouche(x0, x1, y0, y1, inset: 0), pal.line, 1.5)
                p.stroke(MSShape.cartouche(x0, x1, y0, y1, inset: 4), pal.line, 0.7, op: 0.7)
            } else {
                MSArt.dblBox(p, x0, y0, x1, y1, pal.line)
            }
            if qo != nil { MSArt.vline(p, xd, y0 + 10, y1 - 10, pal.line) }
        }
        let (hx0, hx1): (CGFloat, CGFloat) = qo == nil ? (x0 + 4, x1 - 4) : (ltr ? (x0 + 4, xd) : (xd, x1 - 4))
        b.centred(m.hijri, MSFont.amiri, m.rtl ? 27 : 24, pal.foot, cx: (hx0 + hx1) / 2, cy: mid, w: hx1 - hx0 - (pointed ? 24 : 8))
        guard let q = qo else { return }
        // the compass, 12 px, then «القبلة» over its bearing, the group centred in its third
        let (qx0, qx1) = ltr ? (xd, x1 - 4) : (x0 + 4, xd)
        let nameSize = MSInk.fit(q.name, MSFont.plex600, 24, qW - 80)
        let degSize = MSInk.fit(q.text, MSFont.plex500, 19, qW - 80)
        let nk = MSInk.of(q.name, MSFont.plex600, nameSize), dk = MSInk.of(q.text, MSFont.plex500, degSize)
        let textW = max(nk.adv, dk.adv)
        let groupW = 44 + 12 + textW
        let gx0 = (qx0 + qx1) / 2 - groupW / 2
        // the block of the two lines (30 + 24) and the compass (44) share a centre; the group's ink at the frame's middle
        let lines = MSInk.stack([(30, nk.top, nk.bottom), (24, dk.top, dk.bottom)], cy: 27)
        let inkTop = min(27 - 20.75, lines[0] + nk.top), inkBottom = max(27 + 20.75, lines[1] + dk.bottom)
        let shift = mid - (inkTop + inkBottom) / 2
        let iconCX = ltr ? gx0 + 22 : gx0 + groupW - 22
        let iconCY = 27 + shift
        b.draw { p in MSArt.qibla(p, iconCX, iconCY, 20, ring: pal.qring, needle: pal.qneedle, bearing: q.deg) }
        // the text block's start edge beside the compass
        let tStart = ltr ? gx0 + 56 : gx0 + groupW - 56
        let tcx = ltr ? tStart + textW / 2 : tStart - textW / 2
        b.text(.plain(q.name), MSFont.plex600, nameSize, pal.foot, cx: tcx, cy: lines[0] + shift, w: textW + 2, align: .start)
        b.text(.plain(q.text), MSFont.plex500, degSize, pal.foot, cx: tcx, cy: lines[1] + shift, w: textW + 2, align: .start, tabular: true)
    }
}

// MARK: - The three looks

enum MSLayouts {
    static func build(_ look: MSLook, _ size: MSSize, _ m: MSModel, acc: Bool, season: Bool = false) -> MSBuild {
        let b = MSBuild(m, size, acc: acc)
        if season { b.hung = [SunDir.Rect(x0: Double(b.ltr ? b.W - 112 : 36), y0: 0, x1: Double(b.ltr ? b.W - 36 : 112), y1: 112)] }
        switch look {
        case .lapis: lapis(b, size)
        case .gilded: gilded(b, size)
        case .shamsa: shamsa(b, size)
        }
        return b
    }

    /// A: lapis over paper, as the «هو الله» card (gen.py A, gen.mjs A).
    static func lapis(_ b: MSBuild, _ size: MSSize) {
        let m = b.m, acc = b.acc, night = m.night, W = b.W, ltr = b.ltr
        let pal = acc ? MSPal.one : MSPal.lapis(night)
        let geo = SunDir.geom("lapis", size.name, rtl: m.rtl), g = MSPath.g(.lapis, size, rtl: m.rtl)
        let (LAP, k, mk, hzPad): (CGFloat, CGFloat, CGFloat, CGFloat) = {
            switch size {
            case .small: return (180, 0.8, 0.85, 22)
            case .medium: return (208, 1, 1, 30)
            case .large: return (500, 1.15, 1.1, 30)
            }
        }()
        b.draw { p in
            if night {
                let list = size == .small ? MSStars.smallA : size == .medium ? MSStars.mediumA : MSStars.largeA
                let cr: (CGFloat, CGFloat, CGFloat) = size == .small ? (60, 58, 14) : size == .medium ? (150, 66, 19) : (150, 96, 20)
                MSArt.nightSky(p, geo, rtl: m.rtl, moon: (ltr ? W - cr.0 : cr.0, cr.1, cr.2), floor: LAP, n: size == .small ? 24 : size == .medium ? 55 : 90,
                               sparks: size == .small ? list.count : size == .medium ? 22 : 34, headingEnd: MSParts.headingEnd(b, geo, cd: size == .large ? 28 : 26), avoid: b.hung)
                MSArt.moonPic(p, ltr ? W - cr.0 : cr.0, cr.1, cr.2)
            } else {
                MSArt.warmth(p, W: W, y0: g.hz - 58 * k, y1: LAP)
            }
            p.stroke(MSShape.line(hzPad, g.hz, W - hzPad, g.hz), night ? hx(0xe8dcbc) : hx(0xfff8e6), 1, op: night ? 0.35 : 0.7)
            MSArt.arc(p, m, g, solid: pal.solid, dash: pal.dash)
            if !night { let q = MSArt.sunNow(m, g); MSArt.sunPic(p, q.x, q.y, k) }
            MSArt.markers(p, m, g, dot: pal.dot, ring: pal.ring, k: mk)
            MSArt.rule2(p, W, LAP, pal.rule, goldDiamond: !acc)
        }
        switch size {
        case .small:
            MSParts.smallBox(b, pal, x0: 20, x1: 320, y0: 194, y1: 318)
            MSParts.label(b, pal, top: 26, side: 30, size: 18)
        case .medium:
            MSParts.cells(b, pal, x0: 40, x1: 688, y0: 222, y1: 318)
            MSParts.head(b, pal, top: geo.top, side: geo.side, big: geo.big, cd: 26, nameInk: night ? .nameNight : .nameDay)
        case .large:
            MSParts.cells(b, pal, x0: 40, x1: 688, y0: 520, y1: 616)
            MSParts.footer(b, pal, x0: 40, x1: 688, y0: 638, y1: 724, pointed: false)
            MSParts.head(b, pal, top: geo.top, side: geo.side, big: geo.big, cd: 28, nameInk: night ? .nameNight : .nameDay)
        }
        b.frame = pal.frame
    }

    /// B: the whole widget an illuminated page (gen.py B, gen.mjs B).
    static func gilded(_ b: MSBuild, _ size: MSSize) {
        let m = b.m, acc = b.acc, night = m.night, W = b.W, H = b.H, ltr = b.ltr
        let pal = acc ? MSPal.one : MSPal.gilded(night, medium: size == .medium)
        let geo = SunDir.geom("gilded", size.name, rtl: m.rtl), g = MSPath.g(.gilded, size, rtl: m.rtl)
        let (k, mk, gx): (CGFloat, CGFloat, CGFloat) = {
            switch size {
            case .small: return (0.8, 0.85, 26)
            case .medium: return (1, 1, 36)
            case .large: return (1.15, 1.1, 36)
            }
        }()
        b.draw { p in
            if night {
                let list = size == .small ? MSStars.smallB : size == .medium ? MSStars.mediumB : MSStars.largeB
                let cr: (CGFloat, CGFloat, CGFloat) = size == .small ? (62, 60, 14) : size == .medium ? (152, 70, 19) : (152, 98, 20)
                MSArt.nightSky(p, geo, rtl: m.rtl, moon: (ltr ? W - cr.0 : cr.0, cr.1, cr.2), floor: g.hz, n: size == .small ? 24 : size == .medium ? 55 : 90,
                               sparks: size == .small ? list.count : size == .medium ? 22 : 34, headingEnd: MSParts.headingEnd(b, geo, cd: size == .large ? 28 : 26), avoid: b.hung)
                MSArt.moonPic(p, ltr ? W - cr.0 : cr.0, cr.1, cr.2)
            }
            MSArt.arc(p, m, g, solid: pal.solid, dash: pal.dash)
            p.stroke(MSShape.line(gx, g.hz, W - gx, g.hz), pal.rule, 1, op: 0.85)
            p.stroke(MSShape.line(gx, g.hz + 4, W - gx, g.hz + 4), pal.rule, 0.6, op: 0.6)
            if !night { let q = MSArt.sunNow(m, g); MSArt.sunPic(p, q.x, q.y, k) }
            MSArt.markers(p, m, g, dot: pal.dot, ring: pal.ring, k: mk)
            if size != .small {
                for (x, y) in [(30, 30), (W - 30, 30), (30, H - 30), (W - 30, H - 30)] as [(CGFloat, CGFloat)] { MSArt.rosette(p, x, y, pal.rule) }
            }
        }
        switch size {
        case .small:
            MSParts.smallBox(b, pal, x0: 22, x1: 318, y0: 184, y1: 316)
            MSParts.label(b, pal, top: 26, side: 34, size: 18)
        case .medium:
            MSParts.cells(b, pal, x0: 54, x1: 674, y0: 206, y1: 312)
            MSParts.head(b, pal, top: geo.top, side: geo.side, big: geo.big, cd: 26, nameInk: night ? .nameNight : .plain)
        case .large:
            MSParts.cells(b, pal, x0: 54, x1: 674, y0: 500, y1: 606)
            MSParts.footer(b, pal, x0: 54, x1: 674, y0: 628, y1: 716, pointed: false)
            MSParts.head(b, pal, top: geo.top, side: geo.side, big: geo.big, cd: 28, nameInk: night ? .nameNight : .plain)
        }
        b.frame = pal.frame
    }

    /// The medallion of C: its centre and its size (the picture; the inner paper disc is 0.48 of it).
    static func medal(_ size: MSSize) -> (cx: CGFloat, cy: CGFloat, s: CGFloat) {
        switch size {
        case .small: return (170, 206, 262)
        case .medium: return (570, 170, 300)
        case .large: return (560, 430, 320)
        }
    }

    /// C: the shamsa holds the next prayer (gen.py C, gen.mjs C_).
    static func shamsa(_ b: MSBuild, _ size: MSSize) {
        let m = b.m, acc = b.acc, night = m.night
        let pal = acc ? MSPal.one : MSPal.shamsa(night)
        let geo = SunDir.geom("shamsa", size.name, rtl: m.rtl), g = MSPath.g(.shamsa, size, rtl: m.rtl)
        let (k, mk, hz): (CGFloat, CGFloat, (CGFloat, CGFloat)) = {
            switch size {
            case .small: return (0.68, 0.7, (28, 312))
            case .medium: return (1, 1, (32, 392))
            case .large: return (1.1, 1.05, (32, 696))
            }
        }()
        let M = medal(size)
        b.draw { p in
            if night {
                let list = size == .small ? MSStars.smallC : size == .medium ? MSStars.mediumC : MSStars.largeC
                // (ز) 1: the crescent at the path's end side (the left from the right, the right from the left), clear of Fajr's ring
                let c0: (CGFloat, CGFloat, CGFloat) = size == .small ? (50, 34, 11) : size == .medium ? (92, 46, 14) : (150, 70, 18)
                let cr = (m.rtl ? c0.0 : g.x0 + g.x1 - c0.0, c0.1, c0.2)
                let medalBox = SunDir.Rect(x0: Double(M.cx - M.s / 2), y0: Double(M.cy - M.s / 2), x1: Double(M.cx + M.s / 2), y1: Double(M.cy + M.s / 2))
                MSArt.nightSky(p, geo, rtl: m.rtl, moon: (cr.0, cr.1, cr.2), floor: g.hz, n: size == .small ? 14 : size == .medium ? 30 : 60,
                               haze: false, avoid: [medalBox])
                MSArt.stars(p, list, mirror: nil, color: MSC.starInk, glow: !acc)
                MSArt.moonPic(p, cr.0, cr.1, cr.2)
            }
            MSArt.arc(p, m, g, solid: pal.solid, dash: pal.dash)
            p.stroke(MSShape.line(hz.0, g.hz, hz.1, g.hz), pal.rule, 1, op: 0.8)
            if !night { let q = MSArt.sunNow(m, g); MSArt.sunPic(p, q.x, q.y, k) }
            MSArt.markers(p, m, g, dot: pal.dot, ring: pal.ring, k: mk)
            if acc {
                // no picture in the tinted and clear modes: the medallion drawn as its rings
                p.stroke(MSShape.circle(M.cx, M.cy, M.s * 0.42), .white, 1.6)
                p.stroke(MSShape.circle(M.cx, M.cy, M.s * 0.36), .white, 0.8, op: 0.7)
                p.stroke(MSShape.circle(M.cx, M.cy, M.s * 0.24), .white, 1.4)
            }
        }
        if size != .small { rows(b, pal, size) }
        if size == .large {
            MSParts.footer(b, pal, x0: 40, x1: 688, y0: 636, y1: 722, pointed: true)
        }
        // the next prayer and «بعد …» in the medallion's paper disc, centred by their ink
        let d = M.s * 0.48
        let (ns, nlh, cs, clh): (CGFloat, CGFloat, CGFloat, CGFloat) = size == .small ? (38, 46, 18, 26) : size == .medium ? (40, 46, 18, 26) : (46, 54, 20, 28)
        let nameSize = MSInk.fit(m.nextName, MSFont.amiri, ns, d - 16)
        let cdSize = MSInk.fit(m.afterSample, MSFont.plex600, cs, d - 12)
        let n = MSInk.of(m.nextName, MSFont.amiri, nameSize), c = MSInk.of(m.afterSample, MSFont.plex600, cdSize)
        let cc = MSInk.stack([(nlh, n.top, n.bottom), (clh, c.top, c.bottom)], cy: M.cy)
        b.text(.plain(m.nextName), MSFont.amiri, nameSize, MSC.navy, cx: M.cx - n.dx, cy: cc[0], w: d)
        b.text(.after, MSFont.plex600, cdSize, MSC.medalCount, cx: M.cx - c.dx, cy: cc[1], w: d, tabular: true)
        b.frame = pal.frame
    }

    /// C's list: each prayer's name at the reading's start and its time at the end, a dotted gold line between, and the
    /// next one in the golden cartouche.
    static func rows(_ b: MSBuild, _ pal: MSPal, _ size: MSSize) {
        let m = b.m, ltr = b.ltr, large = size == .large
        let rh: CGFloat = large ? 64 : 44, top0: CGFloat = large ? 270 : 100
        let left: CGFloat = large ? 58 : 52, right: CGFloat = large ? 380 : 376
        let nameSize0: CGFloat = large ? 27 : 24, timeSize0: CGFloat = large ? 29 : 26
        let pad: CGFloat = large ? 4 : 2
        for i in 0..<5 {
            let y = top0 + rh * CGFloat(i), on = i == m.nxt
            let col = on ? pal.nextText : pal.cellText
            let cy = y + rh / 2
            b.draw { p in
                if on {
                    let shape = large
                        ? MSShape.rowCartouche(left: 58, right: 380, tipL: 34, tipR: 404, y0: y + pad, y1: y + rh - pad)
                        : MSShape.rowCartouche(left: 54, right: 370, tipL: 34, tipR: 390, y0: y + pad, y1: y + rh - pad)
                    MSArt.plate(p, shape, edge: shape, edgeWidth: 1.5)
                } else {
                    let (a, z, ly): (CGFloat, CGFloat, CGFloat) = large ? (164, 290, y + rh / 2 + 6) : (118, 300, y + 27)
                    p.stroke(MSShape.line(a, ly, z, ly), pal.line, 1.6, dash: [0.1, 7], round: true)
                }
            }
            let name = m.names[i], time = m.clocks[i]
            let ns = MSInk.fit(name, MSFont.amiri, nameSize0, 130), ts = MSInk.fit(time, MSFont.amiri, timeSize0, 110)
            let nk = MSInk.of(name, MSFont.amiri, ns), tk = MSInk.of(time, MSFont.amiri, ts)
            let nw = nk.adv + 2, tw = tk.adv + 2
            // the name at the reading's start edge (right in Arabic), the time at the other
            let nameCX = ltr ? left + nw / 2 : right - nw / 2
            let timeCX = ltr ? right - tw / 2 : left + tw / 2
            b.text(.plain(name), MSFont.amiri, ns, col, cx: nameCX, cy: cy - (nk.top + nk.bottom) / 2, w: nw)
            b.text(.plain(time), MSFont.amiri, ts, col, cx: timeCX, cy: cy - (tk.top + tk.bottom) / 2, w: tw)
        }
    }
}

// MARK: - The ground: the container background (gone in the tinted and clear modes and in StandBy)

struct MSGround: View {
    var look: MSLook
    var size: MSSize
    var night: Bool
    @Environment(\.mwImages) private var images

    var body: some View {
        GeometryReader { geo in
            let board = size.board
            let s = Board.scale(geo.size, board: board)
            let ox = (geo.size.width - board.width * s) / 2, oy = (geo.size.height - board.height * s) / 2
            ZStack(alignment: .topLeading) {
                switch look {
                case .lapis:
                    let lap: CGFloat = size == .small ? 180 : size == .medium ? 208 : 500
                    let split = oy + lap * s
                    VStack(spacing: 0) {
                        lapis(s, w: geo.size.width, h: split, light: night ? .nightA(lap) : .dayA)
                        paper(s, w: geo.size.width, h: max(0, geo.size.height - split), tint: night)
                    }
                case .gilded, .shamsa:
                    if night {
                        lapis(s, w: geo.size.width, h: geo.size.height, light: look == .gilded ? .nightB : .nightC(size))
                    } else {
                        paper(s, w: geo.size.width, h: geo.size.height, tint: false)
                    }
                }
                if look == .shamsa {
                    let M = MSLayouts.medal(size)
                    images.image("ms-medal")
                        .resizable()
                        .interpolation(.high)
                        .frame(width: M.s * s, height: M.s * s)
                        .offset(x: ox + (M.cx - M.s / 2) * s, y: oy + (M.cy - M.s / 2) * s)
                }
            }
            .frame(width: geo.size.width, height: geo.size.height, alignment: .topLeading)
            .environment(\.layoutDirection, .leftToRight)
        }
    }

    enum Light { case dayA, nightA(CGFloat), nightB, nightC(MSSize) }

    /// The approved lapis (sky.png, the same picture as the boards' lapis.png), tiled from the top left at the board's
    /// 1121 px as the boards' CSS, with the boards' light over it.
    private func lapis(_ s: CGFloat, w: CGFloat, h: CGFloat, light: Light) -> some View {
        ZStack(alignment: .topLeading) {
            hx(0x16306a)
            tiled("sky", tile: CGSize(width: 1121 * s, height: 253 * s), w: w, h: h)
            Canvas { ctx, sz in
                let p = MSPaint(ctx: ctx, pass: .full)
                let all = Path(CGRect(origin: .zero, size: sz))
                let W = size.board.width
                switch light {
                case .dayA:
                    ctx.fill(all, with: .linearGradient(Gradient(colors: [Color(.sRGB, red: 96 / 255, green: 140 / 255, blue: 212 / 255, opacity: 0.62),
                                                                          Color(.sRGB, red: 160 / 255, green: 192 / 255, blue: 234 / 255, opacity: 0.42)]),
                                                        startPoint: .zero, endPoint: CGPoint(x: 0, y: sz.height)))
                case let .nightA(lap):
                    // radial-gradient(ellipse W·0.72 × max(260, lap·0.6) at 25% 15%)
                    let rx = (size == .medium ? 520 : W * 0.72) * s, ry = (size == .medium ? 260 : max(260, lap * 0.6)) * s
                    // the medium as the reference (gen_rtl.py: the ellipse at 22% 18%, to rgba(4,9,28,.42))
                    dusk(p, all, center: CGPoint(x: sz.width * (size == .medium ? 0.22 : 0.25), y: sz.height * (size == .medium ? 0.18 : 0.15)),
                         rx: rx, ry: ry, a: size == .medium ? 0.30 : 0.28, b: size == .medium ? 0.42 : 0.38)
                case .nightB:
                    let rx = (size == .medium ? 560 : W * 0.77) * s, ry = (size == .medium ? 300 : size.board.height * 0.6) * s
                    dusk(p, all, center: CGPoint(x: sz.width * 0.30, y: sz.height * 0.20), rx: rx, ry: ry, a: 0.25, b: 0.40)
                case let .nightC(z):
                    let (rx, ry, cx, cy): (CGFloat, CGFloat, CGFloat, CGFloat) = z == .small ? (W * 0.72, size.board.height * 0.7, 0.5, 0.6)
                        : z == .medium ? (520, 320, 0.78, 0.5) : (W * 0.72, size.board.height * 0.7, 0.78, 0.55)
                    dusk(p, all, center: CGPoint(x: sz.width * cx, y: sz.height * cy), rx: rx * s, ry: ry * s, a: 0.30, b: 0.42)
                }
            }
        }
        .frame(width: w, height: h)
        .clipped()
    }

    /// rgba(80,110,190,a) at the centre to rgba(4,9,28,b) at the ellipse's edge and beyond.
    private func dusk(_ p: MSPaint, _ all: Path, center: CGPoint, rx: CGFloat, ry: CGFloat, a: Double, b: Double) {
        p.ellipseGlow(all, center: center, rx: rx, ry: ry,
                      stops: [Gradient.Stop(color: Color(.sRGB, red: 80 / 255, green: 110 / 255, blue: 190 / 255, opacity: a), location: 0),
                              Gradient.Stop(color: Color(.sRGB, red: 4 / 255, green: 9 / 255, blue: 28 / 255, opacity: b), location: 1)])
    }

    /// The approved paper (paper.png, 600 px), tiled at the board's 600 px; at night a breath of dusk over it (A).
    private func paper(_ s: CGFloat, w: CGFloat, h: CGFloat, tint: Bool) -> some View {
        ZStack(alignment: .topLeading) {
            hx(0xefe6d2)
            tiled("paper", tile: CGSize(width: 600 * s, height: 600 * s), w: w, h: h)
            if tint { Color(.sRGB, red: 30 / 255, green: 34 / 255, blue: 60 / 255, opacity: 0.07) }
        }
        .frame(width: w, height: h)
        .clipped()
    }

    /// One picture tiled by the renderer from the top left (MWTile), as CSS `background-size` repeats it; a renderer's
    /// own pictures (mwImages) laid tile by tile.
    @ViewBuilder private func tiled(_ name: String, tile: CGSize, w: CGFloat, h: CGFloat) -> some View {
        let tw = max(tile.width, 1), th = max(tile.height, 1)
        let cols = max(1, Int(ceil(w / tw))), rows = max(1, Int(ceil(h / th)))
        if images.named[name] == nil, let one = MWTile.image(name, tile: CGSize(width: tw, height: th)) {
            one.resizable(resizingMode: .tile)
                .frame(width: CGFloat(cols) * tw, height: CGFloat(rows) * th, alignment: .topLeading)
                .frame(width: w, height: h, alignment: .topLeading)
                .clipped()
        } else {
            ZStack(alignment: .topLeading) {
                ForEach(0..<rows, id: \.self) { r in
                    ForEach(0..<cols, id: \.self) { c in
                        images.image(name).resizable().frame(width: tw, height: th).offset(x: CGFloat(c) * tw, y: CGFloat(r) * th)
                    }
                }
            }
            .frame(width: w, height: h, alignment: .topLeading)
            .clipped()
        }
    }
}

// MARK: - The widget's face

struct ManuscriptSunView: View {
    var look: MSLook
    var size: MSSize
    var m: MSModel
    @Environment(\.mwLiveTimers) private var live
    @Environment(\.mwFullColor) private var fullColor
    @Environment(\.mwShowsBackground) private var showsBackground
    @Environment(\.mwImages) private var images
    @Environment(\.mwSeason) private var season

    var body: some View {
        // one ink where the system draws the ground: the tinted and clear modes, and StandBy (no container background)
        let plain = !fullColor || !showsBackground
        let b = MSLayouts.build(look, size, m, acc: plain, season: season != nil && !plain)
        GeometryReader { geo in
            let board = size.board
            let s = Board.scale(geo.size, board: board)
            ZStack {
                ZStack(alignment: .topLeading) {
                    if plain {
                        Canvas { ctx, _ in b.paint(MSPaint(ctx: scaled(ctx, s), pass: .accent)) }.mwAccentable()
                        Canvas { ctx, _ in b.paint(MSPaint(ctx: scaled(ctx, s), pass: .primary)) }
                    } else {
                        Canvas { ctx, _ in b.paint(MSPaint(ctx: scaled(ctx, s), pass: .full, pics: images)) }
                    }
                    ForEach(b.texts) { op in MSTextView(op: op, m: m, s: s, live: live) }
                }
                .frame(width: board.width * s, height: board.height * s)
                // the double frame of the boards (7 and 12.5 px in), concentric with the widget's own corner
                ZStack {
                    ContainerRelativeShape().inset(by: 7 * s).stroke(plain ? Color.white : b.frame, lineWidth: 1.8 * s)
                    ContainerRelativeShape().inset(by: 12.5 * s).stroke(plain ? Color.white : b.frame, lineWidth: 0.8 * s).opacity(0.75)
                }
                .mwAccentable(plain)
                .accessibilityHidden(true)
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
        .environment(\.layoutDirection, .leftToRight)
        .accessibilityElement(children: .combine)
    }

    private func scaled(_ ctx: GraphicsContext, _ s: CGFloat) -> GraphicsContext {
        var c = ctx
        c.scaleBy(x: s, y: s)
        return c
    }
}

// MARK: - The night boards' stars (x, y, r, opacity), as the boards drew them (gen.py's and gen.mjs's seeded draws)

enum MSStars {
    typealias Star = (CGFloat, CGFloat, CGFloat, Double)
    static let mediumA: [Star] = [(244.2, 46.5, 3, 0.55), (308.4, 62.4, 6.5, 0.7), (64.2, 119.5, 3.5, 0.9), (146.9, 122.4, 3.5, 0.7), (90.3, 145.3, 6.5, 0.55), (269.9, 63.7, 3.5, 0.9), (228.2, 107.1, 4, 0.9), (329.2, 127.2, 3, 0.55), (372.1, 49.0, 4, 0.55), (262.1, 107.4, 5, 0.55), (346.4, 136.9, 3, 0.9), (501.0, 133.9, 5, 0.7), (265.7, 127.5, 5, 0.55), (212.9, 44.1, 5, 0.9), (213.3, 93.1, 4, 0.9), (353.8, 123.7, 4, 0.7)]
    static let mediumB: [Star] = [(331.6, 120.8, 5, 0.7), (369.3, 125.7, 3.5, 0.9), (347.5, 130.5, 3.5, 0.55), (327.7, 45.5, 6.5, 0.9), (455.4, 127.2, 5, 0.7), (468.7, 130.8, 3.5, 0.9), (34.2, 115.1, 3, 0.55), (44.5, 103.5, 5, 0.9), (701.1, 171.2, 4, 0.7), (44.2, 121.4, 3, 0.7), (97.3, 72.4, 3, 0.55), (294.2, 33.1, 3.5, 0.9), (207.4, 35.7, 4, 0.55), (679.6, 156.4, 3, 0.55), (144.8, 120.7, 5, 0.9)]
    static let mediumC: [Star] = [(258.2, 72.9, 6.5, 0.55), (340.0, 75.4, 3.5, 0.9), (43.5, 29.6, 4, 0.7), (350.5, 46.2, 3, 0.9), (177.5, 31.5, 5, 0.55), (310.5, 23.3, 6.5, 0.9), (191.3, 27.8, 3, 0.55), (314.9, 89.0, 3.5, 0.55), (132.8, 89.1, 6.5, 0.9)]
    static let smallA: [Star] = [(25.5, 28.3, 6.5, 0.9), (176.3, 74.3, 4, 0.55), (98.3, 40.9, 5, 0.7), (108.8, 91.7, 3.5, 0.9), (185.9, 103.3, 5, 0.9), (147.9, 22.7, 3, 0.9), (131.2, 77.2, 4, 0.9), (119.9, 67.7, 3, 0.55), (292.3, 63.2, 3, 0.7)]
    static let largeA: [Star] = [(32.0, 47.9, 6.5, 0.9), (341.0, 128.0, 4, 0.9), (199.3, 90.2, 5, 0.7), (129.2, 150.9, 4, 0.9), (313.2, 29.1, 3, 0.9), (644.9, 165.1, 3, 0.7), (253.0, 39.6, 5, 0.9), (374.9, 167.6, 5, 0.7), (236.4, 126.6, 3, 0.55), (140.2, 21.4, 3, 0.55), (406.6, 151.7, 4, 0.9), (78.4, 133.5, 6.5, 0.9), (285.0, 152.9, 3, 0.9), (239.8, 136.8, 3, 0.9), (428.1, 142.4, 6.5, 0.7), (93.2, 149.1, 4, 0.7), (95.1, 57.1, 6.5, 0.55), (424.7, 138.0, 5, 0.9), (631.2, 146.9, 6.5, 0.7), (243.2, 62.6, 3, 0.9), (495.5, 136.0, 4, 0.55), (275.9, 45.1, 6.5, 0.55)]
    static let smallB: [Star] = [(173.4, 77.2, 5, 0.7), (273.8, 78.1, 3, 0.7), (201.9, 68.6, 4, 0.9), (146.3, 92.4, 5, 0.55), (139.2, 60.7, 4, 0.55), (198.7, 82.3, 4, 0.9), (260.4, 103.0, 3.5, 0.7), (96.5, 26.1, 5, 0.9)]
    static let largeB: [Star] = [(293.2, 167.8, 4, 0.55), (195.1, 42.0, 5, 0.9), (225.8, 77.4, 5, 0.7), (285.6, 30.0, 3, 0.9), (341.0, 158.3, 3, 0.9), (109.3, 164.7, 3.5, 0.9), (29.8, 365.2, 3.5, 0.7), (108.0, 51.3, 5, 0.7), (373.6, 60.5, 4, 0.7), (685.0, 154.6, 6.5, 0.7), (72.5, 132.4, 5, 0.7), (512.3, 143.4, 3, 0.7), (283.0, 91.0, 6.5, 0.9), (67.3, 53.2, 6.5, 0.7), (58.4, 86.0, 4, 0.7), (58.4, 43.9, 4, 0.55), (305.4, 152.6, 4, 0.7), (687.2, 136.4, 4, 0.55), (489.1, 144.3, 4, 0.7), (25.9, 71.2, 3, 0.9)]
    static let smallC: [Star] = [(226.2, 47.4, 3.5, 0.7), (47.2, 40.5, 5, 0.7), (290.1, 26.7, 5, 0.9), (217.5, 18.5, 4, 0.55), (287.4, 28.9, 5, 0.9)]
    static let largeC: [Star] = [(639.8, 58.8, 5, 0.9), (473.2, 20.5, 4, 0.55), (633.7, 69.3, 5, 0.9), (196.4, 21.4, 5, 0.55), (209.4, 39.9, 4, 0.9), (465.4, 42.9, 5, 0.7), (438.4, 19.4, 6.5, 0.7), (590.9, 67.6, 6.5, 0.55), (76.2, 32.2, 5, 0.7), (672.6, 68.8, 4, 0.9), (391.3, 37.6, 3.5, 0.7), (545.5, 42.7, 3, 0.55), (304.5, 35.4, 3.5, 0.9), (530.0, 36.2, 5, 0.9), (435.9, 37.8, 3.5, 0.7), (545.4, 27.3, 6.5, 0.55)]
}
