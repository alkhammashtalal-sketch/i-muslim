# «حصن المسلم» from IslamHouse, dhikr by dhikr (decision 15 of 1.3; the first rule, add-on 0072-add160): each of our
# adhkar entries gets the translation paragraph of the same dhikr in a language's Hisn al-Muslim, verbatim, where the
# match is confident and one to one. Python standard library only; it reads the text files that
# scripts/ingest/islamhouse-hisn-text.py wrote beside the book files in data/raw/staging-1.3/islamhouse-hisn/<lang>/.
#
# Our entries (the Arabic each one shows):
#   part:id    a dhikr of «أذكار الصباح» / «أذكار المساء» (data/adhkar-split.json): its box, as adhkar-model.ts builds it;
#   id         a dhikr of the other categories: its highlighted words (data/adhkar-highlights.json), when it has them;
#   mq:<s>-<i> a «say» item of «أذكار المواقف» (data/mawaqif.json): its segments.
# The match: the book's Arabic block of the dhikr (a run of lines in Arabic letters), compared with the entry's words with
# the diacritics (harakat, tatweel) taken away on both sides, and punctuation and spaces; the entry's words inside the
# block and at least 75% of it, or the block inside the entry's words and at least 80% of them. One block only, or
# several whose Arabic and translation are the same. Where the book numbers its adhkar as the Arabic original does
# (item 2522), the number is checked too. The translation: the paragraph the language's layout puts after the block
# (below, LANGS), taken as it is; only the book's own numbering, a «Meaning:» label, the quotation marks or brackets
# round the whole paragraph and a footnote mark at its end are left out, and a paragraph the PDF broke into lines is
# joined with spaces.
#
#   python3 scripts/ingest/islamhouse-hisn-build.py [--dump <lang>]
# Add-on 0072-add216 §1 (decision 235 (ب) of 1.3): the editions of the languages with the English interface (ADD216
# below), fetched into data/raw/staging-1.3/islamhouse-hisn/MANIFEST-add216.json, built alone, so the other languages'
# files and report.json stay as they are; their report goes to report-add216.json:
#   python3 scripts/ingest/islamhouse-hisn-build.py --only ilp,kbd,ko,om
# Writes data/hisn-meanings/<lang>.json (what the app shows), data/samples/islamhouse-hisn/<lang>.json (up to 20 rows
# with the staged file and line, for the unit test) and relay/w1/0072-review-queue/hisn-1.3/report.json.
import json, os, re, sys, time, unicodedata
from collections import Counter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
STAGE = os.path.join(ROOT, 'data/raw/staging-1.3/islamhouse-hisn')
# Talal, 1 December 2026 10:33 (binwahaf.com, the author's own site): its editions, staged apart (outside git)
STAGE_BW = os.path.join(ROOT, 'data/raw/staging-1.3/binwahaf')
stage_of = lambda cfg: cfg.get('stage', STAGE)
J = lambda p: json.load(open(os.path.join(ROOT, p)))
DIA = re.compile(r'[ؐ-ًؚ-ٰٟۖ-ۭـ]')


def norm(s):
    """Arabic letters only: no harakat or tatweel, no punctuation, digits, brackets or spaces."""
    return re.sub(r'[^ء-غف-يٱ-ۓ]', '', DIA.sub('', s))


AR = re.compile(r'[ء-ي]')
LET = re.compile(r'[^\W\d_]')


def is_arabic_line(l, harakat=False):
    a = len(AR.findall(l)); t = len(LET.findall(l))
    if not t or a < 3 or a / t < 0.6:
        return False
    # Persian, Urdu and Pashto are written in Arabic letters: their Arabic dhikr is the voweled line
    return not harakat or len(DIA.findall(l)) >= 0.25 * a


# ---------------------------------------------------------------- our entries
def entries():
    hl = {h['id']: h for h in J('data/adhkar-highlights.json')['highlights']}
    split = J('data/adhkar-split.json')
    cats = {'301', '465', '313', '302', '303', '306', '307', '308'}  # web/src/v2/daily/adhkar/adhkar-model.ts CATS
    rows = {}
    for f, weak in (('data/processed/hadith.jsonl', False), ('data/processed/hadith_weak.jsonl', True)):
        for line in open(os.path.join(ROOT, f)):
            r = json.loads(line)
            if r['lang'] != 'ar':
                continue
            c = {str(x.get('id') if isinstance(x, dict) else x) for x in (r.get('categories') or [])}
            rows[str(r['id'])] = (c, weak or r.get('class') in ('weak', 'mawdu', 'mixed'))

    def box_text(segs):
        acc = ''
        for x in segs:
            acc = x if not acc else acc + (' ' if acc[-1] in '،,.؛:' else '، ') + x
        return acc

    def compose(rules, segs):
        out = []
        for part in rules:
            if part['segment'] >= len(segs):
                return None
            t = segs[part['segment']]
            for r in part['replace']:
                to = segs[r['toSegment']] if 'toSegment' in r else r.get('to')
                if to is None or t.count(r['from']) != r['count']:
                    return None
                t = t.replace(r['from'], to)
            out.append(t)
        return out

    E = []
    in_lists = set()
    for x in split['items']:
        in_lists.add(x['id'])
        segs = (hl.get(x['id']) or {}).get('segments') or []
        for part in x['parts']:
            if x.get('quran'):
                continue
            pick = x['segments'].get(part, [])
            rules = (x.get('compose') or {}).get(part)
            comp = compose(rules, segs) if rules and segs else None
            box = comp if comp is not None else ([] if rules else [segs[i] for i in (x.get('box') or {}).get(part, pick) if i < len(segs)])
            w = (x.get('wording') or {}).get(part)
            if box and w:
                box = [w['prefix'] + box[0]] + box[1:]
            if box:
                E.append({'key': f"{part}:{x['id']}", 'hadith': x['id'], 'where': 'list', 'ar': box_text(box)})
    for hid, (c, weak) in rows.items():
        mine = c & cats
        if not mine or weak or mine == {'301'}:
            continue
        segs = (hl.get(hid) or {}).get('segments')
        if segs:
            E.append({'key': hid, 'hadith': hid, 'where': 'cat', 'ar': box_text(segs)})
    for s in J('data/mawaqif.json')['situations']:
        i = 0
        for st in s['stages']:
            for it in st['items']:
                if it['kind'] == 'say' and it['segments']:
                    E.append({'key': f"mq:{s['id']}-{i}", 'hadith': it['hadith'], 'where': 'mawaqif', 'ar': box_text(it['segments'])})
                i += 1
    return E


# ---------------------------------------------------------------- the books
def blocks_of(lines, harakat=False, join=True):
    out, cur = [], None
    for i, l in enumerate(lines):
        if is_arabic_line(l, harakat):
            if join and cur and cur['end'] == i - 1:
                cur['end'] = i; cur['text'] += ' ' + l
            else:
                cur = {'start': i, 'end': i, 'text': l}; out.append(cur)
    for b in out:
        t = b['text']
        if harakat:
            # Persian: the dhikr is between « and » (or the line's start and »); the line goes on in Persian
            t = re.sub(r'\[[^\]]*\]', '', t)
            m = re.search(r'«(.*)»', t) or re.search(r'^(.*?)»', t)
            t = m.group(1) if m else t
        b['n'] = norm(t)
    return out


def matches(entry_n, b):
    n = b['n']
    if not n or len(entry_n) < 6:
        return False
    return (entry_n in n and len(entry_n) / len(n) >= 0.75) or (n in entry_n and len(n) / len(entry_n) >= 0.8)


# add-on 0072-add177 §3أ/§4: a PDF whose Arabic text layer is broken in a known way (the shadda written as ه or ذ, a
# final ya, a lam-alef, ra, ha, mim or jim dropped, hamza seats moved) is matched on the letters that layer keeps: the
# same rule as matches() on both sides' «skeleton». The letters that tell twin adhkar apart stay (صبح / مسى, ذه / ذا are
# kept apart by ص ب س ن ت ك ف ق ...). Checked on the four editions with a clean layer (it, tr, fr, ru): every skeleton
# match there is the exact match where one exists, and the extra ones are the same dhikr with a spelling difference
# (السموات/السماوات, «اللهم إني» / «اللهم») — worker/test/hisn-meanings-1.3.test.ts holds the twins apart.
SKEL = re.compile(r'[هيىرحماأإآءئؤلجخذ]')


def skel(n):
    return SKEL.sub('', n)


def skel_matches(entry_n, b):
    es, s = skel(entry_n), b.get('s')
    if not s or len(es) < 5 or len(entry_n) < 6:
        return False
    return (es in s and len(es) / len(s) >= 0.75) or (s in es and len(s) / len(es) >= 0.8)


PAGE = re.compile(r'^\f?\[\[page \d+\]\]$')
FOOT = re.compile(r'^\d{1,2}\s+(?!-)\S')


def pdf_quote(after_lines):
    """A PDF's paragraph in quotation marks: from the line that opens with « or “ or " to the line that closes it,
    the lines joined with spaces; a page's footnotes and its number in between are left out."""
    out, on, skip = [], False, False
    for j, l in after_lines:
        if PAGE.match(l):
            skip = False
            continue
        if skip:
            continue
        if FOOT.match(l):
            skip = True
            continue
        if re.fullmatch(r'\d{1,3}', l):
            continue
        if not on:
            if l[:1] in '«“"':
                on = True; start = j
            else:
                continue
        out.append(l)
        if re.search(r'[»”"]\s*\d{0,2}\.?$', l) and (len(out) > 1 or len(l) > 2):
            return start, re.sub(r'(\w) -(\w)', r'\1-\2', ' '.join(out))
    return None


PNUM = re.compile(r'^\)?\(?\d{1,3}\)?\(?$')
CLOSE = re.compile(r'([»”"」>\)\]]\s*(\(\d{1,2}\)|\d{1,2})?\s*[.。,]?|[.!?。]\s*(\(\d{1,2}\)|\d{1,2}))\s*$')
OPEN = '«“"(「<{„'


# the language's own small words, which a transliteration of Arabic does not have: a paragraph with fewer than one in
# ten of them is the transliteration, not the translation
LEX = {
    'en': r'the|of|and|to|is|in|my|me|You|Your|from|with|who|for|all|there|be|by|on|us|our|O',
    'es': r'de|que|y|en|el|los|las|del|por|con|para|es|mi|me|nos|te|tu|Tu|su|sus|un|una|Ti|Oh',
    'id': r'yang|dan|aku|Engkau|dari|kepada|kami|dengan|tidak|ada|Ya|ini|itu|untuk|dalam|segala|bagi',
    'tl': r'ang|ng|sa|na|at|mga|ako|Ikaw|Iyo|kay|ni|O|Niya|aking|kami|namin|ko|mo',
    'sw': r'na|ya|wa|kwa|Mwenyezi|Mungu|Ewe|mimi|katika|kutoka|ni|za|la|yangu|yako|Wewe|zote',
    'pt': r'de|que|e|o|a|os|as|do|da|em|por|com|para|é|meu|me|nos|Te|Tua|Teu|Ó|um|uma|Ti',
    'so': r'iyo|waxaan|ee|ku|ka|oo|Ilaahow|Eebe|baan|aan|ay|u|kaa|kuu|leh|waa',
    'yo': r'ni|ti|mo|fun|Ọlọhun|Iwọ|ati|si|mi|o|O|ẹ|rẹ|awọn|ninu|lati|kan|ki|mọ|wa',
    'ms': r'dan|yang|aku|Engkau|daripada|kepada|kami|dengan|tidak|ada|Ya|ini|itu|untuk|dalam|segala|bagi|Allah',
    # add-on 0072-add269
    'nl': r'de|het|een|en|van|ik|mij|mijn|U|Uw|O|is|in|op|met|voor|die|dat|niet|geen|wij|ons|ze|zij|alle|aan|uit',
    'sq': r'e|të|dhe|në|me|i|që|nga|për|nuk|ka|O|Ti|Të|unë|më|ne|na|se|është|si|ju|u',
    'ro': r'de|şi|și|la|în|pe|cu|că|nu|mă|mi|Tu|Ţi|Ți|Te|O|Allah|al|a|ai|lui|din|eu|ne|noi|mea|meu',
    'sr': r'и|у|на|да|се|је|од|са|за|не|ме|ми|Ти|Те|О|Аллаху|нема|сам|нас|нам|мој|моје',
    'mk': r'и|во|на|да|се|е|од|со|за|не|ме|ми|Ти|Те|О|Аллах|нема|сум|нас|нам|мој|мое',
    'tg': r'ва|ба|аз|дар|ки|ин|он|ман|маро|Ту|Туро|Эй|Аллоҳ|барои|бо|ҳар|ҳеҷ|нест|аст|мо|моро',
    # Talal, 1 December 2026 10:33 (binwahaf.com and islam.nu)
    'sv': r'och|att|det|som|en|ett|är|jag|mig|min|mitt|Du|Dig|Din|Ditt|Allah|på|av|för|med|till|från|inte|den|de|vi|oss|vår|Han|Honom|Hans|O',
    'uz': r'ва|Эй|Аллоҳ|мен|Сен|Сенга|Сендан|Сени|бу|ҳам|учун|билан|йўқ|деб|ҳар|бир|ёки|менга|мени|бизни|биз|ўз|ҳеч',
    'tr': r've|bir|bu|ile|için|Allah|Allah’ım|Sen|Senden|Sana|Seni|ben|beni|bana|bizi|bize|her|hiçbir|olan|de|da|ki|ey|Ey|O|yoktur',
    'bs': r'i|u|na|da|se|je|od|sa|za|ne|me|mi|Ti|Te|Tebi|O|Allahu|nema|sam|nas|nam|moj|moje|koji|što',
    # Talal, 1 December 2026 21:01 (binwahaf.com's French edition)
    'fr': r'de|la|le|les|et|à|en|du|des|que|qui|je|me|mon|ma|mes|Tu|Te|Toi|Ton|Ta|Tes|Ô|nous|il|un|une|pour|par|dans|est|pas|ne|Allah',
}


def lex_score(lang, t):
    toks = re.findall(r"[^\W\d_]+", t)
    if not toks:
        return 0
    rx = re.compile(r'^(?:' + LEX[lang] + r')$')
    return sum(1 for x in toks if rx.match(x)) / len(toks)


USED = {}  # a paragraph's first line -> the lines it took (for the OCR confidence check)
ALT = {}  # add-on 0072-add269: line -> engine B's reading, where it differs from the text's (engine A's)
FN = set()  # add-on 0072-add269: lines an engine read closing with a footnote's mark (Pashto), taken away before comparing
PENDING = {}  # add-on 0072-add269: lang -> dhikr key -> its OCR lines waiting on review
REGIONS = {}  # add-on 0072-add269: page -> the boxes of the dhikr lines found on it
ACCEPTED = {}  # add-on 0072-add269: lang -> dhikr key -> its OCR lines, all accepted (before the later gates)


def pdf_paras(cfg, lines, b, blocks_start, limit):
    """add-on 0072-add177 §3أ: the paragraphs after a block, up to the next Arabic block, a page's footnotes and its
    number left out. A paragraph opens on a line that starts with a space or an opening mark (the PDFs set each
    paragraph's first line in by one space) and closes on a line that ends with a closing mark or a sentence end with
    its footnote mark, or at a blank line. (Apart from pdf_para since add-on 0072-add264's pronunciation line: the
    transliteration is the paragraph pdf_para passes over, scripts/ingest/islamhouse-hisn-pron.py.)"""
    # a paragraph runs over a page: the blank line, the page's footnotes, its mark and number between its two halves
    # do not close it (the PDFs set the footnotes after a blank line, and the page number after the mark)
    paras, cur, skip, j, seen, blank, paged = [], None, False, b['end'] + 1, 0, False, False
    while j < len(lines) and seen < limit:
        if j in blocks_start:
            # the dhikr's own Arabic running over to the next page: passed over; another block ends the search
            if paged and not paras:
                j += 1
                continue
            break
        raw = lines[j]; l = raw.strip(); j += 1
        if PAGE.match(l):
            skip = False; blank = False; paged = True
            continue
        if skip:
            continue
        if not l:
            blank = blank or not paged
            continue
        seen += 1
        if (cfg.get('foot') and re.match(cfg['foot'], l)) or (FOOT.match(l) and not re.match(cfg.get('numPrefix') or r'$^', l)):
            skip = True; blank = False
            continue
        if PNUM.match(l):
            continue
        paged = False
        if blank:
            cur = None; blank = False
        if cur is None or raw[:1] == ' ' or (l[:1] in OPEN and cfg.get('openStarts', True)) or (cfg.get('numPrefix') and re.match(cfg['numPrefix'], l)):
            cur = {'start': j - 1, 'lines': [l], 'idx': [j - 1]}; paras.append(cur)
        else:
            cur['lines'].append(l); cur['idx'].append(j - 1)
        if re.search(cfg['close'], l) if cfg.get('close') else CLOSE.search(l):
            cur = None
    return paras


def pdf_para(cfg, lines, b, blocks_start, limit):
    """add-on 0072-add177 §3أ: the translation is the first paragraph after the block (pdf_paras) that is not the
    transliteration, not a short lead-in and (where the edition has one) opens with an opening mark."""
    paras = pdf_paras(cfg, lines, b, blocks_start, limit)
    sep = cfg.get('sep', ' ')
    # the translation is the first or second paragraph (after the transliteration); a later one is another text's
    for p in paras[:cfg.get('maxPara', 2)]:
        t = sep.join(p['lines'])
        if sep == ' ':
            t = re.sub(r'(\w) -(\w)', r'\1-\2', t)
        head = re.sub(cfg.get('numPrefix') or r'$^', '', t).lstrip()
        if translit_score(head) >= 0.3 or (head.endswith(':') and len(head) < 60):
            continue
        if cfg.get('translit') and len(re.findall(cfg['translit'], head)) >= 0.15 * max(1, len(head.split())):
            continue
        if cfg.get('open') and head[:1] not in cfg['open']:
            continue
        if cfg.get('lex') and lex_score(cfg['lex'], head) < 0.1:
            continue
        USED[p['start']] = p['idx']
        return p['start'], t
    return None


def following(lines, b, blocks_start, limit=12):
    """The non-empty lines after a block, up to the next Arabic block."""
    out, j = [], b['end'] + 1
    while j < len(lines) and j not in blocks_start and len(out) < limit:
        if lines[j].strip():
            out.append((j, lines[j].strip()))
        j += 1
    return out


TRANSLIT = re.compile(r"(?i)\b(all[aā]hu?mm?a|all[aā]humme|bismi?|bika|ilaha|il[aā]ha|ill[aā]|lahu|rabbi|subh[aā]na|wa|ūa|ve|va|al-|l-|innī|inni)\b|[āūīḥṣḍṭẓʿ°]|\w-[a-zšžđ]{1,2}-\w")


def translit_score(l):
    toks = re.findall(r"[^\s]+", l)
    if not toks:
        return 0
    return sum(1 for t in toks if TRANSLIT.search(t)) / len(toks)


def strip_wrap(t):
    """The book's numbering and «Meaning:» label at the start, a footnote mark at the end, and quotation marks or
    brackets round the whole paragraph: left out (layout, not wording)."""
    t = t.strip()
    t = re.sub(r'^\(?\d{1,3}\)?\s*[-.)]\s*(\d{1,3}\s*\.\s*)?(\(\d{1,3}(/\d{1,3})?\)\s*)?', '', t)
    t = re.sub(r'\s*\((?:[A-Z]{1,3}(?:,\s*)?)+\)$', '', t)
    t = re.sub(r"^Ma[’'`]?ana\s*:\s*", '', t)
    t = re.sub(r'(\s*\(\d\))+$', '', t)
    t = re.sub(r'(?<=[»”"\)\.!])\s*\d{1,2}\.?$', '', t).strip()
    pairs = [('«', '»'), ('“', '”'), ('"', '"'), ('(', ')'), ('[', ']'), ('„', '“')]
    for a, z in pairs:
        if t.startswith(a) and t.endswith(z) and t.count(a) == 1 and t.count(z) == 1 and len(t) > 2:
            t = t[1:-1].strip()
        elif t.startswith(a) and t.endswith(z + '।') and t.count(a) == 1 and t.count(z) == 1:
            # (Bengali) «“…”।»: the quotation marks off, the sentence's danda kept, as the unquoted rows end
            t = t[1:-2].strip() + '।'
        elif t.startswith(a) and (t.endswith(z + '.') or t.endswith(z + ',')) and t.count(a) == 1 and t.count(z) == 1:
            t = t[1:-2].strip()
    if t[:1] in '"“«' and t.rstrip('.')[-1:] in '"”»' and sum(t.count(c) for c in '"“”«»') == 2:
        t = t[1:].rstrip('.')[:-1].strip()
    return t


# a page's footnote in OCR: its superscript mark read as «!», «*», «%», «$», «#», «&» or a digit
OCR_FOOT = r'^([!*%$#&¹²³]|\d{1,2}\s)\s*\S'
# an OCR'd translation closes at its closing quotation mark, whatever footnote mark OCR read after it
OCR_CLOSE = r'[»”"]\s*[?*\'!%$#&¹²³\d]{0,3}\s*$'

# add-on 0072-add269: the two OCR engines of each scanned edition (names and versions; licences in docs/COMPONENTS.csv)
TESS = 'tesseract.js 5.1.1 (tessdata_best {})'
OCR2_ENGINES = {
    'hi': TESS.format('hin') + ' and EasyOCR 1.7.2 (devanagari), line by line, add-on 0072-add269',
    'bn': TESS.format('ben') + ' and EasyOCR 1.7.2 (bengali), line by line, add-on 0072-add269',
    'ta': TESS.format('tam') + ' and EasyOCR 1.7.2 (tamil), line by line, add-on 0072-add269',
    'ur': TESS.format('urd') + ' and EasyOCR 1.7.2 (arabic: ur), line by line, add-on 0072-add269',
    'ps': TESS.format('pus') + ' and Surya 0.4.15 (ps), line by line, add-on 0072-add269',
    'ml': TESS.format('mal') + ' and Surya 0.4.15 (ml), line by line, add-on 0072-add269',
    'yo': TESS.format('yor') + ' and EasyOCR 1.7.2 (latin_g2), line by line, add-on 0072-add269',
    'vi': "the edition's PDF text layer and macOS Vision (vi-VT), line by line, add-on 0072-add269",
    'lg': TESS.format('Latin script') + ' and macOS Vision (en-US), line by line, add-on 0072-add269',
}

# Each language: the edition (IslamHouse item and file) and how its translation paragraph sits after the Arabic.
#   pick 'after-translit': the first line after the block that is not a transliteration and not a short lead-in;
#   pick 'paren': the first line in brackets; pick 'prefix:<re>': the first line that starts so.
LANGS = {
    'it': {'item': 2829400, 'file': 'it-fortezza-del-musulmano-finale.docx', 'pick': 'after-translit', 'num': r'^(\d{1,3})-'},
    'az': {'item': 43365, 'file': 'az_Musalmanin_qalas2.doc', 'pick': 'prefix:\\d{1,3}\\.\\s*«', 'num': r'^(\d{1,3}) -'},
    'tr': {'item': 861, 'file': 'tr_Hisnul_Muslim.doc', 'pick': 'quoted', 'num': None},
    'th': {'item': 2791322, 'file': 'th_hisnu_muslim.docx', 'pick': 'paren', 'num': None},
    'fa': {'item': 647, 'file': 'fa_hisn_muslim.docx', 'pick': 'paren', 'num': r'^(\d{1,3})/\d', 'harakat': True, 'join': False},
    'bs': {'item': 47933, 'file': 'bs_Hisnul_muslim.doc', 'pick': 'second', 'num': None},
    'ha': {'item': 2781708, 'file': 'ha_garkuwan_musulmi.docx', 'pick': "prefix:Ma[’'`]?ana", 'num': None},
    # the two editions of «Message of The Two Holy Mosques» (risala.prh.gov.sa): IslamHouse names the publisher on its
    # English item (2846907) and not on these; the Russian file prints it on its last page
    'fr': {'item': 2846930, 'file': 'risala_fr_hisnulmuslim.pdf', 'pick': 'pdf-quote', 'num': None, 'limit': 40, 'by': 'Message of The Two Holy Mosques'},
    # the Russian edition writes the transliteration after the translation, between slashes: left out
    'ru': {'item': 2846938, 'file': 'risala_ru-hisnul_muslim.pdf', 'pick': 'pdf-quote', 'num': None, 'limit': 40, 'tail': r'\s*/[^/]*/\s*\.?$', 'by': 'Послание Двух Святынь'},
    # add-on 0072-add177 §3أ: the «Message of The Two Holy Mosques» editions whose Arabic text layer is broken (matched on
    # its skeleton, above) and whose translation is the first paragraph after the transliteration (pdf_para)
    'en': {'kit': True, 'lex': 'en', 'item': 2846907, 'file': 'risala_en_hisnulmuslim.pdf', 'pick': 'pdf-para', 'skeleton': True, 'open': OPEN, 'num': None, 'by': 'Message of The Two Holy Mosques'},
    'es': {'kit': True, 'lex': 'es', 'item': 2846934, 'file': 'risala_es_hisnul_muslim.pdf', 'pick': 'pdf-para', 'skeleton': True, 'open': OPEN, 'num': None, 'by': 'Message of The Two Holy Mosques'},
    'id': {'kit': True, 'lex': 'id', 'item': 2846946, 'file': 'risala_id_hisnulmuslim.pdf', 'pick': 'pdf-para', 'skeleton': True, 'num': None, 'by': 'Message of The Two Holy Mosques'},
    'tl': {'kit': True, 'lex': 'tl', 'item': 2846945, 'file': 'risala_tl_hisnulmuslim.pdf', 'pick': 'pdf-para', 'skeleton': True, 'open': OPEN, 'num': None, 'by': 'Message of The Two Holy Mosques'},
    'sw': {'kit': True, 'lex': 'sw', 'item': 2846929, 'file': 'risala_sw_hisnulmuslim.pdf', 'pick': 'pdf-para', 'skeleton': True, 'reverse': True, 'open': OPEN, 'num': None, 'by': 'Message of The Two Holy Mosques'},
    'am': {'kit': True, 'item': 2846941, 'file': 'risala_am_hisnulmuslim.pdf', 'pick': 'pdf-para', 'skeleton': True, 'open': OPEN, 'num': None, 'by': 'Message of The Two Holy Mosques'},
    # add-on 0072-add177 §3أ: other editions with a text layer
    'pt': {'kit': True, 'lex': 'pt', 'maxPara': 3, 'item': 344717, 'file': 'pt-fortificac-o-do-muculmano.pdf', 'pick': 'pdf-para', 'skeleton': True, 'numPrefix': r'^\d{1,3}\.\s*', 'foot': r'^\d{1,2}\.\s+(\S.*\d/\d|(Al-|Attirmidhi|Abu |Ahmad|Ibn |Muslim|An-|At-|As-|Ad-|Ash-|Malik|Bukhari|Veja))', 'openStarts': False, 'open': OPEN, 'num': None},
    'ja': {'kit': True, 'item': 45218, 'file': 'ja_Hisn_Almuslim.pdf', 'pick': 'pdf-para', 'skeleton': True, 'open': '「', 'sep': '', 'ratio': (0.15, 2.5), 'num': None},
    'so': {'kit': True, 'lex': 'so', 'item': 380108, 'file': 'so_Xisnul_Muslim.pdf', 'pick': 'pdf-para', 'skeleton': True, 'open': '<“"', 'num': None},
    'ms': {'kit': True, 'lex': 'ms', 'item': 1121, 'file': 'ms-invocations.pdf', 'pick': 'pdf-para', 'skeleton': True, 'num': None,
           'close': r'\(\d{1,2}\)\s*$', 'numPrefix': r'^\d{1,3}-\(\d{1,3}\)', 'openStarts': False},
    # decision 132: the Arabic by Vision OCR, matched with the number (scripts/ingest/vision-ocr.swift)
    'de': {'item': 247027, 'file': 'de_Hisnul_ElMuslim.pdf', 'pick': 'ocr-numbered', 'num': None, 'by': 'Ministerium für islamische Angelegenheiten, Stiftungen, Da’wa und Rechtweisung'},
    # decision 134: the Arabic by Vision, the translation by tesseract.js (tessdata_best), set together by their place on
    # the page (scripts/ingest/ocr-merge.py); a translation with a line tesseract was unsure of is left out
    # add-on 0072-add269: read again by two engines line by line (scripts/ingest/ocr-compare.py); a row enters only when
    # every line of it is accepted (decision 134's single-engine rows included)
    'hi': {'item': 2842335, 'file': 'risala_hi_hisnul-muslim_4.0.pdf', 'ext': '.ocr2.txt', 'ocr2': OCR2_ENGINES['hi'], 'pick': 'pdf-para', 'skeleton': True, 'open': OPEN, 'num': None, 'ocr': True, 'foot': OCR_FOOT, 'close': OCR_CLOSE, 'by': 'Message of The Two Holy Mosques'},
    # add-on 0072-add269 (two engines line by line, scripts/ingest/ocr2-books.json; decision 134's single-engine configs
    # replaced): the Yoruba edition (1087's PDF, pages of images): after the Arabic and its transliteration in [ ], the
    # meaning in « », then the hadith's source on the same line («Muslim l'o gbe e jade»), which is not the meaning
    'yo': {'item': 1087, 'file': 'yo-bn-hisn754.pdf', 'ext': '.ocr2.txt', 'ocr2': OCR2_ENGINES['yo'], 'pick': 'ocr-para', 'skeleton': True, 'fuzzy': True, 'lex': 'yo', 'num': None, 'ocr': True,
           # the meaning opens after the transliteration (all capitals) with «((» or «« », and closes with «))» or « »» before
           # its source; a line of lower-case letters starts it
           'start': r'[a-zẹọṣ]{3,}', 'startLower': 0.6, 'end': r'(\)\)|»|l[\'’]o gb[eé] [eéc] jad)', 'cutAfter': r'(\)\)|»)', 'numPrefix': r'^(\(\(|«)\s*',
           'tail': r"\s*\)?\.?\s*[A-Z][\w'’ -]{0,60}l['’]o gb[eé] [eéc] jade.*$", 'limit': 20, 'by': 'Sharafuddeen Gbadebọ Raji',
           # no second engine reads Yoruba's letters ẹ ọ ṣ: macOS Vision, EasyOCR (latin_g2) and Surya all drop the dot
           # below (scripts/ingest/ocr2-books.json), so nothing of this edition enters (add-on 0072-add269)
           'noEngine': True},
    # bn: the risala edition; «N-(k) “…”।», N and k the Arabic original's (proved, trNum); the Arabic, printed light, read
    # by Vision at the text layer's places (scripts/ingest/ocr-mask-arabic.py)
    'bn': {'item': 2842275, 'file': 'risala_bn_hisn_almuslim.pdf', 'ext': '.ocr2.txt', 'ocr2': OCR2_ENGINES['bn'], 'pick': 'ocr-para', 'skeleton': True, 'fuzzy': True, 'num': None, 'ocr': True,
           'start': r'^[০-৯\d]{1,3}\s*[-–]', 'end': r'[”"]\s*[।.]?\s*$', 'limit': 16,
           # «N-(k)»: an engine may drop a bracket; N and k must still both be the original's
           'trNum': r'^([০-৯\d]{1,3})\s*[-–_]\s*\(?([০-৯\d]{1,3})?\)?', 'numPrefix': r'^[০-৯\d]{1,3}\s*[-–]\s*\([০-৯\d]{1,3}\)\s*', 'by': 'Message of The Two Holy Mosques'},
    # ur: Nastaliq in every Urdu edition (risala 2846918, 1584 ur-fortress and its scan): no engine read it (ocr2-books.json);
    # decision 134's config kept, unbuilt
    'ur': {'item': 2846918, 'file': 'risala_ur_hisnul_muslim.pdf', 'ext': '.ocrm.txt', 'pick': 'pdf-para', 'skeleton': True, 'harakat': True, 'open': OPEN, 'num': None, 'ocr': True, 'foot': OCR_FOOT, 'close': OCR_CLOSE, 'by': 'Message of The Two Holy Mosques'},
    # ps: 727736, «N-(k)» before the Arabic (its number from the text layer, arNum), the Pashto after it to its footnote
    # mark «(1)»; the page's notes («(1) …», «= …») never taken
    'ps': {'item': 727736, 'file': 'ps-fortress.pdf', 'ext': '.ocr2.txt', 'ocr2': OCR2_ENGINES['ps'], 'pick': 'ocr-para', 'skeleton': True, 'fuzzy': True, 'harakat': True, 'num': None, 'ocr': True, 'arNum': True,
           'end': r'\(\s*[\d۰-۹٠-٩؟]{1,2}\s*\)\s*[.،]?\s*$', 'endFn': True, 'stop': r'^[=(]', 'tail': r'\s*\(\s*[\d۰-۹٠-٩؟]{1,2}\s*\)\s*[.،]?\s*$', 'limit': 16},
    # ta: 411808 (scan), «N. பொருள்: …» after the Arabic (its own numbering, not the original's), to its source «நூல்: …»
    'ta': {'item': 411808, 'file': 'ta_hisn_almuslim2.pdf', 'ext': '.ocr2.txt', 'ocr2': OCR2_ENGINES['ta'], 'pick': 'ocr-para', 'skeleton': True, 'fuzzy': True, 'num': None, 'ocr': True,
           'start': r'^\d{1,3}\s*\.\s*பொருள்', 'stop': r'^(நூல்|பார்க்க)\s*:', 'numPrefix': r'^\d{1,3}\s*\.\s*பொருள்\s*:\s*', 'limit': 12},
    # ml: 1083 (its PDF), the Malayalam after the Arabic to the reference in [ ] that closes it (its own numbering)
    'ml': {'item': 1083, 'file': 'ml_Muslim_bastion.pdf', 'ext': '.ocr2.txt', 'ocr2': OCR2_ENGINES['ml'], 'pick': 'ocr-para', 'skeleton': True, 'fuzzy': True, 'num': None, 'ocr': True,
           'end': r'\]\s*\.?$', 'tail': r'\s*\[[^\[\]]*\]\s*\.?$', 'limit': 12},
    # add-on 0072-add269 (inv269's later queue): Luganda 1594 (pages of images): «N - ((Arabic))», «N - ((transliteration))»,
    # «Amakulu:» and the meaning in one bracket «( … )»; N the Arabic original's where Vision keeps it
    'lg': {'item': 1594, 'file': 'lg_hisn_muslim.pdf', 'ext': '.ocr2.txt', 'ocr2': OCR2_ENGINES['lg'], 'pick': 'ocr-para', 'skeleton': True, 'fuzzy': True, 'ocr': True,
           'num': r'^\W{0,3}([٠-٩\d]{1,3})\s*[-–]', 'start': r'^\((?!\()', 'balanced': '()', 'unwrapOuter': '()', 'limit': 40},
    # add-on 0072-add269: Vietnamese 193987, each meaning a footnote of its reading («1 Ý nghĩa: (…)»), read by two engines
    'vi': {'item': 193987, 'file': 'vi-hisn-almuslim.pdf', 'ext': '.ocr2.txt', 'ocr2': OCR2_ENGINES['vi'], 'pick': 'foot-meaning', 'skeleton': True, 'num': None, 'ocr': True,
           'footRef': r'[”"]\s*\((\d{1,2})\)', 'footNote': r'^%s\s*Ý\s*nghĩa\s*:', 'numPrefix': r'^\d{1,2}\s*Ý\s*nghĩa\s*:\s*', 'unwrapOuter': '()', 'by': 'MÁCH ZÊN (Abu Hisaan Ibnu Ysa), Văn phòng Al-Rabwah'},
    'zh': {'item': 2846954, 'file': 'risala_zh-hisnul_muslim.pdf', 'pick': 'quote-before', 'skeleton': True, 'sep': '', 'ratio': (0.15, 2.5), 'num': None, 'by': 'Message of The Two Holy Mosques'},
    'uz': {'item': 2809940, 'file': 'uz_Musulmonning_qorgoni.docx', 'pick': 'prefix:\\d{1,3}-\\d{1,3}\\.', 'num': r'^\s*(\d{1,3}) -'},
}

# Add-on 0072-add216 §1: the languages with the English interface whose Hisn al-Muslim IslamHouse has (items read 20
# November 2026). Each dhikr is taken by its Arabic and, where the edition numbers its adhkar as the Arabic original
# does, by its number too (add-on 0072-add178).
#   pick 'para-quote': the first paragraph after the block that is not the transliteration or a lead-in; one opening
#     with a quotation mark runs to the line that closes it; one without is taken only when it is the only paragraph
#     before the next Arabic block (no second paragraph that could be its continuation).
#   pick 'numbered-para': the paragraph that opens with the dhikr's number in the Arabic original («001.»), to the
#     book's reference line («-…») or a blank line; its number must be one of the entry's.
ADD216 = {
    # Afar 886880 (PDF): «N- <Arabic>» in presentation forms (read as letters by NFKC), its words partly out of order, so
    # only the adhkar whose Arabic still matches are taken; then «N= <meaning>» to a blank line; the block's number,
    # the meaning's and the Arabic original's must agree. The PDF's footnotes are glyph names (/uni0628.init…), never
    # taken. Words spaced by PDFKit where pypdf broke them («y i» → «yi»).
    'aa': {'kit': True, 'item': 886880, 'file': 'aa_hesn_Almoslem.pdf', 'pick': 'numbered-para', 'nfkc': True, 'skeleton': True,
           'num': r'^\s*(\d{1,3})\s*-', 'trnum': r'^(\d{1,3})\s*[=\-–]\s*(?=[A-Za-z])', 'blankEnds': True,
           'end': r'^\d{1,3}\s*[-–]\s*/|.*(uni0|ni0)', 'skip': r'^\d{1,3}\s*$'},
    # Iranun 2332 (DOC): «N- [Arabic]», then «N. “translation”»; the two numbers are the Arabic original's
    'ilp': {'item': 2332, 'file': 'ir_Hisnul_Muslim.doc', 'pick': 'para-quote', 'num': r'^\u200e?\s*(\d{1,3})\s*-', 'trnum': r'^\u200e?\s*(\d{1,3})\s*\.\s*', 'strict': True},
    # Circassian (Kabardian) 196561 (DOC): the Arabic in )…(, «И къеджэкIэр:» and the reading in (…), then «И мыхьэнэр:»
    # and the meaning in "…"; not numbered. Some readings are in "…" too: the meaning is the paragraph after its label
    # «И мыхьэнэр:» on a line of its own, and nothing else
    'kbd': {'item': 196561, 'file': 'ci_hisn_muslim.doc', 'pick': 'para-quote', 'num': None, 'skip': r'^\(', 'quoted': True, 'after': r'^И мыхьэнэр\s*:\s*$'},
    # Korean 2839838 (PDF): each Arabic line's words in visual order (read back to front), the Korean reading, then
    # «001. …» to «-<who recorded it>»; Korean lines join with nothing (the text layer keeps the space at a word's end)
    'ko': {'item': 2839838, 'file': 'ko-hisn-almuslim-in-korean.pdf', 'pick': 'numbered-para', 'rtlWords': True, 'skeleton': True, 'num': None,
           'trnum': r'^(\d{3})\.\s*', 'sep': '', 'skip': r'^페이지 \d+ / \d+\s*$', 'end': r'^-', 'ratio': (0.15, 4)},
    # Oromo 2819940 (DOCX): «N-(k) ((Arabic))», then the meaning, in “…” or a line alone
    'om': {'item': 2819940, 'file': 'or_Hisnul_muslim.docx', 'pick': 'para-quote', 'num': r'^\s*(\d{1,3})\s*-', 'strict': True},
}
LANGS.update(ADD216)

# Add-on 0072-add269 (Talal, 1 December 2026 02:37: «كل طبعات حصن المسلم بكل لغاتها»): the served languages' editions
# that had none (fetched with --items into MANIFEST-add269.json), and a second edition where a language has two. A key
# «xx#2» is a second edition of language xx (`lang`): its rows go to data/hisn-meanings-2/xx.json, only for the adhkar
# the first edition lacks (say-model.ts reads it after the first). Built alone: --add269.
# the books' source lines after a meaning (the collectors, as each edition writes them): left out, never the meaning
KY_REF = 'Абу Дауд|Тирмизи|Ахмад|Хааким|Муслим|Бухари|Насаи|Нисаи|Табараани|Ибн Хиббан|Ибн Мажжа|Ибн Мажа'
SI_REF = 'අබූ ?දාවූද්|අහ්මද්|තිර්මිදි|තිරිමිදි|ඉබ්නු මාජා|නසාඊ|අල්-ජාමිඋ|හාකිම්|බුහාරි|මුස්ලිම්'
RISALA = {'pick': 'pdf-para', 'kit': True, 'skeleton': True, 'open': OPEN, 'num': None, 'by': 'Message of The Two Holy Mosques'}
ADD269 = {
    # Kyrgyz 191619 (DOCX): «N- <Arabic>», the reading in Cyrillic in «», then «N. «meaning»»
    # (a reference after the meaning, «(Тирмизи, Ахмад, Хааким)», is the book's source line, not the meaning: left out)
    'ky': {'item': 191619, 'file': 'ky-hisn-almuslim.docx', 'pick': 'prefix:\\d{1,3}\\.\\s', 'num': r'^\s*(\d{1,3})\s*-',
           'tail': r'(?<=[”"»!?.])\s*\((?:%s|Бакара сүрөсү, \d+-аят)(?:[,.]\s*(?:%s))*\)\s*\.?$' % (KY_REF, KY_REF), 'rewrap': True},
    # Gujarati 2836845 (DOCX): «N- ((Arabic))», then «<N in Gujarati digits>- ((meaning))»
    'gu': {'item': 2836845, 'file': 'gu-hisn-almuslim.docx', 'pick': 'prefix:[૦-૯]{1,3}\\s*-', 'num': r'^\s*(\d{1,3})\s*-',
           'numPrefix': r'^[૦-૯]{1,3}\s*-\s*(\(\(\s*)?', 'tail': r'\s*\)\)\s*\.?\s*$'},
    # Sinhala 431306 (DOC): the Arabic, «N. <reading>», then «තේරුමඃ <meaning>» («meaning:»)
    'si': {'item': 431306, 'file': 'si_hesn_muslem.doc', 'pick': 'prefix:තේරුම', 'num': None, 'numPrefix': r'^තේරුම\s*ඃ?\s*:?\s*',
           'tail': r'\s*\((?:%s)(?:\s*,\s*(?:%s))*\)\s*\.?$' % (SI_REF, SI_REF), 'rewrap': True},
    # Albanian 354804 (DOCX): the Arabic, the reading, then «(meaning)»
    'sq': {'item': 354804, 'file': 'sq_mburoja_muslimanit.docx', 'pick': 'paren', 'num': None, 'outerParen': True},
    # Romanian 1097 (PDF with a text layer): the Arabic, «N. <reading>», then «N. „meaning”»
    'ro': {'kit': True, 'lex': 'ro', 'maxPara': 3, 'item': 1097, 'file': 'ro-fortareata-musulmanului.pdf', 'pick': 'pdf-para', 'skeleton': True,
           'numPrefix': r'^\d{1,3}\.\s*', 'openStarts': False, 'open': OPEN, 'num': None, 'mustEnd': r'”\s*\.?$', 'lead': r'^„\s*', 'tail': r'\s*”\s*\.?$'},
    # «Message of The Two Holy Mosques» editions (risala.prh.gov.sa) whose own script's layer is clean
    'nl': {**RISALA, 'lex': 'nl', 'item': 2846933, 'file': 'risala_nl-hisnul_muslim.pdf'},
    # Macedonian and Serbian: a meaning in „…“ carries the reading before it or a count or lead-in after it: only the
    # paragraphs without quotation marks or a reading's apostrophe are taken
    'mk': {**RISALA, 'lex': 'mk', 'item': 2846947, 'file': 'risala_mk_hisnulmusim.pdf', 'reject': r"[„“”\"]|\w['’]\w"},
    'tg': {**RISALA, 'lex': 'tg', 'item': 2846944, 'file': 'risala_tg-hisnul_muslim.pdf'},
    'sr': {**RISALA, 'lex': 'sr', 'item': 2846940, 'file': 'risala_sr_hisnulmuslim.pdf', 'reject': r"[„“”\"]|\w['’]\w"},
    'sq#2': {**RISALA, 'lang': 'sq', 'lex': 'sq', 'item': 2846932, 'file': 'risala_sq-hisnul_muslim.pdf'},
    # Russian 888254 (DOCX, «Дуа из Корана и Сунны»): the reading in "…", the Arabic, then «Перевод: <meaning>»
    # (a note after the meaning's closing quotation mark, «…Знающий!" ( Эти слова следует повторять трижды…»: not taken)
    'ru#2': {'lang': 'ru', 'item': 888254, 'file': 'ru_Dua_iz_korana_i_sunny.docx', 'pick': 'prefix:Перевод\\s*:', 'num': None, 'numPrefix': r'^Перевод\s*:\s*',
             'reject': r'["”»]\s*\S'},
    # (the Azerbaijani risala edition 2846520 was read and left out: its text layer splits words, «q ədər», «v ə»)
    'tr#2': {**RISALA, 'lang': 'tr', 'item': 2846936, 'file': 'risala_tr-hisnul_muslim.pdf'},
}
LANGS.update(ADD269)

# Talal, 1 December 2026 10:33 (relay/w1/go.md: «binwahaf.com نعم»; «السويدية islam.nu نعم»; .claude/skills/sources-terms):
# Hisn al-Muslim from its author's own site, binwahaf.com (the book 854 in each of its languages, one PDF each, staged in
# data/raw/staging-1.3/binwahaf/<lang>/ with MANIFEST-binwahaf.json, outside git), matched by the same rule as every
# edition here; and the Swedish edition of islam.nu (IslamHouse 2833377, MANIFEST-bw34.json). Built alone: --bw34.
# A binwahaf.com key «xx@bw» writes data/hisn-meanings-bw/xx.json, only for the adhkar no IslamHouse edition gives in the
# language (data/hisn-meanings, data/hisn-meanings-2): say-model.ts reads it after them. Which of the site's editions
# are here, and why the others are not, is in relay/w1/0072-review-queue/add269/binwahaf-catalog.md.
BW = {'stage': STAGE_BW, 'site': 'binwahaf.com', 'item': 854, 'pick': 'pdf-para', 'skeleton': True, 'open': OPEN, 'num': None}
# a meaning the page did not cut: it closes with its quotation mark or a stop, then at most its footnote's mark
BW_END = r'([.!?)]|[”"»])\s*[.,]?\s*(\(\d{1,2}\))?\s*[.,]?\s*$'
BW_QCLOSE = r'[”"ˮ»]\s*[.,]?\s*(\(\d{1,2}\))?\s*[.,]?\s*$'
# a footnote's mark inside a meaning, after a stop («…akşamlarız.(1) Senin…»)
BW_INMARK = r'(?<=[.!?,;:”"])\(\d{1,2}\)'
FOOTMARK = r'(?<=[^\W\d_])\d{1,3}(?=[\s.,;:!?”"»)]|$)|(?<=[.!?,;:”"»])\d{1,3}(?:\s+\d{1,3})*(?=\s|$)'
BW34 = {
    # the «Message of The Two Holy Mosques» layout: «N-(k) «Arabic»», then the reading and the meaning, each in “…”; N
    # the Arabic original's, checked; PDFKit's text (pypdf reads the Arabic runs out of order)
    'uz@bw': {**BW, 'lang': 'uz', 'file': 'binwahaf-hisn-uz.pdf', 'ext': '.kit.txt', 'maxPara': 3, 'num': r'^\s*(\d{1,3})\s*-\s*\(',
              # the reading in Cyrillic («Аллооҳумма, маа амсаа бий…»): its doubled vowels
              'translit': r'аа|оо|уу|ии|ээ|ъа|ъу|ъи',
              # each paragraph in “…” (closed by ” or ˮ, then its footnote's mark): a bracket at a line's end does not
              # close it, and a meaning the page cut (no closing mark) is not taken
              'open': '“"«', 'close': BW_QCLOSE, 'mustEnd': BW_QCLOSE, 'footMarks': BW_INMARK},
    'tr@bw': {**BW, 'lang': 'tr', 'file': 'binwahaf-hisn-tr.pdf', 'ext': '.kit.txt', 'lex': 'tr', 'num': r'^\s*(\d{1,3})\s*-\s*\(', 'open': '“"«', 'close': BW_QCLOSE, 'mustEnd': BW_QCLOSE, 'footMarks': BW_INMARK},
    'sq@bw': {**BW, 'lang': 'sq', 'file': 'binwahaf-hisn-sq.pdf', 'lex': 'sq', 'maxPara': 3},
    'id@bw': {**BW, 'lang': 'id', 'file': 'binwahaf-hisn-id.pdf', 'lex': 'id', 'numPrefix': r'^\d{1,3}\.\s*', 'openStarts': False},
    'bs@bw': {**BW, 'lang': 'bs', 'file': 'binwahaf-hisn-bs.pdf', 'lex': 'bs', 'nfkc': True, 'rtlWords': True},
    # Talal, 1 December 2026 21:01 («نعم»; decision 433): the English and French editions, credited to binwahaf.com (the
    # same files as IslamHouse 39062 and 1566). «N- «Arabic»» or «N-(k) «Arabic»» (N the Arabic original's, checked), the
    # reading in “…”, then the meaning, closed by its footnote's mark «(n)»; PDFKit's text (pypdf cannot open the files).
    # Only the adhkar the IslamHouse editions (risala) lack, as every binwahaf.com edition here.
    'en@bw': {**BW, 'lang': 'en', 'file': 'binwahaf-hisn-en.pdf', 'ext': '.kit.txt', 'lex': 'en', 'open': None, 'num': r'^\s*(\d{1,3})\s*-', 'fuzzy': True, 'numBack': 3,
              'mustEnd': r'\(\d{1,2}\)\s*\.?\s*$',
              # read row by row against our Arabic (the bwenfr-34 agent, 1 Dec 2026): the book's meaning says more
              'drop': {'5475': '«…is dearer to me than all that the sun rises upon»: the hadith round the dhikr',
                       '6211': 'as 5475',
                       'mq:adhan-1': '«Truly, You do not break promises»: إنك لا تخلف الميعاد, not in our dhikr',
                       'mq:condolence-0': '«So be patient and seek reward»: فلتصبر ولتحتسب, not in our dhikr',
                       'mq:travel-11': 'the book\'s Arabic and meaning without ساجدون',
                       'mq:waking-1': '«…the Most High, the Almighty. My Lord, forgive me»: العلي العظيم، رب اغفر لي, not in our dhikr'}},
    'fr@bw': {**BW, 'lang': 'fr', 'file': 'binwahaf-hisn-fr.pdf', 'ext': '.kit.txt', 'lex': 'fr', 'open': None, 'num': r'^\s*(\d{1,3})\s*-', 'fuzzy': True, 'numBack': 3,
              'mustEnd': r'\(\d{1,2}\)\s*\.?\s*$',
              'drop': {'mq:adhan-0': '«Moi aussi j\'atteste»: وأنا أشهد, our dhikr opens أشهد',
                       'mq:adhan-1': '«(Car Tu ne manques jamais à Ta promesse)»: not in our dhikr',
                       'mq:sleep-2': 'the hadith\'s instruction before the dhikr («Lorsque tu désires gagner ta couche…»)'},
              # scope-1.3.2 item 2.4 (decision 444's list): adhkar the rule above leaves out though the book has them, each
              # read by hand against our Arabic and the book's number (r132-hisn agent, 2 Dec 2026). `at`: a line that
              # stands once in the book, just before the dhikr's meaning (its number or its reading); `from`: the first
              # words of the meaning's first line after it; the meaning runs to the line closing with its footnote's mark,
              # a page's number and mark between left out (pinned() below). Two blocks with one Arabic (#97 and #216, #15
              # and #196) are told apart by the situation our entry is in; a «cat» entry with two blocks whose meanings
              # differ (5932, 66257) stays out, as the rule says.
              'pin': {'morning:3008': {'hisn': 77, 'at': '“Aṣbaḥnā wa aṣbaḥa l-mulku li-l-lāh, wa l-ḥamdu', 'from': '“Nous voilà au matin'},
                      'evening:3008': {'hisn': 77, 'at': '“Amsaynā wa amsā l-mulku li-l-lāh, wa l-ḥamdu', 'from': '“Nous voilà au soir'},
                      'evening:66086': {'hisn': 97, 'at': '97-(23) Réciter Trois fois (3) le soir:', 'from': 'Je me réfugie auprès des paroles parfaites'},
                      'mq:travel-7': {'hisn': 216, 'at': '216- «', 'from': 'Je me réfugie auprès des paroles parfaites'},
                      'mq:majlis-0': {'hisn': 196, 'at': '196- «', 'from': '“Gloire, pureté et louange à Toi'},
                      '65461': {'hisn': 57, 'at': '“Allāhumma innī ẓalamtu nafsī ẓulman kathīran', 'from': '“Ô Seigneur! Je me suis fait'}}},
    # islam.nu's Swedish edition (IslamHouse 2833377): «N.», the Arabic (its shadda printed as ه, matched on the
    # skeleton), the reading, then the meaning, a footnote's mark glued to its words
    'sv': {'item': 2833377, 'file': 'sv-hisnul-muslim.pdf', 'pick': 'pdf-para', 'kit': True, 'skeleton': True, 'lex': 'sv', 'num': None,
           'footMarks': FOOTMARK, 'by': 'islam.nu',
           # the reading, in Latin letters with â û î and ´ («A'ûthu bikalimâtil-lâhit-tâmmâti…»), set without a blank line
           # before the meaning at places: a paragraph with many such words is the reading (or both run together), not
           # taken; a meaning the page cut (no closing stop before its footnote marks) is not taken either
           'translit': r"[^\s]*[âûîÂÛÎ´][^\s]*", 'reject': r'^\S+\s+wa\s', 'mustEnd': r'[.!?”"\]\)]\s*\d{0,3}(\s+\d{1,3})*\s*$'},
}
# binwahaf.com's scanned editions (or with a broken text layer), read by two OCR engines line by line as add-on
# 0072-add269's (scripts/ingest/ocr-compare.py beside the book; a row enters only when every line of it is accepted)
BWOCR = {**BW, 'pick': 'ocr-para', 'ext': '.ocr2.txt', 'fuzzy': True, 'ocr': True}
BW34.update({
    # Khmer (160 pages, a legacy font in the text layer): «Arabic» [source], then «N-មានន័យថាៈ meaning» (N the Arabic
    # original's, proved), to the paragraph's last stop «។» before the next block
    'km@bw': {**BWOCR, 'lang': 'km', 'file': 'binwahaf-hisn-km-kh.pdf', 'ocr2': TESS.format('khm') + ' and Surya 0.4.15 (km), line by line',
              'start': r'^[០-៩\d]{1,3}\s*[-–]', 'trNum': r'^([០-៩\d]{1,3})\s*[-–]', 'numPrefix': r'^[០-៩\d]{1,3}\s*[-–]\s*(មានន័យថា\s*[:ៈ]?\s*)?',
              'end': r'។\s*$', 'limit': 30},
    # Malayalam (105 pages, another edition than IslamHouse 1083): the meaning after the Arabic to the source in [ ]
    'ml@bw': {**BWOCR, 'lang': 'ml', 'file': 'binwahaf-hisn-ml-in.pdf', 'ocr2': TESS.format('mal') + ' and Surya 0.4.15 (ml), line by line',
              'end': r'\]\s*\.?$', 'tail': r'\s*\[[^\[\]]*\]\s*\.?$', 'limit': 12},
    # Japanese (169 pages): «N-((Arabic))», the katakana reading, then «「meaning」»; N the Arabic original's
    'ja@bw': {**BWOCR, 'lang': 'ja', 'file': 'binwahaf-hisn-ja.pdf', 'ocr2': TESS.format('jpn') + ' and macOS Vision (ja-JP), line by line',
              'num': r'^\W{0,3}(\d{1,3})\s*-', 'start': r'^「', 'end': r'」\s*[。.]?\s*$', 'sep': '', 'ratio': (0.15, 2.5), 'limit': 20},
    # Hindi (209 pages, another edition than the risala one): «N - ((Arabic))», then «<N in Devanagari>. meaning
    # (source)»; N the Arabic original's, proved
    'hi@bw': {**BWOCR, 'lang': 'hi', 'file': 'binwahaf-hisn-hi.pdf', 'ocr2': TESS.format('hin') + ' and EasyOCR 1.7.2 (devanagari), line by line',
              'start': r'^[०-९\d]{1,3}\s*\.', 'trNum': r'^([०-९\d]{1,3})\s*\.', 'numPrefix': r'^[०-९\d]{1,3}\s*\.\s*',
              'end': r'[\d०-९]\s*\)\s*[।.]?\s*$', 'tail': r'\s*\([^()]*\)\s*[।.]?\s*$', 'limit': 20},
})
LANGS.update(BW34)
QOPEN, QCLOSE = '“"«', r'[”"»]\s*[.,;]?\s*(\(\s*\d{0,3}\s*\))?\s*$'


def para_quote(cfg, lines, b, blocks_start, limit=40):
    """Add-on 0072-add216 §1: the 'para-quote' and 'numbered-para' picks above. (line, text, number or None)."""
    after, j = [], b['end'] + 1
    while j < len(lines) and j not in blocks_start and len(after) < limit:
        l = lines[j].strip()
        if l and not PAGE.match(l) and not (cfg.get('skip') and re.match(cfg['skip'], l)):
            after.append((j, l, lines[j]))
        elif not l and cfg.get('blankEnds') and after:
            # a blank line closes the paragraph (marked so numbered-para stops there)
            after.append((j, '', ''))
        j += 1
    sep = cfg.get('sep', ' ')
    if cfg['pick'] == 'numbered-para':
        for k, (i, l, raw) in enumerate(after):
            m = re.match(cfg['trnum'], l)
            if not m:
                continue
            buf = [raw if sep == '' else l]
            for _, l2, raw2 in after[k + 1:]:
                if not l2 or re.match(cfg['end'], l2) or re.match(cfg['trnum'], l2):
                    break
                buf.append(raw2 if sep == '' else l2)
            return i, sep.join(buf).strip(), int(m.group(1))
        return None
    armed = not cfg.get('after')
    for k, (i, l, raw) in enumerate(after):
        if not armed:
            armed = bool(re.match(cfg['after'], l))
            continue
        if translit_score(l) >= 0.3 or (l.endswith(':') and len(l) < 60):
            continue
        num = None
        head = l
        if cfg.get('trnum'):
            m = re.match(cfg['trnum'], l)
            if not m:
                return None
            num = int(m.group(1))
            head = l[m.end():]
        if head[:1] in QOPEN:
            buf = [l]
            if not (re.search(QCLOSE, head) and len(head) > 2):
                for _, l2, _r in after[k + 1:]:
                    buf.append(l2)
                    if re.search(QCLOSE, l2):
                        break
                else:
                    return None
            return i, sep.join(buf), num
        if cfg.get('quoted'):
            return None
        if cfg.get('strict') and len(after) > k + 1:
            return None
        return i, l, num
    return None


def quote_before(lines, b, blocks):
    """add-on 0072-add178 §2: the Chinese «Message of The Two Holy Mosques» edition sets each dhikr's translation in
    “…” before its Arabic (inside the lead-in, «并念：“…”»), and the transliteration after it. The last whole “…”
    between the previous Arabic block and this one, a page's footnotes (from a blank line to the page mark), its
    number and the lone footnote marks left out; the lines joined with nothing (Chinese has no spaces)."""
    prev = max((x['end'] for x in blocks if x['end'] < b['start']), default=-1)
    keep, skip, start = [], False, None
    for j in range(prev + 1, b['start']):
        l = lines[j].strip()
        if PAGE.match(l):
            skip = False
            continue
        if skip:
            continue
        if not l:
            skip = True
            continue
        if PNUM.match(l):
            continue
        keep.append((j, l))
    text = ''.join(l for _, l in keep)
    # “…”, or 《…》 as the edition sets some (a book's title in 《》 is short, and the length check leaves it out)
    qs = [m for m in re.finditer(r'“([^“”]+)”|《([^《》]{6,})》', text)]
    if not qs:
        return None
    q = qs[-1]
    # the line the quotation opens on
    pos, at = 0, keep[0][0]
    for j, l in keep:
        if pos + len(l) > q.start():
            at = j
            break
        pos += len(l)
    return at, q.group(1) or q.group(2)


def ocr_para(cfg, lines, b, blocks_start, limit=40):
    """Add-on 0072-add269: the translation paragraph of an edition read by two OCR engines, where the page has no
    indent or blank line to tell paragraphs apart: after the block (and the transliteration), from the first line that
    matches cfg['start'] (default: any) to the first that matches cfg['end'] (taken) or cfg['stop'] (not taken), or the
    next Arabic block; a page's header, number or footnotes between its two halves are passed over (cfg['skip']; a
    footnote, cfg['foot'], is skipped to the page's end). A paragraph that never reaches its end is none."""
    j, idx, on, skip = b['end'] + 1, [], False, False
    # a line the two engines read differently is held back anyway; for the paragraph's bounds either reading counts, so
    # the dhikr still reaches the review queue
    hit = lambda rx, i, l: re.search(rx, l) or (i in ALT and re.search(rx, ALT[i].strip()))
    while j < len(lines) and j not in blocks_start and j <= b['end'] + limit:
        l = lines[j].strip(); i = j; j += 1
        if PAGE.match(l):
            skip = False
            continue
        if skip or not l or PNUM.match(l) or (cfg.get('skip') and re.match(cfg['skip'], l)):
            continue
        if cfg.get('foot') and re.match(cfg['foot'], l):
            if on:
                skip = True
            continue
        if not on:
            if cfg.get('start') and not hit(cfg['start'], i, l):
                continue
            # (Yoruba) the meaning is in lower case, the transliteration before it in capitals: by the accepted reading
            # or engine A's, never by B's alone
            letters = [c for c in l if c.isalpha()]
            if cfg.get('startLower') and (not letters or sum(c.islower() for c in letters) / len(letters) < cfg['startLower']):
                continue
            on = True
        elif cfg.get('stop') and hit(cfg['stop'], i, l):
            break
        idx.append(i)
        if cfg.get('balanced'):
            # (Luganda) the meaning is one bracket «( … )» with brackets inside it: it ends where they balance
            o, c = cfg['balanced']
            depth = sum(lines[x].count(o) - lines[x].count(c) for x in idx)
            if depth <= 0 and lines[idx[0]].strip().startswith(o) and hit(re.escape(c) + r'\s*\.?$', i, l):
                USED[idx[0]] = idx
                return idx[0], ' '.join(lines[x].strip() for x in idx)
            continue
        if cfg.get('end') and (hit(cfg['end'], i, l) or (cfg.get('endFn') and i in FN)):
            USED[idx[0]] = idx
            t = ' '.join(lines[x].strip() for x in idx)
            if cfg.get('cutAfter'):
                # the edition's closing mark ends the meaning; what follows it on the line is the hadith's source
                m = re.search(cfg['cutAfter'], t)
                t = t[:m.end()] if m else t
            return idx[0], t
    if idx and not cfg.get('end'):
        USED[idx[0]] = idx
        return idx[0], ' '.join(lines[x].strip() for x in idx)
    return None


def foot_meaning(cfg, lines, b, blocks_start, limit=40):
    """Add-on 0072-add269: the Vietnamese edition (193987) prints each dhikr's meaning as a footnote of its reading: the
    reading after the Arabic ends with the note's mark («…ri.”(1)»), and the page's note «1 Ý nghĩa: (…)» is the meaning.
    The first mark after the block (before the next Arabic block), then that page's note of the same number, its lines
    to the next note or the page's end. A note that only points elsewhere («Xem ý nghĩa ở Hadith số 71») is none."""
    j, page, k = b['end'] + 1, None, None
    while j < len(lines) and j not in blocks_start and j < b['end'] + limit:
        m = re.search(cfg['footRef'], lines[j])
        if m:
            k, page = m.group(1), page_of(lines, j)
            break
        j += 1
    if k is None:
        return None
    start = next((i for i, l in enumerate(lines) if re.match(r'^\f?\[\[page %d\]\]$' % page, l.strip())), None)
    if start is None:
        return None
    i = start + 1
    while i < len(lines) and not PAGE.match(lines[i].strip()):
        if re.match(cfg['footNote'] % k, lines[i].strip()):
            idx = [i]
            for i2 in range(i + 1, len(lines)):
                l2 = lines[i2].strip()
                if PAGE.match(l2) or re.match(r'^\d{1,2}\s+\S', l2) or i2 in blocks_start:
                    break
                idx.append(i2)
            USED[i] = idx
            return i, ' '.join(lines[x].strip() for x in idx)
        i += 1
    return None


def pick_translation(cfg, after):
    p = cfg['pick']
    if p == 'after-translit':
        for j, l in after:
            if translit_score(l) >= 0.3:
                continue
            if l.endswith(':') and len(l) < 60:
                continue
            return j, l
        return None
    if p == 'pdf-quote':
        return pdf_quote(after)
    if p == 'second':
        return after[1] if len(after) > 1 and re.match(r'^\d{1,3}\.\s', after[0][1]) else None
    if p == 'quoted':
        for j, l in after:
            if re.search(r'["“]', l[:40]) and not l.endswith(':'):
                return j, l
        return None
    if p == 'paren':
        for j, l in after:
            if l.startswith('('):
                return j, l
        return None
    if p.startswith('prefix:'):
        rx = re.compile(p[7:])
        for j, l in after:
            if rx.match(l):
                return j, l
        return None
    raise ValueError(p)


INTRUSION = re.compile(r'(?i)\b(n°|№|с\.\s*\d|p\.\s*\d|vol\.|rapporté par|рассказал|передал|хадис)\b|\d+/\d+')


def arabic_original():
    """The Arabic original (item 2522): each numbered dhikr's words, «N-(k) ((...))»."""
    lines = open(os.path.join(STAGE, 'ar', 'ar_Hisn_Almuslim.docx.txt')).read().split('\n')
    out, cur = {}, None
    for l in lines:
        m = re.match(r'^\s*(\d+)\s*-\s*(\(\d+\))?\s*(.*)$', l)
        if m and int(m.group(1)) <= 267 and (cur is None or int(m.group(1)) == cur + 1):
            cur = int(m.group(1)); out[cur] = m.group(3)
            if m.group(2):
                # add-on 0072-add269: «N-(k)», the dhikr's place in its chapter, to prove an edition numbers as this one
                AR_K[cur] = int(m.group(2).strip('()'))
            continue
        if re.match(r'^\s*\d+\s*ـ', l):
            cur = None if cur is None else cur
            continue
        if cur is not None and l.strip():
            out[cur] += ' ' + l
    words = {}
    for k, t in out.items():
        parts = re.findall(r'\(\((.*?)\)\)', t, re.S)
        words[k] = norm(' '.join(parts) if parts else t)
    return words


AR_MAP = {}
AR_K = {}


KIT = {}


def pinned(lang, cfg, have):
    """The adhkar a config pins by hand (`pin`): the meaning's lines from `from` (the first such line after the one line
    that starts with `at`) to the line that closes with its footnote's mark, joined with spaces; a page's mark and its
    number between are left out, and a footnote met before the close holds the dhikr out (never shown in part). Then
    the book's own marks are taken off as for every row (strip_wrap)."""
    lines = [l.rstrip('\n') for l in open(os.path.join(stage_of(cfg), lang, cfg['file'] + cfg.get('ext', '.txt')))]
    out = {}
    for key, p in cfg.get('pin', {}).items():
        if key in have:
            continue
        ats = [i for i, l in enumerate(lines) if l.strip().startswith(p['at'])]
        assert len(ats) == 1, (key, 'at', len(ats))
        start = next((i for i in range(ats[0] + 1, min(len(lines), ats[0] + 25)) if lines[i].strip().startswith(p['from'])), None)
        assert start is not None, (key, 'from')
        buf = []
        for i in range(start, min(len(lines), start + 40)):
            l = lines[i].strip()
            if PAGE.match(l) or re.fullmatch(r'\d{1,3}', l):
                continue
            assert not FOOT.match(l), (key, 'footnote before the close', i + 1)
            buf.append(l)
            if re.search(cfg['mustEnd'], l):
                break
        else:
            raise AssertionError((key, 'no close'))
        text = re.sub(r'(\w)- (\w)', r'\1-\2', ' '.join(buf))
        out[key] = {'text': strip_wrap(text), 'hisn': p['hisn'], 'line': start + 1, 'arLine': ats[0] + 1, 'page': page_of(lines, start)}
    return out


def respace(path, text):
    """The same letters with PDFKit's spacing (scripts/ingest/pdfkit-text.swift, <file>.kit.txt beside the book): a
    word pypdf broke («My L ord») is whole again. Only where the paragraph's letters, spaces and line breaks taken away,
    are a run of the PDFKit text letter for letter; otherwise the text stays as pypdf gave it."""
    kp = path + '.kit.txt'
    if not os.path.exists(kp):
        return text
    if kp not in KIT:
        kit = open(kp).read()
        idx = [i for i, c in enumerate(kit) if not c.isspace()]
        KIT[kp] = (kit, idx, ''.join(kit[i] for i in idx))
    kit, idx, flat = KIT[kp]
    key = re.sub(r'\s+', '', text)
    pos = flat.find(key) if key else -1
    if pos < 0:
        return text
    out = re.sub(r'\s+', ' ', kit[idx[pos]:idx[pos + len(key) - 1] + 1])
    return out if re.sub(r'\s+', '', out) == key else text


LABEL = re.compile(r'^["“]?(Tafsiri|Yaani|Maana|ትርጉም)\s*[:፡,]\s*')


def clean(cfg, raw):
    """strip_wrap, and for add-on 0072-add177's editions: the edition's own numbering before the paragraph, its
    «Translation:» / «Meaning:» label (Swahili «Tafsiri:», «Yaani:», Amharic «ትርጉም፡»), a footnote mark glued to its
    last word (the text ends before it), and an opening mark the paragraph never closes. Layout, not wording."""
    t = raw.strip()
    if cfg.get('numPrefix'):
        t = re.sub(cfg['numPrefix'], '', t).strip()
    for _ in range(2):
        if cfg['pick'] == 'pdf-para':
            t = LABEL.sub('', t)
            t = re.sub(r'\s*\(\d{1,2}\)\s*\.?$', '', t)
            t = re.sub(r'(?<=[^\d\s(])\d{1,2}\s*\.?$', '', t).strip()
            t = re.sub(r'(?<=[»”"\)\.!?])\s*\d{1,2}["”»]?\s*\.?$', '', t).strip()
        t = strip_wrap(t)
        for a, z in (('«', '»'), ('“', '”'), ('(', ')'), ('「', '」'), ('<', '>'), ('{', '}')):
            if t.startswith(a) and z not in t:
                t = t[1:].strip()
            if t.endswith(z) and a not in t:
                t = t[:-1].strip()
        if cfg['pick'] == 'pdf-para':
            t = re.sub(r'^<>\s*|\s*>>\s*\.?$', '', t).strip()
        if cfg.get('ocr'):
            # a footnote mark OCR read as «?», «*», «!» or «%» after the closing quotation mark
            t = re.sub(r'(?<=[»”"])\s*[?*\'!%$#&¹²³\d]+\s*$', '', t).strip()
            t = re.sub(r'(?<=[।.!])\s*[?*\'%$#&¹²³]+\s*$', '', t).strip()
        if cfg.get('ocr2') and t.startswith("''") and t.count("''") == 1:
            # (Tamil) «''…''»: the closing pair was taken with the footnote mark after the full stop; the opening pair off too
            t = t[2:].strip()
        if cfg.get('unwrapOuter'):
            # (Luganda) the meaning's own bracket round the whole of it, with brackets inside: the outer pair only
            o, c = cfg['unwrapOuter']
            m2 = re.fullmatch(re.escape(o) + r'(.*)' + re.escape(c) + r'\s*\.?', t, re.S)
            if m2 and t.count(o) == t.count(c):
                t = m2.group(1).strip()
        # a paragraph the edition sets in brackets or quotation marks as a whole, with the full stop after them
        m = re.fullmatch(r'[(«“"]([^()«»“”"]*)[)»”"]+\s*[.,]?', t)
        if m:
            t = m.group(1).strip()
        if t[:1] == '"' and t.count('"') == 1:
            t = t[1:].strip()
        if t[-1:] == '"' and t.count('"') == 1:
            t = t[:-1].strip()
    # (Sinhala, decision 418) the edition's text layer writes the rakaransaya and yansaya as consonant + ZWJ + al-lakuna
    # + ZWJ + ra/ya; Unicode's form is consonant + al-lakuna + ZWJ + ra/ya. The first ZWJ breaks the shaping in WebKit and
    # Chromium («ප ාණය») while the page prints the conjunct: the stray ZWJ before the al-lakuna goes. Encoding, not wording.
    t = re.sub('([ක-ෆ])‍(්)', r'\1\2', t)
    return t


def ocr_numbered(lang, cfg, E, dump=False):
    """add-on 0072-add178 §2, decision 132: an edition whose Arabic is in the text layer only as glyph names (German
    247027, «/fnnoon/kasrah2/inmeem»), numbered as the Arabic original. Its Arabic is read from macOS Vision's OCR of
    the pages (<file>.ocr.txt, scripts/ingest/vision-ocr.swift, ar-SA): «55- (…))», each numbered block to the
    transliteration «((…))» or the translation «(55)». A dhikr is taken when its number in the Arabic original
    (AR_MAP) has an OCR'd block that matches it (exact or skeleton). The translation is the text layer's paragraph that
    opens with «(55)» (or «(55)-k»), to its closing quotation mark, with PDFKit's word spacing; only the number,
    the quotation marks and the footnote marks are left out."""
    ocr = open(os.path.join(STAGE, lang, cfg['file'] + '.ocr.txt')).read().split('\n')
    ar, cur = {}, None
    for l in ocr:
        t = l.strip()
        m = re.match(r'^(\d{1,3})\s*-\s*(.*)$', t)
        if m and re.search(r'[ء-ي]', m.group(2)):
            cur = int(m.group(1)); ar[cur] = m.group(2); continue
        if cur is not None and re.search(r'[ء-ي]', t) and len(re.findall(r'[A-Za-z]', t)) < 3:
            ar[cur] += ' ' + t; continue
        cur = None
    nb = {n: {'n': norm(t), 's': skel(norm(t))} for n, t in ar.items()}
    lines = open(os.path.join(STAGE, lang, cfg['file'] + '.txt')).read().split('\n')
    starts = {}
    for i, l in enumerate(lines):
        m = re.match(r'^\s*\((\d{1,3})\)(-\d{1,2})?\s*["“„]', l)
        if m:
            starts.setdefault(int(m.group(1)), i)
    rows, misses = {}, Counter()
    for e in E:
        nums = AR_MAP.get(e['key'])
        if not nums:
            misses['not in the Arabic original'] += 1
            continue
        en = norm(e['ar'])
        ok = [n for n in nums if n in nb and (matches(en, nb[n]) or skel_matches(en, nb[n]))]
        if len(ok) != 1:
            misses['no OCR block of that number matches' if not ok else 'more than one block'] += 1
            continue
        n = ok[0]
        if n not in starts:
            misses['no translation paragraph'] += 1
            continue
        i, buf = starts[n], []
        for l in lines[i:i + 30]:
            if PAGE.match(l.strip()) or not l.strip() or '/righttoleftspace' in l:
                break
            buf.append(l.strip())
            if re.search(r'["“”]\s*\d{0,2}\s*\.?\s*$', l.strip()) and len(buf) > (1 if l.strip().count('"') < 2 else 0):
                break
        raw = ' '.join(buf)
        t = re.sub(r'^\(\d{1,3}\)(-\d{1,2})?\s*', '', raw).strip()
        t = re.sub(r'["“”]\s*\d{0,2}\s*\.?\s*$', '', t).strip()
        t = re.sub(r'^["“„]', '', t).strip()
        t = respace(os.path.join(STAGE, lang, cfg['file']), t)
        # a footnote mark inside the paragraph («eingetreten, 1 und»): a page's mark, not wording
        t = re.sub(r'(?<=[,;.]) \d (?=\w)', ' ', t)
        ratio = len(t) / max(1, len(e['ar']))
        if not 0.4 <= ratio <= 5:
            misses['not the translation (length)'] += 1
            continue
        # the text layer loses words where its Arabic glyph names run into a line («Ich bitte Allah gewaltigen
        # Thrones»): taken only where it says what the OCR of the same page reads, letter for letter but for OCR's slips
        oi = next((k for k, l in enumerate(ocr) if re.match(r'^\(%d\)(-\d{1,2})?\s*["“„]' % n, l.strip())), None)
        if oi is None:
            misses['no OCR of the translation to check it'] += 1
            continue
        ob = []
        for l in ocr[oi:oi + 30]:
            if l.startswith('[[page') or (ob and re.match(r'^\d{1,3}\s*-', l.strip())):
                break
            ob.append(l.strip())
            if re.search(r'["“”]\s*\(?[^"“”]{0,20}\)?\s*\d{0,2}\s*\.?\s*$', l.strip()) and len(ob) > 1:
                break
        a_ = re.sub(r'[^\w]', '', t.lower()); b_ = re.sub(r'[^\w]', '', re.sub(r'^\(\d{1,3}\)(-\d{1,2})?', '', ' '.join(ob)).lower())
        import difflib
        if not a_ or difflib.SequenceMatcher(None, a_, b_[:len(a_) + 20], autojunk=False).ratio() < 0.9:
            misses['the text layer differs from the page (OCR)'] += 1
            if dump:
                print('  DIFFERS', e['key'], n, t[:120], '|', ' '.join(ob)[:120])
            continue
        rows[e['key']] = {'text': t, 'hisn': n, 'line': i + 1, 'arLine': i + 1}
        if dump:
            print(f"== {e['key']} n={n}\n   AR: {e['ar'][:80]}\n   OCR: {ar[n][:80]}\n   TR: {t[:220]}")
    return rows, misses


def fuzzy_cover(en, bn):
    """How much of the entry's letters, and of the block's, one alignment covers (difflib, no junk heuristic)."""
    import difflib
    sm = difflib.SequenceMatcher(None, en, bn, autojunk=False)
    m = sum(x.size for x in sm.get_matching_blocks())
    return m / max(1, len(en)), m / max(1, len(bn))


def fuzzy_hits(en, blocks, others, need=0.92, block_need=0.7, margin=0.03):
    """Add-on 0072-add269: an Arabic block read by OCR (Vision) where a letter or two went wrong, so neither the exact
    nor the skeleton containment holds. The block is the entry's only where the alignment covers at least 92% of the
    entry's letters and 70% of the block's (its number, «رواه مسلم» and the like are the rest), and no other entry with
    other words (the morning twin of an evening dhikr, أصبحنا / أمسينا) comes within three points of it on that block.
    Proof by the text itself, its OCR slips allowed for; and where the edition numbers as the Arabic original, the number
    must agree too (arNum / trNum)."""
    if len(en) < 12:
        return []
    out = []
    for b in blocks:
        bn = b['n']
        if not bn or len(bn) < 0.5 * len(en):
            continue
        fe, fb = fuzzy_cover(en, bn)
        if fe < need or fb < block_need:
            continue
        if any(c[0] >= fe - margin and c[1] >= block_need for c in (fuzzy_cover(o, bn) for o in others if o != en and abs(len(o) - len(en)) < 0.3 * len(en))):
            continue
        out.append(b)
    return out


def page_of(lines, j):
    for k in range(j, -1, -1):
        m = re.match(r'^\f?\[\[page (\d+)\]\]$', lines[k].strip())
        if m:
            return int(m.group(1))
    return None


def build(lang, cfg, E, dump=False):
    if cfg.get('pick') == 'ocr-numbered':
        return ocr_numbered(lang, cfg, E, dump)
    src = os.path.join(stage_of(cfg), lang, cfg['file'] + cfg.get('ext', '.txt'))
    conf = json.load(open(os.path.join(stage_of(cfg), lang, cfg['file'] + '.ocrm.conf.json'))) if cfg.get('ext') == '.ocrm.txt' else None
    # add-on 0072-add269: two OCR engines line by line (scripts/ingest/ocr-compare.py); each line's status beside the text
    ocr2 = json.load(open(os.path.join(stage_of(cfg), lang, cfg['file'] + '.ocr2.json'))) if cfg.get('ocr2') else None
    ALT.clear(); FN.clear()
    if ocr2:
        FN.update(i for i, m in enumerate(ocr2) if m and m.get('fn'))
        ALT.update({i: m['b'] for i, m in enumerate(ocr2) if m and m.get('status') == 'diff' and m.get('b')})
    USED.clear()
    lines = open(src).read().split('\n')
    if cfg.get('nfkc'):
        # add-on 0072-add216 §1: Arabic in presentation forms (ﻟﺒﺲ): the same letters by NFKC
        lines = [unicodedata.normalize('NFKC', l) if AR.search(unicodedata.normalize('NFKC', l)) else l for l in lines]
    if cfg.get('rtlWords'):
        # add-on 0072-add216 §1: a text layer that writes each Arabic line's words in visual order (right to left
        # read as left to right): the words of the line back in their order, the letters of each word untouched
        lines = [' '.join(reversed(l.split())) if is_arabic_line(l) else l for l in lines]
    if cfg.get('reverse'):
        # the Swahili edition's text layer writes each Arabic line backwards (visual order): read it the right way
        lines = [l[::-1] if is_arabic_line(l) else l for l in lines]
    blocks = blocks_of(lines, cfg.get('harakat', False), cfg.get('join', True))
    for b in blocks:
        b['s'] = skel(b['n'])
    starts = {i for b in blocks for i in range(b['start'], b['end'] + 1)}
    rows, misses = {}, Counter()
    # add-on 0072-add269: the other entries' Arabic, to keep a fuzzy match from taking a twin's block
    others = sorted({norm(x['ar']) for x in E})
    for e in E:
        en = norm(e['ar'])
        hits = [b for b in blocks if matches(en, b)]
        how = 'n'
        if not hits and cfg.get('skeleton'):
            hits = [b for b in blocks if skel_matches(en, b)]
            how = 's'
        if not hits and cfg.get('fuzzy'):
            hits = fuzzy_hits(en, blocks, others)
            how = 'n'
        if not hits:
            misses['no Arabic block'] += 1
            continue
        if ocr2 is not None:
            # the places of the lines after each matched block, to the next block (scripts/ingest/ocr-regions.py: engine B
            # reads those bands), whether or not engine A's reading lets the paragraph be found
            for hb in hits:
                for i in range(hb['end'] + 1, min(len(lines), hb['end'] + 1 + cfg.get('limit', 40))):
                    if i in starts:
                        break
                    if i < len(ocr2) and ocr2[i] and 'box' in ocr2[i]:
                        REGIONS.setdefault(ocr2[i]['page'], []).append(ocr2[i]['box'])
        got = []
        for b in hits:
            if cfg['pick'] == 'pdf-para':
                t = pdf_para(cfg, lines, b, starts, cfg.get('limit', 40))
            elif cfg['pick'] in ('para-quote', 'numbered-para'):
                t = para_quote(cfg, lines, b, starts, cfg.get('limit', 40))
            elif cfg['pick'] == 'ocr-para':
                t = ocr_para(cfg, lines, b, starts, cfg.get('limit', 40))
            elif cfg['pick'] == 'foot-meaning':
                t = foot_meaning(cfg, lines, b, starts)
            elif cfg['pick'] == 'quote-before':
                t = quote_before(lines, b, blocks)
            else:
                t = pick_translation(cfg, following(lines, b, starts, limit=cfg.get('limit', 12)))
            got.append((b, t))
        texts = {clean(cfg, t[1]) if t else None for _, t in got}
        if None in texts:
            misses['no translation paragraph'] += 1
            if dump:
                print('  NOPARA', e['key'], [b['start'] + 1 for b, _ in got])
            continue
        if len(texts) > 1 or len({b[how] for b, _ in got}) > 1:
            misses['more than one block'] += 1
            if dump:
                print('  AMBIG', e['key'], [(b['start'], t[0]) for b, t in got])
            continue
        b, tt = got[0]
        j, raw = tt[0], tt[1]
        tr_n = tt[2] if len(tt) > 2 else None
        text = clean(cfg, raw)
        if conf is not None:
            # decision 134: OCR by tesseract.js; a translation any of whose lines it was not sure of (a word ending in a letter
    # under 50, or the line's mean under 85) is left out
            idx = USED.get(j, [j])
            cs = [conf[i] for i in idx if i < len(conf) and conf[i]]
            if not cs or any(c[0] < 50 or c[1] < 85 for c in cs):
                misses['OCR not sure of a line'] += 1
                if dump:
                    print('  UNSURE', e['key'], [c for c in cs], raw[:120])
                continue
        n_proved = None
        if ocr2 is not None and (cfg.get('arNum') or cfg.get('trNum')) and e['key'] in AR_MAP:
            # add-on 0072-add269: an edition that numbers its adhkar as the Arabic original (item 2522, «N-(k)»): the
            # dhikr is proved by its number too — read from the PDF's text layer beside the Arabic (arNum), or from the
            # translation's own opening (trNum) — N must be one of the entry's numbers in the original, and k (where
            # printed) its place in the chapter there. While the opening line waits on the review, N from either engine
            # queues it; once the line is accepted, N and k are checked on the accepted reading. (An entry the original
            # holds only as part of a longer dhikr has no number of its own: its Arabic match is the proof, as in the
            # editions that do not number.)
            nk, final = None, True
            if cfg.get('arNum'):
                nk = next((ocr2[i]['num'] for i in range(b['start'], b['end'] + 1) if ocr2[i] and ocr2[i].get('num')), None)
            else:
                first = ocr2[j] if j < len(ocr2) and ocr2[j] and 'status' in ocr2[j] else None
                final = bool(first) and first['status'] in ('ok', 'verdict')
                m = re.match(cfg['trNum'], raw.strip()) or (j in ALT and re.match(cfg['trNum'], ALT[j].strip()))
                if not m and not final and j in ALT:
                    m = re.match(cfg['trNum'], ALT[j].strip())
                if m:
                    nk = [int(m.group(1)), int(m.group(2)) if m.lastindex and m.lastindex > 1 and m.group(2) else None]
            ok_n = bool(nk) and nk[0] in AR_MAP[e['key']]
            if ok_n and final and nk[1] is not None:
                ok_n = AR_K.get(nk[0]) == nk[1]
            if not ok_n:
                misses['number not proved against the Arabic original'] += 1
                if dump:
                    print('  NUMBER', e['key'], nk, sorted(AR_MAP.get(e['key'], ())))
                continue
            n_proved = nk[0]
        if ocr2 is not None:
            # add-on 0072-add269: a translation enters only when every one of its lines is accepted — both engines read
            # it the same, or an independent review against the page chose one engine's reading; any other line holds
            # the whole dhikr back, and its lines go to the review queue
            idx = USED.get(j, [j])
            st = [ocr2[i] for i in idx if i < len(ocr2) and ocr2[i] and 'status' in ocr2[i]]
            waiting = [x for x in st if x['status'] not in ('ok', 'verdict')]
            if not st or waiting:
                misses['OCR lines waiting on review' if st else 'no OCR line'] += 1
                if st:
                    PENDING.setdefault(lang, {})[e['key']] = {'lines': [x['id'] for x in st], 'waiting': [x['id'] for x in waiting],
                                                              'page': st[0]['page'], 'hisn': sorted(AR_MAP.get(e['key'], []))}
                if dump:
                    print('  WAITING', e['key'], [x['id'] for x in waiting])
                continue
            ACCEPTED.setdefault(lang, {})[e['key']] = [x['id'] for x in st]
        # the paragraph as read (before the edition's own wrapping marks are taken off, after its reference tail): a
        # paragraph that closes «…”।» or «… [source]» is whole
        whole = re.sub(cfg['tail'], '', raw.strip()).strip() if cfg.get('tail') else raw.strip()
        if (conf is not None or ocr2 is not None) and not cfg.get('balanced') and not re.search(r'[.!?।॥»”"\)。」]$', text) and not re.search(r'[.!?।॥»”"\)。」]$', whole):
            # an OCR'd translation that stops mid-sentence (a line or a page lost): left out
            misses['OCR text ends mid-sentence'] += 1
            if dump:
                print('  MIDSENT', e['key'], text[-80:])
            continue
        if cfg.get('kit'):
            text = respace(os.path.join(stage_of(cfg), lang, cfg['file']), text)
            # a hyphen at a line's end is the word's own («kesalahan-kesalahanku»): the line break is not a space
            text = re.sub(r'(\w)- (\w)', r'\1-\2', text)
        if cfg.get('sep') == '':
            # Japanese has no spaces between words: a line break is none, and the paragraph's 「」 are its quotation
            text = re.sub(r'\s+(?=[\u3000-\u9fff\uff00-\uffef①-⑳])|(?<=[\u3000-\u9fff\uff00-\uffef①-⑳])\s+', '', text)
            m = re.fullmatch(r'「([^「」]*)」', text)
            text = (m.group(1) if m else text).strip()
        if cfg.get('footMarks'):
            # the edition's footnote marks glued to a word inside the paragraph («från Dig81. Jag»): layout, not wording
            text = re.sub(cfg['footMarks'], '', text).strip()
        if cfg.get('translit') and len(re.findall(cfg['translit'], text)) >= 0.15 * max(1, len(text.split())):
            # a transliteration in the language's own letters («Аллооҳумма, маа амсаа…»): not the meaning
            misses['not the translation (length or transliteration)'] += 1
            continue
        if len(text) < 3:
            misses['empty'] += 1
            continue
        n = None
        if tr_n is not None:
            # the translation's own number (add-on 0072-add216 §1): the Arabic original's
            n = tr_n
            if e['key'] in AR_MAP and n not in AR_MAP[e['key']]:
                misses['number differs from the Arabic original'] += 1
                continue
        if cfg.get('num'):
            m = re.match(cfg['num'], lines[b['start']].strip())
            if not m and cfg.get('numBack'):
                # (binwahaf.com's en and fr) the number on a heading line just before the Arabic («77-(3) In the
                # morning, recite…»): the nearest «N-» line within numBack lines, no other Arabic block between
                for i_ in range(b['start'] - 1, max(-1, b['start'] - 1 - cfg['numBack']), -1):
                    if i_ in starts:
                        break
                    m = re.match(cfg['num'], lines[i_].strip())
                    if m:
                        break
            if tr_n is not None and (not m or int(m.group(1)) != tr_n):
                # add-on 0072-add216 §1: the block's number and the meaning's are one
                misses['number differs from the Arabic original'] += 1
                continue
            n = int(m.group(1)) if m else None
            if n is not None and e['key'] in AR_MAP and n not in AR_MAP[e['key']]:
                misses['number differs from the Arabic original'] += 1
                continue
        if n is None and n_proved:
            n = n_proved
        if cfg.get('reject') and re.search(cfg['reject'], text):
            # add-on 0072-add269: a paragraph whose layout this edition does not hold to one rule (a reading run into the
            # meaning, a count or a lead-in after its closing quotation mark): not taken
            misses['layout not sure'] += 1
            continue
        if cfg.get('mustEnd') and not re.search(cfg['mustEnd'], raw.strip()):
            # add-on 0072-add269: an edition that closes each meaning with its quotation mark: one without it was cut
            # (a page or a paragraph lost), never shown in part
            misses['ends mid-sentence'] += 1
            continue
        if e['key'] in cfg.get('drop', {}):
            # (binwahaf.com's en and fr, Talal 1 Dec 2026 21:01) read row by row against our Arabic: a meaning that says
            # more than our dhikr (the book's longer wording, or the hadith's words round it) is not this dhikr's
            misses['the meaning is a longer text than our dhikr (review)'] += 1
            continue
        if cfg.get('lead'):
            # add-on 0072-add269: the opening quotation mark of a meaning whose closing one the tail takes («„…”»)
            text = re.sub(cfg['lead'], '', text).strip()
        if cfg.get('tail'):
            text = re.sub(cfg['tail'], '', text).strip()
            if cfg.get('rewrap'):
                # add-on 0072-add269: the quotation marks round the meaning, once the reference after them is out
                text = strip_wrap(text)
        if cfg.get('outerParen') and text[:1] == '(':
            # add-on 0072-add269: the brackets the edition sets round the whole meaning, when the first one closes at its
            # end (a meaning with brackets inside it, «(… rrizk (furnizim) …)»)
            depth, end = 0, None
            for i_, ch in enumerate(text):
                depth += ch == '('
                depth -= ch == ')'
                if depth == 0:
                    end = i_; break
            if end is not None and text[end + 1:].strip() in ('', '.'):
                text = text[1:end].strip()
        # a transliteration taken for the translation, or a paragraph far longer or shorter than the dhikr (another
        # dhikr's): not taken
        ratio = len(text) / max(1, len(e['ar']))
        lo, hi = cfg.get('ratio', (0.4, 5))
        if (cfg['pick'] in ('after-translit', 'second', 'quoted', 'pdf-quote', 'pdf-para', 'ocr-para', 'foot-meaning') and translit_score(text) >= 0.3) or not lo <= ratio <= hi:
            misses['not the translation (length or transliteration)'] += 1
            if dump:
                print('  REJECT', e['key'], round(ratio, 1), text[:160])
            continue
        # a PDF's footnote or reference run into the paragraph: not taken
        if INTRUSION.search(text) or (cfg['file'].endswith('.pdf') and re.search(r'\d{2,}', text)):
            misses['a reference inside the paragraph'] += 1
            if dump:
                print('  INTRUSION', e['key'], text[:200])
            continue
        rows[e['key']] = {'text': text, 'hisn': n, 'line': j + 1, 'arLine': b['start'] + 1, 'page': page_of(lines, j)}
        if dump:
            print(f"== {e['key']} [{e['where']}] block {b['start'] + 1}–{b['end'] + 1} n={n} → line {j + 1}")
            print('   AR:', e['ar'][:90])
            print('   BK:', lines[b['start']][:90])
            print('   TR:', text[:260])
    return rows, misses


if __name__ == '__main__':
    E = entries()
    W = arabic_original()
    for e in E:
        en = norm(e['ar'])
        ns = {k for k, w in W.items() if len(en) >= 6 and ((en in w and len(en) / len(w) >= 0.75) or (w in en and len(w) / len(en) >= 0.8))}
        if ns:
            AR_MAP[e['key']] = ns
    dump = sys.argv[sys.argv.index('--dump') + 1] if '--dump' in sys.argv else None
    only = set(sys.argv[sys.argv.index('--only') + 1].split(',')) if '--only' in sys.argv else None
    # add-on 0072-add269: the editions read by two OCR engines, built alone (the other languages' files and reports stay
    # as they are); --ocr2 hi,bn builds those of them only
    OCR2 = '--ocr2' in sys.argv
    if OCR2:
        nxt = sys.argv[sys.argv.index('--ocr2') + 1] if sys.argv.index('--ocr2') + 1 < len(sys.argv) else ''
        ocr2_only = set(nxt.split(',')) if nxt and not nxt.startswith('--') else None
    # add-on 0072-add269: its editions alone, their report apart
    is269 = '--add269' in sys.argv
    if is269:
        only = set(ADD269) if only is None else only
    isBW = '--bw34' in sys.argv
    if isBW:
        only = set(BW34) if only is None else only
    manifest = json.load(open(os.path.join(STAGE, 'MANIFEST.json')))
    items = {(i['lang'], i['id']): dict(i, fetched=manifest['fetched']) for i in manifest['items']}
    # add-on 0072-add216 §1: the items fetched with --items into their own manifest
    m216 = os.path.join(STAGE, 'MANIFEST-add216.json')
    if os.path.exists(m216):
        m2 = json.load(open(m216))
        items.update({(i['lang'], i['id']): dict(i, fetched=m2['fetched']) for i in m2['items']})
    # add-on 0072-add269: an item of inv269's later queue, its IslamHouse record beside its file (item-<id>.json)
    m269 = os.path.join(STAGE, 'MANIFEST-add269.json')
    if os.path.exists(m269):
        m3 = json.load(open(m269))
        items.update({(i['lang'], i['id']): dict(i, fetched=m3['fetched']) for i in m3['items']})
    # Talal, 1 December 2026 10:33: islam.nu's Swedish edition (IslamHouse) and binwahaf.com's editions
    mbw = os.path.join(STAGE, 'MANIFEST-bw34.json')
    if os.path.exists(mbw):
        m4 = json.load(open(mbw))
        items.update({(i['lang'], i['id']): dict(i, fetched=m4['fetched']) for i in m4['items']})
    msite = os.path.join(STAGE_BW, 'MANIFEST-binwahaf.json')
    BWITEMS = {}
    if os.path.exists(msite):
        m5 = json.load(open(msite))
        BWITEMS = {i['lang']: dict(i, fetched=m5['fetched']) for i in m5['items']}
    if only:
        manifest = m4 if isBW else m3 if is269 else m2
    report = {'built': manifest['fetched'], 'entries': len(E), 'langs': {}}
    for key, cfg in LANGS.items():
        # a second edition's key is «xx#2», its language `lang` (add-on 0072-add269)
        lang = cfg.get('lang', key)
        second = key != lang
        if dump and key != dump:
            continue
        if only is not None and key not in only:
            continue
        if OCR2 and (not cfg.get('ocr2') or cfg.get('noEngine') or (ocr2_only and lang not in ocr2_only)):
            continue
        if not OCR2 and not dump and cfg.get('ocr2'):
            # built with --ocr2, its report apart (add-on 0072-add269)
            continue
        if only is None and not dump and (key in ADD216 or key in ADD269 or key in BW34):
            # built with --only or --add269, its report apart
            continue
        rows, misses = build(lang, cfg, E, dump=bool(dump))
        bw = cfg.get('site') == 'binwahaf.com'
        if bw:
            # only the adhkar no IslamHouse edition gives in the language
            have = set()
            for d_ in ('data/hisn-meanings', 'data/hisn-meanings-2'):
                fp_ = os.path.join(ROOT, d_, f'{lang}.json')
                if os.path.exists(fp_):
                    have |= set(json.load(open(fp_))['rows'])
            rows = {k: v for k, v in rows.items() if k not in have}
            if cfg.get('pin'):
                # scope-1.3.2 item 2.4: the adhkar pinned by hand, where the rule above took none
                got = pinned(lang, cfg, have | set(rows))
                misses['pinned by hand (read against our Arabic)'] += len(got)
                rows.update(got)
        elif second:
            # only the adhkar the first edition lacks
            fp1 = os.path.join(ROOT, 'data/hisn-meanings', f'{lang}.json')
            first = json.load(open(fp1))['rows'] if os.path.exists(fp1) else {}
            rows = {k: v for k, v in rows.items() if k not in first}
        print(key, len(rows), 'of', len(E), dict(misses))
        if dump:
            continue
        OUTD = 'data/hisn-meanings-bw' if bw else 'data/hisn-meanings-2' if second else 'data/hisn-meanings'
        if (second or bw) and rows:
            pass
        elif len(rows) <= (0 if cfg.get('ocr2') else 10):
            # decision 134: too few sure rows to be worth a language's file (the test asks for more than ten): none
            for d_ in (OUTD, 'data/samples/binwahaf-hisn' if bw else 'data/samples/islamhouse-hisn'):
                fp = os.path.join(ROOT, d_, f'{lang}.json')
                if os.path.exists(fp):
                    os.remove(fp)
            report['langs'][key] = {'item': cfg['item'], 'file': cfg['file'], 'matched': len(rows), 'of': len(E), 'notTaken': dict(misses), 'written': False}
            continue
        it = BWITEMS[lang] if bw else items[(lang, cfg['item'])]
        f = next(x for x in it['files'] if x['name'] == cfg['file'])
        staged = open(os.path.join(stage_of(cfg), lang, cfg['file'] + cfg.get('ext', '.txt'))).read()
        mark = re.search(r'\b([a-z]{2}\d+v[\d.]+\s*-\s*\d{2}/\d{2}/\d{4})', staged)
        tr_names = [x for x in it.get('translator', []) if x]
        by = cfg.get('by') if bw else cfg.get('by') or (', '.join(tr_names) if tr_names else next((x for x in it['publisher'] if x), None))
        src = {
            'item': it['id'],
            'url': it['url'],
            'title': it['title'],
            'by': by,
            'file': cfg['file'],
            'fileUrl': f['url'],
            # IslamHouse's version mark: the edition's own (risala «fr24v5.0 - 04/10/2026»), else the file's update date
            'version': mark.group(1) if mark else f['updated_at'][:10],
            'fetched': it['fetched'],
        } if not bw else {
            # binwahaf.com: the book's page in the language, the site named in the credit; the file's date on the site
            'item': it['id'],
            'url': it['url'],
            'title': it['title'],
            'by': by,
            'site': 'binwahaf.com',
            'file': cfg['file'],
            'fileUrl': f['url'],
            'version': time.strftime('%Y-%m-%d', time.strptime(f['lastModified'], '%a, %d %b %Y %H:%M:%S GMT')),
            'fetched': it['fetched'],
        }
        src = {
            **src,
            **({'ocr': cfg['ocr2']} if cfg.get('ocr2') else {'ocr': 'tesseract.js (tessdata_best) and macOS Vision, decision 134'} if cfg.get('ocr') else {}),
        }
        if cfg.get('ocr'):
            # decision 134: each OCR'd row for a person to check against the book's page
            rv = [f'# {lang}: OCR rows of Hisn al-Muslim for review (IslamHouse {it["id"]}, {cfg["file"]})', '',
                  'Each row as the app shows it, with the page of the book to read it against. Wrong in any letter: say so, and the row is removed.', '']
            ar_of = {e['key']: e['ar'] for e in E}
            for k, v in sorted(rows.items()):
                rv += [f'## {k} — page {v["page"]}', '', f'> {ar_of[k]}', '', v['text'], '']
            os.makedirs(os.path.join(ROOT, 'relay/w1/0072-review-queue/hisn-1.3'), exist_ok=True)
            open(os.path.join(ROOT, 'relay/w1/0072-review-queue/hisn-1.3', f'ocr-review-{lang}{"-binwahaf" if bw else ""}.md'), 'w').write('\n'.join(rv))
        out = {
            '_about': f'Decision 15 of 1.3 (the first rule, add-on 0072-add160): Hisn al-Muslim in this language from IslamHouse, item {it["id"]}, the translation paragraph of each dhikr whose Arabic matches one of our adhkar, verbatim. Keys: «part:id» a dhikr of the morning or evening list, «id» a dhikr of the other categories, «mq:<situation>-<index>» an item of «أذكار المواقف». `hisn`: the dhikr\'s number in the book where it numbers them as the Arabic original does. Built by scripts/ingest/islamhouse-hisn-build.py from data/raw/staging-1.3/islamhouse-hisn (outside git); checked by worker/test/hisn-meanings-1.3.test.ts.',
            'lang': lang,
            'source': src,
            'rows': {k: {'text': v['text'], **({'hisn': v['hisn']} if v['hisn'] else {})} for k, v in sorted(rows.items())},
        }
        if second:
            out['_about'] += ' Add-on 0072-add269: a second edition in this language, only the adhkar its first edition (data/hisn-meanings) lacks.'
        if bw:
            out['_about'] = (f'Talal, 1 December 2026 10:33 («binwahaf.com نعم»; .claude/skills/sources-terms): Hisn al-Muslim in this language from its author\'s own site, binwahaf.com ({it["url"]}), the translation paragraph of each dhikr whose Arabic matches one of our adhkar, verbatim, only for the adhkar no IslamHouse edition gives in the language (data/hisn-meanings, data/hisn-meanings-2). Keys as there. Built by scripts/ingest/islamhouse-hisn-build.py --bw34 from data/raw/staging-1.3/binwahaf (outside git); checked by worker/test/hisn-meanings-1.3.test.ts.')
        os.makedirs(os.path.join(ROOT, OUTD), exist_ok=True)
        with open(os.path.join(ROOT, OUTD, f'{lang}.json'), 'w') as fh:
            json.dump(out, fh, ensure_ascii=False, indent=1); fh.write('\n')
        sample = {
            '_about': f'Up to 20 rows of data/hisn-meanings/{lang}.json with where each stands in the staged text (data/raw/staging-1.3/islamhouse-hisn/{lang}/{cfg["file"]}.txt, outside git): for worker/test/hisn-meanings-1.3.test.ts. IslamHouse item {it["id"]}, {it["url"]}.',
            'lang': lang, 'staged': f'data/raw/staging-1.3/islamhouse-hisn/{lang}/{cfg["file"]}{cfg.get("ext", ".txt")}',
            'rows': [{'key': k, 'text': v['text'], 'line': v['line'], 'arLine': v['arLine']} for k, v in sorted(rows.items())[:20]],
        }
        SAMPLES = 'data/samples/binwahaf-hisn' if bw else 'data/samples/islamhouse-hisn'
        if bw:
            sample['_about'] = f'Up to 20 rows of data/hisn-meanings-bw/{lang}.json with where each stands in the staged text (data/raw/staging-1.3/binwahaf/{lang}/{cfg["file"]}{cfg.get("ext", ".txt")}, outside git): for worker/test/hisn-meanings-1.3.test.ts. binwahaf.com, {it["url"]}.'
            sample['staged'] = f'data/raw/staging-1.3/binwahaf/{lang}/{cfg["file"]}{cfg.get("ext", ".txt")}'
        os.makedirs(os.path.join(ROOT, SAMPLES), exist_ok=True)
        with open(os.path.join(ROOT, SAMPLES, f'{lang}{"-2" if second and not bw else ""}.json'), 'w') as fh:
            json.dump(sample, fh, ensure_ascii=False, indent=1); fh.write('\n')
        report['langs'][key] = {'item': it['id'], 'file': cfg['file'], 'matched': len(rows), 'of': len(E), 'notTaken': dict(misses),
                                 'unmatched': sorted(e['key'] for e in E if e['key'] not in rows and e['key'] in AR_MAP)}
    if os.environ.get('OCR2_REGIONS'):
        with open(os.environ['OCR2_REGIONS'], 'w') as fh:
            json.dump(REGIONS, fh)
    if not dump and OCR2:
        # add-on 0072-add269: the report, and for each language the adhkar whose lines wait on the review
        base = os.path.join(ROOT, 'relay/w1/0072-review-queue/add269')
        for key in report['langs']:
            # a binwahaf.com edition's queue apart from IslamHouse's (Talal, 1 Dec 2026 10:33): ocr-diff/<lang>-binwahaf
            lang = LANGS[key].get('lang', key)
            qd = f'{lang}-binwahaf' if LANGS[key].get('site') == 'binwahaf.com' else lang
            os.makedirs(os.path.join(base, 'ocr-diff', qd), exist_ok=True)
            with open(os.path.join(base, 'ocr-diff', qd, 'pending.json'), 'w') as fh:
                json.dump(PENDING.get(lang, {}), fh, ensure_ascii=False, indent=1, sort_keys=True); fh.write('\n')
            with open(os.path.join(base, 'ocr-diff', qd, 'accepted-lines.json'), 'w') as fh:
                json.dump(ACCEPTED.get(lang, {}), fh, ensure_ascii=False, indent=1, sort_keys=True); fh.write('\n')
        old = os.path.join(base, 'bw34-build-report.json' if isBW else 'build-report.json')
        prev = json.load(open(old)) if os.path.exists(old) else {'langs': {}}
        prev.update({k: v for k, v in report.items() if k != 'langs'}); prev['langs'].update(report['langs'])
        with open(old, 'w') as fh:
            json.dump(prev, fh, ensure_ascii=False, indent=1); fh.write('\n')
    elif not dump:
        os.makedirs(os.path.join(ROOT, 'relay/w1/0072-review-queue/hisn-1.3'), exist_ok=True)
        with open(os.path.join(ROOT, 'relay/w1/0072-review-queue/hisn-1.3', 'report-bw34.json' if isBW else 'report-add269.json' if is269 else 'report-add216.json' if only else 'report.json'), 'w') as fh:
            json.dump(report, fh, ensure_ascii=False, indent=1); fh.write('\n')
