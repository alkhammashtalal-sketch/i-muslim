import CoreText
import Darwin
import SwiftUI
import UIKit
import WidgetKit

// «مسار الشمس» from the right (relay/w1/topics/widget-manuscript.md (و) and (ز), Talal 13 Dec 21:40 and 22:12;
// web/scripts/widget-rtl-render.sh): the widget extension's own views on the file the app writes in Riyadh on 20 November
// 2026 (worker/test/widget-sunpath-0072-add255.test.ts SUNPATH_SAMPLES), drawn by SwiftUI's ImageRenderer inside the iOS
// simulator at the Pro Max's widget sizes, 3×.
// - Each look (A lapis, B gilded, C shamsa, and the sky) × size × day (13:00, before Asr) and night (21:00, before Fajr)
//   × the app's language Arabic and English, the phone's own language the same: `<look>-<size>-<moment>-<mode>-app<l>-sys<l>`.
// - The two crossed cases, the phone in one language and the app in the other (Talal's phone: English, the app in
//   Arabic): the phone's direction and locale set outside the widget, as the system gives them to an extension, so what
//   the widget does with them shows.
// - The lock screen's rectangle and circle, each language.
// - `memory`: the process's footprint (task_vm_info.phys_footprint) after each shot, the largest per look and size.
// Built with -D RTL140 for the sources with the direction (their root modifier sunPathDirection); without it (an older
// tree, the «before» shots) the views are drawn as they were.
// `only=<name>`: that one shot in a fresh process, its footprint before and after it (memory-<name>.txt): the widget's own cost.
//   render <widgets dir> <samples dir> <out dir> [cross-only | only=<name>]

let args = CommandLine.arguments
guard args.count >= 4 else { print("render <widgets dir> <samples dir> <out dir> [cross-only]"); exit(2) }
let widgets = URL(fileURLWithPath: args[1])
let samples = URL(fileURLWithPath: args[2])
let out = URL(fileURLWithPath: args[3])
let crossOnly = args.count > 4 && args[4] == "cross-only"
let only: String? = args.count > 4 && args[4].hasPrefix("only=") ? String(args[4].dropFirst(5)) : nil
try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
let scale: CGFloat = 3

for f in (try? FileManager.default.contentsOfDirectory(at: widgets.appendingPathComponent("Fonts"), includingPropertiesForKeys: nil)) ?? []
where f.pathExtension == "ttf" {
    CTFontManagerRegisterFontsForURL(f as CFURL, .process, nil)
}

/// The catalog's pictures, from their files (a command-line binary has no asset catalog); a picture the tree lacks is left out.
var named: [String: Image] = [:]
for (set, file) in [("paper", "paper.png"), ("sky", "sky.png"), ("ms-medal", "ms-medal.png"), ("ms-moon", "ms-moon.png"), ("ms-sun", "ms-sun.png")] {
    if let u = UIImage(contentsOfFile: widgets.appendingPathComponent("Assets.xcassets/\(set).imageset/\(file)").path) { named[set] = Image(uiImage: u) }
}
let pictures = MWImages(named: named)

func load(_ lang: String) -> WidgetData {
    try! JSONDecoder().decode(WidgetData.self, from: Data(contentsOf: samples.appendingPathComponent("sample-\(lang).json")))
}

func footprintMB() -> Double {
    var info = task_vm_info_data_t()
    var count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<integer_t>.size)
    let kr = withUnsafeMutablePointer(to: &info) { $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count) } }
    return kr == KERN_SUCCESS ? Double(info.phys_footprint) / 1_048_576 : -1
}

let sizes: [(String, MSSize, CGSize)] = [("small", .small, CGSize(width: 170, height: 170)), ("medium", .medium, CGSize(width: 364, height: 170)),
                                         ("large", .large, CGSize(width: 364, height: 382))]
var peak: [String: Double] = [:]
var lines: [String] = []

@MainActor
func shot<V: View>(_ view: V, _ size: CGSize, _ name: String, key: String) {
    if let o = only, o != name { return }
    let before = footprintMB()
    defer {
        if only != nil {
            try? String(format: "%@\tbefore %.1f MB\tafter %.1f MB\twidget %.1f MB\n", name, before, footprintMB(), footprintMB() - before)
                .write(to: out.appendingPathComponent("memory-\(name).txt"), atomically: true, encoding: .utf8)
        }
    }
    let r = ImageRenderer(content: view.frame(width: size.width, height: size.height))
    r.scale = scale
    r.isOpaque = false
    try! UIImage(cgImage: r.cgImage!).pngData()!.write(to: out.appendingPathComponent("\(name).png"))
    let mb = footprintMB()
    peak[key] = max(peak[key] ?? 0, mb)
    lines.append(String(format: "%@\t%.1f", name, mb))
    print(name)
}

extension View {
    /// The widget's own root direction (SunPathWidget.swift sunPathDirection), where the tree has it.
    @ViewBuilder func root(_ d: WidgetData) -> some View {
        #if RTL140
        self.sunPathDirection(d)
        #else
        self
        #endif
    }

    /// What the system hands the extension: the phone's direction and locale.
    func system(_ lang: String) -> some View {
        environment(\.layoutDirection, lang == "ar" ? .rightToLeft : .leftToRight).environment(\.locale, Locale(identifier: lang))
    }
}

let glass = LinearGradient(colors: [Color(hex: 0x2b3d5c), Color(hex: 0x3c3350), Color(hex: 0x20283a)], startPoint: .topLeading, endPoint: .bottomTrailing)

MainActor.assumeIsolated {
    let iso = ISO8601DateFormatter()
    var cases: [(app: String, sys: String)] = [("ar", "en"), ("en", "ar")]
    if !crossOnly { cases = [("ar", "ar"), ("en", "en")] + cases }
    for (app, sys) in cases {
        let d = load(app)
        let crossed = app != sys
        for (moment, hm) in [("day", "13:00"), ("night", "21:00")] {
            let t = iso.date(from: "2026-11-20T\(hm):00+03:00")!
            guard let m = MSModel.make(d, t) else { print("no model \(app) \(moment)"); continue }
            let modes = crossed ? ["full"] : ["full", "tinted"]
            for look in [MSLook.lapis, .gilded, .shamsa] {
                for (fam, size, pt) in sizes {
                    let corner: CGFloat = size == .large ? 26 : 24
                    let shape = RoundedRectangle(cornerRadius: corner, style: .continuous)
                    for mode in modes {
                        let v: AnyView = mode == "full"
                            ? AnyView(ZStack { MSGround(look: look, size: size, night: m.night); ManuscriptSunView(look: look, size: size, m: m) }.environment(\.mwFullColor, true))
                            : AnyView(ZStack { glass; Color.white.opacity(0.11); ManuscriptSunView(look: look, size: size, m: m) }.environment(\.mwFullColor, false))
                        shot(v.root(d).system(sys).environment(\.mwLiveTimers, false).environment(\.mwShowsBackground, true).environment(\.mwImages, pictures)
                            .containerShape(shape).clipShape(shape), pt, "\(look.rawValue)-\(fam)-\(moment)-\(mode)-app\(app)-sys\(sys)", key: "\(look.rawValue)-\(fam)")
                    }
                }
            }
            // the sky look kept as a choice (SunPathLook.sky): the widget's three sizes on their sky
            for (fam, size, pt) in sizes {
                let corner: CGFloat = size == .large ? 26 : 24
                let shape = RoundedRectangle(cornerRadius: corner, style: .continuous)
                let view: AnyView
                switch size {
                case .small: view = AnyView(SunPathSmallView(data: d, date: t))
                case .medium: view = AnyView(SunPathMediumView(data: d, date: t))
                case .large: view = AnyView(SunPathLargeView(data: d, date: t))
                }
                for mode in modes {
                    let v: AnyView = mode == "full"
                        ? AnyView(ZStack { SunSky(data: d, date: t); view }.environment(\.mwFullColor, true))
                        : AnyView(ZStack { glass; Color.white.opacity(0.11); view }.environment(\.mwFullColor, false))
                    shot(v.root(d).system(sys).environment(\.mwLiveTimers, false).environment(\.mwShowsBackground, true).environment(\.mwImages, pictures)
                        .containerShape(shape).clipShape(shape), pt, "sky-\(fam)-\(moment)-\(mode)-app\(app)-sys\(sys)", key: "sky-\(fam)")
                }
            }
            // the lock screen's rectangle and circle (one ink on a dark glass)
            for (fam, pt) in [("lockrect", CGSize(width: 172, height: 76)), ("lockcircle", CGSize(width: 76, height: 76))] {
                let view: AnyView = fam == "lockrect" ? AnyView(SunPathRectangularView(data: d, date: t)) : AnyView(SunPathCircularView(data: d, date: t))
                let shape = RoundedRectangle(cornerRadius: fam == "lockrect" ? 14 : 38, style: .continuous)
                shot(ZStack { Color(hex: 0x1d2433); view.foregroundColor(.white) }.root(d).system(sys).environment(\.mwLiveTimers, false)
                    .clipShape(shape), pt, "\(fam)-\(moment)-app\(app)-sys\(sys)", key: fam)
            }
        }
    }
    lines.append("")
    for k in peak.keys.sorted() { lines.append(String(format: "peak %@\t%.1f MB", k, peak[k]!)) }
    if only == nil { try? lines.joined(separator: "\n").write(to: out.appendingPathComponent("memory.tsv"), atomically: true, encoding: .utf8) }
    print("done")
}
