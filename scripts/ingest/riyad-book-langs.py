# «رياض الصالحين» as a book, its human translations (Talal 1 Dec 10:33, decision 420; the first rule, add-on 0072-add160):
# for every hadith of IslamHouse's Arabic edition (data/processed/riyad-book/ar.json, scripts/ingest/riyad-book-build.py),
# the same hadith from that language's Riyad al-Salihin on IslamHouse, verbatim, where it is proved to be the same:
#
#   books with the Arabic beside each translation (en 290639, tr 900, fa 255798): the section whose Arabic holds the
#     edition hadith's letters (Turkish, Persian: 80%) or words (English: 70%), as scripts/ingest/islamhouse-riyad-build.py
#     matches HadeethEnc's hadiths, with its rules from the 21 Nov audit (the matn in the section, no rival section);
#   books with no Arabic (ru 65200): the section of the same number, taken only inside a run the text proves:
#     the companion the edition names first (Abu Hurairah, Aisha, Anas, Ibn Umar, Ibn Abbas, Jabir, Abu Musa, Ibn
#     Mas'ud, Abu Sa'id, Abu Dharr, Umar, Ali) is named in the section's opening, by that language's spelling, in the
#     nearest checked hadith before and after it (no more than 6 numbers away), and its length is that of a translation.
#     A hadith whose companion does not stand there breaks the run around it.
# Also: each edition hadith's HadeethEnc id where HadeethEnc has the hadith from Riyad al-Salihin and its Arabic is the
# edition's (80% of the letters, the matn in it, no rival: number_app of the older build), with that row's grade and
# attribution letter for letter (the hadith's takhrij in the book: never the editor's).
#
#   python3 -I scripts/ingest/riyad-book-langs.py [--only <lang>]   (one language, the HadeethEnc ids kept)
# Writes data/processed/riyad-book/riyad-book-<lang>.json and the HadeethEnc ids into riyad-book-ar.json (outside git),
# data/samples/riyad-book/<lang>.json (20 rows) and relay/w1/0072-review-queue/riyad/langs.json (counts, and what was not taken).
import importlib.util, json, os, re, sys
from collections import Counter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
STAGE = os.path.join(ROOT, 'data/raw/staging-1.3/islamhouse-riyad')
OUT = os.path.join(ROOT, 'data/processed/riyad-book')
SAMPLE = os.path.join(ROOT, 'data/samples/riyad-book')
REPORT = os.path.join(ROOT, 'relay/w1/0072-review-queue/riyad/langs.json')

spec = importlib.util.spec_from_file_location('ihr', os.path.join(ROOT, 'scripts/ingest/islamhouse-riyad-build.py'))
ihr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ihr)

# the companion the hadith opens with (the edition's Arabic, diacritics off) → how each language writes the name
COMPANIONS = [
    (r'أبي هريرة|أبو هريرة', {'lat': r'hura[iy]r|hurey|hurair|hourayr|horair|hurayr|hur[aä]ira', 'cyr': r'Хурайр|Хурейр'}),
    (r'عائشة', {'lat': r'a[iïy]s[hy]|aich|âïch|aisch|ayesh|aisha|a\'?isha', 'cyr': r'Аиш'}),
    (r'\bأنس\b', {'lat': r'\banas\b', 'cyr': r'Анас'}),
    (r'ابن عمر|بن عمر\b|عبد الله بن عمر', {'lat': r'\b(ibn|bin|b\.)\s*.?umar|omar|oumar', 'cyr': r'Умар'}),
    (r'ابن عباس|بن عباس', {'lat': r'abb[aâá]s|abbas', 'cyr': r'Аббас'}),
    (r'\bجابر\b', {'lat': r'j[aâá]bir|dsch[aâ]bir|y[aá]bir|ŷ[aá]bir|djabir', 'cyr': r'Джабир'}),
    (r'أبي موسى|أبو موسى', {'lat': r'm[uûoú]u?s[aâá]', 'cyr': r'Мус'}),
    (r'ابن مسعود|بن مسعود', {'lat': r'mas.?[uûoú]u?d|massoud', 'cyr': r'Мас.?уд'}),
    (r'أبي سعيد|أبو سعيد', {'lat': r'sa.?[iíî]d|sa\'id', 'cyr': r'Са.?ид'}),
    (r'أبي ذر\b|أبو ذر\b', {'lat': r'dh?arr|zarr|ḏarr|dharr|thar', 'cyr': r'Зарр|Зар'}),
]
DIA = re.compile(r'[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]')


def companion(ar):
    """The companion the hadith opens with (the earliest named in its first 70 letters), and how each language writes it."""
    head = DIA.sub('', ar)[:70]
    best = None
    for key, pats in COMPANIONS:
        m = re.search(key, head)
        if m and (best is None or m.start() < best[0]):
            best = (m.start(), key, pats)
    return (best[1], best[2]) if best else (None, None)


# ---------------------------------------------------------------- books with no Arabic: their sections by number
def sections_numbered(lines, num_re, stop_re, skip_re=None):
    """{n: text}: a numbered line opens hadith n (n must run on from the last, gaps up to 3, so a numbered list inside a
    hadith is not taken for a hadith); a chapter heading, or the next number, ends it."""
    out, cur, last = {}, None, 0
    for l in lines:
        s = l.strip()
        if skip_re and re.search(skip_re, s):
            continue
        m = re.match(num_re, s)
        if m:
            n = int(m.group(1))
            if last < n <= last + 3:
                cur, last = n, n
                out[n] = [m.group(2).strip()] if m.group(2).strip() else []
                continue
        if re.match(stop_re, s):
            cur = None
            continue
        if cur is not None and s:
            out[cur].append(s)
    return {n: '\n'.join(v).strip() for n, v in out.items()}


NOARABIC = {
    'ru': {'item': 65200, 'files': ['ru_ryad_01.doc', 'ru_ryad_02.doc'], 'script': 'cyr',
           'num': r'^(\d{1,4}) - (.*)$', 'stop': r'^(Глава\b|PAGE\b|«Сады праведных»)', 'skip': None},
}


def chain(ed, secs, script):
    """{edition number: the section number proved to be it}. A book may number a stretch one or two off the edition (the
    Russian book runs one ahead from 457 to 852): each hadith takes the offset (-3…3) that the companion test confirms
    on most of its neighbours (15 on each side, at least 4 checked, 80% of them), then the test on itself where it
    names a companion, else the same offset confirmed on the nearest checked hadith before and after it."""
    def test(n, m):
        key, pats = companion(ed[n])
        if key is None:
            return 'na'
        if not secs.get(m):
            return 'none'
        return 'ok' if re.search(pats[script], secs[m][:400], re.I) else 'bad'
    nums = sorted(ed)
    st = {(n, d): test(n, n + d) for n in nums for d in range(-3, 4)}
    status, proved = Counter(), {}
    offset = {}
    for n in nums:
        best = None
        for d in range(-3, 4):
            win = [st[(m, d)] for m in range(n - 15, n + 16) if (m, d) in st and st[(m, d)] in ('ok', 'bad')]
            if len(win) >= 4:
                r = win.count('ok') / len(win)
                if r >= 0.8 and (best is None or r > best[0]):
                    best = (r, d)
        offset[n] = best[1] if best else None
    for n in nums:
        d = offset[n]
        if d is None:
            status['no offset the text confirms'] += 1
            continue
        t = st[(n, d)]
        if t == 'ok':
            proved[n] = n + d
        elif t == 'na':
            before = next((m for m in range(n - 1, max(0, n - 7), -1) if st.get((m, d)) in ('ok', 'bad')), None)
            after = next((m for m in range(n + 1, n + 7) if st.get((m, d)) in ('ok', 'bad')), None)
            if before and after and st[(before, d)] == 'ok' and st[(after, d)] == 'ok' and secs.get(n + d):
                proved[n] = n + d
            else:
                status['no companion named, a neighbour not proved'] += 1
                continue
        else:
            status['the companion is not in the section' if t == 'bad' else 'no section'] += 1
            continue
        status['offset %+d' % d] += 1
    return proved, status


def main():
    book = json.load(open(os.path.join(OUT, 'riyad-book-ar.json')))
    ed = {int(k): h['text'] for k, h in book['hadiths'].items()}
    first = {n: t.split('\n')[0] for n, t in ed.items()}
    manifest = json.load(open(os.path.join(STAGE, 'MANIFEST.json')))
    items = {(i['lang'], i['id']): i for i in manifest['items']}
    report = {'edition': len(ed), 'langs': {}}

    only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
    if only and os.path.exists(REPORT):
        report = json.load(open(REPORT))
    # HadeethEnc ids of the edition's hadiths
    rows = ihr.app_rows() if not only else []
    num, nwhy = ihr.number_app(rows, ed)
    he = {}
    for hid, n in num.items():
        he.setdefault(str(n), []).append(hid)
    # written into the Arabic book itself: each hadith's HadeethEnc ids (the page links to them; «اسأل» reads them)
    # and its grade and takhrij as HadeethEnc gives them, letter for letter (Talal 1 Dec 15:32: the takhrij from the
    # encyclopedia, never the editor's): the row of the lowest tier, then the smallest id. Its attribution adds to
    # an-Nawawi's own words for «in the two Sahihs»; its class marks a weak hadith (none of the matched rows is).
    herows = {}
    if not only:
        for line in open(os.path.join(ROOT, 'data/processed/hadith.jsonl'), encoding='utf-8'):
            if '"lang":"ar"' not in line and '"lang": "ar"' not in line:
                continue
            r = json.loads(line)
            if r['lang'] == 'ar':
                herows[str(r['id'])] = r
    for k, h in ([] if only else book['hadiths'].items()):
        for f in ('he', 'grade', 'attribution', 'weak'):
            h.pop(f, None)
        if k in he:
            h['he'] = sorted(he[k], key=int)
            matched = sorted((herows[i] for i in h['he'] if i in herows), key=lambda r: (str(r.get('tier')), int(r['id'])))
            if matched:
                r = matched[0]
                if r.get('grade'):
                    h['grade'] = r['grade']
                if r.get('attribution'):
                    h['attribution'] = r['attribution']
                if r.get('class') in ('weak', 'mawdu', 'mixed', 'daif'):
                    h['weak'] = True
                a = DIA.sub('', r.get('attribution') or '')
                bu = 'البخاري' in a or 'متفق عليه' in a
                mu = 'مسلم' in a or 'متفق عليه' in a
                was = h.get('sahihayn')
                bu = bu or was in ('both', 'bukhari')
                mu = mu or was in ('both', 'muslim')
                if bu or mu:
                    h['sahihayn'] = 'both' if bu and mu else 'bukhari' if bu else 'muslim'
    if not only:
        json.dump(book, open(os.path.join(OUT, 'riyad-book-ar.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    if not only:
        hs = book['hadiths'].values()
        report['hadeethenc'] = {'appRowsNamingRiyad': len(rows), 'matched': len(num), 'editionHadiths': len(he), 'notMatched': dict(nwhy),
                                'gradeFromHadeethEnc': sum(1 for h in hs if h.get('grade')), 'weak': sum(1 for h in hs if h.get('weak')),
                                'sahihayn': dict(Counter(h.get('sahihayn', '-') for h in hs))}
        print('hadeethenc', report['hadeethenc'])

    def write(lang, it, fname, got):
        by = ', '.join(x for x in it['translator'] if x) or ', '.join(x for x in it['publisher'] if x) or None
        f = next(x for x in it['files'] if x['name'] == fname)
        res = {'lang': lang,
               'source': {'item': it['id'], 'url': it['url'], 'title': it['title'], 'by': by, 'file': fname, 'fileUrl': f['url'],
                          'version': (f.get('updated_at') or '')[:10], 'fetched': f.get('read')},
               'rows': {str(k): got[k] for k in sorted(got)}}
        json.dump(res, open(os.path.join(OUT, f'riyad-book-{lang}.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
        samp = dict(res, rows={str(k): got[k] for k in sorted(got)[:20]})
        json.dump(samp, open(os.path.join(SAMPLE, f'{lang}.json'), 'w'), ensure_ascii=False, indent=1)

    os.makedirs(SAMPLE, exist_ok=True)
    # books with the Arabic
    edrows = [{'id': str(n), 'text': first[n]} for n in sorted(first)]
    for lang, cfg in ihr.LANGS.items():
        if only and lang != only:
            continue
        got, why = ihr.build(lang, cfg, edrows, {}, None)
        tr = {int(k): v['text'] for k, v in got.items()}
        it = items[(lang, cfg['item'])]
        write(lang, it, cfg['file'], tr)
        report['langs'][lang] = {'item': it['id'], 'how': 'Arabic in the book', 'taken': len(tr), 'notTaken': {k: v for k, v in why.items() if k != 'the same number in the Arabic edition'}}
        print(lang, len(tr), dict(why))
    # books with no Arabic
    for lang, cfg in NOARABIC.items():
        if only and lang != only:
            continue
        lines = []
        for fn in cfg['files']:
            lines += open(os.path.join(STAGE, lang, fn + '.txt'), encoding='utf-8').read().split('\n')
        if lang == 'es':
            # «k. N» on its own line, then the hadith's text on the next lines
            secs = {}
            cur, last = None, 0
            for l in lines:
                s = l.strip()
                m = re.match(r'^\d{1,3}\. (\d{1,4})\s*$', s)
                if m and last < int(m.group(1)) <= last + 3:
                    cur = last = int(m.group(1)); secs[cur] = []; continue
                if re.match(cfg['stop'], s) and cur is not None and secs[cur]:
                    cur = None; continue
                if cur is not None and s:
                    secs[cur].append(s)
            secs = {n: '\n'.join(v) for n, v in secs.items()}
        else:
            secs = sections_numbered(lines, cfg['num'], cfg['stop'], cfg['skip'])
        proved, st = chain(first, secs, cfg['script'])
        got, why = {}, Counter()
        for n, m in sorted(proved.items()):
            t = re.sub(r'[ \t]+', ' ', secs[m]).strip()
            ratio = len(t) / max(1, len(first[n]))
            if not 0.5 <= ratio <= 6:
                why['not the translation (length)'] += 1
                continue
            got[n] = t
        it = items[(lang, cfg['item'])]
        write(lang, it, cfg['files'][0], got)
        report['langs'][lang] = {'item': it['id'], 'how': 'number, proved by the companion named', 'sections': len(secs), 'companionTest': dict(st), 'taken': len(got), 'notTaken': dict(why)}
        print(lang, len(secs), 'sections;', len(got), 'taken', dict(st), dict(why))
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    json.dump(report, open(REPORT, 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
