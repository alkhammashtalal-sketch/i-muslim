import SwiftUI
import WidgetKit

// The premium complications (add-on 0072-add282 § ٢، § ٤): «الشمسة» (circular, the Smart Stack card, corner, inline)
// and «اسم اليوم» (a card of low relevance). No animation in a complication: every approach stage is a timeline entry at
// its threshold for every prayer (30 and 10 minutes before, the adhan, 15 minutes after), each hour moves the ring, and
// the count is the system's live timer (Text(timerInterval:)), so nothing reloads every second. The card says when it
// is useful (TimelineEntryRelevance high from 30 minutes before an adhan to 15 after, low otherwise); the system decides
// what the Smart Stack shows.

struct PremiumEntry: TimelineEntry {
    let date: Date
    let data: Data?
    let relevance: TimelineEntryRelevance?
}

struct ShamsaProvider: TimelineProvider {
    func placeholder(in context: Context) -> PremiumEntry { PremiumEntry(date: Date(), data: WatchSlice.load(), relevance: nil) }

    func getSnapshot(in context: Context, completion: @escaping (PremiumEntry) -> Void) {
        completion(PremiumEntry(date: Date(), data: WatchSlice.load(), relevance: nil))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PremiumEntry>) -> Void) {
        let data = WatchSlice.load()
        let m = WatchSlice.read(data)
        let t = WatchNow.timeline(m, now: Date().timeIntervalSince1970 * 1000)
        let times = m.map { m in m.days.flatMap { d in d.times.map { WatchSun.Time(key: $0.key, name: $0.name, at: $0.at, text: $0.text, prayer: $0.prayer) } } } ?? []
        var entries: [PremiumEntry] = []
        for (i, at) in t.entries.enumerated() {
            let until = i + 1 < t.entries.count ? t.entries[i + 1] : t.reload
            let high = WatchSun.relevant(times, now: at)
            let r = TimelineEntryRelevance(score: high ? WatchSun.highRelevance : WatchSun.lowRelevance, duration: max(1, (until - at) / 1000))
            entries.append(PremiumEntry(date: Date(timeIntervalSince1970: at / 1000), data: data, relevance: r))
        }
        completion(Timeline(entries: entries, policy: .after(Date(timeIntervalSince1970: t.reload / 1000))))
    }
}

struct ShamsaComplication: Widget {
    let kind = "muslim.watch.shamsa"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: ShamsaProvider()) { e in
            ShamsaEntryView(entry: e)
        }
        .configurationDisplayName(Text(verbatim: WatchWords.of(WatchFallback.lang).lookShamsa))
        .description(Text(verbatim: WatchWords.of(WatchFallback.lang).shamsaDesc))
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryCorner, .accessoryInline])
    }
}

struct ShamsaEntryView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.showsWidgetContainerBackground) private var showsBackground
    var entry: PremiumEntry

    var body: some View {
        let now = entry.date.timeIntervalSince1970 * 1000
        let w = WatchSlice.read(entry.data).flatMap { $0.place == nil ? nil : WatchNow.make($0, now: now) }
        let tint = mode != .fullColor
        Group {
            if let w, w.focus != nil {
                switch family {
                case .accessoryCircular: ShamsaCircular(w: w, tint: tint)
                case .accessoryRectangular: PremiumCard(w: w, tint: tint, ground: false)
                case .accessoryCorner: PremiumCorner(w: w, tint: tint)
                default: PremiumInline(w: w)
                }
            } else {
                // nothing from the iPhone yet: the simple look's own quiet words
                NextPrayerEntryView(entry: SliceEntry(date: entry.date, data: entry.data))
            }
        }
        .containerBackground(for: .widget) {
            if family == .accessoryRectangular, let w, !tint {
                CardGround(state: w.sky, rtl: w.model.rtl, seed: WatchSun.seed(w.sky), clear: CardGround.shamsaClear)
            } else if family == .accessoryCircular {
                Color.black
            } else {
                Color.clear
            }
        }
    }
}

struct NameCardProvider: TimelineProvider {
    func placeholder(in context: Context) -> PremiumEntry { PremiumEntry(date: Date(), data: WatchSlice.load(), relevance: nil) }

    func getSnapshot(in context: Context, completion: @escaping (PremiumEntry) -> Void) {
        completion(PremiumEntry(date: Date(), data: WatchSlice.load(), relevance: nil))
    }

    /// An entry now, at each change of light and at each Riyadh day's start (the name turns), low relevance throughout
    /// (§ ٥: «بأولوية منخفضة»).
    func getTimeline(in context: Context, completion: @escaping (Timeline<PremiumEntry>) -> Void) {
        let data = WatchSlice.load()
        let now = Date().timeIntervalSince1970 * 1000
        let m = WatchSlice.read(data)
        var moments = Set<Double>()
        for d in m?.days ?? [] { for s in d.sky ?? [] where s.at > now && s.at < now + WatchSlice.dayMs { moments.insert(s.at) } }
        for n in m?.names ?? [] where n.end > now && n.end < now + WatchSlice.dayMs { moments.insert(n.end) }
        let all = [now] + moments.sorted()
        let reload = min(all.last ?? now, now + WatchSlice.dayMs) + (all.count > 1 ? 0 : 3_600_000)
        let entries = all.map { PremiumEntry(date: Date(timeIntervalSince1970: $0 / 1000), data: data, relevance: TimelineEntryRelevance(score: WatchSun.nameRelevance)) }
        completion(Timeline(entries: entries, policy: .after(Date(timeIntervalSince1970: reload / 1000))))
    }
}

struct NameCardComplication: Widget {
    let kind = "muslim.watch.name"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: NameCardProvider()) { e in
            NameCardEntryView(entry: e)
        }
        .configurationDisplayName(Text(verbatim: WatchWords.of(WatchFallback.lang).huwa))
        .description(Text(verbatim: WatchWords.of(WatchFallback.lang).nameDesc))
        .supportedFamilies([.accessoryRectangular])
    }
}

struct NameCardEntryView: View {
    @Environment(\.widgetRenderingMode) private var mode
    var entry: PremiumEntry

    var body: some View {
        let now = entry.date.timeIntervalSince1970 * 1000
        let m = WatchSlice.read(entry.data)
        let name = m?.names?.first { $0.start <= now && now < $0.end }
        let sky = m.flatMap { WatchNow.make($0, now: now) }?.sky ?? "night"
        Group {
            if let m, let name {
                NameCard(model: m, name: name, sky: sky, tint: mode != .fullColor, ground: false)
            } else {
                QuietLine(text: m?.labels.openApp ?? WatchFallback.text, s: 1, rtl: m?.rtl ?? WatchFallback.rtl)
            }
        }
        .containerBackground(for: .widget) {
            if mode == .fullColor {
                CardGround(state: sky, rtl: m?.rtl ?? WatchFallback.rtl, seed: 29, clear: CardGround.nameClear)
            } else {
                Color.clear
            }
        }
    }
}
