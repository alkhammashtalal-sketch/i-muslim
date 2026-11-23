import CoreText
import SwiftUI
import UIKit
import WidgetKit

// The boards and snapshots of the widgets of 1.3.1 (add-on 0072-add246 §2–§3; web/scripts/widget-render-131.sh): the
// widget extension's own views (MoreViews.swift, Views.swift, NameViews.swift, Theme.swift, WidgetData.swift,
// WeatherFetch.swift) on the file the app writes (worker/test/widgets-131-add246.test.ts WIDGET_SAMPLES_131), drawn by
// SwiftUI's ImageRenderer inside the iOS simulator at the device's widget sizes and scale. As in widget-render.swift,
// WidgetKit's own compositing (the tinted and clear modes, the lock screen's vibrancy) exists only in SpringBoard: the
// views are drawn in the mode the system gives them (widgetRenderingMode accented, no container background) and the
// tint and wallpaper are imitated around them.
//   render <widgets dir> <samples dir> <out dir> <promax|se>

struct Device {
    var name: String
    var scale: CGFloat
    var small: CGSize
    var medium: CGSize
    var large: CGSize
    var rect: CGSize
    var inline: CGSize
    var circle: CGSize
    var corner: CGFloat
    var screen: CGSize
}

let devices: [String: Device] = [
    "promax": Device(name: "16promax", scale: 3, small: CGSize(width: 170, height: 170), medium: CGSize(width: 364, height: 170),
                     large: CGSize(width: 364, height: 382), rect: CGSize(width: 172, height: 76), inline: CGSize(width: 257, height: 26),
                     circle: CGSize(width: 76, height: 76), corner: 23, screen: CGSize(width: 430, height: 932)),
    "se": Device(name: "se", scale: 2, small: CGSize(width: 148, height: 148), medium: CGSize(width: 321, height: 148),
                 large: CGSize(width: 321, height: 324), rect: CGSize(width: 157, height: 72), inline: CGSize(width: 234, height: 26),
                 circle: CGSize(width: 72, height: 72), corner: 21, screen: CGSize(width: 375, height: 667)),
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
    // the mawaqif drawings are vector PDFs in the catalog: drawn here at 3× their size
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
let images = MWImages(named: ["medallion": asset("medallion"), "paper": asset("paper"), "sky": asset("sky"), "mq-mosque": asset("mq-mosque")])

func load(_ name: String) -> WidgetData {
    let d = try! Data(contentsOf: samples.appendingPathComponent("\(name).json"))
    return try! JSONDecoder().decode(WidgetData.self, from: d)
}

enum Mode: String { case full, tinted, clear }

@MainActor
func cg<V: View>(_ view: V, _ size: CGSize) -> CGImage {
    let r = ImageRenderer(content: view.frame(width: size.width, height: size.height))
    r.scale = device.scale
    r.isOpaque = false
    return r.cgImage!
}

@MainActor
func widget<V: View>(_ view: V, _ size: CGSize, mode: Mode, look: MWLook = .sky, sky: String = "dhuhr") -> some View {
    let full = mode == .full
    return view
        .environment(\.mwImages, images)
        .environment(\.mwLiveTimers, false)
        .environment(\.mwFullColor, full)
        .environment(\.mwShowsBackground, full)
        .environment(\.mwLook, look)
        .environment(\.mwSkyNow, sky)
        .environment(\.widgetRenderingMode, full ? .fullColor : .accented)
        .frame(width: size.width, height: size.height)
        .containerShape(RoundedRectangle(cornerRadius: device.corner, style: .continuous))
        .clipShape(RoundedRectangle(cornerRadius: device.corner, style: .continuous))
}

func save(_ image: CGImage, _ name: String) {
    let u = out.appendingPathComponent("\(name).png")
    try! UIImage(cgImage: image).pngData()!.write(to: u)
    print(u.lastPathComponent)
}

func canvas(_ size: CGSize, _ draw: (CGContext) -> Void) -> CGImage {
    let w = Int(size.width * device.scale), h = Int(size.height * device.scale)
    let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.translateBy(x: 0, y: CGFloat(h))
    ctx.scaleBy(x: device.scale, y: -device.scale)
    draw(ctx)
    return ctx.makeImage()!
}

func put(_ ctx: CGContext, _ img: CGImage, _ r: CGRect) {
    ctx.saveGState()
    ctx.translateBy(x: r.minX, y: r.maxY)
    ctx.scaleBy(x: 1, y: -1)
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

func rounded(_ r: CGRect, _ c: CGFloat) -> CGPath { CGPath(roundedRect: r, cornerWidth: c, cornerHeight: c, transform: nil) }

func wallpaper(_ ctx: CGContext, _ size: CGSize, dark: Bool) {
    let colors = (dark ? [UIColor(red: 0.05, green: 0.08, blue: 0.16, alpha: 1), UIColor(red: 0.12, green: 0.10, blue: 0.22, alpha: 1)]
                       : [UIColor(red: 0.86, green: 0.90, blue: 0.97, alpha: 1), UIColor(red: 0.97, green: 0.89, blue: 0.80, alpha: 1)]).map(\.cgColor)
    let g = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB)!, colors: colors as CFArray, locations: [0, 1])!
    ctx.drawLinearGradient(g, start: .zero, end: CGPoint(x: size.width * 0.3, y: size.height), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
}

/// One home-screen widget in its modes: lit (on a wallpaper), iOS 18 «Tinted», iOS 26 «Clear».
@MainActor
func home<V: View>(_ view: V, _ size: CGSize, _ name: String, modes: [Mode] = [.full, .tinted, .clear], look: MWLook = .sky, sky: String = "dhuhr") {
    for mode in modes {
        let pad: CGFloat = 18
        let board = CGSize(width: size.width + pad * 2, height: size.height + pad * 2)
        let r = CGRect(x: pad, y: pad, width: size.width, height: size.height)
        let img = cg(widget(view, size, mode: mode, look: look, sky: sky), size)
        switch mode {
        case .full:
            save(canvas(board) { ctx in wallpaper(ctx, board, dark: false); put(ctx, img, r) }, name)
        case .tinted:
            save(canvas(board) { ctx in
                wallpaper(ctx, board, dark: true)
                ctx.addPath(rounded(r, device.corner)); ctx.setFillColor(UIColor(red: 0.10, green: 0.16, blue: 0.27, alpha: 0.92).cgColor); ctx.fillPath()
                tint(ctx, img, r, UIColor(red: 0.62, green: 0.78, blue: 1.0, alpha: 1))
            }, "\(name)-tinted")
        case .clear:
            save(canvas(board) { ctx in
                wallpaper(ctx, board, dark: false)
                ctx.addPath(rounded(r, device.corner)); ctx.setFillColor(UIColor(white: 0, alpha: 0.28).cgColor); ctx.fillPath()
                tint(ctx, img, r, UIColor(white: 1, alpha: 0.96))
            }, "\(name)-clear")
        }
    }
}

/// The lock screen with its accessories, in the system's vibrant one ink, on a dark and on a light wallpaper.
@MainActor
func lock(_ name: String, inline: AnyView, rects: [AnyView], circles: [AnyView]) {
    for dark in [true, false] {
        let ink = dark ? UIColor(white: 1, alpha: 0.92) : UIColor(white: 0.08, alpha: 0.82)
        let iImg = cg(widget(inline.font(.system(size: 15, weight: .semibold)).frame(maxWidth: .infinity), device.inline, mode: .tinted), device.inline)
        let clock = cg(Text("9:41").font(.system(size: 92, weight: .semibold, design: .rounded)).foregroundColor(.white).frame(width: device.screen.width, height: 110),
                       CGSize(width: device.screen.width, height: 110))
        let rImgs = rects.map { cg(widget($0, device.rect, mode: .tinted), device.rect) }
        let cImgs = circles.map { cg(widget($0, device.circle, mode: .tinted), device.circle) }
        save(canvas(CGSize(width: device.screen.width, height: 470)) { ctx in
            wallpaper(ctx, device.screen, dark: dark)
            let w = device.screen.width
            tint(ctx, iImg, CGRect(x: (w - device.inline.width) / 2, y: 64, width: device.inline.width, height: device.inline.height), ink)
            tint(ctx, clock, CGRect(x: 0, y: 90, width: w, height: 110), ink)
            var y: CGFloat = 214
            for (i, img) in rImgs.enumerated() {
                let x = i % 2 == 0 ? w / 2 - device.rect.width - 6 : w / 2 + 6
                tint(ctx, img, CGRect(x: x, y: y, width: device.rect.width, height: device.rect.height), ink)
                if i % 2 == 1 { y += device.rect.height + 10 }
            }
            if rImgs.count % 2 == 1 { y += device.rect.height + 10 }
            let total = CGFloat(cImgs.count) * device.circle.width + CGFloat(max(0, cImgs.count - 1)) * 10
            for (i, img) in cImgs.enumerated() {
                let r = CGRect(x: (w - total) / 2 + CGFloat(i) * (device.circle.width + 10), y: y, width: device.circle.width, height: device.circle.height)
                ctx.saveGState(); ctx.setFillColor(UIColor(white: dark ? 1 : 0, alpha: 0.14).cgColor); ctx.fillEllipse(in: r); ctx.restoreGState()
                tint(ctx, img, r, ink)
            }
        }, "\(name)-\(dark ? "dark" : "light")")
    }
}

/// The sample with the weather set: `state` for the hours around `at`, fetched `age` minutes before it.
func withWeather(_ d: WidgetData, _ state: String?, at: Date, age: Double = 10, temp: Double = 27) -> WidgetData {
    var x = d
    guard var more = x.more else { return x }
    if let state = state {
        let h0 = (at.ms / 3_600_000).rounded(.down) * 3_600_000
        more.weather = WidgetData.Hours(fetched: at.ms - age * 60_000,
                                        hours: (-2...8).map { WidgetData.Hour(at: h0 + Double($0) * 3_600_000, state: state, temp: temp - Double(abs($0)) * 0.6) })
    } else {
        more.weather = nil
    }
    x.more = more
    return x
}

/// The sky's state at a moment of the sample's day.
func skyAt(_ d: WidgetData, _ at: Date) -> String { NameNow.sky(d, at) }

MainActor.assumeIsolated {
    let only = args.count > 5 ? args[5] : "all"
    if only == "grounds" {
        // The grounds alone, for the contrast audit (relay/w1/home-design/widgets-1.3.1/audit.py): every weather in every
        // light of the day on the small and medium boards, the plain sky of the «السماء» look, and the paper.
        for st in ["none", "clear", "partly", "cloudy", "rain"] {
            for sky in ["night", "fajr", "morning", "dhuhr", "asr", "maghrib"] {
                for (fam, size) in [("small", device.small), ("medium", device.medium)] {
                    save(cg(widget(WeatherSky(state: st == "none" ? nil : st, skyNow: sky, s: size.height / 179, clear: [.rect(0, 0, 1, 1)]), size, mode: .full), size),
                         "ground-\(st)-\(sky)-\(fam)")
                }
            }
        }
        for sky in ["night", "fajr", "morning", "dhuhr", "asr", "maghrib"] {
            save(cg(widget(SkyBackground(s: device.small.height / 179, clear: [.rect(0, 0, 1, 1)]), device.small, mode: .full, look: .sky, sky: sky), device.small), "ground-look-\(sky)-small")
        }
        save(cg(widget(PaperBackground(s: device.medium.height / 179), device.medium, mode: .full), device.medium), "ground-paper-medium")
        print("done")
        exit(0)
    }
    for lang in ["ar", "en"] {
        let base = load("sample-\(lang)")
        let t = Date(ms: base.built)
        let night = t.addingTimeInterval(8 * 3600)
        let tag = "\(device.name)-\(lang)"
        let d = withWeather(base, "clear", at: t)

        // «اليوم»: the four states by day, clear by night, a stale reading, and no reading at all.
        for (st, at, label, age) in [("clear", t, "clear", 10.0), ("partly", t, "partly", 10), ("cloudy", t, "cloudy", 10), ("rain", t, "rain", 10),
                                     ("clear", night, "night", 10), ("partly", t, "stale", 300), (nil, t, "noweather", 0)] as [(String?, Date, String, Double)] {
            let x = withWeather(base, st, at: at, age: age)
            let sky = skyAt(x, at)
            let modes: [Mode] = label == "clear" ? [.full, .tinted, .clear] : [.full]
            home(DaySmallView(data: x, date: at), device.small, "day-small-\(label)-\(tag)", modes: modes, sky: sky)
            if only == "day" && device.name == "se" { continue }
            home(DayMediumView(data: x, date: at), device.medium, "day-medium-\(label)-\(tag)", modes: modes, sky: sky)
            home(DayLargeView(data: x, date: at), device.large, "day-large-\(label)-\(tag)", modes: modes, sky: sky)
        }
        if device.name == "se" { continue }

        // The qudsi, the wird, the khatma, the fasting days, «شاركهم الأجر», the shortcuts: lit, tinted, clear.
        home(QudsiView(data: d, date: t, large: false), device.medium, "qudsi-medium-\(tag)")
        home(QudsiView(data: d, date: t, large: true), device.large, "qudsi-large-\(tag)")
        home(QudsiView(data: d, date: t, large: false), device.medium, "qudsi-medium-classic-\(tag)", modes: [.full], look: .classic)
        home(WirdView(data: d, date: t, medium: false), device.small, "wird-small-\(tag)")
        home(WirdView(data: d, date: t, medium: true), device.medium, "wird-medium-\(tag)")
        home(WirdView(data: d, date: t, medium: true), device.medium, "wird-medium-classic-\(tag)", modes: [.full], look: .classic)
        home(KhatmaView(data: d), device.small, "khatma-small-\(tag)")
        home(FastingDaysView(data: d, date: t, medium: false), device.small, "fasting-small-\(tag)")
        home(FastingDaysView(data: d, date: t, medium: true), device.medium, "fasting-medium-\(tag)")
        home(ShareAjrView(data: d, medium: false), device.small, "shareajr-small-\(tag)")
        home(ShareAjrView(data: d, medium: true), device.medium, "shareajr-medium-\(tag)")
        home(LinksView(data: d, large: false), device.medium, "links-medium-\(tag)")
        home(LinksView(data: d, large: true), device.large, "links-large-\(tag)")

        // The ten widgets of before, in «السماء» and in their first look (kept as the choice).
        let sky = skyAt(d, t)
        for look in [MWLook.sky, MWLook.classic] {
            let lk = look == .sky ? "sky" : "classic"
            let modes: [Mode] = look == .sky ? [.full, .tinted] : [.full]
            home(NextPrayerView(data: d, date: t, family: .small), device.small, "next-small-\(lk)-\(tag)", modes: modes, look: look, sky: sky)
            home(DateView(data: d, date: t), device.small, "date-small-\(lk)-\(tag)", modes: modes, look: look, sky: sky)
            home(LookMat(board: Board.large) { TodayTimesView(data: d, date: t) }, device.large, "times-large-\(lk)-\(tag)", modes: modes, look: look, sky: sky)
            home(LookMat(board: Board.medium) { AyahView(data: d, date: t) }, device.medium, "ayah-medium-\(lk)-\(tag)", modes: modes, look: look, sky: sky)
            home(LookMat(board: Board.large) { AyahLargeView(data: d, date: t) }, device.large, "ayah-large-\(lk)-\(tag)", modes: modes, look: look, sky: sky)
            home(LookMat(board: Board.medium) { HadithView(data: d, date: t) }, device.medium, "hadith-medium-\(lk)-\(tag)", modes: modes, look: look, sky: sky)
            home(LookMat(board: Board.large) { HadithLargeView(data: d, date: t) }, device.large, "hadith-large-\(lk)-\(tag)", modes: modes, look: look, sky: sky)
            home(LookMat(board: Board.large) { MawaqifView(data: d) }, device.large, "mawaqif-large-\(lk)-\(tag)", modes: modes, look: look, sky: sky)
            home(TasbihView(data: d, date: t), device.small, "tasbih-small-\(lk)-\(tag)", modes: modes, look: look, sky: sky)
            home(LookMat(board: Board.small) { AdhkarView(data: d, date: t) }, device.small, "adhkar-small-\(lk)-\(tag)", modes: modes, look: look, sky: sky)
        }

        // The prayer countdown's Live Activity on the lock screen (add246 §3.3), its card in «السماء».
        if let next = d.nextPrayer(after: t) {
            let m = CountdownModel(title: d.labels.nextPrayer, place: d.place?.name ?? "", name: next.time.name, text: next.time.text,
                                   nowText: next.time.name, start: t.addingTimeInterval(-3600), at: next.at, stale: false,
                                   digits: d.tasbih.digits, rtl: d.rtl, still: t)
            let size = CGSize(width: device.screen.width - 24, height: 160)
            let img = cg(CountdownCardView(m: m).environment(\.mwImages, images).frame(width: size.width, height: size.height)
                            .background(MW.skyMid).clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous)), size)
            save(canvas(CGSize(width: device.screen.width, height: 200)) { ctx in
                wallpaper(ctx, device.screen, dark: true)
                put(ctx, img, CGRect(x: 12, y: 20, width: size.width, height: size.height))
            }, "live-countdown-\(tag)")
        }

        // The lock screen: the date with the weather, the qudsi, the next prayer, the wird's and the khatma's rings, the name.
        lock("lock-\(tag)",
             inline: AnyView(DayInlineView(data: d, date: t)),
             rects: [AnyView(DayRectangularView(data: d, date: t)), AnyView(QudsiRectangularView(data: d, date: t)),
                     AnyView(NextPrayerView(data: d, date: t, family: .rectangular)), AnyView(WirdRectangularView(data: d))],
             circles: [AnyView(DayCircularView(data: d, date: t)), AnyView(NextPrayerView(data: d, date: t, family: .circular)),
                       AnyView(LockRingView(fraction: d.more?.wird?.fraction ?? 0, label: MoreNow.latinTo("\(d.more?.wird?.done ?? 0)", digits: d.tasbih.digits), title: "")),
                       AnyView(LockRingView(fraction: d.more?.khatma?.fraction ?? 0, label: MoreNow.latinTo("\(d.more?.khatma?.done ?? 0)", digits: d.tasbih.digits), title: "")),
                       AnyView(NameCircularView(data: d, date: t))])
    }
}
print("done")
