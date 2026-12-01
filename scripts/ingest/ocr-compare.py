# Add-on 0072-add269 (Talal, 1 Dec 02:37): «الممسوح: تعرّف ضوئي بأداتين مختلفتين ومقارنة سطرًا بسطر، وما يختلف يُراجع
# بالنموذج الثاني مقابل صورة الصفحة، ولا يُدخل نص لم يتطابق». One book's translation lines read by two different OCR
# engines, set side by side line by line by their place on the page:
#   engine A: tesseract.js with tessdata_best (scripts/ingest/tesseract-ocr.cjs);
#   engine B: EasyOCR (scripts/ingest/easyocr-ocr.py), Surya (scripts/ingest/surya-ocr.py) or macOS Vision
#             (scripts/ingest/vision-ocr.swift, OCR_BOX=1), whichever reads the language;
#   the Arabic: macOS Vision ar-SA (OCR_BOX=1), used only to find each dhikr's block (the app shows its own Arabic).
# A line is accepted only when both engines read it the same after the normalisation below (NFC; runs of white space
# as one space, none at the ends, none before a closing mark or after an opening one; the danda read as «|» or «I»
# written «।», as scripts/ingest/ocr-merge.py did). Every other line — read differently, or read by one engine only —
# is «diff», with both readings, for an independent review against the page image. A reviewer's reading
# (relay/w1/0072-review-queue/add269/ocr-diff/<lang>/verdicts.jsonl: {"id", "reading"}) is taken only where it equals
# one engine's reading exactly after the same normalisation; the line is then «verdict».
# Writes beside the book (data/raw, outside git):
#   <book>.ocr2.txt   «[[page N]]» and each page's lines top to bottom (Arabic lines as Vision read them; a translation
#                     line as accepted, or engine A's reading — B's where A read nothing — while it waits);
#   <book>.ocr2.json  one entry per line of it: null for a page mark; {"ar": true, "num": [N, k] or null} for an Arabic
#                     line; else {"id", "status", "page", "box", "a", "b"}.
# --num <text-layer.jsonl> (scripts/ingest/pdf-lines.swift): where the edition numbers its adhkar as the Arabic original
# («81-(7)»), the number of an Arabic line from the PDF's own text layer at the same place (OCR drops or turns it); the
# build proves the dhikr by it.
#   python3 -I scripts/ingest/ocr-compare.py <book.pdf> <lang> <a.jsonl> <b.jsonl> <ar.jsonl> [--voweled] [--rtl]
#     [--verdicts <verdicts.jsonl>] [--num <text-layer.jsonl>]
import json, os, re, sys, unicodedata

book, lang, fa, fb, far = sys.argv[1:6]
VOWELED = '--voweled' in sys.argv
RTL = '--rtl' in sys.argv
INDIAN = lang in ('hi', 'bn', 'ta', 'ml')
ARABIC_SCRIPT = lang in ('ur', 'ps', 'fa', 'ku')
VERD = sys.argv[sys.argv.index('--verdicts') + 1] if '--verdicts' in sys.argv else None
NUMS = sys.argv[sys.argv.index('--num') + 1] if '--num' in sys.argv else None
NUM = re.compile(r'^\W{0,3}(\d{1,3})\s*[-–]\s*\((\d{1,3})\)')

AR = re.compile(r'[ء-ي]')
LET = re.compile(r'[^\W\d_]')
DIA = re.compile(r'[ً-ْ]')
# the danda read as «|», «I» or «l» right after a letter of an Indian script (Latin letters never stand there)
INDIC = re.compile(r'(?<=[ऀ-෿])\s?[|Il](?![A-Za-z])')
# a footnote's superscript mark is not the translation's text (the build leaves it out as it is: islamhouse-hisn-build.py
# clean()): read as «'», «?», «*», «!», a digit … after the sentence's end at the line's end, or glued to a word of an
# Indian script (they have no apostrophe) — taken away on both sides before they are compared
# (after a letter, «!» and «?» are the sentence's own and stay: «ऐ अल्लाह!»; after the sentence's end they are the mark)
FOOT_END = re.compile(r'(?<=[।॥.!?"”»’])\s?[?\'’`!*%$#&¹²³⁴⁵⁶⁷⁸⁹⁰\d\u0966-\u096f\u09e6-\u09ef\u0be6-\u0bef\u0d66-\u0d6f]{1,3}$'
                      r'|(?<=[\u0900-\u0dff])\s?[\'’`*¹²³⁴⁵⁶⁷⁸⁹⁰\d\u0966-\u096f\u09e6-\u09ef\u0be6-\u0bef\u0d66-\u0d6f]{1,3}$')
FOOT_MID = re.compile(r'(?<=[\u0900-\u0dff])[\'’`¹²³⁴⁵⁶⁷⁸⁹⁰]+(?=[\s,;।"”]|$)|(?<=।)\s?[\'’`¹²³⁴⁵⁶⁷⁸⁹⁰]+(?=\s)')
CLOSE = r',.;:!?)\]}।॥»”’،؛'
OPEN = r'(\[{«“‘'


def arabic(t):
    """A line of the dhikr's Arabic: mostly Arabic letters (and voweled, where the translation is in Arabic letters)."""
    t = unicodedata.normalize('NFKC', t)  # presentation forms (ﺍﻟﻠﻬﻢ) are Arabic letters too
    a = len(AR.findall(t)); n = len(LET.findall(t))
    if not n or a / n < 0.5:
        return False
    return not VOWELED or len(DIA.findall(t)) >= 0.25 * a


FN_AR = re.compile(r'\(\s*[\d\u06f0-\u06f9\u0660-\u0669؟]{1,2}\s*\)\s*[.،]?\s*$')


def key(t):
    # NFC; and for the scripts in Arabic letters NFKC, since one engine (Surya) writes them in presentation forms (ﻣﻐﻔﺮﺕ
    # for مغفرت): the same letters
    t = unicodedata.normalize('NFKC' if ARABIC_SCRIPT else 'NFC', t or '')
    if ARABIC_SCRIPT:
        # the tatweel the page stretches its words with to justify the line («الــهي»): layout, not a letter
        t = t.replace('\u0640', '')
        # the footnote's mark «(۱)» closing the meaning, and the full stop after it: the build leaves them out (its
        # tail), so they are not compared either
        t = re.sub(r'\s*\(\s*[\d\u06f0-\u06f9\u0660-\u0669؟]{1,2}\s*\)\s*[.،]?\s*$', '', t)
    # decision 417: the Bengali danda's own code point (৷, U+09F7) is the danda too
    t = INDIC.sub('।', t.replace('\u09f7', '।'))
    t = t.replace('।।', '॥')
    t = re.sub(r'\s+', ' ', t).strip()
    if lang == 'ml':
        # Malayalam's chillu letters written two ways for one letter (ന്‍ with ZWJ, or the atomic ൻ of Unicode 5.1), and
        # a ZWNJ after the virama at a word's end that changes nothing on the page: the atomic letter, no ZWNJ there
        for seq, ch in (('ണ്\u200d', 'ൺ'), ('ന്\u200d', 'ൻ'), ('ര്\u200d', 'ർ'), ('ല്\u200d', 'ൽ'), ('ള്\u200d', 'ൾ'), ('ക്\u200d', 'ൿ')):
            t = t.replace(seq, ch)
        t = re.sub('\u0d4d\u200c(?=[\\s,.;:!?)\\]]|$)', '\u0d4d', t)
        # decision 417: «ൻെറ» / «ൻേറ» put the vowel sign before the റ it belongs to (an invalid order that shows a dotted
        # circle); the standard order is «ൻറെ» / «ൻറേ» (encoding order only, the same letters)
        t = t.replace('ൻെറ', 'ൻറെ').replace('ൻേറ', 'ൻറേ')
    if lang in ('lg', 'vi'):
        # the apostrophe of elision (Luganda «n’», Vietnamese readings «a’») printed curly; one engine writes it straight:
        # the same mark, written as the page prints it
        t = t.replace("'", '’')
    if lang == 'km':
        # decision 429: Khmer's zero-width space (U+200B), which one engine writes between words and the page does not
        # show, is not compared, as a ZWNJ is not; and the text is stored without it
        t = t.replace('\u200b', '')
    if lang == 'ta':
        # a ZWNJ after the Tamil pulli (one engine writes «நூல்\u200c»): Tamil joins no letters there, so the page is the same
        t = t.replace('\u0bcd\u200c', '\u0bcd')
    if INDIAN:
        t = FOOT_MID.sub('', FOOT_END.sub('', t)).strip()
        # (Bengali) the footnote's mark between the closing quotation mark and the danda: «…চাই”১০।»
        t = re.sub(r'(?<=[”"])\s?[*\d\u09e6-\u09ef\u0966-\u096f]{1,3}(?=\s?।)', '', t)
    t = re.sub(r'\s+(?=[' + re.escape(CLOSE) + '])', '', t)
    t = re.sub(r'(?<=[' + re.escape(OPEN) + r'])\s+', '', t)
    # a straight quotation mark that closes (after the sentence's end, before a space or the line's end): no space before it
    t = re.sub(r'(?<=[।॥.!?,;])\s+(?="(\s|$))', '', t)
    return t


YEH_KAF = re.compile(r'[يی](?=[^\W\d_])|[كک](?=[^\W\d_])')


def same(t):
    """Decision 417: what two readings must share to be the same line, beyond key(): a ZWNJ (invisible) is not compared;
    in Pashto (and the other Arabic-script translations) an initial or medial ي/ی or ك/ک looks the same on the page, so
    they compare as one (the final forms differ visibly and stay apart)."""
    t = t.replace('\u200c', '')
    if ARABIC_SCRIPT:
        t = YEH_KAF.sub(lambda m: 'ی' if m.group(0) in 'يی' else 'ک', t)
    return t


def load(f):
    out = {}
    for l in open(f):
        if l.strip():
            d = json.loads(l)
            out[d['page']] = [x for x in d['lines'] if (x.get('text') or '').strip()]
    return out


def vov(a, b):
    """The vertical overlap of two boxes as a share of the smaller height."""
    o = min(a[3], b[3]) - max(a[1], b[1])
    return o / max(1e-6, min(a[3] - a[1], b[3] - b[1]))


def hov(a, b):
    return min(a[2], b[2]) - max(a[0], b[0]) > 0


A, B, V = load(fa), load(fb), load(far)
# lines held out by the coordinator after a look at the page although the engines agree (holds.jsonl beside the
# verdicts: {"id", "why"}), e.g. a word space the two engines both missed
holds = set()
if VERD:
    try:
        holds = {json.loads(l)['id'] for l in open(os.path.join(os.path.dirname(VERD), 'holds.jsonl')) if l.strip()}
    except FileNotFoundError:
        pass
T = load(NUMS) if NUMS else {}
verdicts = {}
if VERD:
    try:
        for l in open(VERD):
            if l.strip():
                d = json.loads(l); verdicts[d['id']] = d['reading']
    except FileNotFoundError:
        pass

out, meta, stats = [], [], {'pages': 0, 'lines': 0, 'agreed': 0, 'diff': 0, 'verdict': 0, 'aOnly': 0, 'bOnly': 0}
for p in sorted(set(A) | set(B)):
    stats['pages'] += 1
    arl = [x for x in V.get(p, []) if arabic(x['text'])]
    abox = [x['box'] for x in arl]

    def keep(x):
        # an engine's reading of the dhikr's Arabic (in letters it has no model for) is not a translation line
        if arabic(x['text']) or (not VOWELED and len(AR.findall(x['text'])) > len(LET.findall(x['text'])) / 3):
            return False
        # a line where the dhikr's Arabic stands is the engine's reading of that Arabic (left out); a line that only
        # shares its row with an Arabic word or two is kept (its reading then differs, and goes to the review), so a
        # translation line is never dropped without a trace
        w = max(1e-6, x['box'][2] - x['box'][0])
        cov = sum(max(0, min(x['box'][2], b[2]) - max(x['box'][0], b[0])) for b in abox if vov(x['box'], b) >= 0.5)
        return cov / w < 0.6

    la = [x for x in A.get(p, []) if keep(x)]
    lb = [x for x in B.get(p, []) if keep(x)]
    # each B line to the A lines it shares its height with
    hits = {j: [i for i, a in enumerate(la) if vov(a['box'], b['box']) >= 0.5 and hov(a['box'], b['box'])] for j, b in enumerate(lb)}
    pairs = {i: [] for i in range(len(la))}
    merged = set()
    for j, ii in hits.items():
        if len(ii) == 1:
            pairs[ii[0]].append(j)
        elif len(ii) > 1:
            merged.add(j)
            for i in ii:
                pairs[i].append(('merged', j))
    rows = []
    for i, a in enumerate(la):
        js = pairs[i]
        if any(isinstance(j, tuple) for j in js):
            bs = sorted({j[1] if isinstance(j, tuple) else j for j in js})
            btxt = ' | '.join(lb[j]['text'] for j in bs)  # one B line over two A lines: never equal
            box = a['box']
        elif js:
            bs = sorted(js, key=lambda j: -lb[j]['box'][0] if RTL else lb[j]['box'][0])
            btxt = ' '.join(lb[j]['text'] for j in bs)
            box = [min([a['box'][0]] + [lb[j]['box'][0] for j in bs]), min([a['box'][1]] + [lb[j]['box'][1] for j in bs]),
                   max([a['box'][2]] + [lb[j]['box'][2] for j in bs]), max([a['box'][3]] + [lb[j]['box'][3] for j in bs])]
        else:
            btxt, box = '', a['box']
        rows.append((box, a['text'], btxt))
    for j, b in enumerate(lb):
        if not hits[j]:
            rows.append((b['box'], '', b['text']))
    for x in arl:
        num = None
        for t in T.get(p, []):
            m = NUM.match(t['text'])
            if m and vov(x['box'], t['box']) >= 0.5:
                num = [int(m.group(1)), int(m.group(2))]
                break
        rows.append((x['box'], None, x['text'], num))
    rows.sort(key=lambda r: (r[0][1] + r[0][3]) / 2)
    out.append(f'[[page {p}]]'); meta.append(None)
    n = 0
    for box, ta, tb, *num in rows:
        if ta is None:
            out.append(tb.strip()); meta.append({'ar': True, 'num': num[0]})
            continue
        n += 1
        lid = f'{lang}-p{p:04d}-l{n:02d}'
        ka, kb = key(ta), key(tb)
        ca, cb = same(ka), same(kb)
        cv = same(key(verdicts[lid])) if lid in verdicts else None
        stats['lines'] += 1
        if lid in holds:
            st, text = 'diff', ka or kb
            stats['diff'] += 1
        elif ka and ca == cb:
            st, text = 'ok', ka
            stats['agreed'] += 1
        elif cv and cv in (ca, cb):
            # the text stored is the engine's reading the verdict equals (decision 417: in its standard order)
            st, text = 'verdict', ka if cv == ca else kb
            stats['verdict'] += 1
        else:
            st, text = 'diff', ka or kb
            stats['diff'] += 1
            if not ka:
                stats['bOnly'] += 1
            elif not kb:
                stats['aOnly'] += 1
        mt = {'id': lid, 'status': st, 'page': p, 'box': [round(v, 4) for v in box], 'a': ka, 'b': kb}
        if ARABIC_SCRIPT and any(FN_AR.search(unicodedata.normalize('NFKC', x or '')) for x in (ta, tb)):
            # the line closed with a footnote's mark in an engine's reading (taken away above): the paragraph ends here
            mt['fn'] = True
        out.append(text); meta.append(mt)
open(book + '.ocr2.txt', 'w').write('\n'.join(out) + '\n')
json.dump(meta, open(book + '.ocr2.json', 'w'), ensure_ascii=False)
print(json.dumps(stats))
