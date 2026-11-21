# HadeethEnc Bengali v1.56.0 -> v1.59.0 (add-on 0072-add232 §1, 0072-add234 §2.2). HadeethEnc's own terms (source ب):
# the text exactly as the source gives it, its source and version named, updated with every release. Takes the official
# CSV of the release (data/raw/hadeethenc-dl/bn/bn.csv, downloaded 20 Nov 2026 from hadeethenc.com/downloads/csv) and,
# for each Bengali row of data/processed/hadith.jsonl / hadith_weak.jsonl, replaces title, hadeeth, explanation and
# hints where the release differs, and `version`. Every other field of the row (categories, Arabic fields, class, tier)
# is the row's own and stays. The CSV writes the grade and attribution inside [ ]: unwrapped, nothing else touched.
#   python3 -I scripts/ingest/hadeethenc-bn-update.py          report only (writes nothing)
#   python3 -I scripts/ingest/hadeethenc-bn-update.py --apply  rewrite the two files (a copy first: *.pre1.3.1)
import csv, io, json, os, re, shutil, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CSV = os.path.join(ROOT, 'data/raw/hadeethenc-dl/bn/bn.csv')
VER = 'v1.59.0'
raw = open(CSV, encoding='utf-8').read().split('\n')
i = next(k for k, l in enumerate(raw) if l.startswith('id,title_ar'))
assert 'v1.59.0' in '\n'.join(raw[:i]), 'the CSV is not v1.59.0'
new = {r['id']: r for r in csv.DictReader(io.StringIO('\n'.join(raw[i:])))}
unwrap = lambda s: re.sub(r'^\[(.*)\]$', r'\1', (s or '').strip(), flags=re.S)
hints = lambda s: [x.strip() for x in (s or '').split('\n') if x.strip()]
cl = lambda s: (s or '').strip()
report = {'csv': len(new), 'version': VER}
for fn in ['hadith.jsonl', 'hadith_weak.jsonl']:
    p = os.path.join(ROOT, 'data/processed', fn)
    out, ch, seen = [], {'title': 0, 'hadeeth': 0, 'explanation': 0, 'hints': 0, 'grade_or_attribution_differs': 0}, 0
    for l in open(p, encoding='utf-8'):
        if not l.strip():
            continue
        r = json.loads(l)
        if r['lang'] == 'bn':
            n = new.get(str(r['id']))
            if n:
                seen += 1
                for a, b in [('title', 'title'), ('hadeeth', 'hadith_text'), ('explanation', 'explanation')]:
                    if cl(r.get(a)) != cl(n[b]):
                        ch[a] += 1; r[a] = n[b]
                if [x.strip() for x in (r.get('hints') or []) if x.strip()] != hints(n['benefits']):
                    ch['hints'] += 1; r['hints'] = hints(n['benefits'])
                if cl(r.get('grade')) != unwrap(n['grade']) or cl(r.get('attribution')) != unwrap(n['takhrij']):
                    ch['grade_or_attribution_differs'] += 1  # reported, never applied here: class and tier were decided on the Arabic
                r['version'] = VER
        out.append(r)
    report[fn] = {'bnRowsInCsv': seen, 'changed': ch}
    if '--apply' in sys.argv:
        shutil.copy(p, p + '.pre1.3.1') if not os.path.exists(p + '.pre1.3.1') else None
        with open(p + '.tmp', 'w', encoding='utf-8') as f:
            f.write('\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in out) + '\n')
        os.replace(p + '.tmp', p)
ids = {str(json.loads(l)['id']) for fn in ['hadith.jsonl', 'hadith_weak.jsonl'] for l in open(os.path.join(ROOT, 'data/processed', fn)) if l.strip() and json.loads(l)['lang'] == 'bn'}
report['csvIdsNotInApp'] = sorted(set(new) - ids)
print(json.dumps(report, ensure_ascii=False, indent=1))
