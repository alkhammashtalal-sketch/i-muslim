import AppKit
import CoreText
import SwiftUI

// CLAUDE.md §8 «التوسيط البصري» for the premium watch screens (add-on 0072-add282): each line of the screens and the
// complications drawn by its own view (WatchArt.swift InkLine: the box and the ink offset the watch draws), on the Mac at
// 2x, and its ink measured in its box: the room above and below, the same within max(1.5 pt, 4% of the box); a tall
// Amiri name may reach 1 pt past the board's 1.1 line, into the room its neighbours keep. One JSON line per case.
//   watch-282-ink <fonts dir> <cases.json>   cases: [{id, text, font, size, box, width}]

let args = CommandLine.arguments
for f in (try? FileManager.default.contentsOfDirectory(at: URL(fileURLWithPath: args[1]), includingPropertiesForKeys: nil)) ?? [] where f.pathExtension == "ttf" {
    CTFontManagerRegisterFontsForURL(f as CFURL, .process, nil)
}
struct Case: Decodable { var id: String; var text: String; var font: String; var size: Double; var box: Double; var width: Double }
let cases = try! JSONDecoder().decode([Case].self, from: Data(contentsOf: URL(fileURLWithPath: args[2])))

@MainActor func measure(_ c: Case) -> [String: Any] {
    let v = InkLine(text: c.text, font: c.font, size: c.size, box: c.box, color: .black)
        .frame(width: c.width, height: c.box)
        .background(Color.white)
        .environment(\.layoutDirection, .rightToLeft)
    let r = ImageRenderer(content: v)
    r.scale = 2
    guard let cg = r.cgImage else { return ["id": c.id, "error": "no image"] }
    let w = cg.width, h = cg.height
    var px = [UInt8](repeating: 0, count: w * h * 4)
    let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
    // the box: the rows of the white ground (the frame the watch gives the line); the ink: dark opaque pixels anywhere,
    // so ink outside the box counts against it
    var top = -1, bottom = -1, boxTop = -1, boxBottom = -1
    for y in 0..<h {   // rows from the top
        let row = h - 1 - y
        var dark = false, ground = false
        for x in 0..<w {
            let i = (row * w + x) * 4
            guard px[i + 3] > 200 else { continue }
            if px[i] < 128 { dark = true } else if px[i] > 240 { ground = true }
        }
        if dark { if top < 0 { top = y }; bottom = y }
        if ground { if boxTop < 0 { boxTop = y }; boxBottom = y }
    }
    guard top >= 0, boxTop >= 0 else { return ["id": c.id, "error": "no ink"] }
    let above = Double(top - boxTop) / 2, below = Double(boxBottom - bottom) / 2
    let tol = max(1.5, 0.04 * c.box)
    return ["id": c.id, "box": Double(boxBottom - boxTop + 1) / 2, "above": above, "below": below, "dy": (below - above) / 2, "tol": tol, "pass": abs(below - above) / 2 <= tol && above >= -1 && below >= -1]
}

MainActor.assumeIsolated {
    for c in cases {
        let d = try! JSONSerialization.data(withJSONObject: measure(c), options: [.sortedKeys])
        print(String(data: d, encoding: .utf8)!)
    }
}
