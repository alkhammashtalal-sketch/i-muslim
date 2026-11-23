import SwiftUI

// The text widgets' pages (add-on 0072-add247 §1; Paging.swift): the qudsi, the hadith, the ayah, the salaf saying, the
// name of the day and the adhkar, each divided by its own box. The views keep each widget's head and ground as before;
// only the text's box is paged. All Arabic right-to-left, right-aligned or centred, never left.

/// A widget size's name in the page store and the intents.
enum MWSize {
    static func of(_ large: Bool) -> String { large ? "large" : "medium" }
}

/// A one-line view at a reserved height: a label, a reference, a source.
struct MWLine: View {
    var text: String
    var font: Font
    var color: Color
    var align: Alignment = .center
    var rtl: Bool? = nil

    var body: some View {
        Text(verbatim: text)
            .font(font)
            .foregroundColor(color)
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .frame(maxWidth: .infinity, alignment: align)
            .environment(\.layoutDirection, (rtl ?? MWScript.isRTL(text)) ? .rightToLeft : .leftToRight)
    }
}

/// A meaning's block (QuranEnc, HadeethEnc): its language's direction, its source under its last part.
enum MWMeaning {
    static func block(_ m: WidgetData.Meaning, part: String, size: CGFloat, s: CGFloat, center: Bool) -> MWBlock {
        MWBlock(part: part, runs: [MWRun(text: m.text)], face: .plex(.regular), size: size, lineGap: 1.5 * s,
                rtl: MWFallback.rtlLangs.contains(m.lang), center: center, tail: 9.5 * s * 1.6, gap: 6 * s)
    }

    static func source(_ m: WidgetData.Meaning, s: CGFloat, color: Color, center: Bool) -> AnyView {
        AnyView(MWLine(text: m.source, font: MWFont.plex(9.5 * s), color: color, align: center ? .center : .leading,
                       rtl: MWFallback.rtlLangs.contains(m.lang)))
    }
}

// MARK: - «الحديث القدسي لليوم» (medium, large): the narrator once, the text paged, the grade and takhrij with the pager

struct QudsiPaged: View {
    var q: WidgetData.QudsiDay
    var labels: WidgetData.Labels
    var digits: String
    var rtl: Bool
    var large: Bool
    var s: CGFloat
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        let ar = q.textLang == "ar"
        let size: CGFloat = (large ? 19 : 15) * s
        // The narrator's line only when the text does not itself begin with it (add247 §1.5: it was said twice).
        let narr = ar ? MWNarrator.line(q.narrator, text: q.text) : nil
        let block = MWBlock(part: "qudsi", runs: [MWRun(text: q.text)], face: ar ? .amiri : .plex(.regular), size: ar ? size : size * 0.85,
                            lineGap: ar ? MWFont.amiriLineSpacing(size, cssLineHeight: 1.9) : 2 * s, rtl: MWScript.isRTL(q.text),
                            center: false, head: narr == nil ? 0 : 12 * s * 1.9)
        let family = MWSize.of(large)
        let item = "\(q.day)#\(q.n)"
        return MWPagedRegion(
            kind: MoreKind.qudsi, family: family, item: item,
            storedPage: MWPageStore.page(kind: MoreKind.qudsi, family: family, item: item),
            blocks: [block],
            link: { p, _ in MWLink.paged(MWLink.qudsi(q.n), page: p) },
            ink: fullColor ? MW.hadithText : .white, dim: fullColor ? MW.muted : .white.opacity(0.75),
            head: { _ in AnyView(MWLine(text: narr ?? "", font: MWFont.amiri(12 * s), color: fullColor ? MW.goldInk : .white.opacity(0.85),
                                        align: .leading, rtl: true)) },
            footer: 30 * s, footerAlways: true, footerGap: 4 * s,
            footerView: { st in AnyView(footer(st)) },
            s: s)
    }

    private func footer(_ st: MWPagerState) -> some View {
        HStack(spacing: 6 * s) {
            HStack(spacing: 6 * s) {
                if fullColor {
                    GradeBadge(text: q.grade, s: s)
                } else {
                    Text(q.grade).font(MWFont.plex(11 * s, .semibold)).mwAccentable()
                }
                Text(q.takhrij)
                    .font(MWFont.plex(11 * s))
                    .foregroundColor(fullColor ? MW.muted : .white.opacity(0.75))
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
            }
            .environment(\.layoutDirection, MWScript.direction(q.grade))
            .layoutPriority(-1)
            Spacer(minLength: 2 * s)
            MWPagerRow(state: st, labels: labels, digits: digits, s: s * 0.9, rtl: rtl)
        }
    }
}

// MARK: - «حديث اليوم» (medium, large): the header with its grade, the hadith then its meaning, the takhrij with the pager

struct HadithPaged: View {
    var hadith: WidgetData.Hadith
    var header: String
    var labels: WidgetData.Labels
    var digits: String
    var rtl: Bool
    var large: Bool
    var s: CGFloat

    var body: some View {
        let a: CGFloat = (large ? 20 : 17) * s
        var blocks = [MWBlock(part: "hadith", runs: [MWRun(text: hadith.text)], face: .amiri, size: a,
                              lineGap: MWFont.amiriLineSpacing(a, cssLineHeight: 1.75), rtl: MWScript.isRTL(hadith.text), center: false)]
        if let m = hadith.meaning { blocks.append(MWMeaning.block(m, part: "meaning", size: (large ? 13 : 11.5) * s, s: s, center: false)) }
        let family = MWSize.of(large)
        return VStack(spacing: 0) {
            HStack(alignment: .center, spacing: 8 * s) {
                Text(header)
                    .font(MWFont.plex((large ? 12.5 : 12) * s, .semibold))
                    .foregroundColor(MW.goldDark)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                Spacer(minLength: 0)
                GradeBadge(text: hadith.grade, s: s)
            }
            .frame(height: (large ? 26 : 22) * s)
            Color.clear.frame(height: (large ? 8 : 4) * s)
            MWPagedRegion(
                kind: MuslimKind.hadith, family: family, item: hadith.url,
                storedPage: MWPageStore.page(kind: MuslimKind.hadith, family: family, item: hadith.url),
                blocks: blocks,
                link: { p, _ in MWLink.paged(hadith.url, page: p) },
                ink: MW.hadithText, dim: MW.muted,
                tail: { i in i == 1 && hadith.meaning != nil ? MWMeaning.source(hadith.meaning!, s: s, color: MW.muted, center: false) : AnyView(EmptyView()) },
                footer: 28 * s, footerAlways: true, footerGap: 4 * s,
                footerView: { st in
                    AnyView(HStack(spacing: 6 * s) {
                        Text(hadith.attribution)
                            .font(MWFont.plex((large ? 12 : 11.5) * s))
                            .foregroundColor(MW.muted)
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                            .layoutPriority(-1)
                        Spacer(minLength: 2 * s)
                        MWPagerRow(state: st, labels: labels, digits: digits, s: s * 0.9, rtl: rtl)
                    })
                },
                s: s)
        }
    }
}

// MARK: - «آية اليوم» (medium beside the medallion, large): the ayah whole on its page while it fits, then its meaning

struct AyahPaged: View {
    var ayah: WidgetData.Ayah
    var header: String
    var hijri: String?
    var labels: WidgetData.Labels
    var digits: String
    var rtl: Bool
    var large: Bool
    var s: CGFloat

    var body: some View {
        let a: CGFloat = (large ? 22 : 17) * s
        let cartouche = large && ayah.title != nil && ayah.uthmani != nil
        var blocks = [MWBlock(part: "ayah", runs: [MWRun(text: ayah.shown)], face: ayah.uthmani != nil ? .hafs : .amiri, size: a,
                              lineGap: MWFont.amiriLineSpacing(a, cssLineHeight: 1.8), rtl: true, center: true,
                              head: cartouche ? 26 * s : 0, tail: 11.5 * s * 1.8)]
        if let m = ayah.meaning { blocks.append(MWMeaning.block(m, part: "meaning", size: (large ? 13 : 11.5) * s, s: s, center: true)) }
        let family = MWSize.of(large)
        return VStack(spacing: 0) {
            HStack(spacing: 8 * s) {
                Text(header)
                    .font(MWFont.plex((large ? 12.5 : 11.5) * s, .semibold))
                    .foregroundColor(MW.goldDark)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                Spacer(minLength: 0)
                if let h = hijri {
                    Text(h).font(MWFont.plex(11.5 * s)).foregroundColor(MW.muted).lineLimit(1).minimumScaleFactor(0.7)
                }
            }
            .frame(height: (large ? 22 : 17) * s)
            MWPagedRegion(
                kind: MuslimKind.ayah, family: family, item: ayah.url,
                storedPage: MWPageStore.page(kind: MuslimKind.ayah, family: family, item: ayah.url),
                blocks: blocks,
                link: { p, _ in MWLink.paged(ayah.url, page: p) },
                ink: MW.ink, dim: MW.muted,
                head: { _ in AnyView(Group { if let t = ayah.title { SuraCartouche(title: t, s: s) } }.frame(maxWidth: .infinity)) },
                tail: { i in
                    i == 0 ? AnyView(MWLine(text: ayah.ref, font: MWFont.plex(11.5 * s, .semibold), color: MW.goldDark))
                           : (ayah.meaning.map { MWMeaning.source($0, s: s, color: MW.muted, center: true) } ?? AnyView(EmptyView()))
                },
                footer: 28 * s, footerGap: 2 * s,
                footerView: { st in AnyView(MWPagerRow(state: st, labels: labels, digits: digits, s: s * 0.9, rtl: rtl).frame(maxWidth: .infinity)) },
                s: s)
        }
    }
}

// MARK: - «من أقوال السلف» (medium, large): the saying paged, «قال …» and its book under its end, «شارك» with the pager

struct SalafPaged: View {
    var c: WidgetData.SalafDay
    var data: WidgetData
    var large: Bool
    var s: CGFloat
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        let a: CGFloat = (large ? 22 : 16) * s
        let runs = c.parts.map { MWRun(text: $0.text, dim: $0.gloss) }
        let tailH = ((large ? 14 : 12) + (large ? 11.5 : 10.5)) * s * 1.55
        let block = MWBlock(part: "salaf", runs: runs.isEmpty ? [MWRun(text: c.text)] : runs, face: .amiri, size: a,
                            lineGap: MWFont.amiriLineSpacing(a, cssLineHeight: 1.8), rtl: true, center: true, tail: tailH)
        let family = MWSize.of(large)
        let item = "\(c.day)#\(c.n)"
        return MWPagedRegion(
            kind: MuslimKind.salaf, family: family, item: item,
            storedPage: MWPageStore.page(kind: MuslimKind.salaf, family: family, item: item),
            blocks: [block],
            link: { p, _ in MWLink.paged(MWLink.salaf(c.n), page: p) },
            ink: fullColor ? MW.hadithText : .white, dim: fullColor ? Color(hex: 0x6b6153) : .white.opacity(0.7),
            tail: { _ in
                AnyView(VStack(spacing: 2 * s) {
                    MWLine(text: c.attribution, font: MWFont.plex((large ? 14 : 12) * s, .semibold), color: fullColor ? MW.ink : .white, rtl: true)
                    MWLine(text: c.source, font: MWFont.plex((large ? 11.5 : 10.5) * s), color: fullColor ? MW.muted : .white.opacity(0.75), rtl: true)
                })
            },
            footer: (large ? 30 : 26) * s, footerAlways: true, footerGap: 4 * s,
            footerView: { st in
                AnyView(HStack(spacing: 6 * s) {
                    if let url = URL(string: c.shareUrl) {
                        Link(destination: url) { NamePill(text: data.labels.share ?? "شارك", s: s * (large ? 0.95 : 0.85), filled: false, icon: !large) }
                    }
                    Spacer(minLength: 2 * s)
                    MWPagerRow(state: st, labels: data.labels, digits: data.tasbih.digits, s: s * (large ? 0.95 : 0.85), rtl: true)
                }
                .environment(\.layoutDirection, .rightToLeft))
            },
            s: s)
    }
}

// MARK: - «اسم الله لليوم» (medium, large): every page of the name, each divided by the real space (add247 §1.3)

/// The name's pages as blocks: each of the data's pages (the evidence, the hadith, the tafsir, «القراءة») starts a page
/// of the widget and runs on over as many as its text needs; its label above its first part, its reference under its last.
struct NameBlocks {
    var blocks: [MWBlock] = []
    var heads: [AnyView] = []
    var tails: [AnyView] = []

    init(day: WidgetData.NameDay, labels: WidgetData.Labels, s: CGFloat, base: CGFloat, fullColor: Bool) {
        let gold = fullColor ? MW.goldInk : Color.white.opacity(0.8)
        let muted = fullColor ? MW.muted : Color.white.opacity(0.75)
        func label(_ p: WidgetData.NamePage, grade: Bool) -> (AnyView, CGFloat) {
            let note = p.inArabic.flatMap { $0.isEmpty ? nil : $0 }
            let h = max(11.5 * s * 1.75, grade && p.grade != nil ? 24 * s : 0) + (note != nil ? 10.5 * s * 1.6 : 0)
            let v = VStack(spacing: 0) {
                HStack(spacing: 6 * s) {
                    PartLabel(text: p.label, s: s)
                    if grade, let g = p.grade, !g.isEmpty {
                        if fullColor { GradeBadge(text: g, s: s) } else {
                            Text(g).font(MWFont.plex(11 * s, .semibold)).foregroundColor(.white).padding(.horizontal, 8 * s)
                                .overlay(Capsule().strokeBorder(Color.white.opacity(0.6), lineWidth: 1))
                        }
                    }
                }
                if let n = note { MWLine(text: n, font: MWFont.plex(10.5 * s), color: muted) }
            }
            return (AnyView(v), h)
        }
        func add(_ b: MWBlock, _ head: AnyView = AnyView(EmptyView()), _ tail: AnyView = AnyView(EmptyView())) {
            blocks.append(b)
            heads.append(head)
            tails.append(tail)
        }
        func meaning(_ p: WidgetData.NamePage) {
            guard let m = p.meaning else { return }
            add(MWMeaning.block(m, part: p.kind, size: 11.5 * s, s: s, center: true), AnyView(EmptyView()),
                MWMeaning.source(m, s: s, color: muted, center: true))
        }
        for p in day.pages {
            switch p.kind {
            case "ayah":
                let (h, hh) = label(p, grade: false)
                let a = base * s
                add(MWBlock(part: "ayah", runs: [MWRun(text: p.text ?? "")], face: .amiri, size: a,
                            lineGap: MWFont.amiriLineSpacing(a, cssLineHeight: 1.75), rtl: true, center: true, head: hh,
                            tail: 11 * s * 1.7, newPage: true),
                    h, AnyView(MWLine(text: p.ref ?? "", font: MWFont.plex(11 * s, .semibold), color: gold)))
                meaning(p)
            case "hadith":
                let (h, hh) = label(p, grade: true)
                let a = (base - 1) * s
                add(MWBlock(part: "hadith", runs: [MWRun(text: p.text ?? "")], face: .amiri, size: a,
                            lineGap: MWFont.amiriLineSpacing(a, cssLineHeight: 1.7), rtl: true, center: true, head: hh,
                            tail: 11 * s * 1.7, newPage: true),
                    h, AnyView(MWLine(text: p.attribution ?? "", font: MWFont.plex(11 * s), color: muted)))
                meaning(p)
            case "meaning":
                let (h, hh) = label(p, grade: false)
                let a = (base - 2) * s
                add(MWBlock(part: "meaning", runs: [MWRun(text: (p.paragraphs ?? []).joined(separator: "\n"))], face: .amiri, size: a,
                            lineGap: MWFont.amiriLineSpacing(a, cssLineHeight: 1.7), rtl: true, center: true, head: hh,
                            tail: p.source == nil ? 0 : 10 * s * 1.7, newPage: true),
                    h, AnyView(MWLine(text: p.source ?? "", font: MWFont.plex(10 * s), color: muted)))
            case "reading":
                let ls = p.partLabels ?? []
                var runs: [MWRun] = []
                var last = -1
                for x in p.sentences ?? [] {
                    if x.part != last {
                        if last >= 0 { runs.append(MWRun(text: "\n")) }
                        runs.append(MWRun(text: (x.part < ls.count ? ls[x.part] : "") + " ", bold: true))
                        last = x.part
                    } else {
                        runs.append(MWRun(text: " "))
                    }
                    runs.append(MWRun(text: x.text))
                }
                let note = p.inArabic.flatMap { $0.isEmpty ? nil : $0 }
                let hh = 11.5 * s * 1.75 + (note != nil ? 10.5 * s * 1.6 : 0) + 4 * s
                let head = VStack(spacing: 0) {
                    PartLabel(text: p.label, s: s)
                    if let n = note { MWLine(text: n, font: MWFont.plex(10.5 * s), color: muted) }
                }
                add(MWBlock(part: "reading", runs: runs, face: .plex(.regular), size: 12 * s, lineGap: 2 * s, rtl: true, center: false,
                            head: hh, newPage: true, inset: CGSize(width: 10 * s, height: 7 * s), boxed: true),
                    AnyView(head))
            default:
                continue
            }
        }
    }
}

/// The name's text box with its row: «شارك», «السابق», the dots, «التالي».
struct NamePagedBox: View {
    var data: WidgetData
    var day: WidgetData.NameDay
    var family: String
    var base: CGFloat
    var s: CGFloat
    var page: Int
    var firstShrink: CGFloat = 0
    var onFirst = true
    var rowScale: CGFloat = 1
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        let nb = NameBlocks(day: day, labels: data.labels, s: s, base: base, fullColor: fullColor)
        return MWPagedRegion(
            kind: MuslimKind.name, family: family, item: day.day, storedPage: page,
            blocks: nb.blocks,
            link: { p, part in MWLink.paged(day.url, page: p, extra: [("part", part)]) },
            ink: fullColor ? (base > 17 ? MW.ink : MW.hadithText) : .white, dim: fullColor ? MW.muted : .white.opacity(0.75),
            head: { nb.heads[$0] }, tail: { nb.tails[$0] },
            footer: 30 * s * rowScale, footerAlways: true, footerGap: 6 * s,
            footerView: { st in
                AnyView(HStack(spacing: 6 * s) {
                    if let url = URL(string: day.shareUrl) {
                        Link(destination: url) { NamePill(text: data.labels.share ?? "شارك", s: s * rowScale, filled: false, icon: rowScale < 1) }
                    }
                    Spacer(minLength: 2 * s)
                    MWPagerRow(state: st, labels: data.labels, digits: data.tasbih.digits, s: s * rowScale, rtl: data.rtl)
                })
            },
            firstShrink: firstShrink, onFirstLayout: onFirst,
            boxFill: fullColor ? Color(hex: 0xfaf5e8) : Color.white.opacity(0.08),
            boxStroke: fullColor ? MW.frameOnPaper : Color.white.opacity(0.5),
            s: s)
    }
}

// MARK: - «أذكار» (add247 §1.4): the chosen categories in their order, each dhikr with its count, page by page

enum AdhkarPagesModel {
    /// How many categories a widget not yet configured shows: the grid's seven, in the app's order.
    static let unconfigured = 7

    /// The categories to show: the widget's choice in its order, else the first of the app's order; only those the app wrote.
    static func cats(_ data: WidgetData?, ids: [String]) -> [WidgetData.AdhkarCat] {
        guard let a = data?.more?.adhkar else { return [] }
        let order = ids.isEmpty ? Array(a.order.prefix(unconfigured)) : ids
        let byId = Dictionary(a.cats.map { ($0.id, $0) }, uniquingKeysWith: { x, _ in x })
        let chosen = order.compactMap { byId[$0] }
        return chosen.isEmpty ? a.cats : chosen
    }

    /// The part of a dhikr's page: «travel:3».
    static func part(_ cat: String, _ i: Int) -> String { "\(cat):\(i)" }
    static func split(_ part: String) -> (cat: String, index: Int)? {
        guard let c = part.lastIndex(of: ":"), let i = Int(part[part.index(after: c)...]) else { return nil }
        return (String(part[..<c]), i)
    }

    /// The link of a dhikr's page: its category's page at that dhikr (imuslim://mawaqif/travel?i=3&wp=5).
    static func link(_ cats: [WidgetData.AdhkarCat], part: String, page: Int) -> String {
        guard let (id, i) = split(part), let c = cats.first(where: { $0.id == id }) else { return "imuslim://mawaqif" }
        return MWLink.paged(c.url, page: page, extra: [("i", "\(i)")])
    }
}

struct AdhkarPagesView: View {
    var data: WidgetData?
    var ids: [String]
    var large: Bool
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        let board = large ? Board.large : Board.medium
        let cats = AdhkarPagesModel.cats(data, ids: ids)
        if let data = data, !cats.isEmpty {
            MWCanvas(board: board, rtl: data.rtl, lang: data.lang) { s, _ in
                ZStack {
                    if fullColor { PaperBackground(s: s) }
                    region(data, cats, s)
                    InsetFrame(color: fullColor ? MW.frameOnPaper : Color.white.opacity(0.35), s: s)
                }
            }
        } else if large {
            MawaqifView(data: data)             // a file written before build 32: the grid, as before
        } else {
            QuietCard(text: data?.labels.openApp ?? MWFallback.openApp, ground: .paper, board: board,
                      rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
        }
    }

    private func region(_ data: WidgetData, _ cats: [WidgetData.AdhkarCat], _ s: CGFloat) -> some View {
        var blocks: [MWBlock] = []
        var tails: [AnyView] = []
        let ink = fullColor ? MW.hadithText : Color.white
        let muted = fullColor ? MW.muted : Color.white.opacity(0.75)
        let a: CGFloat = (large ? 20 : 17) * s
        let countLabel = data.more?.adhkar?.countLabel
        for c in cats {
            for (i, item) in c.items.enumerated() where !item.text.isEmpty {
                let part = AdhkarPagesModel.part(c.id, i)
                if let intro = item.intro, !intro.isEmpty {
                    blocks.append(MWBlock(part: part, runs: [MWRun(text: intro)], face: .plex(.medium), size: (large ? 13 : 11.5) * s,
                                          lineGap: 1.5 * s, rtl: data.rtl, center: true, newPage: true))
                    tails.append(AnyView(EmptyView()))
                }
                let hasCount = (item.count ?? 1) > 1
                let hasAttr = !(item.attribution ?? "").isEmpty
                blocks.append(MWBlock(part: part, runs: [MWRun(text: item.text)], face: .amiri, size: a,
                                      lineGap: MWFont.amiriLineSpacing(a, cssLineHeight: 1.8), rtl: true, center: true,
                                      tail: hasCount || hasAttr ? 24 * s : 0, gap: 4 * s, newPage: item.intro?.isEmpty ?? true))
                tails.append(AnyView(HStack(spacing: 6 * s) {
                    if hasCount, let n = item.count {
                        Text(verbatim: "×\(MWDigits.write(n, data.tasbih.digits))")
                            .font(MWFont.plex(12 * s, .bold))
                            .foregroundColor(fullColor ? MW.paper : .white)
                            .padding(.horizontal, 9 * s)
                            .padding(.vertical, 1 * s)
                            .background(Capsule().fill(fullColor ? MW.lapis : Color.white.opacity(0.2)))
                            .environment(\.layoutDirection, .leftToRight)
                            .accessibilityLabel(Text(verbatim: (countLabel ?? "×{n}").replacingOccurrences(of: "{n}", with: MWDigits.write(n, data.tasbih.digits))))
                    }
                    if hasAttr {
                        Text(item.attribution ?? "")
                            .font(MWFont.plex(10.5 * s))
                            .foregroundColor(muted)
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                    }
                }
                .frame(maxWidth: .infinity)
                .environment(\.layoutDirection, .rightToLeft)))
            }
        }
        let family = MWSize.of(large)
        let item = cats.map(\.id).joined(separator: ",")
        let topH: CGFloat = (large ? 58 : 40) * s
        return MWPagedRegion(
            kind: MuslimKind.mawaqif, family: family, item: item,
            storedPage: MWPageStore.page(kind: MuslimKind.mawaqif, family: family, item: item),
            blocks: blocks,
            link: { p, part in AdhkarPagesModel.link(cats, part: part, page: p) },
            ink: ink, dim: muted,
            tail: { tails[$0] },
            top: topH,
            topView: { st in AnyView(band(st, cats, data, s, height: topH)) },
            footer: 28 * s, footerGap: 4 * s,
            footerView: { st in AnyView(MWPagerRow(state: st, labels: data.labels, digits: data.tasbih.digits, s: s * 0.9, rtl: data.rtl).frame(maxWidth: .infinity)) },
            s: s,
            inset: EdgeInsets(top: (large ? 10 : 6) * s, leading: (large ? 20 : 16) * s, bottom: (large ? 12 : 8) * s, trailing: (large ? 20 : 16) * s))
    }

    /// The lapis band: the category's name at the start, «٢ / ٧» (this dhikr of the category's) at the end.
    private func band(_ st: MWPagerState, _ cats: [WidgetData.AdhkarCat], _ data: WidgetData, _ s: CGFloat, height: CGFloat) -> some View {
        let at = AdhkarPagesModel.split(st.part)
        let cat = cats.first { $0.id == at?.cat } ?? cats[0]
        let k = (at?.index ?? 0) + 1
        return VStack(spacing: 0) {
            ZStack {
                if fullColor { SkyBackground(s: s, clear: [.rect(0, 0, 0.7, 1)], seed: 13) }
                HStack(spacing: 8 * s) {
                    Text(cat.name)
                        .font(MWFont.plex((large ? 22 : 17) * s, .bold))
                        .foregroundColor(fullColor ? MW.paper : .white)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                    Spacer(minLength: 0)
                    Text(verbatim: "\(MWDigits.write(k, data.tasbih.digits)) / \(MWDigits.write(cat.items.count, data.tasbih.digits))")
                        .font(MWFont.plex(12 * s, .semibold))
                        .foregroundColor(fullColor ? MW.gold2 : .white.opacity(0.85))
                        .environment(\.layoutDirection, .leftToRight)
                }
                .padding(.horizontal, (large ? 20 : 16) * s)
            }
            .frame(height: height - 3 * s)
            .clipped()
            if fullColor { GoldBand(s: s) } else { Rectangle().fill(Color.white.opacity(0.4)).frame(height: max(1, 1 * s)) }
        }
        .frame(height: height)
    }
}
