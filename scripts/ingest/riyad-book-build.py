# «رياض الصالحين» as a book (Talal 1 Dec 10:33, decision 420): the whole Arabic book from IslamHouse's Arabic edition
# (item 111275, ar_Riyad_usSaliheen.doc: an-Nawawi's text, edited by Maher Yasin al-Fahl), split into its books (كتاب),
# chapters (باب) with their opening ayat and an-Nawawi's words, and its 1,896 hadiths by the edition's numbers, and
# nothing of the editor's (Talal 1 Dec 15:32: his footnotes, takhrij and comments are left out). Python standard library
# only; reads the text macOS textutil wrote beside the Word file (scripts/ingest/islamhouse-hisn-text.py) in data/raw/staging-1.3/islamhouse-riyad/ar/ (outside git).
#
# What is changed, and only this (the Word file writes them in a symbol font, AGA Arabesque, as Latin/Greek letters):
#   ρ → ﷺ, τ → رضي الله عنه, ψ → رضي الله عنهم, Υ → عز وجل, υ → عليه السلام (the glyph the font prints), U+F096 → «-»;
#   the ayah brackets the font prints as «﴿ ﴾» (written «] … [» or «) … (» in the text layer) → ﴿ ﴾ before «[ سورة : آية ]»;
#   the footnote marks «()» of the editor's other notes are left out (those notes, his commentary, are not taken).
# Kept as printed: every letter of the hadith, an-Nawawi's grading and attribution at its end («متفق عليه»,
# «رواه الترمذي ، وقال : حديث حسن») and his notes after it. The editor's footnotes are refused.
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

    # --- the editor's footnotes (his takhrij and his comments): never taken (Talal 1 Dec 15:32, decision 420: «تُحذف تعليقات
    # المحقق وتخريجه (حقوقه محفوظة صراحة)»). They are read here only so the build can refuse any of them in the output.
    footnotes = [clean(l) for l in L[foot0:] if len(l.strip()) > 40]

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
        # in al-Bukhari's or Muslim's Sahih by an-Nawawi's own words at the hadith's end («متفق عليه», «رواه البخاري»,
        # «رواه مسلم»); HadeethEnc's attribution adds to it in riyad-book-langs.py. Never the editor's takhrij.
        f = bare(h['text'].split('\n')[0])
        both = 'متفق عليه' in f or 'متفق على صحته' in f or re.search(r'رواه البخاري و ?مسلم|رواهما البخاري ومسلم', f)
        bu, mu = re.search(r'رواه البخاري', f), re.search(r'رواه مسلم', f)
        if both or bu or mu:
            h['sahihayn'] = 'both' if both else 'bukhari' if bu else 'muslim'
    # the editor's words never reach the book: no footnote paragraph stands in any text the build writes
    out_texts = [h['text'] for h in hadiths.values()] + [x for b in babs for x in (b.get('sub') or []) + (b.get('intro') or [])] + intro
    leak = [f[:60] for f in footnotes if any(f in t for t in out_texts)]
    assert not leak, f'an editor footnote in the output: {leak[:3]}'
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
    print(json.dumps({'kitabs': len(out['kitabs']), 'babs': len(babs), 'hadiths': nh, 'gaps': missing,
                      'editorFootnotesRefused': len(footnotes),
                      'babNumbers': [b['n'] for b in babs][-1], 'emptyBabs': [b['n'] for b in babs if not b['hadiths']],
                      'sahihayn': dict(__import__('collections').Counter(h.get('sahihayn', '-') for h in hadiths.values()))},
                     ensure_ascii=False))


if __name__ == '__main__':
    main()
