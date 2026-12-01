# Add-on 0072-add269: which of our adhkar each IslamHouse book holds, by its Arabic. For every book file fetched by
# scripts/ingest/islamhouse-dhikr-books-fetch.mjs (and any folder of book files given), the text (DOCX by python-docx,
# DOC by macOS textutil, PDF by pypdf with «[[page N]]» lines, as scripts/ingest/islamhouse-hisn-text.py does), then its
# Arabic blocks, each compared with our 168 adhkar by the Hisn build's own rule (islamhouse-hisn-build.py matches() on
# the letters, skel_matches() on a broken text layer's skeleton). A hit is proof that the edition prints the dhikr; it is
# not a translation taken (that needs the book's layout rule, as each Hisn edition has in LANGS). Read only: nothing is
# shown from here.
# Not a dependency of the repository: run in a throwaway environment with pypdf and python-docx,
#   /tmp/ih/bin/python -I scripts/ingest/islamhouse-dhikr-scan.py <dir> <out.json>
# where <dir> holds <lang>/<id>/<file> (data/raw/staging-1.3/islamhouse-dhikr) or <lang>/<file> (…/islamhouse-hisn).
import importlib.util, json, os, re, subprocess, sys, glob

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, ROOT)
spec = importlib.util.spec_from_file_location('hisn_build', os.path.join(ROOT, 'scripts/ingest/islamhouse-hisn-build.py'))
hb = importlib.util.module_from_spec(spec); spec.loader.exec_module(hb)


def text_of(f):
    out = f + '.txt'
    if os.path.exists(out):
        return open(out, encoding='utf-8', errors='replace').read()
    ext = f.rsplit('.', 1)[-1].lower()
    try:
        if ext == 'docx':
            from docx import Document
            d = Document(f)
            t = '\n'.join(p.text for p in d.paragraphs)
            for tb in d.tables:
                for row in tb.rows:
                    t += '\n' + '\n'.join(c.text for c in row.cells)
        elif ext == 'doc':
            t = subprocess.run(['textutil', '-convert', 'txt', '-stdout', f], capture_output=True, text=True, timeout=300).stdout
        elif ext == 'pdf':
            from pypdf import PdfReader
            r = PdfReader(f)
            t = '\n'.join(f'\f[[page {i + 1}]]\n' + (pg.extract_text() or '') for i, pg in enumerate(r.pages))
        else:
            return None
    except Exception as e:  # a file that cannot be read is listed as such
        return f'\0ERROR {type(e).__name__}: {e}'
    open(out, 'w', encoding='utf-8').write(t)
    return t


def main():
    root, outp = sys.argv[1], sys.argv[2]
    E = hb.entries()
    tas = json.load(open(os.path.join(ROOT, 'data/tasbih-after-prayer.json')))
    for i, w in enumerate(tas['words']):
        E.append({'key': f'tasbih:w{i}', 'hadith': w['id'], 'where': 'tasbih', 'ar': w.get('cut') or w['phrase']})
    for e in E:
        e['n'] = hb.norm(e['ar'])
    names = [hb.norm(x['name']) for x in json.load(open(os.path.join(ROOT, 'data/names-daily.json')))['entries']]
    res = json.load(open(outp)) if os.path.exists(outp) else {}
    files = sorted(f for f in glob.glob(os.path.join(root, '*', '**', '*'), recursive=True) if f.rsplit('.', 1)[-1].lower() in ('pdf', 'doc', 'docx'))
    for f in files:
        rel = os.path.relpath(f, root)
        if rel in res:
            continue
        t = text_of(f)
        if t is None:
            continue
        if t.startswith('\0ERROR'):
            res[rel] = {'error': t[7:]}
            continue
        lines = [l.strip() for l in t.split('\n')]
        letters = len(re.findall(r'[^\W\d_]', t))
        pages = t.count('[[page ')
        blocks = hb.blocks_of(lines)
        for b in blocks:
            b['s'] = hb.skel(b['n'])
        hits, skel_hits = {}, {}
        for e in E:
            if len(e['n']) < 6:
                continue
            for b in blocks:
                if hb.matches(e['n'], b):
                    hits[e['key']] = b['start']; break
            else:
                for b in blocks:
                    if hb.skel_matches(e['n'], b):
                        skel_hits[e['key']] = b['start']; break
        whole = hb.norm(t)
        res[rel] = {
            'lang': rel.split(os.sep)[0], 'letters': letters, 'pages': pages, 'arabicBlocks': len(blocks),
            'scan': pages > 0 and letters < 200 * pages,
            'hits': hits, 'skeletonHits': skel_hits,
            'names': sum(1 for n in names if n and n in whole),
        }
        print(rel, len(hits), len(skel_hits), 'scan' if res[rel]['scan'] else '')
        json.dump(res, open(outp, 'w'), ensure_ascii=False, indent=1)
    json.dump(res, open(outp, 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
