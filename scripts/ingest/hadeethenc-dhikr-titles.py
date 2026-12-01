# The dhikr's meaning (and, where HadeethEnc prints one, its reading) from HadeethEnc's own title of the dhikr's hadith
# (add-on 0072-add266 §3: «HadeethEnc لأحاديث الأذكار»; source ب, .claude/skills/sources-terms: shown without change,
# with the source and its version). HadeethEnc gives each hadith a title: for most adhkar hadiths it is the dhikr itself,
# and each language's row carries that title in its human translation. So, for each of our adhkar (the same entries as
# Hisn al-Muslim's build: scripts/ingest/islamhouse-hisn-build.py entries()):
#   - the Arabic row's title is compared with the dhikr's Arabic as the Hisn build compares a book's block (letters only,
#     no marks or punctuation; the dhikr inside the title and at least 75% of it, or the title inside the dhikr and at
#     least 80% of it). No match: nothing taken; the title is then about something else than the words said.
#   - each language's row of the same hadith: its title, verbatim. Some Latin-letter rows write the dhikr's reading
#     first and the translation after it in brackets («Allāhumma laka aslamt ... (O Allah, I surrender to You ...)»);
#     the reading and the translation are then two lines (`say`, `meaning`), each word as the row writes it (only the
#     one pair of brackets round the translation is layout). A title that is a reading alone is `say` only.
# No language's title is translated or edited, and nothing is machine made.
#
#   python3 scripts/ingest/hadeethenc-dhikr-titles.py      writes data/hadeethenc-dhikr/<lang>.json
# Reads data/processed/hadith.jsonl (outside git). Checked by worker/test/dhikr-say-0072-add266.test.ts.
import importlib.util, json, os, re, collections

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PROC = os.environ.get('PROCESSED_DIR') or os.path.join(ROOT, 'data/processed')
spec = importlib.util.spec_from_file_location('hisn_build', os.path.join(ROOT, 'scripts/ingest/islamhouse-hisn-build.py'))
hb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hb)

OUT = os.path.join(ROOT, 'data/hadeethenc-dhikr')
LATIN = re.compile(r'[A-Za-zÀ-ɏḀ-ỿ]')
ARABIC = re.compile(r'[؀-ۿ]')
# «reading (translation)»: the reading, then one pair of brackets holding the rest to the end
PAIR = re.compile(r'^(?P<say>[^()]+?)\s*\((?P<meaning>[^()]+(?:\([^()]*\)[^()]*)*)\)\.?\s*$', re.S)


# Turkish and Bosnian readings mark the long vowels with a circumflex («Allâhumme», «fî») and the ʿayn with a quote
SOUNDS = re.compile(r"[âîûÂÎÛ‘’ʿʾ]")


def reading_share(t):
    """The share of a Latin-letter line's words that write Arabic sounds (the Hisn build's test, or a long vowel's
    circumflex or the ʿayn's mark)."""
    toks = re.findall(r"[^\s]+", t)
    if not LATIN.search(t) or not toks:
        return 0
    return sum(1 for x in toks if hb.TRANSLIT.search(x) or SOUNDS.search(x)) / len(toks)


# A reading before a translation in brackets: half its words. A title that is all reading: four in five, so a title that
# mixes the dhikr's words with the language's own («Yâ zelcelâli vel-ikram, duâsına devam ediniz») stays a meaning.
# A reading line opens with the dhikr's own words: a title whose reading follows the language's words («Say:», «De ki:»,
# «Nabi ﷺ ketika masuk masjid membaca,») or ends in a label («Manası:») is taken whole as the meaning.
def opens_reading(t):
    toks = re.findall(r"[^\s]+", t.strip(' «»"“”\'‘’'))
    return len(toks) >= 2 and all(hb.TRANSLIT.search(x) or SOUNDS.search(x) for x in toks[:2]) and not t.rstrip().endswith(':')


is_reading = lambda t: reading_share(t) >= 0.5 and opens_reading(t)


# Uyghur too (add-on 0072-add269: every served language; web/src/v2/lang/served.ts RTL)
ARABIC_SCRIPT = {'ur', 'fa', 'ps', 'ku', 'ug'}


def split(lang, title):
    t = re.sub(r'\s+', ' ', title).strip()
    # Urdu, Persian, Pashto and Kurdish write their translation in Arabic letters: the title is the meaning (no
    # reading line for them, say-model.ts); any other language's title with Arabic letters in it is not taken
    if lang in ARABIC_SCRIPT:
        return None, t
    if ARABIC.search(t):
        return None, None
    m = PAIR.match(t)
    if m and is_reading(m.group('say')) and reading_share(m.group('meaning')) < 0.5:
        return m.group('say').strip(), m.group('meaning').strip()
    if reading_share(t) >= 0.8 and opens_reading(t):
        return t, None
    return None, t


def main():
    E = hb.entries()
    rows = collections.defaultdict(dict)
    # add-on 0072-add269: with the languages built apart (add216's six, add269's eleven) where present
    for f in ('hadith.jsonl', 'hadith-add216.jsonl', 'hadith-add269.jsonl'):
        p = os.path.join(PROC, f)
        if f != 'hadith.jsonl' and not os.path.exists(p):
            continue
        for line in open(p):
            r = json.loads(line)
            rows[str(r['id'])][r['lang']] = r
    out = collections.defaultdict(dict)
    matched = 0
    for e in E:
        h = rows.get(str(e['hadith']), {})
        ar = h.get('ar')
        if not ar or not ar.get('title'):
            continue
        t, n = hb.norm(ar['title']), hb.norm(e['ar'])
        if not t or len(n) < 6 or not ((n in t and len(n) / len(t) >= 0.75) or (t in n and len(t) / len(n) >= 0.8)):
            continue
        matched += 1
        for lang, r in h.items():
            if lang == 'ar' or not r.get('title'):
                continue
            say, meaning = split(lang, r['title'])
            if not say and not meaning:
                continue
            row = {'hadith': str(e['hadith']), 'version': r.get('version')}
            if say:
                row['say'] = say
            if meaning:
                row['meaning'] = meaning
            out[lang][e['key']] = row
    # The tasbih's words (data/tasbih-after-prayer.json, cut from their hadiths): a word is a few letters of its hadith,
    # never 75% of a title; where the hadith's title holds the word (5475: «أحب الكلام إلى الله أربع: سبحان الله، والحمد
    # لله، ولا إله إلا الله، والله أكبر»), that title, whole and verbatim, is the word's meaning: the hadith's own words
    # with each phrase's translation in them.
    tas = json.load(open(os.path.join(ROOT, 'data/tasbih-after-prayer.json')))
    for i, w in enumerate(tas['words']):
        h = rows.get(str(w['id']), {})
        ar = h.get('ar')
        if not ar or hb.norm(w.get('cut') or w['phrase']) not in hb.norm(ar.get('title') or ''):
            continue
        for lang, r in h.items():
            if lang != 'ar' and r.get('title') and (lang in ARABIC_SCRIPT or not ARABIC.search(r['title'])):
                out[lang][f'tasbih:w{i}'] = {'hadith': str(w['id']), 'version': r.get('version'), 'meaning': re.sub(r'\s+', ' ', r['title']).strip()}
    os.makedirs(OUT, exist_ok=True)
    # every served language (data/served-langs.json: a reader's content language, add-on 0072-add269), Arabic aside
    ours = {l['code'] for l in json.load(open(os.path.join(ROOT, 'data/served-langs.json')))['langs']} - {'ar'}
    for f in os.listdir(OUT):
        if f[:-5] not in ours:
            os.remove(os.path.join(OUT, f))
    for lang, rs in sorted(out.items()):
        if lang not in ours:
            continue
        doc = {
            '_about': "Add-on 0072-add266 §3: HadeethEnc's own title of each dhikr's hadith in this language, verbatim, where the Arabic row's title is the dhikr itself (the Hisn build's match). `meaning` its translation, `say` the reading the row writes before it (Latin letters), each as the row gives it. Built by scripts/ingest/hadeethenc-dhikr-titles.py from data/processed/hadith.jsonl (and the parts built apart, add216 and add269).",
            'lang': lang,
            'source': {'name': 'HadeethEnc', 'url': f'https://hadeethenc.com/{lang}/browse/hadith/', 'from': 'printed'},
            'rows': {k: rs[k] for k in sorted(rs)},
        }
        with open(os.path.join(OUT, f'{lang}.json'), 'w') as fh:
            json.dump(doc, fh, ensure_ascii=False, indent=1)
            fh.write('\n')
    print('matched', matched, 'of', len(E), {l: (sum('meaning' in x for x in rs.values()), sum('say' in x for x in rs.values())) for l, rs in sorted(out.items())})


if __name__ == '__main__':
    main()
