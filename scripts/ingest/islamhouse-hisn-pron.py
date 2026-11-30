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
# 344717, it 2829400, az 43365. The others print none (fr, ru, tr, ms, am, th, fa, ...) or only by OCR (bn: not taken,
# the OCR of its reading is not sure), and get no row here.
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


if __name__ == '__main__':
    E = hb.entries()
    dump = sys.argv[sys.argv.index('--dump') + 1] if '--dump' in sys.argv else None
    report = {}
    for lang in PRON_LANGS:
        if dump and lang != dump:
            continue
        meanings = json.load(open(os.path.join(ROOT, 'data/hisn-meanings', f'{lang}.json')))
        rows, misses = build(lang, E, meanings, dump=bool(dump))
        print(lang, len(rows), 'of', sum(1 for e in E if e['key'] in meanings['rows']), 'with a meaning', misses)
        report[lang] = {'rows': len(rows), 'notTaken': misses}
        if dump:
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
