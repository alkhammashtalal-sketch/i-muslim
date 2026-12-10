import CoreText
import SwiftUI
import UIKit
import WidgetKit

// Build 44's three widget fixes (relay/w1/topics/widget-manuscript.md (و), widget134's notes), drawn by the widget
// extension's own views inside the iOS simulator, the same way as widget140-render.swift, on the file the app writes in
// Riyadh on 20 November 2026 (worker/test/widget-sunpath-0072-add255.test.ts SUNPATH_SAMPLES). Run on the sources before
// (b1a9715b4, build 43) and after (widget-144) for the review queue's before/after:
//   1. the night cells against the countdown: A (lapis), B (gilded) and the sky's strip, medium and large, at 21:00
//      (after Isha 18:35: the countdown runs to the 21st's Fajr ٤:٥٢; the 20th's was ٤:٥١);
//   2. the small sky widget's third line against the sun: at 09:00, 11:45 (the sun at its height) and 14:00;
//   3. the countdown's label for VoiceOver: the accessibility tree of the hosted view, its labels printed (labels.txt).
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

func picture(_ set: String, _ file: String) -> Image {
    Image(uiImage: UIImage(contentsOfFile: widgets.appendingPathComponent("Assets.xcassets/\(set).imageset/\(file)").path)!)
}
let pictures = MWImages(named: ["paper": picture("paper", "paper.png"), "sky": picture("sky", "sky.png"), "ms-medal": picture("ms-medal", "ms-medal.png")])

func load(_ lang: String) -> WidgetData {
    try! JSONDecoder().decode(WidgetData.self, from: Data(contentsOf: samples.appendingPathComponent("sample-\(lang).json")))
}

@MainActor
func shot<V: View>(_ view: V, _ size: CGSize, _ name: String) {
    let r = ImageRenderer(content: view.frame(width: size.width, height: size.height))
    r.scale = scale
    r.isOpaque = false
    try! UIImage(cgImage: r.cgImage!).pngData()!.write(to: out.appendingPathComponent("\(name).png"))
    print(name)
}

/// Every accessibility label under a hosted view, depth first.
@MainActor
func labels<V: View>(_ view: V, _ size: CGSize) -> [String] {
    let host = UIHostingController(rootView: view.frame(width: size.width, height: size.height))
    let window = UIWindow(frame: CGRect(origin: .zero, size: size))
    window.rootViewController = host
    window.makeKeyAndVisible()
    host.view.frame = window.bounds
    host.view.layoutIfNeeded()
    RunLoop.main.run(until: Date().addingTimeInterval(0.3))
    var out: [String] = []
    func walk(_ o: NSObject, _ depth: Int) {
        if depth > 40 { return }
        if let l = o.accessibilityLabel, !l.isEmpty { out.append(l) }
        let n = o.accessibilityElementCount()
        if n != NSNotFound, n > 0 {
            for i in 0..<n { if let e = o.accessibilityElement(at: i) as? NSObject { walk(e, depth + 1) } }
        }
        for e in (o.accessibilityElements ?? []) { if let e = e as? NSObject { walk(e, depth + 1) } }
        if let v = o as? UIView { for s in v.subviews { walk(s, depth + 1) } }
    }
    walk(host.view, 0)
    window.isHidden = true
    var seen = Set<String>()
    return out.filter { seen.insert($0).inserted }
}

let sizes: [(String, MSSize, CGSize)] = [("small", .small, CGSize(width: 170, height: 170)), ("medium", .medium, CGSize(width: 364, height: 170)),
                                         ("large", .large, CGSize(width: 364, height: 382))]

func skyView(_ size: MSSize, _ d: WidgetData, _ t: Date) -> AnyView {
    switch size {
    case .small: return AnyView(SunPathSmallView(data: d, date: t))
    case .medium: return AnyView(SunPathMediumView(data: d, date: t))
    case .large: return AnyView(SunPathLargeView(data: d, date: t))
    }
}

/// SwiftUI builds its accessibility tree only for an assistive client: turn on the simulator's automation flag (the
/// same libAccessibility call snapshot-test tools use), so the labels below are those VoiceOver reads.
func enableAccessibility() {
    guard let h = dlopen("/usr/lib/libAccessibility.dylib", RTLD_NOW), let f = dlsym(h, "_AXSSetAutomationEnabled") else { return }
    typealias Set = @convention(c) (Int32) -> Void
    unsafeBitCast(f, to: Set.self)(1)
}

MainActor.assumeIsolated {
    enableAccessibility()
    let labelsOnly = ProcessInfo.processInfo.environment["W144_LABELS_ONLY"] == "1"
    let iso = ISO8601DateFormatter()
    var report: [String] = []
    for lang in ["ar", "en", "ur"] {
        let d = load(lang)
        // 1. the night cells at 21:00
        let night = iso.date(from: "2026-11-20T21:00:00+03:00")!
        if !labelsOnly, let m = MSModel.make(d, night) {
            for look in [MSLook.lapis, .gilded] {
                for (fam, size, pt) in sizes where size != .small {
                    let shape = RoundedRectangle(cornerRadius: size == .large ? 26 : 24, style: .continuous)
                    let v = ZStack { MSGround(look: look, size: size, night: m.night); ManuscriptSunView(look: look, size: size, m: m) }
                        .environment(\.mwFullColor, true).environment(\.mwLiveTimers, false).environment(\.mwShowsBackground, true)
                        .environment(\.mwImages, pictures).containerShape(shape).clipShape(shape)
                    shot(v, pt, "cells-\(look.rawValue)-\(fam)-2100-\(lang)")
                }
            }
            report.append("[\(lang) 21:00] cells: \(m.clocks.joined(separator: " | "))  next: \(m.nextName) \(m.nextClock)")
        }
        for (fam, size, pt) in sizes where size != .small && !labelsOnly {
            let shape = RoundedRectangle(cornerRadius: size == .large ? 26 : 24, style: .continuous)
            let v = ZStack { SunSky(data: d, date: night); skyView(size, d, night) }
                .environment(\.mwFullColor, true).environment(\.mwLiveTimers, false).environment(\.mwShowsBackground, true)
                .environment(\.mwImages, pictures).containerShape(shape).clipShape(shape)
            shot(v, pt, "cells-sky-\(fam)-2100-\(lang)")
        }
        // 2. the small sky widget through the day
        for hm in ["09:00", "11:45", "14:00"] where !labelsOnly {
            let t = iso.date(from: "2026-11-20T\(hm):00+03:00")!
            let shape = RoundedRectangle(cornerRadius: 24, style: .continuous)
            let v = ZStack { SunSky(data: d, date: t); SunPathSmallView(data: d, date: t) }
                .environment(\.mwFullColor, true).environment(\.mwLiveTimers, false).environment(\.mwShowsBackground, true)
                .environment(\.mwImages, pictures).containerShape(shape).clipShape(shape)
            shot(v, CGSize(width: 170, height: 170), "small-sky-\(hm.replacingOccurrences(of: ":", with: ""))-\(lang)")
        }
        // 3. VoiceOver's labels with the live timer (as on the phone)
        for hm in ["09:00", "21:00"] {
            let t = iso.date(from: "2026-11-20T\(hm):00+03:00")!
            let sky = ZStack { SunSky(data: d, date: t); SunPathMediumView(data: d, date: t) }
                .environment(\.mwFullColor, true).environment(\.mwLiveTimers, true).environment(\.mwShowsBackground, true)
            report.append("[\(lang) \(hm)] sky medium: " + labels(sky, CGSize(width: 364, height: 170)).joined(separator: " ‖ "))
            if let m = MSModel.make(d, t) {
                let ms = ZStack { MSGround(look: .lapis, size: .medium, night: m.night); ManuscriptSunView(look: .lapis, size: .medium, m: m) }
                    .environment(\.mwFullColor, true).environment(\.mwLiveTimers, true).environment(\.mwShowsBackground, true)
                    .environment(\.mwImages, pictures)
                report.append("[\(lang) \(hm)] lapis medium: " + labels(ms, CGSize(width: 364, height: 170)).joined(separator: " ‖ "))
            }
        }
    }
    try! report.joined(separator: "\n").write(to: out.appendingPathComponent("labels.txt"), atomically: true, encoding: .utf8)
    print("done")
}
