// The real ink of a text or icon inside its frame, from a screenshot (CLAUDE.md §8 «التوسيط البصري», Talal 3 Dec 09:43;
// add-on 0072-add279 §1 applies it to the widgets). The frame's own colour is the median of its border pixels; ink is
// every pixel whose luminance differs from it by more than the threshold (texture of the paper stays under it).
//   swift web/scripts/ink-bounds.swift ink <png> <x> <y> <w> <h> [threshold=60] [inset=3]
//     → JSON: the ink box, its gaps to the frame (top, bottom, leading, trailing, px), dx/dy of its centre from the
//       frame's centre (px, + is right/down), dy as % of the frame's height, and pass (|dy| ≤ max(1.5 px at 390 wide
//       scaled to the image, 4% of the frame) and the same for dx unless --start: an intended alignment to the start).
//   swift web/scripts/ink-bounds.swift diff <a.png> <b.png> <x> <y> <w> <h> → pixels whose channels differ by > 24.
//   swift web/scripts/ink-bounds.swift rows <png> <x> <y> <w> <h> [threshold=60] → the runs of rows with ink in the box,
//     and the gaps between them (px): two lines of text never touch (CLAUDE.md §8).
//   swift web/scripts/ink-bounds.swift frame <png> <x> <y> [tolerance=22] → the box of the fill around (x, y): every
//     pixel joined to it whose colour is within the tolerance of its colour (a tile, a pill, a band), then `ink` in it.
import CoreGraphics
import Foundation
import ImageIO

struct Bitmap {
    let w: Int, h: Int
    var px: [UInt8]
    init(_ path: String) {
        guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
              let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fatalError("cannot read \(path)") }
        w = img.width; h = img.height
        px = [UInt8](repeating: 0, count: w * h * 4)
        let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
    }
    func rgb(_ x: Int, _ y: Int) -> (Int, Int, Int) { let i = (y * w + x) * 4; return (Int(px[i]), Int(px[i + 1]), Int(px[i + 2])) }
    func lum(_ x: Int, _ y: Int) -> Double { let c = rgb(x, y); return 0.2126 * Double(c.0) + 0.7152 * Double(c.1) + 0.0722 * Double(c.2) }
}

let a = CommandLine.arguments
func int(_ i: Int) -> Int { Int(a[i])! }
func out(_ o: [String: Any]) {
    let d = try! JSONSerialization.data(withJSONObject: o, options: [.sortedKeys])
    print(String(data: d, encoding: .utf8)!)
}

switch a[1] {
case "ink":
    let b = Bitmap(a[2])
    let x0 = int(3), y0 = int(4), fw = int(5), fh = int(6)
    let th = a.count > 7 ? Double(a[7])! : 60
    let inset = a.count > 8 ? Int(a[8])! : 3
    let start = a.contains("--start")
    var border: [Double] = []
    for x in x0..<(x0 + fw) { border.append(b.lum(x, y0 + inset)); border.append(b.lum(x, y0 + fh - 1 - inset)) }
    for y in y0..<(y0 + fh) { border.append(b.lum(x0 + inset, y)); border.append(b.lum(x0 + fw - 1 - inset, y)) }
    let bg = border.sorted()[border.count / 2]
    var minX = Int.max, minY = Int.max, maxX = -1, maxY = -1, n = 0
    for y in (y0 + inset + 1)..<(y0 + fh - inset - 1) {
        for x in (x0 + inset + 1)..<(x0 + fw - inset - 1) where abs(b.lum(x, y) - bg) > th {
            minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y); n += 1
        }
    }
    guard n > 0 else { out(["ink": 0]); break }
    let top = minY - y0, bottom = y0 + fh - 1 - maxY, left = minX - x0, right = x0 + fw - 1 - maxX
    let dx = Double(left - right) / 2, dy = Double(top - bottom) / 2
    let tol = max(1.5 * Double(b.w) / 390, 0.04 * Double(fh))
    out(["frame": [x0, y0, fw, fh], "ink": [minX, minY, maxX - minX + 1, maxY - minY + 1], "pixels": n, "bg": Int(bg),
         "gaps": ["top": top, "bottom": bottom, "left": left, "right": right], "dx": dx, "dy": dy,
         "dyPct": (dy / Double(fh) * 1000).rounded() / 10, "tolerance": (tol * 10).rounded() / 10,
         "pass": abs(dy) <= tol && (start || abs(dx) <= max(tol, 0.04 * Double(fw)))])
case "diff":
    let p = Bitmap(a[2]), q = Bitmap(a[3])
    let x0 = int(4), y0 = int(5), fw = int(6), fh = int(7)
    var n = 0
    for y in y0..<(y0 + fh) {
        for x in x0..<(x0 + fw) {
            let c = p.rgb(x, y), d = q.rgb(x, y)
            if max(abs(c.0 - d.0), abs(c.1 - d.1), abs(c.2 - d.2)) > 24 { n += 1 }
        }
    }
    out(["differing": n, "of": fw * fh, "pct": (Double(n) / Double(fw * fh) * 10000).rounded() / 100])
case "rows":
    let b = Bitmap(a[2])
    let x0 = int(3), y0 = int(4), fw = int(5), fh = int(6)
    let th = a.count > 7 ? Double(a[7])! : 60
    var border: [Double] = []
    for x in x0..<(x0 + fw) { border.append(b.lum(x, y0)); border.append(b.lum(x, y0 + fh - 1)) }
    let bg = border.sorted()[border.count / 2]
    var runs: [[Int]] = []
    var start = -1
    for y in y0..<(y0 + fh) {
        var ink = false
        for x in x0..<(x0 + fw) where abs(b.lum(x, y) - bg) > th { ink = true; break }
        if ink && start < 0 { start = y }
        if !ink && start >= 0 { runs.append([start, y - 1]); start = -1 }
    }
    if start >= 0 { runs.append([start, y0 + fh - 1]) }
    let gaps = runs.count > 1 ? (1..<runs.count).map { runs[$0][0] - runs[$0 - 1][1] - 1 } : []
    out(["bg": Int(bg), "runs": runs, "gaps": gaps])
case "frame":
    let b = Bitmap(a[2])
    let sx = int(3), sy = int(4), tol = a.count > 5 ? Int(a[5])! : 22
    let seed = b.rgb(sx, sy)
    var seen = [Bool](repeating: false, count: b.w * b.h)
    var stack = [(sx, sy)]
    var minX = sx, maxX = sx, minY = sy, maxY = sy
    while let (x, y) = stack.popLast() {
        guard x >= 0, y >= 0, x < b.w, y < b.h, !seen[y * b.w + x] else { continue }
        let c = b.rgb(x, y)
        guard max(abs(c.0 - seed.0), abs(c.1 - seed.1), abs(c.2 - seed.2)) <= tol else { continue }
        seen[y * b.w + x] = true
        minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
        stack.append((x + 1, y)); stack.append((x - 1, y)); stack.append((x, y + 1)); stack.append((x, y - 1))
    }
    print("\(minX) \(minY) \(maxX - minX + 1) \(maxY - minY + 1)")
default:
    print("ink-bounds.swift ink|diff|frame …")
}
