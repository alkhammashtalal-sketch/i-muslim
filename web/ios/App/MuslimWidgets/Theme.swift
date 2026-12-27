import CoreText
import SwiftUI
#if os(iOS)
import WidgetKit
#endif

// The widgets' look (reply 0046), from out/design-v2/widgets/widgets.html: its colours, fonts, frames and backgrounds.
// The board draws a 179-pt small widget; every size here is that board's number times `s`, the real widget's size over
// the board's. Pure SwiftUI so the same views render on macOS for the screenshots.

// MARK: - Colours

extension Color {
    init(hex: UInt32, alpha: Double = 1) {
        self.init(.sRGB,
                  red: Double((hex >> 16) & 0xff) / 255,
                  green: Double((hex >> 8) & 0xff) / 255,
                  blue: Double(hex & 0xff) / 255,
                  opacity: alpha)
    }
}

enum MW {
    static let lapis = Color(hex: 0x13306b)
    static let ink = Color(hex: 0x1b3466)
    static let gold = Color(hex: 0xc9a04e)
    static let gold2 = Color(hex: 0xe2c27c)
    static let goldDark = Color(hex: 0x94712c)
    static let paper = Color(hex: 0xf3ead6)
    static let muted = Color(hex: 0x6b5a45)
    static let paperBase = Color(hex: 0xf1e6cc)
    static let skyMid = Color(hex: 0x163a7c)
    static let countdown = Color(hex: 0xf1d391)
    static let discMonth = Color(hex: 0x5d4a2c)
    static let discYear = Color(hex: 0x6b5636)
    static let rowText = Color(hex: 0x3b2c17)
    static let hadithText = Color(hex: 0x2b2113)
    static let datesText = Color(hex: 0xdfe6f5)
    /// The inner frame on the sky and the medallion, and on the paper.
    static let frameOnSky = Color(hex: 0xe2c27c, alpha: 0.75)
    static let frameOnPaper = Color(hex: 0xa77f33, alpha: 0.6)
    /// Under the sky's picture while it loads: the picture's own mean tone.
    static let skyField = Color(hex: 0x1a2e55)
    /// The date card's stars: their gold, and the light at their heart.
    static let starGold = Color(hex: 0xd4ad5e)
    static let starHeart = Color(hex: 0xf4e3b5)
}

// MARK: - Fonts (bundled in the extension, PostScript names)

enum MWFont {
    enum Weight { case regular, medium, semibold, bold }

    /// IBM Plex Sans Arabic, the interface. Fixed sizes: a widget's space is fixed, so the board's proportions hold.
    static func plex(_ size: CGFloat, _ weight: Weight = .regular) -> Font {
        Font.custom(plexName(weight), fixedSize: size)
    }

    static func plexName(_ weight: Weight) -> String {
        switch weight {
        case .regular: return "IBMPlexSansArabic-Regular"
        case .medium: return "IBMPlexSansArabic-Medium"
        case .semibold: return "IBMPlexSansArabic-SemiBold"
        case .bold: return "IBMPlexSansArabic-Bold"
        }
    }

    /// Amiri, for the ayah, the hadith and the zikr.
    static func amiri(_ size: CGFloat, bold: Bool = false) -> Font {
        Font.custom(bold ? "Amiri-Bold" : "Amiri-Regular", fixedSize: size)
    }

    /// The King Fahd Complex's «KFGQPC HAFS Uthmanic Script» (KFGQPC-Hafs-V30.ttf, the app's own copy, unchanged), for the
    /// Complex's Uthmanic text of the ayah of the day (add-on 0072-add167). Its line is 1.758 em too (ascent 2400 +
    /// descent 1200 of 2048), so amiriLineSpacing serves it as well.
    static func hafs(_ size: CGFloat) -> Font {
        Font.custom("KFGQPCHAFSUthmanicScript-Regula", fixedSize: size)
    }

    /// Amiri's own line is 1.758 em (ascent 1.124 + descent 0.634); the board's CSS line-height L needs this much more.
    static func amiriLineSpacing(_ size: CGFloat, cssLineHeight: CGFloat) -> CGFloat {
        max(0, (cssLineHeight - 1.758) * size)
    }
}

// MARK: - Centred by the ink (CLAUDE.md §8, Talal 3 Dec 09:43; add-on 0072-add279 §1)

enum MWInk {
    /// How far to move a one-line text so its real ink, not its line box, sits in the middle of its frame: the line box
    /// of a custom font is ascent + descent, and IBM Plex Sans Arabic keeps room above for the marks, so a word such as
    /// «التالي» or «صحيح» drew 5–8 px low in its pill (measured on the simulator). Positive is down.
    static func offset(_ text: String, font name: String, _ size: CGFloat) -> CGFloat {
        guard !text.isEmpty, size > 0 else { return 0 }
        let font = CTFontCreateWithName(name as CFString, size, nil)
        let key = NSAttributedString.Key(kCTFontAttributeName as String)
        let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [key: font]))
        let ink = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
        guard ink.height > 0, ink.height.isFinite else { return 0 }
        let ascent = CTFontGetAscent(font), descent = CTFontGetDescent(font)
        return (descent - ascent) / 2 + (ink.maxY + ink.minY) / 2
    }

    /// How wide a line stands, with the system's own letters where the font has none (Malayalam, Tamil, Bengali and others in Plex).
    static func width(_ text: String, font name: String, _ size: CGFloat) -> CGFloat {
        let key = NSAttributedString.Key(kCTFontAttributeName as String)
        let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [key: CTFontCreateWithName(name as CFString, size, nil)]))
        return CGFloat(CTLineGetTypographicBounds(line, nil, nil, nil))
    }

    /// The least width a name needs on two lines, broken between its words.
    static func twoLines(_ name: String, _ size: CGFloat) -> CGFloat {
        let words = name.split(whereSeparator: { $0.isWhitespace }).map(String.init)
        let w = { (part: ArraySlice<String>) in width(part.joined(separator: " "), font: MWFont.plexName(.regular), size) }
        guard words.count > 1 else { return w(words[...]) }
        return (1..<words.count).map { max(w(words[..<$0]), w(words[$0...])) }.min() ?? 0
    }

    /// A prayer's name and its time in a row `room` wide, 6 between them, both at 15 where they fit: the name stands whole on two
    /// lines at the most, no word of it broken. Where a long time («വൈകുന്നേരം 3:20») left it less than that it was drawn a letter to
    /// a line (27 December 2026): both come down together then, neither under 9.5 while both can be.
    static func row(name: String, time: String, room: CGFloat) -> (name: CGFloat, time: CGFloat) {
        let word = twoLines(name, 15)
        let clock = width(time, font: MWFont.plexName(.semibold), 15)
        // (half a point is the room of a rounding)
        let k = (room - 6.5) / max(1, word + clock)
        if k >= 1 { return (15, 15) }
        if k * 15 >= 9.5 { return (15 * k, 15 * k) }
        return (max(8, 15 * (room - 6.5 - clock * 9.5 / 15) / max(1, word)), 9.5)
    }
}

// MARK: - Images

/// The widget loads its pictures from the extension's asset catalog by name; the macOS renderer hands in the same
/// pictures loaded from files.
struct MWImages {
    var named: [String: Image] = [:]
    func image(_ name: String) -> Image { named[name] ?? Image(name) }
}

private struct MWImagesKey: EnvironmentKey {
    static let defaultValue = MWImages()
}

private struct MWLiveTimersKey: EnvironmentKey {
    static let defaultValue = true
}

extension EnvironmentValues {
    var mwImages: MWImages {
        get { self[MWImagesKey.self] }
        set { self[MWImagesKey.self] = newValue }
    }
    /// True in the widget: the countdown is the system's live timer. The renderer sets false for a still picture.
    var mwLiveTimers: Bool {
        get { self[MWLiveTimersKey.self] }
        set { self[MWLiveTimersKey.self] = newValue }
    }
}

// MARK: - The board's scale

struct Board {
    /// The board's 179-pt small widget, 380 × 179 medium and 380 × 396 large.
    static let small = CGSize(width: 179, height: 179)
    static let medium = CGSize(width: 380, height: 179)
    static let large = CGSize(width: 380, height: 396)

    static func scale(_ size: CGSize, board: CGSize) -> CGFloat {
        guard size.width > 0, size.height > 0 else { return 1 }
        return min(size.width / board.width, size.height / board.height)
    }
}

// MARK: - Frames and backgrounds

/// The inner gold frame: 1 pt at inset 6, concentric with the widget's own corner (ContainerRelativeShape).
struct InsetFrame: View {
    var color: Color
    var s: CGFloat
    var inset: CGFloat = 6
    var width: CGFloat = 1
    /// The middle of a shamsa that fills the box: the line is then open 18 points where each of its finials (the top's and
    /// the two sides') stands on it. Whole, the line and the finial made a cross over a dome (the art critic, 24 December
    /// 2026); the shamsa itself is untouched. nil: the line whole.
    var shamsa: CGPoint? = nil
    /// Where the occasion's ornament hangs from the line, while there is one (SeasonMark).
    var season: SeasonSpot = .slim(18)

    var body: some View {
        ZStack {
            if let c = shamsa {
                line.mask(OpenAtFinials(shamsa: c, inset: inset * s, half: 9 * s).fill(style: FillStyle(eoFill: true)))
            } else {
                line
            }
            SeasonMark(spot: shamsa == nil ? season : .shamsa, s: s)
        }
        .allowsHitTesting(false)
    }

    private var line: some View {
        ContainerRelativeShape()
            .inset(by: inset * s)
            .strokeBorder(color, lineWidth: max(0.75, width * s))
    }
}

// MARK: - The occasion's ornament (Talal, 27 December 2026 15:30: «وطبعا هذا الشيء يكون ماشي على كل حاجة احنا مسوينها، الوجت وغيره»)

/// Where it hangs, at the end of the reading (the left in Arabic), from the frame's own line. Never over a text or a sign: `slim` keeps
/// inside the room every view leaves between the frame and its words (`room`: the view's own padding there, in board points), whatever the
/// language; `hang` is for the places that hold no text, with the ornament's width; `shamsa`, the corner beside the medallion.
enum SeasonSpot: Equatable {
    case none, slim(CGFloat), hang(CGFloat), shamsa, at(x: CGFloat, w: CGFloat)

    /// On the lapis of the medallion's square in the medium «آية اليوم» and «اسم الله لليوم», at its corner beside the paper: no word
    /// comes there in any language. By the box itself (`size`, at the scale `s`), not by the board: the square is as wide as the box is
    /// high, and a box is wider than the board's 380 by 179 in «السماء» (LookMat), where 218 stood on the gold line and on the paper.
    static func besideMedallion(_ size: CGSize, _ s: CGFloat) -> SeasonSpot { .at(x: (size.width - size.height) / s + 18, w: 13) }

    /// From the open middle of a head whose two ends hold words: `start` and `end` are how far they reach from the widget's two edges
    /// (MWInk.width with the padding), `width` the box's own (its width over the scale, not the board's), all in board points. Eight points
    /// clear on each side at the least, else `or`.
    static func between(_ width: CGFloat, start: CGFloat, end: CGFloat, _ w: CGFloat, or other: SeasonSpot = .none) -> SeasonSpot {
        let gap = width - start - end
        return gap >= w * 1.4 + 16 ? .at(x: end + gap / 2, w: w) : other
    }

    /// In the corner of a small card whose title (Plex, `weight` and `size`) stands in the middle: eight points clear of it, else `or`.
    static func corner(title: String, _ weight: MWFont.Weight, _ size: CGFloat, _ w: CGFloat, or other: SeasonSpot = .none) -> SeasonSpot {
        let free = (Board.small.width - MWInk.width(title, font: MWFont.plexName(weight), size)) / 2
        return free >= 11 + w * 1.4 + 8 ? .hang(w) : other
    }
}

/// One small lantern in Ramadan, one small star on each Eid (the approved art, scripts/season-marks.py), and nothing on any other day.
/// In full colour alone: in the tinted and the clear home screens, on the lock screen and in StandBy the widget is as it is all year.
struct SeasonMark: View {
    var spot: SeasonSpot
    var s: CGFloat
    @Environment(\.mwSeason) private var season
    @Environment(\.mwFullColor) private var fullColor
    @Environment(\.mwShowsBackground) private var showsBackground
    @Environment(\.mwImages) private var images

    /// Height over width of the pictures (scripts/season-marks.py prints them).
    static func ratio(_ kind: String) -> CGFloat { kind == "ramadan" ? 3.107 : 1.444 }
    static func picture(_ kind: String) -> String { kind == "ramadan" ? "season-ramadan" : kind == "eidFitr" ? "season-fitr" : "season-adha" }

    /// The box in board points: `x` from the end's edge to the ornament, `y` from the top. The line's corner is a quarter of a circle of
    /// about twenty points, so what hangs near the corner hangs lower.
    static func box(_ kind: String, _ spot: SeasonSpot) -> CGRect? {
        let lamp = kind == "ramadan"
        func hung(_ x: CGFloat, _ w: CGFloat) -> CGRect {
            let d = x + w / 2 - 6, r: CGFloat = 20
            let drop = d < r ? r - (r * r - (r - d) * (r - d)).squareRoot() : 0
            return CGRect(x: x, y: 5.4 + drop, width: w, height: w * ratio(kind))
        }
        switch spot {
        case .none: return nil
        case .slim(let room):
            let w = min(10, room - 8.5)
            // under eight points a lantern is a speck, as a fault of the paper: nothing is better (seen on the real board, 27 December 2026)
            guard w >= 8 else { return nil }
            if lamp { return hung(7.5, w) }
            // a star that small on a chain is a speck: it is set on the frame's corner, as a boss on a page's border
            let d = min(12, room - 6.5)
            guard d >= 10 else { return nil }
            return CGRect(x: 11.9 - d / 2, y: 11.9 - d / 2, width: d, height: d)
        case .hang(let w): return hung(lamp ? 10 : 11, lamp ? w : w * 1.4)
        case .shamsa: return hung(10.5, lamp ? 13 : 18)
        case .at(let x, let w): return hung(x - (lamp ? w : w * 1.4) / 2, lamp ? w : w * 1.4)
        }
    }

    /// Large enough on this phone to be seen for what it is: a lantern 22 of the phone's points high under the frame's line (its chain's first
    /// point is on it), a star 8.5 wide. On the iPhone SE a widget is four fifths of the board, and what is whole on a large phone is a speck
    /// there (web/scripts/season-gap.py, 27 December 2026).
    static func seen(_ kind: String, width: CGFloat) -> Bool { kind == "ramadan" ? width * ratio(kind) >= 23.2 : width >= 8.5 }

    /// No star of the sky behind it or against its foot: the end's upper corner, 44 by 66 of the board's points, kept clear in every sky
    /// while it hangs (SkyStars, in parts of the box).
    static func sky(_ season: String?, in box: CGSize, s: CGFloat) -> [SkyClear] {
        guard season != nil, box.width > 0, box.height > 0 else { return [] }
        let w = min(1, 44 * s / box.width), h = min(1, 66 * s / box.height)
        return [.rect(1 - w, 0, w, h)]
    }

    /// The same round an ornament that hangs elsewhere on a sky `width` by `height` of the board's points (SeasonSpot.between).
    static func sky(_ season: String?, round spot: SeasonSpot, width: CGFloat, height: CGFloat) -> [SkyClear] {
        guard season != nil, case .at(let x, _) = spot else { return [] }
        return [.rect(1 - (x + 22) / width, 0, 44 / width, min(1, 66 / height))]
    }

    var body: some View {
        if let kind = season, fullColor, showsBackground, let b = Self.box(kind, spot), Self.seen(kind, width: b.width * s) {
            Color.clear
                .overlay(alignment: .topTrailing) {
                    images.image(Self.picture(kind))
                        .resizable()
                        .interpolation(.high)
                        .frame(width: b.width * s, height: b.width * Self.ratio(kind) * s)
                        .frame(width: b.width * s, height: b.height * s, alignment: .bottom)
                        .clipped()
                        .padding(.trailing, b.minX * s)
                        .padding(.top, b.minY * s)
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }
}

private struct MWSeasonKey: EnvironmentKey {
    #if MW_SEASON_RENDER
    // the renderers' alone (scripts/widget-render*.sh with FLAGS=-D MW_SEASON_RENDER): every widget as on MW_SEASON's days
    static let defaultValue: String? = ProcessInfo.processInfo.environment["MW_SEASON"]
    #else
    static let defaultValue: String? = nil
    #endif
}
extension EnvironmentValues {
    /// The occasion at the entry's moment (WidgetData.season): ramadan, eidFitr, eidAdha, or nil.
    var mwSeason: String? {
        get { self[MWSeasonKey.self] }
        set { self[MWSeasonKey.self] = newValue }
    }
}

/// The whole box but the three squares round a shamsa's finials (filled even-odd: InsetFrame's mask).
struct OpenAtFinials: Shape {
    var shamsa: CGPoint
    var inset: CGFloat
    var half: CGFloat

    func path(in rect: CGRect) -> Path {
        var p = Path(rect)
        for at in [CGPoint(x: shamsa.x, y: rect.minY + inset), CGPoint(x: rect.minX + inset, y: shamsa.y), CGPoint(x: rect.maxX - inset, y: shamsa.y)] {
            p.addRect(CGRect(x: at.x - half, y: at.y - half, width: 2 * half, height: 2 * half).intersection(rect))
        }
        return p
    }
}

/// A picture repeated as CSS `background: url() center / w` does: tiles of the given size, one centred.
struct TiledImage: View {
    var name: String
    var tile: CGSize
    @Environment(\.mwImages) private var images

    var body: some View {
        GeometryReader { geo in
            let w = max(tile.width, 1), h = max(tile.height, 1)
            // The tile centred on the box, then as many on each side as cover it.
            let x0 = geo.size.width / 2 - w / 2, y0 = geo.size.height / 2 - h / 2
            let left = Int(ceil(x0 / w)), top = Int(ceil(y0 / h))
            let cols = left + Int(ceil((geo.size.width - x0) / w))
            let rows = top + Int(ceil((geo.size.height - y0) / h))
            let image = images.image(name)
            ZStack(alignment: .topLeading) {
                if let one = images.named[name] == nil ? MWTile.image(name, tile: CGSize(width: w, height: h)) : nil {
                    // One picture, tiled by the renderer, from the same first tile (add-on 0072-add279 §1): nine
                    // copies of the 600-px paper in each paper widget lifted the extension's peak by ~6 MB (measured).
                    one
                        .resizable(resizingMode: .tile)
                        .frame(width: CGFloat(max(cols, 1)) * w, height: CGFloat(max(rows, 1)) * h)
                        .offset(x: x0 - CGFloat(left) * w, y: y0 - CGFloat(top) * h)
                } else {
                    ForEach(0..<max(rows, 1), id: \.self) { r in
                        ForEach(0..<max(cols, 1), id: \.self) { c in
                            image
                                .resizable()
                                .frame(width: w, height: h)
                                .offset(x: x0 + CGFloat(c - left) * w, y: y0 + CGFloat(r - top) * h)
                        }
                    }
                }
            }
            .frame(width: geo.size.width, height: geo.size.height, alignment: .topLeading)
            .environment(\.layoutDirection, .leftToRight)
        }
        .clipped()
    }
}

/// A picture of the asset catalog at a tile's size in points (its pixels over the tile's points as its scale), for
/// `resizable(resizingMode: .tile)`; nil where there is no UIKit (the macOS renderer) or no such picture.
enum MWTile {
    static func image(_ name: String, tile: CGSize) -> Image? {
        #if canImport(UIKit)
        guard tile.width > 0, let cg = UIImage(named: name)?.cgImage else { return nil }
        return Image(uiImage: UIImage(cgImage: cg, scale: CGFloat(cg.width) / tile.width, orientation: .up))
        #else
        return nil
        #endif
    }
}

/// The sky (add-on 0072-add53, Talal's word of 31 October): the approved painting's own lapis with no star in it
/// (sky.png, 1121 × 253, cut from welcome-B4 by web/scripts/sky-lapis-cut.py), drawn once over the whole box as CSS
/// `cover` (never tiled, so no seam), and over it small sharp gold stars drawn in code (SkyStars), as the date card's
/// sky. `clear` is where the text and the shamsa are, so no star falls on them.
struct SkyBackground: View {
    var s: CGFloat
    var clear: [SkyClear] = []
    var seed: UInt32 = 1
    @Environment(\.mwImages) private var images
    @Environment(\.mwLook) private var look
    @Environment(\.mwSkyNow) private var skyNow
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        // In the tinted and clear modes the system draws the ground: no picture, the lines alone in its ink.
        if fullColor { ground }
    }

    private var ground: some View {
        ZStack {
            MW.skyField
            GeometryReader { geo in
                images.image("sky")
                    .resizable()
                    .interpolation(.high)
                    .scaledToFill()
                    .frame(width: geo.size.width, height: geo.size.height)
                    .clipped()
            }
            if look == .sky {
                // «السماء» (add-on 0072-add246 §2.4): the home's light of the hour over the painting's lapis (SkyLight,
                // NameViews.swift), under a lapis dusk that keeps every line at AA in every light (measured on the
                // grounds alone in every light: relay/w1/home-design/widgets-1.3.1/audit.py, contrast.json).
                SkyLight(state: skyNow, s: s)
                LinearGradient(stops: [.init(color: MW.dusk.opacity(MW.duskTop), location: 0),
                                       .init(color: MW.dusk.opacity(MW.duskMid), location: 0.5),
                                       .init(color: MW.dusk.opacity(MW.duskFoot), location: 1)],
                               startPoint: .top, endPoint: .bottom)
            }
            SkyStars(s: s, clear: clear, seed: seed)
        }
        .compositingGroup()
    }
}

// MARK: - The look (add-on 0072-add246 §2.4): «السماء», or the widgets' first look kept as a choice

/// «sky»: the home's «السماء» (the lapis with the hour's light; the paper widgets on a lapis mat with the gold rim, as
/// the cards of «يومك» stand on the sky). «classic»: every widget exactly as it was before 1.3.1. The app writes which
/// (WidgetData.More.look, from «مظهر يومك»: «الأصلي» keeps the first look).
enum MWLook: String { case sky, classic }

private struct MWLookKey: EnvironmentKey { static let defaultValue = MWLook.classic }
private struct MWSkyNowKey: EnvironmentKey { static let defaultValue = "night" }

extension EnvironmentValues {
    var mwLook: MWLook {
        get { self[MWLookKey.self] }
        set { self[MWLookKey.self] = newValue }
    }
    /// The sky's state at the entry's moment (night, fajr, morning, dhuhr, asr, maghrib).
    var mwSkyNow: String {
        get { self[MWSkyNowKey.self] }
        set { self[MWSkyNowKey.self] = newValue }
    }
}

extension MW {
    /// The dusk under the lines on the sky (the name widget's #091634).
    static let dusk = Color(hex: 0x091634)
    /// The dusk's strength at the top, the middle and the foot of a sky in «السماء» (contrast.json: the worst light,
    /// the morning's, gives the paper and the gold lines 4.5:1 or more over it).
    static let duskTop: Double = 0.42
    static let duskMid: Double = 0.36
    static let duskFoot: Double = 0.58
}

/// The paper widgets in «السماء»: the paper as a card inset on the lapis, its edge gold, as on the home. In «classic»,
/// in the tinted modes and where the system took the background away, the content alone, as before.
struct LookMat<Content: View>: View {
    var board: CGSize
    var content: Content
    @Environment(\.mwLook) private var look
    @Environment(\.mwFullColor) private var fullColor
    @Environment(\.mwShowsBackground) private var showsBackground

    init(board: CGSize, @ViewBuilder content: () -> Content) {
        self.board = board
        self.content = content()
    }

    var body: some View {
        if look == .sky && fullColor && showsBackground {
            GeometryReader { geo in
                let s = Board.scale(geo.size, board: board)
                let m = 7 * s
                ZStack {
                    SkyBackground(s: s, clear: [.rect(0, 0, 1, 1)], seed: 31)
                    // ContainerRelativeShape is the widget's own corner inset by the view's place in it: the paper's
                    // corner stays concentric with the widget's, and so do the paper's own frames inside it.
                    content
                        .frame(width: geo.size.width - 2 * m, height: geo.size.height - 2 * m)
                        .clipShape(ContainerRelativeShape())
                        .overlay(ContainerRelativeShape().strokeBorder(MW.gold2, lineWidth: max(1, 1.4 * s)))
                }
                .frame(width: geo.size.width, height: geo.size.height)
            }
        } else {
            content
        }
    }
}

/// The stars over the sky, placed by SkyStarField; mirrored right to left with the reading.
struct SkyStars: View {
    var s: CGFloat
    var clear: [SkyClear] = []
    var seed: UInt32 = 1
    @Environment(\.layoutDirection) private var direction
    @Environment(\.mwSeason) private var season

    var body: some View {
        GeometryReader { geo in
            let rtl = direction == .rightToLeft
            let places = (clear + SeasonMark.sky(season, in: geo.size, s: s)).map { c -> SkyClear in
                var m = c
                if rtl { m.x = 1 - c.x - c.w }
                return m
            }
            let stars = SkyStarField.place(geo.size, s: s, clear: places, seed: seed)
            ZStack {
                SkyStarShape(stars: stars).fill(MW.starGold)
                SkyStarShape(stars: stars, heart: true).fill(MW.starHeart)
            }
            .environment(\.layoutDirection, .leftToRight)
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// The paper: paper.png at 320 px over #f1e6cc.
struct PaperBackground: View {
    var s: CGFloat
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        if fullColor { ground }
    }

    private var ground: some View {
        ZStack {
            MW.paperBase
            TiledImage(name: "paper", tile: CGSize(width: 320 * s, height: 320 * s))
        }
    }
}

/// The shamsa: medallion.png at 208/179 of the box, placed as CSS `center 44%` (its 44% on the box's 44%), on #163a7c.
struct MedallionBackground: View {
    /// Where its middle stands in a box of this size (InsetFrame's `shamsa`).
    static func middle(_ size: CGSize, s: CGFloat) -> CGPoint { CGPoint(x: size.width / 2, y: (size.height - 208 * s) * 0.44 + 104 * s) }
    var s: CGFloat
    @Environment(\.mwImages) private var images

    var body: some View {
        GeometryReader { geo in
            let d = 208 * s
            ZStack(alignment: .topLeading) {
                MW.skyMid
                images.image("medallion")
                    .resizable()
                    .interpolation(.high)
                    .frame(width: d, height: d)
                    .offset(x: (geo.size.width - d) / 2, y: (geo.size.height - d) * 0.44)
            }
            .frame(width: geo.size.width, height: geo.size.height, alignment: .topLeading)
            .environment(\.layoutDirection, .leftToRight)
        }
        .clipped()
    }
}

/// The gold band under the large widget's sky: 3 px, #a77f33 → #f0d58f → #a77f33.
struct GoldBand: View {
    var s: CGFloat

    var body: some View {
        LinearGradient(colors: [Color(hex: 0xa77f33), Color(hex: 0xf0d58f), Color(hex: 0xa77f33)],
                       startPoint: UnitPoint(x: 0, y: 0.5), endPoint: UnitPoint(x: 1, y: 0.5))
            .frame(height: max(2, 3 * s))
    }
}

/// The hadith's grade: #2f6b4a on #dcefe3, border #a9d4b8, a pill.
struct GradeBadge: View {
    var text: String
    var s: CGFloat

    var body: some View {
        Text(text)
            .font(MWFont.plex(11 * s, .semibold))
            .foregroundColor(Color(hex: 0x2f6b4a))
            .lineLimit(1)
            .offset(y: MWInk.offset(text, font: MWFont.plexName(.semibold), 11 * s))     // centred by its ink (CLAUDE.md §8, add279)
            .padding(.horizontal, 10 * s)
            .padding(.vertical, 2 * s)
            .background(Capsule().fill(Color(hex: 0xdcefe3)))
            .overlay(Capsule().strokeBorder(Color(hex: 0xa9d4b8), lineWidth: max(0.75, 1 * s)))
            .fixedSize()
    }
}

/// Arabic-script text (the ayah, the hadith, the zikr) keeps its own direction in a left-to-right widget.
enum MWScript {
    static func isRTL(_ text: String) -> Bool {
        for u in text.unicodeScalars where u.properties.isAlphabetic {
            switch u.value {
            case 0x0590...0x08FF, 0xFB1D...0xFDFF, 0xFE70...0xFEFF: return true
            default: return false
            }
        }
        return false
    }

    static func direction(_ text: String) -> LayoutDirection { isRTL(text) ? .rightToLeft : .leftToRight }
}

// MARK: - Lock screen accent

extension View {
    /// The lock screen's accented part (iOS 16+); nothing elsewhere.
    @ViewBuilder func mwAccentable(_ on: Bool = true) -> some View {
        #if os(iOS)
        if #available(iOS 16.0, *) {
            self.widgetAccentable(on)
        } else {
            self
        }
        #else
        self
        #endif
    }
}
