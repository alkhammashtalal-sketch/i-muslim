import CoreText
import SwiftUI

// Page-flipping in the text widgets (add-on 0072-add247 §1): the qudsi, the hadith, the ayah, the salaf saying, the
// name of the day and the adhkar. A widget's text is divided by the space its size really has (the box the view is
// given, measured with CoreText in the same fonts the views draw), at whole lines and so at whole words: the pages
// follow one another with nothing repeated and nothing left out, as many as the text needs (2 when it has 2, 10 when
// it has 10). «السابق» and «التالي» turn them in the widget itself (iOS 17's App Intents, PageIntents.swift); before
// iOS 17 the first page shows with «التكملة في التطبيق», and a tap opens the item. Every page's text area is a link to
// the item itself with its page (imuslim://…?wp=<page>), never just the app.

// MARK: - The narrator said once (add247 §1.5)

enum MWNarrator {
    /// The letters of a text, without its marks, tatweel, dashes, punctuation or spaces; the alef forms, the alef
    /// maqsura and the ta marbuta folded, so «عَنْ أَبِي هُرَيْرَةَ -رضي الله عنه-» and «عن أبي هريرة رضي الله عنه» match.
    static func letters(_ s: String) -> String {
        var out = String.UnicodeScalarView()
        for u in s.unicodeScalars {
            let v = u.value
            if (0x0621...0x064A).contains(v) && v != 0x0640 {
                switch v {
                case 0x0622, 0x0623, 0x0625: out.append("\u{0627}")
                case 0x0649: out.append("\u{064A}")
                case 0x0629: out.append("\u{0647}")
                default: out.append(u)
                }
            } else if v == 0x0671 {
                out.append("\u{0627}")
            } else if !(0x0600...0x06FF).contains(v), u.properties.isAlphabetic {
                out.append(u)
            }
        }
        return String(out)
    }

    /// The narrator's line to show above the text, or nil when the text itself already begins with it.
    static func line(_ narrator: String?, text: String) -> String? {
        guard let n = narrator?.trimmingCharacters(in: .whitespacesAndNewlines), !n.isEmpty else { return nil }
        let a = letters(n), t = letters(text)
        if a.isEmpty || t.hasPrefix(a) { return nil }
        return n
    }
}

// MARK: - A text to divide

/// A face of the widgets' fonts (Theme.swift MWFont), for SwiftUI and for CoreText alike.
enum MWFace: Equatable {
    case amiri, hafs, plex(MWFont.Weight)

    var name: String {
        switch self {
        case .amiri: return "Amiri-Regular"
        case .hafs: return "KFGQPCHAFSUthmanicScript-Regula"
        case .plex(let w):
            switch w {
            case .regular: return "IBMPlexSansArabic-Regular"
            case .medium: return "IBMPlexSansArabic-Medium"
            case .semibold: return "IBMPlexSansArabic-SemiBold"
            case .bold: return "IBMPlexSansArabic-Bold"
            }
        }
    }

    var boldName: String {
        switch self {
        case .amiri: return "Amiri-Bold"
        case .hafs: return name
        case .plex: return "IBMPlexSansArabic-Bold"
        }
    }

    func font(_ size: CGFloat, bold: Bool = false) -> Font { Font.custom(bold ? boldName : name, fixedSize: size) }
}

/// A run of a block's text: lighter (the salaf saying's gloss) or bold («القراءة»'s part labels).
struct MWRun {
    var text: String
    var dim = false
    var bold = false
}

/// One text of a widget, flowed over the pages: its face and size in points (already scaled to the widget), its line
/// gap, its direction and alignment (Arabic right-to-left, right-aligned or centred: add247 §1.5), and the room its
/// head and tail take (a label above its first part, a reference under its last), each a fixed height.
struct MWBlock {
    /// What the page shows, for its link: «ayah», «hadith», «meaning», «reading», an adhkar category's id…
    var part: String
    var runs: [MWRun]
    var face: MWFace
    var size: CGFloat
    var lineGap: CGFloat = 0
    var rtl: Bool
    var center: Bool
    var head: CGFloat = 0
    var tail: CGFloat = 0
    /// The space above it when it follows another text on the same page.
    var gap: CGFloat = 0
    /// It starts a page of its own.
    var newPage = false
    /// Drawn in a dashed box with this padding («القراءة»).
    var inset: CGSize = .zero
    var boxed = false
    /// Its lines set one by one at these distances (the name of the day's ayah, NameAyahFit.swift): each line ends at a
    /// space and never before a mark (MWBreak), the lines measured at `stackedWidth` of the box (each is drawn whole,
    /// never wrapped again), the page's height taken as it is.
    var stack: MWStack? = nil

    var text: String { runs.map(\.text).joined() }
}

/// A block's lines on one page: their range in its text (UTF-16), and whether it is the block's first or last part.
struct MWFragment: Equatable {
    var block: Int
    var range: NSRange
    var first: Bool
    var last: Bool
    /// Its lines (a stacked block's, drawn one by one).
    var lines: [NSRange] = []
}

enum MWPaginate {
    /// The lines are measured a little narrower and the page a little shorter than the views draw them, so a page
    /// measured to fit always fits (SwiftUI never has more lines than CoreText counted here).
    static let widthSafety: CGFloat = 0.95
    static let heightSafety: CGFloat = 0.97
    /// A stacked block's lines are drawn as CoreText broke them, each whole: only the ink's own overhang is kept back.
    static let stackedWidth: CGFloat = 0.98

    static func ctFont(_ face: MWFace, _ size: CGFloat, bold: Bool = false) -> CTFont {
        CTFontCreateWithName((bold ? face.boldName : face.name) as CFString, size, nil)
    }

    /// The height of one line as SwiftUI sets a custom font: ascent, descent and leading.
    static func lineHeight(_ b: MWBlock) -> CGFloat {
        let f = ctFont(b.face, b.size)
        return CTFontGetAscent(f) + CTFontGetDescent(f) + CTFontGetLeading(f)
    }

    static func attributed(_ b: MWBlock) -> NSAttributedString {
        let s = NSMutableAttributedString()
        let key = NSAttributedString.Key(kCTFontAttributeName as String)
        for r in b.runs {
            s.append(NSAttributedString(string: r.text, attributes: [key: ctFont(b.face, b.size, bold: r.bold)]))
        }
        return s
    }

    /// The block's lines at this width, broken by CoreText's typesetter at word boundaries.
    static func lines(_ b: MWBlock, width: CGFloat) -> [NSRange] {
        let a = attributed(b)
        let n = a.length
        guard n > 0, !b.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return [] }
        let ts = CTTypesetterCreateWithAttributedString(a)
        let w = Double(max(8, (width - 2 * b.inset.width) * (b.stack != nil ? stackedWidth : widthSafety)))
        let ns = a.string as NSString
        var out: [NSRange] = []
        var i = 0
        while i < n {
            var len = CTTypesetterSuggestLineBreak(ts, i, w)
            if len <= 0 { len = 1 }
            // a stacked block (the Complex's ayah): at a space only, never before a mark (MWBreak, NameAyahFit.swift)
            if b.stack != nil { len = MWBreak.safe(ns, start: i, suggested: i + len) - i }
            out.append(NSRange(location: i, length: min(len, n - i)))
            i += len
        }
        // A last line of nothing but spaces or line ends is no line.
        while let l = out.last, (a.string as NSString).substring(with: l).trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            out.removeLast()
        }
        return out
    }

    /// The pages: each a list of fragments that fit in `width` × the page's height (`first` for the first page,
    /// `rest` for the others). A block that cannot even start on a page with two of its lines starts on the next; a
    /// page never ends in the middle of a line.
    static func pages(_ blocks: [MWBlock], width: CGFloat, first: CGFloat, rest: CGFloat) -> [[MWFragment]] {
        var pages: [[MWFragment]] = []
        var cur: [MWFragment] = []
        var used: CGFloat = 0
        func height(_ exact: Bool = false) -> CGFloat { (pages.isEmpty ? first : rest) * (exact ? 1 : heightSafety) }
        func flush() {
            if !cur.isEmpty { pages.append(cur) }
            cur = []
            used = 0
        }
        for (bi, b) in blocks.enumerated() {
            let ls = lines(b, width: width)
            if ls.isEmpty { continue }
            if b.newPage { flush() }
            let lh = lineHeight(b), g = b.lineGap
            func textH(_ n: Int) -> CGFloat {
                if let st = b.stack { return st.height(n) }
                return n <= 0 ? 0 : CGFloat(n) * lh + CGFloat(n - 1) * g + 2 * b.inset.height
            }
            func fit(_ room: CGFloat) -> Int {
                if let st = b.stack { return st.lines(in: room) }
                let r = room - 2 * b.inset.height
                return r < lh ? 0 : Int(((r + g) / (lh + g)).rounded(.down))
            }
            var i = 0
            while i < ls.count {
                let isFirst = i == 0
                let top = (cur.isEmpty ? 0 : b.gap) + (isFirst ? b.head : 0)
                let room = height(b.stack != nil) - used - top
                let left = ls.count - i
                var n = min(fit(room), left)
                // Ending here needs its tail too; else one line goes on with the tail to the next page.
                if n == left && textH(n) + b.tail > room { n = left - 1 }
                if n < 1 || (isFirst && !cur.isEmpty && n < min(2, left)) {
                    if cur.isEmpty {
                        n = 1                                         // a page always takes something
                    } else {
                        flush()
                        continue
                    }
                }
                let a = ls[i].location, z = ls[i + n - 1].location + ls[i + n - 1].length
                let last = i + n == ls.count
                cur.append(MWFragment(block: bi, range: NSRange(location: a, length: z - a), first: isFirst, last: last,
                                      lines: b.stack != nil ? Array(ls[i..<(i + n)]) : []))
                used += top + textH(n) + (last ? b.tail : 0)
                i += n
                if !last { flush() }
            }
        }
        flush()
        return pages
    }

    /// A fragment's runs, its page's leading and trailing spaces trimmed.
    static func runs(_ b: MWBlock, _ r: NSRange) -> [MWRun] {
        var out: [MWRun] = []
        var at = 0
        for run in b.runs {
            let ns = run.text as NSString
            let lo = max(at, r.location), hi = min(at + ns.length, r.location + r.length)
            if hi > lo {
                var x = run
                x.text = ns.substring(with: NSRange(location: lo - at, length: hi - lo))
                out.append(x)
            }
            at += ns.length
        }
        while let f = out.first, f.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { out.removeFirst() }
        while let l = out.last, l.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { out.removeLast() }
        if !out.isEmpty {
            out[0].text = String(out[0].text.drop(while: { $0.isWhitespace || $0.isNewline }))
            var t = out[out.count - 1].text
            while let c = t.last, c.isWhitespace || c.isNewline { t.removeLast() }
            out[out.count - 1].text = t
        }
        return out
    }

    static func text(_ b: MWBlock, _ r: NSRange) -> String { runs(b, r).map(\.text).joined() }
}

// MARK: - The page kept per widget

/// The page a widget shows, kept in the App Group by «التالي» and «السابق» (PageIntents.swift), per widget kind and
/// size, for one item: another item (a new day's hadith, another order of the adhkar) starts at the first page.
/// «اسم الله لليوم» keeps its own (NamePageStore), as before.
enum MWPageStore {
    static let key = "widget.page"
    static var defaults: UserDefaults? { UserDefaults(suiteName: WidgetStore.group) }

    static func page(kind: String, family: String, item: String) -> Int {
        guard let v = defaults?.string(forKey: "\(key).\(kind).\(family)"), let bar = v.firstIndex(of: "|"),
              String(v[v.index(after: bar)...]) == item, let p = Int(v[..<bar]) else { return 0 }
        return max(0, p)
    }

    static func turn(kind: String, family: String, item: String, pages: Int, step: Int) {
        let p = page(kind: kind, family: family, item: item)
        let n = step < 0 ? NamePaging.prev(p, pages: pages) : NamePaging.next(p, pages: pages)
        defaults?.set("\(n)|\(item)", forKey: "\(key).\(kind).\(family)")
    }
}

// MARK: - The widget's interactivity, handed to the views as plain values

/// What «التالي» or «السابق» turns: the widget kind, its size, its item, and how many pages it has now.
struct MWTurn {
    var kind: String
    var family: String
    var item: String
    var pages: Int
}

/// What a page shows, for the renderer's checks (web/scripts/widget-render-32.swift): its link and its texts.
struct MWPageRecord {
    var kind: String
    var family: String
    var pages: Int
    var page: Int
    var url: String
    /// Each fragment of the page: its block, the block's part, and its text.
    var fragments: [(block: Int, part: String, text: String)]
    /// Every block whole, to check the pages leave nothing out and repeat nothing.
    var blocks: [(part: String, text: String)]
}

private struct MWInteractiveKey: EnvironmentKey { static let defaultValue = true }
private struct MWTurnButtonKey: EnvironmentKey { static let defaultValue: ((MWTurn, Int, NamePill) -> AnyView)? = nil }
private struct MWPageOverrideKey: EnvironmentKey { static let defaultValue: Int? = nil }
private struct MWPageRecorderKey: EnvironmentKey { static let defaultValue: ((MWPageRecord) -> Void)? = nil }

extension EnvironmentValues {
    /// iOS 17 and later: the buttons turn the pages in the widget. Before it: the first page, and a tap opens the item.
    var mwInteractive: Bool {
        get { self[MWInteractiveKey.self] }
        set { self[MWInteractiveKey.self] = newValue }
    }
    /// The widget wraps a button's face in its App Intent (Widgets.swift); nil in the renderer: the face alone.
    var mwTurnButton: ((MWTurn, Int, NamePill) -> AnyView)? {
        get { self[MWTurnButtonKey.self] }
        set { self[MWTurnButtonKey.self] = newValue }
    }
    /// The renderer draws each page by its number.
    var mwPageOverride: Int? {
        get { self[MWPageOverrideKey.self] }
        set { self[MWPageOverrideKey.self] = newValue }
    }
    var mwPageRecorder: ((MWPageRecord) -> Void)? {
        get { self[MWPageRecorderKey.self] }
        set { self[MWPageRecorderKey.self] = newValue }
    }
}

// MARK: - Links

enum MWLink {
    /// The item's link with the widget's page (1-based): imuslim://hadith/5503?wp=2, imuslim://today/name/5?part=meaning&wp=3.
    static func paged(_ url: String, page: Int, extra: [(String, String)] = []) -> String {
        var q = extra.map { "\($0.0)=\($0.1)" }
        q.append("wp=\(page + 1)")
        return url + (url.contains("?") ? "&" : "?") + q.joined(separator: "&")
    }

    /// The qudsi's own page, whole: imuslim://today/qudsi/<n> (web/src/quran/route.ts).
    static func qudsi(_ n: Int) -> String { "imuslim://today/qudsi/\(n)" }

    /// The salaf saying itself (web/src/quran/route.ts /today/salaf/<n>), whatever an older app wrote as its appUrl.
    static func salaf(_ n: Int) -> String { "imuslim://today/salaf/\(n)" }
}

// MARK: - The pager row: «السابق», the dots, «التالي»

struct MWPagerState {
    var count: Int
    var current: Int
    var interactive: Bool
    var turn: MWTurn
    /// The current page's first part (an adhkar category's id, the name's page kind).
    var part: String
    var url: String
}

/// «السابق» (hidden on the first page, its place kept), the dots (or «٢ / ١٤» where they do not fit), «التالي»; before
/// iOS 17, «التكملة في التطبيق» when there is more. Nothing when the text has one page.
struct MWPagerRow: View {
    var state: MWPagerState
    var labels: WidgetData.Labels?
    var digits: String
    var s: CGFloat
    var rtl: Bool
    var onSky = false
    @Environment(\.mwTurnButton) private var turnButton
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        if state.count <= 1 {
            EmptyView()
        } else if !state.interactive {
            Text(labels?.continueInApp ?? MWFallback.continueInApp)
                .font(MWFont.plex(11 * s, .semibold))
                .foregroundColor(fullColor ? MW.lapis : .white)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        } else {
            let next = labels?.nextPage ?? MWFallback.nextPage, prev = labels?.prevPage ?? MWFallback.prevPage
            let toNext = NamePaging.next(state.current, pages: state.count), toPrev = NamePaging.prev(state.current, pages: state.count)
            HStack(spacing: 6 * s) {
                let back = button(NamePill(text: prev, s: s, filled: true, turn: -1,
                                           spoken: NamePaging.label(prev, to: toPrev, of: state.count, template: labels?.navPage, digits: digits)), -1)
                if NamePaging.hasPrev(state.current) { back } else { back.hidden().accessibilityHidden(true) }
                where_
                button(NamePill(text: next, s: s, filled: true, turn: 1,
                                spoken: NamePaging.label(next, to: toNext, of: state.count, template: labels?.navPage, digits: digits)), 1)
            }
        }
    }

    /// The dots while they fit, else «٢ / ١٤» in the app's digits.
    @ViewBuilder private var where_: some View {
        let words = "\(MWDigits.write(state.current + 1, digits)) / \(MWDigits.write(state.count, digits))"
        let count = Text(words)
            .font(MWFont.plex(11 * s, .semibold))
            .foregroundColor(fullColor ? (onSky ? MW.gold2 : MW.goldInk) : .white)
            .lineLimit(1)
            .environment(\.layoutDirection, .leftToRight)
        if #available(iOS 16.0, macOS 13.0, *) {
            ViewThatFits(in: .horizontal) {
                if state.count <= 12 { PageDots(count: state.count, current: state.current, s: s, rtl: rtl, onSky: onSky) }
                count
            }
        } else {
            count
        }
    }

    private func button(_ face: NamePill, _ step: Int) -> AnyView {
        if let b = turnButton { return b(state.turn, step, face) }
        return AnyView(face)
    }
}

// MARK: - The paged region

/// A box of a widget that shows one page of its texts and its pager. It measures itself (GeometryReader), divides the
/// texts by its own space, takes the stored page (clamped to the pages there are), and links its text to the item
/// with that page. The head and tail views of a block are drawn at the heights the block reserved for them.
struct MWPagedRegion: View {
    var kind: String
    var family: String
    var item: String
    var storedPage: Int
    var blocks: [MWBlock]
    /// The page's link from its number (0-based) and its first part.
    var link: (Int, String) -> String
    var ink: Color
    var dim: Color
    var head: (Int) -> AnyView = { _ in AnyView(EmptyView()) }
    var tail: (Int) -> AnyView = { _ in AnyView(EmptyView()) }
    /// A line above the page (the adhkar's category), its height, drawn with the state.
    var top: CGFloat = 0
    var topView: (MWPagerState) -> AnyView = { _ in AnyView(EmptyView()) }
    /// The row under the page and its height; `footerAlways` false: only when the text has more than one page.
    var footer: CGFloat
    var footerAlways = false
    var footerGap: CGFloat = 0
    var footerView: (MWPagerState) -> AnyView
    /// How much smaller the first page's box is than the others' (the name's shamsa), and whether this is drawn in it.
    var firstShrink: CGFloat = 0
    var onFirstLayout = true
    var boxFill: Color = .clear
    var boxStroke: Color = .clear
    var s: CGFloat = 1
    /// The padding of the text and its pager inside the region (the top line runs edge to edge).
    var inset = EdgeInsets()

    @Environment(\.mwInteractive) private var interactive
    @Environment(\.mwPageOverride) private var override
    @Environment(\.mwPageRecorder) private var recorder
    @Environment(\.mwLiveTimers) private var live

    var body: some View {
        GeometryReader { geo in
            let laid = layout(geo.size)
            let state = laid.state
            let frags = laid.page
            let _ = recorder?(MWPageRecord(kind: kind, family: family, pages: state.count, page: state.current, url: state.url,
                                           fragments: frags.map { ($0.block, blocks[$0.block].part, MWPaginate.text(blocks[$0.block], $0.range)) },
                                           blocks: blocks.map { ($0.part, $0.text) }))
            VStack(spacing: 0) {
                if top > 0 { topView(state).frame(height: top) }
                VStack(spacing: 0) {
                linked(state.url) {
                    VStack(spacing: 0) {
                        ForEach(Array(frags.enumerated()), id: \.offset) { k, f in
                            let b = blocks[f.block]
                            if k > 0 && b.gap > 0 { Color.clear.frame(height: b.gap) }
                            if f.first && b.head > 0 { head(f.block).frame(height: b.head) }
                            MWFragmentText(block: b, fragment: f, ink: ink, dim: dim, boxFill: boxFill, boxStroke: boxStroke, s: s)
                            if f.last && b.tail > 0 { tail(f.block).frame(height: b.tail) }
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
                if laid.footer {
                    Color.clear.frame(height: footerGap)
                    footerView(state).frame(height: footer)
                }
                }
                .padding(inset)
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }

    /// The pages of `blocks` in a region of this size, as `layout` divides them (the name widget's ayah measures its
    /// size with it: NameViews.swift NameAyahType.scale).
    static func pages(_ blocks: [MWBlock], size: CGSize, top: CGFloat, foot: CGFloat, inset: EdgeInsets, firstShrink: CGFloat,
                      onFirstLayout: Bool) -> [[MWFragment]] {
        let h = size.height - top - foot - inset.top - inset.bottom
        let first = onFirstLayout ? h : h - firstShrink, rest = onFirstLayout ? h + firstShrink : h
        return MWPaginate.pages(blocks, width: size.width - inset.leading - inset.trailing, first: first, rest: rest)
    }

    private func layout(_ size: CGSize) -> (page: [MWFragment], state: MWPagerState, footer: Bool) {
        func pages(_ foot: CGFloat) -> [[MWFragment]] {
            MWPagedRegion.pages(blocks, size: size, top: top, foot: foot, inset: inset, firstShrink: firstShrink, onFirstLayout: onFirstLayout)
        }
        var all = pages(footerAlways ? footer + footerGap : 0)
        if !footerAlways && all.count > 1 { all = pages(footer + footerGap) }
        let count = max(1, all.count)
        let current = interactive ? min(max(0, override ?? storedPage), count - 1) : 0
        let page = all.isEmpty ? [] : all[current]
        let part = page.first.map { blocks[$0.block].part } ?? (blocks.first?.part ?? "")
        let state = MWPagerState(count: count, current: current, interactive: interactive,
                                 turn: MWTurn(kind: kind, family: family, item: item, pages: count), part: part,
                                 url: link(current, part))
        return (page, state, footerAlways || count > 1)
    }

    @ViewBuilder private func linked<C: View>(_ url: String, @ViewBuilder _ content: () -> C) -> some View {
        if live, let u = URL(string: url) {
            Link(destination: u) { content() }
        } else {
            content()
        }
    }
}

/// One fragment's text in its block's face, direction and alignment: right-to-left texts right-aligned (leading) or
/// centred, never left (add247 §1.5), the last line too.
struct MWFragmentText: View {
    var block: MWBlock
    var fragment: MWFragment
    var ink: Color
    var dim: Color
    var boxFill: Color = .clear
    var boxStroke: Color = .clear
    var s: CGFloat = 1

    var body: some View {
        if let st = block.stack, !fragment.lines.isEmpty { stacked(st) } else { flowing }
    }

    /// The Complex's ayah (NameAyahFit.swift): each line whole as CoreText broke it, its baseline `pitch` below the one
    /// before, the block exactly as tall as the pages measured it; one text for VoiceOver.
    private func stacked(_ st: MWStack) -> some View {
        let lines = fragment.lines.map { MWPaginate.text(block, $0) }
        return ZStack(alignment: .top) {
            ForEach(Array(lines.enumerated()), id: \.offset) { i, line in
                Text(verbatim: line)
                    .font(block.face.font(block.size))
                    .foregroundColor(ink)
                    .fixedSize()
                    .frame(maxWidth: .infinity, alignment: block.center ? .center : .leading)
                    .offset(y: st.top + CGFloat(i) * st.pitch - st.ascent)
            }
        }
        .frame(maxWidth: .infinity, alignment: .top)
        .frame(height: st.height(lines.count), alignment: .top)
        .environment(\.layoutDirection, block.rtl ? .rightToLeft : .leftToRight)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: lines.joined(separator: " ")))
    }

    private var flowing: some View {
        let runs = MWPaginate.runs(block, fragment.range)
        let text = runs.reduce(Text(verbatim: "")) { acc, r in
            acc + Text(verbatim: r.text).font(block.face.font(block.size, bold: r.bold)).foregroundColor(r.dim ? dim : ink)
        }
        let align: Alignment = block.center ? .center : .leading
        return text
            .lineSpacing(block.lineGap)
            .multilineTextAlignment(block.center ? .center : .leading)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: align)
            .padding(.horizontal, block.inset.width)
            .padding(.vertical, block.inset.height)
            .background(block.boxed ? RoundedRectangle(cornerRadius: 10 * s).fill(boxFill) : nil)
            .overlay(block.boxed ? RoundedRectangle(cornerRadius: 10 * s)
                .strokeBorder(boxStroke, style: StrokeStyle(lineWidth: max(0.75, 1 * s), dash: [4 * s, 3 * s])) : nil)
            .environment(\.layoutDirection, block.rtl ? .rightToLeft : .leftToRight)
    }
}

extension MWFallback {
    /// Before the app has written its labels: Arabic in Arabic, English in every other language (never Arabic outside it).
    static var continueInApp: String { lang == "ar" ? "التكملة في التطبيق" : "Continue in the app" }
    static var nextPage: String { lang == "ar" ? "التالي" : "Next" }
    static var prevPage: String { lang == "ar" ? "السابق" : "Previous" }
}
