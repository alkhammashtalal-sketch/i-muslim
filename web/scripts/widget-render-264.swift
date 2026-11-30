import CoreText
import SwiftUI
import UIKit
import WidgetKit

// The adhkar widget before and after add-on 0072-add264 (web/scripts/widget-render-264.sh): the widget extension's own
// views (PagedViews.swift and what it sits in) on the files the app writes (widgets-32-add247.test.ts -t samples),
// drawn by SwiftUI's ImageRenderer inside the iOS simulator at the iPhone 16 Pro Max's widget sizes, in Arabic and
// English, by day (the sky at dhuhr) and by night. Built with -D AFTER against this branch's sources: the list, a
// section, its next page, a section chosen alone, a few chosen; without it against build 33's (candidate-1.3.1-rc4):
// the one stream of pages build 33 shows. As widget-render-32.swift, WidgetKit's own compositing exists only in
// SpringBoard: the views are drawn in full colour on the sky look, on a plain wallpaper.
//   render <widgets dir> <samples dir> <out dir>

enum MuslimKind {
    static let ayah = "MuslimAyah"
    static let hadith = "MuslimHadith"
    static let mawaqif = "MuslimMawaqif"
    static let name = "MuslimNameOfDay"
    static let salaf = "MuslimSalaf"
}
enum MoreKind { static let qudsi = "MuslimQudsi" }

let scale: CGFloat = 3
let sizes: [String: CGSize] = ["small": CGSize(width: 170, height: 170), "medium": CGSize(width: 364, height: 170),
                               "large": CGSize(width: 364, height: 382)]
let corner: CGFloat = 23

let args = CommandLine.arguments
guard args.count >= 4 else {
    print("render <widgets dir> <samples dir> <out dir>")
    exit(2)
}
let widgets = URL(fileURLWithPath: args[1])
let samples = URL(fileURLWithPath: args[2])
let out = URL(fileURLWithPath: args[3])
try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
for f in (try? FileManager.default.contentsOfDirectory(at: widgets.appendingPathComponent("Fonts"), includingPropertiesForKeys: nil)) ?? []
where f.pathExtension == "ttf" {
    CTFontManagerRegisterFontsForURL(f as CFURL, .process, nil)
}

func asset(_ name: String) -> Image {
    let base = widgets.appendingPathComponent("Assets.xcassets/\(name).imageset")
    if let i = UIImage(contentsOfFile: base.appendingPathComponent("\(name).png").path) { return Image(uiImage: i) }
    if let doc = CGPDFDocument(base.appendingPathComponent("\(name).pdf") as CFURL), let page = doc.page(at: 1) {
        let box = page.getBoxRect(.mediaBox)
        let img = UIGraphicsImageRenderer(size: CGSize(width: box.width * 3, height: box.height * 3)).image { c in
            c.cgContext.translateBy(x: 0, y: box.height * 3)
            c.cgContext.scaleBy(x: 3, y: -3)
            c.cgContext.drawPDFPage(page)
        }
        return Image(uiImage: img)
    }
    return Image(uiImage: UIImage())
}
var named: [String: Image] = ["medallion": asset("medallion"), "paper": asset("paper"), "sky": asset("sky")]
for id in ["travel", "sleep", "waking", "home", "mosque", "food", "distress", "all"] { named["mq-\(id)"] = asset("mq-\(id)") }
let images = MWImages(named: named)

func load(_ name: String) -> WidgetData {
    let d = try! Data(contentsOf: samples.appendingPathComponent("\(name).json"))
    return try! JSONDecoder().decode(WidgetData.self, from: d)
}

@MainActor
func draw<V: View>(_ view: V, _ size: CGSize, sky: String, page: Int = 0) -> CGImage {
    let v = view
        .environment(\.mwImages, images)
        .environment(\.mwLiveTimers, false)
        .environment(\.mwFullColor, true)
        .environment(\.mwShowsBackground, true)
        .environment(\.mwLook, .sky)
        .environment(\.mwSkyNow, sky)
        .environment(\.widgetRenderingMode, .fullColor)
        .environment(\.mwInteractive, true)
        .environment(\.mwPageOverride, page)
        .frame(width: size.width, height: size.height)
        .clipShape(RoundedRectangle(cornerRadius: corner, style: .continuous))
    let r = ImageRenderer(content: v)
    r.scale = scale
    r.isOpaque = false
    return r.cgImage!
}

func save(_ img: CGImage, _ name: String) {
    let pad: CGFloat = 14
    let w = Int((CGFloat(img.width) / scale + pad * 2) * scale), h = Int((CGFloat(img.height) / scale + pad * 2) * scale)
    let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.setFillColor(UIColor(red: 0.86, green: 0.90, blue: 0.97, alpha: 1).cgColor)
    ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
    ctx.draw(img, in: CGRect(x: pad * scale, y: pad * scale, width: CGFloat(img.width), height: CGFloat(img.height)))
    try! UIImage(cgImage: ctx.makeImage()!).pngData()!.write(to: out.appendingPathComponent("\(name).png"))
    print(name)
}

func board(_ family: String) -> CGSize { family == "small" ? Board.small : family == "large" ? Board.large : Board.medium }

MainActor.assumeIsolated {
    for lang in ["ar", "en"] {
        let d = load("sample-\(lang)")
        for sky in ["dhuhr", "night"] {
            let when = sky == "dhuhr" ? "day" : "night"
            #if AFTER
            for family in ["small", "medium", "large"] {
                let size = sizes[family]!
                // the list (none chosen: every section, the app's order), and a section opened
                save(draw(LookMat(board: board(family)) { AdhkarPagesView(data: d, ids: [], family: family, nav: AdhkarNavState()) }, size, sky: sky),
                     "after-\(family)-\(lang)-\(when)-1-list")
                save(draw(LookMat(board: board(family)) {
                    AdhkarPagesView(data: d, ids: [], family: family, nav: AdhkarNavState(listPage: 0, section: "travel", page: 0))
                }, size, sky: sky), "after-\(family)-\(lang)-\(when)-2-section-travel")
                guard sky == "dhuhr" else { continue }
                // «التالي» on the list; the next page of a section; one section chosen (as build 33); a few chosen
                save(draw(LookMat(board: board(family)) { AdhkarPagesView(data: d, ids: [], family: family, nav: AdhkarNavState(listPage: 1)) }, size, sky: sky),
                     "after-\(family)-\(lang)-\(when)-3-list-page2")
                save(draw(LookMat(board: board(family)) {
                    AdhkarPagesView(data: d, ids: [], family: family, nav: AdhkarNavState(listPage: 0, section: "sleep", page: 1))
                }, size, sky: sky, page: 1), "after-\(family)-\(lang)-\(when)-4-section-sleep-page2")
                save(draw(LookMat(board: board(family)) { AdhkarPagesView(data: d, ids: ["travel"], family: family, nav: AdhkarNavState()) }, size, sky: sky),
                     "after-\(family)-\(lang)-\(when)-5-one-section-travel")
                save(draw(LookMat(board: board(family)) {
                    AdhkarPagesView(data: d, ids: ["food", "sleep", "waking"], family: family, nav: AdhkarNavState())
                }, size, sky: sky), "after-\(family)-\(lang)-\(when)-6-chosen-three")
            }
            #else
            for family in ["medium", "large"] {
                save(draw(LookMat(board: board(family)) { AdhkarPagesView(data: d, ids: [], large: family == "large") }, sizes[family]!, sky: sky),
                     "before-\(family)-\(lang)-\(when)-p1")
            }
            #endif
        }
    }
}
print("done")
