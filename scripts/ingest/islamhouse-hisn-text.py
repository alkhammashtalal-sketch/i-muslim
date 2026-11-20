# «حصن المسلم» from IslamHouse (decision 15 of 1.3): each book file scripts/ingest/islamhouse-hisn-fetch.mjs fetched,
# as plain text beside it (<file>.txt), the wording untouched: DOCX by python-docx (paragraphs and table cells in the
# document's order), DOC by macOS textutil, PDF by pypdf (page by page, its text layer as it is, each page opened by a
# «[[page N]]» line). Nothing is OCR'd: a scanned book gives (nearly) no text, and a broken text layer stays broken
# (scripts/ingest/islamhouse-hisn-build.py skips it). Four PDFs pypdf could not open («Reached maximum number of tokens
# per stream»: en 39062, fr 1566, ms 1121, ps 727736) were written by macOS PDFKit instead (PDFDocument.page(at:).string,
# the same «[[page N]]» lines); none of them is used: their Arabic lines come out of order.
# Not a dependency of the repository: run in a throwaway environment,
#   python3 -m venv /tmp/ih && /tmp/ih/bin/pip install pypdf python-docx
#   /tmp/ih/bin/python -I scripts/ingest/islamhouse-hisn-text.py data/raw/staging-1.3/islamhouse-hisn
# Languages named after the folder (add-on 0072-add216 §1: aa ilp kbd ko lg nqo om) are the only ones read.
import sys, os, subprocess, json, glob
from docx import Document
from pypdf import PdfReader
root = sys.argv[1]
only = set(sys.argv[2:])
def docx_text(p):
    d = Document(p)
    body = d.element.body
    out = []
    from docx.table import Table
    from docx.text.paragraph import Paragraph
    for el in body.iterchildren():
        tag = el.tag.split('}')[-1]
        if tag == 'p': out.append(Paragraph(el, d).text)
        elif tag == 'tbl':
            t = Table(el, d)
            for row in t.rows:
                seen = set()
                for c in row.cells:
                    if id(c._tc) in seen: continue
                    seen.add(id(c._tc))
                    out.append(c.text)
    return '\n'.join(out)
for f in sorted(glob.glob(os.path.join(root, '*', '*'))):
    ext = f.rsplit('.', 1)[-1].lower()
    if ext not in ('pdf', 'doc', 'docx'): continue
    if only and os.path.basename(os.path.dirname(f)) not in only: continue
    out = f + '.txt'
    if os.path.exists(out): continue
    try:
        if ext == 'docx': t = docx_text(f)
        elif ext == 'doc': t = subprocess.run(['textutil', '-convert', 'txt', '-stdout', f], capture_output=True, text=True, check=True).stdout
        else:
            r = PdfReader(f)
            t = '\n'.join(f'\f[[page {i+1}]]\n' + (pg.extract_text() or '') for i, pg in enumerate(r.pages))
        open(out, 'w').write(t)
        print(os.path.relpath(f, root), len(t))
    except Exception as e:
        print('FAIL', os.path.relpath(f, root), e)
