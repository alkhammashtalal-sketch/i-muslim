# Add-on 0072-add269: the part of each page the second engine needs to read. Engine A (tesseract, fast) reads the whole
# page; the build, run on engine A against itself (OCR2_REGIONS=<file> islamhouse-hisn-build.py --dump <lang>), writes
# where every dhikr's translation lines stand. This cuts, from each such page, one band of the full width from a little
# above the first of them to a little below the last (crop mode), and later sets engine B's boxes, read on the band,
# back on the page (place mode). Engine B still finds and reads its own lines in the band; a line engine A missed there
# still shows as read by one engine only. On a machine with little cooling to spare, the slow engine (EasyOCR, Surya)
# then reads a part of each page, not all of it.
#   <venv>/bin/python -I scripts/ingest/ocr-regions.py crop <regions.json> <pages-dir> <out-dir>
#   python3 -I scripts/ingest/ocr-regions.py place <out-dir>/bands.json <b-on-bands.jsonl> <b.jsonl>
import json, os, sys

mode = sys.argv[1]
if mode == 'crop':
    from PIL import Image
    regions, pages, out = sys.argv[2:5]
    os.makedirs(out, exist_ok=True)
    bands = {}
    for p, boxes in json.load(open(regions)).items():
        p = int(p)
        y0 = max(0.0, min(b[1] for b in boxes) - 0.02); y1 = min(1.0, max(b[3] for b in boxes) + 0.02)
        im = Image.open(os.path.join(pages, f'p{p:04d}.png'))
        W, H = im.size
        im.crop((0, int(y0 * H), W, int(y1 * H))).save(os.path.join(out, f'p{p:04d}.png'))
        bands[p] = [y0, y1]
    json.dump(bands, open(os.path.join(out, 'bands.json'), 'w'))
    print(' '.join(str(p) for p in sorted(bands)))
else:
    bands_f, src, dst = sys.argv[2:5]
    bands = {int(k): v for k, v in json.load(open(bands_f)).items()}
    with open(dst, 'w') as fh:
        for l in open(src):
            d = json.loads(l)
            y0, y1 = bands[d['page']]
            for x in d['lines']:
                b = x['box']
                x['box'] = [b[0], round(y0 + b[1] * (y1 - y0), 4), b[2], round(y0 + b[3] * (y1 - y0), 4)]
            fh.write(json.dumps(d, ensure_ascii=False) + '\n')
