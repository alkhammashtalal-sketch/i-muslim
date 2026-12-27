import AppIntents
import SwiftUI
import WidgetKit

// «المظهر» of «مسار الشمس» (relay/w1/topics/widget-manuscript.md §ب, Talal 6 Dec): chosen in «Edit Widget» (an
// AppIntentConfiguration), no new screen in the app. Three manuscript looks, all approved (ManuscriptSun.swift), A the
// default, and the sky look before them kept as a choice (Talal's rule: no earlier design is deleted; SunPathViews.swift).
// - iOS 17 and later: this widget, of the same kind (MuslimSunPath), so a placed widget keeps its place; before iOS 17
//   the sky widget as it was (SunPathWidget, StaticConfiguration). The bundles choose (Widgets.swift).
// - The same timeline and data: SunPathProvider's own entries, each with the chosen look.
// - The lock screen's rectangle and circle keep their one drawing, whatever the look.
// Every title is a key with its English default, translated in the String Catalog (ITMS-90626, as NameIntent.swift).

@available(iOS 17.0, *)
enum SunPathLook: String, AppEnum {
    case lapis, gilded, shamsa, sky

    static let typeDisplayRepresentation = TypeDisplayRepresentation(name: LocalizedStringResource("widget.sunpath.look", defaultValue: "Look"))
    static let caseDisplayRepresentations: [SunPathLook: DisplayRepresentation] = [
        .lapis: DisplayRepresentation(title: LocalizedStringResource("widget.sunpath.look.lapis", defaultValue: "Lapis and paper")),
        .gilded: DisplayRepresentation(title: LocalizedStringResource("widget.sunpath.look.gilded", defaultValue: "Gilded page")),
        .shamsa: DisplayRepresentation(title: LocalizedStringResource("widget.sunpath.look.shamsa", defaultValue: "Sun medallion")),
        .sky: DisplayRepresentation(title: LocalizedStringResource("widget.sunpath.look.sky", defaultValue: "The sky")),
    ]

    /// The manuscript look, or nil for the sky.
    var manuscript: MSLook? { MSLook(rawValue: rawValue) }
}

@available(iOS 17.0, *)
struct SunPathLookIntent: WidgetConfigurationIntent {
    static let title = LocalizedStringResource("widget.sunpath.name", defaultValue: "Sun path")

    /// A, lapis over paper, unless another is chosen.
    @Parameter(title: LocalizedStringResource("widget.sunpath.look", defaultValue: "Look"), default: .lapis)
    var look: SunPathLook

    init() {}
}

@available(iOS 17.0, *)
struct SunLookEntry: TimelineEntry {
    let date: Date
    let data: WidgetData?
    let look: SunPathLook
}

@available(iOS 17.0, *)
struct SunPathLookProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> SunLookEntry { SunLookEntry(date: Date(), data: nil, look: .lapis) }

    func snapshot(for configuration: SunPathLookIntent, in context: Context) async -> SunLookEntry {
        SunLookEntry(date: Date(), data: WidgetStore.load(), look: configuration.look)
    }

    /// SunPathProvider's timeline as it is (its steps, its marks and its reload), each entry with the look.
    func timeline(for configuration: SunPathLookIntent, in context: Context) async -> Timeline<SunLookEntry> {
        let look = configuration.look
        return await withCheckedContinuation { done in
            SunPathProvider().getTimeline(in: context) { t in
                done.resume(returning: Timeline(entries: t.entries.map { SunLookEntry(date: $0.date, data: $0.data, look: look) }, policy: t.policy))
            }
        }
    }
}

@available(iOS 17.0, *)
struct SunPathLookWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: SunPathKind.kind, intent: SunPathLookIntent.self, provider: SunPathLookProvider()) { entry in
            SunPathLookEntryView(entry: entry)
        }
        .configurationDisplayName(Text("widget.sunpath.name"))
        .description(Text("widget.sunpath.desc"))
        .supportedFamilies(SunPathWidget.families)
        .muslimNoMargins()
    }
}

@available(iOS 17.0, *)
struct SunPathLookEntryView: View {
    var entry: SunLookEntry
    @Environment(\.widgetFamily) private var family

    private var msSize: MSSize? {
        switch family {
        case .systemSmall: return .small
        case .systemMedium: return .medium
        case .systemLarge: return .large
        default: return nil
        }
    }

    var body: some View {
        if let look = entry.look.manuscript, let size = msSize, let m = MSModel.make(entry.data, entry.date) {
            ModeReader { ManuscriptSunView(look: look, size: size, m: m) }
                // (A and B, whose sky is empty there; in C the path itself stands in that corner)
                .seasonInSky(size != .small && entry.look != .shamsa ? entry.data : nil, entry.date, board: size == .large ? Board.large : Board.medium)
                .containerBackground(for: .widget) { MSGround(look: look, size: size, night: m.night) }
                .muslimURL("imuslim://today")
                .sunPathDirection(entry.data)
        } else {
            // the sky look, the lock screen, and no place or times yet: the widget as it was
            SunPathEntryView(entry: MuslimEntry(date: entry.date, data: entry.data))
        }
    }
}
