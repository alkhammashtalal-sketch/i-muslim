import CoreText
import SwiftUI
import UIKit
import WidgetKit

// «مسار الشمس» in the manuscript's looks (relay/w1/topics/widget-manuscript.md; web/scripts/widget140-render.sh): the
// widget extension's own views (ManuscriptSun.swift) on the file the app writes in Riyadh on 20 November 2026
// (worker/test/widget-sunpath-0072-add255.test.ts SUNPATH_SAMPLES), drawn by SwiftUI's ImageRenderer inside the iOS
// simulator at the Pro Max's widget sizes, 3×: each look × size × day (13:00, before Asr, as the boards) and night
// (21:00, before Fajr) × full colour and the one-ink mode (the tinted and clear modes as the view draws them, on a dark
// glass: SpringBoard's own tint exists only on the home screen, shot apart) × Arabic and English; and the sky look kept
// as a choice (SunPathLook.sky) in the same matrix, named w140-sky-….
//   render <widgets dir> <samples dir> <out dir>

let args = CommandLine.arguments
guard args.count >= 4 else { print("render <widgets dir> <samples dir> <out dir>"); exit(2) }
let widgets = URL(fileURLWithPath: args[1])
let samples = URL(fileURLWithPath: args[2])
let out = URL(fileURLWithPath: args[3])
try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
let scale: CGFloat = 3

for f in (try? FileManager.default.contentsOfDirectory(at: widgets.appendingPathComponent("Fonts"), includingPropertiesForKeys: nil)) ?? []
where f.pathExtension == "ttf" {
    CTFontManagerRegisterFontsForURL(f as CFURL, .process, nil)
}

/// The catalog's pictures, from their files (a command-line binary has no asset catalog).
func picture(_ set: String, _ file: String) -> Image {
    Image(uiImage: UIImage(contentsOfFile: widgets.appendingPathComponent("Assets.xcassets/\(set).imageset/\(file)").path)!)
}
let pictures = MWImages(named: ["paper": picture("paper", "paper.png"), "sky": picture("sky", "sky.png"), "ms-medal": picture("ms-medal", "ms-medal.png")])

func load(_ lang: String) -> WidgetData {
    try! JSONDecoder().decode(WidgetData.self, from: Data(contentsOf: samples.appendingPathComponent("sample-\(lang).json")))
}

let sizes: [(String, MSSize, CGSize)] = [("small", .small, CGSize(width: 170, height: 170)), ("medium", .medium, CGSize(width: 364, height: 170)),
                                         ("large", .large, CGSize(width: 364, height: 382))]

@MainActor
func shot<V: View>(_ view: V, _ size: CGSize, _ name: String) {
    let r = ImageRenderer(content: view.frame(width: size.width, height: size.height))
    r.scale = scale
    r.isOpaque = false
    try! UIImage(cgImage: r.cgImage!).pngData()!.write(to: out.appendingPathComponent("\(name).png"))
    print(name)
}

MainActor.assumeIsolated {
    let iso = ISO8601DateFormatter()
    for lang in ["ar", "en"] {
        let d = load(lang)
        for (moment, hm) in [("day", "13:00"), ("night", "21:00")] {
            let t = iso.date(from: "2026-11-20T\(hm):00+03:00")!
            guard let m = MSModel.make(d, t) else { print("no model \(lang) \(moment)"); continue }
            for look in [MSLook.lapis, .gilded, .shamsa] {
                for (fam, size, pt) in sizes {
                    let corner: CGFloat = size == .large ? 26 : 24
                    let shape = RoundedRectangle(cornerRadius: corner, style: .continuous)
                    let full = ZStack { MSGround(look: look, size: size, night: m.night); ManuscriptSunView(look: look, size: size, m: m) }
                        .environment(\.mwFullColor, true)
                    let plain = ZStack {
                        LinearGradient(colors: [Color(hex: 0x2b3d5c), Color(hex: 0x3c3350), Color(hex: 0x20283a)], startPoint: .topLeading, endPoint: .bottomTrailing)
                        Color.white.opacity(0.11)
                        ManuscriptSunView(look: look, size: size, m: m)
                    }
                    .environment(\.mwFullColor, false)
                    for (mode, v) in [("full", AnyView(full)), ("tinted", AnyView(plain))] {
                        shot(v.environment(\.mwLiveTimers, false).environment(\.mwShowsBackground, true).environment(\.mwImages, pictures)
                            .containerShape(shape).clipShape(shape), pt, "w140-\(look.rawValue)-\(fam)-\(moment)-\(mode)-\(lang)")
                    }
                }
            }
            // the sky look kept as a choice (SunPathLook.sky): the widget as it was (SunPathEntryView's three sizes), its sky
            // as the container's background in full colour, and taken away in the one-ink mode as the system does
            for (fam, size, pt) in sizes {
                let corner: CGFloat = size == .large ? 26 : 24
                let shape = RoundedRectangle(cornerRadius: corner, style: .continuous)
                let view: AnyView
                switch size {
                case .small: view = AnyView(SunPathSmallView(data: d, date: t))
                case .medium: view = AnyView(SunPathMediumView(data: d, date: t))
                case .large: view = AnyView(SunPathLargeView(data: d, date: t))
                }
                let full = ZStack { SunSky(data: d, date: t); view }.environment(\.mwFullColor, true)
                let plain = ZStack {
                    LinearGradient(colors: [Color(hex: 0x2b3d5c), Color(hex: 0x3c3350), Color(hex: 0x20283a)], startPoint: .topLeading, endPoint: .bottomTrailing)
                    Color.white.opacity(0.11)
                    view
                }
                .environment(\.mwFullColor, false)
                for (mode, v) in [("full", AnyView(full)), ("tinted", AnyView(plain))] {
                    shot(v.environment(\.mwLiveTimers, false).environment(\.mwShowsBackground, true).environment(\.mwImages, pictures)
                        .containerShape(shape).clipShape(shape), pt, "w140-sky-\(fam)-\(moment)-\(mode)-\(lang)")
                }
            }
        }
    }
    print("done")
}
