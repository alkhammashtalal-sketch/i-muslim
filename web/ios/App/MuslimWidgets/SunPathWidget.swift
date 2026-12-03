import SwiftUI
import WidgetKit

// «مسار الشمس» (add-on 0072-add255 §4, board SunWidget2; relay/w1/0072-review-queue/home-final/src gen4 ST, w_small,
// w_medium, w_large, w_lock_rect, w_lock_circle, strip; gen5 sunpath2 through sunpath_adapter; gen3 glyph): the sun on
// the day's path from Fajr to Isha (SunPath.swift, the hero's maths), the five prayers in a strip under it, the sky by
// the time of day, the live countdown to the next prayer, the place and the Hijri date. Small, medium, large, and the
// lock screen's rectangle and circle.
// - Order B in every language: the path and the strip run Fajr on the left to Isha on the right. Everything else follows
//   the reading direction of the app's language.
// - The data is the app's own file (WidgetData.swift): the times, the place and the Hijri date as the other prayer
//   widgets read them. The qibla's bearing (the large one's corner) is worked out from the place the file holds.
// - The sun moves in steps: an entry every ten minutes, all scheduled ahead; built again after the place's midnight, and
//   whenever the app writes the file (a new city: WidgetBridgePlugin reloads every timeline). The countdown is the
//   system's live timer.
// - A tap opens the app on the home.

enum SunPathKind {
    static let kind = "MuslimSunPath"
}

extension View {
    @ViewBuilder func sunPathBackground(_ entry: MuslimEntry) -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) { SunSky(data: entry.data, date: entry.date) }
        } else {
            self.background(SunSky(data: entry.data, date: entry.date))
        }
    }
}

// MARK: - The widget

struct SunPathProvider: TimelineProvider {
    func placeholder(in context: Context) -> MuslimEntry { MuslimEntry(date: Date(), data: nil) }

    func getSnapshot(in context: Context, completion: @escaping (MuslimEntry) -> Void) {
        completion(MuslimEntry(date: Date(), data: WidgetStore.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MuslimEntry>) -> Void) {
        let data = WidgetStore.load()
        let now = Date()
        guard let data = data, let day = data.day(at: now) else {
            completion(Timeline(entries: [MuslimEntry(date: now, data: data)], policy: .after(Date(ms: now.ms + WidgetReload.cap))))
            return
        }
        let prayers = data.days.flatMap { $0.times.filter { $0.prayer }.map { $0.at } }
        let dates = SunPath.entries(now: now.ms, until: day.end + 6 * 3_600_000, prayers: prayers)
        completion(Timeline(entries: dates.map { MuslimEntry(date: Date(ms: $0), data: data) },
                            policy: .after(Date(ms: WidgetReload.capped(day.end + 1000, now: now.ms)))))   // the place's midnight, or 3 hours (add279)
    }
}

struct SunPathWidget: Widget {
    static var families: [WidgetFamily] {
        if #available(iOS 16.0, *) {
            return [.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryCircular]
        }
        return [.systemSmall, .systemMedium, .systemLarge]
    }

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: SunPathKind.kind, provider: SunPathProvider()) { entry in
            SunPathEntryView(entry: entry)
        }
        .configurationDisplayName(Text("widget.sunpath.name"))
        .description(Text("widget.sunpath.desc"))
        .supportedFamilies(SunPathWidget.families)
        .muslimNoMargins()
    }
}

struct SunPathEntryView: View {
    var entry: MuslimEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        content.muslimURL("imuslim://today")
    }

    @ViewBuilder private var content: some View {
        if #available(iOS 16.0, *), family == .accessoryRectangular {
            SunPathRectangularView(data: entry.data, date: entry.date).muslimBackground(.clear)
        } else if #available(iOS 16.0, *), family == .accessoryCircular {
            SunPathCircularView(data: entry.data, date: entry.date).lockCircleBackground()
        } else if family == .systemSmall {
            SunPathSmallView(data: entry.data, date: entry.date).sunPathBackground(entry)
        } else if family == .systemMedium {
            SunPathMediumView(data: entry.data, date: entry.date).sunPathBackground(entry)
        } else {
            SunPathLargeView(data: entry.data, date: entry.date).sunPathBackground(entry)
        }
    }
}
