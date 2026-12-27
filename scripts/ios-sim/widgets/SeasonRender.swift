import CoreText
import SwiftUI
import UIKit
import WidgetKit

// Every widget of the iPhone's home screen, at every size, in Ramadan and on Eid al-Fitr (Talal, 27 December 2026 15:30; the coordinator's
// order of 16:25, 2), by the extension's own views inside the simulator: cloud.sh widgets. Each is drawn three times, with no occasion,
// in Ramadan and on the Eid; where the pictures differ is the ornament, and how much stands under it in the first, on the frame's
// inner side, is written: paper and sky alone are near one colour, and a letter, a sign or a button is not.
// For web/scripts/season-gap.py three more are kept: «plain», the day with no occasion; «bare», an occasion's with its ornament drawn
// clear (the sky's stars are where the occasion leaves them); and «words», the same without the medallion's art.
//   season-render <widgets dir> <samples dir> <out dir> <langs, by commas> [these widgets alone, by commas]

let args = CommandLine.arguments
let only = Set(args.count > 5 ? args[5].split(separator: ",").map(String.init) : [])
let widgets = URL(fileURLWithPath: args[1]), samples = URL(fileURLWithPath: args[2]), out = URL(fileURLWithPath: args[3])
try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
for f in (try? FileManager.default.contentsOfDirectory(at: widgets.appendingPathComponent("Fonts"), includingPropertiesForKeys: nil)) ?? [] where ["ttf", "otf"].contains(f.pathExtension) {
    CTFontManagerRegisterFontsForURL(f as CFURL, .process, nil)
}

func asset(_ dir: URL) -> Image? {
    for f in (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? [] {
        if ["png", "jpg", "jpeg", "webp"].contains(f.pathExtension), let i = UIImage(contentsOfFile: f.path) { return Image(uiImage: i) }
        if f.pathExtension == "pdf", let doc = CGPDFDocument(f as CFURL), let page = doc.page(at: 1) {
            let box = page.getBoxRect(.mediaBox)
            return Image(uiImage: UIGraphicsImageRenderer(size: CGSize(width: box.width * 3, height: box.height * 3)).image { c in
                c.cgContext.translateBy(x: 0, y: box.height * 3)
                c.cgContext.scaleBy(x: 3, y: -3)
                c.cgContext.drawPDFPage(page)
            })
        }
    }
    return nil
}
var named: [String: Image] = [:]
let cat = widgets.appendingPathComponent("Assets.xcassets")
for d in (try? FileManager.default.contentsOfDirectory(at: cat, includingPropertiesForKeys: nil)) ?? [] where d.pathExtension == "imageset" {
    if let i = asset(d) { named[d.deletingPathExtension().lastPathComponent] = i }
}
print("pictures: \(named.keys.sorted().joined(separator: " "))")
let images = MWImages(named: named)
let clear = Image(uiImage: UIGraphicsImageRenderer(size: CGSize(width: 4, height: 4)).image { _ in })
let bareImages = MWImages(named: named.merging(["season-ramadan": clear, "season-fitr": clear, "season-adha": clear]) { $1 })
let wordsImages = MWImages(named: bareImages.named.merging(["medallion": clear, "ms-medal": clear]) { $1 })

struct Device { var name: String; var small: CGSize; var medium: CGSize; var large: CGSize; var corner: CGFloat }
let devices = [Device(name: "promax", small: CGSize(width: 170, height: 170), medium: CGSize(width: 364, height: 170), large: CGSize(width: 364, height: 382), corner: 23),
               Device(name: "se", small: CGSize(width: 148, height: 148), medium: CGSize(width: 321, height: 148), large: CGSize(width: 321, height: 324), corner: 21)]
let SCALE: CGFloat = 2

@MainActor
func draw(_ view: AnyView, _ size: CGSize, _ corner: CGFloat, _ season: String?, sky: String, rtl: Bool, look: MWLook, images: MWImages = images) -> CGImage {
    let shape = RoundedRectangle(cornerRadius: corner, style: .continuous)
    let r = ImageRenderer(content: view
        .environment(\.mwSeason, season)
        .environment(\.mwImages, images)
        .environment(\.mwLiveTimers, false)
        .environment(\.mwFullColor, true)
        .environment(\.mwShowsBackground, true)
        .environment(\.mwLook, look)
        .environment(\.mwSkyNow, sky)
        .environment(\.widgetRenderingMode, .fullColor)
        .environment(\.mwInteractive, true)
        .frame(width: size.width, height: size.height)
        .containerShape(shape).clipShape(shape))
    r.scale = SCALE
    r.isOpaque = false
    return r.cgImage!
}
struct Pixels { var w: Int; var h: Int; var b: [UInt8]
    init(_ i: CGImage) {
        w = i.width; h = i.height; b = [UInt8](repeating: 0, count: w * h * 4)
        let c = CGContext(data: &b, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        c.draw(i, in: CGRect(x: 0, y: 0, width: w, height: h))
    }
    func light(_ x: Int, _ y: Int) -> Double { let k = (y * w + x) * 4; return 0.299 * Double(b[k]) + 0.587 * Double(b[k + 1]) + 0.114 * Double(b[k + 2]) }
}
var rows: [[String: Any]] = []
/// Where `a` and `b` differ, in points; and under it in `a`, inside the frame's line and two points round it, how far the lights are apart.
func under(_ a: Pixels, _ b: Pixels, inner: CGFloat) -> (box: CGRect, range: Double, share: Double)? {
    var x0 = a.w, y0 = a.h, x1 = -1, y1 = -1
    for y in 0..<a.h { for x in 0..<a.w {
        let k = (y * a.w + x) * 4
        if abs(Int(a.b[k]) - Int(b.b[k])) + abs(Int(a.b[k + 1]) - Int(b.b[k + 1])) + abs(Int(a.b[k + 2]) - Int(b.b[k + 2])) > 24 { x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y) }
    } }
    guard x1 >= x0 else { return nil }
    let pad = Int(2 * SCALE), edge = Int(inner * SCALE)
    var v: [Double] = []
    for y in max(edge, y0 - pad)...max(edge, min(a.h - 1 - edge, y1 + pad)) { for x in max(edge, x0 - pad)...max(edge, min(a.w - 1 - edge, x1 + pad)) where x < a.w && y < a.h { v.append(a.light(x, y)) } }
    let s = v.sorted(), n = s.count
    guard n > 4 else { return (CGRect(x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1).applying(CGAffineTransform(scaleX: 1 / SCALE, y: 1 / SCALE)), 0, 0) }
    let mid = s[n / 2], far = v.filter { abs($0 - mid) > 40 }.count
    return (CGRect(x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1).applying(CGAffineTransform(scaleX: 1 / SCALE, y: 1 / SCALE)), s[n - 1 - n / 50] - s[n / 50], Double(far) / Double(n))
}

MainActor.assumeIsolated {
    for lang in args[4].split(separator: ",").map(String.init) {
        let base = try! JSONDecoder().decode(WidgetData.self, from: Data(contentsOf: samples.appendingPathComponent("sample-\(lang).json")))
        let noon = Date(timeIntervalSince1970: base.built / 1000)
        for (moment, t) in [("day", noon), ("night", noon.addingTimeInterval(9 * 3600))] {
            for dev in devices {
                // by night the skies alone change: the large phone is enough
                if moment == "night" && dev.name == "se" { continue }
                let sky = NameNow.sky(base, t)
                @MainActor func one(_ name: String, _ fam: String, _ look: MWLook = .sky, _ make: @escaping (WidgetData) -> AnyView) {
                    if !only.isEmpty && !only.contains(name) && !only.contains("\(name)-\(fam)") { return }
                    let size = fam == "small" ? dev.small : fam == "medium" ? dev.medium : dev.large
                    @MainActor func pic(_ kind: String?, _ from: MWImages = images) -> CGImage {
                        var d = base
                        d.season = kind.map { [WidgetData.SeasonWindow(kind: $0, from: t.timeIntervalSince1970 * 1000 - 3_600_000, to: t.timeIntervalSince1970 * 1000 + 3_600_000)] }
                        return draw(make(d), size, dev.corner, kind, sky: sky, rtl: d.rtl, look: look, images: from)
                    }
                    let day = pic(nil), plain = Pixels(day)
                    for (kind, img) in [("plain", day), ("bare", pic("ramadan", bareImages)), ("words", pic("ramadan", wordsImages))] {
                        try! UIImage(cgImage: img).pngData()!.write(to: out.appendingPathComponent("\(name)-\(fam)-\(lang)-\(moment)-\(dev.name)-\(kind).png"))
                    }
                    for kind in ["ramadan", "eidFitr"] {
                        let img = pic(kind), tag = "\(name)-\(fam)-\(lang)-\(moment)-\(dev.name)-\(kind)"
                        try! UIImage(cgImage: img).pngData()!.write(to: out.appendingPathComponent("\(tag).png"))
                        let u = under(plain, Pixels(img), inner: 8 * size.height / (fam == "large" ? 396 : 179))
                        rows.append(["name": name, "family": fam, "lang": lang, "moment": moment, "device": dev.name, "kind": kind, "hung": u != nil,
                                     "x": u?.box.minX ?? 0, "y": u?.box.minY ?? 0, "w": u?.box.width ?? 0, "h": u?.box.height ?? 0, "range": u?.range ?? 0, "share": u?.share ?? 0])
                    }
                }
                func mat<V: View>(_ b: CGSize, @ViewBuilder _ v: () -> V) -> AnyView { let c = v(); return AnyView(LookMat(board: b) { c }) }
                one("next", "small") { AnyView(NextPrayerView(data: $0, date: t, family: .small)) }
                one("date", "small") { AnyView(DateView(data: $0, date: t)) }
                one("tasbih", "small") { AnyView(TasbihView(data: $0, date: t)) }
                one("adhkar", "small") { d in mat(Board.small) { AdhkarView(data: d, date: t) } }
                one("name", "small") { d in AnyView(ZStack { NameSmallBackground(data: d, date: t); NameSmallView(data: d, date: t) }) }
                one("dayw", "small") { AnyView(DaySmallView(data: $0, date: t)) }
                one("wird", "small") { AnyView(WirdView(data: $0, date: t, medium: false)) }
                one("khatma", "small") { AnyView(KhatmaView(data: $0)) }
                one("fasting", "small") { AnyView(FastingDaysView(data: $0, date: t, medium: false)) }
                // the fasting calendar, as after a day's iftar and on a phone with no iftar's time
                func calendar(_ d: WidgetData) -> WidgetData { var x = d; x.more?.iftar = nil; return x }
                one("fastlist", "small") { AnyView(FastingDaysView(data: calendar($0), date: t, medium: false)) }
                one("fastlist", "medium") { AnyView(FastingDaysView(data: calendar($0), date: t, medium: true)) }
                one("share", "small") { AnyView(ShareAjrView(data: $0, medium: false)) }
                one("ayah", "medium") { d in mat(Board.medium) { AyahView(data: d, date: t) } }
                one("hadith", "medium") { d in mat(Board.medium) { HadithView(data: d, date: t) } }
                one("name", "medium") { d in mat(Board.medium) { NameMediumView(data: d, date: t, interactive: true, page: 0) { $0 } } }
                one("salaf", "medium") { d in mat(Board.medium) { SalafView(data: d, date: t, family: .medium) } }
                one("qudsi", "medium") { d in mat(Board.medium) { QudsiView(data: d, date: t, large: false) } }
                one("dayw", "medium") { AnyView(DayMediumView(data: $0, date: t)) }
                one("wird", "medium") { AnyView(WirdView(data: $0, date: t, medium: true)) }
                one("fasting", "medium") { AnyView(FastingDaysView(data: $0, date: t, medium: true)) }
                one("share", "medium") { AnyView(ShareAjrView(data: $0, medium: true)) }
                one("links", "medium") { AnyView(LinksView(data: $0, large: false)) }
                one("adhkarlist", "medium") { d in mat(Board.medium) { AdhkarPagesView(data: d, ids: [], family: "medium", nav: AdhkarNavState(section: nil)) } }
                one("adhkarpage", "medium") { d in mat(Board.medium) { AdhkarPagesView(data: d, ids: [], family: "medium", nav: AdhkarNavState(section: "travel")) } }
                one("times", "large") { d in mat(Board.large) { TodayTimesView(data: d, date: t) } }
                one("ayah", "large") { d in mat(Board.large) { AyahLargeView(data: d, date: t) } }
                one("hadith", "large") { d in mat(Board.large) { HadithLargeView(data: d, date: t) } }
                one("mawaqif", "large") { d in mat(Board.large) { MawaqifView(data: d) } }
                one("adhkarlist", "large") { d in mat(Board.large) { AdhkarPagesView(data: d, ids: [], family: "large", nav: AdhkarNavState(section: nil)) } }
                one("adhkarpage", "large") { d in mat(Board.large) { AdhkarPagesView(data: d, ids: [], family: "large", nav: AdhkarNavState(section: "travel")) } }
                one("name", "large") { d in mat(Board.large) { NameLargeView(data: d, date: t, interactive: true, page: 0) { $0 } } }
                one("name2", "large") { d in mat(Board.large) { NameLargeView(data: d, date: t, interactive: true, page: 1) { $0 } } }
                one("salaf", "large") { d in mat(Board.large) { SalafView(data: d, date: t, family: .large) } }
                one("qudsi", "large") { d in mat(Board.large) { QudsiView(data: d, date: t, large: true) } }
                one("dayw", "large") { AnyView(DayLargeView(data: $0, date: t)) }
                one("links", "large") { AnyView(LinksView(data: $0, large: true)) }
                // «مسار الشمس»: the sky look at its three sizes, and the manuscript's looks; the ornament where the widget itself has it
                // (SunPathLook.swift): A and B from the medium up, none in the sky look, where the place's name stands there
                func dir(_ d: WidgetData) -> LayoutDirection { d.rtl ? .rightToLeft : .leftToRight }
                one("sun-sky", "small") { d in AnyView(ZStack { SunSky(data: d, date: t); SunPathSmallView(data: d, date: t) }.environment(\.layoutDirection, dir(d))) }
                one("sun-sky", "medium") { d in AnyView(ZStack { SunSky(data: d, date: t); SunPathMediumView(data: d, date: t) }.environment(\.layoutDirection, dir(d))) }
                one("sun-sky", "large") { d in AnyView(ZStack { SunSky(data: d, date: t); SunPathLargeView(data: d, date: t) }.environment(\.layoutDirection, dir(d))) }
                if let m = MSModel.make(base, t) {
                    for look in [MSLook.lapis, .gilded, .shamsa] {
                        for (fam, size) in [("small", MSSize.small), ("medium", .medium), ("large", .large)] {
                            one("sun-\(look.rawValue)", fam) { d in
                                AnyView(ZStack {
                                    MSGround(look: look, size: size, night: m.night)
                                    ManuscriptSunView(look: look, size: size, m: m).seasonInSky(size != .small && look != .shamsa ? d : nil, t, board: size == .large ? Board.large : Board.medium)
                                }.environment(\.layoutDirection, dir(d)))
                            }
                        }
                    }
                } else { print("no path of the sun: \(lang) \(moment)") }
            }
        }
        print("\(lang) drawn")
    }
    try! JSONSerialization.data(withJSONObject: rows, options: [.prettyPrinted, .sortedKeys]).write(to: out.appendingPathComponent("season.json"))
    let hung = rows.filter { $0["hung"] as! Bool }, busy = hung.filter { ($0["share"] as! Double) > 0.02 }
    print("\(rows.count) pictures, \(hung.count) with the ornament, \(busy.count) with something under or beside it:")
    for r in busy.sorted(by: { ($0["share"] as! Double) > ($1["share"] as! Double) }) {
        print(String(format: "  %.3f range %3.0f at %3.0f,%3.0f %2.0fx%2.0f  ", r["share"] as! Double, r["range"] as! Double, Double(r["x"] as! CGFloat), Double(r["y"] as! CGFloat), Double(r["w"] as! CGFloat), Double(r["h"] as! CGFloat)) + "\(r["name"]!)-\(r["family"]!)-\(r["lang"]!)-\(r["moment"]!)-\(r["device"]!)-\(r["kind"]!)")
    }
    let bare = Set(rows.filter { !($0["hung"] as! Bool) }.map { "\($0["name"]!)-\($0["family"]!)" }).sorted()
    print("with no ornament: \(bare.joined(separator: ", "))")
}
exit(0)
