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
    /// The block of the first ayah page's ayah.
    var ayahBlock: Int?

    /// The label's room above a text: its line, the grade's pill, the note «النص بالعربية» under it.
    static func headHeight(_ p: WidgetData.NamePage, s: CGFloat, grade: Bool, line: CGFloat = 1.75) -> CGFloat {
        let note = p.inArabic.flatMap { $0.isEmpty ? nil : $0 }
        return max(11.5 * s * line, grade && p.grade != nil ? 24 * s : 0) + (note != nil ? 10.5 * s * 1.6 : 0)
    }

    /// The ayah page's text: the Complex's, verbatim, in Hafs at `rung` (its size × the board's Amiri size, and how far
    /// the label's and the reference's lines are drawn in towards it), set line by line at `stack` (NameAyahFit.swift);
    /// where no Complex text came, the reading text in Amiri as 1.3.2 drew it.
    static func ayahBlock(_ p: WidgetData.NamePage, s: CGFloat, base: CGFloat, rung: NameAyahFit.Rung, stack: MWStack?) -> MWBlock {
        guard let uthmani = p.uthmani else {
            let a = base * s
            return MWBlock(part: "ayah", runs: [MWRun(text: p.text ?? "")], face: .amiri, size: a,
                           lineGap: MWFont.amiriLineSpacing(a, cssLineHeight: 1.75), rtl: true, center: true,
                           head: headHeight(p, s: s, grade: false), tail: 11 * s * 1.7, newPage: true)
        }
        let a = base * s * rung.k
        return MWBlock(part: "ayah", runs: [MWRun(text: uthmani)], face: .hafs, size: a, rtl: true, center: true,
                       head: headHeight(p, s: s, grade: false, line: 1.75 - 0.3 * rung.t), tail: 11 * s * (1.7 - 0.3 * rung.t),
                       newPage: true, stack: stack)
    }

    /// `ayah`: the ayah's rung and stack, as NameAyahType.fit chose them for this box.
    init(day: WidgetData.NameDay, labels: WidgetData.Labels, s: CGFloat, base: CGFloat, fullColor: Bool,
         ayah: (rung: NameAyahFit.Rung, stack: MWStack?)? = nil) {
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
                let (h, _) = label(p, grade: false)
                // the Complex's text in Hafs at its rung (NameAyahType.fit), line by line, whole on one page if it can be
                let r = ayah ?? (NameAyahFit.Rung(k: NameAyahType.hafsScale, t: 0), nil)
                if ayahBlock == nil { ayahBlock = blocks.count }
                add(NameBlocks.ayahBlock(p, s: s, base: base, rung: r.rung, stack: r.stack),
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
        GeometryReader { geo in region(geo.size) }
    }

    private func region(_ size: CGSize) -> some View {
        // The ayah in the Complex's text at one size, whole on one page whenever it can be (NameAyahType.fit).
        let fit = NameAyahType.fit(day: day, s: s, base: base, size: size, foot: 30 * s * rowScale + 6 * s,
                                   firstShrink: firstShrink, onFirst: onFirst)
        let nb = NameBlocks(day: day, labels: data.labels, s: s, base: base, fullColor: fullColor, ayah: fit)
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

// MARK: - «أذكار» (add247 §1.4, add264): the list of the sections, a section's adhkar page by page, back to the list

private struct MWAdhkarButtonKey: EnvironmentKey { static let defaultValue: ((String, AdhkarNavAction, AnyView) -> AnyView)? = nil }

extension EnvironmentValues {
    /// The adhkar widget's buttons wrapped in their App Intent (PageIntents.swift AdhkarNavIntent, iOS 17), by the
    /// widget's scope in the App Group and what the button does; nil in the renderer: the face alone.
    var mwAdhkarButton: ((String, AdhkarNavAction, AnyView) -> AnyView)? {
        get { self[MWAdhkarButtonKey.self] }
        set { self[MWAdhkarButtonKey.self] = newValue }
    }
}

enum AdhkarPagesModel {
    /// The sections to show: the widget's choice, or all of them when it chose none, in the order the reader set in
    /// the app (add264; AdhkarNav.ordered); only those the app wrote.
    static func cats(_ data: WidgetData?, ids: [String]) -> [WidgetData.AdhkarCat] {
        guard let a = data?.more?.adhkar else { return [] }
        // A section with no dhikr in it is never shown (add-on 0072-add279 §1: never an empty page).
        let byId = Dictionary(a.cats.map { ($0.id, $0) }, uniquingKeysWith: { x, _ in x })
        let sections = a.cats.map { (id: $0.id, filled: $0.items.contains { !$0.text.isEmpty }) }
        return AdhkarNav.shown(order: a.order, sections: sections, chosen: ids).compactMap { byId[$0] }
    }

    /// When the widget reads the file again: the next day's start; with no adhkar of the app's to show (the fixed
    /// dhikr shows), in 30 minutes, so it comes back as soon as the app has written its file (add-on 0072-add279 §1).
    static func reload(_ data: WidgetData?, now: Date) -> Date {
        Date(ms: AdhkarNav.reloadAfter(hasSections: !cats(data, ids: []).isEmpty, dayStarts: data?.days.map(\.start) ?? [], now: now.ms))
    }

    /// The fixed dhikr as a section of one dhikr, in the reader's language (AdhkarNav.swift AdhkarFallback).
    static func fallback(lang: String) -> WidgetData.AdhkarCat {
        let p = AdhkarFallback.page(lang: lang)
        return WidgetData.AdhkarCat(id: AdhkarFallback.id, name: p.name, url: p.url,
                                    items: [WidgetData.AdhkarItem(text: p.text, count: nil, intro: p.intro, attribution: p.attribution,
                                                                  meaning: p.meaning, meaningDir: p.meaning == nil ? nil : "ltr",
                                                                  credit: p.credit)])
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

/// «أذكار» on iOS 17+ (add264): the list of the sections (the widget's choice, or all of them, in the reader's order
/// from the app), a tap opens a section, its adhkar page by page with «التالي» and «السابق», and the list's button in
/// the band returns to the list. One section chosen: that section alone, with no list, as build 33.
struct AdhkarPagesView: View {
    var data: WidgetData?
    var ids: [String]
    var family: String
    /// The state to draw (the renderer); nil: the one kept in the App Group.
    var nav: AdhkarNavState? = nil
    @Environment(\.mwFullColor) private var fullColor
    @Environment(\.mwAdhkarButton) private var adhkarButton
    @Environment(\.mwInteractive) private var interactive
    @Environment(\.mwLiveTimers) private var live
    @Environment(\.mwSeason) private var season

    init(data: WidgetData?, ids: [String], family: String, nav: AdhkarNavState? = nil) {
        self.data = data
        self.ids = ids
        self.family = family
        self.nav = nav
    }

    init(data: WidgetData?, ids: [String], large: Bool) {
        self.init(data: data, ids: ids, family: MWSize.of(large))
    }

    private var large: Bool { family == "large" }
    private var small: Bool { family == "small" }
    private var board: CGSize { small ? Board.small : large ? Board.large : Board.medium }

    var body: some View {
        let cats = AdhkarPagesModel.cats(data, ids: ids)
        if let data = data, !cats.isEmpty {
            let scope = AdhkarNavStore.scope(family: family, ids: ids)
            let kept = nav ?? AdhkarNavStore.load(scope, UserDefaults(suiteName: WidgetStore.group))
            let st = AdhkarNav.resolve(interactive ? kept : AdhkarNavState(), ids: cats.map(\.id), family: family)
            MWCanvas(board: board, rtl: data.rtl, lang: data.lang) { s, size in
                ZStack {
                    if fullColor { PaperBackground(s: s) }
                    if let id = st.section, let c = cats.first(where: { $0.id == id }) {
                        section(AdhkarLook(data), c, back: AdhkarNav.hasList(cats.map(\.id)), st, scope, s)
                    } else {
                        list(data, cats, st, scope, s)
                    }
                    InsetFrame(color: fullColor ? MW.frameOnPaper : Color.white.opacity(0.35), s: s, season: spot(AdhkarLook(data), cats.first { $0.id == st.section }, back: AdhkarNav.hasList(cats.map(\.id)), size.width / s))
                }
            }
        } else {
            // Nothing of the app's to show (no file, one that does not decode or is older than build 32, no section
            // with a dhikr), and the placeholder: the fixed dhikr, in the same design (add-on 0072-add279 §1).
            let look = AdhkarLook(data)
            let c = AdhkarPagesModel.fallback(lang: look.lang)
            let scope = AdhkarNavStore.fallbackScope(family: family)
            let kept = nav ?? AdhkarNavStore.load(scope, UserDefaults(suiteName: WidgetStore.group))
            MWCanvas(board: board, rtl: look.rtl, lang: look.lang) { s, size in
                ZStack {
                    if fullColor { PaperBackground(s: s) } else { Color.clear }
                    section(look, c, back: false, interactive ? kept : AdhkarNavState(), scope, s)
                    InsetFrame(color: fullColor ? MW.frameOnPaper : Color.white.opacity(0.35), s: s, season: spot(look, c, back: false, size.width / s))
                }
            }
        }
    }

    /// The occasion's ornament from the large one's band: at its end over the list; over a section between its name and its count («١ / ١٢»).
    /// In the small one's band and the medium one's, 36 points high with the gold at its foot, there is no room for one large enough to be seen.
    private func spot(_ data: AdhkarLook, _ c: WidgetData.AdhkarCat?, back: Bool, _ width: CGFloat) -> SeasonSpot {
        guard large else { return .none }
        // in from the corner, where the line runs level: as high as it can hang, clear of the band's gold edge
        guard let c = c else { return .at(x: 20, w: 10) }
        let name = MWInk.width(c.name, font: MWFont.plexName(.bold), 22)
        let n = MWDigits.write(c.items.count, data.digits)
        let count = MWInk.width("\(n) / \(n)", font: MWFont.plexName(.semibold), 12)
        return .between(width, start: 20 + (back ? 38 : 0) + name, end: 20 + count, 11)
    }

    // MARK: the list

    private func list(_ data: WidgetData, _ cats: [WidgetData.AdhkarCat], _ st: AdhkarNavState, _ scope: String, _ s: CGFloat) -> some View {
        let g = AdhkarNav.grid(family)
        let all = cats.map(\.id)
        let pages = AdhkarNav.listPages(all.count, family: family)
        let shown = AdhkarNav.slice(all, page: st.listPage, family: family).compactMap { id in cats.first { $0.id == id } }
        let topH: CGFloat = (large ? 50 : small ? 32 : 36) * s
        let gap: CGFloat = (small ? 5 : 6) * s
        let pager = MWPagerState(count: pages, current: st.listPage, interactive: interactive,
                                 turn: MWTurn(kind: MuslimKind.mawaqif, family: family, item: "list", pages: pages), part: "",
                                 url: "imuslim://mawaqif")
        return VStack(spacing: 0) {
            band(title: AdhkarLook(data).listName, count: nil, back: nil, AdhkarLook(data), s, height: topH)
            VStack(spacing: gap) {
                ForEach(0..<g.rows, id: \.self) { r in
                    HStack(spacing: gap) {
                        ForEach(0..<g.cols, id: \.self) { col in
                            let i = r * g.cols + col
                            if i < shown.count {
                                tile(shown[i], scope, s)
                            } else {
                                Color.clear.frame(maxWidth: .infinity, maxHeight: .infinity)
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, (large ? 18 : small ? 11 : 14) * s)
            .padding(.top, (large ? 12 : small ? 7 : 8) * s)
            .padding(.bottom, (pages > 1 ? 4 : large ? 14 : small ? 10 : 10) * s)
            .frame(maxHeight: .infinity)
            if pages > 1 {
                MWPagerRow(state: pager, labels: data.labels, digits: data.tasbih.digits, s: s * (small ? 0.8 : 0.9), rtl: data.rtl)
                    .frame(maxWidth: .infinity)
                    .frame(height: (small ? 24 : 28) * s)
                    .padding(.bottom, (large ? 12 : small ? 7 : 8) * s)
            }
        }
        .environment(\.mwTurnButton, turnButton(scope))
    }

    /// A section's button: its name, and the way in.
    private func tile(_ c: WidgetData.AdhkarCat, _ scope: String, _ s: CGFloat) -> AnyView {
        let face = HStack(spacing: 6 * s) {
            Text(c.name)
                .font(MWFont.plex((large ? 15 : small ? 12.5 : 13.5) * s, .semibold))
                .foregroundColor(fullColor ? MW.lapis : .white)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
            Spacer(minLength: 0)
            Image(systemName: "chevron.forward")
                .font(.system(size: 9 * s, weight: .bold))
                .foregroundColor(fullColor ? MW.goldInk : .white.opacity(0.8))
                .accessibilityHidden(true)
        }
        .padding(.horizontal, (small ? 9 : 11) * s)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(RoundedRectangle(cornerRadius: 9 * s).fill(fullColor ? Color(hex: 0xfaf5e8) : Color.white.opacity(0.1)))
        .overlay(RoundedRectangle(cornerRadius: 9 * s).strokeBorder(fullColor ? MW.frameOnPaper : Color.white.opacity(0.5), lineWidth: max(0.75, 1 * s)))
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(c.name))
        if interactive, let b = adhkarButton { return b(scope, .open(c.id), AnyView(face)) }
        if live, let u = URL(string: c.url) { return AnyView(Link(destination: u) { face }) }
        return AnyView(face)
    }

    // MARK: a section

    private func section(_ data: AdhkarLook, _ c: WidgetData.AdhkarCat, back: Bool, _ st: AdhkarNavState, _ scope: String, _ s: CGFloat) -> some View {
        var blocks: [MWBlock] = []
        var tails: [AnyView] = []
        let ink = fullColor ? MW.hadithText : Color.white
        let muted = fullColor ? MW.muted : Color.white.opacity(0.75)
        let a: CGFloat = (large ? 20 : small ? 15 : 17) * s
        let countLabel = data.countLabel
        for (i, item) in c.items.enumerated() where !item.text.isEmpty {
            let part = AdhkarPagesModel.part(c.id, i)
            if let intro = item.intro, !intro.isEmpty {
                blocks.append(MWBlock(part: part, runs: [MWRun(text: intro)], face: .plex(.medium), size: (large ? 13 : small ? 10.5 : 11.5) * s,
                                      lineGap: 1.5 * s, rtl: data.rtl, center: true, newPage: true))
                tails.append(AnyView(EmptyView()))
            }
            let hasCount = (item.count ?? 1) > 1
            let hasAttr = !(item.attribution ?? "").isEmpty
            blocks.append(MWBlock(part: part, runs: [MWRun(text: item.text)], face: .amiri, size: a,
                                  lineGap: MWFont.amiriLineSpacing(a, cssLineHeight: 1.8), rtl: true, center: true,
                                  tail: hasCount || hasAttr ? (small ? 20 : 24) * s : 0, gap: 4 * s, newPage: item.intro?.isEmpty ?? true))
            tails.append(AnyView(HStack(spacing: 6 * s) {
                if hasCount, let n = item.count {
                    Text(verbatim: "×\(MWDigits.write(n, data.digits))")
                        .font(MWFont.plex((small ? 10.5 : 12) * s, .bold))
                        .foregroundColor(fullColor ? MW.paper : .white)
                        .padding(.horizontal, 9 * s)
                        .padding(.vertical, 1 * s)
                        .background(Capsule().fill(fullColor ? MW.lapis : Color.white.opacity(0.2)))
                        .environment(\.layoutDirection, .leftToRight)
                        .accessibilityLabel(Text(verbatim: (countLabel ?? "×{n}").replacingOccurrences(of: "{n}", with: MWDigits.write(n, data.digits))))
                }
                if hasAttr {
                    Text(item.attribution ?? "")
                        .font(MWFont.plex((small ? 9.5 : 10.5) * s))
                        .foregroundColor(muted)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
            }
            .frame(maxWidth: .infinity)
            .environment(\.layoutDirection, .rightToLeft)))
            // Add-on 0072-add264: outside Arabic, under the Arabic and its count and source, how to say it (in the
            // reader's letters) and what it means, smaller; they flow on to the next page where the size has no room,
            // as a long dhikr does, and the band's «٢ / ٧» stays this dhikr's.
            let gloss: CGFloat = (large ? 13 : small ? 10.5 : 11.5) * s
            if let say = item.say, !say.isEmpty {
                blocks.append(MWBlock(part: part, runs: [MWRun(text: say, bold: true)], face: .plex(.medium), size: gloss, lineGap: 1.5 * s,
                                      rtl: item.sayDir == "rtl", center: true, gap: 6 * s))
                tails.append(AnyView(EmptyView()))
            }
            // add-on 0072-add266 §3: no approved translation in the reader's language, said in one quiet line
            if let note = item.meaningNote, !note.isEmpty {
                blocks.append(MWBlock(part: part, runs: [MWRun(text: note, dim: true)], face: .plex(.regular), size: gloss - 1.5 * s,
                                      lineGap: 1 * s, rtl: data.rtl, center: true, gap: 4 * s))
                tails.append(AnyView(EmptyView()))
            }
            if let meaning = item.meaning, !meaning.isEmpty {
                blocks.append(MWBlock(part: part, runs: [MWRun(text: meaning)], face: .plex(.regular), size: gloss - 0.5 * s,
                                      lineGap: 1.5 * s, rtl: item.meaningDir == "rtl", center: true, gap: 4 * s))
                tails.append(AnyView(EmptyView()))
            }
            // the editions, as IslamHouse asks (the book, its translator or publisher, IslamHouse), in the app's language
            if let credit = item.credit, !credit.isEmpty, (item.say ?? item.meaning) != nil {
                blocks.append(MWBlock(part: part, runs: [MWRun(text: credit, dim: true)], face: .plex(.regular), size: gloss - 2 * s,
                                      lineGap: 1 * s, rtl: data.rtl, center: true, gap: 3 * s))
                tails.append(AnyView(EmptyView()))
            }
        }
        let topH: CGFloat = (large ? 58 : small ? 34 : 40) * s
        let pad: CGFloat = (large ? 20 : small ? 10 : 16) * s
        return MWPagedRegion(
            kind: MuslimKind.mawaqif, family: family, item: c.id,
            storedPage: st.page,
            blocks: blocks,
            link: { p, part in AdhkarPagesModel.link([c], part: part, page: p) },
            ink: ink, dim: muted,
            tail: { $0 < tails.count ? tails[$0] : AnyView(EmptyView()) },
            top: topH,
            topView: { pst in
                let k = (AdhkarPagesModel.split(pst.part)?.index ?? 0) + 1
                return AnyView(band(title: c.name, count: (k, c.items.count), back: back ? scope : nil, data, s, height: topH))
            },
            footer: (small ? 24 : 28) * s, footerGap: 4 * s,
            footerView: { pst in
                AnyView(MWPagerRow(state: pst, labels: data.labels, digits: data.digits, s: s * (small ? 0.8 : 0.9), rtl: data.rtl)
                    .frame(maxWidth: .infinity))
            },
            s: s,
            inset: EdgeInsets(top: (large ? 10 : 6) * s, leading: pad, bottom: (large ? 12 : small ? 7 : 8) * s, trailing: pad))
            .environment(\.mwTurnButton, turnButton(scope))
    }

    // MARK: the band, the buttons

    /// No star on the name nor on the count; none at all where the occasion's ornament hangs between them (the list's hangs in the corner,
    /// which every sky keeps clear for it: SeasonMark.sky).
    private func noStars(_ counted: Bool) -> [SkyClear] {
        if season != nil && large && counted { return [.rect(0, 0, 1, 1)] }
        return counted ? [.rect(0, 0, 0.7, 1), .rect(0.76, 0, 0.24, 1)] : [.rect(0, 0, 0.7, 1)]
    }

    /// The lapis band: the list's button (in a section of a widget with a list), the name, «٢ / ٧» (this dhikr of the
    /// section's) at the end.
    private func band(title: String, count: (Int, Int)?, back scope: String?, _ data: AdhkarLook, _ s: CGFloat, height: CGFloat) -> some View {
        VStack(spacing: 0) {
            ZStack {
                // no star on the name, nor on «٢ / ٧» at the end
                if fullColor { SkyBackground(s: s, clear: noStars(count != nil), seed: 13) }
                HStack(spacing: (small ? 6 : 8) * s) {
                    if let scope = scope { listButton(scope, data, s) }
                    Text(title)
                        .font(MWFont.plex((large ? 22 : small ? 15 : 17) * s, .bold))
                        .foregroundColor(fullColor ? MW.paper : .white)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                    Spacer(minLength: 0)
                    if let (k, n) = count {
                        Text(verbatim: "\(MWDigits.write(k, data.digits)) / \(MWDigits.write(n, data.digits))")
                            .font(MWFont.plex((small ? 10.5 : 12) * s, .semibold))
                            .foregroundColor(fullColor ? MW.gold2 : .white.opacity(0.85))
                            .environment(\.layoutDirection, .leftToRight)
                            .fixedSize()
                    }
                }
                .padding(.horizontal, (large ? 20 : small ? 11 : 16) * s)
            }
            .frame(height: height - 3 * s)
            .clipped()
            if fullColor { GoldBand(s: s) } else { Rectangle().fill(Color.white.opacity(0.4)).frame(height: max(1, 1 * s)) }
        }
        .frame(height: height)
    }

    /// Back to the list: the list's symbol, read as the widget's name («أذكار»).
    private func listButton(_ scope: String, _ data: AdhkarLook, _ s: CGFloat) -> AnyView {
        let d: CGFloat = (large ? 30 : small ? 22 : 26) * s
        let face = Image(systemName: "list.bullet")
            .font(.system(size: d * 0.46, weight: .semibold))
            .foregroundColor(fullColor ? MW.paper : .white)
            .frame(width: d, height: d)
            .background(Circle().fill(Color.white.opacity(fullColor ? 0.12 : 0.18)))
            .overlay(Circle().strokeBorder(fullColor ? MW.gold2.opacity(0.9) : Color.white.opacity(0.6), lineWidth: max(0.75, 1 * s)))
            .contentShape(Circle())
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(data.listName))
            .accessibilityAddTraits(.isButton)
        if let b = adhkarButton { return b(scope, .back, AnyView(face)) }
        return AnyView(face)
    }


    /// «التالي» and «السابق» of the list and of the section as this widget's own intent (the other text widgets turn
    /// their page store, TurnWidgetPageIntent); nil in the renderer.
    private func turnButton(_ scope: String) -> ((MWTurn, Int, NamePill) -> AnyView)? {
        guard let b = adhkarButton else { return nil }
        return { turn, step, face in b(scope, step < 0 ? .prev(pages: turn.pages) : .next(pages: turn.pages), AnyView(face)) }
    }
}

/// What the adhkar widget's pages need of the app's file: the direction, language, digits, the pager's words and the
/// count's spoken line; from the file when there is one, else the extension's own (MWFallback) for the fixed dhikr.
struct AdhkarLook {
    var rtl: Bool
    var lang: String
    var digits: String
    var labels: WidgetData.Labels?
    var countLabel: String?
    var listName: String

    init(_ data: WidgetData?) {
        let lang = data?.lang ?? MWFallback.lang
        self.lang = lang
        rtl = data?.rtl ?? MWFallback.rtl
        digits = data?.tasbih.digits ?? (lang == "ar" ? "٠١٢٣٤٥٦٧٨٩" : "0123456789")
        labels = data?.labels
        countLabel = data?.more?.adhkar?.countLabel
        if let n = data?.labels.names["mawaqif"]?.name, !n.isEmpty {
            listName = n
        } else {
            listName = lang == "ar" ? "أذكار" : "Adhkar"
        }
    }
}
