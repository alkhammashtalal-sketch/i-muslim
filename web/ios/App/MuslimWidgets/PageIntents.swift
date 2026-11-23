import AppIntents
import SwiftUI
import WidgetKit

// «السابق» and «التالي» in the text widgets (add-on 0072-add247 §1.2, iOS 17+), and the adhkar widget's choice of
// categories in their order (§1.4). As the name's (NameIntent.swift): they run in the extension, turn the page kept in
// the App Group, and reload the widget; nothing opens and nothing leaves the device. Every title is a key with its
// English default (ITMS-90626), the keys in relay/w1/0072-review-queue/add247-widget-strings.json.

@available(iOS 17.0, *)
struct TurnWidgetPageIntent: AppIntent {
    static let title = LocalizedStringResource("widget.page.turn.title", defaultValue: "Turn the page")
    static let isDiscoverable: Bool = false
    static let openAppWhenRun: Bool = false

    @Parameter(title: LocalizedStringResource("widget.page.kind", defaultValue: "Widget")) var kind: String
    @Parameter(title: LocalizedStringResource("widget.name.page.size", defaultValue: "Size")) var family: String
    @Parameter(title: LocalizedStringResource("widget.page.item", defaultValue: "Item")) var item: String
    @Parameter(title: LocalizedStringResource("widget.name.page.pages", defaultValue: "Pages")) var pages: Int
    @Parameter(title: LocalizedStringResource("widget.page.step", defaultValue: "Step")) var step: Int

    init() {}

    init(kind: String, family: String, item: String, pages: Int, step: Int) {
        self.kind = kind
        self.family = family
        self.item = item
        self.pages = pages
        self.step = step
    }

    func perform() async throws -> some IntentResult {
        MWPageStore.turn(kind: kind, family: family, item: item, pages: pages, step: step)
        WidgetCenter.shared.reloadTimelines(ofKind: kind)
        return .result()
    }
}

/// The buttons' faces wrapped in their intents: the name's own (NameIntent.swift), the others' TurnWidgetPageIntent.
@available(iOS 17.0, *)
enum MWTurnButtons {
    static func make() -> (MWTurn, Int, NamePill) -> AnyView {
        { turn, step, face in
            if turn.kind == MuslimKind.name {
                if step < 0 {
                    return AnyView(Button(intent: PrevNamePageIntent(day: turn.item, family: turn.family, pages: turn.pages)) { face }.buttonStyle(.plain))
                }
                return AnyView(Button(intent: NextNamePageIntent(day: turn.item, family: turn.family, pages: turn.pages)) { face }.buttonStyle(.plain))
            }
            return AnyView(Button(intent: TurnWidgetPageIntent(kind: turn.kind, family: turn.family, item: turn.item, pages: turn.pages, step: step)) { face }
                .buttonStyle(.plain))
        }
    }
}

extension View {
    /// iOS 17: the pages turn in the widget. Before it: the first page, and a tap opens the item (add247 §1.2).
    @ViewBuilder func mwPaging() -> some View {
        if #available(iOS 17.0, *) {
            self.environment(\.mwInteractive, true).environment(\.mwTurnButton, MWTurnButtons.make())
        } else {
            self.environment(\.mwInteractive, false)
        }
    }
}

// MARK: - The adhkar widget's categories (add247 §1.4)

/// The order the reader chose in the widget, kept in the App Group for the app (WidgetBridgePlugin `adhkarOrder`,
/// web/src/native/widget-adhkar.ts), which writes it back as the order of new widgets.
enum AdhkarOrderShare {
    static let key = "adhkarWidget.order"

    static func save(_ ids: [String]) {
        guard !ids.isEmpty else { return }
        UserDefaults(suiteName: WidgetStore.group)?.set(ids.joined(separator: ","), forKey: key)
    }
}

@available(iOS 17.0, *)
struct AdhkarCategoryEntity: AppEntity {
    var id: String
    var name: String

    static let typeDisplayRepresentation = TypeDisplayRepresentation(name: LocalizedStringResource("widget.adhkar.category", defaultValue: "Adhkar"))
    static let defaultQuery = AdhkarCategoryQuery()

    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)") }

    /// Every category the app wrote, in its order; before the app writes them, the grid's seven.
    static func all() -> [AdhkarCategoryEntity] {
        if let a = WidgetStore.load()?.more?.adhkar {
            let byId = Dictionary(a.cats.map { ($0.id, $0) }, uniquingKeysWith: { x, _ in x })
            let ordered = a.order.compactMap { byId[$0] } + a.cats.filter { !a.order.contains($0.id) }
            return ordered.map { AdhkarCategoryEntity(id: $0.id, name: $0.name) }
        }
        return MawaqifView.buttons(WidgetStore.load()).filter { $0.id != "all" }.map { AdhkarCategoryEntity(id: $0.id, name: $0.name) }
    }
}

@available(iOS 17.0, *)
struct AdhkarCategoryQuery: EntityQuery {
    func entities(for identifiers: [String]) async throws -> [AdhkarCategoryEntity] {
        let all = AdhkarCategoryEntity.all()
        return identifiers.compactMap { id in all.first { $0.id == id } }
    }

    func suggestedEntities() async throws -> [AdhkarCategoryEntity] { AdhkarCategoryEntity.all() }
}

@available(iOS 17.0, *)
struct AdhkarWidgetIntent: WidgetConfigurationIntent {
    static let title = LocalizedStringResource("widget.adhkar.config.title", defaultValue: "Adhkar")
    static let description = IntentDescription(LocalizedStringResource("widget.adhkar.config.desc",
                                                                       defaultValue: "Choose the adhkar to show and put them in the order you like."))

    /// The chosen categories, in the order the reader set (the list in the widget's settings can be reordered).
    @Parameter(title: LocalizedStringResource("widget.adhkar.config.cats", defaultValue: "Adhkar, in order"))
    var categories: [AdhkarCategoryEntity]?

    init() {}
}

@available(iOS 17.0, *)
struct AdhkarEntry: TimelineEntry {
    let date: Date
    let data: WidgetData?
    let ids: [String]
}

@available(iOS 17.0, *)
struct AdhkarPagesProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> AdhkarEntry { AdhkarEntry(date: Date(), data: nil, ids: []) }

    func snapshot(for configuration: AdhkarWidgetIntent, in context: Context) async -> AdhkarEntry {
        AdhkarEntry(date: Date(), data: WidgetStore.load(), ids: configuration.categories?.map(\.id) ?? [])
    }

    func timeline(for configuration: AdhkarWidgetIntent, in context: Context) async -> Timeline<AdhkarEntry> {
        let ids = configuration.categories?.map(\.id) ?? []
        AdhkarOrderShare.save(ids)
        let data = WidgetStore.load()
        let now = Date()
        // The app's file changes with the language: read again at each day's start.
        let next = data?.days.first(where: { $0.start > now.ms }).map { Date(ms: $0.start) } ?? now.addingTimeInterval(6 * 3600)
        return Timeline(entries: [AdhkarEntry(date: now, data: data, ids: ids)], policy: .after(next))
    }
}

/// «أذكار» on iOS 17+ (add247 §1.4): the same kind as the grid of iOS 15–16 (MawaqifWidget), so a widget already placed
/// keeps its place; the categories chosen and ordered in its settings, their adhkar page by page.
@available(iOS 17.0, *)
struct MawaqifPagesWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: MuslimKind.mawaqif, intent: AdhkarWidgetIntent.self, provider: AdhkarPagesProvider()) { entry in
            AdhkarPagesEntryView(entry: entry)
                .muslimLook(MuslimEntry(date: entry.date, data: entry.data))
                .muslimBackground(MW.paperBase)
                .muslimURL("imuslim://mawaqif")
        }
        .configurationDisplayName(Gallery.name(MuslimKindName.mawaqif))
        .description(Gallery.desc(MuslimKindName.mawaqif))
        .supportedFamilies([.systemMedium, .systemLarge])
        .muslimNoMargins()
    }
}

/// The medium draws the medium board, the large the large.
@available(iOS 17.0, *)
struct AdhkarPagesEntryView: View {
    var entry: AdhkarEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        Looked { AdhkarPagesView(data: entry.data, ids: entry.ids, large: family != .systemMedium) }
    }
}
