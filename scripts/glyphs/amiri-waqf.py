"""The pause marks of the Mushaf (ۖ ۗ ۘ ۙ ۚ ۛ) brought down to their word, in the three Amiri faces that draw the ayat.

The King Saud University text gives a pause mark a space of its own («الْقَيُّومُ ۚ لَا»). On a space Amiri has no place for
it, so it stood where its outline is drawn: 1.3 em to 1.8 em over the line, on the letters of the line above. Measured on
25 December 2026 over 4,272 marks (the text has 4,359 of the six: review-ink-1226.md, 13), drawn in Chrome at the app's
own sizes: 850 of them lay on a letter of the
line above in an ayah's sheet (26 px on 2.05), 331 in the reading (24 px on 2.2), «ج» of «نَوْمٌ ۚ» on the two dots of
«الْحَيُّ» among them (2:255; the council's sharia critic). Here the six outlines come down 0.6 em and stand 0.24 em to the
left, in the middle of the two spaces between the word and the next: 1 of 4,272 then touches a letter in the sheet, none in
the reading, and 2 come within 0.02 em of a letter beside them. No letter, no width and no vowel changes, so no line breaks
elsewhere; a mark that stands on a letter (the anchors) stands where it stood, by its own word.

The bold (700) draws ayat too: the new Muslim's steps in «مزخرف», and the ayat among the adhkar (2:285-286 of the night and
of sleep). There «قلى» of 47:19 stood under «إلا الله» of the line above, as a stop within the word of tawhid (the council,
the same day). It has the same outlines at the same place, so they come down as the regular's.

Reads the files the app installs (@fontsource/amiri 5.3.0 and @fontsource/amiri-quran 5.3.0, SIL OFL 1.1, no reserved
name) and writes web/src/quran/fonts/amiri-*-waqf.woff2 and .woff. worker/test/waqf-marks-1225.test.ts holds them to
this. Build time only (fontTools, brotli and zopfli; docs/COMPONENTS.csv):
  python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools brotli zopfli
  /tmp/ft/bin/python -I scripts/glyphs/amiri-waqf.py
"""
import os

from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, sfnt

sfnt.USE_ZOPFLI = True
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FACES = {
    'amiri-arabic-400-waqf': 'web/node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff',
    'amiri-arabic-700-waqf': 'web/node_modules/@fontsource/amiri/files/amiri-arabic-700-normal.woff',
    'amiri-quran-400-waqf': 'web/node_modules/@fontsource/amiri-quran/files/amiri-quran-arabic-400-normal.woff',
}
OUT = os.path.join(ROOT, 'web/src/quran/fonts')
MARKS = range(0x06D6, 0x06DC)
DOWN, LEFT = 600, 240  # of 1000 units to the em


def lowered(src: str) -> TTFont:
    f = TTFont(src, recalcTimestamp=False)
    assert f['head'].unitsPerEm == 1000
    cmap = TTFont(src).getBestCmap()  # from another reading: this one's table is saved as it is, byte for byte
    glyphs, glyf = f.getGlyphSet(), f['glyf']
    names = [cmap[u] for u in MARKS]
    drawn = {}
    for g in names:
        pen = TTGlyphPen(glyphs)
        glyphs[g].draw(TransformPen(pen, (1, 0, 0, 1, -LEFT, -DOWN)))
        drawn[g] = pen.glyph()
    for g in names:
        glyf[g] = drawn[g]
        glyf[g].recalcBounds(glyf)
        f['hmtx'][g] = (f['hmtx'][g][0], glyf[g].xMin)

    def move(a):
        a.XCoordinate -= LEFT
        a.YCoordinate -= DOWN

    seen = set()
    for lookup in f['GPOS'].table.LookupList.Lookup:
        for sub in lookup.SubTable:
            t = sub.ExtSubTable if lookup.LookupType == 9 else sub
            if id(t) in seen or t.LookupType not in (4, 5, 6):
                continue
            seen.add(id(t))
            cover, array = (t.Mark1Coverage, t.Mark1Array) if t.LookupType == 6 else (t.MarkCoverage, t.MarkArray)
            for g, r in zip(cover.glyphs, array.MarkRecord):
                if g in drawn:
                    move(r.MarkAnchor)
            if t.LookupType == 6:
                for g, r in zip(t.Mark2Coverage.glyphs, t.Mark2Array.Mark2Record):
                    if g in drawn:
                        for a in filter(None, r.Mark2Anchor):
                            move(a)
    for n in f['name'].names:
        if n.nameID == 5:
            n.string = n.toUnicode() + '; the pause marks 0.6 em lower and 0.24 em to the left, for the app Muslim (25 December 2026)'
    return f


if __name__ == '__main__':
    for name, src in FACES.items():
        for flavor in ('woff2', 'woff'):
            f = lowered(os.path.join(ROOT, src))
            f.flavor = flavor
            path = os.path.join(OUT, f'{name}.{flavor}')
            f.save(path)
            print(os.path.relpath(path, ROOT), os.path.getsize(path))
