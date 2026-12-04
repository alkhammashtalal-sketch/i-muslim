import CoreText
import SwiftUI

// The watch app's one screen (add-on 0072-add278 §2; Talal 3 Dec 09:43): the next prayer with its time and the live
// countdown, the Hijri date, and today's times, from the iPhone's slice (WatchSlice). «سماء»: the night sky's blues,
// the gold of the labels, Plex; each text in the middle of its row by its ink (InkCentre, CLAUDE.md §8).

struct TimesScreen: View {
    var data: Data?
    /// What follows the day's times (add-on 0072-add282: «هو الله» and the look, when this screen is the «بسيط» look).
    var extra: AnyView? = nil

    var body: some View {
        TimelineView(.periodic(from: Date(), by: 60)) { tl in
            let face = WatchFace(state: WatchSlice.state(data, now: tl.date.timeIntervalSince1970 * 1000), date: tl.date)
            ZStack {
                LinearGradient(colors: [WT.lapis, WT.skyField], startPoint: .top, endPoint: .bottom).ignoresSafeArea()
                switch face.state {
                case .ready(let r):
                    ScrollView {
                        VStack(alignment: .leading, spacing: 2) {
                            header(r, face)
                            ForEach(r.day.times, id: \.key) { t in
                                TimeRow(time: t, next: t.key == r.next.key && t.at == r.next.at)
                            }
                            if let extra { extra }
                        }
                        .padding(.horizontal, 4)
                    }
                    .environment(\.layoutDirection, r.model.rtl ? .rightToLeft : .leftToRight)
                case .noPlace(let text):
                    Quiet(text: text, rtl: face.rtl)
                case .noData:
                    Quiet(text: WatchFallback.text, rtl: face.rtl)
                }
            }
        }
    }

    @ViewBuilder private func header(_ r: WatchSlice.Ready, _ face: WatchFace) -> some View {
        let digits = r.model.tasbih?.digits
        let (before, after) = WatchSlice.around(r.model.labels.after)
        Text(verbatim: r.model.labels.nextPrayer)
            .font(WT.plex(13, .semibold))
            .foregroundColor(WT.gold2)
        Text(verbatim: "\(r.next.name) \(r.next.text)")
            .font(WT.plex(22, .bold))
            .foregroundColor(WT.paper)
            .lineLimit(1)
            .minimumScaleFactor(0.6)
        (Text(verbatim: before) + CountdownText.text(target: r.next.at, now: face.ms, digits: digits, live: true) + Text(verbatim: after))
            .font(WT.plex(15, .medium))
            .foregroundColor(WT.countdown)
            .environment(\.locale, WT.locale(digits))
            .lineLimit(1)
        if let h = r.day.hijri {
            Text(verbatim: h.text)
                .font(WT.plex(12))
                .foregroundColor(WT.datesText)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .padding(.bottom, 4)
        }
    }
}

/// Every row of the crown's lists, in every look and on every watch (add-on 0072-add282 § قواعد الساعة 2, «صفوف القائمة
/// ≥ 44pt»; Talal 4 Dec 13:20): at least 44 points high, Apple's least target on the watch; and the rows' text follows
/// the watch's Dynamic Type upward from the size the boards drew.
enum WatchRow {
    static let minHeight: CGFloat = 44
    /// A row's factor from its @ScaledMetric of 100 (relative to .body): 1 at the watch's own default size, larger when
    /// the wearer picks a larger text; never smaller, so the boards' look stays where the default is «Small» (41/42 mm).
    static func scale(_ metric: CGFloat) -> CGFloat { max(1, metric / 100) }
}

/// One of today's times: its name at the start, its time at the end, both in the middle of the row by their ink; the
/// next prayer on a gold-edged band; the row at least WatchRow.minHeight high.
struct TimeRow: View {
    var time: WatchSlice.Model.Time
    var next: Bool
    /// The band behind the row (off only for the ink check, which measures the letters alone).
    var band = true
    /// Dynamic Type (WatchRow.scale).
    @ScaledMetric(relativeTo: .body) var typeScale: CGFloat = 100

    var body: some View {
        let s = WatchRow.scale(typeScale)
        let size: CGFloat = 15 * s
        let w: WT.Weight = next ? .bold : .medium
        let gn = InkCentre.gaps(time.name, w, size), gt = InkCentre.gaps(time.text, w, size)
        HStack(spacing: 4) {
            Text(verbatim: time.name)
                .font(WT.plex(size, w))
                .offset(y: InkCentre.dy(first: gn, last: gn))
            Spacer(minLength: 2)
            Text(verbatim: time.text)
                .font(WT.plex(size, w))
                .offset(y: InkCentre.dy(first: gt, last: gt))
        }
        .lineLimit(1)
        .foregroundColor(next ? WT.countdown : WT.paper)
        .padding(.horizontal, 8)
        .frame(height: WatchRow.minHeight * s)
        .background(
            RoundedRectangle(cornerRadius: 8)
                .fill(next ? WT.gold.opacity(0.18) : Color.white.opacity(0.06))
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(next ? WT.gold2.opacity(0.7) : Color.clear, lineWidth: 1))
                .opacity(band ? 1 : 0)
        )
    }
}

struct Quiet: View {
    var text: String
    var rtl: Bool
    var body: some View {
        let g = InkCentre.gaps(text, .semibold, 15)
        Text(verbatim: text)
            .font(WT.plex(15, .semibold))
            .foregroundColor(WT.paper)
            .multilineTextAlignment(.center)
            .offset(y: InkCentre.dy(first: g, last: g))
            .padding(12)
            .environment(\.layoutDirection, rtl ? .rightToLeft : .leftToRight)
    }
}

#if DEBUG
/// The complications drawn in the app, at their families' sizes on a 46 mm watch (approximate: the Human Interface
/// Guidelines' table), each on a plain frame so web/scripts/ink-bounds.swift can find it, for the simulator's pictures
/// (web/scripts/watch-sim-shots.sh). Not what a face draws (the face tints them, and places them), only their content.
struct GalleryScreen: View {
    var which: String
    var data: Data?
    /// The families' sizes; MUSLIM_WATCH_SIZES="<circle>,<width>x<height>" sets them for a smaller or larger watch
    /// (the Human Interface Guidelines' «Complications» table: 42 and 162x69 on 40 mm, 50 and 193x82 on 45/49 mm).
    static var sizes: (CGFloat, CGSize) {
        let p = (ProcessInfo.processInfo.environment["MUSLIM_WATCH_SIZES"] ?? "").split(separator: ",")
        let wh = p.count == 2 ? p[1].split(separator: "x").compactMap { Double($0) } : []
        guard p.count == 2, let c = Double(p[0]), wh.count == 2 else { return (50, CGSize(width: 170, height: 72)) }
        return (CGFloat(c), CGSize(width: wh[0], height: wh[1]))
    }
    /// The ink check measures the circle's letters without its ring (watch-ink-shots.swift).
    var noRing: Bool { ProcessInfo.processInfo.environment["MUSLIM_WATCH_NORING"] != nil }

    var body: some View {
        let date = ProcessInfo.processInfo.environment["MUSLIM_WATCH_NOW"].flatMap(Double.init).map { Date(timeIntervalSince1970: $0 / 1000) } ?? Date()
        let face = WatchFace(state: WatchSlice.state(data, now: date.timeIntervalSince1970 * 1000), date: date)
        let (c, rect) = Self.sizes
        ZStack {
            Color.black.ignoresSafeArea()
            VStack(spacing: 10) {
                switch which {
                case "circular":
                    HStack(spacing: 16) {
                        NextCircular(face: face, ring: !noRing).frame(width: c, height: c).background(Circle().fill(Color(white: 0.16)))
                        HijriCircular(face: face).frame(width: c, height: c).background(Circle().fill(Color(white: 0.16)))
                    }
                case "rectangular":
                    NextRectangular(face: face).padding(.horizontal, 6).frame(width: rect.width, height: rect.height)
                        .background(RoundedRectangle(cornerRadius: 10).fill(Color(white: 0.12)))
                    HijriRectangular(face: face).padding(.horizontal, 6).frame(width: rect.width, height: rect.height)
                        .background(RoundedRectangle(cornerRadius: 10).fill(Color(white: 0.12)))
                default:
                    inline(Self.inlineSample(face, hijri: false)) { NextInline(face: face) }
                    inline(Self.inlineSample(face, hijri: true)) { HijriInline(face: face) }
                }
            }
        }
    }

    /// The inline line's words, to centre the gallery's line by its ink (the face draws the real one in its own font).
    static func inlineSample(_ face: WatchFace, hijri: Bool) -> String {
        guard case .ready(let r) = face.state else { return WatchFallback.text }
        if hijri { return r.day.hijri?.text ?? "" }
        return "\(r.next.name) \(r.next.text) · \(WT.countdown(to: r.next.at, now: face.ms, digits: r.model.tasbih?.digits))"
    }

    private func inline<V: View>(_ sample: String, @ViewBuilder _ v: () -> V) -> some View {
        let font = CTFontCreateUIFontForLanguage(.system, 15, nil).map { CTFontCreateCopyWithSymbolicTraits($0, 15, nil, .traitBold, .traitBold) ?? $0 }
        let g = font.map { InkCentre.gaps(sample, font: $0) } ?? InkGaps()
        return v().font(.system(size: 15, weight: .semibold)).foregroundColor(WT.paper).lineLimit(1)
            .offset(y: InkCentre.dy(first: g, last: g))
            .frame(width: 180, height: 28)
            .background(Capsule().fill(Color(white: 0.12)))
    }
}
#endif
