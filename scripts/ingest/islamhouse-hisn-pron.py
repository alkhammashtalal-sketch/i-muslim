# The dhikr's pronunciation from «حصن المسلم» on IslamHouse (add-on 0072-add264, Talal's vote 30 Nov: «لازم في أي لغة
# ثانية غير العربية ينكتب تحته طريقة نطق هذه الكلمة أو هذه الجملة معايا بالإضافة معناها»). The same editions as the
# meanings (data/hisn-meanings/<code>.json, scripts/ingest/islamhouse-hisn-build.py), the same Arabic block of the same
# dhikr: where the edition prints the dhikr's reading in its own letters between the Arabic and the translation, that
# paragraph, verbatim (only the book's numbering, its quotation marks round the whole paragraph and a PDF's broken line
# ends are left out: layout, not wording). Taken only for a dhikr whose meaning the build matched (one confident block),
# for every dhikr the build matched: «أذكار المواقف» (mq:<situation>-<index>), the morning and evening boxes (part:id) and
# the other categories' highlighted words (id) (add-on 0072-add266 §4: every place, not the mawaqif alone).
#
# The editions that print a reading (read 30 Nov 2026): en, es, id, tl, sw (Message of The Two Holy Mosques), pt
# 344717, it 2829400, az 43365; and in the reader's own letters (decision 410, 1 Dec: SCRIPT_LANGS below) th, ja, ru,
# am, zh, and by OCR bn and hi. The others print none (fr, tr, ms, fa, ...) and get no row here.
#
#   python3 scripts/ingest/islamhouse-hisn-pron.py            writes data/hisn-pron/<lang>.json
#   python3 scripts/ingest/islamhouse-hisn-pron.py --dump en  prints each row with its block and paragraph
# Reads data/raw/staging-1.3/islamhouse-hisn (outside git), as the build does. Checked by
# worker/test/widget-say-0072-add264.test.ts.
import importlib.util, json, os, re, sys, unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
spec = importlib.util.spec_from_file_location('hisn_build', os.path.join(ROOT, 'scripts/ingest/islamhouse-hisn-build.py'))
hb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hb)

PRON_LANGS = ['en', 'es', 'id', 'tl', 'sw', 'pt', 'it', 'az']
# Decision 410 (the coordinator, 1 Dec, on «المطبوع أولًا»): the editions that print the reading in the reader's own
# letters, not Latin: Thai (a line after the Arabic, before the translation in brackets), Japanese (the katakana
# paragraph before the translation), Russian (after the translation, between slashes), Amharic (the paragraph before the
# translation), Chinese (the characters' lines after the Arabic), Bengali and Hindi (scanned: the paragraph before the
# translation, taken only where the two OCR engines read it letter for letter alike, decision 413's rule). The same
# block and numbering as the meaning (one confident block, the build's match); then the reading is proven the dhikr's:
# its letters are the script's, none Arabic, and it reads as the same words (difflib ratio to the rule's own reading of
# the same vowelled Arabic, data/dhikr-say-auto, at least SAME). Verbatim: never corrected.
SCRIPT_LANGS = {'th': 'Thai', 'ja': 'Kana', 'ru': 'Cyrl', 'am': 'Ethi', 'zh': 'Hani', 'bn': 'Beng', 'hi': 'Deva'}
SCRIPT_RE = {'Thai': r'[\u0E00-\u0E7F]', 'Kana': r'[\u30A0-\u30FF]', 'Cyrl': r'[\u0400-\u04FF]', 'Ethi': r'[\u1200-\u137F]', 'Hani': r'[\u4E00-\u9FFF]', 'Beng': r'[\u0980-\u09FF]', 'Deva': r'[\u0900-\u097F]'}
SAME = 0.45
ARABIC = re.compile(r'[؀-ۿ]')
AZ_READ = re.compile(r'^\s*\d{1,3}\.\s*\[(.+)\]\s*$')


# Swahili's small words «wa», «na», «ya», «la», «za» are Arabic sounds too («wa» and): left out of its test here
LEX = dict(hb.LEX, sw=r'kwa|Mwenyezi|Mungu|Ewe|mimi|katika|kutoka|ni|yangu|yako|Wewe|zote')


def lex_score(lang, t):
    toks = re.findall(r"[^\W\d_]+", t)
    rx = re.compile(r'^(?:' + LEX[lang] + r')$')
    return sum(1 for x in toks if rx.match(x)) / len(toks) if toks else 0


# the particles a reading writes alone before a dotted letter («wa ṣalli», «bi ḥamdik»); any other one to three letters
# there are a word the text layer split («mu ḥammadan», «Ra ḍītu»)
PARTICLES = {'wa', 'fa', 'bi', 'li', 'la', 'lā', 'fī', 'fi', 'an', 'in', 'mā', 'ma', 'min', 'ya', 'yā', 'al', 'a', 'wal', 'bil', 'lil', 'ua', 'y', 'e', 'o', 'de'}


def broken(t):
    n = unicodedata.normalize('NFC', t)
    if re.search(r'(^|\s)[\u0300-\u036f]|[\u0300-\u036f]{2,}|\xad', n):
        return True
    return any(m.group(1).lower() not in PARTICLES for m in re.finditer(r'(?<!\S)(\w{1,3}) [ḥṣḍṭẓḤṢḌṬẒ]', n))


def unwrap(cfg, t):
    t = re.sub(r'\s+', ' ', t).strip()
    if cfg.get('numPrefix'):
        t = re.sub(cfg['numPrefix'], '', t).strip()
    # the book's quotation marks or brackets round the whole reading
    for a, z in (('"', '"'), ('“', '”'), ('«', '»')):
        m = re.fullmatch(re.escape(a) + r'([^' + re.escape(a + z) + r']+)' + re.escape(z) + r'(\.?)', t)
        if m:
            t = (m.group(1).strip() + m.group(2)).strip()
    return t


def reading(lang, cfg, lines, b, starts):
    """The reading paragraph after the block, or None."""
    if cfg['pick'] == 'pdf-para':
        got = hb.pdf_para(cfg, lines, b, starts, cfg.get('limit', 40))
        if not got:
            return None
        paras = hb.pdf_paras(cfg, lines, b, starts, cfg.get('limit', 40))
        k = next((i for i, p in enumerate(paras) if p['start'] == got[0]), None)
        if not k:
            return None
        p = paras[k - 1]
        t = ' '.join(p['lines'])
        t = re.sub(r'(\w) -(\w)', r'\1-\2', t)
        # a hyphen at a line's end is the word's own («al- khubthi»): the line break is not a space
        if cfg.get('kit'):
            t = hb.respace(os.path.join(hb.STAGE, lang, cfg['file']), t)
        return re.sub(r'(\w)- (\w)', r'\1-\2', t)
    after = hb.following(lines, b, starts, limit=cfg.get('limit', 12))
    if lang == 'az':
        m = AZ_READ.match(after[0][1]) if after else None
        return m.group(1) if m else None
    if lang == 'it':
        # the reading is the first line after the block (the translation is the line after it)
        return after[0][1] if after and hb.translit_score(after[0][1]) >= 0.3 else None
    return None


def native_reading(lang, cfg, lines, b, starts):
    """The reading in the edition's own letters after (or, for Russian, inside) the dhikr's block, or None."""
    if lang == 'th':
        # the line(s) after the Arabic, up to the translation in brackets
        out = []
        for _, l in hb.following(lines, b, starts, limit=6):
            if l.startswith('('):
                break
            out.append(l)
        return ' '.join(out) if out else None
    if lang == 'ru':
        got = hb.pdf_quote(hb.following(lines, b, starts, limit=cfg.get('limit', 40)))
        m = re.search(r'/([^/]+)/', got[1]) if got else None
        return m.group(1).strip() if m else None
    if lang == 'zh':
        # the lines of syllable characters after the Arabic (spaced, and none of the translation's punctuation but the comma)
        out = []
        for _, l in hb.following(lines, b, starts, limit=12):
            if re.search(r'[《》「」：；。“”？！\d]', l) or not re.search(SCRIPT_RE['Hani'], l):
                if out:
                    break
                continue
            out.append(l)
        return ''.join(out) if out else None
    return reading(lang, cfg, lines, b, starts)


# difflib's ratio with autojunk off: a reading over 200 letters would otherwise lose its commonest letters as «junk»
# and read as other words (Russian 6203 scored 0.07 against its own words)
def norm_sounds(t):
    return re.sub(r'[\s\-‐·・,，.。、:;!?«»"“”()\'’‘ʼ]', '', unicodedata.normalize('NFC', t)).lower()


def ocr_agrees(lang, cfg, t):
    """Decision 413: a scanned line is taken only where the two engines read it alike, letter for letter (after NFC and
    the spaces): the reading must stand in the second engine's text too."""
    other = os.path.join(hb.STAGE, lang, cfg['file'] + '.ocry.txt')
    if not os.path.exists(other):
        return False
    key = lambda x: re.sub(r'\s+', '', unicodedata.normalize('NFC', x))
    return key(t) in key(open(other).read())


def build_native(lang, E, meanings, dump=False):
    import difflib
    cfg = hb.LANGS[lang]
    script = SCRIPT_LANGS[lang]
    rule = json.load(open(os.path.join(ROOT, 'data/dhikr-say-auto', f'{script}.json')))['rows']
    src = os.path.join(hb.STAGE, lang, cfg['file'] + cfg.get('ext', '.txt'))
    lines = open(src).read().split('\n')
    blocks = hb.blocks_of(lines, cfg.get('harakat', False), cfg.get('join', True))
    for b in blocks:
        b['s'] = hb.skel(b['n'])
    starts = {i for b in blocks for i in range(b['start'], b['end'] + 1)}
    rows, misses, pending, spans = {}, {}, [], []
    miss = lambda why: misses.__setitem__(why, misses.get(why, 0) + 1)
    for e in E:
        if e['key'] not in meanings['rows']:
            continue
        en = hb.norm(e['ar'])
        hits = [b for b in blocks if hb.matches(en, b)] or ([b for b in blocks if hb.skel_matches(en, b)] if cfg.get('skeleton') else [])
        texts = {unwrap(cfg, t) if t else None for t in (native_reading(lang, cfg, lines, b, starts) for b in hits)}
        if not hits or None in texts:
            miss('no reading paragraph')
            continue
        if len(texts) > 1:
            miss('more than one block')
            continue
        t = texts.pop()
        letters = [c for c in t if c.isalpha()]
        own = sum(1 for c in letters if re.match(SCRIPT_RE[script], c))
        if ARABIC.search(t) or not letters or own / len(letters) < 0.9:
            miss('not in the script')
            continue
        r = rule.get(e['key'])
        if not r:
            # no reading by rule (a word no approved copy vowels): proven by its length against the Arabic, within the
            # span the proven rows of the same edition have (second pass, below)
            pending.append((e, t))
            continue
        same = difflib.SequenceMatcher(None, norm_sounds(t), norm_sounds(r), autojunk=False).ratio() if r else None
        # the whole reading, not a part of it: about as long as the rule's reading of the same words
        size = len(norm_sounds(t)) / max(1, len(norm_sounds(r))) if r else 0
        if r and not 0.7 <= size <= 1.45:
            miss('not the whole reading (length)')
            if dump:
                print('  LENGTH', e['key'], round(size, 2), t[:100])
            continue
        # Chinese: the lines run over a page (a reading that stops on a comma, or much shorter than the words, lost its end)
        if lang == 'zh' and (t.rstrip().endswith('，') or not 0.85 <= size <= 1.3):
            miss('not the whole reading (a page break)')
            continue
        # Russian: a hyphen with a space on one side is the PDF's line break inside a word («би - Лляхи»), not the book's
        if lang == 'ru' and re.search(r'\s-|-\s', t):
            miss('the text layer broke a word')
            if dump:
                print('  BROKEN', e['key'], t[:100])
            continue
        # Japanese: a space against ッ, ー or a small kana is the text layer's line break inside a word, not the book's
        if lang == 'ja' and re.search(r'\s[ッーァィゥェォャュョ]|ッ\s', t):
            miss('the text layer broke a word')
            if dump:
                print('  BROKEN', e['key'], t[:100])
            continue
        if same is None or same < SAME:
            miss('does not read as the same words' if r else 'no reading by rule to prove it against')
            if dump:
                print('  REJECT', e['key'], same and round(same, 2), t[:100], '|', (r or '')[:100])
            continue
        if cfg.get('ocr') and not ocr_agrees(lang, cfg, t):
            miss('the two OCR engines differ')
            if dump:
                print('  OCR', e['key'], t[:100])
            continue
        rows[e['key']] = t
        spans.append(len(norm_sounds(t)) / max(1, len(hb.norm(e['ar']).replace(' ', ''))))
        if dump:
            print(f"== {e['key']} {round(same, 2)}\n   RD: {t}\n   RU: {r}")
    for e, t in pending:
        k = len(norm_sounds(t)) / max(1, len(hb.norm(e['ar']).replace(' ', '')))
        if len(spans) >= 10 and min(spans) <= k <= max(spans) and not (cfg.get('ocr') and not ocr_agrees(lang, cfg, t)):
            rows[e['key']] = t
            if dump:
                print(f"== {e['key']} (no rule reading; length {round(k, 2)} within the edition's {round(min(spans), 2)}–{round(max(spans), 2)})\n   RD: {t}")
        else:
            miss('no reading by rule, and its length is not the edition\'s')
    return rows, misses


def build(lang, E, meanings, dump=False):
    cfg = hb.LANGS[lang]
    src = os.path.join(hb.STAGE, lang, cfg['file'] + cfg.get('ext', '.txt'))
    lines = open(src).read().split('\n')
    if cfg.get('reverse'):
        lines = [l[::-1] if hb.is_arabic_line(l) else l for l in lines]
    blocks = hb.blocks_of(lines, cfg.get('harakat', False), cfg.get('join', True))
    for b in blocks:
        b['s'] = hb.skel(b['n'])
    starts = {i for b in blocks for i in range(b['start'], b['end'] + 1)}
    rows, misses = {}, {}
    miss = lambda why: misses.__setitem__(why, misses.get(why, 0) + 1)
    for e in E:
        if e['key'] not in meanings['rows']:
            continue
        en = hb.norm(e['ar'])
        hits = [b for b in blocks if hb.matches(en, b)] or ([b for b in blocks if hb.skel_matches(en, b)] if cfg.get('skeleton') else [])
        texts = {unwrap(cfg, t) if t else None for t in (reading(lang, cfg, lines, b, starts) for b in hits)}
        if not hits or None in texts:
            miss('no reading paragraph')
            continue
        if len(texts) > 1:
            miss('more than one block')
            continue
        t = texts.pop()
        # a reading is Latin letters with the Arabic words' sounds: no Arabic letter in it, the transliteration test
        # the build uses, and about the dhikr's length (another paragraph is not taken)
        ratio = len(t) / max(1, len(en))
        words = len(t.split()) / max(1, len(e['ar'].split()))
        # the build's transliteration test, or (its words being English-like) the edition's own small words absent:
        # a translation has one in ten at least (hb.LEX); Azerbaijani's reading is the line in brackets itself
        sounds = hb.translit_score(t) >= 0.3 or (lang in hb.LEX and lex_score(lang, t) < 0.1) or lang == 'az'
        if ARABIC.search(t) or not sounds or not 0.8 <= ratio <= 3.2 or not 0.5 <= words <= 2.2:
            miss('not a reading (letters, words or length)')
            if dump:
                print('  REJECT', e['key'], round(ratio, 2), t[:120])
            continue
        if broken(t):
            # the PDF's text layer lost a letter's mark or split a word at a dotted letter: not shown as the book's
            miss('the text layer broke a letter')
            if dump:
                print('  BROKEN', e['key'], t[:120])
            continue
        rows[e['key']] = t
        if dump:
            print(f"== {e['key']}\n   AR: {e['ar'][:90]}\n   RD: {t}\n   TR: {meanings['rows'][e['key']]['text'][:90]}")
    return rows, misses


# Readings another build already matched to our adhkar by their Arabic (the Hisn build's rule), from a Hisn edition the
# meanings' build does not read for readings: Russian 888254 («Молитвы из Корана и Сунны», al-Qahtani's Hisn al-Muslim
# in Russian; scripts/ingest/islamhouse-ru-888254-readings.py, add-on 0072-add269). Each goes through the same proofs as
# build_native's (the script's letters, none Arabic, the same words as the rule's reading and about its length, no PDF
# break), verbatim; the rejected ones say why (relay/w1/0072-review-queue/say410/ru-888254-rejected.json).
CANDIDATES = {'ru': 'data/hisn-pron-candidates/ru-888254.json'}


def prove(lang, t, r):
    """Why the reading `t` is not taken against the rule's reading `r`, or None."""
    import difflib
    script = SCRIPT_LANGS[lang]
    letters = [c for c in t if c.isalpha()]
    if ARABIC.search(t) or not letters or sum(1 for c in letters if re.match(SCRIPT_RE[script], c)) / len(letters) < 0.9:
        return 'not in the script'
    if not r:
        return 'no reading by rule to prove it against'
    size = len(norm_sounds(t)) / max(1, len(norm_sounds(r)))
    if not 0.7 <= size <= 1.45:
        return f'not the whole reading (length {size:.2f} of the rule\'s)'
    if re.search(r'\s-|-\s', t):
        return 'the text broke a word (a hyphen with a space)'
    same = difflib.SequenceMatcher(None, norm_sounds(t), norm_sounds(r), autojunk=False).ratio()
    if same < SAME:
        return f'does not read as the same words ({same:.2f})'
    return None


def from_candidates(lang):
    c = json.load(open(os.path.join(ROOT, CANDIDATES[lang])))
    rule = json.load(open(os.path.join(ROOT, 'data/dhikr-say-auto', f'{SCRIPT_LANGS[lang]}.json')))['rows']
    ar = {e['key']: e['ar'] for e in hb.entries()}
    span = lambda k, t: len(norm_sounds(t)) / max(1, len(hb.norm(ar[k]).replace(' ', '')))
    rows, rejected, spans = {}, {}, []
    for k, v in c['rows'].items():
        why = prove(lang, v['reading'], rule.get(k))
        if why:
            rejected[k] = {'reading': v['reading'], 'why': why}
        else:
            rows[k] = v['reading']
            spans.append(span(k, v['reading']))
    # no reading by rule: proven by its length against the Arabic, within the span of the edition's proven rows (as
    # build_native), and the other proofs
    for k, r in list(rejected.items()):
        if r['why'] != 'no reading by rule to prove it against' or k not in ar or len(spans) < 10:
            continue
        t = r['reading']
        if min(spans) <= span(k, t) <= max(spans) and not re.search(r'\s-|-\s', t) and not prove(lang, t, t):
            rows[k] = t
            del rejected[k]
    return c, rows, rejected


if __name__ == '__main__':
    E = hb.entries()
    dump = sys.argv[sys.argv.index('--dump') + 1] if '--dump' in sys.argv else None
    report = {}
    for lang in PRON_LANGS + list(SCRIPT_LANGS):
        if dump and lang != dump:
            continue
        mf = os.path.join(ROOT, 'data/hisn-meanings', f'{lang}.json')
        if not os.path.exists(mf):
            # no dhikr of this edition matched its Arabic block (bn: the scan's Arabic): no reading can be tied to a dhikr
            print(lang, 0, 'no meaning matched: no block to take a reading from')
            continue
        meanings = json.load(open(mf))
        rows, misses = (build_native if lang in SCRIPT_LANGS else build)(lang, E, meanings, dump=bool(dump))
        print(lang, len(rows), 'of', sum(1 for e in E if e['key'] in meanings['rows']), 'with a meaning', misses)
        report[lang] = {'rows': len(rows), 'notTaken': misses}
        if dump or not rows:
            continue
        out = {
            '_about': f'Add-on 0072-add264: the reading (pronunciation) Hisn al-Muslim prints for each of our adhkar (add-on 0072-add266: every place), in this language\'s edition on IslamHouse (the same item, file and version as data/hisn-meanings/{lang}.json), verbatim, for the rows whose meaning matched. Built by scripts/ingest/islamhouse-hisn-pron.py from data/raw/staging-1.3/islamhouse-hisn (outside git).',
            'lang': lang,
            'source': meanings['source'],
            # add-on 0072-add266 §2: each line says where it is from (printed in an approved book)
            'from': 'printed',
            'rows': {k: {'text': v} for k, v in sorted(rows.items())},
        }
        os.makedirs(os.path.join(ROOT, 'data/hisn-pron'), exist_ok=True)
        with open(os.path.join(ROOT, 'data/hisn-pron', f'{lang}.json'), 'w') as fh:
            json.dump(out, fh, ensure_ascii=False, indent=1)
            fh.write('\n')
    for lang in CANDIDATES:
        if dump and lang != dump or report.get(lang, {}).get('rows'):
            continue  # the meanings' own edition prints readings: it is the one
        c, rows, rejected = from_candidates(lang)
        print(lang, len(rows), 'of', len(c['rows']), 'candidates from', c['source']['item'], {r['why'].split(' (')[0]: sum(1 for x in rejected.values() if x['why'].split(' (')[0] == r['why'].split(' (')[0]) for r in rejected.values()})
        if dump:
            for k, r in rejected.items():
                print('  REJECT', k, r['why'], r['reading'][:100])
            continue
        relay = os.environ.get('RELAY_DIR')
        if relay:
            with open(os.path.join(relay, f'{lang}-{c["source"]["item"]}-rejected.json'), 'w') as fh:
                json.dump(rejected, fh, ensure_ascii=False, indent=1)
                fh.write('\n')
        if not rows:
            continue
        src = {k: c['source'][k] for k in ('item', 'url', 'title', 'by', 'file') if k in c['source']}
        out = {
            '_about': f'Decision 410 (printed first): the reading Hisn al-Muslim prints for each of our adhkar in IslamHouse {src["item"]} ({src["title"]}, al-Qahtani\'s Hisn al-Muslim in this language), verbatim, matched by the dhikr\'s Arabic ({CANDIDATES[lang]}) and proven by scripts/ingest/islamhouse-hisn-pron.py prove(). Not the edition of data/hisn-meanings/{lang}.json.',
            'lang': lang,
            'source': src,
            'from': 'printed',
            'rows': {k: {'text': v} for k, v in sorted(rows.items())},
        }
        with open(os.path.join(ROOT, 'data/hisn-pron', f'{lang}.json'), 'w') as fh:
            json.dump(out, fh, ensure_ascii=False, indent=1)
            fh.write('\n')
