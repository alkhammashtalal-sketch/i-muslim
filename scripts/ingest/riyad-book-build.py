# «رياض الصالحين» as a book (Talal 1 Dec 10:33, decision 420): the whole Arabic book from IslamHouse's Arabic edition
# (item 111275, ar_Riyad_usSaliheen.doc: an-Nawawi's text, edited by Maher Yasin al-Fahl), split into its books (كتاب),
# chapters (باب) with their opening ayat and an-Nawawi's words, and its 1,896 hadiths by the edition's numbers, each
# with its takhrij footnote as the edition prints it. Python standard library only; reads the text macOS textutil wrote
# beside the Word file (scripts/ingest/islamhouse-hisn-text.py) in data/raw/staging-1.3/islamhouse-riyad/ar/ (outside git).
#
# What is changed, and only this (the Word file writes them in a symbol font, AGA Arabesque, as Latin/Greek letters):
#   ρ → ﷺ, τ → رضي الله عنه, ψ → رضي الله عنهم, Υ → عز وجل, υ → عليه السلام (the glyph the font prints), U+F096 → «-»;
#   the ayah brackets the font prints as «﴿ ﴾» (written «] … [» or «) … (» in the text layer) → ﴿ ﴾ before «[ سورة : آية ]»;
#   the footnote marks «()» of the editor's other notes are left out (those notes, his commentary, are not taken).
# Kept as printed: every letter of the hadith, an-Nawawi's grading and attribution at its end («متفق عليه»,
# «رواه الترمذي ، وقال : حديث حسن»), his notes after it, and the editor's takhrij footnote of that number.
#
#   python3 -I scripts/ingest/riyad-book-build.py
# Writes data/processed/riyad-book/riyad-book-ar.json (outside git), data/samples/riyad-book/ar.json (20 hadiths) and prints counts.
import json, os, re, sys, hashlib

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'data/raw/staging-1.3/islamhouse-riyad/ar/ar_Riyad_usSaliheen.doc.txt')
DOC = os.path.join(ROOT, 'data/raw/staging-1.3/islamhouse-riyad/ar/ar_Riyad_usSaliheen.doc')
OUT = os.path.join(ROOT, 'data/processed/riyad-book')
SAMPLE = os.path.join(ROOT, 'data/samples/riyad-book')

DIA = re.compile(r'[ؐ-ًؚ-ٰٟۖ-ۭـ]')
GLYPH = {'ρ': 'ﷺ', 'τ': 'رضي الله عنه', 'ψ': 'رضي الله عنهم', 'Υ': 'عز وجل', 'υ': 'عليه السلام', '': '-'}
NUM = re.compile(r'^\s*(\d{1,4})\s*[-–]\s*(.*)$')
AYAH = re.compile(r'[\]\)]\s*([^\[\]\(\)]{2,}?)\s*[\[\(]\s*([\]\[])\s*([^\[\]:]{2,30}?)\s*:\s*([\d\s\-–،,و]+?)\s*[\]\[]')


def bare(s):
    return DIA.sub('', s)


def clean(s):
    s = s.replace('‍', '').replace('‌', '')
    s = re.sub(r'\(\s?\)', '', s)
    # an ayah in the font's brackets, then its reference in plain brackets
    s = AYAH.sub(lambda m: f'﴿{m.group(1).strip()}﴾ [{m.group(3).strip()}: {m.group(4).strip()}]', s)
    for k, v in GLYPH.items():
        s = s.replace(k, v)
    s = re.sub(r'[ \t ]+', ' ', s)
    return s.strip()


def is_kitab(rest):
    return re.match(r'^كتاب', bare(rest).strip()) is not None


def is_bab(rest):
    return re.match(r'^باب', bare(rest).strip()) is not None


def main():
    L = open(SRC, encoding='utf-8').read().split('\n')
    fih = next(i for i, l in enumerate(L) if l.strip() == 'فهرس الموضوعات')
    start = next(i for i, l in enumerate(L) if 'الواحد القهار' in bare(l))
    end = next(i for i in range(start, fih) if bare(L[i]).strip().startswith('قال مؤلفه'))
    foot0 = next(i for i, l in enumerate(L) if i > fih and l.startswith('()'))

    # --- the editor's takhrij footnotes, by hadith number, in document order
    takhrij = {}
    expect, cur = 1, None
    for l in L[foot0:]:
        s = l.strip()
        if not s or s.startswith('PAGE') or s.startswith('HYPERLINK') or s.startswith('حقوق طبع'):
            continue
        m = NUM.match(s)
        if s.startswith('()') or s.startswith('( )'):
            cur = None  # one of the editor's notes: not taken
        elif m and int(m.group(1)) == expect:
            cur = expect
            takhrij[cur] = [m.group(2)]
            expect += 1
        elif m and expect > 1 and int(m.group(1)) == expect + 1 and expect not in takhrij:
            # a takhrij footnote the edition does not number: none for that hadith
            expect += 1
            cur = expect
            takhrij[cur] = [m.group(2)]
            expect += 1
        elif cur is not None and re.match(r'^(وأخرجه|وأخرج|ورواه|ورواية|روايتا|حديث|أما|وذكره|وأورده|ولم أقف)', s):
            takhrij[cur].append(s)  # the takhrij's next paragraph (another narration's sources)
        else:
            cur = None  # the editor's commentary after the takhrij (and «=» its continuation): not taken
    # the takhrij ends where the editor's commentary on the hadith's meaning begins (some of it quotes Ibn Uthaymeen's
    # «شرح رياض الصالحين», source ز, still awaiting permission): only the sources and the grading are taken
    CUT = re.compile(r'(?<=[.)])\s*(وفي الحديث|ومعنى الحديث|وفيه دليل|وفي هذا الحديث|قال الخطابي|روايتا مسلم|أي )')
    takhrij = {k: clean(CUT.split(' '.join(v))[0]) for k, v in takhrij.items()}
    bad = [k for k, v in takhrij.items() if re.search(r'شرح رياض|عثيمين', v)]
    assert not bad, f'a takhrij still quotes the sharh (source ز): {bad}'

    # --- the body
    intro = []
    kitabs, babs, hadiths = [], [], {}
    bab = None
    kitab = {'n': 0, 'title': None, 'babs': []}
    kitabs.append(kitab)
    last_h = None
    sub_open = False
    prev_kitab = False
    for i in range(start, end):
        raw = L[i]
        s = raw.strip().lstrip('\x0c').strip()
        if not s or s == 'بسم الله الرحمن الرحيم':
            continue
        # «6» alone on a line and «- باب في التقوى» on the next (one heading the text layer split)
        if re.fullmatch(r'\d{1,3}', s):
            nxt = L[i + 1].strip().lstrip('\x0c').strip() if i + 1 < end else ''
            if nxt.startswith('-') and (is_bab(nxt.lstrip('-').strip()) or is_kitab(nxt.lstrip('-').strip())):
                L[i + 1] = s + nxt
                continue
        # a chapter the edition prints with no number, right under its book's heading (باب الأمر بالدعاء, the first of
        # «كتاب الدعوات»): it takes the next number, and «printed» says the edition gives none
        if prev_kitab and is_bab(s):
            bab = {'n': bab['n'] + 1, 'printed': None, 'title': clean(s), 'sub': [], 'intro': [], 'hadiths': [], 'kitab': kitab['n']}
            babs.append(bab)
            kitab['babs'].append(bab['n'])
            last_h, sub_open, prev_kitab = None, True, False
            continue
        m = NUM.match(s)
        if prev_kitab and not m and len(s) < 80 and '﴿' not in clean(s):
            kitab['title'] += ' ' + clean(s)  # the book's heading on two lines (كتاب آداب النوم … والرؤيا)
            continue
        prev_kitab = False
        if m and is_kitab(m.group(2)):
            kitab = {'n': int(m.group(1)), 'title': clean(m.group(2)), 'babs': []}
            kitabs.append(kitab)
            last_h, sub_open, prev_kitab = None, False, True
            continue
        if m and is_bab(m.group(2)):
            # the chapters run 1–372; one heading has a misprint (227 for 277): it takes its place, its print kept
            n = int(m.group(1)) if bab is None else bab['n'] + 1
            bab = {'n': n, 'title': clean(m.group(2)), 'sub': [], 'intro': [], 'hadiths': [], 'kitab': kitab['n']}
            if n != int(m.group(1)):
                bab['printed'] = int(m.group(1))
            babs.append(bab)
            kitab['babs'].append(bab['n'])
            last_h, sub_open = None, True
            continue
        if m and bab is not None and int(m.group(1)) == (max(hadiths) + 1 if hadiths else 1):
            n = int(m.group(1))
            hadiths[n] = {'n': n, 'bab': bab['n'], 'lines': [clean(m.group(2))]}
            bab['hadiths'].append(n)
            last_h, sub_open = n, False
            continue
        if bab is None:
            intro.append(clean(s))
        elif last_h is not None:
            hadiths[last_h]['lines'].append(clean(s))
        else:
            # under the chapter's heading: its continued title (a short line, no ayah, no «قال»), then its opening words
            b = bare(s)
            if sub_open and len(s) < 140 and '﴿' not in clean(s) and not re.match(r'^(و?قال|و?قَالَ)', b) and ':' not in s:
                bab['sub'].append(clean(s))
            else:
                sub_open = False
                bab['intro'].append(clean(s))

    if kitabs[0]['babs'] == []:
        kitabs.pop(0)
    nh = len(hadiths)
    missing = [n for n in range(1, nh + 1) if n not in hadiths]
    for h in hadiths.values():
        h['text'] = '\n'.join(h.pop('lines'))
        if h['n'] in takhrij:
            h['takhrij'] = takhrij[h['n']]
        t = h.get('takhrij', '')
        # in al-Bukhari's or Muslim's Sahih by the editor's takhrij (its first sources, «البخاري 1/2 ( 1 )»,
        # «ومسلم 6/48 ( 1907 )»; «البخاري في الأدب المفرد» is not the Sahih)
        bu = re.search(r'(?:^|[:،,.]\s*و?)البخاري\s+\d', t) is not None
        mu = re.search(r'(?:^|[:،,.]\s*و?)مسلم\s+\d', t) is not None
        if bu or mu:
            h['sahihayn'] = 'both' if bu and mu else 'bukhari' if bu else 'muslim'
        # the editor's word that the hadith (or its isnad) is weak, rejected or not sound: shown with the weak badge
        # (CLAUDE.md §3.10), never used to build an answer, never the day's hadith. A hadith in either Sahih whose note
        # speaks of another narration only (1842) is not weak.
        if re.search(r'ضعيف|منكر|باطل|لا يصح|متروك', t) and not (bu or mu):
            h['weak'] = True
    sha = hashlib.sha256(open(DOC, 'rb').read()).hexdigest()
    out = {
        'lang': 'ar',
        'source': {
            'item': 111275,
            'url': 'https://islamhouse.com/ar/books/111275/',
            'file': 'https://d1.islamhouse.com/data/ar/ih_books/single_01/ar_Riyad_usSaliheen.doc',
            'sha256': sha,
            'title': 'رياض الصالحين',
            'author': 'أبو زكريا يحيى بن شرف النووي',
            'editor': 'ماهر ياسين الفحل',
            'read': '2026-11-19',
        },
        'intro': intro,
        'kitabs': [{'n': k['n'], 'title': k['title'], 'babs': k['babs']} for k in kitabs],
        'babs': [{k: v for k, v in b.items() if v or k in ('n', 'hadiths', 'kitab', 'printed')} for b in babs],
        'hadiths': {str(k): v for k, v in sorted(hadiths.items())},
    }
    os.makedirs(OUT, exist_ok=True)
    json.dump(out, open(os.path.join(OUT, 'riyad-book-ar.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    # samples: 20 hadiths of the first chapters (CLAUDE.md §7: up to 20 items per source)
    os.makedirs(SAMPLE, exist_ok=True)
    samp = dict(out, hadiths={k: out['hadiths'][k] for k in list(out['hadiths'])[:20]}, babs=out['babs'][:3], intro=out['intro'][:2])
    json.dump(samp, open(os.path.join(SAMPLE, 'ar.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    left = sorted(set(range(1, nh + 1)) - set(takhrij))
    print(json.dumps({'kitabs': len(out['kitabs']), 'babs': len(babs), 'hadiths': nh, 'gaps': missing,
                      'takhrij': len([h for h in hadiths.values() if 'takhrij' in h]), 'noTakhrij': left[:40],
                      'babNumbers': [b['n'] for b in babs][-1], 'emptyBabs': [b['n'] for b in babs if not b['hadiths']],
                      'weak': sorted(h['n'] for h in hadiths.values() if h.get('weak')),
                      'sahihayn': dict(__import__('collections').Counter(h.get('sahihayn', '-') for h in hadiths.values()))},
                     ensure_ascii=False))


if __name__ == '__main__':
    main()
