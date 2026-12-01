# Add-on 0072-add269: the review queue of one language. For each dhikr the Hisn build held back
# (relay/w1/0072-review-queue/add269/ocr-diff/<lang>/pending.json, written by islamhouse-hisn-build.py --ocr2), each of
# its lines the two engines did not read alike: the page crop of that line (PNG, cut from the rendered page the engines
# read) and both readings, in diff.jsonl beside it:
#   {"id", "lang", "book", "item", "page", "box" (fractions of the page), "a" (engine A's reading), "b" (engine B's),
#    "engines": [A, B], "crop" (path from the repository root), "dhikr": [keys], "hisn": [numbers in the Arabic original],
#    "context": [the dhikr's other lines, as accepted, for the reviewer to read the line in its sentence]}
# The reviewer (an independent second model, never this pipeline) writes verdicts.jsonl beside it: {"id", "reading"},
# the line as the page shows it. scripts/ingest/ocr-compare.py --verdicts takes a reading only where it equals one
# engine's exactly (after its normalisation); the build then takes the dhikr only when every line is accepted.
# Not a dependency of the repository: Pillow, in the scratch virtualenv.
#   <venv>/bin/python -I scripts/ingest/ocr-diff-export.py <lang> <book.pdf> <pages-dir> <engine A> <engine B> <item>
import json, os, sys

from PIL import Image

lang, book, pages, eng_a, eng_b, item = sys.argv[1:7]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
base = os.path.join(ROOT, 'relay/w1/0072-review-queue/add269/ocr-diff', lang)
pending = json.load(open(os.path.join(base, 'pending.json')))
meta = [m for m in json.load(open(book + '.ocr2.json')) if m and 'id' in m]
by_id = {m['id']: m for m in meta}
want = {}
for k, v in pending.items():
    for lid in v['waiting']:
        want.setdefault(lid, {'dhikr': [], 'hisn': set(), 'context': v['lines']})
        want[lid]['dhikr'].append(k)
        want[lid]['hisn'] |= set(v.get('hisn') or [])
os.makedirs(os.path.join(base, 'crops'), exist_ok=True)
rows = []
for lid in sorted(want):
    m = by_id[lid]
    im = Image.open(os.path.join(pages, f"p{m['page']:04d}.png"))
    W, H = im.size
    x0, y0, x1, y1 = m['box']
    pad = 0.01
    crop = im.crop((max(0, int((x0 - 2 * pad) * W)), max(0, int((y0 - pad) * H)), min(W, int((x1 + 2 * pad) * W)), min(H, int((y1 + pad) * H))))
    rel = f'relay/w1/0072-review-queue/add269/ocr-diff/{lang}/crops/{lid}.png'
    crop.save(os.path.join(ROOT, rel), optimize=True)
    w = want[lid]
    rows.append({'id': lid, 'lang': lang, 'book': os.path.basename(book), 'item': int(item), 'page': m['page'], 'box': m['box'],
                 'a': m['a'], 'b': m['b'], 'engines': [eng_a, eng_b], 'crop': rel, 'dhikr': sorted(set(w['dhikr'])),
                 'hisn': sorted(w['hisn']),
                 'context': [{'id': c, 'status': by_id[c]['status'], 'a': by_id[c]['a'], 'b': by_id[c]['b']} for c in w['context']]})
with open(os.path.join(base, 'diff.jsonl'), 'w') as fh:
    for r in rows:
        fh.write(json.dumps(r, ensure_ascii=False) + '\n')
print(lang, len(rows), 'lines to review for', len(pending), 'adhkar')
