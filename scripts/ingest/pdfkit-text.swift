// A PDF's text by macOS PDFKit (PDFDocument.page(at:).string), page by page, each page opened by a «[[page N]]» line,
// written beside the book as <file>.kit.txt (add-on 0072-add177 §3أ/§4). PDFKit spaces Latin words better than pypdf
// («My Lord», where pypdf writes «My L ord»); the build takes its spacing only where the letters are the same, one for
// one (scripts/ingest/islamhouse-hisn-build.py, respace()). Not a dependency of the repository:
//   swiftc -O scripts/ingest/pdfkit-text.swift -o /tmp/pdfkit-text
//   /tmp/pdfkit-text <book.pdf> > <book.pdf>.kit.txt
import Foundation
import PDFKit

let args = CommandLine.arguments
guard args.count > 1, let doc = PDFDocument(url: URL(fileURLWithPath: args[1])) else {
  FileHandle.standardError.write("usage: pdfkit-text <file.pdf>\n".data(using: .utf8)!)
  exit(1)
}
var out = ""
for i in 0..<doc.pageCount {
  out += "[[page \(i + 1)]]\n" + (doc.page(at: i)?.string ?? "") + "\n"
}
print(out, terminator: "")
