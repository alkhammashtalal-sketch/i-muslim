import SwiftUI

// The widgets added in 1.3.1 (add-on 0072-add246 §2–§3; relay/w1/home-design/widgets-1.3.1/LIST.md and its boards), in
// the home's «السماء»: the lapis with the hour's light, the gold, the frame and the stars, the paper of the cards.
// Pure SwiftUI on plain values (WidgetData, a Date), as Views.swift, so the renderer draws the same views for the
// boards. Every text comes ready from the app's file (WidgetData.More, web/src/native/widget-more.ts) or the reading of
// Open-Meteo (WeatherFetch.swift); nothing religious is written here. Contrast: the lines on the sky stand on the
// lapis dusk (MW.dusk at 0.55 or more under them), the lines on the paper are the paper widgets' AA inks.

// MARK: - Reading

enum MoreNow {
    static func qudsi(_ data: WidgetData?, _ date: Date) -> WidgetData.QudsiDay? {
        let t = date.ms
        return data?.more?.qudsiDays.first { $0.start <= t && t < $0.end }
    }

    /// The sky's state at the moment (night … maghrib), from the day's moments; the night with no place.
    static func sky(_ data: WidgetData?, _ date: Date) -> String { NameNow.sky(data, date) }

    /// The temperature in the app's digits, rounded, with a true minus sign: «٢٧°», «−٣°».
    static func temp(_ c: Double?, digits: String) -> String? {
        guard let c = c, c.isFinite else { return nil }
        let n = Int(c.rounded())
        return (n < 0 ? "−" : "") + MWDigits.write(abs(n), digits) + "°"
    }

    /// A clock time in the app's language and digits («١٠:٣٠ ص»), for «آخر قراءة {t}».
    static func clock(_ ms: Double, data: WidgetData) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: SpokenTime.tag(data.lang))
        f.timeZone = data.timeZone
        f.dateStyle = .none
        f.timeStyle = .short
        return latinTo(f.string(from: Date(ms: ms)), digits: data.tasbih.digits)
    }

    static func latinTo(_ text: String, digits: String) -> String {
        let set = Array(digits)
        guard set.count == 10 else { return text }
        return String(text.map { ch -> Character in
            guard let v = ch.wholeNumberValue, ch.isASCII else { return ch }
            return set[v]
        })
    }

    static func fill(_ template: String, _ key: String, _ value: String) -> String {
        template.replacingOccurrences(of: "{\(key)}", with: value)
    }

    /// SF Symbols for the four states, by day and by night.
    static func symbol(_ state: String, night: Bool) -> String {
        switch state {
        case "clear": return night ? "moon.stars.fill" : "sun.max.fill"
        case "partly": return night ? "cloud.moon.fill" : "cloud.sun.fill"
        case "rain": return "cloud.rain.fill"
        default: return "cloud.fill"
        }
    }

    static func isNight(_ sky: String) -> Bool { sky == "night" }
}

/// What the widget says of the weather at its moment: the state's word and the temperature, and «آخر قراءة {t}» when
/// the reading is not fresh. Nil: no reading (the widget shows the date alone).
struct WeatherLine {
    var state: String
    var word: String
    var temp: String?
    var symbol: String
    var stale: String?

    init?(_ data: WidgetData?, _ date: Date) {
        guard let data = data, let more = data.more, let r = WidgetWeather.reading(data, at: date) else { return nil }
        state = r.state
        word = more.labels.weather[r.state] ?? ""
        temp = MoreNow.temp(r.temp, digits: data.tasbih.digits)
        symbol = MoreNow.symbol(r.state, night: MoreNow.isNight(MoreNow.sky(data, date)))
        stale = r.stale ? MoreNow.fill(more.labels.lastReading, "t", MoreNow.clock(r.fetched, data: data)) : nil
    }

    /// «صحو ✦ ٢٧°», as under the home's date.
    var text: String { [word, temp].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " ✦ ") }
}

/// The gold of the lines on the weather's sky: the countdown's light gold, 4.5:1 or more on every weather in every light
/// (contrast.json), where the frame's gold #e2c27c gave 4.0:1 under the morning's clouds.
enum MoreInk {
    static let gold = MW.countdown
}

// MARK: - The sky of «اليوم»: the painting's lapis, the hour's light, the weather over it, the dusk under the lines

struct WeatherSky: View {
    var state: String?
    var skyNow: String
    var s: CGFloat
    var clear: [SkyClear] = []
    var seed: UInt32 = 41
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        if fullColor { ground }
    }

    private var ground: some View {
        ZStack {
            // the painting and the hour's light, then the weather, then the dusk over all of it (Theme.swift MW.dusk*)
            SkyBackground(s: s, clear: state == "rain" || state == "cloudy" ? [.rect(0, 0, 1, 1)] : clear, seed: seed)
                .environment(\.mwLook, .classic)
            SkyLight(state: skyNow, s: s)
            switch state {
            case "partly":
                Clouds(s: s, count: 2, opacity: 0.12)
            case "cloudy":
                Color(hex: 0x2a3550, alpha: 0.34)
                Clouds(s: s, count: 4, opacity: 0.12)
            case "rain":
                Color(hex: 0x1d2740, alpha: 0.44)
                Clouds(s: s, count: 4, opacity: 0.1)
                Rain(s: s)
            default:
                EmptyView()
            }
            LinearGradient(stops: [.init(color: MW.dusk.opacity(MW.duskTop), location: 0),
                                   .init(color: MW.dusk.opacity(MW.duskMid), location: 0.5),
                                   .init(color: MW.dusk.opacity(MW.duskFoot), location: 1)],
                           startPoint: .top, endPoint: .bottom)
        }
        .compositingGroup()
        .accessibilityHidden(true)
    }
}

/// Soft clouds in the upper sky, drawn, no picture: blurred ellipses in the painting's pearl.
struct Clouds: View {
    var s: CGFloat
    var count: Int
    var opacity: Double

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width, h = geo.size.height
            let places: [(CGFloat, CGFloat, CGFloat)] = [(0.22, 0.16, 0.5), (0.72, 0.1, 0.42), (0.5, 0.3, 0.56), (0.9, 0.34, 0.36)]
            ZStack {
                ForEach(0..<min(count, places.count), id: \.self) { i in
                    let p = places[i]
                    Ellipse()
                        .fill(Color(hex: 0xe6ecf7, alpha: opacity))
                        .frame(width: w * p.2, height: w * p.2 * 0.32)
                        .blur(radius: 9 * s)
                        .position(x: w * p.0, y: h * p.1)
                }
            }
        }
        .allowsHitTesting(false)
    }
}

/// Rain: fine slanted strokes in the upper two thirds.
struct Rain: View {
    var s: CGFloat

    var body: some View {
        GeometryReader { geo in
            Path { p in
                let w = geo.size.width, h = geo.size.height * 0.7
                var a: UInt32 = 7
                func next() -> CGFloat { a = a &* 1_103_515_245 &+ 12345; return CGFloat((a >> 8) & 0xffff) / 65535 }
                for _ in 0..<Int(max(12, w * h / (900 * s * s))) {
                    let x = next() * w, y = next() * h
                    p.move(to: CGPoint(x: x, y: y))
                    p.addLine(to: CGPoint(x: x - 3 * s, y: y + 9 * s))
                }
            }
            .stroke(Color(hex: 0xcfe0ff, alpha: 0.3), lineWidth: max(0.6, 0.9 * s))
        }
        .allowsHitTesting(false)
    }
}

/// The weather's symbol in gold (the sun) or pearl (the clouds); one ink in the tinted modes.
struct WeatherGlyph: View {
    var symbol: String
    var size: CGFloat
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: size, weight: .regular))
            .foregroundColor(fullColor ? (symbol.hasPrefix("sun") || symbol.hasPrefix("moon") ? MW.gold2 : MW.paper) : .white)
            .accessibilityHidden(true)
    }
}

// MARK: - «اليوم»: small

struct DaySmallView: View {
    var data: WidgetData?
    var date: Date
    @Environment(\.mwLiveTimers) private var live

    var body: some View {
        if let data = data, let day = data.day(at: date) {
            let wx = WeatherLine(data, date)
            MWCanvas(board: Board.small, rtl: data.rtl, lang: data.lang) { s, _ in
                ZStack {
                    WeatherSky(state: wx?.state, skyNow: MoreNow.sky(data, date), s: s,
                               clear: [.rect(0, 0, 1, 0.24), .rect(0.15, 0.2, 0.7, 0.5), .rect(0, 0.74, 1, 0.26)])
                    VStack(spacing: 0) {
                        HStack(spacing: 5 * s) {
                            if let wx = wx {
                                WeatherGlyph(symbol: wx.symbol, size: 13 * s)
                                Text(wx.temp ?? wx.word)
                                    .font(MWFont.plex(13 * s, .semibold))
                                    .foregroundColor(MW.paper)
                            }
                            Spacer(minLength: 0)
                            Text(day.weekday)
                                .font(MWFont.plex(11 * s, .medium))
                                .foregroundColor(MW.paper)
                        }
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        Spacer(minLength: 0)
                        Text(day.hijri.day)
                            .font(MWFont.plex(44 * s, .bold))
                            .foregroundColor(MW.paper)
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                            .frame(height: 46 * s)
                        Text([day.hijri.month, day.hijri.year].filter { !$0.isEmpty }.joined(separator: " "))
                            .font(MWFont.plex(12 * s, .semibold))
                            .foregroundColor(MoreInk.gold)
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                        if let stale = wx?.stale {
                            Text(stale)
                                .font(MWFont.plex(9.5 * s))
                                .foregroundColor(MW.paper)
                                .lineLimit(1)
                                .minimumScaleFactor(0.6)
                                .padding(.top, 1 * s)
                        }
                        Spacer(minLength: 0)
                        nextLine(data, s)
                    }
                    .padding(.horizontal, 14 * s)
                    .padding(.vertical, 13 * s)
                    // (no ornament: the weather stands in one corner and the day's name in the other)
                    InsetFrame(color: MW.frameOnSky, s: s, season: .none)
                }
                .accessibilityElement(children: .combine)
            }
        } else {
            QuietCard(text: data?.labels.openApp ?? MWFallback.openApp, ground: .sky, board: Board.small,
                      rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
        }
    }

    @ViewBuilder private func nextLine(_ data: WidgetData, _ s: CGFloat) -> some View {
        if let next = data.nextPrayer(after: date) {
            HStack(spacing: 4 * s) {
                Text(next.time.name)
                    .font(MWFont.plex(12 * s, .semibold))
                    .foregroundColor(MW.paper)
                Text(next.time.text)
                    .font(MWFont.plex(12 * s))
                    .foregroundColor(MW.countdown)
            }
            .lineLimit(1)
            .minimumScaleFactor(0.6)
        } else {
            Text(data.day(at: date)?.gregorianShort ?? "")
                .font(MWFont.plex(11.5 * s, .medium))
                .foregroundColor(MW.paper)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
        }
    }
}

// MARK: - «اليوم»: medium

struct DayMediumView: View {
    var data: WidgetData?
    var date: Date
    @Environment(\.mwLiveTimers) private var live

    var body: some View {
        if let data = data, let day = data.day(at: date) {
            let wx = WeatherLine(data, date)
            MWCanvas(board: Board.medium, rtl: data.rtl, lang: data.lang) { s, _ in
                ZStack {
                    WeatherSky(state: wx?.state, skyNow: MoreNow.sky(data, date), s: s,
                               clear: [.rect(0, 0, 0.72, 1), .rect(0.7, 0, 0.3, 0.75)])
                    HStack(alignment: .top, spacing: 10 * s) {
                        VStack(alignment: .leading, spacing: 0) {
                            Text(day.hijri.text)
                                .font(MWFont.plex(19 * s, .bold))
                                .foregroundColor(MW.paper)
                            Text(day.gregorian)
                                .font(MWFont.plex(12.5 * s))
                                .foregroundColor(MW.paper)
                                .padding(.top, 2 * s)
                            if let occ = day.occasion {
                                Text("✦ " + occ)
                                    .font(MWFont.plex(12 * s, .semibold))
                                    .foregroundColor(MoreInk.gold)
                                    .padding(.top, 5 * s)
                            }
                            Spacer(minLength: 0)
                            if let next = data.nextPrayer(after: date) {
                                HStack(alignment: .firstTextBaseline, spacing: 6 * s) {
                                    Text(next.time.name + " " + next.time.text)
                                        .font(MWFont.plex(13 * s, .semibold))
                                        .foregroundColor(MW.paper)
                                    Countdown.text(to: next.at, now: date, live: live, digits: live ? nil : MWDigits.of(next.time.text))
                                        .font(MWFont.plex(13 * s, .semibold))
                                        .foregroundColor(MW.countdown)
                                        // the reader's digits, as every other number on the widget and the lock screen (add-on 0072-add279 §1)
                                        .environment(\.locale, MWDigits.locale(MWDigits.of(next.time.text)))
                                }
                            } else if data.place == nil {
                                Text(data.labels.noPlace)
                                    .font(MWFont.plex(12 * s))
                                    .foregroundColor(MW.paper)
                            }
                        }
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        if let wx = wx {
                            VStack(spacing: 2 * s) {
                                WeatherGlyph(symbol: wx.symbol, size: 30 * s)
                                Text(wx.temp ?? "")
                                    .font(MWFont.plex(24 * s, .bold))
                                    .foregroundColor(MW.paper)
                                Text(wx.word)
                                    .font(MWFont.plex(11.5 * s, .medium))
                                    .foregroundColor(MW.paper)
                                if let stale = wx.stale {
                                    Text(stale)
                                        .font(MWFont.plex(9.5 * s))
                                        .foregroundColor(MW.paper)
                                        .multilineTextAlignment(.center)
                                }
                            }
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                            .frame(width: 96 * s)
                        }
                    }
                    .padding(.horizontal, 20 * s)
                    .padding(.vertical, 16 * s)
                    InsetFrame(color: MW.frameOnSky, s: s, season: .hang(14))
                }
                .accessibilityElement(children: .combine)
            }
        } else {
            QuietCard(text: data?.labels.openApp ?? MWFallback.openApp, ground: .sky, board: Board.medium,
                      rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
        }
    }
}

// MARK: - «اليوم»: large (the sky above as the home's top, the day's five prayers on the paper under the gold band)

struct DayLargeView: View {
    var data: WidgetData?
    var date: Date

    var body: some View {
        if let data = data, let day = data.day(at: date) {
            let wx = WeatherLine(data, date)
            let next = data.nextPrayer(after: date)
            MWCanvas(board: Board.large, rtl: data.rtl, lang: data.lang) { s, size in
                VStack(spacing: 0) {
                    ZStack {
                        WeatherSky(state: wx?.state, skyNow: MoreNow.sky(data, date), s: s,
                                   clear: [.rect(0, 0, 1, 0.18), .rect(0.2, 0.15, 0.6, 0.85)])
                        VStack(spacing: 0) {
                            Text(data.place?.name ?? day.weekday)
                                .font(MWFont.plex(13 * s, .semibold))
                                .foregroundColor(MW.paper)
                            Text(day.hijri.day)
                                .font(MWFont.plex(62 * s, .bold))
                                .foregroundColor(MW.paper)
                                .frame(height: 66 * s)
                            Text([day.hijri.month, day.hijri.year].filter { !$0.isEmpty }.joined(separator: " "))
                                .font(MWFont.plex(16 * s, .semibold))
                                .foregroundColor(MoreInk.gold)
                            Text(day.gregorian)
                                .font(MWFont.plex(12 * s))
                                .foregroundColor(MW.paper)
                                .padding(.top, 2 * s)
                            if let wx = wx {
                                HStack(spacing: 6 * s) {
                                    WeatherGlyph(symbol: wx.symbol, size: 14 * s)
                                    Text(wx.text)
                                        .font(MWFont.plex(14 * s, .semibold))
                                        .foregroundColor(MW.paper)
                                }
                                .padding(.top, 5 * s)
                                if let stale = wx.stale {
                                    Text(stale)
                                        .font(MWFont.plex(10 * s))
                                        .foregroundColor(MW.paper)
                                }
                            }
                        }
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        .padding(.horizontal, 20 * s)
                    }
                    .frame(height: size.height * 0.62)
                    GoldBand(s: s)
                    ZStack {
                        PaperBackground(s: s)
                        VStack(spacing: 6 * s) {
                            if let occ = day.occasion {
                                Text("✦ " + occ)
                                    .font(MWFont.plex(12 * s, .semibold))
                                    .foregroundColor(MW.goldInk)
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.6)
                            }
                            HStack(spacing: 4 * s) {
                                ForEach(day.times.filter { $0.prayer }, id: \.key) { t in
                                    let isNext = next.map { $0.time.at == t.at } ?? false
                                    VStack(spacing: 1 * s) {
                                        Text(t.sunan?.name ?? t.name)
                                            .font(MWFont.plex(11.5 * s, .semibold))
                                        Text(t.text)
                                            .font(MWFont.plex(12 * s))
                                    }
                                    .foregroundColor(isNext ? TimeRow.onGold : MW.ink)
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.55)
                                    .padding(.vertical, 5 * s)
                                    .frame(maxWidth: .infinity)
                                    .background(RoundedRectangle(cornerRadius: 8 * s)
                                        .fill(isNext ? LinearGradient(colors: [Color(hex: 0xd8b064), Color(hex: 0xb88a35)], startPoint: .top, endPoint: .bottom)
                                                     : LinearGradient(colors: [.clear], startPoint: .top, endPoint: .bottom)))
                                }
                            }
                            if day.times.isEmpty {
                                Text(data.labels.noPlace)
                                    .font(MWFont.plex(12.5 * s))
                                    .foregroundColor(MW.ink)
                            }
                        }
                        .padding(.horizontal, 16 * s)
                    }
                }
                .overlay(InsetFrame(color: MW.frameOnSky, s: s, season: .hang(14)))
                .accessibilityElement(children: .combine)
            }
        } else {
            QuietCard(text: data?.labels.openApp ?? MWFallback.openApp, ground: .sky, board: Board.large,
                      rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
        }
    }
}

// MARK: - «اليوم» on the lock screen: the date and the weather together

struct DayInlineView: View {
    var data: WidgetData?
    var date: Date

    var body: some View {
        let day = data?.day(at: date)
        let wx = WeatherLine(data, date)
        if let wx = wx {
            // the line's symbol and text: «☀ ٢٧° · ٣ جمادى الآخرة»
            Label {
                Text([wx.temp, day?.hijri.text].compactMap { $0 }.joined(separator: " · "))
            } icon: {
                Image(systemName: wx.symbol)
            }
        } else {
            Text(day?.hijri.text ?? (data?.labels.openApp ?? MWFallback.openApp))
        }
    }
}

struct DayRectangularView: View {
    var data: WidgetData?
    var date: Date

    var body: some View {
        let day = data?.day(at: date)
        let wx = WeatherLine(data, date)
        VStack(alignment: .leading, spacing: 0) {
            Text(day?.hijri.text ?? (data?.labels.openApp ?? MWFallback.openApp))
                .font(MWFont.plex(15, .bold))
                .mwAccentable()
            if let day = day {
                Text(day.gregorianShort)
                    .font(MWFont.plex(12, .medium))
                    .opacity(0.85)
            }
            if let wx = wx {
                HStack(spacing: 4) {
                    Image(systemName: wx.symbol).font(.system(size: 12))
                    Text(wx.text).font(MWFont.plex(12, .semibold))
                }
                .mwAccentable()
            } else if let occ = day?.occasion {
                Text(occ).font(MWFont.plex(11)).opacity(0.85)
            }
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .environment(\.layoutDirection, (data?.rtl ?? MWFallback.rtl) ? .rightToLeft : .leftToRight)
    }
}

struct DayCircularView: View {
    var data: WidgetData?
    var date: Date

    var body: some View {
        let day = data?.day(at: date)
        let wx = WeatherLine(data, date)
        VStack(spacing: 0) {
            if let wx = wx {
                Image(systemName: wx.symbol)
                    .font(.system(size: 15))
                    .mwAccentable()
                Text(wx.temp ?? "")
                    .font(MWFont.plex(15, .bold))
            } else {
                Text(day?.hijri.day ?? "")
                    .font(MWFont.plex(20, .bold))
                    .mwAccentable()
                Text(day?.hijri.month ?? "")
                    .font(MWFont.plex(9, .semibold))
            }
        }
        .lineLimit(1)
        .minimumScaleFactor(0.5)
        .padding(4)
    }
}

// MARK: - «الحديث القدسي لليوم»: medium and large (the card's lapis head with its count, the gold band, the paper)

struct QudsiView: View {
    var data: WidgetData?
    var date: Date
    var large: Bool
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        let board = large ? Board.large : Board.medium
        if let data = data, let q = MoreNow.qudsi(data, date), let more = data.more {
            MWCanvas(board: board, rtl: data.rtl, lang: data.lang) { s, size in
                VStack(spacing: 0) {
                    ZStack {
                        SkyBackground(s: s, clear: [.rect(0.18, 0, 0.64, 1)], seed: 22)
                        VStack(spacing: 1 * s) {
                            Text(more.labels.qudsi)
                                .font(MWFont.amiri((large ? 20 : 16) * s, bold: true))
                                .foregroundColor(MW.paper)
                            Text(q.count)
                                .font(MWFont.plex(11 * s, .medium))
                                .foregroundColor(MW.gold2)
                        }
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                    }
                    .frame(height: (large ? 66 : 50) * s)
                    GoldBand(s: s)
                    ZStack {
                        PaperBackground(s: s)
                        // The text page by page, the narrator once (add-on 0072-add247 §1; PagedViews.swift).
                        QudsiPaged(q: q, labels: data.labels, digits: data.tasbih.digits, rtl: data.rtl, large: large, s: s)
                        .padding(.horizontal, 18 * s)
                        .padding(.top, 9 * s)
                        .padding(.bottom, 10 * s)
                    }
                }
                .overlay(InsetFrame(color: MW.frameOnPaper, s: s, season: .hang(large ? 14 : 10.5)))
                .accessibilityElement(children: .contain)
            }
        } else {
            QuietCard(text: data?.labels.openApp ?? MWFallback.openApp, ground: .paper, board: board,
                      rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
        }
    }
}

/// The lock screen's rectangle: one line of the qudsi, with its title and count.
struct QudsiRectangularView: View {
    var data: WidgetData?
    var date: Date

    var body: some View {
        let q = MoreNow.qudsi(data, date)
        VStack(alignment: .leading, spacing: 1) {
            Text(q?.count ?? (data?.more?.labels.qudsi ?? ""))
                .font(MWFont.plex(11, .semibold))
                .opacity(0.85)
                .lineLimit(1)
            Text(q?.text ?? (data?.labels.openApp ?? MWFallback.openApp))
                .font(q?.textLang == "ar" ? MWFont.amiri(14, bold: true) : MWFont.plex(13, .semibold))
                .lineLimit(2)
                .minimumScaleFactor(0.8)
                .mwAccentable()
                .environment(\.layoutDirection, MWScript.direction(q?.text ?? ""))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .environment(\.layoutDirection, (data?.rtl ?? MWFallback.rtl) ? .rightToLeft : .leftToRight)
    }
}

// MARK: - A progress ring (the wird and the khatma): gold on the paper, one ink when tinted

struct ProgressRing: View {
    var fraction: Double
    var label: String
    var s: CGFloat
    var d: CGFloat
    @Environment(\.mwFullColor) private var fullColor

    var body: some View {
        ZStack {
            Circle()
                .stroke(fullColor ? MW.frameOnPaper.opacity(0.45) : Color.white.opacity(0.25), lineWidth: 6 * s)
            Circle()
                .trim(from: 0, to: CGFloat(max(0.001, min(1, fraction))))
                .stroke(fullColor ? MW.goldDark : Color.white, style: StrokeStyle(lineWidth: 6 * s, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .mwAccentable()
            Text(label)
                .font(MWFont.plex(13 * s, .bold))
                .foregroundColor(fullColor ? MW.ink : .white)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .padding(.horizontal, 9 * s)
        }
        .frame(width: d, height: d)
        .environment(\.layoutDirection, .leftToRight)
    }
}

/// A paper widget's ground: the paper and its frame, in «السماء» on the lapis mat (LookMat).
struct PaperCard<Content: View>: View {
    var board: CGSize
    var rtl: Bool
    var lang: String
    /// The occasion's ornament, by the words each card has at that corner; a card whose buttons fill it has none.
    var season: SeasonSpot
    var content: (CGFloat, CGSize) -> Content

    init(board: CGSize, rtl: Bool, lang: String, season: SeasonSpot, @ViewBuilder content: @escaping (CGFloat, CGSize) -> Content) {
        self.board = board
        self.rtl = rtl
        self.lang = lang
        self.season = season
        self.content = content
    }

    var body: some View {
        LookMat(board: board) {
            MWCanvas(board: board, rtl: rtl, lang: lang) { s, size in
                ZStack {
                    PaperBackground(s: s)
                    content(s, size)
                    InsetFrame(color: MW.frameOnPaper, s: s, season: season)
                }
            }
        }
    }
}

// MARK: - «وِردي اليوم»: small and medium; the lock screen's ring and rectangle

struct WirdView: View {
    var data: WidgetData?
    var date: Date
    var medium: Bool

    var body: some View {
        let board = medium ? Board.medium : Board.small
        if let data = data, let more = data.more {
            PaperCard(board: board, rtl: data.rtl, lang: data.lang,
                      season: medium ? .hang(13) : .corner(title: more.wird?.title ?? "", .bold, 12.5, 12, or: .corner(title: more.wird?.title ?? "", .bold, 12.5, 10))) { s, _ in
                if let w = more.wird {
                    if medium {
                        HStack(spacing: 14 * s) {
                            VStack(spacing: 4 * s) {
                                ProgressRing(fraction: w.fraction, label: w.progress, s: s, d: 78 * s)
                                Text(more.labels.hifz)
                                    .font(MWFont.plex(11 * s, .medium))
                                    .foregroundColor(MW.muted)
                            }
                            VStack(alignment: .leading, spacing: 5 * s) {
                                Text(w.title)
                                    .font(MWFont.plex(14 * s, .bold))
                                    .foregroundColor(MW.goldInk)
                                ForEach(Array(w.rows.prefix(3).enumerated()), id: \.offset) { _, r in
                                    HStack(spacing: 6 * s) {
                                        Image(systemName: r.done ? "checkmark.circle.fill" : "book.closed")
                                            .font(.system(size: 12 * s))
                                            .foregroundColor(r.done ? Color(hex: 0x2f6b4a) : MW.goldInk)
                                        Text(r.title + " · " + r.line)
                                            .font(MWFont.plex(12 * s, r.done ? .regular : .semibold))
                                            .foregroundColor(MW.ink)
                                    }
                                }
                                if w.rows.isEmpty {
                                    Text(w.summary)
                                        .font(MWFont.plex(12 * s))
                                        .foregroundColor(MW.ink)
                                }
                            }
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .padding(.horizontal, 20 * s)
                    } else {
                        VStack(spacing: 6 * s) {
                            Text(w.title)
                                .font(MWFont.plex(12.5 * s, .bold))
                                .foregroundColor(MW.goldInk)
                            ProgressRing(fraction: w.fraction, label: w.progress, s: s, d: 78 * s)
                            Text(w.summary)
                                .font(MWFont.plex(11 * s, .medium))
                                .foregroundColor(MW.ink)
                                .multilineTextAlignment(.center)
                        }
                        .lineLimit(2)
                        .minimumScaleFactor(0.6)
                        .padding(14 * s)
                    }
                } else {
                    Text(more.labels.noPlan)
                        .font(MWFont.plex(13 * s, .semibold))
                        .foregroundColor(MW.ink)
                        .multilineTextAlignment(.center)
                        .padding(20 * s)
                }
            }
        } else {
            QuietCard(text: data?.labels.openApp ?? MWFallback.openApp, ground: .paper, board: board,
                      rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
        }
    }
}

/// The lock screen's circle: the plan's ring (or the khatma's), the count in it.
struct LockRingView: View {
    var fraction: Double
    var label: String
    var title: String

    var body: some View {
        ZStack {
            Circle().stroke(Color.white.opacity(0.25), lineWidth: 4)
            Circle()
                .trim(from: 0, to: CGFloat(max(0.001, min(1, fraction))))
                .stroke(Color.white, style: StrokeStyle(lineWidth: 4, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .mwAccentable()
            Text(label)
                .font(MWFont.plex(11, .bold))
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .padding(.horizontal, 7)
        }
        .padding(2)
        .environment(\.layoutDirection, .leftToRight)
        .accessibilityLabel(Text(title + " " + label))
    }
}

struct WirdRectangularView: View {
    var data: WidgetData?

    var body: some View {
        let w = data?.more?.wird
        VStack(alignment: .leading, spacing: 2) {
            Text(w?.title ?? (data?.more?.labels.wird ?? ""))
                .font(MWFont.plex(13, .bold))
                .mwAccentable()
            Text(w?.summary ?? (data?.more?.labels.noPlan ?? (data?.labels.openApp ?? MWFallback.openApp)))
                .font(MWFont.plex(11.5, .medium))
                .opacity(0.85)
            if let w = w {
                GeometryReader { g in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Color.white.opacity(0.25))
                        Capsule().fill(Color.white).frame(width: max(4, g.size.width * CGFloat(min(1, w.fraction)))).mwAccentable()
                    }
                }
                .frame(height: 5)
                .environment(\.layoutDirection, (data?.rtl ?? false) ? .rightToLeft : .leftToRight)
            }
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .environment(\.layoutDirection, (data?.rtl ?? MWFallback.rtl) ? .rightToLeft : .leftToRight)
    }
}

// MARK: - «ختمتي»: small

struct KhatmaView: View {
    var data: WidgetData?

    var body: some View {
        if let data = data, let more = data.more, let k = more.khatma {
            PaperCard(board: Board.small, rtl: data.rtl, lang: data.lang,
                      season: .corner(title: k.title, .bold, 12.5, 12, or: .corner(title: k.title, .bold, 12.5, 10))) { s, _ in
                VStack(spacing: 6 * s) {
                    Text(k.title)
                        .font(MWFont.plex(12.5 * s, .bold))
                        .foregroundColor(MW.goldInk)
                    ProgressRing(fraction: k.fraction, label: k.progress, s: s, d: 76 * s)
                    Text(k.started ? k.line : more.labels.noKhatma)
                        .font(MWFont.plex(11 * s, .medium))
                        .foregroundColor(MW.ink)
                        .multilineTextAlignment(.center)
                }
                .lineLimit(2)
                .minimumScaleFactor(0.6)
                .padding(14 * s)
            }
        } else {
            QuietCard(text: data?.labels.openApp ?? MWFallback.openApp, ground: .paper, board: Board.small,
                      rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
        }
    }
}

// MARK: - «أيام الصيام»: small and medium

struct FastingDaysView: View {
    var data: WidgetData?
    var date: Date
    var medium: Bool
    var live = true

    var body: some View {
        let board = medium ? Board.medium : Board.small
        if let data = data, let block = data.more?.iftar, case .counting(let day) = IftarPlan.state(block, now: date.ms) {
            // A fasting day, from its Fajr to its Maghrib: the time left until iftar (Ramadan 1.4.0). The small lantern ends above the title.
            PaperCard(board: board, rtl: data.rtl, lang: data.lang,
                      season: medium ? .hang(16) : .corner(title: block.title, .bold, 12.5, 12, or: .hang(10))) { s, _ in
                VStack(spacing: 4 * s) {
                    Text(block.title)
                        .font(MWFont.plex((medium ? 15 : 12.5) * s, .bold))
                        .foregroundColor(MW.goldInk)
                    IftarTimer.text(day, now: date, live: live, digits: data.tasbih.digits)
                        .font(MWFont.plex((medium ? 40 : 30) * s, .bold))
                        .monospacedDigit()
                        .foregroundColor(MW.ink)
                        .environment(\.locale, MWDigits.locale(data.tasbih.digits))
                    Text(day.at)
                        .font(MWFont.plex((medium ? 14 : 12.5) * s, .medium))
                        .foregroundColor(MW.muted)
                }
                .multilineTextAlignment(.center)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .padding(14 * s)
            }
        } else if let data = data, let more = data.more {
            let today = data.day(at: date)?.date ?? ""
            let coming = more.fasting.filter { $0.date >= today }
            // after the head's words («تقويم الصيام»: the moon before it and its space are 18), above the days
            let room: CGFloat = board.width - 34 - MWInk.width(more.labels.fasting, font: MWFont.plexName(.bold), 12.5)
            PaperCard(board: board, rtl: data.rtl, lang: data.lang, season: room < 33 ? .none : .hang(medium ? 11 : 10)) { s, _ in
                VStack(alignment: .leading, spacing: 5 * s) {
                    HStack(spacing: 6 * s) {
                        Image(systemName: "moon")
                            .font(.system(size: 12 * s))
                            .foregroundColor(MW.goldInk)
                        Text(more.labels.fasting)
                            .font(MWFont.plex(12.5 * s, .bold))
                            .foregroundColor(MW.goldInk)
                    }
                    if coming.isEmpty {
                        Spacer(minLength: 0)
                        // all of the list behind us: the app was not opened since (its days end where the moon decides)
                        Text(more.fasting.isEmpty ? more.labels.fastingNone : data.labels.openApp)
                            .font(MWFont.plex(12 * s))
                            .foregroundColor(MW.ink)
                            .lineLimit(4)
                        Spacer(minLength: 0)
                    } else {
                        // the calendar's word alone needs its whole sentence: on the small one it stands by itself
                        ForEach(Array(coming.prefix(medium ? 3 : coming.first?.kind == "sighting" ? 1 : 2).enumerated()), id: \.offset) { _, f in
                            VStack(alignment: .leading, spacing: 0) {
                                Text(dayText(data, f))
                                    .font(MWFont.plex(10.5 * s, .medium))
                                    .foregroundColor(MW.muted)
                                Text(medium ? f.name + ": " + f.status : f.name)
                                    .font(MWFont.plex(12.5 * s, .semibold))
                                    .foregroundColor(f.kind == "not" ? Color(hex: 0x8a2f22) : MW.ink)
                                if !medium {
                                    Text(f.status)
                                        .font(MWFont.plex(10.5 * s))
                                        .foregroundColor(MW.muted)
                                        .lineLimit(f.kind == "sighting" ? 4 : 1)
                                }
                            }
                        }
                        Spacer(minLength: 0)
                    }
                }
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .padding(.horizontal, 16 * s)
                .padding(.vertical, 14 * s)
            }
        } else {
            QuietCard(text: data?.labels.openApp ?? MWFallback.openApp, ground: .paper, board: board,
                      rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
        }
    }

    private func dayText(_ data: WidgetData, _ f: WidgetData.FastDay) -> String {
        data.days.first { $0.date == f.date }?.gregorianShort ?? f.date
    }
}

// MARK: - «الإفطار» on the Lock Screen (Ramadan 1.4.0): the rectangle and the circle

enum IftarTimer {
    /// The time left until the day's Maghrib: the system's own timer, which stops at zero (never counts on past the
    /// Maghrib while a reload is late); a still text in the pictures.
    static func text(_ d: IftarPlan.Day, now: Date, live: Bool, digits: String) -> Text {
        if live, #available(iOS 16.0, *) { return Text(timerInterval: span(d), countsDown: true) }
        return Countdown.text(to: Date(ms: d.to), now: now, live: live, digits: digits)
    }
    static func span(_ d: IftarPlan.Day) -> ClosedRange<Date> { Date(ms: d.from)...Date(ms: max(d.to, d.from + 1000)) }
    /// How much of the fast has passed, from 0 to 1.
    static func passed(_ d: IftarPlan.Day, now: Date) -> Double { min(1, max(0, (now.ms - d.from) / max(1, d.to - d.from))) }
}

struct IftarRectangularView: View {
    var data: WidgetData?
    var date: Date
    var live = true

    var body: some View {
        let block = data?.more?.iftar
        let digits = data?.tasbih.digits ?? "0123456789"
        VStack(alignment: .leading, spacing: 0) {
            switch IftarPlan.state(block, now: date.ms) {
            case .counting(let d):
                Text(block?.title ?? "")
                    .font(MWFont.plex(12, .semibold))
                IftarTimer.text(d, now: date, live: live, digits: digits)
                    .font(MWFont.plex(20, .bold))
                    .monospacedDigit()
                    .multilineTextAlignment(.leading)
                    .environment(\.locale, MWDigits.locale(digits))
                    .mwAccentable()
                Text(d.at)
                    .font(MWFont.plex(12, .medium))
                    .opacity(0.85)
            case .next(let d):
                Text(block?.next ?? "")
                    .font(MWFont.plex(12, .semibold))
                Text(d.day)
                    .font(MWFont.plex(16, .bold))
                    .mwAccentable()
                Text(d.at)
                    .font(MWFont.plex(12, .medium))
                    .opacity(0.85)
            case .none:
                Text(data?.labels.openApp ?? MWFallback.openApp)
                    .font(MWFont.plex(13, .semibold))
                    .lineLimit(3)
            }
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .environment(\.layoutDirection, (data?.rtl ?? MWFallback.rtl) ? .rightToLeft : .leftToRight)
    }
}

struct IftarCircularView: View {
    var data: WidgetData?
    var date: Date
    var live = true
    var ring = true

    var body: some View {
        let block = data?.more?.iftar
        let digits = data?.tasbih.digits ?? "0123456789"
        GeometryReader { geo in
            let s = min(geo.size.width, geo.size.height) / 76
            ZStack {
                switch IftarPlan.state(block, now: date.ms) {
                case .counting(let d):
                    if ring { passed(d, s) }
                    VStack(spacing: 0) {
                        Image(systemName: "sunset")
                            .font(.system(size: 12 * s, weight: .semibold))
                            .accessibilityLabel(Text(block?.title ?? ""))
                        IftarTimer.text(d, now: date, live: live, digits: digits)
                            .font(MWFont.plex(13 * s, .bold))
                            .monospacedDigit()
                            .multilineTextAlignment(.center)
                            .environment(\.locale, MWDigits.locale(digits))
                    }
                    .padding(.horizontal, 12 * s)
                    // «يبقى على الإفطار», then the time left as it runs, then when it is
                    .accessibilityElement(children: .combine)
                    .accessibilityHint(Text(d.at))
                case .next(let d):
                    VStack(spacing: 1 * s) {
                        Image(systemName: "moon")
                            .font(.system(size: 16 * s, weight: .semibold))
                            .mwAccentable()
                        Text(d.weekday)
                            .font(MWFont.plex(14 * s, .bold))
                    }
                    .padding(.horizontal, 8 * s)
                    .accessibilityElement(children: .combine)
                    .accessibilityLabel(Text((block?.next ?? "") + ": " + d.day))
                case .none:
                    Image(systemName: "moon")
                        .font(.system(size: 24 * s, weight: .medium))
                        .accessibilityLabel(Text(data?.labels.openApp ?? MWFallback.openApp))
                }
            }
            .lineLimit(1)
            .minimumScaleFactor(0.5)
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }

    /// The fast's ring, filled from the Fajr to the Maghrib by the system as time passes; drawn at the moment in the pictures.
    @ViewBuilder private func passed(_ d: IftarPlan.Day, _ s: CGFloat) -> some View {
        if live, #available(iOS 16.0, *) {
            ProgressView(timerInterval: IftarTimer.span(d), countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                .progressViewStyle(.circular)
                .tint(.white)
        } else {
            Circle().inset(by: 4 * s).stroke(Color.white.opacity(0.28), lineWidth: 5 * s)
            Circle().inset(by: 4 * s).trim(from: 0, to: CGFloat(IftarTimer.passed(d, now: date)))
                .stroke(Color.white, style: StrokeStyle(lineWidth: 5 * s, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
    }
}

// MARK: - «شاركهم الأجر»: small and medium, on the sky

struct ShareAjrView: View {
    var data: WidgetData?
    var medium: Bool
    @Environment(\.mwImages) private var images

    var body: some View {
        let board = medium ? Board.medium : Board.small
        if let data = data, let more = data.more {
            MWCanvas(board: board, rtl: data.rtl, lang: data.lang) { s, _ in
                ZStack {
                    SkyBackground(s: s, clear: medium ? [.rect(0, 0, 0.7, 1), .rect(0.66, 0.2, 0.34, 0.6)] : [.rect(0, 0.12, 1, 0.88)], seed: 43)
                    if medium {
                        HStack(spacing: 14 * s) {
                            texts(more, s, pill: true)
                            discs(s)
                        }
                        .padding(.horizontal, 22 * s)
                    } else {
                        VStack(spacing: 8 * s) {
                            discs(s)
                            texts(more, s, pill: false)
                        }
                        .padding(14 * s)
                    }
                    InsetFrame(color: MW.frameOnSky, s: s, season: .hang(medium ? 14 : 13))
                }
            }
        } else {
            QuietCard(text: data?.labels.openApp ?? MWFallback.openApp, ground: .sky, board: board,
                      rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
        }
    }

    private func texts(_ more: WidgetData.More, _ s: CGFloat, pill: Bool) -> some View {
        VStack(alignment: pill ? .leading : .center, spacing: 3 * s) {
            Text(more.labels.shareTitle)
                .font(MWFont.amiri((pill ? 22 : 18) * s, bold: true))
                .foregroundColor(MW.paper)
            Text(more.labels.shareSub)
                .font(MWFont.plex(11.5 * s))
                .foregroundColor(MW.paper.opacity(0.92))
                .multilineTextAlignment(pill ? .leading : .center)
            if pill {
                Text(more.labels.shareApp)
                    .font(MWFont.plex(12 * s, .semibold))
                    .foregroundColor(TimeRow.onGold)
                    .padding(.horizontal, 12 * s)
                    .padding(.vertical, 5 * s)
                    .background(Capsule().fill(LinearGradient(colors: [Color(hex: 0xe8c77f), Color(hex: 0xc9a04e)], startPoint: .top, endPoint: .bottom)))
                    .padding(.top, 6 * s)
            }
        }
        .lineLimit(2)
        .minimumScaleFactor(0.6)
        .frame(maxWidth: .infinity, alignment: pill ? .leading : .center)
    }

    /// The three discs of the card, lapis with the gold ring, each a drawing of the boards (no figures).
    private func discs(_ s: CGFloat) -> some View {
        let d = 40 * s
        return HStack(spacing: -10 * s) {
            disc(Image(systemName: "book"), d, s)
            disc(images.image("mq-mosque").resizable().renderingMode(.template), d, s)
            disc(Image(systemName: "circle.dotted"), d, s)
        }
        .environment(\.layoutDirection, .leftToRight)
        .accessibilityHidden(true)
    }

    private func disc<I: View>(_ icon: I, _ d: CGFloat, _ s: CGFloat) -> some View {
        ZStack {
            Circle().fill(MW.lapis)
            Circle().strokeBorder(MW.gold2, lineWidth: max(1, 1.6 * s))
            icon
                .foregroundColor(MW.gold2)
                .font(.system(size: d * 0.42))
                .frame(width: d * 0.5, height: d * 0.5)
        }
        .frame(width: d, height: d)
    }
}

// MARK: - «اختصارات»: medium (four) and large (eight), each a link to its page

struct LinksView: View {
    var data: WidgetData?
    var large: Bool

    var body: some View {
        let board = large ? Board.large : Board.medium
        if let data = data, let more = data.more, !more.links.isEmpty {
            let links = Array(more.links.prefix(large ? 8 : 4))
            PaperCard(board: board, rtl: data.rtl, lang: data.lang, season: large ? .none : .hang(13)) { s, _ in
                if large {
                    VStack(spacing: 8 * s) {
                        ForEach(0..<(links.count + 1) / 2, id: \.self) { r in
                            HStack(spacing: 8 * s) {
                                ForEach(Array(links[(2 * r)..<min(links.count, 2 * r + 2)].enumerated()), id: \.offset) { _, l in
                                    button(l, s, row: true)
                                }
                            }
                        }
                    }
                    .padding(16 * s)
                } else {
                    HStack(spacing: 6 * s) {
                        ForEach(Array(links.enumerated()), id: \.offset) { _, l in
                            button(l, s, row: false)
                        }
                    }
                    .padding(.horizontal, 14 * s)
                    .padding(.vertical, 16 * s)
                }
            }
        } else {
            QuietCard(text: data?.labels.openApp ?? MWFallback.openApp, ground: .paper, board: board,
                      rtl: data?.rtl ?? MWFallback.rtl, lang: data?.lang ?? MWFallback.lang)
        }
    }

    @ViewBuilder private func button(_ l: WidgetData.Link, _ s: CGFloat, row: Bool) -> some View {
        let seal = ZStack {
            Circle().fill(MW.lapis)
            Circle().strokeBorder(MW.gold2, lineWidth: max(1, 1.4 * s))
            Image(systemName: l.symbol)
                .font(.system(size: 15 * s))
                .foregroundColor(MW.gold2)
        }
        .frame(width: 36 * s, height: 36 * s)
        let label = Text(l.name)
            .font(MWFont.plex(11.5 * s, .semibold))
            .foregroundColor(MW.ink)
            .lineLimit(2)
            .minimumScaleFactor(0.6)
        let content = Group {
            if row {
                HStack(spacing: 8 * s) { seal; label; Spacer(minLength: 0) }
                    .padding(.horizontal, 10 * s)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(RoundedRectangle(cornerRadius: 12 * s).strokeBorder(MW.frameOnPaper, lineWidth: max(0.75, 1 * s)))
            } else {
                VStack(spacing: 6 * s) { seal; label.multilineTextAlignment(.center) }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        if let u = URL(string: l.url) {
            Link(destination: u) { content }
        } else {
            content
        }
    }
}

// MARK: - «اسم الله لليوم» on the lock screen: the circle

struct NameCircularView: View {
    var data: WidgetData?
    var date: Date

    var body: some View {
        Text(NameNow.name(data, date)?.name ?? "الله")
            .font(MWFont.amiri(17, bold: true))
            .lineLimit(1)
            .minimumScaleFactor(0.4)
            .padding(.horizontal, 5)
            .environment(\.layoutDirection, .rightToLeft)
            .mwAccentable()
    }
}
