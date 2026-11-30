import CoreText
import SwiftUI
import UIKit
import WidgetKit

// The snapshots and the paging report of build 32's widgets (add-on 0072-add247 §1, §5.2; web/scripts/widget-render-32.sh):
// the widget extension's own views (Paging.swift, PagedViews.swift and the views they sit in) on the files the app
// writes (worker/test/widgets-32-add247.test.ts WIDGET_SAMPLES_32), drawn by SwiftUI's ImageRenderer inside the iOS
// simulator at the device's widget sizes, in Arabic, Urdu and English. Every page of every text widget is drawn by its
// number (the environment's page, as «التالي» would turn it); each page's link and texts are written to report.json,
// which the test reads: every link opens its exact item, and the pages, joined, are each text whole.
//   render <widgets dir> <samples dir> <out dir> <promax|se>

// The kinds, as Widgets.swift and MoreWidgets.swift name them (not compiled here: they hold the extension's entry).
enum MuslimKind {
    static let ayah = "MuslimAyah"
    static let hadith = "MuslimHadith"
    static let mawaqif = "MuslimMawaqif"
    static let name = "MuslimNameOfDay"
    static let salaf = "MuslimSalaf"
}
enum MoreKind { static let qudsi = "MuslimQudsi" }

struct Device { var name: String; var scale: CGFloat; var medium: CGSize; var large: CGSize; var corner: CGFloat }
let devices: [String: Device] = [
    "promax": Device(name: "16promax", scale: 3, medium: CGSize(width: 364, height: 170), large: CGSize(width: 364, height: 382), corner: 23),
    "se": Device(name: "se", scale: 2, medium: CGSize(width: 321, height: 148), large: CGSize(width: 321, height: 324), corner: 21),
]

let args = CommandLine.arguments
guard args.count >= 5, let device = devices[args[4]] else {
    print("render <widgets dir> <samples dir> <out dir> <promax|se>")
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

/// The records of the page last drawn.
final class Recorder { var last: MWPageRecord? }
let recorder = Recorder()

@MainActor
func draw<V: View>(_ view: V, _ size: CGSize, page: Int, interactive: Bool = true, tinted: Bool = false) -> CGImage {
    recorder.last = nil
    let v = view
        .environment(\.mwImages, images)
        .environment(\.mwLiveTimers, false)
        .environment(\.mwFullColor, !tinted)
        .environment(\.mwShowsBackground, !tinted)
        .environment(\.mwLook, .sky)
        .environment(\.mwSkyNow, "dhuhr")
        .environment(\.widgetRenderingMode, tinted ? .accented : .fullColor)
        .environment(\.mwInteractive, interactive)
        .environment(\.mwPageOverride, page)
        .environment(\.mwPageRecorder, { recorder.last = $0 })
        .frame(width: size.width, height: size.height)
        .clipShape(RoundedRectangle(cornerRadius: device.corner, style: .continuous))
    let r = ImageRenderer(content: v)
    r.scale = device.scale
    r.isOpaque = false
    return r.cgImage!
}

func save(_ img: CGImage, _ name: String, tinted: Bool = false) {
    // On a plain wallpaper, as the 1.3.1 boards; the tinted mode in its one ink.
    let pad: CGFloat = 14
    let w = Int((CGFloat(img.width) / device.scale + pad * 2) * device.scale), h = Int((CGFloat(img.height) / device.scale + pad * 2) * device.scale)
    let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    let r = CGRect(x: pad * device.scale, y: pad * device.scale, width: CGFloat(img.width), height: CGFloat(img.height))
    if tinted {
        ctx.setFillColor(UIColor(red: 0.05, green: 0.08, blue: 0.16, alpha: 1).cgColor)
        ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
        ctx.saveGState()
        ctx.clip(to: r, mask: img)
        ctx.setFillColor(UIColor(red: 0.62, green: 0.78, blue: 1.0, alpha: 1).cgColor)
        ctx.fill(r)
        ctx.restoreGState()
    } else {
        ctx.setFillColor(UIColor(red: 0.86, green: 0.90, blue: 0.97, alpha: 1).cgColor)
        ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
        ctx.draw(img, in: r)
    }
    let u = out.appendingPathComponent("\(name).png")
    try! UIImage(cgImage: ctx.makeImage()!).pngData()!.write(to: u)
}

var report: [[String: Any]] = []

/// Every page of one widget at one size: drawn (all on the large phone; the first and last on the small one) and recorded.
@MainActor
func pages<V: View>(_ widget: String, _ family: String, _ lang: String, item: [String: Any], _ size: CGSize, _ view: @escaping () -> V) {
    let tag = "\(widget)-\(family)-\(lang)-\(device.name)"
    var img = draw(view(), size, page: 0)
    guard let first = recorder.last else {
        print("\(tag): no paged region drawn")
        return
    }
    var shown: [[String: Any]] = []
    for k in 0..<first.pages {
        if k > 0 { img = draw(view(), size, page: k) }
        guard let r = recorder.last else { break }
        shown.append(["page": r.page, "url": r.url,
                      "fragments": r.fragments.map { ["block": $0.block, "part": $0.part, "text": $0.text] }])
        if device.name == "16promax" || k == 0 || k == first.pages - 1 { save(img, "\(tag)-p\(k + 1)") }
    }
    report.append(["widget": widget, "family": family, "lang": lang, "device": device.name, "pages": first.pages, "item": item,
                   "blocks": first.blocks.map { ["part": $0.part, "text": $0.text] }, "shown": shown])
    print("\(tag): \(first.pages) pages")
    // The tinted mode and iOS 15–16 (no buttons: the first page, «التكملة في التطبيق»), page one, in each language.
    if device.name == "16promax" {
        save(draw(view(), size, page: 0, tinted: true), "\(tag)-p1-tinted", tinted: true)
        save(draw(view(), size, page: 0, interactive: false), "\(tag)-ios16")
    }
}

MainActor.assumeIsolated {
    for lang in ["ar", "ur", "en"] {
        let d = load("sample-\(lang)")
        let t = Date(ms: d.built)
        let day = d.day(at: t)
        let board = { (large: Bool) in large ? Board.large : Board.medium }
        for large in [false, true] {
            let fam = large ? "large" : "medium"
            let size = large ? device.large : device.medium
            if let q = MoreNow.qudsi(d, t) {
                pages("qudsi", fam, lang, item: ["n": q.n], size) { QudsiView(data: d, date: t, large: large) }
            }
            if let h = day?.hadith, let id = h.url.split(separator: "/").last {
                pages("hadith", fam, lang, item: ["id": String(id)], size) {
                    LookMat(board: board(large)) { if large { HadithLargeView(data: d, date: t) } else { HadithView(data: d, date: t) } }
                }
            }
            if let a = day?.ayah {
                let p = a.url.split(separator: "/").compactMap { Int($0) }
                pages("ayah", fam, lang, item: ["sura": p.count == 2 ? p[0] : 0, "aya": p.count == 2 ? p[1] : 0], size) {
                    LookMat(board: board(large)) { if large { AyahLargeView(data: d, date: t) } else { AyahView(data: d, date: t) } }
                }
            }
            if let c = NameNow.salaf(d, t) {
                pages("salaf", fam, lang, item: ["n": c.n], size) {
                    LookMat(board: board(large)) { SalafView(data: d, date: t, family: large ? .large : .medium) }
                }
            }
            if let n = NameNow.name(d, t) {
                pages("name", fam, lang, item: ["n": n.n], size) {
                    LookMat(board: board(large)) {
                        if large {
                            NameLargeView(data: d, date: t, interactive: true, page: 0) { $0 }
                        } else {
                            NameMediumView(data: d, date: t, interactive: true, page: 0) { $0 }
                        }
                    }
                }
            }
            // add-on 0072-add264: the widget opens on its list; a section's pages are what turn (here «السفر», opened)
            pages("adhkar", fam, lang, item: [:], size) {
                LookMat(board: board(large)) { AdhkarPagesView(data: d, ids: [], family: fam, nav: AdhkarNavState(section: "travel")) }
            }
        }
        // The categories chosen in the widget's settings (add264: their list, in the app's order).
        if device.name == "16promax" {
            save(draw(LookMat(board: Board.large) { AdhkarPagesView(data: d, ids: ["sleep", "waking"], large: true) }, device.large, page: 0),
                 "adhkar-large-\(lang)-chosen-sleep-waking")
        }
    }
    let json = try! JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys])
    try! json.write(to: out.appendingPathComponent("report-\(device.name).json"))
}
print("done")
