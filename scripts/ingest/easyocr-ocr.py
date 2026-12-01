# Add-on 0072-add269: the second OCR engine for the scripts macOS Vision cannot read (Devanagari, Bengali, Tamil, Urdu),
# EasyOCR (JaidedAI, Apache-2.0; its own CRAFT detector and CRNN recognisers, a different engine from tesseract's LSTM),
# on the same rendered pages as scripts/ingest/tesseract-ocr.cjs. Each page's lines as JSON lines, in the same shape:
#   {"page": N, "lines": [{"box": [x0, y0, x1, y1] (fractions of the page), "text": "…", "conf": <mean of its boxes>}]}
# A line is EasyOCR's boxes that share the line's height, set in reading order (right to left for Urdu), joined with
# one space. Not a dependency of the repository: EasyOCR is installed in a scratch virtualenv (torch on CPU, one thread unless
# OCR_THREADS says otherwise), its models in a local folder:
#   <venv>/bin/python -I scripts/ingest/easyocr-ocr.py <lang[,lang]> <model-dir> <out.jsonl> <page.png …>
import json, os, sys

import torch

torch.set_num_threads(int(os.environ.get("OCR_THREADS", "1")))
import easyocr  # noqa: E402

langs, model_dir, out, *imgs = sys.argv[1:]
langs = langs.split(',')
rtl = any(l in ('ur', 'fa', 'ar', 'ug') for l in langs)
done = set()
if os.path.exists(out):
    done = {json.loads(l)['page'] for l in open(out) if l.strip()}
reader = easyocr.Reader(langs, gpu=False, model_storage_directory=model_dir, download_enabled=True, verbose=False)


def lines_of(res, W, H):
    boxes = []
    for pts, text, conf in res:
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        boxes.append([min(xs) / W, min(ys) / H, max(xs) / W, max(ys) / H, text, conf])
    boxes.sort(key=lambda b: (b[1] + b[3]) / 2)
    out = []
    for b in boxes:
        cy = (b[1] + b[3]) / 2
        for ln in out:
            # the same line: its vertical middle inside the line's band
            if ln['y0'] <= cy <= ln['y1'] and b[3] - b[1] < 2.2 * (ln['y1'] - ln['y0']):
                ln['b'].append(b); ln['y0'] = min(ln['y0'], b[1]); ln['y1'] = max(ln['y1'], b[3])
                break
        else:
            out.append({'y0': b[1], 'y1': b[3], 'b': [b]})
    res = []
    for ln in out:
        bs = sorted(ln['b'], key=lambda b: -b[0] if rtl else b[0])
        res.append({'box': [round(min(b[0] for b in bs), 4), round(ln['y0'], 4), round(max(b[2] for b in bs), 4), round(ln['y1'], 4)],
                    'text': ' '.join(b[4] for b in bs), 'conf': round(sum(b[5] for b in bs) / len(bs), 3)})
    res.sort(key=lambda l: l['box'][1])
    return res


for img in imgs:
    page = int(''.join(c for c in os.path.basename(img) if c.isdigit()))
    if page in done:
        continue
    import cv2
    im = cv2.imread(img, cv2.IMREAD_GRAYSCALE)
    H, W = im.shape[:2]
    res = reader.readtext(im, detail=1, paragraph=False)
    with open(out, 'a') as fh:
        fh.write(json.dumps({'page': page, 'lines': lines_of(res, W, H)}, ensure_ascii=False) + '\n')
