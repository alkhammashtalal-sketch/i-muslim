# A tiny test font of our own for the reader's colour-font check (Talal, 5 Nov 2026: «show only prints the device can
# draw correctly … feature detection, not OS version»). One glyph at U+E000 whose plain outline is EMPTY and whose COLR
# layer is a solid square in palette colour 0 (pure red). The 1439 print's page fonts (QF's «v4/colrv1» files) carry a
# COLR table of version 0 with CPAL palettes (read with fontTools, 5 Nov: COLR version 0, 6 palettes), so the probe
# uses the same: an engine that draws COLR layers paints red pixels; one that does not draws the empty outline: nothing.
# web/src/quran/mushaf/colour-fonts.ts draws it on a canvas and reads the pixels. No glyph of any mushaf is in it.
#   python3 -m venv venv && venv/bin/pip install fonttools==4.55.3 && venv/bin/python scripts/qf/colr-probe.py
# Prints the font as base64 (TTF, about 1 KB) for colour-fonts.ts.
import base64, io
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.colorLib.builder import buildCOLR, buildCPAL

def square():
    p = TTGlyphPen(None)
    p.moveTo((0, 0)); p.lineTo((0, 1000)); p.lineTo((1000, 1000)); p.lineTo((1000, 0)); p.closePath()
    return p.glyph()

def empty():
    return TTGlyphPen(None).glyph()

fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(['.notdef', 'probe', 'sq'])
fb.setupCharacterMap({0xE000: 'probe'})
fb.setupGlyf({'.notdef': empty(), 'probe': empty(), 'sq': square()})
fb.setupHorizontalMetrics({'.notdef': (1000, 0), 'probe': (1000, 0), 'sq': (1000, 0)})
fb.setupHorizontalHeader(ascent=1000, descent=0)
fb.setupNameTable({'familyName': 'Muslim COLR probe', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=1000, sTypoDescender=0, usWinAscent=1000, usWinDescent=0)
fb.setupPost()
fb.font['COLR'] = buildCOLR({'probe': [('sq', 0)]}, version=0)
fb.font['CPAL'] = buildCPAL([[(1.0, 0.0, 0.0, 1.0)]])
buf = io.BytesIO()
fb.save(buf)
print(base64.b64encode(buf.getvalue()).decode())
