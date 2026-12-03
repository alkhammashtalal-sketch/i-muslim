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
// - The sun moves in steps: an entry every ten minutes for three hours, every half hour to twelve, and at every prayer,
//   sunrise and change of the sky for three days (SunPath.timeline, add-on 0072-add279 §1-ب); built again within three
//   hours and after the place's midnight, and whenever the app writes the file (a new city: WidgetBridgePlugin reloads
//   every timeline). The countdown is the system's live timer.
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
        // add279 §1-ب: ten-minute steps for three hours, half hours to twelve, and every prayer, sunrise and change of the
        // sky for three days (SunPath.timeline), built again within three hours
        let horizon = now.ms + 72 * 3_600_000
        let days = data.days.filter { $0.end > now.ms && $0.start < horizon }
            .map { d in (start: d.start, times: Dictionary(d.times.map { ($0.key, $0.at) }, uniquingKeysWith: { a, _ in a })) }
        let dates = SunPath.timeline(now: now.ms, marks: SunPath.marks(days))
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
