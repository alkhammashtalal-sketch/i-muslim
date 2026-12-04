import CoreText
import Foundation

// The name of the day's ayah on its page (add-on 0072-add279 §1-ب; Talal 4 Dec 02:10): the Complex's Uthmanic text,
// verbatim, in the Complex's Hafs font at one size, whole on one page whenever it can be:
//   1. the selected size (NameAyahType.hafsScale: 1.18 × the board's Amiri size, letter for letter as large as 1.3.2);
//   2. before any smaller size, the space inside the ayah's region: the room above and below its ink (towards the label
//      and the reference) and the space between its lines, never closer than `clear` of ink between two lines
//      (CLAUDE.md §8: no line touches the next, its marks and descenders included);
//   3. then smaller sizes, two hundredths at a time, down to Amiri's own point size (1.3.2's), never below;
//   4. else the selected size again over as many pages as it needs, each line ending at a space, never between a word
//      and its marks or before a waqf sign written apart.
// Pure CoreText and Foundation, so the Mac's harness and tests compile this file as it is (worker/test,
// widget-name-waqf-0072-add279.test.ts); Paging.swift draws and divides by it.

/// How an ayah's lines stand: `pitch` from one baseline to the next, `top` from the block's top to the first baseline,
/// `bottom` from the last baseline to the block's foot, `ascent` the font's (where a line's own box starts above its
/// baseline). A block of n lines is `top + (n - 1) * pitch + bottom` tall.
struct MWStack: Equatable {
    var pitch: CGFloat
    var top: CGFloat
    var bottom: CGFloat
    var ascent: CGFloat

    /// A block's lines are broken by its rules before its stack is known (the stack is measured on those lines).
    static let pending = MWStack(pitch: 1, top: 0, bottom: 0, ascent: 0)

    func height(_ n: Int) -> CGFloat { n <= 0 ? 0 : top + CGFloat(n - 1) * pitch + bottom }

    /// How many lines fit in `room`.
    func lines(in room: CGFloat) -> Int {
        let r = room - top - bottom
        return r < 0 ? 0 : Int((r / pitch + 1e-6).rounded(.down)) + 1
    }
}

/// Where a line of the Complex's text may end.
enum MWBreak {
    /// A mark that belongs to the word before it: a combining mark, or one of the Quran's annotation signs
    /// (U+06D6–U+06ED: the waqf signs, the small high letters, the rub' al-hizb).
    static func isMark(_ u: Unicode.Scalar) -> Bool {
        let c = u.properties.generalCategory
        return c == .nonspacingMark || c == .enclosingMark || c == .spacingMark || (0x06D6...0x06ED).contains(u.value)
    }

    static func isSpace(_ c: unichar) -> Bool { c == 0x20 || c == 0x0A || c == 0x09 || c == 0xA0 || c == 0x2028 }

    /// A line may end before UTF-16 offset `i` only at the text's end or right after a space, with no mark (a waqf
    /// sign written apart, a combining mark) starting what follows.
    static func allowed(_ s: NSString, _ i: Int) -> Bool {
        if i <= 0 || i >= s.length { return true }
        guard isSpace(s.character(at: i - 1)) else { return false }
        var j = i
        while j < s.length, isSpace(s.character(at: j)) { j += 1 }
        if j >= s.length { return true }
        // the scalar itself (a grapheme would take a mark written apart together with the space before it)
        let c = s.character(at: j)
        let first = s.substring(with: NSRange(location: j, length: UTF16.isLeadSurrogate(c) && j + 1 < s.length ? 2 : 1)).unicodeScalars.first
        return first.map { !isMark($0) } ?? true
    }

    /// The line's end for the one CoreText suggested: itself where allowed, else the nearest allowed one before it
    /// (after the line's start), else the nearest after it (a word longer than the line is never cut).
    static func safe(_ s: NSString, start: Int, suggested: Int) -> Int {
        let end = min(max(suggested, start + 1), s.length)
        if allowed(s, end) { return end }
        var i = end - 1
        while i > start {
            if allowed(s, i) { return i }
            i -= 1
        }
        i = end + 1
        while i < s.length, !allowed(s, i) { i += 1 }
        return min(i, s.length)
    }
}

enum NameAyahFit {
    /// The least ink between two lines, and between the ayah and the label or reference, as a share of its size.
    static let clear: CGFloat = 0.14

    /// One way to set the ayah: its size (× the board's Amiri size) and how far its space is drawn in (0 its font's
    /// own line, 1 down to `clear` of ink).
    struct Rung: Equatable {
        var k: CGFloat
        var t: CGFloat
    }

    /// The order tried: the selected size with its space drawn in a quarter at a time, then two hundredths smaller at a
    /// time with its space drawn in, down to Amiri's own point size.
    static func rungs(selected: CGFloat) -> [Rung] {
        let space = [0, 0.25, 0.5, 0.75, 1].map { Rung(k: selected, t: CGFloat($0)) }
        let top = Int((selected * 100).rounded())
        let sizes = stride(from: top - 2, through: 100, by: -2).map { Rung(k: CGFloat($0) / 100, t: 1) }
        return space + sizes
    }

    /// The selected size over the pages it needs, its space drawn in.
    static func continuation(selected: CGFloat) -> Rung { Rung(k: selected, t: 1) }

    /// The first rung at which the ayah is whole on one page, else the continuation.
    static func choose(selected: CGFloat, whole: (Rung) -> Bool) -> Rung {
        rungs(selected: selected).first(where: whole) ?? continuation(selected: selected)
    }

    /// Each line's ink above and below its baseline (its glyphs' own outlines, marks included).
    static func ink(_ a: NSAttributedString, lines: [NSRange]) -> [(up: CGFloat, down: CGFloat)] {
        let ts = CTTypesetterCreateWithAttributedString(a)
        return lines.map { r in
            let line = CTTypesetterCreateLine(ts, CFRange(location: r.location, length: r.length))
            let b = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
            return b.isNull || b.isEmpty ? (0, 0) : (max(0, b.maxY), max(0, -b.minY))
        }
    }

    /// The stack of these lines at `t`: the font's own line at 0; at 1 the lines `clear` of ink apart (by the tallest
    /// and deepest ink of each pair, so nothing of one line comes near the next) and the block `clear` beyond its ink.
    /// Never closer than that at any `t`.
    static func stack(_ a: NSAttributedString, lines: [NSRange], font: CTFont, t: CGFloat) -> MWStack {
        let size = CTFontGetSize(font), c = clear * size
        let ascent = CTFontGetAscent(font), descent = CTFontGetDescent(font), line = ascent + descent + CTFontGetLeading(font)
        let inks = ink(a, lines: lines)
        let up = inks.map(\.up).max() ?? ascent, down = inks.map(\.down).max() ?? descent
        var least: CGFloat = 0
        for i in 0..<max(0, inks.count - 1) { least = max(least, inks[i].down + inks[i + 1].up + c) }
        let pitch = max(least, (1 - t) * line + t * least, 1)
        let top = max(up + c, (1 - t) * ascent + t * (up + c))
        let bottom = max(down + c, (1 - t) * (line - ascent) + t * (down + c))
        return MWStack(pitch: pitch, top: top, bottom: bottom, ascent: ascent)
    }

    /// The least ink between two adjacent lines of a stack (for the harness and the tests).
    static func leastGap(_ a: NSAttributedString, lines: [NSRange], pitch: CGFloat) -> CGFloat? {
        let inks = ink(a, lines: lines)
        guard inks.count > 1 else { return nil }
        return (0..<(inks.count - 1)).map { pitch - inks[$0].down - inks[$0 + 1].up }.min()
    }
}
