import AppKit
import CoreText
import SwiftUI

// worker/test/watch-qa-133.test.ts (Talal, 4 Dec: «اختبار مختلف أحجام شاشات الساعة»; CLAUDE.md §8): the watch's own
// complication views drawn on the Mac at the sizes of the Human Interface Guidelines' «Complications» table, the
// smallest watch to the largest (accessoryCircular 42, 44.5, 47, 50 pt; accessoryRectangular 162x69, 171.5x73, 184x78,
// 193x82 pt: 40 mm, 41 mm, 44 mm, 45/49 mm), and the watch screen's rows at its widths (40 mm 162 pt to 49 mm 205 pt,
// less the screen's padding). For each: the ink's gaps in its frame, whether it stays inside, and whether it is in the
// middle (|dy| ≤ max(1.5 pt, 4% of the height); |dx| the same unless the design aligns it to the start).
//   main <fonts dir> <slice.json> <now ms> <out dir> → JSON lines

let a = CommandLine.arguments
for f in (try? FileManager.default.contentsOfDirectory(at: URL(fileURLWithPath: a[1]), includingPropertiesForKeys: nil)) ?? [] where f.pathExtension == "ttf" {
    CTFontManagerRegisterFontsForURL(f as CFURL, .process, nil)
}
let slice = FileManager.default.contents(atPath: a[2])
let now = Double(a[3])!
let outDir = URL(fileURLWithPath: a[4])
let scale: CGFloat = 4
let date = Date(timeIntervalSince1970: now / 1000)
let face = WatchFace(state: WatchSlice.state(slice, now: now), date: date, live: false)

@MainActor func measure(_ name: String, _ size: CGSize, start: Bool, _ view: some View) {
    let r = ImageRenderer(content: view.frame(width: size.width, height: size.height))
    r.scale = scale
    r.isOpaque = false
    guard let img = r.cgImage else { print("{\"name\":\"\(name)\",\"error\":\"render\"}"); return }
    let w = img.width, h = img.height
    var px = [UInt8](repeating: 0, count: w * h * 4)
    let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(),
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
    var minX = Int.max, minY = Int.max, maxX = -1, maxY = -1
    for y in 0..<h { for x in 0..<w where px[(y * w + x) * 4 + 3] > 60 { minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y) } }
    if let dest = CGImageDestinationCreateWithURL(outDir.appendingPathComponent("\(name).png") as CFURL, "public.png" as CFString, 1, nil) {
        CGImageDestinationAddImage(dest, img, nil)
        CGImageDestinationFinalize(dest)
    }
    guard maxX >= 0 else { print("{\"name\":\"\(name)\",\"ink\":0}"); return }
    let top = Double(h - 1 - maxY) / Double(scale), bottom = Double(minY) / Double(scale)
    let left = Double(minX) / Double(scale), right = Double(w - 1 - maxX) / Double(scale)
    let dy = (top - bottom) / 2, dx = (left - right) / 2
    let tol = max(1.5, 0.04 * Double(size.height)), tolX = max(1.5, 0.04 * Double(size.width))
    // inside: no ink on the frame's edge (a letter cut by the frame would touch it)
    let inside = top > 0 && bottom > 0 && left > 0 && right > 0
    let pass = inside && abs(dy) <= tol && (start || abs(dx) <= tolX)
    let o: [String: Any] = ["name": name, "frame": [size.width, size.height], "gaps": ["top": top, "bottom": bottom, "left": left, "right": right],
                            "dy": (dy * 100).rounded() / 100, "dx": (dx * 100).rounded() / 100, "inside": inside, "start": start, "pass": pass]
    print(String(data: try! JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]), encoding: .utf8)!)
}

MainActor.assumeIsolated {
    let watches: [(String, CGFloat, CGSize, CGFloat)] = [
        ("40mm", 42, CGSize(width: 162, height: 69), 162),
        ("41mm", 44.5, CGSize(width: 171.5, height: 73), 176),
        ("44mm", 47, CGSize(width: 184, height: 78), 184),
        ("49mm", 50, CGSize(width: 193, height: 82), 205),
    ]
    for (mm, c, rect, screen) in watches {
        let circle = CGSize(width: c, height: c)
        measure("\(mm)-next-circular", circle, start: false, NextCircular(face: face, ring: false))
        measure("\(mm)-hijri-circular", circle, start: false, HijriCircular(face: face))
        measure("\(mm)-next-rectangular", rect, start: true, NextRectangular(face: face))
        measure("\(mm)-hijri-rectangular", rect, start: true, HijriRectangular(face: face))
        measure("\(mm)-quiet-rectangular", rect, start: false, NextRectangular(face: WatchFace(state: .noData, date: date, live: false)))
        if case .ready(let r) = face.state {
            // the screen's rows: its width less the ScrollView's 4 pt each side, at least 44 pt high (WatchRow.minHeight)
            for t in r.day.times {
                measure("\(mm)-row-\(t.key)", CGSize(width: screen - 8, height: WatchRow.minHeight), start: true,
                        TimeRow(time: t, next: t.key == r.next.key, band: false).environment(\.layoutDirection, r.model.rtl ? .rightToLeft : .leftToRight))
            }
        }
    }
}
