// OCR of a PDF's pages by macOS Vision (VNRecognizeTextRequest, accurate, revision 3), page by page, each page opened by
// a «[[page N]]» line and its lines top to bottom (decision 132 of 1.3: OCR is an implementation choice; Vision in the
// languages it supports: en, fr, it, de, es, pt, zh, ja, ko, ru, uk, th, vi, ar, tr, id, ms and a few more, never
// bn, hi, ta, ml, ur, am). One book at a time. Not a dependency of the repository:
//   swiftc -O scripts/ingest/vision-ocr.swift -o /tmp/vision-ocr
//   /tmp/vision-ocr <book.pdf> <lang,lang> [first-page last-page] > <book.pdf>.ocr.txt
// With OCR_Y=1 each line is «<top>\t<text>», its top as a fraction of the page (0 at the top), so another OCR's lines
// can be set among them (scripts/ingest/ocr-merge.py).
import Foundation
import PDFKit
import Vision

let a = CommandLine.arguments
guard a.count > 2, let doc = PDFDocument(url: URL(fileURLWithPath: a[1])) else {
  FileHandle.standardError.write("usage: vision-ocr <file.pdf> <langs> [from to]\n".data(using: .utf8)!)
  exit(1)
}
let langs = a[2].split(separator: ",").map(String.init)
let from = a.count > 3 ? max(1, Int(a[3])!) : 1
let to = a.count > 4 ? min(doc.pageCount, Int(a[4])!) : doc.pageCount
for i in from...to {
  autoreleasepool {
    guard let page = doc.page(at: i - 1) else { return }
    let box = page.bounds(for: .mediaBox)
    let scale: CGFloat = 3
    let img = page.thumbnail(of: CGSize(width: box.width * scale, height: box.height * scale), for: .mediaBox)
    guard let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { return }
    let req = VNRecognizeTextRequest()
    req.recognitionLevel = .accurate
    req.recognitionLanguages = langs
    req.usesLanguageCorrection = false
    try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
    print("[[page \(i)]]")
    let obs = (req.results ?? []).sorted { $0.boundingBox.midY > $1.boundingBox.midY }
    let withY = ProcessInfo.processInfo.environment["OCR_Y"] == "1"
    for o in obs {
      if let t = o.topCandidates(1).first {
        print(withY ? String(format: "%.4f\t%@", 1 - o.boundingBox.maxY, t.string) : t.string)
      }
    }
  }
}
