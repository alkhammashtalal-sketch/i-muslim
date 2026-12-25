import SwiftUI

// The sky's art shared by the iPhone's widgets (MuslimWidgets) and the Apple Watch (MuslimWatch, MuslimWatchWidgets;
// add-on 0072-add282): the stars' places and shape (SkyStarField, SkyStarShape; moved here unchanged from Theme.swift)
// and the light of the hour over the painting's sky (SkyLight; moved here unchanged from NameViews.swift), so the watch
// draws the app's own stars and light, not a copy. Pure SwiftUI: every target, and the Mac renderers, compile this file.

enum SkyArt {
    /// A colour from its hex value in sRGB: the same numbers as Theme.swift's Color(hex:alpha:), here so the watch,
    /// which has no Theme.swift, draws the same colours.
    static func hex(_ v: UInt32, _ a: Double = 1) -> Color {
        Color(.sRGB, red: Double((v >> 16) & 0xff) / 255, green: Double((v >> 8) & 0xff) / 255, blue: Double(v & 0xff) / 255, opacity: a)
    }
}

/// A place the stars keep out of, in the box's unit square: x from the reading's start (mirrored right to left).
struct SkyClear {
    var x: CGFloat
    var y: CGFloat
    var w: CGFloat
    var h: CGFloat
    var oval = false

    static func rect(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> SkyClear { SkyClear(x: x, y: y, w: w, h: h) }
    static func oval(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> SkyClear { SkyClear(x: x, y: y, w: w, h: h, oval: true) }

    /// Whether a star at (px, py) of radius r, in a box of `size`, touches this place (with `pad` round it).
    func hits(_ px: CGFloat, _ py: CGFloat, _ r: CGFloat, _ size: CGSize, pad: CGFloat) -> Bool {
        let x0 = x * size.width, y0 = y * size.height, x1 = (x + w) * size.width, y1 = (y + h) * size.height
        if oval {
            let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
            let rx = (x1 - x0) / 2 + r + pad, ry = (y1 - y0) / 2 + r + pad
            let dx = (px - cx) / rx, dy = (py - cy) / ry
            return dx * dx + dy * dy < 1
        }
        return px > x0 - r - pad && px < x1 + r + pad && py > y0 - r - pad && py < y1 + r + pad
    }
}

/// The stars' places, the same on every platform for the same box (web/src/v2/daily/names/sky-stars.ts and
/// WidgetPainter.java SkyStars carry the same steps): a seeded mulberry32, then darts thrown into the box and kept when
/// they are whole inside it (12 pt in from its edge, past the inner frame at 6), clear of the text and of each other.
/// Sparse and of mixed sizes, as the date card's sky: about one star for every 2,600 pt² at the board's scale.
enum SkyStarField {
    struct Star { var x: CGFloat; var y: CGFloat; var r: CGFloat }

    /// Radii in board points and how often each comes: most small, a few larger.
    static let sizes: [(CGFloat, Double)] = [(3.2, 0.4), (4.2, 0.75), (5.2, 0.93), (6.4, 1.0)]
    /// The heart's radius over the star's, one number on the three platforms (worker/test/sky-stars-0072.test.ts): 0.12,
    /// inside the waist (0.15), so the star reads gold as the date card's, not cream (add-on 0072-add55).
    static let heartRatio: CGFloat = 0.12

    static func place(_ size: CGSize, s: CGFloat, clear: [SkyClear], seed: UInt32) -> [Star] {
        var a: UInt32 = seed &* 0x9E3779B9 &+ 0x6D2B79F5
        func next() -> Double {
            a = a &+ 0x6D2B79F5
            var t = a
            t = (t ^ (t >> 15)) &* (t | 1)
            t ^= t &+ ((t ^ (t >> 7)) &* (t | 61))
            return Double(t ^ (t >> 14)) / 4294967296
        }
        let w = size.width, h = size.height
        guard w > 0, h > 0, s > 0 else { return [] }
        let margin = 12 * s
        let target = min(40, max(1, Int((w * h / (2600 * s * s)).rounded())))
        var stars: [Star] = []
        for _ in 0..<(target * 60) {
            if stars.count >= target { break }
            let u = next()
            let r = (sizes.first { u < $0.1 }?.0 ?? 3.2) * s
            let px = margin + r + CGFloat(next()) * max(0, w - 2 * (margin + r))
            let py = margin + r + CGFloat(next()) * max(0, h - 2 * (margin + r))
            if w - 2 * (margin + r) <= 0 || h - 2 * (margin + r) <= 0 { continue }
            if clear.contains(where: { $0.hits(px, py, r, size, pad: 3 * s) }) { continue }
            if stars.contains(where: { hypot($0.x - px, $0.y - py) < 26 * s + $0.r + r }) { continue }
            stars.append(Star(x: px, y: py, r: r))
        }
        return stars
    }
}

/// One star of the date card: eight sharp rays, the four on the axes a little the longer, on a full waist (with the
/// four between half as long a small star was seen as a «+»; 24 December 2026), with a light at the heart.
struct SkyStarShape: Shape {
    var stars: [SkyStarField.Star]
    var heart = false

    func path(in rect: CGRect) -> Path {
        var p = Path()
        for st in stars {
            if heart {
                let k = st.r * SkyStarField.heartRatio
                p.addEllipse(in: CGRect(x: st.x - k, y: st.y - k, width: 2 * k, height: 2 * k))
                continue
            }
            for i in 0..<16 {
                let angle = Double(i) * .pi / 8 - .pi / 2
                let len: CGFloat = i % 4 == 0 ? st.r : (i % 2 == 0 ? st.r * 0.72 : st.r * 0.24)
                let pt = CGPoint(x: st.x + len * CGFloat(cos(angle)), y: st.y + len * CGFloat(sin(angle)))
                if i == 0 { p.move(to: pt) } else { p.addLine(to: pt) }
            }
            p.closeSubpath()
        }
        return p
    }
}

// MARK: - The sky's light (add-on 0071-add16), over the painting's sky

struct SkyLight: View {
    var state: String
    var s: CGFloat
    @Environment(\.layoutDirection) private var direction

    var body: some View {
        // The east is the reading's start: right in Arabic, left otherwise.
        let east: CGFloat = direction == .rightToLeft ? 1 : 0
        let west: CGFloat = 1 - east
        ZStack {
            switch state {
            case "fajr":
                // A pearl band across the horizon, the night above it.
                LinearGradient(stops: [.init(color: Color(red: 222 / 255, green: 228 / 255, blue: 244 / 255).opacity(0.42), location: 0),
                                       .init(color: Color(red: 205 / 255, green: 214 / 255, blue: 240 / 255).opacity(0.16), location: 0.35),
                                       .init(color: .clear, location: 0.6)],
                               startPoint: .bottom, endPoint: .top)
                    .blendMode(.screen)
            case "morning":
                RadialGradient(colors: [Color(red: 246 / 255, green: 212 / 255, blue: 150 / 255).opacity(0.38), .clear],
                               center: UnitPoint(x: east * 0.8 + 0.1, y: 0.3), startRadius: 0, endRadius: 220 * s)
                    .blendMode(.screen)
                Color(red: 66 / 255, green: 96 / 255, blue: 204 / 255).opacity(0.14).blendMode(.screen)
            case "dhuhr":
                Color(red: 66 / 255, green: 96 / 255, blue: 204 / 255).opacity(0.26).blendMode(.screen)
                RadialGradient(colors: [Color(red: 248 / 255, green: 226 / 255, blue: 170 / 255).opacity(0.2), .clear],
                               center: UnitPoint(x: 0.5, y: 0), startRadius: 0, endRadius: 180 * s)
                    .blendMode(.screen)
            case "asr":
                RadialGradient(colors: [Color(red: 240 / 255, green: 176 / 255, blue: 100 / 255).opacity(0.42), .clear],
                               center: UnitPoint(x: west * 0.85 + 0.075, y: 0.78), startRadius: 0, endRadius: 200 * s)
                    .blendMode(.screen)
                Color(red: 66 / 255, green: 96 / 255, blue: 204 / 255).opacity(0.08).blendMode(.screen)
            case "maghrib":
                RadialGradient(colors: [Color(red: 232 / 255, green: 104 / 255, blue: 64 / 255).opacity(0.55),
                                        Color(red: 150 / 255, green: 70 / 255, blue: 140 / 255).opacity(0.18), .clear],
                               center: UnitPoint(x: west, y: 0.95), startRadius: 0, endRadius: 230 * s)
                    .blendMode(.screen)
                LinearGradient(colors: [SkyArt.hex(0x0a1640, 0.35), .clear],
                               startPoint: UnitPoint(x: east, y: 0), endPoint: UnitPoint(x: west, y: 0.6))
            default:
                // The night: the field deepened from the zenith.
                LinearGradient(colors: [SkyArt.hex(0x0a1640, 0.42), SkyArt.hex(0x0a1640, 0.1)], startPoint: .top, endPoint: .bottom)
            }
        }
        .allowsHitTesting(false)
    }
}
