# Add-on 0072-add269 (Talal, 1 December 2026 02:37: «كل طبعة بشرية منشورة لكل ذكر»): other IslamHouse books of adhkar in a
# served language, for the adhkar that have no human meaning there yet (neither Hisn al-Muslim's edition nor HadeethEnc's
# title). The same rule as Hisn al-Muslim's build (scripts/ingest/islamhouse-hisn-build.py: the dhikr's Arabic block in
# the book, matched letter for letter with the diacritics taken away, one block or several with the same meaning; the
# meaning the paragraph the book's layout puts after it, verbatim, only the book's quotation marks round it and its
# reference after it left out). Each book's layout rule is written below with what it takes; a paragraph the rule cannot
# be sure of is left out and counted. Python standard library only; reads the text beside each book file
# (scripts/ingest/islamhouse-dhikr-scan.py wrote it) in data/raw/staging-1.3/islamhouse-dhikr/<lang>/<item>/ and the
# catalogue's metadata (catalog.json, MANIFEST.json there).
#   python3 scripts/ingest/islamhouse-dhikr-books-build.py [--dump <lang>:<item>]
# Writes data/dhikr-books/<lang>.json (what the app shows, web/src/v2/daily/mawaqif/say-model.ts after HadeethEnc), and
# data/samples/islamhouse-dhikr-books/<lang>.json (up to 20 rows with the staged file and line, for the unit test), and
# relay/w1/0072-review-queue/add269/books-report.json.
import importlib.util, json, os, re, sys
from collections import Counter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
spec = importlib.util.spec_from_file_location('hisn_build', os.path.join(ROOT, 'scripts/ingest/islamhouse-hisn-build.py'))
hb = importlib.util.module_from_spec(spec); spec.loader.exec_module(hb)
STAGE = os.path.join(ROOT, 'data/raw/staging-1.3/islamhouse-dhikr')
REPORT = os.path.join(ROOT, 'relay/w1/0072-review-queue/add269/books-report.json')

# The Bengali book closes each meaning with ’ and writes its source after it («…করুন’ (মুসলিম, হা/৫৯১)।», «(সূরা আল-বাকারাহ
# :২০১)»): the meaning ends at its last ’, what follows is the reference, not the meaning
BN_REF = r'’[^’]*$'
BOOKS = [
    # Bengali 2838069 «মুমিনের দু‘আ» (DOCX): the Arabic, then the meaning in ‘…’ with its reference after it
    {'lang': 'bn', 'item': 2838069, 'pick': 'prefix:‘', 'num': None, 'mustEnd': r'’', 'lead': r'^‘\s*', 'tail': BN_REF},
]


def ensure_file(b):
    man = json.load(open(os.path.join(STAGE, 'MANIFEST.json')))['files'][f"{b['lang']}/{b['item']}"]
    b.setdefault('file', f"{b['item']}/{os.path.basename(man['file'])}")
    return man


def main():
    dump = sys.argv[sys.argv.index('--dump') + 1] if '--dump' in sys.argv else None
    E = hb.entries()
    tas = json.load(open(os.path.join(ROOT, 'data/tasbih-after-prayer.json')))
    for i, w in enumerate(tas['words']):
        E.append({'key': f'tasbih:w{i}', 'hadith': w['id'], 'where': 'tasbih', 'ar': w.get('cut') or w['phrase']})
    hb.STAGE = STAGE
    cat = json.load(open(os.path.join(STAGE, 'catalog.json')))
    out, samples, report = {}, {}, {'built': None, 'books': {}}
    for b in BOOKS:
        key = f"{b['lang']}:{b['item']}"
        if dump and key != dump:
            continue
        man = ensure_file(b)
        rows, misses = hb.build(b['lang'], b, E, dump=bool(dump))
        it = next(x for x in cat['langs'][b['lang']]['items'] if x['id'] == b['item'])
        report['books'][key] = {'title': it['title'], 'matched': len(rows), 'of': len(E), 'notTaken': dict(misses)}
        print(key, len(rows), 'of', len(E), dict(misses))
        if dump:
            continue
        lang = b['lang']
        # only the adhkar with no human meaning in the language yet: Hisn al-Muslim (both editions) or HadeethEnc's title
        have = set()
        for d in ('data/hisn-meanings', 'data/hisn-meanings-2'):
            p = os.path.join(ROOT, d, f'{lang}.json')
            if os.path.exists(p):
                have |= set(json.load(open(p))['rows'])
        p = os.path.join(ROOT, 'data/hadeethenc-dhikr', f'{lang}.json')
        if os.path.exists(p):
            have |= {k for k, v in json.load(open(p))['rows'].items() if v.get('meaning')}
        doc = out.setdefault(lang, {'lang': lang, 'sources': {}, 'rows': {}})
        smp = samples.setdefault(lang, [])
        tr = [p['title'] for p in it['prepared_by'] if p['kind'] == 'translator' and p.get('title')]
        pub = [p['title'] for p in it['prepared_by'] if p['kind'] in ('publisher', 'source') and p.get('title')]
        doc['sources'][str(b['item'])] = {
            'item': b['item'], 'url': f"https://islamhouse.com/{lang}/books/{b['item']}/", 'title': it['title'],
            'by': ', '.join(tr) if tr else (pub[0] if pub else None), 'file': os.path.basename(man['file']), 'fileUrl': man['url'],
            'version': (it.get('update_date') or it.get('add_date') or man['fetched']), 'fetched': man['fetched'],
        }
        taken = 0
        for k, v in sorted(rows.items()):
            if k in have or k in doc['rows']:
                continue
            doc['rows'][k] = {'text': v['text'], 'item': b['item']}
            taken += 1
            if len(smp) < 20:
                smp.append({'key': k, 'text': v['text'], 'line': v['line'], 'arLine': v['arLine'], 'staged': f"data/raw/staging-1.3/islamhouse-dhikr/{lang}/{b['file']}.txt"})
        report['books'][key]['taken'] = taken
    if dump:
        return
    os.makedirs(os.path.join(ROOT, 'data/dhikr-books'), exist_ok=True)
    os.makedirs(os.path.join(ROOT, 'data/samples/islamhouse-dhikr-books'), exist_ok=True)
    for lang, doc in out.items():
        if not doc['rows']:
            continue
        doc = {'_about': "Add-on 0072-add269: other IslamHouse books of adhkar in this language, each row a dhikr's meaning in the book (`item`, a key of `sources`), verbatim, for the adhkar with no human meaning here from Hisn al-Muslim or HadeethEnc. Keys as data/hisn-meanings. Built by scripts/ingest/islamhouse-dhikr-books-build.py from data/raw/staging-1.3/islamhouse-dhikr (outside git); checked by worker/test/dhikr-books-0072-add269.test.ts.", **doc,
               'rows': dict(sorted(doc['rows'].items()))}
        with open(os.path.join(ROOT, 'data/dhikr-books', f'{lang}.json'), 'w') as fh:
            json.dump(doc, fh, ensure_ascii=False, indent=1); fh.write('\n')
        with open(os.path.join(ROOT, 'data/samples/islamhouse-dhikr-books', f'{lang}.json'), 'w') as fh:
            json.dump({'lang': lang, 'rows': samples[lang]}, fh, ensure_ascii=False, indent=1); fh.write('\n')
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    json.dump(report, open(REPORT, 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
