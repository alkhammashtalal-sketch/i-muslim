# Add-on 0072-add269: which pages of a scanned Hisn al-Muslim edition the two OCR engines need to read — each page with
# an Arabic block (macOS Vision ar-SA, OCR_BOX=1) that matches one of our adhkar by the build's own rule
# (islamhouse-hisn-build.py: matches() or its skeleton), and the page after it (a translation runs over). The other
# pages hold no dhikr of ours, so OCR there would only spend the machine.
#   python3 -I scripts/ingest/ocr-pages.py <ar.jsonl> [--voweled]   → the page numbers, one line, space-separated
import importlib.util, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('hisn', os.path.join(HERE, 'islamhouse-hisn-build.py'))
H = importlib.util.module_from_spec(spec)
spec.loader.exec_module(H)

far = sys.argv[1]
voweled = '--voweled' in sys.argv
lines, page_of = [], []
for l in open(far):
    d = json.loads(l)
    lines.append(f"[[page {d['page']}]]"); page_of.append(d['page'])
    for x in d['lines']:
        lines.append(x['text']); page_of.append(d['page'])
blocks = H.blocks_of(lines, voweled)
for b in blocks:
    b['s'] = H.skel(b['n'])
need = set()
E = H.entries()
others = sorted({H.norm(x['ar']) for x in E})
for e in E:
    en = H.norm(e['ar'])
    hits = [b for b in blocks if H.matches(en, b) or H.skel_matches(en, b)] or H.fuzzy_hits(en, blocks, others)
    for b in hits:
        p = page_of[b['start']]
        need |= {p, p + 1}
last = max(page_of) if page_of else 0
print(' '.join(str(p) for p in sorted(need) if p <= last))
