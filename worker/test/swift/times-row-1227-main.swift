import AppKit

// worker/test/widget-times-row-1227.test.ts: the sizes a prayer's name and its time take in a row of the large «مواقيت اليوم»
// (MuslimWidgets/Theme.swift MWInk.row), and how wide each then stands, with the widget's own fonts.
//   main <fonts dir> <room> '<[["name","time"],…]>'
// The widgets' kinds are named in the files of the widgets themselves (App Intents and WidgetKit's bundles, not compiled
// here); nothing of them is drawn, so empty names stand in.
enum MuslimKind { static let ayah = "", hadith = "", mawaqif = "", name = "", salaf = "", adhkar = "", tasbih = "" }
enum MoreKind { static let qudsi = "" }

let fonts = CommandLine.arguments[1]
for f in try! FileManager.default.contentsOfDirectory(atPath: fonts) where f.hasPrefix("IBMPlex") {
    CTFontManagerRegisterFontsForURL(URL(fileURLWithPath: "\(fonts)/\(f)") as CFURL, .process, nil)
}
let room = CGFloat(Double(CommandLine.arguments[2])!)
let rows = try! JSONDecoder().decode([[String]].self, from: Data(CommandLine.arguments[3].utf8))
let out = rows.map { r -> [Double] in
    let z = MWInk.row(name: r[0], time: r[1], room: room)
    return [z.name, z.time, MWInk.twoLines(r[0], z.name), MWInk.width(r[1], font: MWFont.plexName(.semibold), z.time)].map(Double.init)
}
print(String(data: try! JSONEncoder().encode(out), encoding: .utf8)!)
