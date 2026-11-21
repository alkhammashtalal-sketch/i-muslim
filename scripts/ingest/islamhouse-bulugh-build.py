# «بلوغ المرام» from IslamHouse, hadith by hadith (add-ons 0072-add232 §1, 0072-add234 §2.2; first rule add160): the app's
# hadiths from Bulugh al-Maram (HadeethEnc's rows whose references name the book) get the translation of the same hadith
# in a language's Bulugh al-Maram on IslamHouse, verbatim, where both its number and its Arabic text match. Only a book
# that carries the hadith's Arabic is matched (add178 §2): of the five (es 387183, fa 255802, ru 150396, en 291076,
# bs 314933) only Persian has it; the others are listed as without Arabic. Same method as islamhouse-riyad-build.py
# (80% of the app's letters in the section's Arabic, no rival section; the translation's lines as they are). Python
# standard library only; it reads the .txt files scripts/ingest/islamhouse-hisn-text.py wrote beside the books.
#
#   python3 -I scripts/ingest/islamhouse-bulugh-build.py [--dump]
# Writes data/processed/bulugh-meanings/<lang>.json (outside git), data/samples/islamhouse-bulugh/<lang>.json (up to 20 rows)
# and relay/w1/0072-review-queue/bulugh-1.3.1/report.json.
import importlib.util, json, os, re, sys
from collections import Counter, defaultdict
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
spec = importlib.util.spec_from_file_location('riyad', os.path.join(ROOT, 'scripts/ingest/islamhouse-riyad-build.py'))
R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
STAGE = os.path.join(ROOT, 'data/raw/staging-1.3/islamhouse-bulugh')
GLYPHS = {'τ': ' رضي الله عنه', 'ρ': ' صلى الله عليه وسلم'}


def rows():
    out = []
    for line in open(os.path.join(ROOT, 'data/processed/hadith.jsonl')):
        r = json.loads(line)
        if r['lang'] == 'ar' and 'بلوغ المرام' in (r.get('reference') or ''):
            out.append({'id': str(r['id']), 'text': r['hadeeth']})
    return out


def sections_fa(lines):
    """Persian (255802): «N- <Arabic>» then «N- <Persian>», each to the next numbered line; the second line of a number is the translation."""
    ar, tr, cur, mode, seen = {}, {}, None, None, defaultdict(int)
    for i, l in enumerate(lines):
        s = l.strip()
        m = re.match(r'^(\d{1,4})\s*-\s*(.*)$', s)
        if m and not re.match(r'^باب|^\d+-.*-{5}', s) and not re.search(r'-{5,}', s):
            n = int(m.group(1)); seen[n] += 1
            if seen[n] == 1:
                cur, mode = n, 'ar'; ar[n] = m.group(2); continue
            if seen[n] == 2:
                cur, mode = n, 'tr'; tr[n] = {'line': i + 1, 'lines': [m.group(2)]}; continue
        if not s:
            continue
        if mode == 'ar' and R.AR.search(s):
            ar[cur] += ' ' + s
        elif mode == 'tr':
            if re.match(r'^باب|^\[\[page', s):
                mode = None; continue
            tr[cur]['lines'].append(s)
    return ar, tr


ODD = re.compile(r'[Ͱ-Ͽ∃∉∈⇓⊇∩⎝⎠⎞⌠⎟⎜⎮]')

if __name__ == '__main__':
    dump = '--dump' in sys.argv
    app = rows()
    lines = open(os.path.join(STAGE, 'fa', 'fa_bologh_almaram.doc.txt')).read().split('\n')
    ar, tr = sections_fa(lines)
    print('app', len(app), 'book arabic', len(ar), 'translations', len(tr))
    an = {n: R.norm(t) for n, t in ar.items()}
    index = defaultdict(set)
    for n, t in an.items():
        for sh in R.shingles(t):
            index[sh].add(n)
    out, why = {}, Counter()
    for r in app:
        a = R.norm(r['text'])
        votes = Counter(n for sh in R.shingles(a) for n in index.get(sh, ()))
        sc = sorted(((R.cover(a, an[n]), n) for n, _ in votes.most_common(6)), reverse=True)
        if not sc or sc[0][0] < 0.8:
            why['no section with its Arabic'] += 1; continue
        if len(sc) > 1 and sc[1][0] >= 0.8 and an[sc[1][1]] != an[sc[0][1]]:
            why['two sections with its Arabic'] += 1; continue
        n = sc[0][1]
        if n not in tr:
            why['no translation of that number'] += 1; continue
        text = '\n'.join(x for x in tr[n]['lines'] if x.strip()).strip()
        for g, w in GLYPHS.items():
            text = text.replace(g, w)
        text = re.sub(r' +', ' ', text)
        if ODD.search(text) or re.search(r'[^\s«(]ب(?=روایت)', text):
            why['a symbol glyph left in the translation'] += 1; continue
        ratio = len(text) / max(1, len(r['text']))
        if not 0.5 <= ratio <= 4:
            why['not the translation (length)'] += 1; continue
        out[r['id']] = {'text': text, 'n': n, 'line': tr[n]['line']}
    print('fa', len(out), 'of', len(app), dict(why))
    if dump:
        for k, v in list(out.items())[:5]:
            print(k, v['n'], v['text'][:200])
        sys.exit()
    man = json.load(open(os.path.join(STAGE, 'MANIFEST.json')))
    it = next(i for i in man['items'] if i['lang'] == 'fa' and i['id'] == 255802)
    f = it['files'][0]
    by = ', '.join(x for x in it['translator'] if x) or ', '.join(x for x in it['publisher'] if x) or None
    res = {'_about': "Add-ons 0072-add232 §1, 0072-add234 §2.2: Bulugh al-Maram in this language from IslamHouse, item 255802, the translation of each app hadith (HadeethEnc id) whose number and Arabic text match the book's section, verbatim. Built by scripts/ingest/islamhouse-bulugh-build.py.",
           'lang': 'fa', 'source': {'item': it['id'], 'url': it['url'], 'title': it['title'], 'by': by, 'file': f['name'], 'fileUrl': f['url'], 'version': (f['updated_at'] or '')[:10], 'fetched': f.get('read')},
           'rows': {k: {'text': v['text'], 'n': v['n']} for k, v in sorted(out.items(), key=lambda x: x[1]['n'])}}
    os.makedirs(os.path.join(ROOT, 'data/processed/bulugh-meanings'), exist_ok=True)
    json.dump(res, open(os.path.join(ROOT, 'data/processed/bulugh-meanings/fa.json'), 'w'), ensure_ascii=False, indent=1)
    os.makedirs(os.path.join(ROOT, 'data/samples/islamhouse-bulugh'), exist_ok=True)
    json.dump({'_about': f"Up to 20 rows of data/processed/bulugh-meanings/fa.json with where each stands in the staged text (outside git). IslamHouse item 255802, {it['url']}.", 'lang': 'fa', 'staged': 'data/raw/staging-1.3/islamhouse-bulugh/fa/fa_bologh_almaram.doc.txt', 'glyphs': GLYPHS,
               'rows': [{'id': k, 'n': v['n'], 'text': v['text'], 'line': v['line']} for k, v in sorted(out.items(), key=lambda x: x[1]['n'])[:20]]},
              open(os.path.join(ROOT, 'data/samples/islamhouse-bulugh/fa.json'), 'w'), ensure_ascii=False, indent=1)
    os.makedirs(os.path.join(ROOT, 'relay/w1/0072-review-queue/bulugh-1.3.1'), exist_ok=True)
    json.dump({'app': len(app), 'langs': {'fa': {'item': 255802, 'linked': len(out), 'of': len(app), 'notTaken': dict(why)}},
               'noArabic': {'es': 387183, 'ru': 150396, 'en': 291076, 'bs': 314933 }}, open(os.path.join(ROOT, 'relay/w1/0072-review-queue/bulugh-1.3.1/report.json'), 'w'), ensure_ascii=False, indent=1)
