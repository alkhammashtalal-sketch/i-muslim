# Add-on 0072-add269: where an edition prints its Arabic in a light colour among lines of another script (the Bengali
# «Message of The Two Holy Mosques» edition), macOS Vision misses the Arabic on the whole page, though it reads it
# cleanly alone. This keeps of each rendered page only the places the PDF's text layer puts its Arabic lines (their
# letters there are broken, their places are not), with the contrast raised, and whites out the rest; Vision then reads
# the Arabic of those places (scripts/ingest/vision-ocr.swift on the folder). Used only to find each dhikr's block —
# the app shows its own Arabic. Not a dependency of the repository: Pillow, in the scratch virtualenv.
#   <venv>/bin/python -I scripts/ingest/ocr-mask-arabic.py <text-layer.jsonl> <pages-dir> <out-dir>
import json, os, re, sys

from PIL import Image

tl, pages, out = sys.argv[1:4]
os.makedirs(out, exist_ok=True)
AR = re.compile(r'[ء-ي]')
LET = re.compile(r'[^\W\d_]')
for l in open(tl):
    d = json.loads(l)
    f = os.path.join(pages, f"p{d['page']:04d}.png")
    if not os.path.exists(f):
        continue
    im = Image.open(f).convert('L')
    W, H = im.size
    keep = Image.new('L', (W, H), 255)
    hi = im.point(lambda v: 0 if v < 235 else 255)
    for x in d['lines']:
        t = x['text']
        n = len(LET.findall(t))
        if not n or len(AR.findall(t)) / n < 0.5:
            continue
        x0, y0, x1, y1 = x['box']
        box = (0, max(0, int((y0 - 0.012) * H)), W, min(H, int((y1 + 0.012) * H)))
        keep.paste(hi.crop(box), box)
    # at half the size: Vision read only one line of three on the full-size masked page, and all three at half size
    keep.resize((W // 2, H // 2)).save(os.path.join(out, f"p{d['page']:04d}.png"))
