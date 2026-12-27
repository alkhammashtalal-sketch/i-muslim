import Foundation

// worker/test/occasion-everywhere-1227.test.ts: when the iPhone's widgets hang the occasion's ornament (MuslimWidgets/WidgetData.swift
// `seasons`), by the file the app wrote and the server's later word, compiled on the Mac.
//   main <{"days":[{"date","fajr","maghrib"}],"season"?:[…],"word":{"fitr"?,"adha"?,"at"}|null}>   (the file built at 1)
struct Ask: Decodable {
    struct D: Decodable { var date: String; var fajr: Double; var maghrib: Double }
    var days: [D]; var season: [WidgetData.SeasonWindow]?; var word: SeasonWord?
}
let ask = try! JSONDecoder().decode(Ask.self, from: Data(CommandLine.arguments[1].utf8))
let r = WidgetData.seasons(ask.season, ask.word, built: 1) { date, key in
    ask.days.first { $0.date == date }.map { key == "fajr" ? $0.fajr : $0.maghrib }
} before: { date in ask.days.last { $0.date < date }?.date }
print(String(data: try! JSONEncoder().encode(r), encoding: .utf8)!)
