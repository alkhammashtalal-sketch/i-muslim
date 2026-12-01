// Add-on 0072-add269: a PDF's text layer line by line with each line's box (macOS PDFKit, selectionsByLine), as JSON
// lines in the shape of the OCR engines (scripts/ingest/tesseract-ocr.cjs):
//   {"page": N, "lines": [{"box": [x0, y0, x1, y1] (fractions of the page, 0 at the top), "text": "…"}]}
// Where an edition's Arabic is printed in a light colour that macOS Vision does not read (the Bengali «Message of The
// Two Holy Mosques» edition), its text layer still holds the Arabic letters (broken in known ways, matched on their
// skeleton by islamhouse-hisn-build.py): it only tells where each dhikr's Arabic block stands. It is never shown.
// Not a dependency of the repository:
//   swiftc -O scripts/ingest/pdf-lines.swift -o /tmp/pdf-lines
//   /tmp/pdf-lines <book.pdf> [first last] > <out.jsonl>
import Foundation
import PDFKit

let a = CommandLine.arguments
guard a.count > 1, let doc = PDFDocument(url: URL(fileURLWithPath: a[1])) else {
  FileHandle.standardError.write("usage: pdf-lines <file.pdf> [from to]\n".data(using: .utf8)!)
  exit(1)
}
let from = a.count > 2 ? max(1, Int(a[2])!) : 1
let to = a.count > 3 ? min(doc.pageCount, Int(a[3])!) : doc.pageCount
for i in from...to {
  autoreleasepool {
    guard let page = doc.page(at: i - 1) else { return }
    let box = page.bounds(for: .mediaBox)
    var lines: [[String: Any]] = []
    if let sel = page.selection(for: box) {
      for l in sel.selectionsByLine() {
        guard let t = l.string?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else { continue }
        let b = l.bounds(for: page)
        let r = [(b.minX - box.minX) / box.width, 1 - (b.maxY - box.minY) / box.height,
                 (b.maxX - box.minX) / box.width, 1 - (b.minY - box.minY) / box.height]
        lines.append(["box": r.map { (Double($0) * 10000).rounded() / 10000 }, "text": t])
      }
    }
    let d = try! JSONSerialization.data(withJSONObject: ["page": i, "lines": lines], options: [.sortedKeys])
    print(String(data: d, encoding: .utf8)!)
  }
}
