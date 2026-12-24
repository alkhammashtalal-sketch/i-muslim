import SwiftUI
import WidgetKit

// The watch's widget extension (add-on 0072-add278 §2): two complications from the iPhone app's own times
// (Shared/WatchSlice.swift, kept by the watch app in its App Group): «الصلاة القادمة» and «التاريخ الهجري», circular,
// rectangular and inline (ComplicationViews.swift). The timeline has an entry at each moment its content changes (each
// prayer's time, each day's start); between them the countdown is the system's live timer, so nothing reloads every
// second. The watch app reloads the timelines when a new slice arrives.

struct SliceEntry: TimelineEntry {
    let date: Date
    let data: Data?
}

struct SliceProvider: TimelineProvider {
    func placeholder(in context: Context) -> SliceEntry { SliceEntry(date: Date(), data: WatchSlice.load()) }

    func getSnapshot(in context: Context, completion: @escaping (SliceEntry) -> Void) {
        completion(SliceEntry(date: Date(), data: WatchSlice.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SliceEntry>) -> Void) {
        let data = WatchSlice.load()
        // An entry now and at each change; asked for again after the last one, within a day at most (WatchSlice.timeline).
        let t = WatchSlice.timeline(data, now: Date().timeIntervalSince1970 * 1000)
        let entries = t.entries.map { SliceEntry(date: Date(timeIntervalSince1970: $0 / 1000), data: data) }
        completion(Timeline(entries: entries, policy: .after(Date(timeIntervalSince1970: t.reload / 1000))))
    }
}

/// Where a tap goes: the watch app, which shows the day's times.
private func face(_ e: SliceEntry) -> WatchFace {
    WatchFace(state: WatchSlice.state(e.data, now: e.date.timeIntervalSince1970 * 1000), date: e.date)
}

struct NextPrayerComplication: Widget {
    let kind = "muslim.watch.next"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SliceProvider()) { e in
            NextPrayerEntryView(entry: e)
        }
        .configurationDisplayName(Text(verbatim: Gallery.next))
        .description(Text(verbatim: Gallery.nextDesc))
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

struct NextPrayerEntryView: View {
    @Environment(\.widgetFamily) private var family
    var entry: SliceEntry

    var body: some View {
        let f = face(entry)
        Group {
            switch family {
            case .accessoryCircular: NextCircular(face: f)
            case .accessoryRectangular: NextRectangular(face: f)
            default: NextInline(face: f)
            }
        }
        .containerBackground(for: .widget) {
            if family == .accessoryCircular { AccessoryWidgetBackground() } else { Color.clear }
        }
    }
}

struct HijriComplication: Widget {
    let kind = "muslim.watch.hijri"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SliceProvider()) { e in
            HijriEntryView(entry: e)
        }
        .configurationDisplayName(Text(verbatim: Gallery.hijri))
        .description(Text(verbatim: Gallery.hijriDesc))
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

struct HijriEntryView: View {
    @Environment(\.widgetFamily) private var family
    var entry: SliceEntry

    var body: some View {
        let f = face(entry)
        Group {
            switch family {
            case .accessoryCircular: HijriCircular(face: f)
            case .accessoryRectangular: HijriRectangular(face: f)
            default: HijriInline(face: f)
            }
        }
        .containerBackground(for: .widget) {
            if family == .accessoryCircular { AccessoryWidgetBackground() } else { Color.clear }
        }
    }
}

/// «الإفطار» (Ramadan 1.4.0, r140/spec.md §3): the time left until iftar on a fasting day, else the next fasting day.
struct IftarComplication: Widget {
    let kind = "muslim.watch.iftar"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SliceProvider()) { e in
            IftarEntryView(entry: e)
        }
        .configurationDisplayName(Text(verbatim: Gallery.iftar))
        .description(Text(verbatim: Gallery.iftarDesc))
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

struct IftarEntryView: View {
    @Environment(\.widgetFamily) private var family
    var entry: SliceEntry

    var body: some View {
        let f = face(entry)
        Group {
            switch family {
            case .accessoryCircular: IftarCircular(face: f)
            case .accessoryRectangular: IftarRectangular(face: f)
            default: IftarInline(face: f)
            }
        }
        .containerBackground(for: .widget) {
            if family == .accessoryCircular { AccessoryWidgetBackground() } else { Color.clear }
        }
    }
}

/// The complications' names in the face's editor, in the watch's language (the iPhone widgets' own names;
/// ComplicationViews.swift WatchFallback.names).
enum Gallery {
    static var next: String { WatchFallback.name(0) }
    static var nextDesc: String { WatchFallback.name(1) }
    static var hijri: String { WatchFallback.name(2) }
    static var hijriDesc: String { WatchFallback.name(2) }
    static var iftar: String { WatchFallback.name(3) }
    static var iftarDesc: String { WatchFallback.name(4) }
}

@main
struct MuslimWatchWidgets: WidgetBundle {
    var body: some Widget {
        // add-on 0072-add282: the shamsa and the day's name first; 1.3.3's two stay («بسيط»)
        ShamsaComplication()
        NameCardComplication()
        NextPrayerComplication()
        HijriComplication()
        IftarComplication()
    }
}
