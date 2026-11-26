import CoreText
import SwiftUI
import UIKit
import WidgetKit

// «مسار الشمس» (add-on 0072-add255 §4; web/scripts/sunpath-render.sh): the widget extension's own views
// (SunPathWidget.swift, SunPath.swift, with Theme, Views and WidgetData) on the file the app writes in Riyadh on the
// board's day (worker/test/widget-sunpath-0072-add255.test.ts SUNPATH_SAMPLES), drawn by SwiftUI's ImageRenderer inside
// the iOS simulator at the Pro Max's widget sizes, 3×; each beside the board's own crop (SunWidget2.jpg, 2×).
// As in widget-render-131.swift, WidgetKit's own compositing (the lock screen's vibrancy) exists only in SpringBoard:
// the lock widgets are drawn in one ink on a dark wallpaper, as the board shows them.
//   render <widgets dir> <samples dir> <board jpg> <out dir>

let args = CommandLine.arguments
guard args.count >= 5 else { print("render <widgets dir> <samples dir> <board jpg> <out dir>"); exit(2) }
let widgets = URL(fileURLWithPath: args[1])
let samples = URL(fileURLWithPath: args[2])
let board = UIImage(contentsOfFile: args[3])!.cgImage!
let out = URL(fileURLWithPath: args[4])
try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
let scale: CGFloat = 3

for f in (try? FileManager.default.contentsOfDirectory(at: widgets.appendingPathComponent("Fonts"), includingPropertiesForKeys: nil)) ?? []
where f.pathExtension == "ttf" {
    CTFontManagerRegisterFontsForURL(f as CFURL, .process, nil)
}

func load(_ lang: String) -> WidgetData {
    try! JSONDecoder().decode(WidgetData.self, from: Data(contentsOf: samples.appendingPathComponent("sample-\(lang).json")))
}

let small = CGSize(width: 170, height: 170), medium = CGSize(width: 364, height: 170), large = CGSize(width: 364, height: 382)
let rect = CGSize(width: 172, height: 76), circle = CGSize(width: 76, height: 76)

@MainActor
func cg<V: View>(_ view: V, _ size: CGSize) -> CGImage {
    let r = ImageRenderer(content: view.frame(width: size.width, height: size.height))
    r.scale = scale
    r.isOpaque = false
    return r.cgImage!
}

func canvas(_ size: CGSize, _ draw: (CGContext) -> Void) -> CGImage {
    let w = Int(size.width * scale), h = Int(size.height * scale)
    let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.translateBy(x: 0, y: CGFloat(h))
    ctx.scaleBy(x: scale, y: -scale)
    draw(ctx)
    return ctx.makeImage()!
}

func put(_ ctx: CGContext, _ img: CGImage, _ r: CGRect) {
    ctx.saveGState()
    ctx.translateBy(x: r.minX, y: r.maxY)
    ctx.scaleBy(x: 1, y: -1)
    ctx.interpolationQuality = .high
    ctx.draw(img, in: CGRect(origin: .zero, size: r.size))
    ctx.restoreGState()
}

func tint(_ ctx: CGContext, _ content: CGImage, _ r: CGRect, _ color: UIColor) {
    ctx.saveGState()
    ctx.translateBy(x: r.minX, y: r.maxY)
    ctx.scaleBy(x: 1, y: -1)
    ctx.clip(to: CGRect(origin: .zero, size: r.size), mask: content)
    ctx.setFillColor(color.cgColor)
    ctx.fill(CGRect(origin: .zero, size: r.size))
    ctx.restoreGState()
}

func save(_ image: CGImage, _ name: String) {
    try! UIImage(cgImage: image).pngData()!.write(to: out.appendingPathComponent("\(name).png"))
    print(name)
}

/// The board's background behind the pairs (gen4 sun_widget_board's ground).
func ground(_ ctx: CGContext, _ size: CGSize) {
    let colors = [UIColor(red: 0.11, green: 0.17, blue: 0.32, alpha: 1), UIColor(red: 0.37, green: 0.33, blue: 0.50, alpha: 1)].map(\.cgColor)
    let g = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB)!, colors: colors as CFArray, locations: [0, 1])!
    ctx.drawLinearGradient(g, start: .zero, end: CGPoint(x: size.width * 0.3, y: size.height), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
}

/// A home-screen widget: its sky (the container background), the view, the widget's corner.
@MainActor
func home<V: View>(_ view: V, _ data: WidgetData, _ date: Date, _ size: CGSize) -> CGImage {
    let corner: CGFloat = size == large ? 26 : 24
    return cg(ZStack { SunSky(data: data, date: date); view }
        .environment(\.mwLiveTimers, false)
        .environment(\.mwFullColor, true)
        .environment(\.mwShowsBackground, true)
        .frame(width: size.width, height: size.height)
        .containerShape(RoundedRectangle(cornerRadius: corner, style: .continuous))
        .clipShape(RoundedRectangle(cornerRadius: corner, style: .continuous)), size)
}

/// A lock-screen widget in one ink, on the glass disc or rectangle of the board.
@MainActor
func lockShot<V: View>(_ view: V, _ size: CGSize, round: Bool) -> CGImage {
    let content = cg(view.environment(\.mwLiveTimers, false).foregroundColor(.white).frame(width: size.width, height: size.height), size)
    return canvas(size) { ctx in
        let r = CGRect(origin: .zero, size: size)
        ctx.setFillColor(UIColor(red: 0.20, green: 0.23, blue: 0.38, alpha: 1).cgColor)
        ctx.fill(r)
        ctx.setFillColor(UIColor(white: 1, alpha: 0.14).cgColor)
        if round { ctx.fillEllipse(in: r) } else { ctx.addPath(CGPath(roundedRect: r, cornerWidth: 18, cornerHeight: 18, transform: nil)); ctx.fillPath() }
        tint(ctx, content, r, UIColor(white: 1, alpha: 0.95))
    }
}

/// The board's crop (board points; the jpg is 2×).
func crop(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> CGImage {
    let k = CGFloat(board.width) / 880
    return board.cropping(to: CGRect(x: x * k, y: y * k, width: w * k, height: h * k))!
}

/// The board on the left, the app on the right, captioned.
func pair(_ boardImg: CGImage, _ app: CGImage, _ size: CGSize, _ name: String) {
    let pad: CGFloat = 16
    let total = CGSize(width: size.width * 2 + pad * 3, height: size.height + pad * 2)
    save(canvas(total) { ctx in
        ground(ctx, total)
        put(ctx, boardImg, CGRect(x: pad, y: pad, width: size.width, height: size.height))
        put(ctx, app, CGRect(x: pad * 2 + size.width, y: pad, width: size.width, height: size.height))
    }, name)
}

// The board's crops (gen4 sun_widget_board): its sizes in «قبل المغرب», and the medium through the day.
let boardOf: [String: [String: CGImage]] = [
    "maghrib": ["medium": crop(40, 472, 364, 170), "large": crop(476, 472, 364, 382), "small": crop(40, 664, 170, 170),
                "rect": crop(232, 664, 172, 76), "circle": crop(232, 758, 76, 76)],
    "fajr": ["medium": crop(476, 962, 364, 170)],
    "noon": ["medium": crop(40, 962, 364, 170)],
    "night": ["medium": crop(40, 1184, 364, 170)],
]

MainActor.assumeIsolated {
    // Riyadh, 20 November 2026 (+03:00): the three of the brief (morning, after Asr, night) and the board's own moments
    // (before Fajr 04:30, Dhuhr 12:10, before Maghrib 16:50, night 21:00: the board's countdowns).
    let moments: [(String, String, String)] = [("morning", "09:00", "noon"), ("afterasr", "15:30", "noon"), ("night", "21:00", "night"),
                                               ("fajr", "04:30", "fajr"), ("noon", "12:10", "noon"), ("maghrib", "16:50", "maghrib")]
    let iso = ISO8601DateFormatter()
    for lang in ["ar", "en", "ur"] {
        let d = load(lang)
        for (label, hm, boardKey) in moments {
            let t = iso.date(from: "2026-11-20T\(hm):00+03:00")!
            let shots: [(String, CGSize, CGImage)] = [
                ("small", small, home(SunPathSmallView(data: d, date: t), d, t, small)),
                ("medium", medium, home(SunPathMediumView(data: d, date: t), d, t, medium)),
                ("large", large, home(SunPathLargeView(data: d, date: t), d, t, large)),
                ("rect", rect, lockShot(SunPathRectangularView(data: d, date: t), rect, round: false)),
                ("circle", circle, lockShot(SunPathCircularView(data: d, date: t), circle, round: true)),
            ]
            for (fam, size, img) in shots {
                let name = "sunpath-\(fam)-\(label)-\(lang)"
                let b = boardOf[boardKey]?[fam] ?? boardOf["maghrib"]![fam]!
                pair(b, img, size, name)
            }
        }
    }
    // the no-place card (the app has no city yet)
    var none = load("ar")
    none.place = nil
    let t = iso.date(from: "2026-11-20T09:00:00+03:00")!
    save(home(SunPathMediumView(data: none, date: t), none, t, medium), "sunpath-medium-noplace-ar")
    print("done")
}
