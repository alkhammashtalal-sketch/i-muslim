# Add-on 0072-add269 (Talal, 1 December 2026 02:37): «جرد شامل قبل/بعد لكل لغة مخدومة». For every served language
# (data/served-langs.json) and every kind of religious text the app shows, how many items reach the reader with a human
# meaning in the reader's language, how many with the English edition under «لا ترجمة معتمدة», and how many with none.
# Read only, no network; Python standard library only.
#
# The kinds and their rule (the app's own: web/src/v2/daily/mawaqif/say-model.ts for the adhkar; the Worker's HadeethEnc
# rows, worker/src/hadith.ts, for every hadith-backed card):
#   adhkar        the 163 adhkar of the lists, categories and mawaqif (scripts/ingest/islamhouse-hisn-build.py
#                 entries()) and the tasbih's 5 words. Under the dhikr: «book» Hisn al-Muslim's edition in the language
#                 (data/hisn-meanings), «hde» HadeethEnc's own title of the dhikr's hadith (data/hadeethenc-dhikr), else
#                 «en» (the line, and the English edition's meaning under it) or «none». Apart, «hadithTr»: the dhikr's
#                 hadith has HadeethEnc's translation in the language (the card shows the hadith whole under the box).
#   qudsi         the 164 hadiths of «الحديث القدسي لليوم» (data/qudsi-1.3.json): human where the reviewed HadeethEnc
#                 match has the language's row.
#   hadith        the 3,573 hadiths shown in Arabic (HadeethEnc rows per language).
#   ayah          the 6,236 ayat: QuranEnc's (or (أ)'s) meaning in the language (data/served-langs.json meanings.rows).
#   dailyAyat     the 67 ayat of the ayah of the day (data/daily-ayat.json): as ayah.
#   names         the 99 Names' meaning line (data/names-i18n/<lang>.json meaning, `human`).
#   namesDuas     the duas under the Names (data/names-daily.json duas): ayah or HadeethEnc hadith.
#   daily         the hadith-backed daily cards: rain and after-rain (sky-rain, sky-after-rain), the tasbih after the
#                 prayer (tasbih-after-prayer), the calendar days, the fasting days, the reminders, the starter stories.
# Writes --out <file.json> (machine readable) and --md <file.md> (the table); prints the table.
#   python3 scripts/audit/human-inventory-269.py --out x.json --md x.md [--hadith-extra data/processed/hadith-add269.jsonl]
import importlib.util, json, os, re, sys, glob
from collections import defaultdict, Counter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PROC = os.environ.get('PROCESSED_DIR') or os.path.join(ROOT, 'data/processed')
J = lambda p: json.load(open(os.path.join(ROOT, p)))
args = sys.argv[1:]
opt = lambda k: args[args.index(k) + 1] if k in args else None

SERVED = [l['code'] for l in J('data/served-langs.json')['langs']]
AYAT_ROWS = {l['code']: (l.get('meanings') or {}).get('rows', 0) for l in J('data/served-langs.json')['langs']}
NON_AR = [l for l in SERVED if l != 'ar']

# -- HadeethEnc rows: which languages each hadith has (the line's head carries lang and id)
HEAD = re.compile(r'^\{"lang":"([a-z]+)","version":(?:"[^"]*"|null),"id":"(\d+)"')
HAS = defaultdict(set)
files = ['hadith.jsonl', 'hadith_weak.jsonl', 'hadith-add216.jsonl', 'hadith_weak-add216.jsonl']
extra = [x for x in (opt('--hadith-extra') or '').split(',') if x]
for f in files + extra:
    p = f if os.path.isabs(f) else os.path.join(PROC, os.path.basename(f))
    if not os.path.exists(p):
        continue
    with open(p) as fh:
        for line in fh:
            m = HEAD.match(line)
            if not m:
                r = json.loads(line); HAS[str(r['id'])].add(r['lang']); continue
            HAS[m.group(2)].add(m.group(1))
SHOWN = [i for i, ls in HAS.items() if 'ar' in ls]
has = lambda l, hid: l in HAS.get(str(hid), ())

# -- the adhkar entries, as the Hisn build makes them
spec = importlib.util.spec_from_file_location('hisn_build', os.path.join(ROOT, 'scripts/ingest/islamhouse-hisn-build.py'))
hb = importlib.util.module_from_spec(spec); spec.loader.exec_module(hb)
ENTRIES = hb.entries()
tas = J('data/tasbih-after-prayer.json')
for i, w in enumerate(tas['words']):
    ENTRIES.append({'key': f'tasbih:w{i}', 'hadith': w['id'], 'where': 'tasbih', 'ar': w.get('cut') or w['phrase']})

def rows_of(d, l):
    p = os.path.join(ROOT, d, f'{l}.json')
    return json.load(open(p))['rows'] if os.path.exists(p) else {}

# (Talal, 1 Dec 2026 10:33: and binwahaf.com's edition, data/hisn-meanings-bw, after the two)
HISN = {l: {**rows_of('data/hisn-meanings-bw', l), **rows_of('data/hisn-meanings-2', l), **rows_of('data/hisn-meanings', l)} for l in SERVED}
HDE = {l: rows_of('data/hadeethenc-dhikr', l) for l in SERVED}
BOOKS = {l: rows_of('data/dhikr-books', l) for l in SERVED}
EN_HAS = lambda k: bool(HISN['en'].get(k)) or bool((HDE['en'].get(k) or {}).get('meaning'))

def adhkar_cls(l, e):
    k = e['key']
    if HISN[l].get(k):
        return 'book'
    if (HDE[l].get(k) or {}).get('meaning'):
        return 'hde'
    if BOOKS[l].get(k):
        return 'book'
    if l == 'en':
        return 'none'
    return 'en' if EN_HAS(k) else 'none'

out = {'about': 'add-on 0072-add269 inventory (scripts/audit/human-inventory-269.py)', 'langs': SERVED, 'kinds': {}, 'adhkarItems': {}, 'gaps': {}}
K = out['kinds']

def put(kind, l, cls, n=1):
    K.setdefault(kind, {}).setdefault(l, Counter())[cls] += n

for l in NON_AR:
    for e in ENTRIES:
        c = adhkar_cls(l, e)
        put('adhkar', l, c)
        ht = has(l, e['hadith'])
        put('adhkarWithHadithTr', l, 'human' if c in ('book', 'hde') or ht else c)
        if c not in ('book', 'hde'):
            out['gaps'].setdefault(l, []).append({'key': e['key'], 'hadith': e['hadith'], 'where': e['where'], 'ar': e['ar'], 'line': c, 'hadithTr': ht})
out['adhkarItems'] = [{'key': e['key'], 'hadith': e['hadith'], 'where': e['where'], 'ar': e['ar']} for e in ENTRIES]

qudsi = J('data/qudsi-1.3.json')['rows']
for l in NON_AR:
    for r in qudsi:
        hid = (r.get('hadeethenc') or {}).get('id')
        put('qudsi', l, 'human' if hid and has(l, hid) else ('en' if hid and has('en', hid) and l != 'en' else 'none'))
    n = sum(1 for i in SHOWN if has(l, i))
    put('hadith', l, 'human', n); put('hadith', l, 'none', len(SHOWN) - n)
    put('ayah', l, 'human', AYAT_ROWS.get(l, 0)); put('ayah', l, 'en', 6236 - AYAT_ROWS.get(l, 0))

daily = J('data/daily-ayat.json')['ayat']
for l in NON_AR:
    put('dailyAyat', l, 'human' if AYAT_ROWS.get(l, 0) >= 6236 else 'en', len(daily))

names = J('data/names-daily.json')['entries']
for l in NON_AR:
    p = os.path.join(ROOT, 'data/names-i18n', f'{l}.json')
    gl = json.load(open(p)).get('meaning', {}) if os.path.exists(p) else {}
    for e in names:
        g = gl.get(str(e['n']))
        put('names', l, 'human' if g and g.get('human') else ('machine' if g else 'none'))
        for d in e.get('duas') or []:
            if d.get('kind') == 'hadith':
                put('namesDuas', l, 'human' if has(l, d['id']) else ('en' if has('en', d['id']) and l != 'en' else 'none'))
            else:
                put('namesDuas', l, 'human' if AYAT_ROWS.get(l, 0) >= 6236 else 'en')

ids = [J('data/sky-rain.json')['id'], J('data/sky-after-rain.json')['id'], tas['id'], tas['alt']['id']]
ids += [e['hadith_id'] for e in J('data/calendar-events.json')['events']]
ids += [v['id'] for v in J('data/fasting-days.json')['reasons'].values()]
ids += [v['id'] for v in J('data/reminders.json')['hadiths'].values()]
for st in J('data/starter-stories.json')['steps'].values():
    ids += list(st.get('stories') or [])
for l in NON_AR:
    for hid in ids:
        put('daily', l, 'human' if has(l, hid) else ('en' if has('en', hid) and l != 'en' else 'none'))

# -- tables
KINDS = ['adhkar', 'adhkarWithHadithTr', 'qudsi', 'hadith', 'ayah', 'dailyAyat', 'names', 'namesDuas', 'daily']
def cell(kind, l):
    c = K.get(kind, {}).get(l, Counter())
    h = c['book'] + c['hde'] + c['human']
    return h, c['en'], c['none'] + c['machine']
totals = {}
for kind in KINDS:
    for l in NON_AR:
        h, e, n = cell(kind, l)
        totals.setdefault(l, {})[kind] = {'human': h, 'en': e, 'none': n, **({'book': K[kind][l]['book'], 'hde': K[kind][l]['hde']} if kind == 'adhkar' else {})}
out['totals'] = totals
out['adhkarTotal'] = len(ENTRIES)
out['hadithShown'] = len(SHOWN)

lines = ['| lang | ' + ' | '.join(KINDS) + ' |', '|---|' + '---|' * len(KINDS)]
for l in NON_AR:
    lines.append(f'| {l} | ' + ' | '.join('{}/{}/{}'.format(*cell(k, l)) for k in KINDS) + ' |')
sums = {k: [sum(cell(k, l)[i] for l in NON_AR) for i in range(3)] for k in KINDS}
lines.append('| **all** | ' + ' | '.join('{}/{}/{}'.format(*sums[k]) for k in KINDS) + ' |')
out['sums'] = sums
md = '\n'.join(lines)
if opt('--out'):
    json.dump(out, open(opt('--out'), 'w'), ensure_ascii=False, indent=1)
if opt('--md'):
    open(opt('--md'), 'w').write(md + '\n')
print(f'adhkar items: {len(ENTRIES)}; hadiths shown: {len(SHOWN)}; cells: human/en/none')
print(md)
