# Add-on 0072-add269: the second OCR engine where neither macOS Vision nor EasyOCR has a model for the script
# (Malayalam, Pashto): Surya 0.4.15 (VikParuchuri/surya; code GPL-3.0, weights cc-by-nc-sa-4.0 with the author's
# waiver for small organisations) — its own line detector and a transformer recogniser, a different engine from
# tesseract's LSTM. On the same rendered pages as scripts/ingest/tesseract-ocr.cjs; each page's lines as JSON lines in
# the same shape: {"page": N, "lines": [{"box": [x0, y0, x1, y1] (fractions of the page), "text": "…", "conf": …}]}.
# Not a dependency of the repository: Surya is installed in a scratch virtualenv (torch on CPU, one thread unless OCR_THREADS says otherwise), its
# models in HF_HOME:
#   HF_HOME=<dir> <venv>/bin/python -I scripts/ingest/surya-ocr.py <lang[,lang]> <out.jsonl> <page.png …>
import json, os, sys

import torch

torch.set_num_threads(int(os.environ.get("OCR_THREADS", "1")))
from PIL import Image  # noqa: E402
from surya.model.detection.model import load_model as load_det, load_processor as load_det_proc  # noqa: E402
from surya.model.recognition.model import load_model as load_rec  # noqa: E402
from surya.model.recognition.processor import load_processor as load_rec_proc  # noqa: E402
from surya.ocr import run_ocr  # noqa: E402

langs, out, *imgs = sys.argv[1:]
langs = langs.split(',')
done = set()
if os.path.exists(out):
    done = {json.loads(l)['page'] for l in open(out) if l.strip()}
det, det_p, rec, rec_p = load_det(), load_det_proc(), load_rec(), load_rec_proc()
for img in imgs:
    page = int(''.join(c for c in os.path.basename(img) if c.isdigit()))
    if page in done:
        continue
    im = Image.open(img).convert('RGB')
    W, H = im.size
    pred = run_ocr([im], [langs], det, det_p, rec, rec_p)[0]
    lines = []
    for l in pred.text_lines:
        x0, y0, x1, y1 = l.bbox
        if l.text.strip():
            lines.append({'box': [round(x0 / W, 4), round(y0 / H, 4), round(x1 / W, 4), round(y1 / H, 4)], 'text': l.text, 'conf': round(float(l.confidence or 0), 3)})
    lines.sort(key=lambda x: x['box'][1])
    with open(out, 'a') as fh:
        fh.write(json.dumps({'page': page, 'lines': lines}, ensure_ascii=False) + '\n')
