import SwiftUI

// «هو الله» on the watch (add-on 0072-add282 § ٥, the Names2 board): the day's name in the shamsa on the sky of the hour
// (SkyLight's six lights), «٤٣ من ٩٩ ✦ هو الله» under it; a swipe across shows the next day's name. The crown turns to
// its pages: «الشاهد», «المعنى», «الدعاء», every text as the app's «هو الله» data has it (WatchSlice.nameDays), none
// written here; a page the data does not have is not shown. By day the pages are paper in the hour's light, by night sky
// and stars with the text in the paper's colour (CLAUDE.md §8 «ضوء الوقت»).

struct NamesScreen: View {
    var data: Data?
    @State private var index = 0

    var body: some View {
        TimelineView(.everyMinute) { tl in
            let now = WatchClock.now(tl.date)
            let m = WatchSlice.read(data)
            let names = (m?.names ?? []).filter { $0.end > now }
            let sky = m.flatMap { WatchNow.make($0, now: now) }?.sky ?? "night"
            if let m, !names.isEmpty {
                let i = min(index, names.count - 1)
                NamePages(model: m, name: names[i], sky: sky, onSwipe: { dir in
                    index = max(0, min(names.count - 1, i + dir))
                })
                .id(names[i].day)
            } else {
                QuietScreen(data: data)
            }
        }
        .toolbar(.hidden, for: .navigationBar)
    }
}

/// One name: its glance, then its pages, each a crown stop.
struct NamePages: View {
    var model: WatchSlice.Model
    var name: WatchSlice.Model.Name
    var sky: String
    var onSwipe: (Int) -> Void

    var body: some View {
        BoardFrame { k, size in
            ScrollView {
                VStack(spacing: 0) {
                    NameGlance(model: model, name: name, sky: sky, k: k)
                        .frame(width: size.width, height: size.height)
                        .gesture(DragGesture(minimumDistance: 24).onEnded { v in
                            guard abs(v.translation.width) > abs(v.translation.height) else { return }
                            // the next name lies at the reading's end: left in Arabic, right otherwise
                            let towardEnd = model.rtl ? v.translation.width > 0 : v.translation.width < 0
                            onSwipe(towardEnd ? 1 : -1)
                        })
                    ForEach(Array(name.pages.enumerated()), id: \.offset) { _, p in
                        NamePageView(model: model, page: p, sky: sky, k: k)
                            .frame(width: size.width)
                            .frame(minHeight: size.height)
                    }
                }
                .scrollTargetLayout()
            }
            .scrollTargetBehavior(.viewAligned)
            .frame(width: size.width, height: size.height)
        }
    }
}

/// Names2 nglance: the sky of the hour, the stars (no fewer than .45 of them by day), the name's shamsa, the line under it.
struct NameGlance: View {
    var model: WatchSlice.Model
    var name: WatchSlice.Model.Name
    var sky: String
    var k: CGFloat

    static func seed(_ state: String) -> UInt32 {
        switch state {
        case "fajr": return 4
        case "morning", "dhuhr": return 5
        case "asr": return 7
        case "maghrib": return 8
        default: return 3
        }
    }

    var body: some View {
        let huwa = model.labels.nameOfDay ?? WatchWords.of(model.lang).huwa
        let line = name.of.isEmpty ? huwa : "\(name.of) ✦ \(huwa)"
        ZStack(alignment: .top) {
            SkyGround(k: k, state: sky, clear: [CGRect(x: 20, y: 22, width: 288, height: 284), CGRect(x: 40, y: 310, width: 248, height: 62)],
                      seed: Self.seed(sky), starOpacity: max(0.45, WatchSun.starOpacity(sky)))
            NameMedal(d: 280 * k, name: name.name, size: 48 * k)
                .padding(.top, 22 * k)
            VStack {
                Spacer()
                InkLine(text: line, font: WT.plexName(.regular), size: 18 * k, box: 18 * 1.5 * k, color: WA.gold2)
                    .shadow(color: WA.hex(0x060e28, 0.5), radius: 5 * k, x: 0, y: 2 * k)
                    .environment(\.layoutDirection, model.rtl ? .rightToLeft : .leftToRight)
                    .padding(.bottom, 34 * k)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: "\(name.name)، \(line)"))
    }
}

/// Names2 npage: the label, the text in Amiri (an ayah in the Complex's Uthmanic text and its Hafs font when the data
/// has it, as the iPhone's name widget), its reference, the meaning in the reader's language from our sources, and the
/// notes the data carries («النص بالعربية», «التكملة في التطبيق»).
struct NamePageView: View {
    var model: WatchSlice.Model
    var page: WatchSlice.Model.NamePage
    var sky: String
    var k: CGFloat

    var night: Bool { sky == "night" }

    var body: some View {
        let label = night ? WA.gold2 : WA.goldInk
        let body = night ? WA.paper : WA.paperInk
        let ref = night ? WA.gold2 : WA.goldInk
        let note = night ? WA.hex(0x8e98b3) : WA.hex(0x8a7454)
        ZStack {
            if night {
                SkyGround(k: k, state: "night", clear: [CGRect(x: 30, y: 40, width: 268, height: 322)], seed: 6, starOpacity: 1)
            } else {
                PaperGround(k: k, state: sky)
            }
            RoundedRectangle(cornerRadius: 52 * k, style: .continuous)
                .strokeBorder(night ? WA.hex(0xe2c27c, 0.6) : WA.hex(0xa77f33, 0.55), lineWidth: 1.5)
                .padding(10 * k)
            VStack(spacing: 0) {
                InkLine(text: page.label, font: WT.plexName(.semibold), size: 18 * k, box: 18 * 1.5 * k, color: label)
                    .padding(.bottom, 10 * k)
                ForEach(Array(texts.enumerated()), id: \.offset) { _, t in
                    Text(verbatim: t)
                        .font(Font.custom(font, fixedSize: textSize))
                        .foregroundColor(body)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                        .environment(\.layoutDirection, .rightToLeft)
                        .padding(.bottom, 4 * k)
                }
                if let r = refLine {
                    Text(verbatim: r).font(WT.plex(16 * k)).foregroundColor(ref).multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true).padding(.top, 8 * k)
                }
                if let m = page.meaning {
                    Text(verbatim: m.text).font(WT.plex(15 * k)).foregroundColor(body).multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true).padding(.top, 10 * k)
                        .environment(\.layoutDirection, WatchFallback.rtlLangs.contains(m.lang) ? .rightToLeft : .leftToRight)
                    Text(verbatim: m.source).font(WT.plex(13 * k)).foregroundColor(note).padding(.top, 4 * k)
                }
                ForEach(notes, id: \.self) { n in
                    Text(verbatim: n).font(WT.plex(13 * k)).foregroundColor(note).multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true).padding(.top, 10 * k)
                }
            }
            .padding(.horizontal, 26 * k)
            // the system's clock stands at the top of every watch app: the label starts under it
            .padding(.top, 40 * k + 18)
            .padding(.bottom, 40 * k)
            .environment(\.layoutDirection, model.rtl ? .rightToLeft : .leftToRight)
        }
    }

    /// The Complex's Hafs font draws its letters smaller than Amiri at the same size: 1.18 times (add-on 0072-add279 §1-ب).
    var font: String { page.uthmani != nil ? WA.hafs : WA.amiri }
    var textSize: CGFloat { 27 * k * (page.uthmani != nil ? 1.18 : 1) }
    var texts: [String] {
        if let p = page.paragraphs { return p }
        return [page.uthmani ?? page.text ?? ""]
    }
    var refLine: String? {
        if page.kind == "hadith" { return [page.grade, page.attribution].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " ✦ ") }
        return page.ref
    }
    var notes: [String] {
        var out: [String] = []
        if let n = page.inArabic { out.append(n) }
        if page.more == true, let c = model.labels.continueInApp { out.append(c) }
        return out
    }
}
