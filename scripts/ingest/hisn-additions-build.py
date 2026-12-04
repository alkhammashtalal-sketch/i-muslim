# Add-on 0072-add279 batch 2 (the coordinator's decision of 5 Dec, from Talal's add279 §3: «HadeethEnc، حصن المسلم من
# IslamHouse، الدرر للتحقق»): the adhkar of «النوم» and «الاستيقاظ» in «حصن المسلم» that HadeethEnc does not have, from the
# book's Arabic original on IslamHouse (item 2522, https://islamhouse.com/ar/books/2522/, its DOCX as fetched into
# data/raw/staging-1.3/islamhouse-hisn/ar), letter for letter: the dhikr's words (a saying), or the ayat it names (a
# recitation: its text is never taken from here but from source (أ) in the app, by sura and ayah), and the book's own
# footnote (its takhrij, and the reward where the footnote states it), as written. No grade is added: the takhrij is the
# book's. Each one waits for its check on dorar.net (read only, under its terms) and the coordinator's review: `status`.
#   python3 scripts/ingest/hisn-additions-build.py           writes data/hisn-additions.json
#   python3 scripts/ingest/hisn-additions-build.py --check   exit 1 when the file differs from what the book gives
# Reads data/raw (outside git); checked again by worker/test/hisn-additions-0072-add279.test.ts when it is there.
import html, json, os, re, sys, zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DOCX = os.path.join(ROOT, 'data/raw/staging-1.3/islamhouse-hisn/ar/ar_Hisn_Almuslim.docx')
OUT = os.path.join(ROOT, 'data/hisn-additions.json')
MARKS = re.compile(r'[ً-ْٰـ]')

# What is taken: the book's running number of the dhikr, the situation, and for a recitation its sura and ayat (source أ).
WANT = [
    {'book': 100, 'situation': 'sleep', 'kind': 'quran', 'quran': [{'s': 2, 'from': 255, 'to': 255}]},
    {'book': 3, 'situation': 'waking', 'kind': 'say'},
    {'book': 4, 'situation': 'waking', 'kind': 'quran', 'quran': [{'s': 3, 'from': 190, 'to': 200}]},
]


def paragraphs():
    z = zipfile.ZipFile(DOCX)
    notes = {}
    for m in re.finditer(r'<w:footnote [^>]*w:id="(-?\d+)"[^>]*>(.*?)</w:footnote>', z.read('word/footnotes.xml').decode('utf-8'), re.S):
        notes[m.group(1)] = html.unescape(''.join(re.findall(r'<w:t[^>]*>(.*?)</w:t>', m.group(2), re.S))).strip()
    out = []
    for p in re.findall(r'<w:p[ >].*?</w:p>', z.read('word/document.xml').decode('utf-8'), re.S):
        txt, refs = '', []
        for m in re.finditer(r'<w:t[^>]*>(.*?)</w:t>|<w:footnoteReference [^>]*w:id="(\d+)"', p, re.S):
            if m.group(1) is not None:
                txt += html.unescape(m.group(1))
            else:
                txt += '⁣'  # the footnote's place
                refs.append(m.group(2))
        if txt.strip():
            out.append((txt, refs))
    return out, notes


def footnote(t):
    # the book prints «()» before each footnote's text: the mark, not its words
    return re.sub(r'^\(\)\s*', '', t).strip()


def build():
    paras, notes = paragraphs()
    chapters = {'sleep': 'أذكار النوم', 'waking': 'أذكار الاستيقاظ من النوم'}
    starts = {k: next(i for i, (t, _) in enumerate(paras) if MARKS.sub('', t).strip().endswith(v) or v in MARKS.sub('', t)) for k, v in chapters.items()}
    items = []
    for w in WANT:
        i0 = starts[w['situation']]
        # the dhikr's paragraph: the book's own numbering «(n)» or «n-» after the chapter's title
        k = next(i for i in range(i0 + 1, i0 + 30) if re.match(r'^\s*%d-\(' % w['book'], paras[i][0]))
        text, refs = paras[k]
        num = re.match(r'^\s*(\d+)-\((\d+)\)\s*', text)
        body = text[num.end():] if num else text
        item = {'book': int(num.group(1)), 'n': int(num.group(2)), 'situation': w['situation'], 'kind': w['kind']}
        if w['kind'] == 'say':
            m = re.search(r'\(\((.*?)\)\)', body, re.S)
            item['words'] = m.group(1).strip()
        else:
            item['quran'] = w['quran']
        item['footnote'] = footnote(notes[refs[-1]]) if refs else None
        items.append(item)
    return {
        '_about': 'Add-on 0072-add279 batch 2: the adhkar of «النوم» and «الاستيقاظ» in «حصن المسلم» that HadeethEnc does not have, from the Arabic original on IslamHouse (item 2522), letter for letter (scripts/ingest/hisn-additions-build.py): `words` the dhikr as the book writes it (a saying), or `quran` the sura and ayat it recites (the text from source (أ) in the app, never from here); `footnote` the book’s own takhrij (and reward, where it states one), as written; no grade of ours. `book` the book’s running number, `n` its number in the chapter. Not in the app: each waits for its check on dorar.net and the coordinator’s review (`status`).',
        'source': {'item': 2522, 'url': 'https://islamhouse.com/ar/books/2522/', 'file': 'https://d1.islamhouse.com/data/ar/ih_books/single_01/ar_Hisn_Almuslim.docx', 'title': 'حصن المسلم من أذكار الكتاب والسنة', 'by': 'سعيد بن علي بن وهف القحطاني'},
        'status': 'blocked',
        'dorar': 'dorar.net/hadith/search answered 403 (Cloudflare: «Sorry, you have been blocked») to curl and to WebFetch on 5 Dec 2026; not checked',
        'items': items,
    }


if __name__ == '__main__':
    doc = build()
    body = json.dumps(doc, ensure_ascii=False, indent=1) + '\n'
    if '--check' in sys.argv:
        have = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
        norm = lambda t: re.sub(r'"status": "[a-z]+"', '"status": ""', t)
        sys.exit(0 if norm(have) == norm(body) else 1)
    open(OUT, 'w', encoding='utf-8').write(body)
    print(json.dumps([{k: (v[:60] if isinstance(v, str) else v) for k, v in x.items()} for x in doc['items']], ensure_ascii=False, indent=1))
