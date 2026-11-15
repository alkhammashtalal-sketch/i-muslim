import AVFoundation
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

// «حفظ فيديو» (add-on 0072-add169 §٢): the iOS writer (web/ios/App/App/CardsVideoWriter.swift) driven as the app drives
// it, with no app around it: a set of cards, each a JPEG 1080 × 1920 of its own colour, written as export.ts writes them
// (each card at rest one picture for 72 frames, the fan's turn 18 pictures of one frame, the last card 90 frames), then
// the file read back with AVFoundation: H.264, 1080 × 1920, the picture's track alone (no audio), 3 s a card, every
// frame there, and each card's colour at its time. Built and run by cards-video-ios-check.sh, on the Mac and in the
// simulator.   cards-video-check <out.mp4> [cards]
let args = CommandLine.arguments
let out = URL(fileURLWithPath: args.count > 1 ? args[1] : NSTemporaryDirectory() + "cards-video-check.mp4")
let cards = args.count > 2 ? Int(args[2]) ?? 4 : 4
let (W, H, FPS) = (1080, 1920, Int32(30))

func color(_ k: Int) -> (CGFloat, CGFloat, CGFloat) {
    let all: [(CGFloat, CGFloat, CGFloat)] = [(0.10, 0.18, 0.34), (0.06, 0.36, 0.30), (0.59, 0.24, 0.16), (0.93, 0.86, 0.73), (0.43, 0.25, 0.55)]
    return all[k % all.count]
}
/// A card's picture: its colour, and a lighter band whose height moves with `t` (a turn's pictures differ).
func jpeg(_ k: Int, _ t: Double) -> Data {
    let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    let (r, g, b) = color(k)
    ctx.setFillColor(red: r, green: g, blue: b, alpha: 1)
    ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
    ctx.setFillColor(red: 1, green: 1, blue: 1, alpha: 0.5)
    ctx.fill(CGRect(x: 0, y: Int(100 + t * 200), width: W, height: 40))
    let data = NSMutableData()
    let dst = CGImageDestinationCreateWithData(data, UTType.jpeg.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(dst, ctx.makeImage()!, [kCGImageDestinationLossyCompressionQuality: 0.92] as CFDictionary)
    CGImageDestinationFinalize(dst)
    return data as Data
}

func fail(_ s: String) -> Never {
    print("FAIL: \(s)")
    exit(1)
}

let t0 = Date()
let w = try CardsVideoWriter(url: out, width: W, height: H, fps: FPS)
for k in 0..<cards {
    let last = k == cards - 1
    try w.append(image: jpeg(k, 0), count: last ? 90 : 72)
    if !last { for f in 0..<18 { try w.append(image: jpeg(k, Double(f + 1) / 19), count: 1) } }
}
let sem = DispatchSemaphore(value: 0)
var finished: Error?
w.finish { finished = $0; sem.signal() }
sem.wait()
if let e = finished { fail("finish: \(e)") }
let written = Date().timeIntervalSince(t0)

let asset = AVURLAsset(url: out)
let done = DispatchSemaphore(value: 0)
Task {
    do {
        let d = try await asset.load(.duration)
        let audio = try await asset.loadTracks(withMediaType: .audio)
        guard let v = try await asset.loadTracks(withMediaType: .video).first else { fail("no video track") }
        let all = try await asset.load(.tracks)
        let size = try await v.load(.naturalSize)
        let sub = CMFormatDescriptionGetMediaSubType(try await v.load(.formatDescriptions)[0])
        let r = try AVAssetReader(asset: asset)
        let o = AVAssetReaderTrackOutput(track: v, outputSettings: nil)
        r.add(o)
        r.startReading()
        var n = 0
        // the frames themselves (the reader also hands empty marker buffers, with no data)
        while let sb = o.copyNextSampleBuffer() { if CMSampleBufferGetDataBuffer(sb) != nil { n += CMSampleBufferGetNumSamples(sb) } }
        let want = Double(cards) * 3
        if abs(d.seconds - want) > 0.001 { fail("length \(d.seconds) s, not \(want)") }
        if !audio.isEmpty || all.count != 1 { fail("tracks: \(all.map { $0.mediaType.rawValue })") }
        if size != CGSize(width: W, height: H) { fail("size \(size)") }
        if sub != kCMVideoCodecType_H264 { fail("codec \(sub)") }
        if n != cards * 90 { fail("\(n) frames, not \(cards * 90)") }
        // each card's colour in the middle of its time at rest
        let g = AVAssetImageGenerator(asset: asset)
        g.requestedTimeToleranceBefore = .zero
        g.requestedTimeToleranceAfter = .zero
        for k in 0..<cards {
            let (img, _) = try await g.image(at: CMTime(seconds: Double(k) * 3 + 1.2, preferredTimescale: 600))
            let ctx = CGContext(data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
            ctx.draw(img, in: CGRect(x: -CGFloat(img.width) / 2, y: -CGFloat(img.height) / 2, width: CGFloat(img.width), height: CGFloat(img.height)))
            let p = ctx.data!.assumingMemoryBound(to: UInt8.self)
            let (r, gg, b) = color(k)
            let got = [Double(p[0]), Double(p[1]), Double(p[2])]
            let exp = [Double(r * 255), Double(gg * 255), Double(b * 255)]
            if zip(got, exp).contains(where: { abs($0 - $1) > 14 }) { fail("card \(k + 1): colour \(got), not \(exp)") }
        }
        let bytes = (try FileManager.default.attributesOfItem(atPath: out.path)[.size] as? Int) ?? 0
        print("OK cards=\(cards) seconds=\(d.seconds) frames=\(n) size=\(Int(size.width))x\(Int(size.height)) codec=avc1 audioTracks=0 bytes=\(bytes) written=\(String(format: "%.2f", written))s file=\(out.path)")
    } catch {
        fail("\(error)")
    }
    done.signal()
}
done.wait()
