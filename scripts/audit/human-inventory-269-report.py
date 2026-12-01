# Add-on 0072-add269: the before → after report of scripts/audit/human-inventory-269.py, and the list for Talal of every
# dhikr with no human meaning in a language, with the places searched (relay/w1/0072-review-queue/add269/search.json,
# written by the search). Python standard library only; reads the two inventory files.
#   python3 scripts/audit/human-inventory-269-report.py <before.json> <after.json> <search.json> <out.md> <out-noedition.md> [--pending ur,bn,…]
import json, sys

before, after, search = (json.load(open(p)) for p in sys.argv[1:4])
out_md, out_ne = sys.argv[4], sys.argv[5]
pending = set(sys.argv[sys.argv.index('--pending') + 1].split(',')) if '--pending' in sys.argv else set()
KINDS = ['adhkar', 'adhkarWithHadithTr', 'qudsi', 'hadith', 'ayah', 'dailyAyat', 'names', 'namesDuas', 'daily']
LABEL = {
    'adhkar': 'adhkar: the line under the dhikr (168)',
    'adhkarWithHadithTr': 'adhkar: with the hadith’s own translation in the card (168)',
    'qudsi': 'qudsi of the day (164)',
    'hadith': 'hadiths shown (3,573)',
    'ayah': 'ayat (6,236)',
    'dailyAyat': 'ayah of the day (67)',
    'names': 'Names: meaning line (99; third number = machine «method 2», not human)',
    'namesDuas': 'Names: their duas (46)',
    'daily': 'hadith cards: rain, after-rain, tasbih after prayer, calendar, fasting, reminders, stories (73)',
}
langs = [l for l in after['langs'] if l != 'ar']
t = lambda d, k, l: d['totals'].get(l, {}).get(k, {'human': 0, 'en': 0, 'none': 0})
md = ['# add269 — human meaning per served language and text kind, before → after', '',
      'Cells: **human / English edition under «لا ترجمة معتمدة» / none**, before → after. Languages marked ⏳ are being OCR’d by ocr269 '
      '(their adhkar numbers will change when its rows land). Built by `scripts/audit/human-inventory-269.py` and '
      '`scripts/audit/human-inventory-269-report.py`.', '']
md.append('## Totals over the 67 served languages (Arabic aside)')
md.append('| kind | before | after | gained human |')
md.append('|---|---|---|---|')
for k in KINDS:
    b = before['sums'][k]; a = after['sums'][k]
    md.append(f'| {LABEL[k]} | {b[0]}/{b[1]}/{b[2]} | {a[0]}/{a[1]}/{a[2]} | {a[0] - b[0]:+d} |')
md.append('')
for k in KINDS:
    md.append(f'## {LABEL[k]}')
    md.append('| lang | before | after | Δ human |')
    md.append('|---|---|---|---|')
    for l in langs:
        b = t(before, k, l); a = t(after, k, l)
        mark = ' ⏳' if l in pending else ''
        md.append(f"| {l}{mark} | {b['human']}/{b['en']}/{b['none']} | {a['human']}/{a['en']}/{a['none']} | {a['human'] - b['human']:+d} |")
    md.append('')
open(out_md, 'w').write('\n'.join(md) + '\n')

# the list for Talal: per language, the adhkar with no human meaning anywhere searched (the line under the dhikr and the
# hadith's own translation both absent), and those whose only human meaning is the hadith's translation in the card
ne = ['# add269 — the adhkar with no published human meaning found, per language', '',
      'For Talal (his order of 1 Dec 02:37: «وما لا طبعة له في الدنيا: يبقى الإنجليزي، ويُرفع لطلال بالعدد واللغة مع اسم كل ذكر»). '
      '«none»: no human meaning of the dhikr in the language in any place searched — the line under it shows «لا ترجمة معتمدة» '
      'and the English edition where there is one. «card only»: no line-level meaning, but the hadith the dhikr is from has '
      'HadeethEnc’s human translation in the language, shown whole in the same card. Places searched for each language are '
      'listed under it; the search record is `add269/search.json`.', '']
items = {e['key']: e for e in after['adhkarItems']}
summary = []
for l in langs:
    g = after['gaps'].get(l, [])
    none = [x for x in g if not x['hadithTr']]
    card = [x for x in g if x['hadithTr']]
    summary.append((l, len(none), len(card)))
ne.append('| lang | none | card only |')
ne.append('|---|---|---|')
for l, n, c in summary:
    ne.append(f"| {l}{' ⏳' if l in pending else ''} | {n} | {c} |")
ne.append(f"| **all** | {sum(x[1] for x in summary)} | {sum(x[2] for x in summary)} |")
ne.append('')
for l in langs:
    g = after['gaps'].get(l, [])
    if not g:
        continue
    s = search.get('langs', {}).get(l, {})
    ne.append(f"## {l}{' ⏳ (pending OCR)' if l in pending else ''} — none {sum(1 for x in g if not x['hadithTr'])}, card only {sum(1 for x in g if x['hadithTr'])}")
    for line in s.get('searched', []):
        ne.append(f'- searched: {line}')
    ne.append('')
    ne.append('| key | hadith | the dhikr (Arabic, first words) | meaning |')
    ne.append('|---|---|---|---|')
    for x in g:
        ar = x['ar'][:60] + ('…' if len(x['ar']) > 60 else '')
        ne.append(f"| {x['key']} | {x['hadith']} | {ar} | {'card only' if x['hadithTr'] else 'none'}{' (EN under the line)' if x['line'] == 'en' else ''} |")
    ne.append('')
open(out_ne, 'w').write('\n'.join(ne) + '\n')
print('written', out_md, out_ne)
