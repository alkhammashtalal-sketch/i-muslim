// OCR of a PDF's pages by macOS Vision (VNRecognizeTextRequest, accurate, revision 3), page by page, each page opened by
// a «[[page N]]» line and its lines top to bottom (decision 132 of 1.3: OCR is an implementation choice; Vision in the
// languages it supports: en, fr, it, de, es, pt, zh, ja, ko, ru, uk, th, vi, ar, tr, id, ms and a few more, never
// bn, hi, ta, ml, ur, am). One book at a time. Not a dependency of the repository:
//   swiftc -O scripts/ingest/vision-ocr.swift -o /tmp/vision-ocr
//   /tmp/vision-ocr <book.pdf> <lang,lang> [first-page last-page] > <book.pdf>.ocr.txt
// With OCR_Y=1 each line is «<top>\t<text>», its top as a fraction of the page (0 at the top), so another OCR's lines
// can be set among them (scripts/ingest/ocr-merge.py).
// With OCR_BOX=1 (add-on 0072-add269) each page is one JSON line in the shape of scripts/ingest/tesseract-ocr.cjs:
//   {"page": N, "lines": [{"box": [x0, y0, x1, y1] (fractions of the page, 0 at the top), "text": "…", "conf": …}]}
// so it can be the second engine of a line-by-line comparison (scripts/ingest/ocr-compare.py).
import Foundation
import ImageIO
import PDFKit
import Vision

let a = CommandLine.arguments
// add-on 0072-add269: a folder of page images (p0001.png …, as scripts/ingest/pdf-render.swift writes them, perhaps
// with their contrast raised) in place of the PDF, so Vision reads the same pixels as the other engines
var isDir: ObjCBool = false
let dirMode = a.count > 1 && FileManager.default.fileExists(atPath: a[1], isDirectory: &isDir) && isDir.boolValue
let doc: PDFDocument? = dirMode ? nil : (a.count > 1 ? PDFDocument(url: URL(fileURLWithPath: a[1])) : nil)
guard a.count > 2, dirMode || doc != nil else {
  FileHandle.standardError.write("usage: vision-ocr <file.pdf|pages-dir> <langs> [from to]\n".data(using: .utf8)!)
  exit(1)
}
let langs = a[2].split(separator: ",").map(String.init)
let count = doc?.pageCount ?? 9999
let from = a.count > 3 ? max(1, Int(a[3])!) : 1
let to = a.count > 4 ? min(count, Int(a[4])!) : count
for i in from...to {
  autoreleasepool {
    var cgOpt: CGImage? = nil
    if dirMode {
      let f = URL(fileURLWithPath: a[1]).appendingPathComponent(String(format: "p%04d.png", i))
      guard let src = CGImageSourceCreateWithURL(f as CFURL, nil) else { return }
      cgOpt = CGImageSourceCreateImageAtIndex(src, 0, nil)
    } else {
      guard let page = doc!.page(at: i - 1) else { return }
      let box = page.bounds(for: .mediaBox)
      let scale: CGFloat = 3
      let img = page.thumbnail(of: CGSize(width: box.width * scale, height: box.height * scale), for: .mediaBox)
      cgOpt = img.cgImage(forProposedRect: nil, context: nil, hints: nil)
    }
    guard let cg = cgOpt else { return }
    let req = VNRecognizeTextRequest()
    req.recognitionLevel = .accurate
    req.recognitionLanguages = langs
    req.usesLanguageCorrection = false
    if ProcessInfo.processInfo.environment["OCR_BOX"] == "1" {
      // add-on 0072-add269: small print (a line under 1/32 of the page's height) is read too
      req.minimumTextHeight = 0.005
    }
    try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
    let obs = (req.results ?? []).sorted { $0.boundingBox.midY > $1.boundingBox.midY }
    if ProcessInfo.processInfo.environment["OCR_BOX"] == "1" {
      var lines: [[String: Any]] = []
      for o in obs {
        guard let t = o.topCandidates(1).first else { continue }
        let b = o.boundingBox
        let box = [b.minX, 1 - b.maxY, b.maxX, 1 - b.minY].map { (Double($0) * 10000).rounded() / 10000 }
        lines.append(["box": box, "text": t.string, "conf": Double(t.confidence)])
      }
      let d = try! JSONSerialization.data(withJSONObject: ["page": i, "lines": lines], options: [.sortedKeys])
      print(String(data: d, encoding: .utf8)!)
      return
    }
    print("[[page \(i)]]")
    let withY = ProcessInfo.processInfo.environment["OCR_Y"] == "1"
    for o in obs {
      if let t = o.topCandidates(1).first {
        print(withY ? String(format: "%.4f\t%@", 1 - o.boundingBox.maxY, t.string) : t.string)
      }
    }
  }
}
