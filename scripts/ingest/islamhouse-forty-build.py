# «الأربعون النووية» from IslamHouse, hadith by hadith (add-ons 0072-add177 §3أ and 0072-add178 §2; the first rule,
# add-on 0072-add160): each of the app's 42 (web/src/v2/wird/forty.json, HadeethEnc's rows, numbered by IslamHouse's
# Arabic edition) gets the translation of the same hadith in a language's book, verbatim, where the book holds the
# hadith's Arabic and its number. Python standard library only; it reads the text files scripts/ingest/islamhouse-hisn-
# text.py wrote beside the book files in data/raw/staging-1.3/islamhouse-forty/<lang>/ (outside git).
#
# The match, both conditions:
#   Arabic  the book's Arabic block (a run of voweled Arabic lines) covers at least 80% of the app's hadith letters
#           (diacritics, punctuation and spaces taken away on both sides) and no other block covers half of them;
#   number  the hadith's number in the Forty is written between the previous Arabic block and the next one (in the
#           book's digits: 3, ৩, ३, ٣, ۳, ๓ …), as the book numbers its sections.
# A book with no Arabic is not matched (CLAUDE.md §2 rule as Talal wrote it in add178 §2: «by its number and its Arabic
# text»), and is listed with that reason. The translation: the lines after the block (and its «رواه …» line) up to the
# next Arabic block or the next section's heading, as they are, line by line; only the section's own number and
# heading words at its start are left out.
#
#   python3 -I scripts/ingest/islamhouse-forty-build.py [--dump <lang>]
# Writes data/processed/forty-meanings/<lang>.json (outside git, CLAUDE.md §7: what the Forty's screen shows; the build reads it there), data/samples/islamhouse-forty/<lang>.json (up
# to 20 rows with the staged file and line) and relay/w1/0072-review-queue/forty-1.3/report.json.
import importlib.util, json, os, re, sys, unicodedata
from collections import Counter
from difflib import SequenceMatcher

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
# the audit's matn rule (21 Nov 2026) lives in the Riyad build, which the Forty shares the matching method with
_spec = importlib.util.spec_from_file_location('riyad', os.path.join(ROOT, 'scripts/ingest/islamhouse-riyad-build.py'))
R = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(R)
STAGE = os.path.join(ROOT, 'data/raw/staging-1.3/islamhouse-forty')
DIA = re.compile(r'[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]')
AR = re.compile(r'[ء-ي]')
LET = re.compile(r'[^\W\d_]')


def norm(s):
    return re.sub(r'[^ء-غف-يٱ-ۓ]', '', DIA.sub('', s)).replace('ى', 'ي').replace('ة', 'ه').replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا')


def arabic_line(l):
    a = len(AR.findall(l)); t = len(LET.findall(l))
    # voweled: the Arabic of a hadith, not Persian or Urdu prose in Arabic letters
    return t > 0 and a >= 8 and a / t >= 0.6 and len(DIA.findall(l)) >= 0.25 * a


DIGITS = {'latin': '0123456789', 'ar': '٠١٢٣٤٥٦٧٨٩', 'fa': '۰۱۲۳۴۵۶۷۸۹', 'bn': '০১২৩৪৫৬৭৮৯', 'hi': '०१२३४५६७८९',
          'th': '๐๑๒๓๔๕๖๗๘๙', 'ta': '௦௧௨௩௪௫௬௭௮௯', 'ml': '൦൧൨൩൪൫൬൭൮൯'}


def num_forms(n):
    s = str(n)
    return {''.join(d[int(c)] for c in s) for d in DIGITS.values()}


ONES = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر']
UNITS = ['', 'الحادي', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع']
TENS = {2: 'والعشرون', 3: 'والثلاثون', 4: 'والأربعون'}


def ordinal(n):
    """«الحديث الثالث», «الحادي عشر», «الثاني والأربعون»: the Arabic edition's own heading for hadith n."""
    if n <= 10:
        return ONES[n]
    if n < 20:
        return UNITS[n - 10] + ' عشر'
    t, u = divmod(n, 10)
    return ('العشرون', 'الثلاثون', 'الأربعون')[t - 2] if not u else UNITS[u] + ' ' + TENS[t]


def has_num(text, n):
    plain = re.sub(r'\s+', ' ', DIA.sub('', text)).replace('ـ', '')
    if re.search(r'الحديث ' + ordinal(n) + r'(?![\u0621-\u064a])', plain) and not (n < 10 and re.search(r'الحديث ' + ordinal(n) + r' (عشر|و)', plain)):
        return True
    for f in num_forms(n):
        if re.search(r'(?<![\d০-৯०-९٠-٩۰-۹๐-๙௦-௯൦-൯])' + re.escape(f) + r'(?![\d০-৯०-९٠-٩۰-۹๐-๙௦-௯൦-൯])', text):
            return True
    return False


# each language: the IslamHouse item and file, and the book's heading words left out at a translation's start
LANGS = {
    'bn': {'item': 340528, 'file': 'bn_an_nawawir_40_hadith.doc', 'head': r'^হাদীস\s*[-–]?\s*[০-৯\d]+\s*'},
    'de': {'item': 2828850, 'file': 'de-40-annawawy-und-ahadith-von-ibn-rajab.docx', 'head': r'^Ḥadīth\s*\d+\s*:', 'before': True},
    'fa': {'item': 665, 'file': 'fa_forty_Hadith_nawawi.docx', 'head': r'^(حدیث|حديث)\s*[\d۰-۹]+\s*[:.-]?\s*'},
    'ru': {'item': 2834298, 'file': 'ru-40-nawawee.doc', 'head': r'^\d{1,2}\s*-\s*'},
    'ta': {'item': 733334, 'file': 'ta_the_forty_hadith.doc', 'head': r'^(ஹதீஸ்|ஹதீஸ்)\s*[\d௦-௯]+\s*[:.-]?\s*'},
    # decision 134: the Arabic layer of this PDF is garbage; Vision (tr-TR, ar-SA) reads the pages
    'tr': {'item': 69068, 'file': 'tr-40-hadis-imam-nevevi.pdf', 'ext': '.ocr.txt', 'head': r'^\d{1,2}\s*[-.]\s*'},
    'th': {'item': 292014, 'file': 'th_40_hadis_annawawi.doc', 'head': r'^ความว่า\s*:\s*'},
}
NO_ARABIC = ['az', 'en', 'es', 'fr', 'it', 'ja', 'ml', 'pt', 'tl', 'yo', 'zh', 'ur']
# a text layer that cannot be read as it is: hi (2830508, Devanagari glyphs broken; Vision has no Hindi), tr (69068's
# PDF tr-40-hadis-imam-nevevi.pdf: its Arabic layer is garbage; its Word file has no Arabic) — OCR for tr is the next step
BROKEN = {'hi': 2830508}


KIT = {}


def fold1(c):
    """One letter without its marks, in lower case (ğ g, ş s, ı i, â a): OCR's slips on Turkish marks are not a
    mismatch; what is shown is the text layer's letter, not the fold."""
    d = ''.join(x for x in unicodedata.normalize('NFKD', c) if not unicodedata.combining(x)).lower()
    return (d or c)[0] if c != 'ı' else 'i'


def kit_span(path, text):
    """decision 134: an OCR'd translation, checked against the book's own text layer and taken from it. The layer's
    letters (macOS PDFKit's, <file>.kit.txt) are the book's; OCR found where they are. The span of the layer from the
    OCR's first letter to its last, where 97% of the OCR's letters are found there in order and the two lengths are
    within 5% of each other; else None (left out)."""
    if path not in KIT:
        kit = open(path).read()
        idx = [i for i, c in enumerate(kit) if not c.isspace()]
        KIT[path] = (kit, idx, ''.join(fold1(kit[i]) for i in idx))
    kit, idx, flat = KIT[path]
    v = ''.join(fold1(c) for c in re.sub(r'\s+', '', text))
    if len(v) < 20:
        return None
    pos = -1
    for a in range(0, min(len(v) - 15, 60), 5):
        pos = flat.find(v[a:a + 15])
        if pos >= 0:
            pos = max(0, pos - a)
            break
    if pos < 0:
        return None
    win = flat[pos:pos + int(len(v) * 1.15) + 20]
    ms = [m for m in SequenceMatcher(None, v, win, autojunk=False).get_matching_blocks() if m.size]
    got = sum(m.size for m in ms)
    if not ms or got / len(v) < 0.97:
        return None
    a0, a1 = ms[0].b, ms[-1].b + ms[-1].size
    if abs((a1 - a0) - len(v)) > 0.05 * len(v):
        return None
    out = [re.sub(r'[ \t]+', ' ', x).strip() for x in kit[idx[pos + a0]:idx[pos + a1 - 1] + 1].split('\n') if x.strip()]
    # the section's title in capitals («AMELLER NİYETLERDİR;») is the book's heading, not the hadith
    if out and re.fullmatch(r'[^a-zçğıöşüâîû]+[:;]', out[0]) and len(out) > 1:
        out = out[1:]
    # a PDF's line breaks inside a paragraph are layout: one paragraph
    return re.sub(r'(\w)- (\w)', r'\1-\2', ' '.join(out))


def blocks_of(lines):
    out, cur = [], None
    for i, l in enumerate(lines):
        if arabic_line(l):
            if cur and cur['end'] == i - 1:
                cur['end'] = i; cur['text'] += ' ' + l
            else:
                cur = {'start': i, 'end': i, 'text': l}; out.append(cur)
    for b in out:
        b['n'] = norm(b['text'])
    return out


def cover(a, b):
    """How much of a (the app's hadith) the block b holds, in order."""
    if not a or not b:
        return 0
    return sum(m.size for m in SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks()) / len(a)


def build(lang, cfg, forty, dump=False):
    src = os.path.join(STAGE, lang, cfg['file'] + cfg.get('ext', '.txt'))
    lines = [l.rstrip() for l in open(src).read().split('\n')]
    blocks = blocks_of(lines)
    rows, misses, removed = {}, Counter(), {}
    for h in forty:
        an = norm(h['text'])
        sc = sorted(((cover(an, b['n']), k) for k, b in enumerate(blocks) if len(b['n']) >= 0.3 * len(an)), key=lambda x: (-x[0], x[1]))
        if not sc or sc[0][0] < 0.8:
            misses['no Arabic block'] += 1
            continue
        if len(sc) > 1 and sc[1][0] >= 0.8 and blocks[sc[1][1]]['n'] != blocks[sc[0][1]]['n']:
            misses['more than one block'] += 1
            continue
        k = sc[0][1]; b = blocks[k]
        if R.matn_share(h['text'], b['text']) < 0.5:
            misses['its matn is not in the block (the isnad alone matched)'] += 1
            removed[h['id']] = {'n': h['n'], 'why': 'matn'}
            continue
        prev_end = blocks[k - 1]['end'] + 1 if k else 0
        # the next section's Arabic; a short block of the same section after the hadith («وفي رواية لمسلم …»,
        # «رواه …») is passed over
        kk = k + 1
        while kk < len(blocks) and re.match(r'^(وفيروايه|رواه|اخرجه|متفقعليه)', blocks[kk]['n']):
            kk += 1
        nxt = blocks[kk]['start'] if kk < len(blocks) else len(lines)
        # the section's number: in its heading before the Arabic (which may be a block of its own, the title) or in the
        # translation's first line after it
        if not has_num('\n'.join(lines[max(0, b['start'] - 12):nxt]), h['n']):
            misses['number not in the section'] += 1
            continue
        body = []
        if cfg.get('before'):
            # the German book sets the translation before the Arabic, under its heading «Ḥadīth 03: …»
            region = [lines[j].strip() for j in range(prev_end, b['start']) if lines[j].strip()]
            heads = [i for i, l in enumerate(region) if re.match(cfg['head'], l)]
            if not heads or not has_num(region[heads[-1]][:16], h['n']):
                misses['number not in the section'] += 1
                continue
            body = region[heads[-1] + 1:]
            rng = []
        else:
            rng = range(b['end'] + 1, nxt)
        for j in rng:
            l = lines[j].strip()
            if not l or re.match(r'^\f?\[\[page \d+\]\]$', l) or re.fullmatch(r'[\d\s\-–—]+', l):
                continue
            if not body and (arabic_line(l) or re.fullmatch(r'[\[\]().\s]+', l)):
                continue
            # the next section's heading: its number, or Arabic letters run into a line of the translation
            if body and (len(AR.findall(l)) >= 10 and lang not in ('fa', 'ur')):
                break
            if body and has_num(l[:24], h['n'] + 1) and len(l) < 120:
                break
            if not body and (re.match(r'^\[?(رواه|رَوَاهُ|أخرجه)', l) or (lang not in ('fa', 'ur') and len(AR.findall(l)) > 0.6 * max(1, len(LET.findall(l))))):
                continue
            body.append(l)
        if not body:
            misses['no translation'] += 1
            continue
        if not cfg.get('before'):
            body[0] = re.sub(cfg['head'], '', body[0]).strip()
        # another hadith's number at the translation's start: the section is another one's
        lead = re.findall(r'\d+', body[0][:12])
        if lead and int(lead[0]) != h['n'] and int(lead[0]) <= 50:
            misses['another number at its start'] += 1
            continue
        text = '\n'.join(x for x in body if x)
        if cfg.get('ext') == '.ocr.txt':
            # the Turkish book: its sections read by Vision, its translation taken from its own text layer
            text = kit_span(os.path.join(STAGE, lang, cfg['file'] + '.kit.txt'), text)
            if not text:
                misses['the OCR does not match the text layer'] += 1
                continue
        ratio = len(text) / max(1, len(h['text']))
        if not 0.5 <= ratio <= 3.5:
            misses['not the translation (length: commentary or a part)'] += 1
            if dump:
                print('  LENGTH', h['n'], round(ratio, 2), text[:200].replace('\n', ' / '))
            continue
        rows[h['id']] = {'text': text, 'n': h['n'], 'line': b['end'] + 2, 'arLine': b['start'] + 1}
        if dump:
            print(f"== {h['n']} {h['id']} block {b['start'] + 1}-{b['end'] + 1} cover {sc[0][0]:.2f}")
            print('   AR:', h['text'][:80])
            print('   TR:', text[:300].replace('\n', ' / '))
    build.removed = removed
    return rows, misses


if __name__ == '__main__':
    forty = json.load(open(os.path.join(ROOT, 'web/src/v2/wird/forty.json')))['forty']
    dump = sys.argv[sys.argv.index('--dump') + 1] if '--dump' in sys.argv else None
    manifest = json.load(open(os.path.join(STAGE, 'MANIFEST.json')))
    items = {(i['lang'], i['id']): i for i in manifest['items']}
    report = {'of': len(forty), 'langs': {}, 'noArabic': {}}
    for lang, cfg in LANGS.items():
        if dump and lang != dump:
            continue
        rows, misses = build(lang, cfg, forty, dump=bool(dump))
        print(lang, len(rows), 'of', len(forty), dict(misses))
        if dump:
            continue
        it = items[(lang, cfg['item'])]
        f = next(x for x in it['files'] if x['name'] == cfg['file'])
        by = ', '.join(x for x in it['translator'] if x) or ', '.join(x for x in it['publisher'] if x) or None
        out = {
            '_about': f'Add-ons 0072-add177 §3أ, 0072-add178 §2: an-Nawawi\'s Forty in this language from IslamHouse, item {it["id"]}, the translation of each hadith whose Arabic and number match one of the app\'s 42 (HadeethEnc ids), verbatim, line by line. Built by scripts/ingest/islamhouse-forty-build.py from data/raw/staging-1.3/islamhouse-forty (outside git); checked by worker/test/forty-meanings-1.3.test.ts.',
            'lang': lang,
            'source': {'item': it['id'], 'url': it['url'], 'title': it['title'], 'by': by, 'file': cfg['file'], 'fileUrl': f['url'], 'version': (f['updated_at'] or '')[:10], 'fetched': f.get('read')},
            'rows': {k: {'text': v['text'], 'n': v['n']} for k, v in sorted(rows.items(), key=lambda x: x[1]['n'])},
        }
        os.makedirs(os.path.join(ROOT, 'data/processed/forty-meanings'), exist_ok=True)
        with open(os.path.join(ROOT, 'data/processed/forty-meanings', f'{lang}.json'), 'w') as fh:
            json.dump(out, fh, ensure_ascii=False, indent=1); fh.write('\n')
        sample = {'_about': f'Up to 20 rows of data/processed/forty-meanings/{lang}.json with where each stands in the staged text (outside git), for worker/test/forty-meanings-1.3.test.ts. IslamHouse item {it["id"]}, {it["url"]}.',
                  'lang': lang, 'staged': f'data/raw/staging-1.3/islamhouse-forty/{lang}/{cfg["file"]}{".kit.txt" if cfg.get("ext") == ".ocr.txt" else ".txt"}',
                  'rows': [{'id': k, 'text': v['text'], 'line': v['line'], 'arLine': v['arLine']} for k, v in sorted(rows.items(), key=lambda x: x[1]['n'])[:20]]}
        os.makedirs(os.path.join(ROOT, 'data/samples/islamhouse-forty'), exist_ok=True)
        with open(os.path.join(ROOT, 'data/samples/islamhouse-forty', f'{lang}.json'), 'w') as fh:
            json.dump(sample, fh, ensure_ascii=False, indent=1); fh.write('\n')
        report['langs'][lang] = {'item': it['id'], 'file': cfg['file'], 'matched': len(rows), 'of': len(forty), 'notTaken': dict(misses),
                                 'unmatched': sorted(h['n'] for h in forty if h['id'] not in rows)}
    if not dump:
        for lang in NO_ARABIC:
            report['noArabic'][lang] = [i['id'] for i in manifest['items'] if i['lang'] == lang]
        os.makedirs(os.path.join(ROOT, 'relay/w1/0072-review-queue/forty-1.3'), exist_ok=True)
        with open(os.path.join(ROOT, 'relay/w1/0072-review-queue/forty-1.3/report.json'), 'w') as fh:
            json.dump(report, fh, ensure_ascii=False, indent=1); fh.write('\n')
