# Talal, 1 Dec 2026 10:33 (binwahaf.com and islam.nu): the reading an edition prints between a dhikr's Arabic and its
# meaning, verbatim, as candidates for the printed-first rule (decision 410); not read by the app, and the pronunciation
# files (data/hisn-pron) are not touched. The same edition, block and match as the meaning (scripts/ingest/
# islamhouse-hisn-build.py: build(), one confident block); the reading is the paragraph after the block that the build
# passed over as the reading (its `translit` rule), its quotation marks round the whole of it and its footnote mark left
# out (layout). Each with `same`: difflib's ratio (autojunk off) to the rule's own reading of the same vowelled Arabic in
# the script (data/dhikr-say-auto), for the reviewer.
#   python3 scripts/ingest/bw34-readings.py   → data/hisn-pron-candidates/uz-binwahaf.json, sv-islamnu.json
# Reads the staged texts (outside git) as the build does.
import difflib, importlib.util, json, os, re, unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
spec = importlib.util.spec_from_file_location('hisn_build', os.path.join(ROOT, 'scripts/ingest/islamhouse-hisn-build.py'))
hb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hb)

# key → (out name, the rule's script file)
WHICH = {'uz@bw': ('uz-binwahaf', 'CyrlUz'), 'sv': ('sv-islamnu', 'Latn')}


def sounds(t):
    return re.sub(r'[\s\-‐·・,.:;!?«»"“”ˮ()\'’‘ʼ´`\[\]]', '', unicodedata.normalize('NFC', t)).lower()


def main():
    E = hb.entries()
    ar_of = {e['key']: e for e in E}
    W = hb.arabic_original()
    for e in E:
        en = hb.norm(e['ar'])
        ns = {k for k, w in W.items() if len(en) >= 6 and ((en in w and len(en) / len(w) >= 0.75) or (w in en and len(w) / len(en) >= 0.8))}
        if ns:
            hb.AR_MAP[e['key']] = ns
    for key, (name, script) in WHICH.items():
        cfg = hb.LANGS[key]
        lang = cfg.get('lang', key)
        rows, _ = hb.build(lang, cfg, E)
        src = os.path.join(hb.stage_of(cfg), lang, cfg['file'] + cfg.get('ext', '.txt'))
        lines = open(src).read().split('\n')
        blocks = hb.blocks_of(lines, cfg.get('harakat', False), cfg.get('join', True))
        starts = {i for b in blocks for i in range(b['start'], b['end'] + 1)}
        rule = json.load(open(os.path.join(ROOT, 'data/dhikr-say-auto', f'{script}.json')))['rows']
        out = {}
        for k, r in sorted(rows.items()):
            b = next(x for x in blocks if x['start'] == r['arLine'] - 1)
            for p in hb.pdf_paras(cfg, lines, b, starts, cfg.get('limit', 40))[:2]:
                t = ' '.join(p['lines'])
                if not (cfg.get('translit') and len(re.findall(cfg['translit'], t)) >= 0.15 * max(1, len(t.split()))):
                    continue
                if p['start'] >= r['line'] - 1:
                    break
                t = re.sub(r'\s*\(\d{1,2}\)\s*\.?$', '', t).strip()
                t = re.sub(r'(?<=[.!?”"ˮ])\d{1,3}(\s+\d{1,3})*$', '', t).strip()
                t = hb.strip_wrap(t)
                m = re.fullmatch(r'[“"«](.*)[”"ˮ»]\s*\.?', t, re.S)
                t = (m.group(1) if m else t).strip()
                if re.search(r'[ء-ي]', t) or len(t) < 3:
                    break
                same = difflib.SequenceMatcher(None, sounds(t), sounds(rule.get(k, '')), autojunk=False).ratio() if rule.get(k) else None
                out[k] = {'hadith': ar_of[k]['hadith'], 'reading': t, 'line': p['start'] + 1, 'page': hb.page_of(lines, p['start']),
                          **({'same': round(same, 2)} if same is not None else {})}
                break
        it = json.load(open(os.path.join(hb.STAGE_BW, 'MANIFEST-binwahaf.json')))['items'] if cfg.get('site') else None
        if cfg.get('site'):
            i = next(x for x in it if x['lang'] == lang)
            source = {'site': 'binwahaf.com', 'item': 854, 'url': i['url'], 'file': cfg['file']}
        else:
            source = {'item': cfg['item'], 'url': f'https://islamhouse.com/{lang}/books/{cfg["item"]}/', 'by': cfg.get('by'), 'file': cfg['file']}
        source['staged'] = os.path.relpath(src, ROOT)
        doc = {'_about': f"Talal, 1 Dec 2026 10:33: the reading this edition prints before each of our adhkar it holds, verbatim, matched by the dhikr's Arabic as its meaning is (scripts/ingest/islamhouse-hisn-build.py). Candidates for the printed-first rule (decision 410); not read by the app. `same`: closeness to the rule's own reading (data/dhikr-say-auto/{script}.json), for the reviewer. Built by scripts/ingest/bw34-readings.py from the staged text (outside git).",
               'lang': lang, 'source': source, 'rows': out}
        os.makedirs(os.path.join(ROOT, 'data/hisn-pron-candidates'), exist_ok=True)
        with open(os.path.join(ROOT, 'data/hisn-pron-candidates', f'{name}.json'), 'w') as fh:
            json.dump(doc, fh, ensure_ascii=False, indent=1); fh.write('\n')
        print(name, len(out), 'of', len(rows))


if __name__ == '__main__':
    main()
