// tesseract.js OCR of a book's rendered pages (decision 134 of 1.3: where macOS Vision has no model — bn, hi, ur, ta,
// ml, ps, yo), one book at a time and one worker, the language models of the official tessdata_best repository
// (https://github.com/tesseract-ocr/tessdata_best) from a local folder. Each page's lines as JSON lines:
//   {"page": N, "lines": [{"top": <fraction of the page from the top>, "text": "…", "min": <lowest confidence of a word
//     with letters>, "mean": <their mean>, "words": [[word, confidence] …]}]}
// Not a dependency of the repository: tesseract.js (Apache-2.0) is installed in a scratch folder and named by
// TESSERACT_JS. The Arabic of the same pages comes from Vision (scripts/ingest/vision-ocr.swift, OCR_Y=1), and
// scripts/ingest/ocr-merge.py sets the two in one text by their place on the page.
//   TESSERACT_JS=/scratch/tess/node_modules/tesseract.js node scripts/ingest/tesseract-ocr.cjs <lang> <tessdata-dir> \
//     <out.jsonl> <page.png …>
const path = require('path')
const fs = require('fs')
const { createWorker } = require(process.env.TESSERACT_JS || 'tesseract.js')
;(async () => {
  const [lang, dataDir, out, ...imgs] = process.argv.slice(2)
  const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).page) : [])
  const worker = await createWorker(lang.split('+'), 1, { langPath: dataDir, gzip: false, cachePath: path.join(dataDir, 'cache'), logger: () => {} })
  await worker.setParameters({ preserve_interword_spaces: '1' })
  for (const img of imgs) {
    const page = Number(path.basename(img).replace(/\D/g, ''))
    if (done.has(page)) continue
    const { data } = await worker.recognize(img)
    // the page's own size, from the PNG header (tesseract.js does not return it)
    const hdr = fs.readFileSync(img).subarray(16, 24)
    const Wd = hdr.readUInt32BE(0), H = hdr.readUInt32BE(4)
    // add-on 0072-add269: each line's box as fractions of the page (x0, y0, x1, y1), to set it against a second engine's
    const box = (b) => [b.x0 / Wd, b.y0 / H, b.x1 / Wd, b.y1 / H].map((v) => Math.round(v * 10000) / 10000)
    const lines = []
    for (const b of data.blocks ?? [])
      for (const p of b.paragraphs ?? [])
        for (const l of p.lines ?? []) {
          // the confidences of the words with letters: a quotation mark or a footnote mark alone is not a word read
          const ws = (l.words ?? []).filter((w) => /\p{L}/u.test(w.text))
          if (!ws.length) continue
          lines.push({ top: l.bbox.y0 / H, box: box(l.bbox), text: l.text.replace(/\n$/, ''), min: Math.min(...ws.map((w) => w.confidence)), mean: ws.reduce((a, w) => a + w.confidence, 0) / ws.length, words: ws.map((w) => [w.text, Math.round(w.confidence)]) })
        }
    fs.appendFileSync(out, JSON.stringify({ page, lines }) + '\n')
  }
  await worker.terminate()
})()
