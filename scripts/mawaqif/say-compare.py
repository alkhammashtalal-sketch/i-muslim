# Add-on 0072-add266 §2ج: before choosing how the rule's reading is spelt in the non-Latin scripts, two tested open tools
# are compared with the app's own reviewed schemes (scripts/names/pron.mjs, used by scripts/mawaqif/say-auto.mjs) on 20
# adhkar whose pronunciation is known: the reading Hisn al-Muslim prints in its English edition (data/hisn-pron/en.json,
# IslamHouse). Nothing here is shown in the app; it decides which speller the app uses, and prints the evidence.
#
#   tools  house        the app's schemes (data/dhikr-say-auto/<Script>.json, from the same phonemic form)
#          aksharamukha Aksharamukha 2.3 (AGPL-3.0), ISO 15919 input → the script (Indic, Thai, Ethiopic, Russian Cyrillic)
#          sanscript    indic_transliteration 2.3 (MIT), ISO 15919 → Devanagari, Bengali, Tamil, Malayalam
#          gost         transliterate 1.10 (GPL-2.0/LGPL-2.1), Latin → Russian Cyrillic (the GOST-style table)
#   score 1 (native)  the fairest: each tool's spelling of a phrase beside the reading HadeethEnc's own translators
#          wrote in that script for the same words (hi, bn, ru rows of hadiths 5475, 6259, 10947, 10948, 3167, below,
#          verbatim), compared letter by letter in the script (spaces, hyphens, the nukta and apostrophes left out).
#   score 2 (round trip)  each spelling is read back to Latin by every reverse tool that knows the script (Aksharamukha and
#          sanscript), both sides cut to the sounds the script can tell apart (s for th s ṣ; z for dh z ḍ ẓ; k for q k kh;
#          h for ḥ h; no ʿ ʾ; one letter for a doubled one; a i u for the long and short), and compared with the printed
#          reading the same way (difflib's ratio, 1 = the same sounds). It favours the two tools whose reverse is
#          used, so it is the second measure only.
#
# Runs outside the app's dependencies, in a throwaway environment (as scripts/ingest/islamhouse-hisn-text.py does):
#   python3 -m venv /tmp/v && /tmp/v/bin/pip install aksharamukha==2.3 indic_transliteration==2.3.83 transliterate==1.10.2
#   /tmp/v/bin/python -I scripts/mawaqif/say-compare.py <repo root>
# Writes relay/w1/0072-review-queue/widget-say/add266/tool-compare.json and prints the table.
import difflib, json, os, re, sys, unicodedata, warnings

warnings.filterwarnings('ignore')
ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..'))
from aksharamukha import transliterate as AK  # noqa: E402
from indic_transliteration import sanscript  # noqa: E402
from indic_transliteration.sanscript import transliterate as SN  # noqa: E402
from transliterate import translit as GOST  # noqa: E402

J = lambda p: json.load(open(os.path.join(ROOT, p)))
rows = J('data/dhikr-say-auto/_rows.json')['rows']
printed = J('data/hisn-pron/en.json')['rows']
KEYS = [k for k in sorted(printed) if rows.get(k, {}).get('ph')][:20]

# the phonemic form (DIN 31635 letters) in ISO 15919 letters, with the nukta consonants ISO 15919 has (q z f ġ k͟h)
ISO = {'ʾ': '', 'ʿ': '', 'ḥ': 'h', 'ḫ': 'k͟h', 'ġ': 'ġ', 'ṯ': 's', 'ḏ': 'z', 'ṣ': 's', 'ḍ': 'z', 'ṭ': 't', 'ẓ': 'z', 'š': 'ś', 'w': 'v', '-': ''}
iso = lambda ph: ''.join(ISO.get(c, c) for c in ph)
# Latin for the GOST table: the long vowels plain, sh kh gh as two letters
PLAIN = {'ʾ': '', 'ʿ': '', 'ḥ': 'h', 'ḫ': 'kh', 'ġ': 'gh', 'ṯ': 's', 'ḏ': 'z', 'ṣ': 's', 'ḍ': 'd', 'ṭ': 't', 'ẓ': 'z', 'š': 'sh', 'ā': 'a', 'ī': 'i', 'ū': 'u', '-': ''}
plain = lambda ph: ''.join(PLAIN.get(c, c) for c in ph)

AKS = {'Deva': 'Devanagari', 'Beng': 'Bengali', 'Taml': 'Tamil', 'Mlym': 'Malayalam', 'Thai': 'Thai', 'Ethi': 'Ethiopic', 'Cyrl': 'RussianCyrillic'}
SNS = {'Deva': sanscript.DEVANAGARI, 'Beng': sanscript.BENGALI, 'Taml': sanscript.TAMIL, 'Mlym': sanscript.MALAYALAM}


def sounds(t):
    """Both sides cut to the sounds every script here tells apart."""
    t = unicodedata.normalize('NFD', t.lower())
    t = re.sub(r'[̀-̱ͯ͟]', '', t)
    for a, b in (('kh', 'k'), ('gh', 'g'), ('sh', 's'), ('th', 's'), ('dh', 'z'), ('ch', 'c'), ('q', 'k'), ('x', 'k'), ('v', 'w'), ('d', 'd'), ('e', 'i'), ('o', 'u'), ('y', 'y')):
        t = t.replace(a, b)
    t = re.sub(r"[^a-z]", '', t)
    return re.sub(r'(.)\1+', r'\1', t)


def back(script, t):
    out = []
    try:
        out.append(AK.process(AKS[script], 'ISO', t))
    except Exception:
        pass
    if script in SNS:
        try:
            out.append(SN(t, SNS[script], sanscript.ISO))
        except Exception:
            pass
    if script == 'Cyrl':
        try:
            out.append(GOST(t, 'ru', reversed=True))
        except Exception:
            pass
    return out


def leaks(script, t, ph):
    """Words where a reverse tool reads a vowel the phonemic form does not have between two consonants."""
    n = 0
    words = ph.replace('-', ' ').split()
    for w, b in zip(words, (AK.process(AKS[script], 'ISO', t) if script in AKS else t).split()):
        cl = len(re.findall(r'[^aiuāīū\s][^aiuāīū\s]', iso(w)))
        got = len(re.findall(r'[^aiuāīūeo\s][^aiuāīūeo\s]', unicodedata.normalize('NFC', b)))
        n += got < cl
    return n


# (script, HadeethEnc hadith, its reading in that script verbatim, the same words in Arabic with their marks)
NATIVE = [
    ('Deva', '5475', 'सुबहान अल्लाह', 'سُبْحَانَ اللَّهِ'),
    ('Deva', '5475', 'अल-हम्दु लिल्लाह', 'الْحَمْدُ لِلَّهِ'),
    ('Deva', '5475', 'ला इलाहा इल्लल्लाह', 'لَا إِلَهَ إِلَّا اللَّهُ'),
    ('Deva', '5475', 'अल्लाहु अकबर', 'اللَّهُ أَكْبَرُ'),
    ('Deva', '6259', 'सुबहानल्लाह', 'سُبْحَانَ اللَّهِ'),
    ('Beng', '6259', 'সুবহানাল্লাহ', 'سُبْحَانَ اللَّهِ'),
    ('Beng', '6259', 'আল হামদু লিল্লাহ', 'الْحَمْدُ لِلَّهِ'),
    ('Beng', '6259', 'আল্লাহু আকবার', 'اللَّهُ أَكْبَرُ'),
    ('Beng', '3167', 'ইয়া যাল জালালি ওয়াল-ইকরাম', 'يَا ذَا الْجَلَالِ وَالْإِكْرَامِ'),
    ('Beng', '10948', 'লা-ইলা-হা ইল্লাল্লাহু অহদাহু লা শারীকালাহু লাহুল মুলকু অলাহুল হামদু অহুয়া আলা কুলি শায়ইন ক্বাদীর', 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ'),
    ('Cyrl', '3167', 'Йа За-ль-джаляли ва-ль-икрам', 'يَا ذَا الْجَلَالِ وَالْإِكْرَامِ'),
    ('Cyrl', '10947', 'Астагфиру-Ллаха', 'أَسْتَغْفِرُ اللَّهَ'),
    ('Cyrl', '10948', 'Субхана-Ллах', 'سُبْحَانَ اللَّهِ'),
    ('Cyrl', '10948', 'Аль-хамду ли-Ллях', 'الْحَمْدُ لِلَّهِ'),
    ('Cyrl', '5475', 'Ля иляха илля-Ллах', 'لَا إِلَهَ إِلَّا اللَّهُ'),
    ('Cyrl', '5475', 'Аллаху акбар', 'اللَّهُ أَكْبَرُ'),
    ('Cyrl', '10948', 'Ля иляха илля-Ллаху вахда-ху ля шарика ля-ху. Ля-ху-ль-мульку, ва ля-ху-ль-хамду, ва хува ‘аля кулли шай’ин кадир', 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ'),
]


def native_form(script, t):
    t = unicodedata.normalize('NFC', t.lower())
    return re.sub(r"[\s\-‘’'`.,!়‌‍]", '', t)


def ph_of(ar):
    """The phonemic form of a phrase by the app's rule (scripts/mawaqif/say-auto.mjs phrases()), through node."""
    import subprocess
    js = "import('" + os.path.join(ROOT, 'scripts/mawaqif/say-auto.mjs') + "').then(m=>{const r=m.phrases(process.argv[1]);console.log(JSON.stringify(r.phrases??[]))})"
    return json.loads(subprocess.check_output(['node', '-e', js, ar]).decode())


def native(res):
    import subprocess
    out = {}
    for sc, hid, ref, ar in NATIVE:
        phs = ph_of(ar)
        js = "import('" + os.path.join(ROOT, 'scripts/mawaqif/say-auto.mjs') + "').then(m=>console.log(m.spell(JSON.parse(process.argv[1]),process.argv[2])))"
        spelt = {'house': subprocess.check_output(['node', '-e', js, json.dumps(phs), sc]).decode().strip(),
                 'aksharamukha': AK.process('ISO', AKS[sc], ' '.join(iso(p) for p in phs))}
        if sc in SNS:
            spelt['sanscript'] = SN(' '.join(iso(p) for p in phs), sanscript.ISO, SNS[sc])
        if sc == 'Cyrl':
            spelt['gost'] = GOST(' '.join(plain(p) for p in phs), 'ru')
        for name, t in spelt.items():
            r = difflib.SequenceMatcher(None, native_form(sc, t), native_form(sc, ref)).ratio()
            out.setdefault(sc, {}).setdefault(name, []).append({'hadith': hid, 'reference': ref, 'spelt': t, 'score': round(r, 3)})
    for sc, per in out.items():
        for name, items in per.items():
            res['scripts'].setdefault(sc, {}).setdefault(name, {})['native'] = round(sum(x['score'] for x in items) / len(items), 3)
            res['scripts'][sc][name]['nativeItems'] = items


def main():
    house = {sc: J(f'data/dhikr-say-auto/{sc}.json')['rows'] for sc in AKS}
    res = {'keys': KEYS, 'scripts': {}}
    for sc in AKS:
        tools = {'house': lambda k, sc=sc: house[sc][k], 'aksharamukha': lambda k, sc=sc: AK.process('ISO', AKS[sc], ' '.join(iso(p) for p in rows[k]['ph']))}
        if sc in SNS:
            tools['sanscript'] = lambda k, sc=sc: SN(' '.join(iso(p) for p in rows[k]['ph']), sanscript.ISO, SNS[sc])
        if sc == 'Cyrl':
            tools['gost'] = lambda k: GOST(' '.join(plain(p) for p in rows[k]['ph']), 'ru')
        per = {}
        for name, f in tools.items():
            scores, lk, samples = [], 0, []
            for k in KEYS:
                t = f(k)
                ref = sounds(printed[k]['text'])
                rs = [difflib.SequenceMatcher(None, sounds(b), ref).ratio() for b in back(sc, t)]
                scores.append(sum(rs) / len(rs) if rs else 0)
                if len(samples) < 3:
                    samples.append({'key': k, 'printed': printed[k]['text'], 'spelt': t})
            per[name] = {'roundTrip': round(sum(scores) / len(scores), 3), 'samples': samples}
        res['scripts'][sc] = per
    native(res)
    # the relay folder is the main checkout's (outside git): RELAY_DIR=<dir> when run from a worktree
    out = os.path.join(os.environ.get('RELAY_DIR', os.path.join(ROOT, 'relay')), 'w1/0072-review-queue/widget-say/add266/tool-compare.json')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(res, open(out, 'w'), ensure_ascii=False, indent=1)
    for sc, per in res['scripts'].items():
        print(sc, ' | '.join(f"{n} native {v.get('native', '-')} roundtrip {v['roundTrip']}" for n, v in per.items()))


if __name__ == '__main__':
    main()
