import CoreText
import SwiftUI
import UIKit
import WidgetKit

// The adhkar widget before and after the two lines under each dhikr (add-on 0072-add264, Talal's vote 30 Nov;
// web/scripts/widget-render-say.sh): the widget extension's own views (PagedViews.swift and what it sits in) on the
// files the app writes (widget-say-0072-add264.test.ts -t samples), drawn by SwiftUI's ImageRenderer inside the iOS
// simulator at the iPhone 16 Pro Max's widget sizes, by day (the sky at dhuhr), in ar en fr id hi ur. The same views of
// 9a29a0e19 (before: the Arabic alone) and of this branch (after): the section «النوم» at its first pages, and «السفر»
// at the page of «أستودع الله دينك…». As widget-render-264.swift, WidgetKit's own compositing exists only in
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
    let mode = args.count > 4 ? args[4] : "after"
    for lang in ["ar", "en", "fr", "id", "hi", "ur"] {
        let d = load("sample-\(lang)")
        for family in ["small", "medium", "large"] {
            let size = sizes[family]!
            let pages = family == "small" ? 3 : 2
            for p in 0..<pages {
                save(draw(LookMat(board: board(family)) {
                    AdhkarPagesView(data: d, ids: [], family: family, nav: AdhkarNavState(listPage: 0, section: "sleep", page: p))
                }, size, sky: "dhuhr", page: p), "\(mode)-\(family)-\(lang)-day-sleep-p\(p + 1)")
            }
        }
    }
}
print("done")
