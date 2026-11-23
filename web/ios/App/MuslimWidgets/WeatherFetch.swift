import Foundation

// The weather of the widget «اليوم» (add-on 0072-add246 §2.1), the only request the widget extension makes: the same
// source and rule as the app's sky (web/src/v2/home/sky/weather.ts): Open-Meteo's forecast, hourly cloud cover,
// precipitation, weather code and the temperature at 2 m, for the place the app saved, its latitude and longitude
// rounded to 0.1° (about 11 km; the app writes them so, WidgetData.More.geo). No key, no account, no cookie, no
// identifier, nothing to our server. Asked from the widget's timeline at most once every 30 minutes (a failure also
// waits 30 minutes), with a 6-second timeout. The answer is kept in the App Group (widget-weather.json) beside the
// hours the app itself keeps, and the newer of the two is read: with no internet the widget shows the last reading
// and its time, else the date alone, never a blank square. Open-Meteo's data is CC BY 4.0, credited in the app.

enum WidgetWeather {
    static let file = "widget-weather.json"
    static let host = "api.open-meteo.com"
    /// The widget asks no more often than this (add246 §2.1: «at most every 30 min»).
    static let interval: Double = 30 * 60_000
    static let hour: Double = 3_600_000

    struct Stored: Codable {
        var lat: Double
        var lng: Double
        /// When the hours came (ms); 0 when none ever came.
        var fetched: Double
        /// When the widget last asked (ms), whatever the answer.
        var tried: Double
        var hours: [WidgetData.Hour]
    }

    /// One reading for an instant: the hour nearest it within 3 hours (weather.ts hourOf), and whether it is old.
    struct Reading {
        var state: String
        var temp: Double?
        /// When the hours were fetched (ms).
        var fetched: Double
        /// No fresh reading: the hours were fetched more than 90 minutes before the instant.
        var stale: Bool
    }

    /// The state of one hour (weather.ts weatherOf): rain from 0.1 mm or a rain, drizzle, shower or thunderstorm code;
    /// else clear under 20 % cloud, partly cloudy under 65 %, cloudy.
    static func state(cloud: Double, precip: Double, code: Int?) -> String {
        if precip >= 0.1 { return "rain" }
        if let c = code, (51...67).contains(c) || (80...82).contains(c) || (95...99).contains(c) { return "rain" }
        if cloud < 20 { return "clear" }
        if cloud < 65 { return "partly" }
        return "cloudy"
    }

    static func round1(_ x: Double) -> Double { (x * 10).rounded() / 10 }

    /// The request, as weatherUrl in weather.ts (the place rounded to 0.1°, the hours in UTC, yesterday to tomorrow).
    static func url(lat: Double, lng: Double) -> URL? {
        var c = URLComponents()
        c.scheme = "https"
        c.host = host
        c.path = "/v1/forecast"
        c.queryItems = [
            URLQueryItem(name: "latitude", value: String(round1(lat))),
            URLQueryItem(name: "longitude", value: String(round1(lng))),
            URLQueryItem(name: "hourly", value: "cloud_cover,precipitation,weather_code,temperature_2m"),
            URLQueryItem(name: "timezone", value: "UTC"),
            URLQueryItem(name: "forecast_days", value: "2"),
            URLQueryItem(name: "past_days", value: "1"),
        ]
        return c.url
    }

    private static var fileURL: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: WidgetStore.group)?.appendingPathComponent(file)
    }

    static func load() -> Stored? {
        guard let u = fileURL, let d = try? Data(contentsOf: u) else { return nil }
        return try? JSONDecoder().decode(Stored.self, from: d)
    }

    static func save(_ s: Stored) {
        guard let u = fileURL, let d = try? JSONEncoder().encode(s) else { return }
        try? d.write(to: u, options: .atomic)
    }

    /// Whether the widget asks now (pure): a place, and no ask for it in the last 30 minutes.
    static func due(_ s: Stored?, lat: Double, lng: Double, now: Double) -> Bool {
        guard let s = s, abs(s.lat - round1(lat)) < 0.05, abs(s.lng - round1(lng)) < 0.05 else { return true }
        return now - s.tried >= interval || now < s.tried
    }

    /// Open-Meteo's answer → the hours (pure; the times are «2026-11-23T12:00» in UTC).
    static func parse(_ data: Data) -> [WidgetData.Hour]? {
        struct Answer: Decodable {
            struct Hourly: Decodable {
                var time: [String]
                var cloud_cover: [Double?]
                var precipitation: [Double?]
                var weather_code: [Int?]
                var temperature_2m: [Double?]?
            }
            var hourly: Hourly?
        }
        guard let a = try? JSONDecoder().decode(Answer.self, from: data), let h = a.hourly, !h.time.isEmpty else { return nil }
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "UTC")
        f.dateFormat = "yyyy-MM-dd'T'HH:mm"
        var out: [WidgetData.Hour] = []
        for (i, t) in h.time.enumerated() {
            guard let d = f.date(from: t), i < h.cloud_cover.count, i < h.precipitation.count, i < h.weather_code.count else { continue }
            let st = state(cloud: h.cloud_cover[i] ?? 0, precip: h.precipitation[i] ?? 0, code: h.weather_code[i] ?? nil)
            let temp = h.temperature_2m.flatMap { i < $0.count ? $0[i] : nil }
            out.append(WidgetData.Hour(at: d.ms, state: st, temp: temp))
        }
        return out.isEmpty ? nil : out
    }

    /// Asks Open-Meteo when it is due, and keeps the answer (or only the time it asked). Never throws; returns at once
    /// with no place, and after at most 6 seconds otherwise.
    static func refreshIfDue(_ data: WidgetData?, now: Date = Date()) async {
        guard let geo = data?.more?.geo else { return }
        let kept = load()
        guard due(kept, lat: geo.lat, lng: geo.lng, now: now.ms), let u = url(lat: geo.lat, lng: geo.lng) else { return }
        var next = Stored(lat: round1(geo.lat), lng: round1(geo.lng), fetched: kept?.fetched ?? 0, tried: now.ms, hours: kept?.hours ?? [])
        if let k = kept, abs(k.lat - next.lat) >= 0.05 || abs(k.lng - next.lng) >= 0.05 {
            next.fetched = 0
            next.hours = []
        }
        save(next)                                       // the 30 minutes count from the ask, answered or not
        let config = URLSessionConfiguration.ephemeral   // no cookie, no cache, nothing kept by the system
        config.timeoutIntervalForRequest = 6
        config.timeoutIntervalForResource = 6
        config.httpCookieAcceptPolicy = .never
        config.httpShouldSetCookies = false
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        let session = URLSession(configuration: config)
        defer { session.finishTasksAndInvalidate() }
        var request = URLRequest(url: u)
        request.httpMethod = "GET"
        guard let (body, response) = try? await session.data(for: request),
              (response as? HTTPURLResponse)?.statusCode == 200,
              let hours = parse(body) else { return }
        next.fetched = now.ms
        next.hours = hours
        save(next)
    }

    /// The hours to read for the place: the widget's own and the app's (WidgetData.More.weather), the newer.
    static func hours(_ data: WidgetData?) -> (fetched: Double, hours: [WidgetData.Hour])? {
        guard let geo = data?.more?.geo else { return nil }
        var best: (Double, [WidgetData.Hour])?
        if let app = data?.more?.weather, !app.hours.isEmpty { best = (app.fetched, app.hours) }
        if let own = load(), own.fetched > 0, !own.hours.isEmpty,
           abs(own.lat - round1(geo.lat)) < 0.05, abs(own.lng - round1(geo.lng)) < 0.05,
           own.fetched >= (best?.0 ?? 0) {
            best = (own.fetched, own.hours)
        }
        return best.map { (fetched: $0.0, hours: $0.1) }
    }

    /// The reading for an instant (pure on its input): the nearest hour within 3 hours, or nil (then the date alone).
    static func reading(_ h: (fetched: Double, hours: [WidgetData.Hour])?, at t: Double) -> Reading? {
        guard let h = h else { return nil }
        guard let best = h.hours.min(by: { abs($0.at - t) < abs($1.at - t) }), abs(best.at - t) <= 3 * hour else { return nil }
        return Reading(state: best.state, temp: best.temp, fetched: h.fetched, stale: t - h.fetched > 1.5 * hour)
    }

    static func reading(_ data: WidgetData?, at date: Date) -> Reading? {
        reading(hours(data), at: date.ms)
    }
}
