"""Byte check of al-Saʿdi in the languages against QuranEnc live (decision 10, decisions-1.3; source ط).

For each language, 20 ayat drawn at random (seeded by the language) from data/processed/saadi-translations.jsonl:
  - read from the pages (ur, ru, sw, tr, id): each sura page is opened again on quranenc.com, read with Python's own
    HTML parser (independent of the build's reading in scripts/ingest/quranenc-saadi-build.mjs), and every piece the
    build stored for the ayah must be, byte for byte, the text of one article on the live page (its text content, the
    whitespace at its two ends trimmed), in the same order; a tafsir piece's article must carry the label of its ayat.
  - Persian (from the API): /api/v1/translation/aya/persian_saadi/<s>/<a> must give the stored text byte for byte.
One request a second at most, with a plain User-Agent naming the app. The sample is written to
worker/test/fixtures/saadi-tr/<lang>.json (the unit test's fixtures, 20 ayat a language) and the result to
data/raw/staging-1.3/quranenc-saadi/verify.json.

  python3 -I scripts/ingest/quranenc-saadi-verify.py [lang …]
"""
import json
import os
import random
import re
import sys
import time
import urllib.request
from html.parser import HTMLParser

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
UA = 'Muslim-app/1.0 (al-Saadi tafsir byte check, one request a second)'
CONFIG = json.load(open(os.path.join(ROOT, 'web/src/config/saadi-translations.json'), encoding='utf8'))['langs']
_last = [0.0]


def get(url):
    wait = _last[0] + 1.1 - time.time()
    if wait > 0:
        time.sleep(wait)
    _last[0] = time.time()
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.status, r.read()


class Articles(HTMLParser):
    """Every <article> on the page: its class, the aya-N anchor just before it, its label and its saadi-text's text.
    A label is a <span> holding text alone (it ends at the next </span>); a saadi-text <div> holds spans alone (it ends
    at the next </div>), so a stray </span> in a text does not end it."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out = []
        self.anchor = None
        self.cur = None
        self.where = None  # 'label' | 'text' while inside them

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = a.get('class') or ''
        if tag == 'span' and self.cur is None and cls == 'saadi-anchor':
            self.anchor = a.get('id')
        elif tag == 'article':
            self.cur = {'class': cls, 'anchor': self.anchor, 'label': '', 'text': ''}
            self.anchor = None
        elif self.cur is not None and self.where is None and tag == 'span' and cls in ('saadi-aya-label', 'saadi-block-label'):
            self.where = 'label'
        elif self.cur is not None and self.where is None and tag == 'div' and cls == 'saadi-text':
            self.where = 'text'

    def handle_endtag(self, tag):
        if self.cur is None:
            return
        if tag == 'article':
            self.out.append(self.cur)
            self.cur, self.where = None, None
        elif (self.where == 'label' and tag == 'span') or (self.where == 'text' and tag == 'div'):
            self.where = None

    def handle_data(self, data):
        if self.cur is not None and self.where:
            self.cur[self.where] += data


def label_range(label):
    m = re.match(r'^\s*Verse\s+(\d+)(?:\s*-\s*(\d+))?\s*$', label)
    return (int(m.group(1)), int(m.group(2) or m.group(1))) if m else None


def main():
    langs = sys.argv[1:] or list(CONFIG)
    rows = {}
    for line in open(os.path.join(ROOT, 'data/processed/saadi-translations.jsonl'), encoding='utf8'):
        if line.strip():
            r = json.loads(line)
            rows.setdefault(r['lang'], []).append(r)
    result = {}
    fixdir = os.path.join(ROOT, 'worker/test/fixtures/saadi-tr')
    os.makedirs(fixdir, exist_ok=True)
    for lang in langs:
        c = CONFIG[lang]
        sample = sorted(random.Random('saadi-' + lang).sample(rows[lang], 20), key=lambda r: (r['sura'], r['aya']))
        ok, bad = 0, []
        if c['via'] == 'api':
            for r in sample:
                st, body = get(f"https://quranenc.com/api/v1/translation/aya/{c['key']}/{r['sura']}/{r['aya']}")
                live = json.loads(body.decode('utf8')).get('result', {}).get('translation')
                if st == 200 and isinstance(live, str) and live.encode('utf8') == r['text'].encode('utf8'):
                    ok += 1
                else:
                    bad.append(f"{r['sura']}:{r['aya']}: HTTP {st}, live text differs")
        else:
            pages = {}
            for s in sorted({r['sura'] for r in sample}):
                st, body = get(f"https://quranenc.com/en/browse/{c['key']}/{s}")
                if st != 200:
                    pages[s] = None
                    continue
                p = Articles()
                p.feed(body.decode('utf8'))
                pages[s] = [a for a in p.out if 'saadi-passage' not in a['class'].split()]
            for r in sample:
                arts = pages.get(r['sura'])
                if arts is None:
                    bad.append(f"{r['sura']}:{r['aya']}: page not read")
                    continue
                texts = [a['text'].strip() for a in arts]
                i, good = 0, True
                for part in r['parts']:
                    try:
                        j = next(k for k in range(i, len(arts)) if texts[k].encode('utf8') == part['text'].encode('utf8'))
                    except StopIteration:
                        good = False
                        bad.append(f"{r['sura']}:{r['aya']}: a {part['kind']} piece not on the live page byte for byte")
                        break
                    if part['kind'] == 'tafsir' and label_range(arts[j]['label']) != (part['from'], part['to']):
                        good = False
                        bad.append(f"{r['sura']}:{r['aya']}: label «{arts[j]['label'].strip()}» for {part['from']}-{part['to']}")
                        break
                    if part['kind'] != 'tafsir' and arts[j]['label'].strip():
                        good = False
                        bad.append(f"{r['sura']}:{r['aya']}: a {part['kind']} piece on a labelled article")
                        break
                    i = j + 1
                if good:
                    ok += 1
        result[lang] = {'key': c['key'], 'version': c['version'], 'checked': len(sample), 'equal': ok, 'differ': bad, 'ayat': [f"{r['sura']}:{r['aya']}" for r in sample]}
        print(f"{lang} {c['key']}: {ok}/{len(sample)} byte for byte" + (f"; {bad}" if bad else ''))
        fixture = {'about': f"20 ayat of {c['key']} v{c['version']} as built (data/processed/saadi-translations.jsonl; an ayah's text is its parts joined by a line break), byte-checked against QuranEnc live by scripts/ingest/quranenc-saadi-verify.py on {time.strftime('%Y-%m-%d')}", 'rows': [{k: r[k] for k in ('sura', 'aya', 'from', 'to', 'parts')} for r in sample]}
        with open(os.path.join(fixdir, f'{lang}.json'), 'w', encoding='utf8') as f:
            json.dump(fixture, f, ensure_ascii=False, indent=1)
            f.write('\n')
    out = os.path.join(ROOT, 'data/raw/staging-1.3/quranenc-saadi/verify.json')
    prev = json.load(open(out, encoding='utf8')) if os.path.exists(out) else {}
    prev.update({k: dict(v, at=time.strftime('%Y-%m-%dT%H:%M:%S%z')) for k, v in result.items()})
    with open(out, 'w', encoding='utf8') as f:
        json.dump(prev, f, ensure_ascii=False, indent=1)
    if any(v['differ'] for v in result.values()):
        sys.exit(2)


if __name__ == '__main__':
    main()
