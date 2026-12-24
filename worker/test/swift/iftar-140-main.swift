import AppKit
import CoreText
import SwiftUI

// worker/test/widget-iftar-swift-140.test.ts: «العدّ إلى الإفطار» of the iPhone's widgets and Lock Screen, compiled on the Mac
// with the app's own Swift (Shared/PrayerPlan.swift, MuslimWidgets/MoreViews.swift) and asked here.
//   main state <widgets.json> <now ms>…    → for each moment {"kind","date"} as the widget and the watch decide it
//   main moments <widgets.json> <now ms>   → when it changes by itself
//   main draw <fonts dir> <widgets.json> <now ms> <out dir> <name> → the box of the ink of each view, and its picture

// The widgets' kinds are named in the files of the widgets themselves (App Intents and WidgetKit's bundles, not compiled
// here); nothing of them is drawn, so empty names stand in.
enum MuslimKind { static let ayah = "", hadith = "", mawaqif = "", name = "", salaf = "", adhkar = "", tasbih = "" }
enum MoreKind { static let qudsi = "" }

let a = CommandLine.arguments
func out(_ v: Any) { print(String(data: try! JSONSerialization.data(withJSONObject: v, options: [.sortedKeys, .fragmentsAllowed]), encoding: .utf8)!) }
struct Root: Decodable { struct More: Decodable { var iftar: IftarPlan.Block? }; var more: More? }
func block(_ p: String) -> IftarPlan.Block? {
    FileManager.default.contents(atPath: p).flatMap { try? JSONDecoder().decode(Root.self, from: $0) }?.more?.iftar
}

@MainActor func draw(_ name: String, _ size: CGSize, start: Bool, ground: Color?, _ dir: URL, _ view: some View) {
    let scale: CGFloat = 4
    // the ink alone on a clear ground, then the picture on the ground it stands on
    let r = ImageRenderer(content: view.frame(width: size.width, height: size.height))
    r.scale = scale
    r.isOpaque = false
    guard let img = r.cgImage else { out(["name": name, "error": "render"]); return }
    let shown = ImageRenderer(content: ZStack { (ground ?? .black); view }.frame(width: size.width, height: size.height))
    shown.scale = scale
    if let p = shown.cgImage, let dest = CGImageDestinationCreateWithURL(dir.appendingPathComponent("\(name).png") as CFURL, "public.png" as CFString, 1, nil) {
        CGImageDestinationAddImage(dest, p, nil)
        CGImageDestinationFinalize(dest)
    }
    let w = img.width, h = img.height
    var px = [UInt8](repeating: 0, count: w * h * 4)
    let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(),
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
    var minX = Int.max, minY = Int.max, maxX = -1, maxY = -1
    for y in 0..<h { for x in 0..<w where px[(y * w + x) * 4 + 3] > 60 { minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y) } }
    guard maxX >= 0 else { out(["name": name, "ink": 0]); return }
    // CGContext's rows run bottom-up: the top of the picture is the highest y.
    let top = Double(h - 1 - maxY) / Double(scale), bottom = Double(minY) / Double(scale)
    let left = Double(minX) / Double(scale), right = Double(w - 1 - maxX) / Double(scale)
    let dy = (top - bottom) / 2, dx = (left - right) / 2
    let pass = abs(dy) <= max(1.5, 0.04 * Double(size.height)) && (start || abs(dx) <= max(1.5, 0.04 * Double(size.width)))
    out(["name": name, "top": top, "bottom": bottom, "left": left, "right": right, "dy": dy, "dx": dx, "pass": pass])
}

switch a[1] {
case "state":
    let b = block(a[2])
    for t in a.dropFirst(3) {
        switch IftarPlan.state(b, now: Double(t)!) {
        case .counting(let d): out(["kind": "counting", "date": d.date])
        case .next(let d): out(["kind": "next", "date": d.date])
        case .none: out(["kind": "none"])
        }
    }
case "moments":
    out(IftarPlan.moments(block(a[2]), now: Double(a[3])!))
case "draw":
    for f in (try? FileManager.default.contentsOfDirectory(at: URL(fileURLWithPath: a[2]), includingPropertiesForKeys: nil)) ?? [] where f.pathExtension == "ttf" {
        CTFontManagerRegisterFontsForURL(f as CFURL, .process, nil)
    }
    let file = FileManager.default.contents(atPath: a[3])!
    let data: WidgetData
    do { data = try JSONDecoder().decode(WidgetData.self, from: file) } catch { print("decode: \(error)"); exit(2) }
    let date = Date(timeIntervalSince1970: Double(a[4])! / 1000), dir = URL(fileURLWithPath: a[5]), n = a[6]
    MainActor.assumeIsolated {
        // the Lock Screen's two on the smallest phone's boards (SE: 141 by 58, 58 by 58)
        draw("\(n)-rectangular", CGSize(width: 141, height: 58), start: true, ground: nil, dir, IftarRectangularView(data: data, date: date, live: false).foregroundColor(.white))
        draw("\(n)-circular", CGSize(width: 58, height: 58), start: true, ground: nil, dir, IftarCircularView(data: data, date: date, live: false).foregroundColor(.white))
        draw("\(n)-circular-ink", CGSize(width: 58, height: 58), start: false, ground: nil, dir, IftarCircularView(data: data, date: date, live: false, ring: false).foregroundColor(.white))
        for (k, m, size) in [("small", false, CGSize(width: 148, height: 148)), ("medium", true, CGSize(width: 321, height: 148))] {
            draw("\(n)-\(k)", size, start: true, ground: nil, dir, FastingDaysView(data: data, date: date, medium: m, live: false))
        }
    }
default: break
}
