"""The Arabic digits of Markazi Text, each as wide as it is drawn, for the numbers of «حبر» (the council's type critic, 25 December 2026).

The face sets every digit on one advance (900 to 969 of 2,048 units), as a table's columns want them: «١» fills 255 of it and «٠» 322, so
«١٢», «٢٠» and «٧٩٠» stood with holes in them in a heading or a ring. Here the ten digits of Arabic (U+0660-0669) and the ten of Persian
and Urdu (U+06F0-06F9) keep their outlines, and each one's advance is its ink with 88 units on either side. Nothing else is in the files:
no letter, no kerning, no feature; the face's own vertical measures, so no line's height changes. web/src/theme/fonts/markazi.css declares
them after the face itself, under its name, for those code points alone.

Reads the files the app installs (@fontsource/markazi-text 5.3.1, SIL OFL 1.1, no reserved name; the licence as OFL-markazi-text.txt beside
them) and writes web/src/theme/fonts/markazi-digits-{400,500,600}.woff2 and .woff. worker/test/markazi-digits-1225.test.ts holds them to
this. Build time only (fontTools and brotli; docs/COMPONENTS.csv):
  python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools brotli
  /tmp/ft/bin/python -I scripts/glyphs/markazi-digits.py
"""
import math
import os

from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = 'web/node_modules/@fontsource/markazi-text/files/markazi-text-arabic-{}-normal.woff'
OUT = os.path.join(ROOT, 'web/src/theme/fonts')
WEIGHTS = (400, 500, 600)
DIGITS = [*range(0x0660, 0x066A), *range(0x06F0, 0x06FA)]
SIDE = 88  # of 2,048 units to the em


def digits(src: str) -> TTFont:
    f = TTFont(src, recalcTimestamp=False)
    assert f['head'].unitsPerEm == 2048
    o = subset.Options(layout_features=[], hinting=False, notdef_outline=True, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14], drop_tables=['GDEF', 'GPOS', 'GSUB', 'STAT', 'gasp'])
    s = subset.Subsetter(o)
    s.populate(unicodes=DIGITS)
    s.subset(f)
    cmap, glyphs, glyf = f.getBestCmap(), f.getGlyphSet(), f['glyf']
    assert sorted(cmap) == DIGITS
    drawn = {}
    for g in {cmap[u] for u in DIGITS}:
        ink = BoundsPen(glyphs)
        glyphs[g].draw(ink)
        left, right = math.floor(ink.bounds[0]), math.ceil(ink.bounds[2])
        whole, pen = DecomposingRecordingPen(glyphs), TTGlyphPen(None)
        glyphs[g].draw(whole)
        whole.replay(TransformPen(pen, (1, 0, 0, 1, SIDE - left, 0)))
        drawn[g] = (pen.glyph(), right - left + 2 * SIDE)
    for g, (glyph, width) in drawn.items():
        glyf[g] = glyph
        glyph.recalcBounds(glyf)
        f['hmtx'][g] = (width, glyph.xMin)
    for n in f['name'].names:
        if n.nameID == 5:
            n.string = n.toUnicode() + '; the Arabic and Persian digits alone, each as wide as its ink, for the app Muslim (25 December 2026)'
    return f


if __name__ == '__main__':
    for w in WEIGHTS:
        for flavor in ('woff2', 'woff'):
            f = digits(os.path.join(ROOT, SRC.format(w)))
            f.flavor = flavor
            path = os.path.join(OUT, f'markazi-digits-{w}.{flavor}')
            f.save(path)
            print(os.path.relpath(path, ROOT), os.path.getsize(path))
