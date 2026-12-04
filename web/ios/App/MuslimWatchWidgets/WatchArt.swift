import CoreText
import SwiftUI

// The approved watch screens drawn (add-on 0072-add282 § «الاعتماد النهائي»): the app's sky (sky.png with SkyLight and
// SkyStarField/SkyStarShape from Shared/SkyArt.swift), the sun's path (SunPathArt), the shamsa (ShamsaMedal) and the
// paper (PaperGround), every colour, size and place from the boards' generator (premium.py, build2.py) in its board units
// (WatchSun), scaled to the screen. The watch app and its complications compile this same file.

// MARK: - The generator's colours

enum WA {
    static func hex(_ v: UInt32, _ a: Double = 1) -> Color { SkyArt.hex(v, a) }
    static let lapis = hex(0x13306b)
    static let starGold = hex(0xd4ad5e)
    static let starHeart = hex(0xf4e3b5)
    static let countdown = hex(0xf1d391)
    static let gold2 = hex(0xe2c27c)
    static let gold = hex(0xc9a04e)
    static let paper = hex(0xf3ead6)
    static let nameInk = hex(0xf6efdc)
    static let paperBase = hex(0xf1e6cc)
    static let paperInk = hex(0x13306b)
    static let goldInk = hex(0x7a5b22)
    static let shadow = hex(0x060e28, 0.55)
    // The low wrist (§ ٣): white and greys on black, never gold.
    static let aodName = hex(0xe8e8e8)
    static let aodCount = hex(0xcfcfcf)
    static let aodLine = hex(0x8f8f8f)
    static let aodMark = hex(0x7a7a7a)
    static let aodSun = hex(0xf2f2f2)

    static let amiriBold = "Amiri-Bold"
    static let amiri = "Amiri-Regular"
    static let hafs = "KFGQPCHAFSUthmanicScript-Regula"
}

/// The pictures: the watch's asset catalog, or (on the Mac renderer) files given by name.
struct WatchPictures {
    var named: [String: Image] = [:]
    func image(_ name: String) -> Image { named[name] ?? Image(name) }
}

private struct WatchPicturesKey: EnvironmentKey { static let defaultValue = WatchPictures() }
private struct WatchLiveKey: EnvironmentKey { static let defaultValue = true }
private struct WatchQuietKey: EnvironmentKey { static let defaultValue = false }

extension EnvironmentValues {
    var watchPictures: WatchPictures {
        get { self[WatchPicturesKey.self] }
        set { self[WatchPicturesKey.self] = newValue }
    }
    /// False on the Mac renderer: the countdown as still text.
    var watchLive: Bool {
        get { self[WatchLiveKey.self] }
        set { self[WatchLiveKey.self] = newValue }
    }
    /// The low wrist forced (the simulator's pictures and the Mac); otherwise the system's isLuminanceReduced.
    var watchQuiet: Bool {
        get { self[WatchQuietKey.self] }
        set { self[WatchQuietKey.self] = newValue }
    }
}

// MARK: - Ink

/// A line set in its box and moved so its drawn ink sits in the box's middle (CLAUDE.md §8), in any font by name.
struct InkLine: View {
    var text: String
    var font: String
    var size: CGFloat
    var box: CGFloat
    var color: Color
    var sample: String? = nil
    var content: Text? = nil

    var body: some View {
        let ct = CTFontCreateWithName(font as CFString, size, nil)
        let g = InkCentre.gaps(sample ?? text, font: ct)
        (content ?? Text(verbatim: text))
            .font(Font.custom(font, fixedSize: size))
            .foregroundColor(color)
            .lineLimit(1)
            .minimumScaleFactor(0.5)
            .fixedSize(horizontal: false, vertical: true)
            .offset(y: InkCentre.dy(first: g, last: g))
            .frame(height: box)
    }
}

extension WT {
    /// The PostScript name of Plex at a weight (WatchTheme.swift).
    static func plexName(_ w: Weight) -> String { name(w) }
}

// MARK: - Grounds

/// The sky: the lapis and sky.png at the board's size (CSS: 620 board units wide, repeated), drawn in tiles.
struct SkyTexture: View {
    var k: CGFloat
    @Environment(\.watchPictures) private var pictures

    var body: some View {
        Canvas { ctx, size in
            ctx.fill(Path(CGRect(origin: .zero, size: size)), with: .color(WA.lapis))
            let img = ctx.resolve(pictures.image("sky"))
            let w = 620 * k, h = w * 253 / 1121
            guard w > 1, h > 1 else { return }
            var y: CGFloat = 0
            while y < size.height {
                var x: CGFloat = 0
                while x < size.width {
                    ctx.draw(img, in: CGRect(x: x, y: y, width: w, height: h))
                    x += w
                }
                y += h
            }
        }
    }
}

/// The paper: #f1e6cc and paper.png at 300 board units (premium.py .paper), with the light of the hour (plight).
struct PaperGround: View {
    var k: CGFloat
    var state: String
    @Environment(\.watchPictures) private var pictures

    var body: some View {
        ZStack {
            Canvas { ctx, size in
                ctx.fill(Path(CGRect(origin: .zero, size: size)), with: .color(WA.paperBase))
                let img = ctx.resolve(pictures.image("paper"))
                let w = 300 * k
                guard w > 1 else { return }
                var y: CGFloat = 0
                while y < size.height {
                    var x: CGFloat = 0
                    while x < size.width {
                        ctx.draw(img, in: CGRect(x: x, y: y, width: w, height: w))
                        x += w
                    }
                    y += w
                }
            }
            light
        }
    }

    @ViewBuilder private var light: some View {
        switch state {
        case "fajr":
            LinearGradient(stops: [.init(color: WA.hex(0x96aade, 0.36), location: 0), .init(color: WA.hex(0x96aade, 0), location: 0.62)],
                           startPoint: .bottom, endPoint: .top).blendMode(.multiply)
        case "morning":
            ZStack {
                RadialGradient(colors: [WA.hex(0xfff0cd, 0.8), WA.hex(0xfff0cd, 0)], center: UnitPoint(x: 0.12, y: 0.16), startRadius: 0, endRadius: 260 * k)
                    .blendMode(.screen)
                RadialGradient(colors: [WA.hex(0xc4b08c, 0.25), WA.hex(0xc4b08c, 0)], center: UnitPoint(x: 1, y: 1), startRadius: 0, endRadius: 300 * k)
                    .blendMode(.multiply)
            }
        case "asr":
            RadialGradient(colors: [WA.hex(0xeca050, 0.42), WA.hex(0xeca050, 0)], center: UnitPoint(x: 0.94, y: 0.88), startRadius: 0, endRadius: 300 * k)
                .blendMode(.multiply)
        case "maghrib":
            RadialGradient(stops: [.init(color: WA.hex(0xd6624a, 0.42), location: 0), .init(color: WA.hex(0x96508c, 0.18), location: 0.55),
                                   .init(color: WA.hex(0x96508c, 0), location: 1)],
                           center: UnitPoint(x: 1, y: 1), startRadius: 0, endRadius: 340 * k)
                .blendMode(.multiply)
        default:
            Color.clear
        }
    }
}

/// The sky of a screen: the picture, the light of the hour (SkyLight, the east on the left as the day's arc), and the
/// app's stars where nothing else is, at the light's strength; each star breathes a little unless the wrist is down or
/// motion is reduced.
struct SkyGround: View {
    var k: CGFloat
    var state: String
    var clear: [CGRect]
    var seed: UInt32
    var starOpacity: Double
    var twinkle: Double? = nil

    var body: some View {
        ZStack {
            SkyTexture(k: k)
            SkyLight(state: state, s: WatchSun.starScale * k)
                .environment(\.layoutDirection, .leftToRight)
            BoardStars(k: k, clear: clear, seed: seed, opacity: starOpacity, twinkle: twinkle)
        }
        .compositingGroup()
    }
}

/// The app's stars (SkyStarField, SkyStarShape) placed in the board's box and drawn with the board's halo
/// (stars.py svg: a glow of 1.6 r, the gold, the heart).
struct BoardStars: View {
    var k: CGFloat
    var clear: [CGRect]
    var seed: UInt32
    var opacity: Double
    var twinkle: Double? = nil
    /// The box in board units (nil: the screen's 328 × 402, centred), and the stars' scale in it (stars.py `s`).
    var box: CGSize? = nil
    var s: CGFloat = WatchSun.starScale

    var body: some View {
        Canvas { ctx, size in
            let b = box ?? WatchSun.board
            let oy = box == nil ? (size.height - b.height * k) / 2 : 0
            ctx.translateBy(x: 0, y: oy)
            ctx.scaleBy(x: k, y: k)
            let places = clear.map { SkyClear(x: $0.minX / b.width, y: $0.minY / b.height, w: $0.width / b.width, h: $0.height / b.height) }
            let stars = SkyStarField.place(b, s: s, clear: places, seed: seed)
            for (i, st) in stars.enumerated() {
                var c = ctx
                c.opacity = opacity * WatchStarArt.breath(i, twinkle)
                WatchStarArt.draw(st, in: &c, gold: WA.starGold, heart: WA.starHeart, glow: true)
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

enum WatchStarArt {
    /// One star as the board draws it: the halo (#f4e3b5 at .35 to nothing, 1.6 r), the app's eight-rayed shape, its heart.
    static func draw(_ st: SkyStarField.Star, in c: inout GraphicsContext, gold: Color, heart: Color, glow: Bool) {
        if glow {
            let g = Gradient(colors: [WA.hex(0xf4e3b5, 0.35), WA.hex(0xf4e3b5, 0)])
            c.fill(Path(ellipseIn: CGRect(x: st.x - st.r * 1.6, y: st.y - st.r * 1.6, width: st.r * 3.2, height: st.r * 3.2)),
                   with: .radialGradient(g, center: CGPoint(x: st.x, y: st.y), startRadius: 0, endRadius: st.r * 1.6))
        }
        let r = CGRect(x: 0, y: 0, width: 1, height: 1)
        c.fill(SkyStarShape(stars: [st]).path(in: r), with: .color(gold))
        c.fill(SkyStarShape(stars: [st], heart: true).path(in: r), with: .color(heart))
    }

    /// A very light breath (§ ١: «ميض خفيف جدًا»): between .82 and 1 of the star's strength, each star at its own pace.
    static func breath(_ i: Int, _ t: Double?) -> Double {
        guard let t else { return 1 }
        let period = 3.2 + Double((i * 37) % 23) / 10
        let phase = Double((i * 53) % 97) / 97 * 2 * .pi
        return 0.82 + 0.18 * (0.5 + 0.5 * sin(2 * .pi * t / period + phase))
    }
}

// MARK: - The sun's path (§ ١)

/// What the sun's path draws at a moment.
struct SunScene: Equatable {
    var state: String
    var sunT: Double?
    var moonT: Double?
    var moonAge: Double
    var next: String?
    var stage: WatchSun.Stage
    var passed: Set<String>
    var quiet: Bool
}

/// The art under the text, in the board's layer order (§ ١): stars at the light's strength (in SkyGround), the
/// horizon's glow, the arc, the sun or the moon, the dunes, the times' stars; the low wrist draws lines alone.
struct SunPathArt: View {
    var scene: SunScene
    var k: CGFloat

    var body: some View {
        Canvas { ctx, size in
            let oy = (size.height - WatchSun.board.height * k) / 2
            ctx.translateBy(x: 0, y: oy)
            ctx.scaleBy(x: k, y: k)
            draw(&ctx)
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    static func gradient(_ g: WatchSun.Glow) -> Gradient {
        switch g {
        case .high: return Gradient(colors: [WA.hex(0xfff3d2, 0.55), WA.hex(0xfff3d2, 0)])
        case .mid: return Gradient(colors: [WA.hex(0xffd48a, 0.55), WA.hex(0xffd48a, 0)])
        case .low: return Gradient(stops: [.init(color: WA.hex(0xff9a5c, 0.65), location: 0), .init(color: WA.hex(0xc85a7a, 0.22), location: 0.55),
                                           .init(color: WA.hex(0xc85a7a, 0), location: 1)])
        case .dawn: return Gradient(stops: [.init(color: WA.hex(0xe6edff, 0.55), location: 0), .init(color: WA.hex(0x9fb2e8, 0.16), location: 0.6),
                                            .init(color: WA.hex(0x9fb2e8, 0), location: 1)])
        }
    }

    static let arcGradient = Gradient(stops: [.init(color: WA.hex(0xdfe6f5), location: 0), .init(color: WA.hex(0xf1d391), location: 0.5),
                                              .init(color: WA.hex(0xf2a35e), location: 1)])

    static func segPath(_ t0: Double, _ t1: Double) -> Path {
        let s = WatchSun.segment(t0, t1)
        var p = Path()
        p.move(to: s.from)
        p.addQuadCurve(to: s.to, control: s.control)
        return p
    }

    static let back: Path = {
        var p = Path()
        p.move(to: CGPoint(x: 0, y: 332))
        p.addCurve(to: CGPoint(x: 112, y: 328), control1: CGPoint(x: 34, y: 330), control2: CGPoint(x: 70, y: 324))
        p.addCurve(to: CGPoint(x: 250, y: 326), control1: CGPoint(x: 160, y: 333), control2: CGPoint(x: 204, y: 322))
        p.addCurve(to: CGPoint(x: 328, y: 327), control1: CGPoint(x: 276, y: 328), control2: CGPoint(x: 300, y: 331))
        return p
    }()

    static let front: Path = {
        var p = Path()
        p.move(to: CGPoint(x: 0, y: 356))
        p.addCurve(to: CGPoint(x: 160, y: 352), control1: CGPoint(x: 52, y: 346), control2: CGPoint(x: 104, y: 360))
        p.addCurve(to: CGPoint(x: 328, y: 348), control1: CGPoint(x: 214, y: 344), control2: CGPoint(x: 262, y: 358))
        p.addLine(to: CGPoint(x: 328, y: 402))
        p.addLine(to: CGPoint(x: 0, y: 402))
        p.closeSubpath()
        return p
    }()

    private func draw(_ ctx: inout GraphicsContext) {
        let q = scene.quiet
        let white = Color.white
        let arcShade: GraphicsContext.Shading = q ? .color(white) : .linearGradient(Self.arcGradient, startPoint: CGPoint(x: 40, y: 0), endPoint: CGPoint(x: 288, y: 0))
        // the horizon's glow (not on the low wrist)
        let glow = WatchSun.glow(state: scene.state, sunT: scene.sunT)
        if !q, let g = glow {
            var c = ctx
            c.opacity = g.opacity
            c.translateBy(x: g.x, y: 334)
            c.scaleBy(x: 1, y: 62.0 / 170)
            c.fill(Path(ellipseIn: CGRect(x: -170, y: -170, width: 340, height: 340)),
                   with: .radialGradient(Self.gradient(g.kind), center: .zero, startRadius: 0, endRadius: 170))
        }
        // the arc
        let dotted = StrokeStyle(lineWidth: 2.2, lineCap: .round, dash: [0.5, 7])
        let tn = scene.next.flatMap(WatchSun.arcT)
        if let t = scene.sunT {
            var c = ctx
            c.opacity = q ? 0.55 : 0.95
            c.stroke(Self.segPath(0, t), with: arcShade, style: StrokeStyle(lineWidth: q ? 1.6 : 3, lineCap: .round))
            var d = ctx
            d.opacity = q ? 0.3 : 0.5
            d.stroke(Self.segPath(t, 1), with: arcShade, style: dotted)
            if scene.stage >= .soon, let tn, tn > t {
                if q {
                    ctx.stroke(Self.segPath(t, tn), with: .color(white), style: StrokeStyle(lineWidth: 2, lineCap: .round))
                } else {
                    ctx.stroke(Self.segPath(t, tn), with: .color(WA.hex(0xf1d391, 0.22)), style: StrokeStyle(lineWidth: 10, lineCap: .round))
                    ctx.stroke(Self.segPath(t, tn), with: .color(WA.hex(0xfff0c4)), style: StrokeStyle(lineWidth: 3, lineCap: .round))
                }
            }
        } else {
            var c = ctx
            c.opacity = q ? 0.3 : 0.42
            c.stroke(Self.segPath(0, 1), with: arcShade, style: dotted)
        }
        if !q {
            // the sun (only between sunrise and maghrib) or tonight's moon
            if let t = scene.sunT { sun(&ctx, WatchSun.point(t), glow?.kind ?? .high) }
            if scene.sunT == nil, scene.state == "night", let mt = scene.moonT { moon(&ctx, WatchSun.point(mt), 13) }
            // the dunes
            ctx.fill(Self.back.closedToGround(), with: .linearGradient(Gradient(colors: [WA.hex(0x172a60), WA.hex(0x0b1638)]),
                                                                      startPoint: CGPoint(x: 0, y: 322), endPoint: CGPoint(x: 0, y: 402)))
            ctx.stroke(Self.back, with: .linearGradient(Gradient(stops: [.init(color: WA.hex(0xe2c27c, 0), location: 0), .init(color: WA.hex(0xe2c27c, 0.6), location: 0.5),
                                                                         .init(color: WA.hex(0xe2c27c, 0), location: 1)]),
                                                        startPoint: .zero, endPoint: CGPoint(x: 328, y: 0)), lineWidth: 1.3)
            ctx.fill(Self.front, with: .linearGradient(Gradient(colors: [WA.hex(0x0e1c46), WA.hex(0x060d26)]),
                                                      startPoint: CGPoint(x: 0, y: 344), endPoint: CGPoint(x: 0, y: 402)))
        } else {
            var line = Path()
            line.move(to: CGPoint(x: 20, y: 330))
            line.addLine(to: CGPoint(x: 308, y: 330))
            var c = ctx
            c.opacity = 0.22
            c.stroke(line, with: .color(white), lineWidth: 1)
            if let t = scene.sunT {
                let p = WatchSun.point(t)
                ctx.stroke(Path(ellipseIn: CGRect(x: p.x - 7, y: p.y - 7, width: 14, height: 14)), with: .color(WA.aodSun), lineWidth: 1.6)
            }
        }
        // the times' stars
        for key in ["fajr", "dhuhr", "asr", "maghrib", "isha"] where key != scene.next {
            guard let p = WatchSun.mark(key) else { continue }
            if q {
                ctx.fill(Path(ellipseIn: CGRect(x: p.x - 2.2, y: p.y - 2.2, width: 4.4, height: 4.4)), with: .color(WA.aodMark))
            } else {
                var c = ctx
                c.opacity = scene.passed.contains(key) ? 0.5 : 0.9
                WatchStarArt.draw(.init(x: p.x, y: p.y, r: 5.2), in: &c, gold: WA.starGold, heart: WA.starHeart, glow: false)
            }
        }
        if let key = scene.next, let p = WatchSun.mark(key) {
            let r = WatchSun.nextStarRadius(scene.stage)
            if q {
                var c = ctx
                c.opacity = 0.8
                WatchStarArt.draw(.init(x: p.x, y: p.y, r: r * 0.8), in: &c, gold: WA.aodSun, heart: white, glow: false)
            } else {
                if scene.stage >= .near {
                    let g = Gradient(colors: [WA.hex(0xf4e3b5, 0.35), WA.hex(0xf4e3b5, 0)])
                    let rr = (r * 2.6).rounded()
                    ctx.fill(Path(ellipseIn: CGRect(x: p.x - rr, y: p.y - rr, width: 2 * rr, height: 2 * rr)),
                             with: .radialGradient(g, center: p, startRadius: 0, endRadius: rr))
                }
                WatchStarArt.draw(.init(x: p.x, y: p.y, r: r), in: &ctx, gold: WA.countdown, heart: white, glow: true)
            }
        }
        // stage 3: the great star behind the name
        if scene.stage == .now, !q {
            var c = ctx
            c.opacity = 0.15
            WatchStarArt.draw(.init(x: 164, y: 112, r: 150), in: &c, gold: WA.countdown, heart: WA.starHeart, glow: false)
        }
    }

    private func sun(_ ctx: inout GraphicsContext, _ p: CGPoint, _ g: WatchSun.Glow) {
        ctx.fill(Path(ellipseIn: CGRect(x: p.x - 64, y: p.y - 64, width: 128, height: 128)),
                 with: .radialGradient(Self.gradient(g), center: p, startRadius: 0, endRadius: 64))
        var c = ctx
        c.opacity = 0.32
        WatchStarArt.draw(.init(x: p.x, y: p.y, r: 30), in: &c, gold: WA.hex(0xfff0c4), heart: .white, glow: false)
        var ring = ctx
        ring.opacity = 0.28
        ring.stroke(Path(ellipseIn: CGRect(x: p.x - 19, y: p.y - 19, width: 38, height: 38)), with: .color(WA.hex(0xfff2c9)), lineWidth: 1)
        let core = Gradient(stops: [.init(color: .white, location: 0), .init(color: WA.hex(0xfff2c9), location: 0.55), .init(color: WA.hex(0xffd57e), location: 1)])
        ctx.fill(Path(ellipseIn: CGRect(x: p.x - 12.5, y: p.y - 12.5, width: 25, height: 25)),
                 with: .radialGradient(core, center: p, startRadius: 0, endRadius: 12.5))
    }

    /// Tonight's moon (premium.py moon2): its halo, the whole disc faint, and the lit part by the phase.
    private func moon(_ ctx: inout GraphicsContext, _ p: CGPoint, _ R: CGFloat) {
        let halo = R * 2.8
        ctx.fill(Path(ellipseIn: CGRect(x: p.x - halo, y: p.y - halo, width: 2 * halo, height: 2 * halo)),
                 with: .radialGradient(Gradient(colors: [WA.hex(0xf4e3b5, 0.45), WA.hex(0xf4e3b5, 0)]), center: p, startRadius: 0, endRadius: halo))
        ctx.fill(Path(ellipseIn: CGRect(x: p.x - R, y: p.y - R, width: 2 * R, height: 2 * R)), with: .color(WA.hex(0xf4e3b5, 0.13)))
        ctx.fill(Self.moonLit(p, R, scene.moonAge), with: .color(WA.hex(0xf7ecd2)))
    }

    /// The lit part: the half disc on the lit side and the terminator's half ellipse (rx = R·|1 − 2f|), bulging into the
    /// lit half for a crescent and out of it past half.
    static func moonLit(_ p: CGPoint, _ R: CGFloat, _ age: Double) -> Path {
        let (f, waning) = WatchSun.moonPhase(age)
        let rx = R * CGFloat(abs(1 - 2 * f))
        let lit: CGFloat = waning ? -1 : 1
        let term: CGFloat = f < 0.5 ? lit : -lit
        var path = Path()
        let n = 48
        for i in 0...n {
            let a = -Double.pi / 2 + Double.pi * Double(i) / Double(n)
            let pt = CGPoint(x: p.x + lit * R * CGFloat(cos(a)), y: p.y + R * CGFloat(sin(a)))
            if i == 0 { path.move(to: pt) } else { path.addLine(to: pt) }
        }
        for i in 0...n {
            let a = Double.pi / 2 - Double.pi * Double(i) / Double(n)
            path.addLine(to: CGPoint(x: p.x + term * rx * CGFloat(cos(a)), y: p.y + R * CGFloat(sin(a))))
        }
        path.closeSubpath()
        return path
    }
}

private extension Path {
    /// The back dune's line closed down to the board's foot.
    func closedToGround() -> Path {
        var p = self
        p.addLine(to: CGPoint(x: 328, y: 402))
        p.addLine(to: CGPoint(x: 0, y: 402))
        p.closeSubpath()
        return p
    }
}

/// The screen's edge in the approach (premium.py EDGE): a glow from stage 1, a 2-point gold frame with a glow at
/// stage 2, a 3-point one at stage 3; on the low wrist a white 2-point frame from stage 2 (§ ٣).
struct ApproachEdge: View {
    var stage: WatchSun.Stage
    var quiet: Bool
    var k: CGFloat
    var corner: CGFloat

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: corner, style: .continuous)
        ZStack {
            if quiet {
                if stage >= .near { shape.strokeBorder(Color.white.opacity(0.7), lineWidth: 2) }
            } else {
                switch stage {
                case .normal: EmptyView()
                case .soon: InnerGlow(shape: shape, color: WA.hex(0xf1d391, 0.32), blur: 26 * k, spread: 3 * k)
                case .near:
                    InnerGlow(shape: shape, color: WA.hex(0xf1d391, 0.5), blur: 36 * k, spread: 8 * k)
                    shape.strokeBorder(WA.hex(0xf1d391, 0.9), lineWidth: 2)
                case .now:
                    InnerGlow(shape: shape, color: WA.hex(0xf1d391, 0.62), blur: 54 * k, spread: 12 * k)
                    shape.strokeBorder(WA.countdown, lineWidth: 3)
                }
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// CSS's inset box-shadow 0 0 blur spread: a band of the colour along the inside of the edge, blurred, kept inside.
struct InnerGlow<S: InsettableShape>: View {
    var shape: S
    var color: Color
    var blur: CGFloat
    var spread: CGFloat

    var body: some View {
        shape.strokeBorder(color, lineWidth: max(1, 2 * spread))
            .blur(radius: blur / 2)
            .clipShape(shape)
    }
}

// MARK: - The shamsa (§ ٤)

/// The shamsa as the Approach board draws it (premium.py medal3): the medallion cut from its blue (medallion-cut),
/// fading before the circle's edge so nothing is cut; a gold ring round the paper that fills with the part of the
/// prayer's time gone by, thicker and brighter as the adhan nears; a warm heart at 10 minutes; at the adhan a lapis
/// heart with eight stars round it. Tinted (the watch's one-colour faces): the same shapes in greys, nothing by colour.
struct ShamsaMedal<Inside: View>: View {
    /// The picture's side (D); the visible circle is `visible` (S = D / 1.18 in a complication), nil on a screen.
    var d: CGFloat
    var visible: CGFloat?
    var stage: WatchSun.Stage
    var done: Double
    var tint: Bool
    var rim: Bool = true
    var inside: Inside
    @Environment(\.watchPictures) private var pictures

    init(d: CGFloat, visible: CGFloat?, stage: WatchSun.Stage, done: Double, tint: Bool, rim: Bool = true, @ViewBuilder inside: () -> Inside) {
        self.d = d
        self.visible = visible
        self.stage = stage
        self.done = done
        self.tint = tint
        self.rim = rim
        self.inside = inside()
    }

    var r: CGFloat { 0.215 * d }
    var w: CGFloat { d * [0.012, 0.022, 0.034, 0.034][stage.rawValue] }
    var ringColor: Color {
        if tint { return stage == .now ? WA.hex(0x2a2a2a) : WA.hex(0x4a4a4a) }
        return [WA.hex(0xc9a04e), WA.hex(0xb8862f), WA.hex(0xa06c1c), WA.hex(0xc9a04e)][stage.rawValue]
    }

    /// The CSS filters of the picture by stage (brightness, then saturation; tinted: grey, then brightness).
    var matrix: ColorMatrix {
        let b: Double = [1, 1.12, 1.22, 1.25][stage.rawValue]
        let s: Double = [1, 1.2, 1.3, 1.3][stage.rawValue]
        if tint { return ColorMatrix.brightness(b).times(.brightness(1.1)).times(.saturation(0)) }
        return ColorMatrix.saturation(s).times(.brightness(b))
    }

    var body: some View {
        let c = d / 2
        let frac = stage == .now ? 0.999 : min(max(done, 0), 1)
        ZStack {
            Canvas { ctx, size in
                ctx.addFilter(.colorMatrix(matrix))
                ctx.draw(ctx.resolve(pictures.image("medallion-cut")), in: CGRect(origin: .zero, size: size))
            }
            .frame(width: d, height: d)
            .mask {
                if let s = visible {
                    RadialGradient(stops: [.init(color: .black, location: 0), .init(color: .black, location: 0.78 * (s / 2) / (d / 2)),
                                           .init(color: .clear, location: (s / 2) / (d / 2))],
                                   center: .center, startRadius: 0, endRadius: d / 2)
                } else {
                    Rectangle()
                }
            }
            if stage == .near, !tint {
                Circle().fill(RadialGradient(colors: [WA.hex(0xf0ba5a, 0.42), WA.hex(0xf0ba5a, 0)], center: .center, startRadius: 0, endRadius: r * 1.1))
                    .frame(width: d, height: d)
                    .blendMode(.multiply)
            }
            Canvas { ctx, _ in
                let ring = Path(ellipseIn: CGRect(x: c - r, y: c - r, width: 2 * r, height: 2 * r))
                ctx.stroke(ring, with: .color(tint ? WA.hex(0x505050, 0.25) : WA.hex(0xa77f33, 0.3)), lineWidth: w)
                var arc = Path()
                arc.addArc(center: CGPoint(x: c, y: c), radius: r, startAngle: .degrees(-90), endAngle: .degrees(-90 + 360 * frac), clockwise: false)
                ctx.stroke(arc, with: .color(ringColor), style: StrokeStyle(lineWidth: w, lineCap: .round))
                let a1 = -Double.pi / 2 + 2 * .pi * frac
                if stage == .now {
                    let core = r - w / 2 - 1
                    ctx.fill(Path(ellipseIn: CGRect(x: c - core, y: c - core, width: 2 * core, height: 2 * core)), with: .color(tint ? WA.hex(0x262626) : WA.lapis))
                    for i in 0..<8 {
                        let a = Double(i) * .pi / 4 - .pi / 2
                        let rr = r + d * 0.065
                        let st = SkyStarField.Star(x: c + rr * CGFloat(cos(a)), y: c + rr * CGFloat(sin(a)), r: d * 0.02)
                        WatchStarArt.draw(st, in: &ctx, gold: tint ? WA.hex(0xe6e6e6) : WA.countdown, heart: .white, glow: false)
                    }
                } else if stage >= .soon {
                    let p = CGPoint(x: c + r * CGFloat(cos(a1)), y: c + r * CGFloat(sin(a1)))
                    let dr = w * 1.25
                    let dot = Path(ellipseIn: CGRect(x: p.x - dr, y: p.y - dr, width: 2 * dr, height: 2 * dr))
                    ctx.fill(dot, with: .color(tint ? WA.hex(0xf0f0f0) : WA.hex(0xfff4cf)))
                    ctx.stroke(dot, with: .color(ringColor), lineWidth: 1)
                }
            }
            .frame(width: d, height: d)
            inside
            if rim, let s = visible, stage >= .soon { rimView(s) }
        }
        .frame(width: d, height: d)
        .accessibilityHidden(true)
    }

    @ViewBuilder private func rimView(_ s: CGFloat) -> some View {
        let col: UInt32 = tint ? 0xffffff : 0xf1d391
        let circle = Circle()
        ZStack {
            switch stage {
            case .soon:
                circle.strokeBorder(WA.hex(col, 0.7), lineWidth: 2)
            case .near:
                InnerGlow(shape: circle, color: WA.hex(col, 0.55), blur: s * 0.08, spread: 0)
                circle.strokeBorder(WA.hex(col, 0.95), lineWidth: max(2, s * 0.016))
            default:
                InnerGlow(shape: circle, color: WA.hex(col, 0.6), blur: s * 0.1, spread: 0)
                circle.strokeBorder(WA.hex(col, 1), lineWidth: max(3, s * 0.022))
            }
        }
        .frame(width: s, height: s)
    }
}

extension ColorMatrix {
    /// CSS brightness(b): each channel times b.
    static func brightness(_ b: Double) -> ColorMatrix {
        var m = ColorMatrix()
        m.r1 = Float(b); m.g2 = Float(b); m.b3 = Float(b)
        return m
    }

    /// CSS saturate(s) (the filter effects' matrix; s = 0 is grayscale(1)).
    static func saturation(_ s: Double) -> ColorMatrix {
        let s = Float(s)
        var m = ColorMatrix()
        m.r1 = 0.213 + 0.787 * s; m.r2 = 0.715 - 0.715 * s; m.r3 = 0.072 - 0.072 * s
        m.g1 = 0.213 - 0.213 * s; m.g2 = 0.715 + 0.285 * s; m.g3 = 0.072 - 0.072 * s
        m.b1 = 0.213 - 0.213 * s; m.b2 = 0.715 - 0.715 * s; m.b3 = 0.072 + 0.928 * s
        return m
    }

    /// self after `first` (CSS applies the filters left to right: `first` is the earlier one).
    func times(_ first: ColorMatrix) -> ColorMatrix {
        let a = [[r1, r2, r3, r4], [g1, g2, g3, g4], [b1, b2, b3, b4], [a1, a2, a3, a4]]
        let b = [[first.r1, first.r2, first.r3, first.r4], [first.g1, first.g2, first.g3, first.g4],
                 [first.b1, first.b2, first.b3, first.b4], [first.a1, first.a2, first.a3, first.a4]]
        let o5 = [r5, g5, b5, a5], f5 = [first.r5, first.g5, first.b5, first.a5]
        var c = [[Float]](repeating: [Float](repeating: 0, count: 4), count: 4)
        var c5 = [Float](repeating: 0, count: 4)
        for i in 0..<4 {
            for j in 0..<4 { c[i][j] = (0..<4).reduce(0) { $0 + a[i][$1] * b[$1][j] } }
            c5[i] = (0..<4).reduce(o5[i]) { $0 + a[i][$1] * f5[$1] }
        }
        var m = ColorMatrix()
        m.r1 = c[0][0]; m.r2 = c[0][1]; m.r3 = c[0][2]; m.r4 = c[0][3]; m.r5 = c5[0]
        m.g1 = c[1][0]; m.g2 = c[1][1]; m.g3 = c[1][2]; m.g4 = c[1][3]; m.g5 = c5[1]
        m.b1 = c[2][0]; m.b2 = c[2][1]; m.b3 = c[2][2]; m.b4 = c[2][3]; m.b5 = c5[2]
        m.a1 = c[3][0]; m.a2 = c[3][1]; m.a3 = c[3][2]; m.a4 = c[3][3]; m.a5 = c5[3]
        return m
    }
}

// MARK: - The name in the shamsa (Names2 namemed)

/// The medallion with the day's name in its paper (premium.py namemed: Amiri bold, the lapis ink, nudged down 0.12 of
/// its size on the board, here centred by its ink).
struct NameMedal: View {
    var d: CGFloat
    var name: String
    var size: CGFloat
    var tint = false
    @Environment(\.watchPictures) private var pictures

    var body: some View {
        ZStack {
            if tint {
                Canvas { ctx, sz in
                    ctx.addFilter(.colorMatrix(ColorMatrix.brightness(1.1).times(.saturation(0))))
                    ctx.draw(ctx.resolve(pictures.image("medallion-cut")), in: CGRect(origin: .zero, size: sz))
                }
            } else {
                pictures.image("medallion-cut").resizable().interpolation(.high)
            }
            let words = name.split(separator: " ").count
            InkLine(text: name, font: WA.amiriBold, size: words > 1 ? size * 0.75 : size, box: d * 0.36,
                    color: tint ? WA.hex(0x1f2a3d) : WA.paperInk)
                .frame(width: d * 0.36)
                .environment(\.layoutDirection, .rightToLeft)
        }
        .frame(width: d, height: d)
    }
}
