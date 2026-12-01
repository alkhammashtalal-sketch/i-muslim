# Add-on 0072-add269 (the coordinator's lead, 1 Dec 2026): the Russian readings printed in IslamHouse item 888254
# «Молитвы Из Корана и Сунны» (its title page: «حصن المسلم من أذكار الكتاب و السنة < باللغة الروسية >», Saʿīd al-Qaḥṭānī;
# one of the translations IslamHouse lists for Hisn al-Muslim 2522; no rights page in the file; IslamHouse's written reuse
# policy in .claude/skills/sources-terms). Its meanings are taken as Russian's second edition (islamhouse-hisn-build.py
# «ru#2»); this writes, for the say410 work only (the printed-first rule), the reading the book prints before each dhikr.
# The layout: «N. "<reading in Cyrillic>"», the Arabic, then «Перевод: <meaning>». A dhikr is matched only by its Arabic
# (the Hisn build's rule: the block's letters, the entry inside it and at least 75% of it, or the reverse at 80%; one
# block, or several with the same reading). The reading is the line right before the Arabic block (blank lines aside)
# when it holds a quotation in Cyrillic letters; taken verbatim between its outer quotation marks, the book's number
# before it left out. A DOCX has no pages: `page` is null, `line` is the line in the staged text.
#   python3 scripts/ingest/islamhouse-ru-888254-readings.py   → data/hisn-pron-candidates/ru-888254.json
import importlib.util, json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
spec = importlib.util.spec_from_file_location('hisn_build', os.path.join(ROOT, 'scripts/ingest/islamhouse-hisn-build.py'))
hb = importlib.util.module_from_spec(spec); spec.loader.exec_module(hb)
FILE = 'ru_Dua_iz_korana_i_sunny.docx'
STAGED = f'data/raw/staging-1.3/islamhouse-hisn/ru/{FILE}.txt'
QUOTE = re.compile(r'^(?:\d{1,3}\s*[.)-]\s*)?["“«](?P<r>[^"“”«»]*[А-Яа-яЁё][^"“”«»]*)["”»]\s*\.?\s*$')


def main():
    E = hb.entries()
    lines = open(os.path.join(ROOT, STAGED), encoding='utf-8').read().split('\n')
    blocks = hb.blocks_of(lines)
    rows, why = {}, {}
    for e in E:
        n = hb.norm(e['ar'])
        hits = [b for b in blocks if hb.matches(n, b)]
        if not hits:
            continue
        got = []
        for b in hits:
            j = b['start'] - 1
            while j >= 0 and not lines[j].strip():
                j -= 1
            m = QUOTE.match(lines[j].strip()) if j >= 0 else None
            got.append((j, m.group('r').strip()) if m else None)
        if None in got:
            why[e['key']] = 'no printed reading right before the Arabic'
            continue
        if len({r for _, r in got}) > 1:
            why[e['key']] = 'more than one block, different readings'
            continue
        j, r = got[0]
        rows[e['key']] = {'hadith': e['hadith'], 'reading': r, 'page': None, 'line': j + 1}
    out = {
        '_about': "Add-on 0072-add269 (the coordinator's lead): the Russian reading IslamHouse item 888254 prints before each of our adhkar it holds, verbatim, matched by the dhikr's Arabic. Candidates for the say410 work (the printed-first rule); not read by the app. Built by scripts/ingest/islamhouse-ru-888254-readings.py from the staged text (outside git).",
        'lang': 'ru',
        'source': {'item': 888254, 'url': 'https://islamhouse.com/ru/books/888254/', 'title': 'Молитвы Из Корана и Сунны', 'by': 'Саид ибн Али ибн Вахб', 'file': FILE, 'staged': STAGED},
        'rows': dict(sorted(rows.items())),
        'notTaken': dict(sorted(why.items())),
    }
    os.makedirs(os.path.join(ROOT, 'data/hisn-pron-candidates'), exist_ok=True)
    with open(os.path.join(ROOT, 'data/hisn-pron-candidates/ru-888254.json'), 'w') as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1); fh.write('\n')
    print(len(rows), 'readings;', len(why), 'matched without one')


if __name__ == '__main__':
    main()
