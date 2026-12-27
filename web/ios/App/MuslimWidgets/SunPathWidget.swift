import SwiftUI
import WidgetKit

// «مسار الشمس» (add-on 0072-add255 §4, board SunWidget2; relay/w1/0072-review-queue/home-final/src gen4 ST, w_small,
// w_medium, w_large, w_lock_rect, w_lock_circle, strip; gen5 sunpath2 through sunpath_adapter; gen3 glyph): the sun on
// the day's path from Fajr to Isha (SunPath.swift, the hero's maths), the five prayers in a strip under it, the sky by
// the time of day, the live countdown to the next prayer, the place and the Hijri date. Small, medium, large, and the
// lock screen's rectangle and circle.
// - Every part follows the reading direction of the app's language, never the phone's (Talal 13 Dec 21:40,
//   widget-manuscript.md (و); it was order B, Fajr on the left in every language): in Arabic and the other languages
//   written from the right, the path runs from Fajr on the right to Isha on the left and the strip starts with Fajr on the
//   right. The direction is set at the root of every size and look (sunPathDirection), and the paths are mirrored by
//   hand (SunDir.x), since a Path does not take the layout's direction.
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
    /// The app's language's direction at the widget's root, every size, look and the lock screen's: the language the app
    /// saved in the App Group (WidgetData.lang), or before any file the phone's own (MWFallback).
    func sunPathDirection(_ data: WidgetData?) -> some View {
        environment(\.layoutDirection, SunDir.rtl(data?.lang ?? MWFallback.lang) ? .rightToLeft : .leftToRight)
    }

    /// The occasion's ornament in the sky of the medium's and the large's boards A and B, past its corner, where the path never comes (it
    /// rises from the horizon under it) and no word stands. The small one's corner has the crescent, C's the path, and in the sky look the
    /// place's name: none there (seen on every size, 27 December 2026).
    func seasonInSky(_ data: WidgetData?, _ date: Date, board: CGSize = Board.medium) -> some View {
        let season = data?.season(at: date)
        return environment(\.mwSeason, season)
            .overlay(
                ModeReader {
                    GeometryReader { geo in SeasonMark(spot: .at(x: 38, w: 12), s: Board.scale(geo.size, board: board)) }
                }
                .environment(\.mwSeason, season)
            )
    }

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
        content.muslimURL("imuslim://today").sunPathDirection(entry.data)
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
