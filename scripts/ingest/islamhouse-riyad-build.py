# «رياض الصالحين» from IslamHouse, hadith by hadith (add-ons 0072-add177 §3أ and 0072-add178 §2; the first rule,
# add-on 0072-add160): the app's hadiths from Riyad al-Salihin (HadeethEnc's rows whose references name the book) get the
# translation of the same hadith in a language's Riyad al-Salihin on IslamHouse, verbatim, where both its number and
# its Arabic text match. Python standard library only; it reads the text files scripts/ingest/islamhouse-hisn-text.py
# wrote beside the books in data/raw/staging-1.3/islamhouse-riyad/<lang>/ (outside git).
#
#   number  IslamHouse's Arabic edition (item 111275, ar_Riyad_usSaliheen.doc) numbers the book's 1,896 hadiths; each
#           app hadith takes the number of the edition's hadith that holds 80% of its letters (no rival);
#   Arabic  the translated book's section of that number holds the hadith's Arabic too: 80% of the app's letters
#           (Turkish), or, where the PDF writes the Arabic in presentation forms and its words in visual order
#           (English 290639), 70% of the app's words in the section's Arabic words;
#   the translation: that section's text in the language, as it is, line by line; only its number at the start is left
#   out. A book with no Arabic is not matched (add178 §2: «by its number and its Arabic text») and is listed.
#
#   python3 -I scripts/ingest/islamhouse-riyad-build.py [--dump <lang>] [--out <dir>]
# With --out the books are built into <dir> alone (<lang>.json and audit.json: the rows left out, and why), and the
# samples and the report are not touched; used to diff a rebuild against the shipped files before replacing them.
# Writes data/processed/riyad-meanings/<lang>.json (outside git; what the hadith page shows),
# data/samples/islamhouse-riyad/<lang>.json (up to 20 rows) and relay/w1/0072-review-queue/riyad-1.3/report.json.
import json, os, re, sys, unicodedata
from collections import Counter, defaultdict
from difflib import SequenceMatcher

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
STAGE = os.path.join(ROOT, 'data/raw/staging-1.3/islamhouse-riyad')
DIA = re.compile(r'[ؐ-ًؚ-ٰٟۖ-ۭـ]')
AR = re.compile(r'[ء-ي]')


HON = re.compile(r'(رضي|رَضِيَ|رضى)\s*(الله|اللَّهُ|اللهُ)\s*(تعالى\s*)?(عنه|عنها|عنهما|عنهم|عَنْهُ|عَنْهَا|عَنْهُمَا|عَنْهُمْ)|(صلى|صَلَّى)\s*(الله|اللَّهُ|اللهُ)\s*(عليه|عَلَيْهِ)\s*(وسلم|وَسَلَّمَ)|ﷺ')


def norm(s):
    # the honorifics are words in HadeethEnc's text and a symbol (τ, ρ, ε) in the Word files: left out on both sides
    s = HON.sub('', unicodedata.normalize('NFKC', s))
    s = re.sub(r'[^ء-غف-يٱ-ۓ]', '', DIA.sub('', s))
    return s.translate(str.maketrans('ىةأإآ', 'يهااا'))


def words(s):
    s = unicodedata.normalize('NFKC', DIA.sub('', s)).translate(str.maketrans('ىةأإآ', 'يهااا'))
    return [w for w in re.findall(r'[ء-ي]{3,}', s)]


def cover(a, b):
    if not a or not b:
        return 0
    return sum(m.size for m in SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks()) / len(a)


def shingles(s, k=7):
    return {s[i:i + k] for i in range(0, max(0, len(s) - k + 1), 3)}


# Independent audit (21 Nov 2026, relay/w1/0072-review-queue/riyad-audit-1.3.1/report.md), the rules the Bulugh build got
# from Opus's review (scripts/ingest/islamhouse-bulugh-build.py): the letter cover alone can take a short hadith into a
# section that shares only its isnad («عن أبي هريرة قال قال رسول الله …»). So the hadith's own words (its matn: inside
# «…», else after the last «قال:») must also stand in the section, at least half of their content words; and every tie
# is broken by number, never by the order Python's per-run string hashing gives (Counter.most_common).
STOPW = None


def toks(s):
    return [norm(x) for x in unicodedata.normalize('NFKC', s).split()]


def matn_share(app_text, section):
    global STOPW
    if STOPW is None:
        STOPW = {norm(w) for w in 'عن قال قالت رسول الله صلى عليه وسلم رضي عنه عنها عنهما النبي ان أن في من على إلى ما لا و'.split()}
    m = re.search(r'[«"“](.+)[»"”]', app_text, re.S)
    t = m.group(1) if m and len(m.group(1)) > 15 else re.split(r'قال[ت]?\s*:', app_text)[-1]
    mt = [w for w in toks(t) if w and w not in STOPW]
    if not mt:
        return 1.0
    sec = set(toks(section))
    return sum(1 for w in mt if w in sec) / len(mt)


def top_by_votes(votes, k, size=None, own=1, k2=None):
    """The k best-voted section numbers; equal votes by number (deterministic). With size (a section's shingle count) and
    own (the hadith's), also the k best by votes over both sizes: a long section collects votes from any hadith, so a
    short one that is the hadith itself (the audit: 3852, 6108) can be outvoted by twelve long ones."""
    best = [n for n, _ in sorted(votes.items(), key=lambda x: (-x[1], x[0]))[:k]]
    if size:
        best += [n for n, _ in sorted(votes.items(), key=lambda x: (-x[1] / (size(x[0]) + own), x[0]))[:k2 or k] if n not in best]
    return best


# Read and left out by the audit, each with its reason (the section is not the same hadith, or only in part). Keyed by
# language, then the app's HadeethEnc id.
REVIEW_OUT = {
    'en': {
        '3565': "the section 1137 is Ibn Umar's «بادروا الصبح بالوتر»; the app's hadith (Aisha, the witr woken at the end) is the hadith before it, 1136, which the Arabic of 1137 carries in the PDF's text",
    },
    'tr': {
        '4555': "the app's hadith (Abu Hurairah: «لا ينظر إلى صوركم وأموالكم ولكن إلى قلوبكم وأعمالكم») is section 7 whose Arabic reads «أجسامكم ولا إلى صوركم»; the Turkish («bedenlerinize ve yüzlerinize», no deeds) renders that other wording, so it says bodies where the app's Arabic says wealth, and leaves out «وأعمالكم»",
    },
    'fa': {
        '4820': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '3155': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '4245': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '3377': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '5811': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '4206': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '3571': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '3601': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '8873': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '5001': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '3705': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '3861': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '10404': 'verse lost in symbol font (the translation ends on a lead-in: half a text is not shown)',
        '4204': "the app's hadith (Abu Hurairah, «من يرد الله به خيرا يصب منه») is not section 1276, which is Muawiya's «يفقهه في الدين»; the Persian text under 1276 is a different hadith again (Aisha on jihad), so the book's own numbering and translation do not agree there",
        '58099': "the app's hadith (Ibn Umar, the curse on the wasila) is not section 1642, which is Asma's report of the woman whose daughter lost her hair",
        '5374': "the app's hadith («من تسمع حديث قوم …») is one clause of the longer Ibn Abbas hadith of section 1544, whose translation leads with «من تحلم بحلم»",
    },
}

# ---------------------------------------------------------------- the Arabic edition's numbers
def edition():
    lines = open(os.path.join(STAGE, 'ar', 'ar_Riyad_usSaliheen.doc.txt')).read().split('\n')
    out, cur, last = {}, None, 0
    for l in lines:
        m = re.match(r'^\s*(\d{1,4})\s*-\s*(.*)$', l)
        if m and not re.match(r'^\s*باب', m.group(2)) and last < int(m.group(1)) <= last + 3:
            cur = int(m.group(1)); last = cur; out[cur] = m.group(2); continue
        if m or re.match(r'^\s*\d{1,3}\s*-\s*باب|^\s*كتاب', l):
            cur = None; continue
        if cur is not None and AR.search(l):
            out[cur] += ' ' + l
    return out


def app_rows():
    rows = []
    for line in open(os.path.join(ROOT, 'data/processed/hadith.jsonl')):
        r = json.loads(line)
        if r['lang'] == 'ar' and 'رياض الصالحين' in (r.get('reference') or ''):
            rows.append({'id': str(r['id']), 'text': r['hadeeth']})
    return rows


def number_app(rows, ed):
    """app id -> the edition's number, where one edition hadith holds 80% of the app's letters and no other does."""
    en = {n: norm(t) for n, t in ed.items()}
    index = defaultdict(set)
    for n, t in en.items():
        for s in shingles(t):
            index[s].add(n)
    out, why = {}, Counter()
    for r in rows:
        a = norm(r['text'])
        votes = Counter(n for s in shingles(a) for n in index.get(s, ()))
        cands = top_by_votes(votes, 12)
        sc = sorted(((cover(a, en[n]), n) for n in cands), key=lambda x: (-x[0], x[1]))
        if not sc or sc[0][0] < 0.8:
            why['not in the Arabic edition'] += 1
            continue
        if len(sc) > 1 and sc[1][0] >= 0.8:
            why['two edition hadiths'] += 1
            continue
        out[r['id']] = sc[0][1]
    return out, why


# ---------------------------------------------------------------- the translated books
def sections_tr(lines):
    """Turkish (900): «N- <Arabic>» then «N: <Turkish>», to the next numbered line."""
    ar, tr, cur, mode = {}, {}, None, None
    for i, l in enumerate(lines):
        s = l.strip()
        m = re.match(r'^(\d{1,4})\s*-\s*(.*)$', s)
        if m and AR.search(m.group(2)[:20]):
            cur, mode = int(m.group(1)), 'ar'; ar[cur] = m.group(2); continue
        m = re.match(r'^(\d{1,4})\s*:\s*(.*)$', s)
        if m and cur == int(m.group(1)):
            mode = 'tr'; tr[cur] = {'line': i + 1, 'lines': [m.group(2)]}; continue
        if not s:
            continue
        if mode == 'tr' and cur in tr:
            if AR.search(s) or re.match(r'^\d{1,3}\s*[-–]\s*(Bab|BAB|BÖLÜM)', s) or re.match(r'^(\d{1,3}\s*[-–.]\s*)?(Bab|BAB)\b', s):
                mode = None; continue
            tr[cur]['lines'].append(s)
        elif mode == 'ar' and AR.search(s):
            ar[cur] += ' ' + s
    return ar, tr


def sections_fa(lines):
    """Persian (255798, Hewari-nasab's two volumes): «N- <Arabic>» then «N. <Persian>», to the next numbered line. The
    ayat are in a symbol font (KFGQPC's Quran glyphs, not Unicode); the hadiths' Arabic is Unicode."""
    ar, tr, cur, mode = {}, {}, None, None
    for i, l in enumerate(lines):
        s = l.strip()
        m = re.match(r'^(\d{1,4})\s*-\s*(.*)$', s)
        if m and AR.search(m.group(2)[:20]) and re.search(r'[\u064b-\u0652]', m.group(2)):
            cur, mode = int(m.group(1)), 'ar'; ar[cur] = m.group(2); continue
        m = re.match(r'^(\d{1,4})\.\s*(.*)$', s)
        if m and cur == int(m.group(1)):
            mode = 'tr'; tr[cur] = {'line': i + 1, 'lines': [m.group(2)]}; continue
        if not s:
            continue
        if mode == 'tr' and cur in tr:
            # the next hadith's Arabic, a chapter heading («باب …»), a gloss in Arabic, or the ayat's symbol font
            if re.match(r'^(\d{1,3}\s*[-–]\s*)?باب', s) or (re.search(r'[\u064b-\u0652]', s) and len(re.findall(r'[\u064b-\u0652]', s)) > 0.2 * len(AR.findall(s))) or len(re.findall(r'[∃∉∈⇓⊇∩⎝⎠⎞⌠⎟⎜⎮ϒΦψθσϑξΝΖ]', s)) >= 3:
                mode = None; continue
            tr[cur]['lines'].append(s)
        elif mode == 'ar' and AR.search(s):
            ar[cur] += ' ' + s
    return ar, tr


def sections_en(lines):
    """English (290639): the Arabic in presentation forms, then «N. <English>» to the next Arabic line or number."""
    ar, tr, buf, cur = {}, {}, [], None
    for i, l in enumerate(lines):
        s = l.strip()
        if not s or re.match(r'^\f?\[\[page \d+\]\]$', s) or re.fullmatch(r'\d{1,4}', s):
            continue
        a = len(AR.findall(unicodedata.normalize('NFKC', s)))
        if a >= 8:
            if cur is not None:
                cur = None; buf = []
            buf.append(s); continue
        m = re.match(r'^(\d{1,4})\.\s+(.*)$', s)
        if m:
            cur = int(m.group(1)); ar[cur] = ' '.join(buf); buf = []
            tr[cur] = {'line': i + 1, 'lines': [m.group(2)]}; continue
        if cur is not None:
            if re.match(r'^(Commentary|CHAPTER|Chapter)\b', s):
                cur = None; continue
            tr[cur]['lines'].append(s)
    return ar, tr


# The Persian book writes the honorifics in a symbol font (AGA Arabesque): «τ» is «رضي الله عنه» and «ρ» is «صلى الله عليه
# وسلم» drawn as one glyph. Read as the words the glyph draws (a font, not wording); a translation with any other
# symbol glyph, or the glyph «ب» run into «روایت» (another honorific), is left out.
GLYPHS = {'fa': {'τ': ' رضي الله عنه', 'ρ': ' صلى الله عليه وسلم'}}
ODD = re.compile(r'[\u0370-\u03ff∃∉∈⇓⊇∩⎝⎠⎞⌠⎟⎜⎮]|[^\s«(]ب(?=روایت)')


LANGS = {
    'tr': {'item': 900, 'file': 'tk_Riad_righteous.doc', 'parse': sections_tr, 'check': 'letters'},
    'en': {'item': 290639, 'file': 'en_Riyad_us_Saliheen.pdf', 'parse': sections_en, 'check': 'words', 'join': ' '},
    # decision 134: the two volumes read as one book (their numbers run on)
    'fa': {'item': 255798, 'file': 'fa_01_reyaz_al_saleheen_Hewari_nasab.doc', 'more': ['fa_02_reyaz_al_saleheen_Hewari_nasab.doc'], 'parse': sections_fa, 'check': 'letters'},
}
NO_ARABIC = {'de': [2829496, 328680], 'es': [175785], 'fr': [2830854, 260970], 'id': [202793], 'ru': [65200], 'sw': [2832923], 'zh': [717663]}
NOT_READ = {'bn': '427546: the Word files give no Unicode text (a legacy Bengali font)', 'pt': '2829886: the Arabic layer is broken', 'so': '2836109: pages of images, and Vision has no Somali', 'ur': '238780: a RAR archive (Dar-us-Salam), not fetched'}


# Parser artifacts of the NEXT chapter that the section's last lines pick up (Talal's coordinator, 21 Nov 2026): the
# chapter heading («BÖLÜM: N …» in Turkish, «7. باب …» in Persian) and the chapter's opening «قال الله تعالى:» whose verse
# is in a symbol font. They are cut from the end of the translation; the text before them stays byte for byte.
TAIL = re.compile(r'(?:\s*[\u200e\u200f]*B[ÖO]L[ÜU]M\s*:.*$)|(?:\n\s*[\u200e\u200f]*\d{1,3}\s*\.\s*باب.*$)|(?:\n\s*(?:و\s*)?قال[\u200c\s]*(?:الله)?[\u200c\s]*تعالی\s*:\s*$)', re.S)


def cut_tail(text):
    while True:
        t = TAIL.sub('', text).rstrip()
        if t == text:
            return text
        text = t


def build(lang, cfg, rows, num, ed, dump=False):
    lines = []
    for fn in [cfg['file']] + cfg.get('more', []):
        lines += open(os.path.join(STAGE, lang, fn + '.txt')).read().split('\n')
    ar, tr = cfg['parse'](lines)
    out, why, removed = {}, Counter(), {}
    # the book's own sections: the Arabic of number N and the translation of number N (the number ties them); each app
    # hadith is the section whose Arabic holds it (letters, or words where the PDF writes them in visual order)
    an = {n: norm(t) for n, t in ar.items()}
    aw = {n: Counter(words(t)) for n, t in ar.items()}
    shn = {n: len(shingles(t)) for n, t in an.items()}
    index = defaultdict(set)
    for n, t in an.items():
        for sh in shingles(t):
            index[sh].add(n)
    wordix = defaultdict(set)
    for n, c in aw.items():
        for w in c:
            wordix[w].add(n)
    agree = 0
    for r in rows:
        if cfg['check'] == 'letters':
            a = norm(r['text'])
            votes = Counter(n for sh in shingles(a) for n in index.get(sh, ()))
            sc = sorted(((cover(a, an[n]), n) for n in top_by_votes(votes, 12, shn.__getitem__, len(shingles(a)), 60 if len(a) < 200 else 12)), key=lambda x: (-x[0], x[1]))
            thr = 0.8
        else:
            ws = Counter(words(r['text']))
            tot = sum(ws.values()) or 1
            votes = Counter(n for w in ws for n in wordix.get(w, ()))
            sc = sorted(((sum((ws & aw[n]).values()) / tot, n) for n in top_by_votes(votes, 12)), key=lambda x: (-x[0], x[1]))
            thr = 0.7
        if not sc or sc[0][0] < thr:
            why['no section with its Arabic'] += 1
            removed[r['id']] = {'why': 'no section with its Arabic'}
            continue
        # a long section holds a short hadith's letters by chance, so a rival counts only where its matn stands in it too;
        # of two such sections the one the hadith fills (the same letters over both lengths, a margin of 0.1) is taken
        viable = [(c, n) for c, n in sc if c >= thr and matn_share(r['text'], ar[n]) >= 0.5]
        if not viable:
            why['its matn is not in the section (the isnad alone matched)'] += 1
            removed[r['id']] = {'n': sc[0][1], 'why': 'matn'}
            continue
        if len(viable) > 1 and any(an.get(n) != an.get(viable[0][1]) for _, n in viable[1:]):
            if cfg['check'] == 'letters':
                dice = sorted(((2 * sum(m.size for m in SequenceMatcher(None, a, an[n], autojunk=False).get_matching_blocks()) / (len(a) + len(an[n])), n) for _, n in viable), key=lambda x: (-x[0], x[1]))
            else:
                dice = [(c, n) for c, n in viable]
            # the same hadith written twice in the book (two chapters) has the same translation twice: not an ambiguity
            same_tr = all(n in tr and dice[0][1] in tr and tr[n]['lines'] == tr[dice[0][1]]['lines'] for _, n in dice[1:])
            if dice[0][0] - dice[1][0] < 0.1 and an.get(dice[1][1]) != an.get(dice[0][1]) and not same_tr:
                why['two sections with its Arabic'] += 1
                removed[r['id']] = {'why': 'two sections with its Arabic', 'n': dice[0][1], 'other': dice[1][1]}
                continue
            viable = [(0, dice[0][1])]
        n = viable[0][1]
        if r['id'] in REVIEW_OUT.get(lang, {}):
            why['left out by the audit (not the same hadith, or only in part)'] += 1
            removed[r['id']] = {'n': n, 'why': REVIEW_OUT[lang][r['id']]}
            continue
        if n not in tr:
            why['no translation of that number'] += 1
            continue
        if num.get(r['id']) == n:
            agree += 1
        body = [x for x in tr[n]['lines'] if x.strip()]
        text = (cfg.get('join') or '\n').join(body).strip()
        if lang in GLYPHS:
            for g, w in GLYPHS[lang].items():
                text = text.replace(g, w)
            text = re.sub(r' +', ' ', text)
        # a symbol-font glyph left in any language's text (Turkish 5907's «ε» in the 1.3.1 regression): not shown
        if ODD.search(text):
            why['a symbol glyph left in the translation'] += 1
            continue
        text = cut_tail(text)
        if lang != 'en' and re.search(r'[:：]\s*$', text):
            # the text itself ends on a lead-in whose verse (a symbol font) was lost: half a text is not shown
            why['verse lost in symbol font (ends on a lead-in)'] += 1
            removed[r['id']] = {'n': n, 'why': 'verse lost in symbol font'}
            continue
        ratio = len(text) / max(1, len(r['text']))
        if not 0.5 <= ratio <= 4:
            why['not the translation (length)'] += 1
            if dump:
                print('  LENGTH', r['id'], n, round(ratio, 2), text[:120])
            continue
        out[r['id']] = {'text': text, 'n': n, 'line': tr[n]['line']}
        if dump and len(out) < 12:
            print(f"== {r['id']} n={n}\n   AR: {r['text'][:80]}\n   TR: {text[:240]}")
    why['the same number in the Arabic edition'] = agree
    build.removed = removed
    return out, why


if __name__ == '__main__':
    dump = sys.argv[sys.argv.index('--dump') + 1] if '--dump' in sys.argv else None
    alt = os.path.abspath(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else None
    audit = {}
    ed = edition()
    rows = app_rows()
    num, nwhy = number_app(rows, ed)
    print('edition', len(ed), 'hadiths; app', len(rows), 'rows; numbered', len(num), dict(nwhy))
    manifest = json.load(open(os.path.join(STAGE, 'MANIFEST.json')))
    items = {(i['lang'], i['id']): i for i in manifest['items']}
    report = {'edition': len(ed), 'app': len(rows), 'numbered': len(num), 'notNumbered': dict(nwhy), 'langs': {}, 'noArabic': NO_ARABIC, 'notRead': NOT_READ}
    for lang, cfg in LANGS.items():
        if dump and lang != dump:
            continue
        got, why = build(lang, cfg, rows, num, ed, bool(dump))
        print(lang, len(got), 'of', len(rows), dict(why))
        if dump:
            continue
        it = items[(lang, cfg['item'])]
        f = next(x for x in it['files'] if x['name'] == cfg['file'])
        by = ', '.join(x for x in it['translator'] if x) or ', '.join(x for x in it['publisher'] if x) or None
        res = {
            '_about': f"Add-ons 0072-add177 §3أ, 0072-add178 §2: Riyad al-Salihin in this language from IslamHouse, item {it['id']}, the translation of each app hadith (HadeethEnc id) whose number in IslamHouse's Arabic edition (111275) and Arabic text match the book's section, verbatim. Built by scripts/ingest/islamhouse-riyad-build.py; checked by worker/test/riyad-meanings-1.3.test.ts.",
            'lang': lang,
            'source': {'item': it['id'], 'url': it['url'], 'title': it['title'], 'by': by, 'file': cfg['file'], 'fileUrl': f['url'], 'version': (f['updated_at'] or '')[:10], 'fetched': f.get('read')},
            'rows': {k: {'text': v['text'], 'n': v['n']} for k, v in sorted(got.items(), key=lambda x: x[1]['n'])},
        }
        audit[lang] = build.removed
        outdir = alt or os.path.join(ROOT, 'data/processed/riyad-meanings')
        os.makedirs(outdir, exist_ok=True)
        with open(os.path.join(outdir, f'{lang}.json'), 'w') as fh:
            json.dump(res, fh, ensure_ascii=False, indent=1); fh.write('\n')
        if alt:
            continue
        sample = {'_about': f'Up to 20 rows of data/processed/riyad-meanings/{lang}.json with where each stands in the staged text (outside git), for worker/test/riyad-meanings-1.3.test.ts. IslamHouse item {it["id"]}, {it["url"]}.',
                  'lang': lang, 'staged': f'data/raw/staging-1.3/islamhouse-riyad/{lang}/{cfg["file"]}.txt',
                  **({'glyphs': GLYPHS[lang]} if lang in GLYPHS else {}),
                  **({'stagedMore': [f'data/raw/staging-1.3/islamhouse-riyad/{lang}/{x}.txt' for x in cfg['more']]} if cfg.get('more') else {}),
                  'rows': [{'id': k, 'n': v['n'], 'text': v['text'], 'line': v['line']} for k, v in sorted(got.items(), key=lambda x: x[1]['n'])[:20]]}
        os.makedirs(os.path.join(ROOT, 'data/samples/islamhouse-riyad'), exist_ok=True)
        with open(os.path.join(ROOT, 'data/samples/islamhouse-riyad', f'{lang}.json'), 'w') as fh:
            json.dump(sample, fh, ensure_ascii=False, indent=1); fh.write('\n')
        report['langs'][lang] = {'item': it['id'], 'file': cfg['file'], 'linked': len(got), 'of': len(rows), 'notTaken': dict(why)}
    if alt and not dump:
        json.dump(audit, open(os.path.join(alt, 'audit.json'), 'w'), ensure_ascii=False, indent=1)
    elif not dump:
        os.makedirs(os.path.join(ROOT, 'relay/w1/0072-review-queue/riyad-1.3'), exist_ok=True)
        with open(os.path.join(ROOT, 'relay/w1/0072-review-queue/riyad-1.3/report.json'), 'w') as fh:
            json.dump(report, fh, ensure_ascii=False, indent=1); fh.write('\n')
