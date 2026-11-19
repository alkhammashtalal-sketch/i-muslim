// A PDF's pages as PNG images (macOS PDFKit), for OCR by tesseract.js where macOS Vision has no model for the language
// (decision 134 of 1.3: bn, hi, ur, ta, ml, ps, yo). One book at a time. Not a dependency of the repository:
//   swiftc -O scripts/ingest/pdf-render.swift -o /tmp/pdf-render
//   /tmp/pdf-render <book.pdf> <out-dir> [scale=3] [first last]   → <out-dir>/p0001.png …
import AppKit
import Foundation
import PDFKit

let a = CommandLine.arguments
guard a.count > 2, let doc = PDFDocument(url: URL(fileURLWithPath: a[1])) else {
  FileHandle.standardError.write("usage: pdf-render <file.pdf> <out-dir> [scale] [from to]\n".data(using: .utf8)!)
  exit(1)
}
let out = URL(fileURLWithPath: a[2])
try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
let scale = a.count > 3 ? CGFloat(Double(a[3])!) : 3
let from = a.count > 4 ? max(1, Int(a[4])!) : 1
let to = a.count > 5 ? min(doc.pageCount, Int(a[5])!) : doc.pageCount
for i in from...to {
  autoreleasepool {
    guard let page = doc.page(at: i - 1) else { return }
    let box = page.bounds(for: .mediaBox)
    let w = Int(box.width * scale), h = Int(box.height * scale)
    guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                              space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return }
    ctx.setFillColor(gray: 1, alpha: 1)
    ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
    ctx.scaleBy(x: scale, y: scale)
    page.draw(with: .mediaBox, to: ctx)
    guard let img = ctx.makeImage() else { return }
    let rep = NSBitmapImageRep(cgImage: img)
    let f = out.appendingPathComponent(String(format: "p%04d.png", i))
    try? rep.representation(using: .png, properties: [:])?.write(to: f)
  }
}
print("\(to - from + 1) pages")
