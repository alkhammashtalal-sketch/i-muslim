import SwiftUI
import WidgetKit

// The widgets added in 1.3.1 (add-on 0072-add246 §2–§3; relay/w1/home-design/widgets-1.3.1/LIST.md): «اليوم» (the
// date, the occasion, the weather and the next prayer; small, medium, large, and the lock screen's line, rectangle and
// circle), «الحديث القدسي لليوم» (medium, large, the lock screen's rectangle), «وِردي اليوم» (small, medium, the lock
// screen's ring and rectangle), «ختمتي» (small, the ring), «أيام الصيام» (small, medium), «شاركهم الأجر» (small,
// medium) and «اختصارات» (medium, large). Their views are in MoreViews.swift; their data is the app's
// (WidgetData.More), and «اليوم» alone asks Open-Meteo for the weather (WeatherFetch.swift).

enum MoreKind {
    static let day = "MuslimDay"
    static let qudsi = "MuslimQudsi"
    static let wird = "MuslimWird"
    static let khatma = "MuslimKhatma"
    static let fasting = "MuslimFasting"
    static let iftar = "MuslimIftar"
    static let shareAjr = "MuslimShareAjr"
    static let links = "MuslimLinks"
}

/// The gallery's names of the new widgets: the app's language from the data, else Arabic in Arabic and English in
/// every other language (add246 §5: never Arabic outside it).
enum MoreGallery {
    static let stored: [String: [String]] = {
        guard let names = WidgetStore.load()?.more?.names else { return [:] }
        return names.mapValues { [$0.name, $0.desc] }
    }()

    static let fallback: [String: [String: [String]]] = [
        "ar": [
            "day": ["اليوم", "التاريخ الهجري والميلادي والمناسبة، والطقس، والصلاة القادمة."],
            "qudsi": ["الحديث القدسي لليوم", "حديث قدسي كل يوم، برقمه وراويه."],
            "wird": ["وِردي اليوم", "حفظك ومراجعتك اليوم، وتقدّم خطتك."],
            "khatma": ["ختمتي", "ورد الختمة اليوم، وكم مضى منها."],
            "fasting": ["أيام الصيام", "الأيام القادمة في تقويم الصيام، بحكم كل يوم."],
            "iftar": ["الإفطار", "العدّ إلى الإفطار في أيام الصيام."],
            "shareAjr": ["شاركهم الأجر", "شارك تطبيق مسلم ومحتواه مع من تحب."],
            "links": ["اختصارات", "القبلة، ودروس الصلاة والوضوء، والقرآن، واسأل، بلمسة."],
        ],
        "en": [
            "day": ["The day", "The Hijri and Gregorian date and the occasion, the weather, and the next prayer."],
            "qudsi": ["Qudsi hadith of the day", "A qudsi hadith each day, with its number and narrator."],
            "wird": ["My portion today", "Today’s memorisation and review, and how far your plan has come."],
            "khatma": ["My khatma", "Today’s reading portion of your khatma, and how much is done."],
            "fasting": ["Fasting days", "The coming days of the fasting calendar, with what each one is."],
            "iftar": ["Iftar", "The countdown to iftar on fasting days."],
            "shareAjr": ["Share the reward", "Share the Muslim app and what it holds with those you love."],
            "links": ["Shortcuts", "The qibla, the prayer and ablution lessons, the Quran and Ask, in one tap."],
        ],
    ]

    static func name(_ key: String) -> String { text(key, 0) }
    static func desc(_ key: String) -> String { text(key, 1) }

    private static func text(_ key: String, _ i: Int) -> String {
        if let v = stored[key], v.count > i, !v[i].isEmpty { return v[i] }
        let table = fallback[MWFallback.lang == "ar" ? "ar" : "en"]
        return table?[key]?[i] ?? ""
    }
}

// MARK: - The look on every widget (add246 §2.4)

extension View {
    /// The widgets' look from the app (WidgetData.More.look; «السماء» when an older file has none) and the sky's state at
    /// the entry's moment, for the grounds of every widget.
    func muslimLook(_ entry: MuslimEntry) -> some View {
        let look = MWLook(rawValue: entry.data?.more?.look ?? "sky") ?? .sky
        return self
            .environment(\.mwLook, look)
            .environment(\.mwSkyNow, NameNow.sky(entry.data, entry.date))
            .modifier(SeasonLook(kind: entry.data?.season(at: entry.date)))
            .mwPaging()                         // the text widgets' pages (add-on 0072-add247 §1.2; PageIntents.swift)
    }
}

/// The occasion for the ornament on the frame (Theme.swift SeasonMark), in full colour and on the widget's own ground alone: a tinted or a
/// clear home screen would make a white shape of the picture, and StandBy takes the ground away.
struct SeasonLook: ViewModifier {
    var kind: String?

    func body(content: Content) -> some View {
        if #available(iOS 16.0, *) {
            content.modifier(SeasonLook16(kind: kind))
        } else {
            content.environment(\.mwSeason, kind)
        }
    }
}

@available(iOS 16.0, *)
private struct SeasonLook16: ViewModifier {
    var kind: String?
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.showsWidgetContainerBackground) private var showsBackground

    func body(content: Content) -> some View {
        content.environment(\.mwSeason, mode == .fullColor && showsBackground ? kind : nil)
    }
}

/// A paper widget in «السماء»: on the lapis mat (Theme.swift LookMat), at its family's board; as before in «classic».
struct Looked<Content: View>: View {
    var content: Content
    @Environment(\.widgetFamily) private var family

    init(@ViewBuilder content: () -> Content) { self.content = content() }

    var body: some View {
        let board = family == .systemSmall ? Board.small : family == .systemMedium ? Board.medium : Board.large
        let inner = content
        ModeReader { LookMat(board: board) { inner } }
    }
}

// MARK: - Timelines

enum MoreSchedule { case day, qudsi, daily, fasting }

struct MoreProvider: TimelineProvider {
    let schedule: MoreSchedule

    func placeholder(in context: Context) -> MuslimEntry { MuslimEntry(date: Date(), data: nil) }

    func getSnapshot(in context: Context, completion: @escaping (MuslimEntry) -> Void) {
        completion(MuslimEntry(date: Date(), data: WidgetStore.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MuslimEntry>) -> Void) {
        let data = WidgetStore.load()
        let now = Date()
        guard schedule == .day else {
            let dates = WidgetData.withSeason(MoreProvider.dates(schedule, data: data, now: now), data, now: now)
            let last = dates.last ?? now
            completion(Timeline(entries: dates.map { MuslimEntry(date: $0, data: data) },
                                policy: .after(Date(ms: WidgetReload.capped(last > now ? last.ms : now.ms + WidgetReload.cap, now: now.ms)))))
            return
        }
        // «اليوم»: the weather asked when due (at most every 30 minutes), then the entries; built again in 30 minutes.
        Task {
            await WidgetWeather.refreshIfDue(data, now: now)
            let dates = WidgetData.withSeason(MoreProvider.dates(.day, data: data, now: now), data, now: now)
            completion(Timeline(entries: dates.map { MuslimEntry(date: $0, data: data) },
                                policy: .after(now.addingTimeInterval(WidgetWeather.interval / 1000))))
        }
    }

    /// When the widget changes on its own. «اليوم»: every half hour for six hours (the forecast's hours), each prayer,
    /// each light of the sky and each day's start; the qudsi: each Riyadh day; the fasting days: each day's start, and the
    /// Fajr and Maghrib of a fasting day (the count to iftar starts and ends); the others: each day's start.
    static func dates(_ schedule: MoreSchedule, data: WidgetData?, now: Date) -> [Date] {
        var out: [Double] = [now.ms]
        guard let data = data else { return [now] }
        let t0 = now.ms
        let hour = 3_600_000.0
        switch schedule {
        case .day:
            var t = (t0 / (30 * 60_000)).rounded(.down) * 30 * 60_000 + 30 * 60_000
            while t < t0 + 6 * hour { out.append(t); t += 30 * 60_000 }
            for day in data.days where day.end > t0 && day.start < t0 + 36 * hour {
                if day.start > t0 { out.append(day.start) }
                for x in day.times where x.prayer && x.at > t0 && x.at < t0 + 36 * hour { out.append(x.at) }
                for k in day.sky ?? [] where k.at > t0 && k.at < t0 + 36 * hour { out.append(k.at) }
            }
        case .qudsi:
            for q in data.more?.qudsiDays ?? [] where q.start > t0 { out.append(q.start) }
        case .daily, .fasting:
            for day in data.days where day.start > t0 {
                out.append(day.start)
                if out.count > 3 { break }
            }
            if schedule == .fasting { out += IftarPlan.moments(data.more?.iftar, now: t0) }
        }
        return Array(Set(out)).sorted().prefix(120).map { Date(ms: $0) }
    }
}

// MARK: - «اليوم»

struct DayWidget: Widget {
    static var families: [WidgetFamily] {
        if #available(iOS 16.0, *) {
            return [.systemSmall, .systemMedium, .systemLarge, .accessoryInline, .accessoryRectangular, .accessoryCircular]
        }
        return [.systemSmall, .systemMedium, .systemLarge]
    }

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: MoreKind.day, provider: MoreProvider(schedule: .day)) { entry in
            DayEntryView(entry: entry).muslimLook(entry)
        }
        .configurationDisplayName(MoreGallery.name("day"))
        .description(MoreGallery.desc("day"))
        .supportedFamilies(DayWidget.families)
        .muslimNoMargins()
    }
}

struct DayEntryView: View {
    var entry: MuslimEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        content.muslimURL(entry.data?.day(at: entry.date) != nil ? "imuslim://today/calendar" : "imuslim://today")
    }

    @ViewBuilder private var content: some View {
        if #available(iOS 16.0, *), family == .accessoryInline {
            DayInlineView(data: entry.data, date: entry.date).muslimBackground(.clear)
        } else if #available(iOS 16.0, *), family == .accessoryRectangular {
            DayRectangularView(data: entry.data, date: entry.date).muslimBackground(.clear)
        } else if #available(iOS 16.0, *), family == .accessoryCircular {
            DayCircularView(data: entry.data, date: entry.date).lockCircleBackground()
        } else if family == .systemSmall {
            ModeReader { DaySmallView(data: entry.data, date: entry.date) }.muslimBackground(MW.skyMid)
        } else if family == .systemMedium {
            ModeReader { DayMediumView(data: entry.data, date: entry.date) }.muslimBackground(MW.skyMid)
        } else {
            ModeReader { DayLargeView(data: entry.data, date: entry.date) }.muslimBackground(MW.skyMid)
        }
    }
}

// MARK: - «الحديث القدسي لليوم»

struct QudsiWidget: Widget {
    static var families: [WidgetFamily] {
        if #available(iOS 16.0, *) { return [.systemMedium, .systemLarge, .accessoryRectangular] }
        return [.systemMedium, .systemLarge]
    }

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: MoreKind.qudsi, provider: MoreProvider(schedule: .qudsi)) { entry in
            QudsiEntryView(entry: entry).muslimLook(entry)
        }
        .configurationDisplayName(MoreGallery.name("qudsi"))
        .description(MoreGallery.desc("qudsi"))
        .supportedFamilies(QudsiWidget.families)
        .muslimNoMargins()
    }
}

struct QudsiEntryView: View {
    var entry: MuslimEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        content.muslimURL(MoreNow.qudsi(entry.data, entry.date).map { MWLink.qudsi($0.n) } ?? "imuslim://today")
    }

    @ViewBuilder private var content: some View {
        if #available(iOS 16.0, *), family == .accessoryRectangular {
            QudsiRectangularView(data: entry.data, date: entry.date).muslimBackground(.clear)
        } else {
            Looked { QudsiView(data: entry.data, date: entry.date, large: family == .systemLarge) }
                .muslimBackground(MW.paperBase)
        }
    }
}

// MARK: - «وِردي اليوم» and «ختمتي»

struct WirdWidget: Widget {
    static var families: [WidgetFamily] {
        if #available(iOS 16.0, *) { return [.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular] }
        return [.systemSmall, .systemMedium]
    }

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: MoreKind.wird, provider: MoreProvider(schedule: .daily)) { entry in
            WirdEntryView(entry: entry).muslimLook(entry)
        }
        .configurationDisplayName(MoreGallery.name("wird"))
        .description(MoreGallery.desc("wird"))
        .supportedFamilies(WirdWidget.families)
        .muslimNoMargins()
    }
}

struct WirdEntryView: View {
    var entry: MuslimEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        content.muslimURL(entry.data?.more?.wird?.url ?? "imuslim://today/wird")
    }

    @ViewBuilder private var content: some View {
        if #available(iOS 16.0, *), family == .accessoryCircular {
            let w = entry.data?.more?.wird
            LockRingView(fraction: w?.fraction ?? 0, label: w.map { MoreNow.latinTo("\($0.done)", digits: entry.data?.tasbih.digits ?? "") } ?? "–",
                         title: w?.title ?? (entry.data?.more?.labels.wird ?? ""))
                .lockCircleBackground()
        } else if #available(iOS 16.0, *), family == .accessoryRectangular {
            WirdRectangularView(data: entry.data).muslimBackground(.clear)
        } else {
            ModeReader { WirdView(data: entry.data, date: entry.date, medium: family == .systemMedium) }
                .muslimBackground(MW.paperBase)
        }
    }
}

struct KhatmaWidget: Widget {
    static var families: [WidgetFamily] {
        if #available(iOS 16.0, *) { return [.systemSmall, .accessoryCircular] }
        return [.systemSmall]
    }

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: MoreKind.khatma, provider: MoreProvider(schedule: .daily)) { entry in
            KhatmaEntryView(entry: entry).muslimLook(entry)
        }
        .configurationDisplayName(MoreGallery.name("khatma"))
        .description(MoreGallery.desc("khatma"))
        .supportedFamilies(KhatmaWidget.families)
        .muslimNoMargins()
    }
}

struct KhatmaEntryView: View {
    var entry: MuslimEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        content.muslimURL(entry.data?.more?.khatma?.url ?? "imuslim://quran")
    }

    @ViewBuilder private var content: some View {
        if #available(iOS 16.0, *), family == .accessoryCircular {
            let k = entry.data?.more?.khatma
            LockRingView(fraction: k?.fraction ?? 0, label: k.map { MoreNow.latinTo("\($0.done)", digits: entry.data?.tasbih.digits ?? "") } ?? "–",
                         title: k?.title ?? "")
                .lockCircleBackground()
        } else {
            ModeReader { KhatmaView(data: entry.data) }.muslimBackground(MW.paperBase)
        }
    }
}

// MARK: - «أيام الصيام», «شاركهم الأجر», «اختصارات»

struct FastingDaysWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: MoreKind.fasting, provider: MoreProvider(schedule: .fasting)) { entry in
            FastingEntryView(entry: entry).muslimLook(entry)
        }
        .configurationDisplayName(MoreGallery.name("fasting"))
        .description(MoreGallery.desc("fasting"))
        .supportedFamilies([.systemSmall, .systemMedium])
        .muslimNoMargins()
    }
}

struct FastingEntryView: View {
    var entry: MuslimEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        ModeReader { FastingDaysView(data: entry.data, date: entry.date, medium: family == .systemMedium) }
            .muslimBackground(MW.paperBase)
            .muslimURL(url)
    }

    /// The Ramadan page while the count runs on one of its days; the calendar as before.
    private var url: String {
        if case .counting(let d) = IftarPlan.state(entry.data?.more?.iftar, now: entry.date.ms) { return d.url }
        return "imuslim://today/calendar"
    }
}

/// «الإفطار» on the Lock Screen (Ramadan 1.4.0, r140/spec.md §3): the same count in a rectangle and a circle; on a day with
/// no fast, the next fasting day.
@available(iOS 16.0, *)
struct IftarWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: MoreKind.iftar, provider: MoreProvider(schedule: .fasting)) { entry in
            IftarEntryView(entry: entry).muslimLook(entry)
        }
        .configurationDisplayName(MoreGallery.name("iftar"))
        .description(MoreGallery.desc("iftar"))
        .supportedFamilies([.accessoryRectangular, .accessoryCircular])
        .muslimNoMargins()
    }
}

@available(iOS 16.0, *)
struct IftarEntryView: View {
    var entry: MuslimEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        content.muslimURL(url)
    }

    private var url: String {
        switch IftarPlan.state(entry.data?.more?.iftar, now: entry.date.ms) {
        case .counting(let d), .next(let d): return d.url
        case .none: return "imuslim://today/calendar"
        }
    }

    @ViewBuilder private var content: some View {
        if family == .accessoryCircular {
            IftarCircularView(data: entry.data, date: entry.date).lockCircleBackground()
        } else {
            IftarRectangularView(data: entry.data, date: entry.date).muslimBackground(.clear)
        }
    }
}

struct ShareAjrWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: MoreKind.shareAjr, provider: MoreProvider(schedule: .daily)) { entry in
            ShareAjrEntryView(entry: entry).muslimLook(entry)
        }
        .configurationDisplayName(MoreGallery.name("shareAjr"))
        .description(MoreGallery.desc("shareAjr"))
        .supportedFamilies([.systemSmall, .systemMedium])
        .muslimNoMargins()
    }
}

struct ShareAjrEntryView: View {
    var entry: MuslimEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        ModeReader { ShareAjrView(data: entry.data, medium: family == .systemMedium) }
            .muslimBackground(MW.skyMid)
            .muslimURL(entry.data?.more?.share.url ?? "imuslim://today")
    }
}

struct LinksWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: MoreKind.links, provider: MoreProvider(schedule: .daily)) { entry in
            LinksEntryView(entry: entry).muslimLook(entry)
        }
        .configurationDisplayName(MoreGallery.name("links"))
        .description(MoreGallery.desc("links"))
        .supportedFamilies([.systemMedium, .systemLarge])
        .muslimNoMargins()
    }
}

struct LinksEntryView: View {
    var entry: MuslimEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        ModeReader { LinksView(data: entry.data, large: family == .systemLarge) }
            .muslimBackground(MW.paperBase)
            .muslimURL("imuslim://today")
    }
}

/// The widgets of 1.3.1, after the ten (MuslimHomeWidgets) in the gallery.
struct MuslimMoreWidgets: WidgetBundle {
    var body: some Widget {
        DayWidget()
        QudsiWidget()
        WirdWidget()
        KhatmaWidget()
        FastingDaysWidget()
        ShareAjrWidget()
        LinksWidget()
        // the Lock Screen's «الإفطار» (Ramadan 1.4.0). 16.1 and not 16.0: a bundle's own «if #available» came with 16.1, and under it
        // the system's builder ends the extension («Fatal error: Unavailable»), every widget with it, on every iPhone from 16.0 on
        // (Xcode 27's warning, proved on the Mac, 26 December 2026; worker/test/widget-bundle-1226.test.ts)
        if #available(iOS 16.1, *) { IftarWidget() }
        // «مسار الشمس» follows in each bundle (Widgets.swift): on iOS 17+ with its looks (SunPathLook.swift)
    }
}
