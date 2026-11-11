"""The share cards' kit faces (add-ons 0072-add162 §٣ and 0072-add163 §٤): each approved font cut to the glyphs the cards
draw, at the weights the kits use, as WOFF2, self-hosted in web/src/v2/cards/fonts/kit/ and loaded only when a design
that uses it is drawn (web/src/v2/cards/styles/fonts.ts).

Every face is from the official google/fonts repository (ofl/<dir>/, its OFL.txt copied beside the files). Changing a
font (subsetting it, fixing a variable font at one weight) makes a Modified Version under the SIL OFL 1.1, which may not
carry a Reserved Font Name: every file here is renamed «Cards …» in its name table (add-on 0072-add163 §٤ الخطوط 3),
whether or not its licence reserves a name. The outlines are never touched.

Build time only (fontTools, MIT; docs/COMPONENTS.csv):
  python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools brotli
  /tmp/ft/bin/python -I scripts/cards/kit-fonts.py <google-fonts-download-dir>
where the download dir holds ofl/<dir>/<file> as in https://github.com/google/fonts (the files named below).
"""
import hashlib
import json
import os
import shutil
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'web/src/v2/cards/fonts/kit')

# What a card writes in an Arabic-script face: Arabic, Urdu, Persian and their presentation forms, the Latin digits
# and punctuation beside them, the joiners and the marks of direction. ﷺ (U+FDFA) is drawn by «Cards Salawat» alone
# (Amiri, unicode-range), first in every stack, so it is left out of the others.
ARABIC = '0020-007E,00A0,00AB,00BB,00D7,00F7,0600-06FF,0750-077F,0870-08FF,FB50-FDF9,FDFB-FDFF,FE70-FEFF,200C-200F,2010-2027,202A-202E,2030-205E,2066-2069,25CC'
# In a Latin face: Latin with its extensions (Turkish, Vietnamese, Hausa, Yoruba, Azerbaijani …), the combining marks,
# Greek and Cyrillic (Russian, Uzbek, Bosnian), the general punctuation, the currency and letterlike signs.
LATIN = '0000-024F,0250-02FF,0300-036F,0370-03FF,0400-052F,1AB0-1AFF,1DC0-1DFF,1E00-1EFF,2000-206F,20A0-20CF,2100-214F,2190-2199,2212,FB00-FB06'

# (family registered by the app, source dir, source file, weights, ranges, the font's own name)
FACES = [
    ('Cards Salawat', 'amiri', 'Amiri-Regular.ttf', [400], 'FDFA', 'Amiri'),
    ('Cards Salawat', 'amiri', 'Amiri-Bold.ttf', [700], 'FDFA', 'Amiri'),
    ('Cards Naskh', 'notonaskharabic', 'NotoNaskhArabic[wght].ttf', [400, 700], ARABIC, 'Noto Naskh Arabic'),
    ('Cards Kufam', 'kufam', 'Kufam[wght].ttf', [400, 700], ARABIC, 'Kufam'),
    ('Cards Kufi Title', 'reemkufi', 'ReemKufi[wght].ttf', [700], ARABIC, 'Reem Kufi'),
    ('Cards Ruqaa', 'arefruqaa', 'ArefRuqaa-Bold.ttf', [700], ARABIC, 'Aref Ruqaa'),
    ('Cards Naskh Wide', 'scheherazadenew', 'ScheherazadeNew-Regular.ttf', [400], ARABIC, 'Scheherazade New'),
    ('Cards Naskh Wide', 'scheherazadenew', 'ScheherazadeNew-Bold.ttf', [700], ARABIC, 'Scheherazade New'),
    ('Cards Markazi', 'markazitext', 'MarkaziText[wght].ttf', [700], ARABIC, 'Markazi Text'),
    ('Cards Messiri', 'elmessiri', 'ElMessiri[wght].ttf', [700], ARABIC, 'El Messiri'),
    ('Cards Alexandria', 'alexandria', 'Alexandria[wght].ttf', [400, 700], ARABIC, 'Alexandria'),
    ('Cards Nastaliq', 'notonastaliqurdu', 'NotoNastaliqUrdu[wght].ttf', [400, 700], ARABIC, 'Noto Nastaliq Urdu'),
    ('Cards Noto Serif', 'notoserif', 'NotoSerif[wdth,wght].ttf', [400, 700], LATIN, 'Noto Serif'),
    ('Cards Noto Sans', 'notosans', 'NotoSans[wdth,wght].ttf', [400, 700], LATIN, 'Noto Sans'),
    ('Cards Cormorant', 'cormorantgaramond', 'CormorantGaramond[wght].ttf', [600, 700], LATIN, 'Cormorant Garamond'),
    ('Cards Display Serif', 'playfairdisplay', 'PlayfairDisplay[wght].ttf', [400, 700], LATIN, 'Playfair Display'),
    ('Cards Montserrat', 'montserrat', 'Montserrat[wght].ttf', [500, 700], LATIN, 'Montserrat'),
    ('Cards Text Serif', 'lora', 'Lora[wght].ttf', [400, 700], LATIN, 'Lora'),
]


def slug(family: str) -> str:
    return family.replace('Cards ', '').replace(' ', '')


def rename(font: TTFont, family: str, weight: int) -> None:
    """The name table as a new family's: no Reserved Font Name in any record (the licence's own text kept)."""
    style = 'Bold' if weight == 700 else 'Regular'
    ps = f"{family.replace(' ', '')}-{'Bold' if weight == 700 else 'W%d' % weight if weight != 400 else 'Regular'}"
    name = font['name']
    keep = {0, 7, 8, 9, 11, 12, 13, 14}
    name.names = [n for n in name.names if n.nameID in keep]
    for nid, val in ((1, family if weight in (400, 700) else f'{family} W{weight}'), (2, style), (3, f'{ps};cards-1.3'), (4, f'{family} {style}' if weight in (400, 700) else f'{family} W{weight}'), (5, 'Version 1.3; subset for the share cards of «مسلم»'), (6, ps), (16, family), (17, 'Bold' if weight == 700 else 'Regular' if weight == 400 else f'W{weight}')):
        name.setName(val, nid, 3, 1, 0x409)
    font['OS/2'].usWeightClass = weight
    if 'fvar' in font:
        raise RuntimeError('still variable')


def build(src_dir: str) -> list:
    os.makedirs(OUT, exist_ok=True)
    made = []
    for family, d, fname, weights, ranges, orig in FACES:
        path = os.path.join(src_dir, 'ofl', d, fname)
        sha = hashlib.sha256(open(path, 'rb').read()).hexdigest()
        for w in weights:
            f = TTFont(path)
            if 'fvar' in f:
                axes = {a.axisTag: a for a in f['fvar'].axes}
                loc = {'wght': w}
                if 'wdth' in axes:
                    loc['wdth'] = 100
                f = instancer.instantiateVariableFont(f, loc, updateFontNames=False)
            opts = subset.Options()
            opts.layout_features = ['*']
            opts.name_IDs = ['*']
            opts.name_languages = ['*']
            opts.notdef_outline = True
            opts.glyph_names = False
            opts.hinting = False
            opts.drop_tables += ['STAT', 'DSIG', 'meta']
            opts.flavor = 'woff2'
            s = subset.Subsetter(opts)
            unicodes = []
            for part in ranges.split(','):
                a, _, b = part.partition('-')
                unicodes.extend(range(int(a, 16), int(b or a, 16) + 1))
            s.populate(unicodes=unicodes)
            s.subset(f)
            rename(f, family, w)
            out = os.path.join(OUT, f'{slug(family)}-{w}.woff2')
            f.flavor = 'woff2'
            f.save(out)
            made.append({'family': family, 'weight': w, 'file': os.path.relpath(out, ROOT), 'bytes': os.path.getsize(out), 'from': f'google/fonts ofl/{d}/{fname}', 'sha256': sha[:16], 'font': orig})
        lic = os.path.join(OUT, f'{slug(family)}-OFL.txt')
        shutil.copyfile(os.path.join(src_dir, 'ofl', d, 'OFL.txt'), lic)
    with open(os.path.join(OUT, 'fonts.json'), 'w') as fh:
        json.dump(made, fh, ensure_ascii=False, indent=1)
    return made


if __name__ == '__main__':
    for m in build(sys.argv[1]):
        print(f"{m['file']:60s} {m['bytes']:>8d}")
