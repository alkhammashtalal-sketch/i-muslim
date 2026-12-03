import CoreText
import SwiftUI

// The Apple Watch's look (add-on 0072-add278 §2): «سماء»'s colours and IBM Plex Sans Arabic, as the iPhone widgets
// (MuslimWidgets/Theme.swift: the same hex values). And every text centred in its frame by its real ink (CLAUDE.md §8,
// Talal 3 Dec 09:43): the font's line box carries room for the Arabic letters' tails that a line may not use, so a text
// centred by its box can sit high or low. InkCentre measures the drawn letters with CoreText and gives the offset
// that puts their ink in the middle. Pure SwiftUI and CoreText: the watch app, its widget extension and the Mac
// renderer (web/scripts/watch-render.swift, for the ink check) compile this same file.

enum WT {
    static func hex(_ v: UInt32, _ a: Double = 1) -> Color {
        Color(.sRGB, red: Double((v >> 16) & 0xff) / 255, green: Double((v >> 8) & 0xff) / 255, blue: Double(v & 0xff) / 255, opacity: a)
    }
    static let lapis = hex(0x13306b)
    static let skyMid = hex(0x163a7c)
    static let skyField = hex(0x1a2e55)
    static let gold = hex(0xc9a04e)
    static let gold2 = hex(0xe2c27c)
    static let paper = hex(0xf3ead6)
    static let countdown = hex(0xf1d391)
    static let datesText = hex(0xdfe6f5)

    enum Weight { case regular, medium, semibold, bold }

    static func name(_ w: Weight) -> String {
        switch w {
        case .regular: return "IBMPlexSansArabic-Regular"
        case .medium: return "IBMPlexSansArabic-Medium"
        case .semibold: return "IBMPlexSansArabic-SemiBold"
        case .bold: return "IBMPlexSansArabic-Bold"
        }
    }

    static func plex(_ size: CGFloat, _ w: Weight = .regular) -> Font { Font.custom(name(w), fixedSize: size) }

    /// A locale whose numbering writes these digits, for the system's live timer (as MuslimWidgets' MWDigits).
    static func locale(_ digits: String?) -> Locale {
        switch digits?.first {
        case "٠": return Locale(identifier: "ar@numbers=arab")
        case "۰": return Locale(identifier: "ur@numbers=arabext")
        case "০": return Locale(identifier: "bn@numbers=beng")
        case "०": return Locale(identifier: "hi@numbers=deva")
        default: return Locale(identifier: "en_US_POSIX")
        }
    }

    /// A number in the app's digits.
    static func write(_ latin: String, _ digits: String?) -> String {
        guard let d = digits.map(Array.init), d.count == 10 else { return latin }
        return String(latin.map { ch in ch.wholeNumberValue.map { d[$0] } ?? ch })
    }

    /// The countdown as text, for a still picture and for measuring its ink (the live one is the system's timer).
    static func countdown(to target: Double, now: Double, digits: String?) -> String {
        let left = max(0, Int(((target - now) / 1000).rounded(.down)))
        let h = left / 3600, m = (left % 3600) / 60, s = left % 60
        let latin = h > 0 ? String(format: "%d:%02d:%02d", h, m, s) : String(format: "%d:%02d", m, s)
        return write(latin, digits)
    }
}

/// The room above and below (and before and after) a line's drawn ink inside the box SwiftUI gives the line.
struct InkGaps: Equatable {
    var top: CGFloat = 0, bottom: CGFloat = 0, leading: CGFloat = 0, trailing: CGFloat = 0
}

enum InkCentre {
    /// The gaps of `text` set in `font` at `size`: the box is the font's ascent over its descent (SwiftUI's line), the
    /// ink the glyphs' own paths (CTLineGetBoundsWithOptions with .useGlyphPathBounds).
    static func gaps(_ text: String, _ weight: WT.Weight, _ size: CGFloat) -> InkGaps {
        gaps(text, font: CTFontCreateWithName(WT.name(weight) as CFString, size, nil))
    }

    /// The same in any font (the system's, where the face sets the inline line's).
    static func gaps(_ text: String, font: CTFont) -> InkGaps {
        guard !text.isEmpty else { return InkGaps() }
        let attr = NSAttributedString(string: text, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font])
        let line = CTLineCreateWithAttributedString(attr)
        let ink = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
        guard ink.height > 0 else { return InkGaps() }
        let ascent = CTFontGetAscent(font), descent = CTFontGetDescent(font)
        let width = CGFloat(CTLineGetTypographicBounds(line, nil, nil, nil))
        return InkGaps(top: ascent - ink.maxY, bottom: descent + ink.minY, leading: ink.minX, trailing: width - ink.maxX)
    }

    /// How far to move a stack of lines down (+) so its ink sits in the middle of the stack's box: half the difference of
    /// the room under the last line's ink and over the first's.
    static func dy(first: InkGaps, last: InkGaps) -> CGFloat { (last.bottom - first.top) / 2 }

    /// The same across, for one centred line (the side bearings of its first and last letters).
    static func dx(_ g: InkGaps) -> CGFloat { (g.trailing - g.leading) / 2 }
}
