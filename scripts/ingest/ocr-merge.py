# Decision 134 of 1.3: one book's two OCRs set in one text by their place on the page, for the builds that read text
# files (islamhouse-hisn-build.py): the Arabic lines from macOS Vision (<file>.ocry.txt, OCR_Y=1, ar-SA), the other
# lines from tesseract.js (<file>.tess.jsonl, the language's tessdata_best model). A tesseract line that is mostly
# Arabic letters, or that sits where Vision read an Arabic line (tesseract reading a script it has no model for), is
# left out; every other line is kept with its confidence, however low, so a build never takes a paragraph that lost a
# line without knowing (it leaves out the whole translation instead). Devanagari and Bengali danda read as «|» is
# written «।», as the page shows it. Writes <file>.ocrm.txt («[[page N]]» and the page's lines top to bottom) and <file>.ocrm.conf.json (for
# each line of it, [lowest word confidence, mean] from tesseract, or null for a Vision line), so a build can leave out
# a translation any of whose lines tesseract was not sure of.
#   python3 -I scripts/ingest/ocr-merge.py <book.pdf path> [--voweled]
import json, re, sys

AR = re.compile(r'[ء-ي]')
LET = re.compile(r'[^\W\d_]')


DIA = re.compile(r'[\u064b-\u0652]')
# Urdu and Pashto are written in Arabic letters: there the dhikr's Arabic is the voweled line (--voweled)
VOWELED = '--voweled' in sys.argv


def arabic(t):
    a = len(AR.findall(t)); n = len(LET.findall(t))
    if VOWELED:
        return n > 0 and a / n >= 0.5 and len(DIA.findall(t)) >= 0.25 * a
    return n > 0 and a / n >= 0.5


base = sys.argv[1]
pages = {}
cur = None
for l in open(base + '.ocry.txt'):
    l = l.rstrip('\n')
    m = re.match(r'^\[\[page (\d+)\]\]$', l)
    if m:
        cur = int(m.group(1)); pages.setdefault(cur, []); continue
    if cur is None or '\t' not in l:
        continue
    top, text = l.split('\t', 1)
    if arabic(text):
        pages[cur].append((float(top), text, None))
INDIC = re.compile(r'(?<=[\u0900-\u09ff])\s?\|')
for l in open(base + '.tess.jsonl'):
    d = json.loads(l)
    tops = [t for t, _, c in pages.get(d['page'], []) if c is None]
    for x in d['lines']:
        t = INDIC.sub('।', x['text'].strip())
        if not t or arabic(t) or any(abs(x['top'] - a) < 0.018 for a in tops) or x['mean'] < 20:
            continue
        # the lowest confidence of a word that ends in a letter: a word carrying a quotation or footnote mark is
        # judged by the line's mean (tesseract is unsure of the mark, not the word)
        ws = [c for w, c in x.get('words', []) if re.search(r'[^\W\d_]$|[\u0900-\u0dff\u0e00-\u0e7f]$', w)]
        mn = min(ws) if ws else x['min']
        pages.setdefault(d['page'], []).append((x['top'], t, [round(mn, 1), round(x['mean'], 1)]))
out, conf = [], []
for p in sorted(pages):
    out.append(f'[[page {p}]]'); conf.append(None)
    for top, text, c in sorted(pages[p], key=lambda x: x[0]):
        out.append(text); conf.append(c)
open(base + '.ocrm.txt', 'w').write('\n'.join(out) + '\n')
json.dump(conf, open(base + '.ocrm.conf.json', 'w'))
print(len(pages), 'pages', len(out), 'lines')
