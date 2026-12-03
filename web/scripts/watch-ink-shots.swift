// CLAUDE.md §8 «التوسيط البصري» on the watch simulator's pictures (add-on 0072-add278; watch-sim-shots.sh): every
// frame of the debug gallery (a grey disc, band or capsule on black) is found, and the light ink inside it (letters,
// digits, the moon: everything brighter than the frame by more than the threshold) measured: its gaps to the frame and
// whether it is in the middle, |dy| ≤ max(1.5 pt, 4% of the frame's height), and |dx| the same unless the design
// aligns it to the start (the rectangles: --start-wide, frames wider than they are tall twice over).
//   swift web/scripts/watch-ink-shots.swift <png> [scale=2] → JSON lines, one per frame
import CoreGraphics
import Foundation
import ImageIO

let a = CommandLine.arguments
guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1]) as CFURL, nil), let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fatalError("cannot read \(a[1])") }
let scale = a.count > 2 ? Double(a[2])! : 2
let w = img.width, h = img.height
var px = [UInt8](repeating: 0, count: w * h * 4)
let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
// rows top-down
func rgb(_ x: Int, _ y: Int) -> (Int, Int, Int) { let i = ((h - 1 - y) * w + x) * 4; return (Int(px[i]), Int(px[i + 1]), Int(px[i + 2])) }
func lum(_ x: Int, _ y: Int) -> Double { let c = rgb(x, y); return 0.2126 * Double(c.0) + 0.7152 * Double(c.1) + 0.0722 * Double(c.2) }
func isFill(_ x: Int, _ y: Int) -> Bool { let c = rgb(x, y); let l = lum(x, y); return l >= 22 && l <= 50 && max(c.0, c.1, c.2) - min(c.0, c.1, c.2) <= 6 }

var seen = [Bool](repeating: false, count: w * h)
var frames: [(Int, Int, Int, Int, Double)] = []
for y in 0..<h {
    for x in 0..<w where !seen[y * w + x] && isFill(x, y) {
        var stack = [(x, y)], minX = x, maxX = x, minY = y, maxY = y, n = 0, sum = 0.0
        seen[y * w + x] = true
        while let (cx, cy) = stack.popLast() {
            n += 1; sum += lum(cx, cy)
            minX = min(minX, cx); maxX = max(maxX, cx); minY = min(minY, cy); maxY = max(maxY, cy)
            for (dx, dy) in [(1, 0), (-1, 0), (0, 1), (0, -1)] {
                let nx = cx + dx, ny = cy + dy
                guard nx >= 0, ny >= 0, nx < w, ny < h, !seen[ny * w + nx], isFill(nx, ny) else { continue }
                seen[ny * w + nx] = true
                stack.append((nx, ny))
            }
        }
        if n > 2000, maxX - minX > 40, maxY - minY > 30 { frames.append((minX, minY, maxX - minX + 1, maxY - minY + 1, sum / Double(n))) }
    }
}
for (fx, fy, fw, fh, bg) in frames {
    var minX = Int.max, minY = Int.max, maxX = -1, maxY = -1
    for y in fy..<(fy + fh) { for x in fx..<(fx + fw) where lum(x, y) > bg + 60 { minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y) } }
    guard maxX >= 0 else { print("{\"frame\":[\(fx),\(fy),\(fw),\(fh)],\"ink\":0}"); continue }
    let top = Double(minY - fy), bottom = Double(fy + fh - 1 - maxY), left = Double(minX - fx), right = Double(fx + fw - 1 - maxX)
    let dy = (top - bottom) / 2, dx = (left - right) / 2
    let tol = max(1.5 * scale, 0.04 * Double(fh)), tolX = max(1.5 * scale, 0.04 * Double(fw))
    let start = fw > 2 * fh && fh > 60 * Int(scale) / 2 // the rectangles (not the inline capsule): aligned to the start by design
    let pass = abs(dy) <= tol && (start || abs(dx) <= tolX)
    let o: [String: Any] = ["frame": [fx, fy, fw, fh], "ink": [minX, minY, maxX - minX + 1, maxY - minY + 1], "gaps": ["top": top, "bottom": bottom, "left": left, "right": right],
                            "dyPt": (dy / scale * 100).rounded() / 100, "dxPt": (dx / scale * 100).rounded() / 100, "tolerancePt": (tol / scale * 100).rounded() / 100, "start": start, "pass": pass]
    print(String(data: try! JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]), encoding: .utf8)!)
}
